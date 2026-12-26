import { NextRequest } from "next/server";
import { subscribeRealtime } from "@/lib/events";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const tableFilter = req.nextUrl.searchParams.get("tableCode")?.toUpperCase();
  const includeQueue = req.nextUrl.searchParams.get("includeQueue") === "1";
  let cafeId = "default";
  try {
    const tenant = await resolveTenantContext(req);
    cafeId = tenant.cafeId;
  } catch {
    cafeId = "default";
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      send({ type: "connected", cafeId, timestamp: new Date().toISOString() });

      const unsubscribe = subscribeRealtime((event) => {
        const isQueueEvent =
          event.type === "order_created" || event.type === "order_updated";
        if (
          tableFilter &&
          event.tableCode &&
          event.tableCode.toUpperCase() !== tableFilter &&
          !(includeQueue && isQueueEvent)
        ) {
          return;
        }
        send(event);
      }, cafeId);

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      let closed = false;
      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
      };
      req.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      if (cleanup) cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
