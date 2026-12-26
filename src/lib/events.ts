import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "./supabase";

export type RealtimeEventType =
  | "order_created"
  | "order_updated"
  | "waiter_call_created"
  | "waiter_call_updated"
  | "menu_updated"
  | "table_updated"
  | "payment_updated"
  | "petpooja_synced"
  | "settings_updated"
  | "reservation_updated"
  | "waitlist_updated"
  | "inventory_updated"
  | "staff_updated";

export interface RealtimeEvent {
  cafeId: string;
  type: RealtimeEventType;
  tableCode?: string;
  timestamp: string;
  payload?: Record<string, unknown>;
}

type Subscriber = (event: RealtimeEvent) => void;

interface ChannelEntry {
  channel: RealtimeChannel;
  refCount: number;
}

const globalForEvents = globalThis as unknown as {
  __beprompterSubscribers?: Map<string, Set<Subscriber>>;
  __beprompterSupaChannels?: Map<string, ChannelEntry>;
  __beprompterActiveCafeGetter?: () => string;
};

export function registerActiveCafeGetter(fn: () => string): void {
  globalForEvents.__beprompterActiveCafeGetter = fn;
}

function getCurrentCafeId(): string {
  return globalForEvents.__beprompterActiveCafeGetter?.() || "default";
}

function getCafeSubscribers(cafeId: string): Set<Subscriber> {
  if (!(globalForEvents.__beprompterSubscribers instanceof Map)) {
    globalForEvents.__beprompterSubscribers = new Map();
  }
  let set = globalForEvents.__beprompterSubscribers.get(cafeId);
  if (!set) {
    set = new Set();
    globalForEvents.__beprompterSubscribers.set(cafeId, set);
  }
  return set;
}

function ensureSupabaseBroadcastSubscription(cafeId: string): void {
  // On serverless platforms (Vercel), avoid holding persistent WebSocket connections open inside SSE lambdas;
  // clients combine short-lived SSE with automatic polling fallback.
  if (process.env.VERCEL === "1") return;
  const client = getSupabaseClient();
  if (!client) return;

  if (!(globalForEvents.__beprompterSupaChannels instanceof Map)) {
    globalForEvents.__beprompterSupaChannels = new Map();
  }
  const existing = globalForEvents.__beprompterSupaChannels.get(cafeId);
  if (existing) {
    existing.refCount += 1;
    return;
  }

  const topic = `beprompter-rms:${cafeId}`;
  const channel = client.channel(topic);
  channel
    .on("broadcast", { event: "rms" }, (msg) => {
      const event = msg.payload as RealtimeEvent | undefined;
      if (!event || !event.type) return;
      for (const sub of getCafeSubscribers(cafeId)) {
        try {
          sub(event);
        } catch {
          // Ignore closed stream listener
        }
      }
    })
    .subscribe();

  globalForEvents.__beprompterSupaChannels.set(cafeId, {
    channel,
    refCount: 1,
  });
}

function releaseSupabaseBroadcastSubscription(cafeId: string): void {
  const entry = globalForEvents.__beprompterSupaChannels?.get(cafeId);
  if (!entry) return;
  entry.refCount -= 1;
  if (entry.refCount <= 0) {
    const client = getSupabaseClient();
    if (client) {
      void client.removeChannel(entry.channel);
    }
    globalForEvents.__beprompterSupaChannels?.delete(cafeId);
  }
}

export function subscribeRealtime(
  fn: Subscriber,
  cafeId: string = "default"
): () => void {
  const subs = getCafeSubscribers(cafeId);
  subs.add(fn);
  ensureSupabaseBroadcastSubscription(cafeId);
  return () => {
    subs.delete(fn);
    releaseSupabaseBroadcastSubscription(cafeId);
  };
}

export function publishRealtime(
  type: RealtimeEventType,
  tableCode?: string,
  payload?: Record<string, unknown>,
  explicitCafeId?: string
): void {
  const cafeId = explicitCafeId || getCurrentCafeId();
  const event: RealtimeEvent = {
    cafeId,
    type,
    tableCode,
    timestamp: new Date().toISOString(),
    payload,
  };

  for (const sub of getCafeSubscribers(cafeId)) {
    try {
      sub(event);
    } catch {
      // Ignore closed stream listener
    }
  }

  const entry = globalForEvents.__beprompterSupaChannels?.get(cafeId);
  if (entry) {
    void entry.channel.send({
      type: "broadcast",
      event: "rms",
      payload: event,
    });
  } else if (process.env.VERCEL !== "1") {
    const client = getSupabaseClient();
    if (client) {
      const ch = client.channel(`beprompter-rms:${cafeId}`);
      void ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void ch
            .send({ type: "broadcast", event: "rms", payload: event })
            .finally(() => {
              void client.removeChannel(ch);
            });
        }
      });
    }
  }
}
