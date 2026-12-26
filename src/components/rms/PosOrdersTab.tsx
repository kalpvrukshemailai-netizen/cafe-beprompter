"use client";

import {
  Bell,
  CheckCircle2,
  ChefHat,
  Clock,
  Edit3,
  Plus,
  RefreshCw,
  ShoppingBag,
  Truck,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { computeKitchenQueue } from "@/lib/queue";
import type {
  MenuItem,
  OrderRecord,
  OrderStatus,
  OrderType,
  TableInfo,
  WaiterCallRecord,
} from "@/lib/types";

interface PosOrdersTabProps {
  outletId: string;
  tables: TableInfo[];
  menu: MenuItem[];
  orders: OrderRecord[];
  waiterCalls: WaiterCallRecord[];
  canManageDiscountsAndCancels: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function PosOrdersTab({
  outletId,
  tables,
  menu,
  orders,
  waiterCalls,
  canManageDiscountsAndCancels,
  onRefresh,
  onNotify,
}: PosOrdersTabProps) {
  const [orderFilter, setOrderFilter] = useState<"active" | "all">("active");
  const [typeFilter, setTypeFilter] = useState<"all" | OrderType>("all");

  // Staff POS Order Entry State
  const [posOpen, setPosOpen] = useState(false);
  const [posType, setPosType] = useState<OrderType>("dine_in");
  const [posTable, setPosTable] = useState(tables[0]?.code || "T01");
  const [posCustomerName, setPosCustomerName] = useState("");
  const [posCustomerPhone, setPosCustomerPhone] = useState("");
  const [posAddress, setPosAddress] = useState("");
  const [posChannel, setPosChannel] = useState<"direct" | "zomato" | "swiggy">(
    "direct"
  );
  const [posDiscount, setPosDiscount] = useState("");
  const [posDiscountReason, setPosDiscountReason] = useState("");
  const [posCoupon, setPosCoupon] = useState("");
  const [posItemQuery, setPosItemQuery] = useState("");
  const [posLines, setPosLines] = useState<
    { menuItem: MenuItem; quantity: number; note: string }[]
  >([]);
  const [submittingPos, setSubmittingPos] = useState(false);

  // Edit Open Order State
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [addItemId, setAddItemId] = useState<number>(menu[0]?.id || 1);
  const [editDiscount, setEditDiscount] = useState("");
  const [editDiscountReason, setEditDiscountReason] = useState("");

  const openCalls = waiterCalls.filter((w) => w.status !== "resolved");
  const queueSnapshot = useMemo(
    () => computeKitchenQueue(orders, menu),
    [orders, menu]
  );

  const visibleOrders = orders.filter((o) => {
    if (typeFilter !== "all" && o.orderType !== typeFilter) return false;
    if (orderFilter === "active") {
      return (
        o.status !== "cancelled" &&
        (o.status !== "served" ||
          (o.paymentStatus !== "paid" && o.paymentStatus !== "refunded"))
      );
    }
    return true;
  });

  const addToPosCart = (item: MenuItem) => {
    if (!item.isAvailable) return;
    setPosLines((prev) => {
      const existing = prev.find((l) => l.menuItem.id === item.id);
      if (existing) {
        return prev.map((l) =>
          l.menuItem.id === item.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { menuItem: item, quantity: 1, note: "" }];
    });
  };

  const handleSubmitPosOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (posLines.length === 0 || submittingPos) return;
    setSubmittingPos(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outletId,
          orderType: posType,
          tableCode: posType === "dine_in" ? posTable : undefined,
          deliveryAddress: posAddress,
          deliveryChannel: posChannel,
          customerName: posCustomerName || "Walk-in Guest",
          customerPhone: posCustomerPhone,
          couponCode: posCoupon.trim() || undefined,
          manualDiscount:
            canManageDiscountsAndCancels && Number(posDiscount) > 0
              ? Number(posDiscount)
              : undefined,
          discountReason: posDiscountReason || undefined,
          items: posLines.map((l) => ({
            menuItemId: l.menuItem.id,
            quantity: l.quantity,
            selectedCustomizations: [],
            specialInstructions: l.note,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || "Failed to create POS order");
        return;
      }
      setPosLines([]);
      setPosCustomerName("");
      setPosCustomerPhone("");
      setPosAddress("");
      setPosDiscount("");
      setPosDiscountReason("");
      setPosCoupon("");
      setPosOpen(false);
      await onRefresh();
      onNotify(
        `POS Order ${data.order.orderNumber} created & synced (${data.order.petpoojaKotNumber || "POS"})`
      );
    } finally {
      setSubmittingPos(false);
    }
  };

  const handleOrderStatus = async (orderId: number, status: OrderStatus) => {
    let cancelReason: string | undefined;
    if (status === "cancelled") {
      const reason = window.prompt("Enter cancellation reason (audit log):", "Guest changed mind");
      if (reason === null) return;
      cancelReason = reason || "Cancelled by manager";
    }
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, cancelReason }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Action not permitted");
      return;
    }
    await onRefresh();
    onNotify(`Order updated to ${status}`);
  };

  const handleDispatch = async (
    orderId: number,
    dispatchStatus: "pending" | "packed" | "out_for_delivery" | "delivered"
  ) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dispatchStatus }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify(`Dispatch updated to ${dispatchStatus.replace(/_/g, " ")}`);
    }
  };

  const handleEditOrderAddItem = async () => {
    if (!editingOrder) return;
    const res = await fetch(`/api/orders/${editingOrder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        editOrder: {
          addItem: { menuItemId: addItemId, quantity: 1 },
        },
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingOrder(data.order);
      await onRefresh();
      onNotify(`Added item to ${data.order.orderNumber}`);
    }
  };

  const handleEditOrderQty = async (orderItemId: number, quantity: number) => {
    if (!editingOrder) return;
    const res = await fetch(`/api/orders/${editingOrder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        editOrder: {
          updateItemQty: { orderItemId, quantity },
        },
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingOrder(data.order);
      await onRefresh();
    }
  };

  const handleApplyEditDiscount = async () => {
    if (!editingOrder) return;
    const res = await fetch(`/api/orders/${editingOrder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        editOrder: {
          discountAmount: Number(editDiscount || 0),
          discountReason: editDiscountReason || "Manager discount",
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Permission denied");
      return;
    }
    setEditingOrder(data.order);
    await onRefresh();
    onNotify("Discount updated");
  };

  const handleWaiterCallAction = async (
    callId: number,
    status: "acknowledged" | "resolved"
  ) => {
    const res = await fetch(`/api/waiter-calls/${callId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await onRefresh();
  };

  const handleRetryPetpooja = async (orderId: number) => {
    const res = await fetch("/api/petpooja/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "retry_order", orderId }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify("Order re-synced to Petpooja POS");
    }
  };

  return (
    <div className="space-y-6">
      {/* Staff POS Action Bar + Open Waiter Calls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="text-sm font-bold text-stone-900">
            POS Order Entry (Dine-In, Takeaway & Delivery)
          </h2>
          <p className="text-xs text-stone-500">
            Take staff orders, edit open tickets, apply controlled discounts, and track delivery dispatch.
          </p>
        </div>
        <button
          onClick={() => setPosOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-800 px-4 py-2 text-xs font-bold text-white hover:bg-amber-900"
        >
          <Plus className="h-4 w-4" />
          {posOpen ? "Close POS Terminal" : "New POS Order"}
        </button>
      </div>

      {/* Collapsible Staff POS Order Terminal */}
      {posOpen && (
        <form
          onSubmit={handleSubmitPosOrder}
          className="grid gap-4 rounded-2xl border-2 border-amber-300 bg-white p-5 shadow-sm lg:grid-cols-12"
        >
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "dine_in", label: "Dine-In" },
                  { id: "takeaway", label: "Takeaway / Pickup" },
                  { id: "delivery", label: "Delivery" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPosType(t.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    posType === t.id
                      ? "bg-stone-900 text-white"
                      : "border border-stone-200 bg-stone-50 text-stone-700"
                  }`}
                >
                  {t.id === "takeaway" ? "Parcel / Takeaway" : t.label}
                </button>
              ))}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {posType === "dine_in" && (
                <select
                  value={posTable}
                  onChange={(e) => setPosTable(e.target.value)}
                  className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold"
                >
                  {tables.map((t) => (
                    <option key={t.id} value={t.code}>
                      {t.name} ({t.status})
                    </option>
                  ))}
                </select>
              )}
              {posType === "delivery" && (
                <select
                  value={posChannel}
                  onChange={(e) =>
                    setPosChannel(
                      e.target.value as "direct" | "zomato" | "swiggy"
                    )
                  }
                  className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold"
                >
                  <option value="direct">Direct Delivery</option>
                  <option value="zomato">Zomato Channel</option>
                  <option value="swiggy">Swiggy Channel</option>
                </select>
              )}
              <input
                value={posCustomerName}
                onChange={(e) => setPosCustomerName(e.target.value)}
                placeholder="Guest Name"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <input
                value={posCustomerPhone}
                onChange={(e) => setPosCustomerPhone(e.target.value)}
                placeholder="10-digit Phone"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
            </div>

            {posType === "delivery" && (
              <input
                required
                value={posAddress}
                onChange={(e) => setPosAddress(e.target.value)}
                placeholder="Delivery address & landmark..."
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase text-stone-500">
                Tap Menu Items or Enter Item #
              </p>
              <input
                type="text"
                value={posItemQuery}
                onChange={(e) => setPosItemQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const raw = posItemQuery.trim().replace(/^#/, "").toLowerCase();
                    if (!raw) return;
                    const exact =
                      menu.find(
                        (m) =>
                          m.isAvailable &&
                          (m.itemNumber || String(m.id)).toLowerCase() === raw
                      ) ||
                      menu.find(
                        (m) =>
                          m.isAvailable &&
                          m.name.toLowerCase().includes(raw)
                      );
                    if (exact) {
                      addToPosCart(exact);
                      setPosItemQuery("");
                    }
                  }
                }}
                placeholder="Type # (e.g. 101) + Enter or filter..."
                className="w-56 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs"
              />
            </div>
            <div className="grid max-h-60 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {menu
                .filter((m) => {
                  const q = posItemQuery.trim().replace(/^#/, "").toLowerCase();
                  if (!q) return true;
                  return (
                    (m.itemNumber || String(m.id)).toLowerCase().includes(q) ||
                    m.name.toLowerCase().includes(q)
                  );
                })
                .map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={!m.isAvailable}
                  onClick={() => addToPosCart(m)}
                  className={`rounded-xl border p-2.5 text-left text-xs transition ${
                    m.isAvailable
                      ? "border-stone-200 bg-stone-50 hover:border-amber-700 hover:bg-amber-50"
                      : "border-stone-100 bg-stone-100 opacity-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="rounded bg-stone-200/80 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-stone-800">
                      #{m.itemNumber || m.id}
                    </span>
                    <span className="text-[11px] font-bold text-amber-800">
                      ₹{m.price}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-bold text-stone-900">
                    {m.name}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl bg-stone-50 p-4 lg:col-span-5">
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase text-stone-700">
                <ShoppingBag className="h-4 w-4 text-amber-800" />
                Current POS Ticket ({posLines.length})
              </h3>
              <div className="mt-2 max-h-44 space-y-2 overflow-y-auto">
                {posLines.length === 0 ? (
                  <p className="text-xs text-stone-400">No items selected yet.</p>
                ) : (
                  posLines.map((l) => (
                    <div
                      key={l.menuItem.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs border border-stone-200"
                    >
                      <span className="truncate font-semibold">
                        <span className="mr-1 font-mono text-[11px] text-stone-500">
                          #{l.menuItem.itemNumber || l.menuItem.id}
                        </span>
                        {l.quantity}× {l.menuItem.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPosLines((prev) =>
                              prev
                                .map((x) =>
                                  x.menuItem.id === l.menuItem.id
                                    ? { ...x, quantity: x.quantity - 1 }
                                    : x
                                )
                                .filter((x) => x.quantity > 0)
                            )
                          }
                          className="rounded bg-stone-200 px-1.5 font-bold"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPosLines((prev) =>
                              prev.map((x) =>
                                x.menuItem.id === l.menuItem.id
                                  ? { ...x, quantity: x.quantity + 1 }
                                  : x
                              )
                            )
                          }
                          className="rounded bg-stone-200 px-1.5 font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <input
                  value={posCoupon}
                  onChange={(e) => setPosCoupon(e.target.value.toUpperCase())}
                  placeholder="Coupon (WELCOME10)"
                  className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs"
                />
                {canManageDiscountsAndCancels && (
                  <input
                    type="number"
                    min={0}
                    value={posDiscount}
                    onChange={(e) => setPosDiscount(e.target.value)}
                    placeholder="Manual Discount ₹"
                    className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                )}
              </div>
              {canManageDiscountsAndCancels && Number(posDiscount) > 0 && (
                <input
                  value={posDiscountReason}
                  onChange={(e) => setPosDiscountReason(e.target.value)}
                  placeholder="Discount reason (e.g. VIP / Staff comp)"
                  className="mt-2 w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={posLines.length === 0 || submittingPos}
              className="mt-4 w-full rounded-xl bg-stone-900 py-2.5 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50"
            >
              {submittingPos
                ? "Creating Ticket..."
                : `Send Ticket • ₹${posLines.reduce(
                    (s, l) => s + l.menuItem.price * l.quantity,
                    0
                  )}`}
            </button>
          </div>
        </form>
      )}

      {/* Open Waiter Requests */}
      {openCalls.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
          <h3 className="flex items-center gap-2 text-sm font-bold text-amber-950">
            <Bell className="h-4 w-4 text-amber-700" />
            Live Waiter & Assistance Calls ({openCalls.length})
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {openCalls.map((call) => (
              <div
                key={call.id}
                className="flex flex-col justify-between rounded-xl border border-amber-200 bg-white p-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-amber-900 px-2 py-0.5 text-xs font-bold text-white">
                      {call.tableName}
                    </span>
                    <span className="text-[11px] font-semibold uppercase text-amber-900">
                      {call.requestType.replace("_", " ")}
                    </span>
                  </div>
                  {call.note && (
                    <p className="mt-1.5 text-xs text-stone-700">
                      &ldquo;{call.note}&rdquo;
                    </p>
                  )}
                </div>
                <div className="mt-3 flex gap-2">
                  {call.status === "open" && (
                    <button
                      onClick={() =>
                        handleWaiterCallAction(call.id, "acknowledged")
                      }
                      className="flex-1 rounded-lg border border-amber-700 py-1 text-xs font-bold text-amber-900"
                    >
                      Acknowledge
                    </button>
                  )}
                  <button
                    onClick={() => handleWaiterCallAction(call.id, "resolved")}
                    className="flex-1 rounded-lg bg-emerald-700 py-1 text-xs font-bold text-white"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Orders Queue Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
          <ChefHat className="h-5 w-5 text-amber-800" />
          Live Orders Queue ({visibleOrders.length})
        </h2>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-xl border border-stone-200 bg-white p-1 text-xs font-semibold">
            {(["all", "dine_in", "takeaway", "delivery"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`rounded-lg px-2.5 py-1 capitalize ${
                  typeFilter === t
                    ? "bg-amber-800 text-white"
                    : "text-stone-600"
                }`}
              >
                {t.replace("_", "-")}
              </button>
            ))}
          </div>
          <div className="flex rounded-xl border border-stone-200 bg-white p-1 text-xs font-semibold">
            <button
              onClick={() => setOrderFilter("active")}
              className={`rounded-lg px-3 py-1 ${
                orderFilter === "active"
                  ? "bg-stone-900 text-white"
                  : "text-stone-600"
              }`}
            >
              Active
            </button>
            <button
              onClick={() => setOrderFilter("all")}
              className={`rounded-lg px-3 py-1 ${
                orderFilter === "all"
                  ? "bg-stone-900 text-white"
                  : "text-stone-600"
              }`}
            >
              All
            </button>
          </div>
        </div>
      </div>

      {/* Order Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleOrders.map((order) => {
          const qInfo = queueSnapshot.byOrderId[order.id];
          return (
          <div
            key={order.id}
            className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {qInfo && (
                      <span className="rounded-lg bg-amber-900 px-2 py-0.5 text-xs font-extrabold text-white">
                        #{qInfo.queueNumber}
                      </span>
                    )}
                    <span className="rounded-lg bg-stone-900 px-2 py-0.5 text-xs font-bold text-white">
                      {order.tableCode}
                    </span>
                    <span className="text-sm font-extrabold text-stone-900">
                      {order.orderNumber}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        order.orderType === "takeaway"
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {order.orderType === "takeaway"
                        ? "Parcel"
                        : order.orderType.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    {order.customerName} •{" "}
                    {new Date(order.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {qInfo && (
                      <span className="ml-1.5 inline-flex items-center gap-0.5 font-semibold text-amber-900">
                        • <Clock className="inline h-3 w-3" /> ~{qInfo.estimatedWaitMins}m
                      </span>
                    )}
                  </p>
                  {order.deliveryAddress && (
                    <p className="mt-0.5 text-[11px] text-sky-800">
                      <Truck className="mr-1 inline h-3 w-3" />
                      {order.deliveryAddress}
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      order.status === "new"
                        ? "bg-rose-100 text-rose-800"
                        : order.status === "preparing"
                          ? "bg-amber-100 text-amber-900"
                          : order.status === "ready"
                            ? "bg-sky-100 text-sky-800"
                            : order.status === "served"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-stone-200 text-stone-600"
                    }`}
                  >
                    {order.status}
                  </span>
                  <p className="mt-1 text-sm font-extrabold text-stone-900">
                    ₹{order.totalAmount}
                  </p>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between rounded-lg bg-stone-50 px-2.5 py-1 text-[11px]">
                <span className="text-stone-600">
                  Petpooja:{" "}
                  <strong
                    className={
                      order.petpoojaSyncStatus === "synced"
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }
                  >
                    {order.petpoojaKotNumber || order.petpoojaSyncStatus}
                  </strong>
                </span>
                {order.petpoojaSyncStatus !== "synced" && (
                  <button
                    onClick={() => handleRetryPetpooja(order.id)}
                    className="inline-flex items-center gap-1 font-bold text-amber-800"
                  >
                    <RefreshCw className="h-3 w-3" /> Retry
                  </button>
                )}
              </div>

              <ul className="mt-3 space-y-1 border-t border-stone-100 pt-2 text-xs">
                {order.items.map((line) => (
                  <li key={line.id} className="flex justify-between">
                    <span className="font-medium text-stone-800">
                      {line.quantity}× {line.itemName}
                    </span>
                    <span>₹{line.lineTotal}</span>
                  </li>
                ))}
                {order.discountAmount > 0 && (
                  <li className="flex justify-between text-emerald-700">
                    <span>Discount ({order.discountReason || "Offer"})</span>
                    <span>-₹{order.discountAmount}</span>
                  </li>
                )}
              </ul>
            </div>

            <div className="mt-4 space-y-2 border-t border-stone-100 pt-3">
              {/* Kitchen Progression & Edit */}
              <div className="flex flex-wrap gap-1.5">
                {order.status === "new" && (
                  <button
                    onClick={() => handleOrderStatus(order.id, "preparing")}
                    className="flex-1 rounded-lg bg-amber-700 py-1.5 text-xs font-bold text-white"
                  >
                    Accept & Prep
                  </button>
                )}
                {order.status === "preparing" && (
                  <button
                    onClick={() => handleOrderStatus(order.id, "ready")}
                    className="flex-1 rounded-lg bg-sky-700 py-1.5 text-xs font-bold text-white"
                  >
                    Ready & Notify
                  </button>
                )}
                {order.status === "ready" && (
                  <button
                    onClick={() => handleOrderStatus(order.id, "served")}
                    className="flex-1 rounded-lg bg-emerald-700 py-1.5 text-xs font-bold text-white"
                  >
                    Deliver to Table
                  </button>
                )}
                {order.status === "served" && (
                  <span className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-50 py-1.5 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Served
                  </span>
                )}
                {order.status !== "cancelled" && order.status !== "served" && (
                  <>
                    <button
                      onClick={() => {
                        setEditingOrder(order);
                        setEditDiscount(String(order.discountAmount || ""));
                        setEditDiscountReason(order.discountReason || "");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    {canManageDiscountsAndCancels && (
                      <button
                        onClick={() => handleOrderStatus(order.id, "cancelled")}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* Takeaway & Delivery Dispatch Tracker */}
              {order.orderType !== "dine_in" && order.status !== "cancelled" && (
                <div className="flex items-center justify-between rounded-lg bg-sky-50 px-2.5 py-1.5 text-[11px]">
                  <span className="font-semibold text-sky-900">
                    Dispatch: {(order.dispatchStatus || "pending").replace(/_/g, " ")}
                  </span>
                  <select
                    value={order.dispatchStatus || "pending"}
                    onChange={(e) =>
                      handleDispatch(
                        order.id,
                        e.target.value as
                          | "pending"
                          | "packed"
                          | "out_for_delivery"
                          | "delivered"
                      )
                    }
                    className="rounded border border-sky-200 bg-white px-1.5 py-0.5 text-[10px] font-bold"
                  >
                    <option value="pending">Pending</option>
                    <option value="packed">Packed</option>
                    <option value="out_for_delivery">Out for Delivery</option>
                    <option value="delivered">Delivered</option>
                  </select>
                </div>
              )}
            </div>
          </div>
          );
        })}
      </div>

      {/* Edit Open Order Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-900">
                Edit Order {editingOrder.orderNumber} ({editingOrder.tableName})
              </h3>
              <button
                onClick={() => setEditingOrder(null)}
                className="text-xs font-bold text-stone-500"
              >
                Close
              </button>
            </div>

            <div className="mt-3 space-y-2 text-xs">
              {editingOrder.items.map((line) => (
                <div
                  key={line.id}
                  className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2"
                >
                  <span className="font-semibold">{line.itemName}</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        handleEditOrderQty(line.id, line.quantity - 1)
                      }
                      className="rounded bg-stone-200 px-2 py-0.5 font-bold"
                    >
                      -
                    </button>
                    <span>{line.quantity}</span>
                    <button
                      onClick={() =>
                        handleEditOrderQty(line.id, line.quantity + 1)
                      }
                      className="rounded bg-stone-200 px-2 py-0.5 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex gap-2">
              <select
                value={addItemId}
                onChange={(e) => setAddItemId(Number(e.target.value))}
                className="flex-1 rounded-xl border border-stone-200 px-2.5 py-2 text-xs"
              >
                {menu
                  .filter((m) => m.isAvailable)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (₹{m.price})
                    </option>
                  ))}
              </select>
              <button
                onClick={handleEditOrderAddItem}
                className="rounded-xl bg-amber-800 px-3 py-2 text-xs font-bold text-white"
              >
                + Add
              </button>
            </div>

            {canManageDiscountsAndCancels && (
              <div className="mt-4 space-y-2 border-t border-stone-100 pt-3">
                <p className="text-[11px] font-bold uppercase text-stone-500">
                  Controlled Discount
                </p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={editDiscount}
                    onChange={(e) => setEditDiscount(e.target.value)}
                    placeholder="Amount ₹"
                    className="w-28 rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={editDiscountReason}
                    onChange={(e) => setEditDiscountReason(e.target.value)}
                    placeholder="Reason"
                    className="flex-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    onClick={handleApplyEditDiscount}
                    className="rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
