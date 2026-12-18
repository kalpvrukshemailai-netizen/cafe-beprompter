"use client";

import { ChefHat, Clock, ExternalLink, Flame } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { KitchenStation, OrderRecord, OrderStatus } from "@/lib/types";

interface KdsTabProps {
  orders: OrderRecord[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  standalone?: boolean;
}

function minsElapsed(iso: string): number {
  return Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
}

export function KdsTab({
  orders,
  onRefresh,
  onNotify,
  standalone = false,
}: KdsTabProps) {
  const [station, setStation] = useState<"all" | KitchenStation>("all");

  const activeKitchenOrders = orders.filter(
    (o) =>
      o.status === "new" || o.status === "preparing" || o.status === "ready"
  );

  const filtered = activeKitchenOrders.filter((o) => {
    if (station === "all") return true;
    return o.items.some((i) => i.station === station);
  });

  const handleStatus = async (orderId: number, status: OrderStatus) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify(
        status === "ready"
          ? "Food ready! Service staff notified."
          : `Ticket moved to ${status}`
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
            <ChefHat className="h-5 w-5 text-amber-800" />
            Kitchen Display System (KDS) • {filtered.length} Active Tickets
          </h2>
          <p className="text-xs text-stone-500">
            Station-wise digital KOTs with live prep timers and automatic waiter ready notifications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-stone-200 bg-stone-50 p-1 text-xs font-bold">
            {(
              [
                { id: "all", label: "All Stations" },
                { id: "coffee_bar", label: "Coffee Bar" },
                { id: "hot_kitchen", label: "Hot Kitchen" },
                { id: "bakery_cold", label: "Bakery & Cold" },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                onClick={() => setStation(s.id)}
                className={`rounded-lg px-3 py-1.5 ${
                  station === s.id
                    ? "bg-stone-900 text-white"
                    : "text-stone-600"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {!standalone && (
            <Link
              href="/kds"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Full Screen KDS
            </Link>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
          Kitchen queue is clear! New QR and POS orders appear here automatically.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((order) => {
            const elapsed = minsElapsed(order.createdAt);
            const urgent = elapsed >= 12;
            const visibleItems =
              station === "all"
                ? order.items
                : order.items.filter((i) => i.station === station);

            return (
              <div
                key={order.id}
                className={`flex flex-col justify-between rounded-2xl border-2 bg-white p-4 shadow-sm ${
                  order.status === "ready"
                    ? "border-emerald-400"
                    : urgent
                      ? "border-rose-400"
                      : order.status === "preparing"
                        ? "border-amber-400"
                        : "border-stone-200"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-stone-900 px-2.5 py-0.5 text-xs font-extrabold text-white">
                          {order.tableCode}
                        </span>
                        <span className="text-sm font-extrabold text-stone-900">
                          {order.orderNumber}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-semibold uppercase text-stone-500">
                        {order.orderType.replace("_", " ")} •{" "}
                        {order.petpoojaKotNumber || "KOT"}
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                        urgent
                          ? "bg-rose-100 text-rose-800"
                          : "bg-stone-100 text-stone-700"
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {elapsed}m
                      {urgent && <Flame className="h-3 w-3 text-rose-600" />}
                    </span>
                  </div>

                  <ul className="mt-3 space-y-2 border-t border-stone-100 pt-3 text-xs">
                    {visibleItems.map((line) => (
                      <li
                        key={line.id}
                        className="rounded-xl bg-stone-50 p-2.5"
                      >
                        <div className="flex items-center justify-between font-bold text-stone-900">
                          <span>
                            {line.quantity}× {line.itemName}
                          </span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] uppercase text-stone-500">
                            {line.station.replace("_", " ")}
                          </span>
                        </div>
                        {line.selectedCustomizations.length > 0 && (
                          <p className="mt-0.5 text-[11px] text-stone-600">
                            +{" "}
                            {line.selectedCustomizations
                              .map((c) => c.optionLabel)
                              .join(", ")}
                          </p>
                        )}
                        {line.specialInstructions && (
                          <p className="mt-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
                            Note: {line.specialInstructions}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex gap-2 border-t border-stone-100 pt-3">
                  {order.status === "new" && (
                    <button
                      onClick={() => handleStatus(order.id, "preparing")}
                      className="w-full rounded-xl bg-amber-700 py-2.5 text-xs font-bold text-white hover:bg-amber-800"
                    >
                      Accept & Start Preparing
                    </button>
                  )}
                  {order.status === "preparing" && (
                    <button
                      onClick={() => handleStatus(order.id, "ready")}
                      className="w-full rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      Mark Ready & Notify Waiter
                    </button>
                  )}
                  {order.status === "ready" && (
                    <button
                      onClick={() => handleStatus(order.id, "served")}
                      className="w-full rounded-xl bg-stone-900 py-2.5 text-xs font-bold text-white hover:bg-stone-800"
                    >
                      Delivered to {order.tableCode}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
