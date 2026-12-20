"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { KdsTab } from "@/components/rms/KdsTab";
import type { MenuItem, OrderRecord } from "@/lib/types";

export function StandaloneKdsClient({
  outletId,
  initialOrders,
  initialMenu = [],
}: {
  outletId: string;
  initialOrders: OrderRecord[];
  initialMenu?: MenuItem[];
}) {
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(initialMenu);
  const [toast, setToast] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [ordersRes, menuRes] = await Promise.all([
      fetch(`/api/orders?outletId=${encodeURIComponent(outletId)}`, {
        cache: "no-store",
      }),
      fetch(`/api/menu?outletId=${encodeURIComponent(outletId)}`, {
        cache: "no-store",
      }),
    ]);
    if (ordersRes.ok) setOrders((await ordersRes.json()).orders);
    if (menuRes.ok) setMenuItems((await menuRes.json()).items);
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
    const poll = setInterval(() => {
      void refresh();
    }, 5000);
    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [refresh]);

  return (
    <div className="min-h-screen bg-stone-100 p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
            BePrompter Cook Dashboard • Outlet {outletId}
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
          menuItems={menuItems}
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
