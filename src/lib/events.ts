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
  type: RealtimeEventType;
  tableCode?: string;
  timestamp: string;
  payload?: Record<string, unknown>;
}

type Subscriber = (event: RealtimeEvent) => void;

const globalForEvents = globalThis as unknown as {
  __beprompterSubscribers?: Set<Subscriber>;
};

function getSubscribers(): Set<Subscriber> {
  if (!globalForEvents.__beprompterSubscribers) {
    globalForEvents.__beprompterSubscribers = new Set<Subscriber>();
  }
  return globalForEvents.__beprompterSubscribers;
}

export function subscribeRealtime(fn: Subscriber): () => void {
  const subs = getSubscribers();
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}

export function publishRealtime(
  type: RealtimeEventType,
  tableCode?: string,
  payload?: Record<string, unknown>
): void {
  const event: RealtimeEvent = {
    type,
    tableCode,
    timestamp: new Date().toISOString(),
    payload,
  };
  for (const sub of getSubscribers()) {
    try {
      sub(event);
    } catch {
      // Ignore closed stream listener
    }
  }
}
