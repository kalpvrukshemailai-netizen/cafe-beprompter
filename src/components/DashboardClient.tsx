"use client";

import {
  Activity,
  AlertCircle,
  BarChart3,
  Bell,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Coffee,
  CreditCard,
  ExternalLink,
  Laptop,
  LayoutGrid,
  LogOut,
  Printer,
  QrCode,
  Rocket,
  Settings,
  ShieldCheck,
  Trash2,
  Tv,
  Upload,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CafeLogo } from "./CafeLogo";
import { BillingSplitTab } from "./rms/BillingSplitTab";
import { CrmLoyaltyTab } from "./rms/CrmLoyaltyTab";
import { FloorTablesTab } from "./rms/FloorTablesTab";
import { InventoryRecipesTab } from "./rms/InventoryRecipesTab";
import { KdsTab } from "./rms/KdsTab";
import { PosOrdersTab } from "./rms/PosOrdersTab";
import { ReportsOutletsTab } from "./rms/ReportsOutletsTab";
import { ReservationsWaitlistTab } from "./rms/ReservationsWaitlistTab";
import { StaffActivityTab } from "./rms/StaffActivityTab";
import type {
  ActivityLog,
  AnalyticsSummary,
  CafeSettings,
  CouponRecord,
  CustomerProfile,
  FeedbackRecord,
  InventoryItem,
  KitchenStation,
  MenuCategory,
  MenuItem,
  OrderRecord,
  OrderStatus,
  Outlet,
  PetpoojaSyncLog,
  PrintJobRecord,
  PromoCampaignLog,
  RecipeMapping,
  ReservationRecord,
  StaffAccount,
  StaffRole,
  StockMovement,
  SupplierRecord,
  TableInfo,
  WaiterCallRecord,
  WaitlistEntry,
} from "@/lib/types";

interface TableWithQr extends TableInfo {
  url?: string;
  qrDataUrl?: string;
}

export type RmsTabId =
  | "pos"
  | "floor"
  | "kds"
  | "billing"
  | "reservations"
  | "menu"
  | "inventory"
  | "crm"
  | "staff"
  | "reports"
  | "petpooja"
  | "settings";

interface DashboardClientProps {
  currentUser: {
    email: string;
    name: string;
    role: StaffRole;
    outletId: string;
  };
  initialTab?: RmsTabId;
  initialOutlets: Outlet[];
  initialSettings: CafeSettings;
  initialTables: TableInfo[];
  initialCategories: MenuCategory[];
  initialMenu: MenuItem[];
  initialOrders: OrderRecord[];
  initialWaiterCalls: WaiterCallRecord[];
  initialReservations: ReservationRecord[];
  initialWaitlist: WaitlistEntry[];
  initialInventory: InventoryItem[];
  initialSuppliers?: SupplierRecord[];
  initialRecipes: RecipeMapping[];
  initialMovements: StockMovement[];
  initialCoupons: CouponRecord[];
  initialCampaigns: PromoCampaignLog[];
  initialStaff: Omit<StaffAccount, "password">[];
  initialActivityLogs: ActivityLog[];
  initialAnalytics: AnalyticsSummary;
  initialFeedback: FeedbackRecord[];
  initialCustomers: CustomerProfile[];
  initialLogs: PetpoojaSyncLog[];
  initialPrintJobs?: PrintJobRecord[];
}

const ROLE_ALLOWED_TABS: Record<StaffRole, RmsTabId[]> = {
  owner: [
    "pos",
    "floor",
    "kds",
    "billing",
    "reservations",
    "menu",
    "inventory",
    "crm",
    "staff",
    "reports",
    "petpooja",
    "settings",
  ],
  manager: [
    "pos",
    "floor",
    "kds",
    "billing",
    "reservations",
    "menu",
    "inventory",
    "crm",
    "staff",
    "reports",
    "petpooja",
  ],
  cashier: ["pos", "billing", "floor", "crm", "petpooja"],
  waiter: ["pos", "floor", "kds", "reservations"],
  kitchen: ["kds", "inventory", "menu"],
  reception: ["reservations", "floor", "pos"],
};

export function DashboardClient({
  currentUser,
  initialTab,
  initialOutlets,
  initialSettings,
  initialTables,
  initialCategories,
  initialMenu,
  initialOrders,
  initialWaiterCalls,
  initialReservations,
  initialWaitlist,
  initialInventory,
  initialSuppliers = [],
  initialRecipes,
  initialMovements,
  initialCoupons,
  initialCampaigns,
  initialStaff,
  initialActivityLogs,
  initialAnalytics,
  initialFeedback,
  initialCustomers,
  initialLogs,
  initialPrintJobs = [],
}: DashboardClientProps) {
  const router = useRouter();
  const allowedTabs = ROLE_ALLOWED_TABS[currentUser.role] || ["pos"];
  const defaultTab =
    initialTab && allowedTabs.includes(initialTab) ? initialTab : allowedTabs[0];

  const [tab, setTab] = useState<RmsTabId>(defaultTab);
  const [outletId, setOutletId] = useState<string>(
    currentUser.outletId || initialOutlets[0]?.id || "OUT-01"
  );
  const [outlets, setOutlets] = useState<Outlet[]>(initialOutlets);
  const [settings, setSettings] = useState<CafeSettings>(initialSettings);
  const [tables, setTables] = useState<TableWithQr[]>(initialTables);
  const [categories, setCategories] =
    useState<MenuCategory[]>(initialCategories);
  const [menu, setMenu] = useState<MenuItem[]>(initialMenu);
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [waiterCalls, setWaiterCalls] =
    useState<WaiterCallRecord[]>(initialWaiterCalls);
  const [reservations, setReservations] =
    useState<ReservationRecord[]>(initialReservations);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>(initialWaitlist);
  const [inventory, setInventory] = useState<InventoryItem[]>(initialInventory);
  const [suppliers, setSuppliers] =
    useState<SupplierRecord[]>(initialSuppliers);
  const [recipes, setRecipes] = useState<RecipeMapping[]>(initialRecipes);
  const [movements, setMovements] =
    useState<StockMovement[]>(initialMovements);
  const [coupons, setCoupons] = useState<CouponRecord[]>(initialCoupons);
  const [campaigns, setCampaigns] =
    useState<PromoCampaignLog[]>(initialCampaigns);
  const [staff, setStaff] = useState<Omit<StaffAccount, "password">[]>(
    initialStaff
  );
  const [activityLogs, setActivityLogs] =
    useState<ActivityLog[]>(initialActivityLogs);
  const [analytics, setAnalytics] =
    useState<AnalyticsSummary>(initialAnalytics);
  const [feedback, setFeedback] = useState<FeedbackRecord[]>(initialFeedback);
  const [customers, setCustomers] =
    useState<CustomerProfile[]>(initialCustomers);
  const [logs, setLogs] = useState<PetpoojaSyncLog[]>(initialLogs);
  const [printJobs, setPrintJobs] =
    useState<PrintJobRecord[]>(initialPrintJobs);
  const [showLaunchpad, setShowLaunchpad] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // Menu form state
  const [newItemName, setNewItemName] = useState("");
  const [newItemCat, setNewItemCat] = useState(initialCategories[0]?.id || 1);
  const [newItemPrice, setNewItemPrice] = useState("");
  const [newItemNumber, setNewItemNumber] = useState("");
  const [newItemPpId, setNewItemPpId] = useState("");
  const [newItemDesc, setNewItemDesc] = useState("");
  const [newItemVeg, setNewItemVeg] = useState(true);
  const [newItemIsCombo, setNewItemIsCombo] = useState(false);
  const [newItemComboSummary, setNewItemComboSummary] = useState("");
  const [newItemStation, setNewItemStation] =
    useState<KitchenStation>("hot_kitchen");
  const [newCatName, setNewCatName] = useState("");
  const [newCatStation, setNewCatStation] =
    useState<KitchenStation>("hot_kitchen");

  const [settingsDraft, setSettingsDraft] =
    useState<CafeSettings>(initialSettings);
  const [supabaseStatus, setSupabaseStatus] = useState<{
    configured: boolean;
    connected: boolean;
    projectUrl: string;
    keyType: string;
    message: string;
  } | null>(null);
  const [syncingSupabase, setSyncingSupabase] = useState(false);

  const notify = useCallback((msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner((p) => (p === msg ? null : p)), 4000);
  }, []);

  const checkSupabase = useCallback(async (pushNow = false) => {
    setSyncingSupabase(true);
    try {
      const res = await fetch("/api/supabase/status", {
        method: pushNow ? "POST" : "GET",
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setSupabaseStatus(data);
        if (pushNow) {
          notify(data.message || "Supabase checked");
        }
      }
    } finally {
      setSyncingSupabase(false);
    }
  }, [notify]);

  useEffect(() => {
    if (
      !supabaseStatus &&
      (tab === "settings" ||
        currentUser.role === "owner" ||
        currentUser.role === "manager")
    ) {
      void checkSupabase(false);
    }
  }, [tab, supabaseStatus, checkSupabase, currentUser.role]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const handleMarkPrinted = async (jobId: number) => {
    const res = await fetch("/api/print-jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: jobId, status: "printed" }),
    });
    if (res.ok) {
      await refreshAll(outletId);
      notify("Print job marked as printed.");
    } else {
      notify("Could not update print job status.");
    }
  };

  const refreshAll = useCallback(
    async (targetOutlet = outletId) => {
      try {
        const originParam =
          typeof window !== "undefined"
            ? `&origin=${encodeURIComponent(window.location.origin)}`
            : "";
        const [
          outletsRes,
          ordersRes,
          callsRes,
          tablesRes,
          menuRes,
          analyticsRes,
          ppRes,
          settingsRes,
          fbRes,
          custRes,
          resvRes,
          wlRes,
          invRes,
          coupRes,
          campRes,
          staffRes,
          actRes,
          pjRes,
        ] = await Promise.all([
          fetch("/api/outlets", { cache: "no-store" }),
          fetch(`/api/orders?outletId=${encodeURIComponent(targetOutlet)}`, {
            cache: "no-store",
          }),
          fetch(
            `/api/waiter-calls?outletId=${encodeURIComponent(targetOutlet)}`,
            { cache: "no-store" }
          ),
          fetch(
            `/api/tables?outletId=${encodeURIComponent(
              targetOutlet
            )}&includeQr=1${originParam}`,
            { cache: "no-store" }
          ),
          fetch(`/api/menu?outletId=${encodeURIComponent(targetOutlet)}`, {
            cache: "no-store",
          }),
          fetch(`/api/analytics?outletId=${encodeURIComponent(targetOutlet)}`, {
            cache: "no-store",
          }),
          fetch("/api/petpooja/sync", { cache: "no-store" }),
          fetch("/api/settings", { cache: "no-store" }),
          fetch("/api/feedback", { cache: "no-store" }),
          fetch("/api/customers", { cache: "no-store" }),
          fetch(
            `/api/reservations?outletId=${encodeURIComponent(targetOutlet)}`,
            { cache: "no-store" }
          ),
          fetch(`/api/waitlist?outletId=${encodeURIComponent(targetOutlet)}`, {
            cache: "no-store",
          }),
          fetch(`/api/inventory?outletId=${encodeURIComponent(targetOutlet)}`, {
            cache: "no-store",
          }),
          fetch("/api/coupons", { cache: "no-store" }),
          fetch("/api/campaigns", { cache: "no-store" }),
          fetch(`/api/staff?outletId=${encodeURIComponent(targetOutlet)}`, {
            cache: "no-store",
          }),
          fetch(`/api/activity?outletId=${encodeURIComponent(targetOutlet)}`, {
            cache: "no-store",
          }),
          fetch(`/api/print-jobs?outletId=${encodeURIComponent(targetOutlet)}`, {
            cache: "no-store",
          }),
        ]);

        if (outletsRes.ok) setOutlets((await outletsRes.json()).outlets);
        if (ordersRes.ok) setOrders((await ordersRes.json()).orders);
        if (callsRes.ok) setWaiterCalls((await callsRes.json()).waiterCalls);
        if (tablesRes.ok) setTables((await tablesRes.json()).tables);
        if (menuRes.ok) {
          const m = await menuRes.json();
          setMenu(m.items);
          setCategories(m.categories);
        }
        if (analyticsRes.ok) setAnalytics((await analyticsRes.json()).analytics);
        if (ppRes.ok) setLogs((await ppRes.json()).logs);
        if (settingsRes.ok) setSettings((await settingsRes.json()).settings);
        if (fbRes.ok) setFeedback((await fbRes.json()).feedback);
        if (custRes.ok) setCustomers((await custRes.json()).customers);
        if (resvRes.ok) setReservations((await resvRes.json()).reservations);
        if (wlRes.ok) setWaitlist((await wlRes.json()).waitlist);
        if (invRes.ok) {
          const inv = await invRes.json();
          setInventory(inv.inventory);
          if (Array.isArray(inv.suppliers)) setSuppliers(inv.suppliers);
          setRecipes(inv.recipes);
          setMovements(inv.movements);
        }
        if (coupRes.ok) setCoupons((await coupRes.json()).coupons);
        if (campRes.ok) setCampaigns((await campRes.json()).campaigns);
        if (staffRes.ok) setStaff((await staffRes.json()).staff);
        if (actRes.ok) setActivityLogs((await actRes.json()).logs);
        if (pjRes.ok) setPrintJobs((await pjRes.json()).printJobs);
      } catch {
        // ignore transient network errors
      }
    },
    [outletId]
  );

  useEffect(() => {
    void refreshAll(outletId);
  }, [outletId, refreshAll]);

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as { type?: string };
        if (data.type && data.type !== "connected") {
          void refreshAll(outletId);
        }
      } catch {
        // ignore
      }
    };
    const poll = setInterval(() => {
      void refreshAll(outletId);
    }, 5000);
    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [refreshAll, outletId]);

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

  const handleOutletPriceUpdate = async (item: MenuItem) => {
    const nextPriceRaw = window.prompt(
      `Set price for "${item.name}" at ${outletId}:`,
      String(item.price)
    );
    if (!nextPriceRaw) return;
    const val = Number(nextPriceRaw);
    if (!Number.isFinite(val) || val <= 0) return;
    const res = await fetch(`/api/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        outletIdForPrice: outletId,
        outletPrice: val,
      }),
    });
    if (res.ok) {
      await refreshAll();
      notify(`Updated ${outletId} price for ${item.name} -> ₹${val}`);
    }
  };

  const handleItemNumberUpdate = async (item: MenuItem) => {
    const nextNum = window.prompt(
      `Set item number for "${item.name}":`,
      item.itemNumber || String(item.id)
    );
    if (nextNum === null) return;
    const cleaned = nextNum.trim();
    if (!cleaned) return;
    const res = await fetch(`/api/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemNumber: cleaned }),
    });
    if (res.ok) {
      await refreshAll();
      notify(`Updated item number for ${item.name} -> #${cleaned}`);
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
        itemNumber: newItemNumber,
        petpoojaItemId: newItemPpId,
        description: newItemDesc,
        isVeg: newItemVeg,
        isCombo: newItemIsCombo,
        comboSummary: newItemComboSummary,
        station: newItemStation,
      }),
    });
    if (res.ok) {
      setNewItemName("");
      setNewItemPrice("");
      setNewItemNumber("");
      setNewItemPpId("");
      setNewItemDesc("");
      setNewItemIsCombo(false);
      setNewItemComboSummary("");
      await refreshAll();
      notify("Menu item added!");
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "category",
        name: newCatName,
        station: newCatStation,
      }),
    });
    if (res.ok) {
      setNewCatName("");
      await refreshAll();
      notify("Category created!");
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

  const persistLogoUrl = async (nextLogoUrl: string, toastMsg: string) => {
    const nextDraft = { ...settingsDraft, logoUrl: nextLogoUrl };
    setSettingsDraft(nextDraft);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logoUrl: nextLogoUrl }),
    });
    if (res.ok) {
      const updated = (await res.json()).settings;
      setSettings(updated);
      setSettingsDraft(updated);
      notify(toastMsg);
    } else {
      const err = await res.json().catch(() => ({}));
      notify(err.error || "Could not update restaurant logo");
    }
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL("image/png");
        void persistLogoUrl(compressed, "Restaurant logo updated!");
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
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
  const canManage =
    currentUser.role === "owner" || currentUser.role === "manager";
  const canRefundOrDiscount =
    currentUser.role === "owner" ||
    currentUser.role === "manager" ||
    currentUser.role === "cashier";

  const ALL_TABS: { id: RmsTabId; label: string; icon: typeof Activity }[] = [
    { id: "pos", label: "POS & Orders", icon: Activity },
    { id: "floor", label: "Floor & Tables", icon: LayoutGrid },
    { id: "kds", label: "KDS Kitchen", icon: ChefHat },
    { id: "billing", label: "Billing & Split Pay", icon: CreditCard },
    { id: "reservations", label: "Bookings & Waitlist", icon: CalendarClock },
    { id: "menu", label: "Menu & Pricing", icon: UtensilsCrossed },
    { id: "inventory", label: "Inventory & Recipes", icon: Boxes },
    { id: "crm", label: "CRM & Offers", icon: Users },
    { id: "staff", label: "Staff & Activity", icon: ShieldCheck },
    { id: "reports", label: "Reports & Outlets", icon: BarChart3 },
    { id: "petpooja", label: "Petpooja Bridge", icon: Laptop },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const visibleTabs = ALL_TABS.filter((t) => allowedTabs.includes(t.id));

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="no-print sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            {currentUser.role === "owner" || currentUser.role === "manager" ? (
              <button
                type="button"
                onClick={() => setTab("settings")}
                title="Add or change restaurant logo in Settings"
                className="group relative rounded-xl transition hover:ring-2 hover:ring-amber-600"
              >
                <CafeLogo
                  logoUrl={settings.logoUrl}
                  cafeName={settings.cafeName}
                  fallback="store"
                  className="h-10 w-10 rounded-xl bg-stone-900 text-amber-400"
                />
              </button>
            ) : (
              <CafeLogo
                logoUrl={settings.logoUrl}
                cafeName={settings.cafeName}
                fallback="store"
                className="h-10 w-10 rounded-xl bg-stone-900 text-amber-400"
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-bold text-stone-900 sm:text-base">
                  {settings.cafeName} — RMS
                </h1>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                  {currentUser.role}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    sseConnected
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-stone-200 text-stone-600"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  Live
                </span>
              </div>
              <p className="text-[11px] text-stone-500">
                Signed in as <strong>{currentUser.name}</strong> •{" "}
                {settings.poweredBy}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Multi-Outlet Switcher */}
            <select
              aria-label="Select Outlet"
              value={outletId}
              onChange={(e) => setOutletId(e.target.value)}
              className="rounded-xl border border-stone-300 bg-stone-50 px-2.5 py-2 text-xs font-bold text-stone-800"
            >
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code}: {o.name}
                </option>
              ))}
            </select>

            {openCalls.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-1 text-xs font-bold text-white animate-pulse">
                <Bell className="h-3.5 w-3.5" />
                {openCalls.length}
              </span>
            )}

            <Link
              href={
                (settings.cafeId || "default") === "default"
                  ? "/menu"
                  : `/c/${settings.cafeSlug || "roast-ritual"}/menu`
              }
              target="_blank"
              className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Menu
            </Link>
            <Link
              href={
                (settings.cafeId || "default") === "default"
                  ? "/display"
                  : `/c/${settings.cafeSlug || "roast-ritual"}/display`
              }
              target="_blank"
              className="hidden items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 sm:inline-flex"
            >
              <Tv className="h-3.5 w-3.5" />
              Token TV
            </Link>
            <Link
              href={
                (settings.cafeId || "default") === "default"
                  ? "/"
                  : `/c/${settings.cafeSlug || "roast-ritual"}`
              }
              className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              Scanner
            </Link>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              <LogOut className="h-3.5 w-3.5 text-amber-400" />
              Logout
            </button>
          </div>
        </div>

        {/* Role-Filtered Navigation Tabs */}
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {visibleTabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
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

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {banner && (
          <div className="no-print mb-4 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm">
            {banner}
          </div>
        )}

        {(currentUser.role === "owner" || currentUser.role === "manager") && (() => {
          const isDefault = (settings.cafeId || "default") === "default";
          const slug = settings.cafeSlug || "roast-ritual";
          const menuHref = isDefault ? "/menu" : `/c/${slug}/menu`;
          const tvHref = isDefault ? "/display" : `/c/${slug}/display`;
          const checks = [
            {
              label: "Menu Items",
              done: menu.length > 0,
              detail: `${menu.length} items ready`,
              targetTab: "menu" as RmsTabId,
            },
            {
              label: "Tables & QRs",
              done: tables.length > 0,
              detail: `${tables.length} tables active`,
              targetTab: "floor" as RmsTabId,
            },
            {
              label: "UPI Setup",
              done: Boolean(settings.upiVpa?.trim()),
              detail: settings.upiVpa?.trim() || "Add UPI VPA",
              targetTab: "settings" as RmsTabId,
            },
            {
              label: "Supabase Sync",
              done: Boolean(supabaseStatus?.connected),
              detail: supabaseStatus?.connected ? "Live DB connected" : "Verify DB sync",
              targetTab: "settings" as RmsTabId,
            },
          ];
          const doneCount = checks.filter((c) => c.done).length;
          return (
            <section className="no-print mb-4 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-stone-50 px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowLaunchpad((p) => !p)}
                  className="flex items-center gap-2 text-left"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-800 text-white">
                    <Rocket className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-stone-900">
                      Cafe Launchpad & Setup Checklist ({doneCount}/{checks.length} ready)
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {printJobs.filter((j) => j.status === "queued").length} queued print jobs • Outlet {outletId}
                    </p>
                  </div>
                  {showLaunchpad ? (
                    <ChevronUp className="h-4 w-4 text-stone-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-stone-500" />
                  )}
                </button>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTab("floor")}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50"
                  >
                    <QrCode className="h-3 w-3 text-amber-800" />
                    Print QRs
                  </button>
                  <Link
                    href={menuHref}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50"
                  >
                    <ExternalLink className="h-3 w-3 text-amber-800" />
                    Customer Menu
                  </Link>
                  <Link
                    href={tvHref}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50"
                  >
                    <Tv className="h-3 w-3 text-amber-800" />
                    Token Display TV
                  </Link>
                </div>
              </div>
              {showLaunchpad && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {checks.map((chk) => (
                    <button
                      key={chk.label}
                      type="button"
                      onClick={() => setTab(chk.targetTab)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                        chk.done
                          ? "border-emerald-200 bg-emerald-50/70"
                          : "border-amber-300 bg-amber-50"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-stone-900">
                          {chk.label}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {chk.detail}
                        </p>
                      </div>
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          chk.done ? "text-emerald-600" : "text-amber-500"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              )}
            </section>
          );
        })()}

        {tab === "pos" && (
          <PosOrdersTab
            outletId={outletId}
            tables={tables}
            menu={menu}
            orders={orders}
            waiterCalls={waiterCalls}
            canManageDiscountsAndCancels={canRefundOrDiscount}
            onRefresh={() => refreshAll(outletId)}
            onNotify={notify}
          />
        )}

        {tab === "floor" && (
          <FloorTablesTab
            outletId={outletId}
            settings={settings}
            tables={tables}
            onRefresh={() => refreshAll(outletId)}
            onNotify={notify}
          />
        )}

        {tab === "kds" && (
          <KdsTab
            orders={orders}
            menuItems={menu}
            onRefresh={() => refreshAll(outletId)}
            onNotify={notify}
          />
        )}

        {tab === "billing" && (
          <BillingSplitTab
            settings={settings}
            activeOutlet={outlets.find((o) => o.id === outletId)}
            orders={orders}
            canRefund={canRefundOrDiscount}
            onRefresh={() => refreshAll(outletId)}
            onNotify={notify}
          />
        )}

        {tab === "reservations" && (
          <ReservationsWaitlistTab
            outletId={outletId}
            tables={tables}
            reservations={reservations}
            waitlist={waitlist}
            onRefresh={() => refreshAll(outletId)}
            onNotify={notify}
          />
        )}

        {tab === "menu" && (
          <div className="space-y-6">
            {/* Create Category */}
            <form
              onSubmit={handleAddCategory}
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-4"
            >
              <span className="text-xs font-bold text-stone-800">
                New Category:
              </span>
              <input
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name (e.g. Smoothies)"
                className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <select
                value={newCatStation}
                onChange={(e) =>
                  setNewCatStation(e.target.value as KitchenStation)
                }
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              >
                <option value="coffee_bar">Coffee Bar</option>
                <option value="hot_kitchen">Hot Kitchen</option>
                <option value="bakery_cold">Bakery & Cold</option>
              </select>
              <button
                type="submit"
                className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white"
              >
                Add Category
              </button>
            </form>

            {/* Add Menu Item */}
            <form
              onSubmit={handleAddMenuItem}
              className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-6"
            >
              <h2 className="text-sm font-bold text-stone-900 sm:col-span-6">
                Add Menu Item (Outlet & Petpooja Mapped)
              </h2>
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
              <select
                value={newItemStation}
                onChange={(e) =>
                  setNewItemStation(e.target.value as KitchenStation)
                }
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              >
                <option value="coffee_bar">Coffee Bar</option>
                <option value="hot_kitchen">Hot Kitchen</option>
                <option value="bakery_cold">Bakery & Cold</option>
              </select>
              <label className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={newItemVeg}
                  onChange={(e) => setNewItemVeg(e.target.checked)}
                />
                Vegetarian
              </label>
              <input
                value={newItemNumber}
                onChange={(e) => setNewItemNumber(e.target.value)}
                placeholder="Item # (auto if blank)"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <input
                value={newItemPpId}
                onChange={(e) => setNewItemPpId(e.target.value)}
                placeholder="Petpooja ID"
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <input
                value={newItemDesc}
                onChange={(e) => setNewItemDesc(e.target.value)}
                placeholder="Short description..."
                className="rounded-xl border border-stone-200 px-3 py-2 text-xs sm:col-span-3"
              />
              <label className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
                <input
                  type="checkbox"
                  checked={newItemIsCombo}
                  onChange={(e) => setNewItemIsCombo(e.target.checked)}
                />
                Combo Deal
              </label>
              {newItemIsCombo && (
                <input
                  value={newItemComboSummary}
                  onChange={(e) => setNewItemComboSummary(e.target.value)}
                  placeholder="Included items (e.g. Flat White + Butter Croissant)"
                  className="rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-xs sm:col-span-5"
                />
              )}
              <button
                type="submit"
                className="rounded-xl bg-amber-800 px-4 py-2 text-xs font-bold text-white"
              >
                Add Item
              </button>
            </form>

            {/* Menu Table with Outlet Pricing Override */}
            <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-xs">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-stone-200 bg-stone-50 text-[11px] uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Item #</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Category & Station</th>
                    <th className="px-4 py-3">Petpooja ID</th>
                    <th className="px-4 py-3">Price ({outletId})</th>
                    <th className="px-4 py-3 text-right">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {menu.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleItemNumberUpdate(item)}
                          title="Click to edit Item #"
                          className="rounded-lg bg-stone-100 px-2 py-1 font-mono text-xs font-extrabold text-stone-900 hover:bg-amber-100"
                        >
                          #{item.itemNumber || item.id}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-stone-900">{item.name}</p>
                          {item.isCombo && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              Combo Deal
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500">
                          {item.isVeg ? "Veg" : "Non-Veg"} • {item.prepTimeMins}m
                          {item.comboSummary ? ` • ${item.comboSummary}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-stone-600">
                        {item.categoryName} ({item.station.replace("_", " ")})
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-stone-600">
                        {item.petpoojaItemId}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleOutletPriceUpdate(item)}
                          className="rounded-lg border border-stone-200 px-2 py-1 font-bold text-stone-900 hover:bg-stone-50"
                          title="Click to set outlet-specific price"
                        >
                          ₹{item.price} ✎
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleToggleItem(item)}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                            item.isAvailable
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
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

        {tab === "inventory" && (
          <InventoryRecipesTab
            outletId={outletId}
            inventory={inventory}
            suppliers={suppliers}
            recipes={recipes}
            movements={movements}
            menu={menu}
            onRefresh={() => refreshAll(outletId)}
            onNotify={notify}
          />
        )}

        {tab === "crm" && (
          <CrmLoyaltyTab
            customers={customers}
            feedback={feedback}
            coupons={coupons}
            campaigns={campaigns}
            onRefresh={() => refreshAll(outletId)}
            onNotify={notify}
          />
        )}

        {tab === "staff" && (
          <StaffActivityTab
            outletId={outletId}
            staff={staff}
            activityLogs={activityLogs}
            canManageStaff={canManage}
            onRefresh={() => refreshAll(outletId)}
            onNotify={notify}
          />
        )}

        {tab === "reports" && (
          <ReportsOutletsTab
            outletId={outletId}
            analytics={analytics}
            outlets={outlets}
            canManageOutlets={canManage}
            onSelectOutlet={(id) => {
              setOutletId(id);
              notify(`Switched active outlet to ${id}`);
            }}
            onRefresh={() => refreshAll(outletId)}
            onNotify={notify}
          />
        )}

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
                    Every QR & POS order is formatted into Petpooja&apos;s
                    official <code>SaveOrder</code> payload.
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                  <p className="font-bold">Partner Integration Contact</p>
                  <p className="font-mono text-[11px]">jatan.vala@petpooja.com</p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-stone-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <Coffee className="h-4 w-4 text-amber-800" />
                Simulate Petpooja Computer POS Callback (Webhook)
              </h3>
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
                        <strong>{o.orderNumber}</strong> • {o.tableName} •{" "}
                        <span className="font-mono">
                          {o.petpoojaOrderId || "Pending"}
                        </span>{" "}
                        ({o.status})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          onClick={() =>
                            handleSimulatePetpoojaWebhook(
                              o.orderNumber,
                              "preparing"
                            )
                          }
                          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold"
                        >
                          POS: Preparing
                        </button>
                        <button
                          onClick={() =>
                            handleSimulatePetpoojaWebhook(o.orderNumber, "ready")
                          }
                          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold"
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
                          className="rounded-lg bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                        >
                          POS: Served & Paid
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </section>

            <section className="rounded-2xl border border-stone-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
                    <Printer className="h-4 w-4 text-amber-800" />
                    Thermal Print Bridge Queue (ESC/POS KOT & Receipts)
                  </h3>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Local Print Bridge polls{" "}
                    <code className="rounded bg-stone-100 px-1 py-0.5 text-[11px]">
                      GET /api/print-jobs?status=queued
                    </code>{" "}
                    with header{" "}
                    <code className="rounded bg-stone-100 px-1 py-0.5 text-[11px]">
                      x-print-bridge-key
                    </code>
                    .
                  </p>
                </div>
                <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-700">
                  {printJobs.filter((j) => j.status === "queued").length} queued
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {printJobs.slice(0, 12).map((job) => (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-extrabold text-stone-900">
                        {job.jobType.toUpperCase()}
                      </span>{" "}
                      • {job.targetPrinter} • Order {job.orderNumber}{" "}
                      <span
                        className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          job.status === "printed"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {job.status}
                      </span>
                      <p className="mt-0.5 line-clamp-1 font-mono text-[11px] text-stone-500">
                        {JSON.stringify(job.payload)}
                      </p>
                    </div>
                    {job.status === "queued" && (
                      <button
                        type="button"
                        onClick={() => handleMarkPrinted(job.id)}
                        className="rounded-lg bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-stone-800"
                      >
                        Mark Printed
                      </button>
                    )}
                  </div>
                ))}
                {printJobs.length === 0 && (
                  <p className="text-xs text-stone-500">
                    No print jobs queued yet. Click KOT on any Kitchen ticket or Print Receipt in Billing.
                  </p>
                )}
              </div>
            </section>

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
                      <span className="font-bold">
                        {log.status.toUpperCase()} • {log.direction} •{" "}
                        {log.action} {log.orderNumber || ""}
                      </span>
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

        {tab === "settings" && (
          <div className="mx-auto max-w-2xl space-y-5">
            {/* Supabase Connection Card */}
            <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-stone-900">
                    Supabase PostgreSQL Database
                  </h2>
                  <p className="text-xs text-stone-500">
                    Project:{" "}
                    <code>
                      {supabaseStatus?.projectUrl ||
                        "https://zyuoplfmkhypbjlgfcpy.supabase.co"}
                    </code>
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    supabaseStatus?.connected
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {supabaseStatus?.connected
                    ? "Connected"
                    : supabaseStatus?.configured
                      ? "Schema Needed"
                      : "Key Needed"}
                </span>
              </div>
              {supabaseStatus?.message && (
                <p className="rounded-xl bg-stone-50 p-3 text-xs text-stone-700 border border-stone-200">
                  {supabaseStatus.message}
                </p>
              )}
              <button
                type="button"
                onClick={() => void checkSupabase(true)}
                disabled={syncingSupabase}
                className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50"
              >
                {syncingSupabase
                  ? "Checking & Syncing..."
                  : "Sync & Verify Supabase"}
              </button>
            </section>

            <form
              onSubmit={handleSaveSettings}
              className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6"
            >
            <h2 className="text-base font-bold text-stone-900">
              Cafe Branding, Taxes, UPI & Petpooja Configuration
            </h2>

            {/* Restaurant Logo Manager */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-stone-50 p-4">
              <div className="flex items-center gap-3.5">
                <CafeLogo
                  logoUrl={settingsDraft.logoUrl}
                  cafeName={settingsDraft.cafeName}
                  fallback="store"
                  className="h-14 w-14 rounded-2xl bg-stone-900 text-amber-400"
                  iconClassName="h-6 w-6"
                />
                <div>
                  <p className="text-xs font-bold text-stone-900">
                    Restaurant Logo
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Shown in RMS header, Customer QR Menu, Scanner, Receipts &amp; Display TV.
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-stone-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-stone-800">
                      <Upload className="h-3.5 w-3.5 text-amber-400" />
                      {settingsDraft.logoUrl ? "Change Logo" : "Upload Logo"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoFileChange}
                        className="hidden"
                      />
                    </label>
                    {settingsDraft.logoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void persistLogoUrl("", "Restaurant logo removed.")
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="w-full sm:max-w-xs">
                <label className="text-[11px] font-bold text-stone-700">
                  Or paste Logo Image URL
                </label>
                <input
                  value={settingsDraft.logoUrl || ""}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      logoUrl: e.target.value,
                    })
                  }
                  placeholder="https://example.com/logo.png"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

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
                  Merchant UPI VPA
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
                  <option value="sandbox">Sandbox Simulator</option>
                  <option value="official_api">Official Petpooja API</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-stone-700">
                  Petpooja Restaurant ID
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
                  Set <code>PETPOOJA_APP_KEY</code>,{" "}
                  <code>PETPOOJA_APP_SECRET</code>, and{" "}
                  <code>PETPOOJA_ACCESS_TOKEN</code> in <code>.env</code>.
                </span>
              </div>
            )}
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <p className="font-bold">Multi-Tenant Storefront Links ({settings.cafeSlug || "roast-ritual"})</p>
              <p className="mt-1">
                QR Scanner:{" "}
                <Link
                  href={`/c/${settings.cafeSlug || "roast-ritual"}`}
                  target="_blank"
                  className="font-bold underline"
                >
                  /c/{settings.cafeSlug || "roast-ritual"}
                </Link>{" "}
                • Digital Menu & Parcel:{" "}
                <Link
                  href={`/c/${settings.cafeSlug || "roast-ritual"}/menu`}
                  target="_blank"
                  className="font-bold underline"
                >
                  /c/{settings.cafeSlug || "roast-ritual"}/menu
                </Link>{" "}
                • Token Display TV:{" "}
                <Link
                  href={`/c/${settings.cafeSlug || "roast-ritual"}/display`}
                  target="_blank"
                  className="font-bold underline"
                >
                  /c/{settings.cafeSlug || "roast-ritual"}/display
                </Link>
              </p>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-amber-800 px-5 py-2.5 text-xs font-bold text-white"
            >
              Save Configuration
            </button>
          </form>
          </div>
        )}
      </main>
    </div>
  );
}
