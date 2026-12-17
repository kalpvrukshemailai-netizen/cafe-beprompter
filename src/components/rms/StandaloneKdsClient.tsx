"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { KdsTab } from "@/components/rms/KdsTab";
import type { OrderRecord } from "@/lib/types";

export function StandaloneKdsClient({
  outletId,
  initialOrders,
}: {
  outletId: string;
  initialOrders: OrderRecord[];
}) {
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [toast, setToast] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch(
      `/api/orders?outletId=${encodeURIComponent(outletId)}`,
      { cache: "no-store" }
    );
    if (res.ok) setOrders((await res.json()).orders);
  }, [outletId]);

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.onmessage = (evt) => {
      try {
        const d = JSON.parse(evt.data) as { type?: string };
        if (d.type && d.type !== "connected") void refresh();
      } catch {
        // ignore
      }
    };
    return () => es.close();
  }, [refresh]);

  return (
    <div className="min-h-screen bg-stone-100 p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
            BePrompter KDS • Outlet {outletId}
          </span>
          <Link
            href="/dashboard?tab=kds"
            className="rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-bold text-white"
          >
            Back to Full Dashboard
          </Link>
        </div>
        {toast && (
          <div className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white">
            {toast}
          </div>
        )}
        <KdsTab
          orders={orders}
          onRefresh={refresh}
          onNotify={(m) => {
            setToast(m);
            setTimeout(() => setToast(null), 3500);
          }}
          standalone
        />
      </div>
    </div>
  );
}
