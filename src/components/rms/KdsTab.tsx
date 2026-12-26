"use client";

import {
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  ExternalLink,
  Flame,
  Layers,
  Package,
  Printer,
  Timer,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { computeKitchenQueue } from "@/lib/queue";
import type {
  KitchenStation,
  MenuItem,
  OrderRecord,
  OrderStatus,
  OrderType,
} from "@/lib/types";

interface KdsTabProps {
  orders: OrderRecord[];
  menuItems?: MenuItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  standalone?: boolean;
}

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "--:--";
  }
}

function formatServiceBadge(orderType: OrderType, tableCode: string): string {
  if (orderType === "takeaway" || tableCode === "TAKEAWAY") return "PARCEL";
  if (orderType === "delivery" || tableCode === "DELIVERY") return "DELIVERY";
  return tableCode === "COUNTER" ? "DINE-IN • COUNTER" : `DINE-IN • ${tableCode}`;
}

export function KdsTab({
  orders,
  menuItems = [],
  onRefresh,
  onNotify,
  standalone = false,
}: KdsTabProps) {
  const [station, setStation] = useState<"all" | KitchenStation>("all");
  const [modeFilter, setModeFilter] = useState<"all" | "dine_in" | "takeaway">(
    "all"
  );
  const [viewMode, setViewMode] = useState<"both" | "batches" | "queue">(
    "both"
  );
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Tick every 15s so elapsed and countdown prep times update live
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  const snapshot = useMemo(
    () => computeKitchenQueue(orders, menuItems, nowMs),
    [orders, menuItems, nowMs]
  );

  const filteredQueued = useMemo(() => {
    return snapshot.queuedOrders.filter((q) => {
      if (modeFilter !== "all" && q.order.orderType !== modeFilter) {
        return false;
      }
      if (station === "all") return true;
      return q.order.items.some((i) => i.station === station);
    });
  }, [snapshot.queuedOrders, modeFilter, station]);

  const filteredBatches = useMemo(() => {
    return snapshot.dishBatches
      .filter((b) => (station === "all" ? true : b.station === station))
      .map((b) => {
        if (modeFilter === "all") return b;
        const modeTickets = b.tickets.filter((t) => t.orderType === modeFilter);
        return {
          ...b,
          tickets: modeTickets,
          orderCount: modeTickets.length,
          totalQuantity: modeTickets.reduce((s, t) => s + t.quantity, 0),
          soloOrderCount: modeTickets.filter((t) => t.isSingleDish).length,
          comboOrderCount: modeTickets.filter((t) => !t.isSingleDish).length,
        };
      })
      .filter((b) => b.tickets.length > 0);
  }, [snapshot.dishBatches, station, modeFilter]);

  const readyOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status !== "ready") return false;
      if (modeFilter !== "all" && o.orderType !== modeFilter) return false;
      if (station === "all") return true;
      return o.items.some((i) => i.station === station);
    });
  }, [orders, modeFilter, station]);

  const dineInInLine = snapshot.queuedOrders.filter(
    (q) => q.order.orderType === "dine_in"
  ).length;
  const parcelInLine = snapshot.queuedOrders.filter(
    (q) => q.order.orderType === "takeaway"
  ).length;

  const handleStatus = async (orderId: number, status: OrderStatus) => {
    setBusyOrderId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        await onRefresh();
        onNotify(
          status === "ready"
            ? "Done! Order marked Ready & queue updated."
            : status === "served"
              ? "Order delivered / picked up."
              : `Ticket moved to ${status}`
        );
      } else {
        const d = await res.json().catch(() => ({}));
        onNotify(d.error || "Could not update order");
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const handlePrintKot = async (orderId: number, orderNumber: string) => {
    setBusyOrderId(orderId);
    try {
      const res = await fetch("/api/print-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          jobType: "kot",
          targetPrinter: "kitchen",
        }),
      });
      if (res.ok) {
        await onRefresh();
        onNotify(`KOT queued for kitchen printer (${orderNumber}).`);
      } else {
        const d = await res.json().catch(() => ({}));
        onNotify(d.error || "Could not queue KOT print job");
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Kitchen Queue Summary Header */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
              <ChefHat className="h-5 w-5 text-amber-800" />
              Cook Dashboard & Smart Queue
            </h2>
            <p className="text-xs text-stone-500">
              Solo dish batches jump ahead of combo orders; cancelled tickets remove & re-rank automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/display"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Token Display TV
            </Link>
            {!standalone && (
              <Link
                href="/kds"
                target="_blank"
                className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Full Screen Cook View
              </Link>
            )}
          </div>
        </div>

        {/* Live Queue KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-900">
              In Line Now
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-stone-900">
              {snapshot.totalInLine}
            </p>
            <p className="text-[11px] text-amber-900/80">
              {dineInInLine} Dine-In • {parcelInLine} Parcel
            </p>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-stone-600">
              Dishes to Cook
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-stone-900">
              {snapshot.totalDishUnits}
            </p>
            <p className="text-[11px] text-stone-500">
              Across {snapshot.dishBatches.length} active dishes
            </p>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-sky-900">
              Time / Queue ETA
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-stone-900">
              {snapshot.totalInLine > 0 ? `${snapshot.avgWaitMins}m` : "0m"}
            </p>
            <p className="text-[11px] text-sky-900/80">
              {snapshot.totalInLine > 0
                ? `Last order ~${snapshot.maxWaitMins}m`
                : "Kitchen clear"}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-900">
              Ready / Done
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-emerald-900">
              {snapshot.readyCount}
            </p>
            <p className="text-[11px] text-emerald-800">
              Waiting for pickup / waiter
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
          <div className="flex flex-wrap gap-1 rounded-xl border border-stone-200 bg-stone-50 p-1 text-xs font-bold">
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
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-stone-200 bg-stone-50 p-1 text-xs font-bold">
              {(
                [
                  { id: "all", label: "All Types" },
                  { id: "dine_in", label: "Dine-In" },
                  { id: "takeaway", label: "Parcel" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setModeFilter(m.id)}
                  className={`rounded-lg px-2.5 py-1 ${
                    modeFilter === m.id
                      ? "bg-amber-800 text-white"
                      : "text-stone-600"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex rounded-xl border border-stone-200 bg-stone-50 p-1 text-xs font-bold">
              {(
                [
                  { id: "both", label: "Batches + Queue" },
                  { id: "batches", label: "Dish Batches" },
                  { id: "queue", label: "Tickets Only" },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  onClick={() => setViewMode(v.id)}
                  className={`rounded-lg px-2.5 py-1 ${
                    viewMode === v.id
                      ? "bg-stone-900 text-white"
                      : "text-stone-600"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Empty Kitchen State */}
      {filteredQueued.length === 0 && readyOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
          Kitchen line is clear! New Dine-In and Parcel orders appear here automatically.
        </div>
      ) : (
        <>
          {/* SECTION 1: DISH BATCH / SECTION ORDER BOARD */}
          {viewMode !== "queue" && filteredBatches.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
                  <Layers className="h-4 w-4 text-amber-800" />
                  Section Order — Dish Batches ({filteredBatches.length})
                </h3>
                <span className="text-[11px] font-medium text-stone-500">
                  Combines solo + combo orders so you can cook all matching dishes together
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredBatches.map((batch) => (
                  <div
                    key={batch.key}
                    className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-amber-900 px-2.5 py-1 text-sm font-extrabold text-white">
                            {batch.totalQuantity}×
                          </span>
                          <h4 className="text-sm font-extrabold text-stone-900">
                            {batch.itemName}
                          </h4>
                        </div>
                        <p className="mt-1 text-[11px] font-semibold text-stone-500">
                          {batch.orderCount} order{batch.orderCount > 1 ? "s" : ""} •{" "}
                          <span className="text-emerald-700">
                            {batch.soloOrderCount} Solo
                          </span>{" "}
                          •{" "}
                          <span className="text-amber-800">
                            {batch.comboOrderCount} Combo
                          </span>
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700">
                        <Timer className="h-3 w-3" />
                        ~{batch.prepTimeMins}m
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5 border-t border-stone-100 pt-2.5">
                      {batch.tickets.map((ticket) => (
                        <div
                          key={`${batch.key}-${ticket.orderId}`}
                          className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-2.5 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-stone-900 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                                #{ticket.queueNumber}
                              </span>
                              <span className="font-bold text-stone-900">
                                {ticket.quantity}×
                              </span>
                              <span className="font-semibold text-stone-700">
                                {ticket.orderNumber}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  ticket.orderType === "takeaway"
                                    ? "bg-indigo-100 text-indigo-800"
                                    : "bg-amber-100 text-amber-900"
                                }`}
                              >
                                {ticket.orderType === "takeaway"
                                  ? "PARCEL"
                                  : ticket.tableCode}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  ticket.isSingleDish
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-stone-200 text-stone-700"
                                }`}
                              >
                                {ticket.isSingleDish ? "Solo" : "Combo"}
                              </span>
                            </div>
                            {ticket.otherItems.length > 0 && (
                              <p className="mt-0.5 truncate text-[10px] font-medium text-amber-800">
                                + With {ticket.otherItems.join(", ")}
                              </p>
                            )}
                            {ticket.specialInstructions && (
                              <p className="mt-0.5 text-[10px] italic text-stone-600">
                                Note: {ticket.specialInstructions}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={busyOrderId === ticket.orderId}
                            onClick={() => handleStatus(ticket.orderId, "ready")}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" />
                            Done
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* SECTION 2: ORDERED COOK QUEUE TICKETS */}
          {viewMode !== "batches" && filteredQueued.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-stone-900">
                  <Clock className="h-4 w-4 text-amber-800" />
                  Kitchen Queue Line ({filteredQueued.length} In Line)
                </h3>
                <span className="text-[11px] font-medium text-stone-500">
                  Sorted by dish batch quantity, with Solo orders ahead of Combos
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredQueued.map((q) => {
                  const order = q.order;
                  const urgent = q.elapsedMins >= q.basePrepMins + 3;
                  const isParcel =
                    order.orderType === "takeaway" ||
                    order.tableCode === "TAKEAWAY";
                  const visibleItems =
                    station === "all"
                      ? order.items
                      : order.items.filter((i) => i.station === station);

                  return (
                    <div
                      key={order.id}
                      className={`flex flex-col justify-between rounded-2xl border-2 bg-white p-4 shadow-sm ${
                        urgent
                          ? "border-rose-400"
                          : order.status === "preparing"
                            ? "border-amber-400"
                            : "border-stone-200"
                      }`}
                    >
                      <div>
                        {/* Header: Queue # + Dine-In/Parcel + Status */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-lg bg-amber-900 px-2.5 py-0.5 text-sm font-extrabold text-white">
                                #{q.queueNumber}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-extrabold uppercase ${
                                  isParcel
                                    ? "bg-indigo-700 text-white"
                                    : "bg-stone-900 text-white"
                                }`}
                              >
                                {isParcel ? (
                                  <Package className="h-3 w-3" />
                                ) : (
                                  <Utensils className="h-3 w-3" />
                                )}
                                {formatServiceBadge(
                                  order.orderType,
                                  order.tableCode
                                )}
                              </span>
                              <span className="text-xs font-extrabold text-stone-900">
                                {order.orderNumber}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] font-semibold text-stone-500">
                              {order.customerName} •{" "}
                              {order.petpoojaKotNumber || "KOT"}
                            </p>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                              urgent
                                ? "bg-rose-100 text-rose-800"
                                : order.status === "preparing"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-stone-100 text-stone-700"
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {q.elapsedMins}m
                            {urgent && <Flame className="h-3 w-3 text-rose-600" />}
                          </span>
                        </div>

                        {/* Time & Queue Priority Strip */}
                        <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl border border-stone-200 bg-stone-50 p-2 text-center text-[11px]">
                          <div>
                            <span className="block text-[10px] font-semibold uppercase text-stone-400">
                              Prep Time
                            </span>
                            <strong className="text-stone-900">
                              {q.basePrepMins} mins
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[10px] font-semibold uppercase text-stone-400">
                              Est. Ready In
                            </span>
                            <strong className="text-amber-900">
                              ~{q.estimatedWaitMins} mins
                            </strong>
                          </div>
                          <div>
                            <span className="block text-[10px] font-semibold uppercase text-stone-400">
                              Target Time
                            </span>
                            <strong className="text-stone-900">
                              {formatClock(q.estimatedReadyAt)}
                            </strong>
                          </div>
                        </div>

                        <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-950">
                          {q.queueReason}
                        </p>

                        {/* Items */}
                        <ul className="mt-3 space-y-2 border-t border-stone-100 pt-3 text-xs">
                          {visibleItems.map((line) => (
                            <li
                              key={line.id}
                              className="rounded-xl bg-stone-50 p-2.5"
                            >
                              <div className="flex items-center justify-between font-bold text-stone-900">
                                <span className="text-sm">
                                  {line.itemNumber && (
                                    <span className="mr-1.5 rounded bg-stone-200 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-stone-800">
                                      #{line.itemNumber}
                                    </span>
                                  )}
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

                      {/* Clear Action Buttons with Prominent Done */}
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() =>
                            handlePrintKot(order.id, order.orderNumber)
                          }
                          title="Queue thermal KOT for kitchen printer"
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          KOT
                        </button>
                        {order.status === "new" && (
                          <>
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleStatus(order.id, "preparing")}
                              className="flex-1 rounded-xl bg-amber-700 py-2.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50"
                            >
                              Start Prep
                            </button>
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleStatus(order.id, "ready")}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Done
                            </button>
                          </>
                        )}
                        {order.status === "preparing" && (
                          <button
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => handleStatus(order.id, "ready")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-sm font-extrabold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Done — Ready
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SECTION 3: READY ORDERS WAITING FOR HANDOFF */}
          {readyOrders.length > 0 && (
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                Ready for Waiter / Parcel Pickup ({readyOrders.length})
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {readyOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-col justify-between rounded-2xl border-2 border-emerald-400 bg-emerald-50/40 p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-lg bg-stone-900 px-2 py-0.5 text-xs font-bold text-white">
                          {formatServiceBadge(order.orderType, order.tableCode)}
                        </span>
                        <span className="text-xs font-extrabold text-stone-900">
                          {order.orderNumber}
                        </span>
                      </div>
                      <ul className="mt-2 space-y-0.5 text-xs text-stone-700">
                        {order.items.map((l) => (
                          <li key={l.id}>
                            {l.quantity}× {l.itemName}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => handleStatus(order.id, "served")}
                      className="mt-3 w-full rounded-xl bg-stone-900 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50"
                    >
                      {order.orderType === "takeaway"
                        ? "Parcel Handed Over"
                        : `Delivered to ${order.tableCode}`}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
