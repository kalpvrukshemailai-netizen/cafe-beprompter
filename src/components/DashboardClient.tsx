"use client";

import {
  Activity,
  AlertCircle,
  BarChart3,
  Bell,
  CheckCircle2,
  ChefHat,
  Coffee,
  ExternalLink,
  Laptop,
  LogOut,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Settings,
  Star,
  Store,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type {
  AnalyticsSummary,
  CafeSettings,
  CustomerProfile,
  FeedbackRecord,
  MenuCategory,
  MenuItem,
  OrderRecord,
  OrderStatus,
  PetpoojaSyncLog,
  TableInfo,
  WaiterCallRecord,
} from "@/lib/types";

interface TableWithQr extends TableInfo {
  url?: string;
  qrDataUrl?: string;
}

interface DashboardClientProps {
  adminEmail: string;
  initialSettings: CafeSettings;
  initialTables: TableInfo[];
  initialCategories: MenuCategory[];
  initialMenu: MenuItem[];
  initialOrders: OrderRecord[];
  initialWaiterCalls: WaiterCallRecord[];
  initialAnalytics: AnalyticsSummary;
  initialFeedback: FeedbackRecord[];
  initialCustomers: CustomerProfile[];
  initialLogs: PetpoojaSyncLog[];
}

export function DashboardClient({
  adminEmail,
  initialSettings,
  initialTables,
  initialCategories,
  initialMenu,
  initialOrders,
  initialWaiterCalls,
  initialAnalytics,
  initialFeedback,
  initialCustomers,
  initialLogs,
}: DashboardClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "live" | "tables" | "menu" | "analytics" | "petpooja" | "settings"
  >("live");
  const [settings, setSettings] = useState<CafeSettings>(initialSettings);
  const [tables, setTables] = useState<TableWithQr[]>(initialTables);
  const [categories] = useState<MenuCategory[]>(initialCategories);
  const [menu, setMenu] = useState<MenuItem[]>(initialMenu);
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [waiterCalls, setWaiterCalls] =
    useState<WaiterCallRecord[]>(initialWaiterCalls);
  const [analytics, setAnalytics] =
    useState<AnalyticsSummary>(initialAnalytics);
  const [feedback, setFeedback] = useState<FeedbackRecord[]>(initialFeedback);
  const [customers, setCustomers] =
    useState<CustomerProfile[]>(initialCustomers);
  const [logs, setLogs] = useState<PetpoojaSyncLog[]>(initialLogs);
  const [sseConnected, setSseConnected] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // Filters & forms
  const [orderFilter, setOrderFilter] = useState<"active" | "all">("active");
  const [newTableCode, setNewTableCode] = useState("");
  const [newTableName, setNewTableName] = useState("");
  const [newTableZone, setNewTableZone] = useState("Main Floor");
  const [newTableSeats, setNewTableSeats] = useState(4);

  const [newItemName, setNewItemName] = useState("");
  const [newItemCat, setNewItemCat] = useState(initialCategories[0]?.id || 1);
  const [newItemPrice, setNewItemPrice] = useState("");
  const [newItemPpId, setNewItemPpId] = useState("");
  const [newItemDesc, setNewItemDesc] = useState("");
  const [newItemVeg, setNewItemVeg] = useState(true);

  const [settingsDraft, setSettingsDraft] =
    useState<CafeSettings>(initialSettings);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const notify = useCallback((msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner((p) => (p === msg ? null : p)), 4000);
  }, []);

  const refreshAll = useCallback(async (withQr = false) => {
    try {
      const [
        ordersRes,
        callsRes,
        tablesRes,
        menuRes,
        analyticsRes,
        ppRes,
        settingsRes,
        fbRes,
        custRes,
      ] = await Promise.all([
        fetch("/api/orders", { cache: "no-store" }),
        fetch("/api/waiter-calls", { cache: "no-store" }),
        fetch(`/api/tables${withQr ? "?includeQr=1" : ""}`, {
          cache: "no-store",
        }),
        fetch("/api/menu", { cache: "no-store" }),
        fetch("/api/analytics", { cache: "no-store" }),
        fetch("/api/petpooja/sync", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/feedback", { cache: "no-store" }),
        fetch("/api/customers", { cache: "no-store" }),
      ]);

      if (ordersRes.ok) setOrders((await ordersRes.json()).orders);
      if (callsRes.ok) setWaiterCalls((await callsRes.json()).waiterCalls);
      if (tablesRes.ok) setTables((await tablesRes.json()).tables);
      if (menuRes.ok) setMenu((await menuRes.json()).items);
      if (analyticsRes.ok) setAnalytics((await analyticsRes.json()).analytics);
      if (ppRes.ok) setLogs((await ppRes.json()).logs);
      if (settingsRes.ok) {
        const s = (await settingsRes.json()).settings;
        setSettings(s);
      }
      if (fbRes.ok) setFeedback((await fbRes.json()).feedback);
      if (custRes.ok) setCustomers((await custRes.json()).customers);
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as { type?: string };
        if (data.type && data.type !== "connected") {
          void refreshAll(tab === "tables");
        }
      } catch {
        // ignore
      }
    };
    return () => es.close();
  }, [refreshAll, tab]);

  // Load QR codes when opening Tables tab
  useEffect(() => {
    if (tab === "tables") {
      fetch(`/api/tables?includeQr=1&origin=${encodeURIComponent(window.location.origin)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.tables) setTables(d.tables);
        })
        .catch(() => {});
    }
  }, [tab]);

  const handleOrderStatus = async (orderId: number, status: OrderStatus) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await refreshAll();
      notify(`Order updated to "${status}"`);
    }
  };

  const handleMarkPaid = async (
    orderId: number,
    method: "upi" | "cash"
  ) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentAction: "mark_paid",
        paymentMethod: method,
      }),
    });
    if (res.ok) {
      await refreshAll();
      notify(`Marked paid via ${method.toUpperCase()}`);
    }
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
    if (res.ok) {
      await refreshAll();
    }
  };

  const handleToggleItem = async (item: MenuItem) => {
    const res = await fetch(`/api/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    if (res.ok) {
      await refreshAll();
      notify(
        `${item.name} marked ${!item.isAvailable ? "Available" : "Sold Out"}`
      );
    }
  };

  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: Number(newItemCat),
        name: newItemName,
        price: Number(newItemPrice),
        petpoojaItemId: newItemPpId,
        description: newItemDesc,
        isVeg: newItemVeg,
      }),
    });
    if (res.ok) {
      setNewItemName("");
      setNewItemPrice("");
      setNewItemPpId("");
      setNewItemDesc("");
      await refreshAll();
      notify("Menu item added!");
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: newTableCode,
        name: newTableName,
        zone: newTableZone,
        seats: Number(newTableSeats),
      }),
    });
    if (res.ok) {
      setNewTableCode("");
      setNewTableName("");
      await refreshAll(true);
      notify("New table & QR code generated!");
    }
  };

  const handleResetTable = async (code: string) => {
    await fetch(`/api/tables/${encodeURIComponent(code)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "available" }),
    });
    await refreshAll(true);
  };

  const handleRetryPetpooja = async (orderId: number) => {
    const res = await fetch("/api/petpooja/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "retry_order", orderId }),
    });
    if (res.ok) {
      await refreshAll();
      notify("Order re-synced to Petpooja POS");
    }
  };

  const handleSimulatePetpoojaWebhook = async (
    orderNumber: string,
    posStatus: OrderStatus,
    markPaid = false
  ) => {
    const res = await fetch("/api/petpooja/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "webhook_status",
        orderNumber,
        posStatus,
        markPaid,
        paymentMethod: "cash",
      }),
    });
    if (res.ok) {
      await refreshAll();
      notify(
        `Petpooja Desktop POS webhook updated ${orderNumber} -> ${posStatus}`
      );
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settingsDraft),
    });
    if (res.ok) {
      const updated = (await res.json()).settings;
      setSettings(updated);
      setSettingsDraft(updated);
      notify("Cafe & Petpooja settings saved!");
    }
  };

  const openCalls = waiterCalls.filter((w) => w.status !== "resolved");
  const visibleOrders =
    orderFilter === "active"
      ? orders.filter(
          (o) =>
            o.status !== "cancelled" &&
            (o.status !== "served" || o.paymentStatus !== "paid")
        )
      : orders;

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      {/* Top Admin Header */}
      <header className="no-print sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-900 text-amber-400">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-stone-900">
                  {settings.cafeName} — Staff & Admin Dashboard
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    sseConnected
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-stone-200 text-stone-600"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  Live Feed
                </span>
              </div>
              <p className="text-xs text-stone-500">
                Powered by <strong>{settings.poweredBy}</strong> • Petpooja
                POS:{" "}
                <span className="font-semibold text-stone-700">
                  {settings.petpoojaMode === "official_api"
                    ? "Official API"
                    : "Sandbox Simulator"}{" "}
                  ({settings.petpoojaRestaurantId})
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {openCalls.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-bold text-white animate-pulse">
                <Bell className="h-3.5 w-3.5" />
                {openCalls.length} Waiter{" "}
                {openCalls.length === 1 ? "Call" : "Calls"}
              </span>
            )}
            <Link
              href="/t/T03"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Customer Demo (T03)
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              QR Scanner
            </Link>
            <button
              onClick={handleLogout}
              title={`Signed in as ${adminEmail}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              <LogOut className="h-3.5 w-3.5 text-amber-400" />
              Logout
            </button>
          </div>
        </div>

        {/* Navigation Bar */}
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {[
            { id: "live", label: "Live Orders & Calls", icon: Activity },
            { id: "tables", label: "Tables & QR Codes", icon: QrCode },
            { id: "menu", label: "Menu Manager", icon: UtensilsCrossed },
            { id: "analytics", label: "Sales, CRM & Reviews", icon: BarChart3 },
            { id: "petpooja", label: "Petpooja POS Bridge", icon: Laptop },
            { id: "settings", label: "Settings", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === item.id
                    ? "bg-amber-800 text-white shadow-xs"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        {banner && (
          <div className="no-print mb-4 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm">
            {banner}
          </div>
        )}

        {/* TAB 1: LIVE ORDERS & WAITER CALLS */}
        {tab === "live" && (
          <div className="space-y-6">
            {/* Open Waiter Requests */}
            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900">
                  <Bell className="h-4 w-4 text-amber-700" />
                  Live Waiter & Assistance Calls ({openCalls.length})
                </h2>
              </div>

              {openCalls.length === 0 ? (
                <p className="mt-2 text-xs text-stone-500">
                  No open waiter calls right now.
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {openCalls.map((call) => (
                    <div
                      key={call.id}
                      className="flex flex-col justify-between rounded-xl border border-amber-200 bg-amber-50/70 p-3.5"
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
                          <p className="mt-2 text-xs text-stone-700">
                            &ldquo;{call.note}&rdquo;
                          </p>
                        )}
                        <p className="mt-1 text-[10px] text-stone-500">
                          {new Date(call.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          • Status: {call.status}
                        </p>
                      </div>

                      <div className="mt-3 flex gap-2">
                        {call.status === "open" && (
                          <button
                            onClick={() =>
                              handleWaiterCallAction(call.id, "acknowledged")
                            }
                            className="flex-1 rounded-lg border border-amber-700 bg-white py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                          >
                            Acknowledge
                          </button>
                        )}
                        <button
                          onClick={() =>
                            handleWaiterCallAction(call.id, "resolved")
                          }
                          className="flex-1 rounded-lg bg-emerald-700 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                        >
                          Resolve
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Kitchen & Counter Orders */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
                  <ChefHat className="h-5 w-5 text-amber-800" />
                  Kitchen & Billing Queue ({visibleOrders.length})
                </h2>
                <div className="flex rounded-xl border border-stone-200 bg-white p-1 text-xs font-semibold">
                  <button
                    onClick={() => setOrderFilter("active")}
                    className={`rounded-lg px-3 py-1 ${
                      orderFilter === "active"
                        ? "bg-stone-900 text-white"
                        : "text-stone-600"
                    }`}
                  >
                    Active Queue
                  </button>
                  <button
                    onClick={() => setOrderFilter("all")}
                    className={`rounded-lg px-3 py-1 ${
                      orderFilter === "all"
                        ? "bg-stone-900 text-white"
                        : "text-stone-600"
                    }`}
                  >
                    All Today
                  </button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {visibleOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-stone-900 px-2 py-0.5 text-xs font-bold text-white">
                              {order.tableCode}
                            </span>
                            <span className="text-sm font-extrabold text-stone-900">
                              {order.orderNumber}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-stone-500">
                            {order.customerName} •{" "}
                            {new Date(order.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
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

                      {/* Petpooja Sync Badge */}
                      <div className="mt-2.5 flex items-center justify-between rounded-lg bg-stone-50 px-2.5 py-1.5 text-[11px]">
                        <span className="font-medium text-stone-600">
                          Petpooja:{" "}
                          <strong
                            className={
                              order.petpoojaSyncStatus === "synced"
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }
                          >
                            {order.petpoojaSyncStatus === "synced"
                              ? `${order.petpoojaKotNumber} (${order.petpoojaOrderId})`
                              : order.petpoojaSyncStatus}
                          </strong>
                        </span>
                        {order.petpoojaSyncStatus !== "synced" && (
                          <button
                            onClick={() => handleRetryPetpooja(order.id)}
                            className="inline-flex items-center gap-1 font-bold text-amber-800 hover:underline"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Retry
                          </button>
                        )}
                      </div>

                      <ul className="mt-3 space-y-1.5 border-t border-stone-100 pt-2.5 text-xs">
                        {order.items.map((line) => (
                          <li key={line.id}>
                            <div className="flex justify-between font-semibold text-stone-800">
                              <span>
                                {line.quantity}× {line.itemName}
                              </span>
                              <span>₹{line.lineTotal}</span>
                            </div>
                            {line.selectedCustomizations.length > 0 && (
                              <p className="text-[11px] text-stone-500">
                                {line.selectedCustomizations
                                  .map((c) => c.optionLabel)
                                  .join(", ")}
                              </p>
                            )}
                            {line.specialInstructions && (
                              <p className="text-[11px] font-medium text-amber-800">
                                Note: {line.specialInstructions}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Kitchen & Payment Controls */}
                    <div className="mt-4 space-y-2 border-t border-stone-100 pt-3">
                      <div className="grid grid-cols-3 gap-1.5">
                        {order.status === "new" && (
                          <button
                            onClick={() =>
                              handleOrderStatus(order.id, "preparing")
                            }
                            className="col-span-2 rounded-lg bg-amber-700 py-1.5 text-xs font-bold text-white hover:bg-amber-800"
                          >
                            Start Preparing
                          </button>
                        )}
                        {order.status === "preparing" && (
                          <button
                            onClick={() => handleOrderStatus(order.id, "ready")}
                            className="col-span-2 rounded-lg bg-sky-700 py-1.5 text-xs font-bold text-white hover:bg-sky-800"
                          >
                            Mark Ready
                          </button>
                        )}
                        {order.status === "ready" && (
                          <button
                            onClick={() =>
                              handleOrderStatus(order.id, "served")
                            }
                            className="col-span-2 rounded-lg bg-emerald-700 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                          >
                            Mark Served
                          </button>
                        )}
                        {order.status === "served" && (
                          <span className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-50 py-1.5 text-xs font-bold text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Served
                          </span>
                        )}
                        {order.status !== "cancelled" &&
                          order.status !== "served" && (
                            <button
                              onClick={() =>
                                handleOrderStatus(order.id, "cancelled")
                              }
                              className="rounded-lg border border-stone-200 py-1.5 text-xs font-semibold text-stone-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                              Cancel
                            </button>
                          )}
                      </div>

                      {/* Settlement Row */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-bold ${
                            order.paymentStatus === "paid"
                              ? "text-emerald-700"
                              : order.paymentStatus === "pending_cash"
                                ? "text-blue-700"
                                : "text-amber-800"
                          }`}
                        >
                          {order.paymentStatus === "paid"
                            ? `Settled (${order.paymentMethod?.toUpperCase()})`
                            : order.paymentStatus === "pending_cash"
                              ? "Customer waiting to pay Cash"
                              : order.paymentStatus === "upi_pending"
                                ? "UPI QR opened by guest"
                                : "Unpaid"}
                        </span>
                        {order.paymentStatus !== "paid" && (
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => handleMarkPaid(order.id, "cash")}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-800 hover:bg-stone-50"
                            >
                              <Wallet className="h-3 w-3" />
                              Cash Paid
                            </button>
                            <button
                              onClick={() => handleMarkPaid(order.id, "upi")}
                              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                            >
                              UPI Paid
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: TABLES & PRINTABLE QR CODES */}
        {tab === "tables" && (
          <div className="space-y-6">
            <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Table Management & Printable QR Codes ({tables.length} Tables)
                </h2>
                <p className="text-xs text-stone-500">
                  Each table has its own dedicated ordering QR code. Print and
                  place on table stands.
                </p>
              </div>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
              >
                <Printer className="h-4 w-4" />
                Print Table QR Cards
              </button>
            </div>

            {/* Add Table Form */}
            <form
              onSubmit={handleAddTable}
              className="no-print grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-5"
            >
              <input
                required
                value={newTableCode}
                onChange={(e) => setNewTableCode(e.target.value)}
                placeholder="Code (e.g. T15)"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <input
                required
                value={newTableName}
                onChange={(e) => setNewTableName(e.target.value)}
                placeholder="Name (e.g. Table 15)"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <input
                value={newTableZone}
                onChange={(e) => setNewTableZone(e.target.value)}
                placeholder="Zone"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={newTableSeats}
                onChange={(e) => setNewTableSeats(Number(e.target.value))}
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-800 px-4 py-2 text-xs font-bold text-white hover:bg-amber-900"
              >
                <Plus className="h-4 w-4" />
                Add Table
              </button>
            </form>

            {/* QR Cards Grid */}
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {tables.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col items-center rounded-2xl border border-stone-200 bg-white p-4 text-center shadow-xs break-inside-avoid"
                >
                  <div className="flex w-full items-center justify-between text-xs">
                    <span className="font-extrabold text-stone-900">
                      {t.name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        t.status === "occupied"
                          ? "bg-amber-100 text-amber-900"
                          : t.status === "bill_requested"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {t.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    {settings.cafeName} • {t.zone} ({t.seats} seats)
                  </p>

                  {t.qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={t.qrDataUrl}
                      alt={`QR for ${t.name}`}
                      className="my-3 h-40 w-40 rounded-xl border border-stone-100"
                    />
                  ) : (
                    <div className="my-3 flex h-40 w-40 items-center justify-center rounded-xl bg-stone-50 text-xs text-stone-400">
                      Generating QR...
                    </div>
                  )}

                  <p className="text-[11px] font-semibold text-amber-900">
                    Scan to View Menu, Order & Pay
                  </p>

                  <div className="no-print mt-3 flex w-full gap-2">
                    <Link
                      href={`/t/${t.code}`}
                      target="_blank"
                      className="flex-1 rounded-lg border border-stone-200 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-50"
                    >
                      Open Menu
                    </Link>
                    {t.status !== "available" && (
                      <button
                        onClick={() => handleResetTable(t.code)}
                        className="flex-1 rounded-lg bg-stone-900 py-1.5 text-[11px] font-bold text-white"
                      >
                        Free Table
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: MENU MANAGER */}
        {tab === "menu" && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddMenuItem}
              className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-6"
            >
              <div className="sm:col-span-6">
                <h2 className="text-sm font-bold text-stone-900">
                  Add Menu Item (Mapped to Petpooja Item ID)
                </h2>
              </div>
              <input
                required
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="Item Name"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs sm:col-span-2"
              />
              <select
                value={newItemCat}
                onChange={(e) => setNewItemCat(Number(e.target.value))}
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                value={newItemPrice}
                onChange={(e) => setNewItemPrice(e.target.value)}
                placeholder="Price (₹)"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <input
                value={newItemPpId}
                onChange={(e) => setNewItemPpId(e.target.value)}
                placeholder="Petpooja ID (e.g. PP-601)"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <label className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={newItemVeg}
                  onChange={(e) => setNewItemVeg(e.target.checked)}
                />
                Vegetarian
              </label>
              <input
                value={newItemDesc}
                onChange={(e) => setNewItemDesc(e.target.value)}
                placeholder="Short description..."
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs sm:col-span-5"
              />
              <button
                type="submit"
                className="rounded-xl bg-amber-800 px-4 py-2 text-xs font-bold text-white hover:bg-amber-900"
              >
                Add Item
              </button>
            </form>

            <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-xs">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50 text-[11px] uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Petpooja ID</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3 text-right">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {menu.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-stone-900">{item.name}</p>
                        <p className="text-[11px] text-stone-500">
                          {item.isVeg ? "Veg" : "Non-Veg"} • {item.prepTimeMins}m
                        </p>
                      </td>
                      <td className="px-4 py-3 text-stone-600">
                        {item.categoryName}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-stone-600">
                        {item.petpoojaItemId}
                      </td>
                      <td className="px-4 py-3 font-bold text-stone-900">
                        ₹{item.price}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleToggleItem(item)}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                            item.isAvailable
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-rose-100 text-rose-800 hover:bg-rose-200"
                          }`}
                        >
                          {item.isAvailable ? "In Stock" : "Sold Out"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: ANALYTICS, CRM & FEEDBACK */}
        {tab === "analytics" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <p className="text-xs text-stone-500">Total Revenue</p>
                <p className="mt-1 text-2xl font-extrabold text-stone-900">
                  ₹{analytics.todayRevenue}
                </p>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <p className="text-xs text-stone-500">Orders Processed</p>
                <p className="mt-1 text-2xl font-extrabold text-stone-900">
                  {analytics.todayOrders}
                </p>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <p className="text-xs text-stone-500">Average Order Value</p>
                <p className="mt-1 text-2xl font-extrabold text-stone-900">
                  ₹{analytics.avgOrderValue}
                </p>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <p className="text-xs text-stone-500">Guest Rating</p>
                <p className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold text-amber-600">
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                  {analytics.avgRating} / 5
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Peak Hours */}
              <section className="rounded-2xl border border-stone-200 bg-white p-5">
                <h3 className="text-sm font-bold text-stone-900">
                  Peak Hour Demand
                </h3>
                <div className="mt-4 space-y-2.5">
                  {analytics.peakHours.map((h) => {
                    const maxOrders = Math.max(
                      1,
                      ...analytics.peakHours.map((x) => x.orders)
                    );
                    const pct = Math.round((h.orders / maxOrders) * 100);
                    return (
                      <div key={h.hourLabel} className="space-y-1 text-xs">
                        <div className="flex justify-between font-medium">
                          <span>{h.hourLabel}</span>
                          <span>
                            {h.orders} orders (₹{h.revenue})
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-stone-100">
                          <div
                            className="h-2.5 rounded-full bg-amber-700"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Top Items & Payments */}
              <section className="rounded-2xl border border-stone-200 bg-white p-5">
                <h3 className="text-sm font-bold text-stone-900">
                  Top Selling Items
                </h3>
                <ul className="mt-3 space-y-2 text-xs">
                  {analytics.topItems.map((item) => (
                    <li
                      key={item.name}
                      className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2"
                    >
                      <span className="font-semibold text-stone-800">
                        {item.name}
                      </span>
                      <span className="text-stone-600">
                        <strong>{item.quantity}</strong> sold • ₹{item.revenue}
                      </span>
                    </li>
                  ))}
                </ul>

                <h3 className="mt-5 text-sm font-bold text-stone-900">
                  Payment Method Split
                </h3>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  {analytics.paymentBreakdown.map((p) => (
                    <div
                      key={p.method}
                      className="rounded-xl border border-stone-200 p-2.5 text-center"
                    >
                      <p className="font-bold uppercase text-stone-700">
                        {p.method}
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-stone-900">
                        ₹{p.amount}
                      </p>
                      <p className="text-[10px] text-stone-500">
                        {p.count} orders
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Customer Loyalty CRM */}
              <section className="rounded-2xl border border-stone-200 bg-white p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
                  <Users className="h-4 w-4 text-amber-800" />
                  Customer Database & Loyalty CRM
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  {customers.map((c) => (
                    <div
                      key={c.phone}
                      className="flex items-center justify-between rounded-xl border border-stone-100 bg-stone-50 px-3 py-2"
                    >
                      <div>
                        <p className="font-bold text-stone-900">{c.name}</p>
                        <p className="text-[11px] text-stone-500">
                          +91 {c.phone} • {c.totalVisits} visits
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-amber-800">
                          {c.loyaltyPoints} pts
                        </p>
                        <p className="text-[11px] text-stone-500">
                          ₹{c.totalSpent} LTV
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Guest Feedback */}
              <section className="rounded-2xl border border-stone-200 bg-white p-5">
                <h3 className="text-sm font-bold text-stone-900">
                  Recent Guest Reviews
                </h3>
                <div className="mt-3 space-y-2.5 text-xs">
                  {feedback.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-xl border border-stone-100 bg-stone-50 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-stone-900">
                          {f.customerName} ({f.tableCode})
                        </span>
                        <span className="font-bold text-amber-600">
                          {"★".repeat(f.rating)}
                        </span>
                      </div>
                      {f.comment && (
                        <p className="mt-1 text-stone-600">{f.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 5: PETPOOJA POS INTEGRATION BRIDGE */}
        {tab === "petpooja" && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-stone-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    <Laptop className="h-3.5 w-3.5" />
                    Petpooja Desktop POS Bridge (
                    {settings.petpoojaMode === "official_api"
                      ? "Official API"
                      : "Sandbox Simulator"}
                    )
                  </span>
                  <h2 className="mt-2 text-base font-bold text-stone-900">
                    Synchronization with Cafe&apos;s Computer Petpooja POS
                  </h2>
                  <p className="mt-1 max-w-2xl text-xs leading-relaxed text-stone-600">
                    Every QR order placed by a customer is formatted into
                    Petpooja&apos;s official <code>SaveOrder</code> payload (
                    <code>resID</code>, <code>table_no</code>, mapped{" "}
                    <code>petpoojaItemId</code>, GST, and addons). In{" "}
                    <strong>Sandbox mode</strong>, it simulates the desktop
                    POS KOT response; once Petpooja partner keys are added to{" "}
                    <code>.env</code> and switched to{" "}
                    <strong>Official API</strong>, orders flow straight into
                    the cafe&apos;s computer POS.
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                  <p className="font-bold">Partner Integration Contact</p>
                  <p className="mt-0.5">Petpooja Integration Programme</p>
                  <p className="font-mono text-[11px]">jatan.vala@petpooja.com</p>
                </div>
              </div>
            </section>

            {/* Simulated Desktop POS Operator Panel */}
            <section className="rounded-2xl border border-stone-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <Coffee className="h-4 w-4 text-amber-800" />
                Simulate Petpooja Computer POS Callback (Webhook)
              </h3>
              <p className="mt-0.5 text-xs text-stone-500">
                Test what happens when the cashier on the Petpooja desktop
                computer updates kitchen status or settles a bill — customer
                phones update live!
              </p>

              <div className="mt-3 space-y-2">
                {orders
                  .filter((o) => o.status !== "cancelled")
                  .slice(0, 6)
                  .map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-bold text-stone-900">
                          {o.orderNumber}
                        </span>{" "}
                        • {o.tableName} •{" "}
                        <span className="font-mono text-stone-600">
                          {o.petpoojaOrderId || "Not synced"}
                        </span>{" "}
                        • Status: <strong>{o.status}</strong> ({o.paymentStatus})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          onClick={() =>
                            handleSimulatePetpoojaWebhook(
                              o.orderNumber,
                              "preparing"
                            )
                          }
                          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold hover:bg-stone-100"
                        >
                          POS: Preparing
                        </button>
                        <button
                          onClick={() =>
                            handleSimulatePetpoojaWebhook(o.orderNumber, "ready")
                          }
                          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold hover:bg-stone-100"
                        >
                          POS: Ready
                        </button>
                        <button
                          onClick={() =>
                            handleSimulatePetpoojaWebhook(
                              o.orderNumber,
                              "served",
                              true
                            )
                          }
                          className="rounded-lg bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800"
                        >
                          POS: Served & Paid
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </section>

            {/* Sync Audit Log */}
            <section className="rounded-2xl border border-stone-200 bg-white p-5">
              <h3 className="text-sm font-bold text-stone-900">
                Petpooja API & Webhook Log
              </h3>
              <div className="mt-3 space-y-2.5">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            log.status === "success"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {log.status}
                        </span>
                        <span className="font-bold text-stone-900">
                          {log.direction} • {log.action}
                        </span>
                        {log.orderNumber && (
                          <span className="font-mono text-stone-600">
                            {log.orderNumber}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-stone-400">
                        {new Date(log.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="mt-2 grid min-w-0 gap-2 md:grid-cols-2">
                      <pre className="max-h-28 w-full max-w-full overflow-auto rounded-lg bg-stone-900 p-2 text-[10px] text-amber-200">
                        {log.payloadJson}
                      </pre>
                      <pre className="max-h-28 w-full max-w-full overflow-auto rounded-lg bg-stone-800 p-2 text-[10px] text-emerald-200">
                        {log.responseJson}
                      </pre>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 6: SETTINGS */}
        {tab === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-stone-200 bg-white p-6"
          >
            <h2 className="text-base font-bold text-stone-900">
              Cafe Branding, Taxes, UPI & Petpooja Configuration
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-stone-700">
                  Cafe Name
                </label>
                <input
                  value={settingsDraft.cafeName}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      cafeName: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-stone-700">
                  Merchant UPI VPA (for QR & Deep Links)
                </label>
                <input
                  value={settingsDraft.upiVpa}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      upiVpa: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-stone-700">
                  GST Rate (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settingsDraft.gstRate}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      gstRate: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-stone-700">
                  Service Charge (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settingsDraft.serviceChargeRate}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      serviceChargeRate: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-stone-700">
                  Petpooja Integration Mode
                </label>
                <select
                  value={settingsDraft.petpoojaMode}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      petpoojaMode: e.target.value as
                        | "sandbox"
                        | "official_api",
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                >
                  <option value="sandbox">
                    Sandbox Simulator (Local Pilot)
                  </option>
                  <option value="official_api">
                    Official Petpooja Partner API
                  </option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-stone-700">
                  Petpooja Restaurant ID (resID)
                </label>
                <input
                  value={settingsDraft.petpoojaRestaurantId}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      petpoojaRestaurantId: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            {settingsDraft.petpoojaMode === "official_api" && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Ensure <code>PETPOOJA_APP_KEY</code>,{" "}
                  <code>PETPOOJA_APP_SECRET</code>, and{" "}
                  <code>PETPOOJA_ACCESS_TOKEN</code> are set in{" "}
                  <code>.env</code> for live Petpooja API calls.
                </span>
              </div>
            )}

            <button
              type="submit"
              className="rounded-xl bg-amber-800 px-5 py-2.5 text-xs font-bold text-white hover:bg-amber-900"
            >
              Save Configuration
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
