import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  ActivityLog,
  CafeSettings,
  CafeTenantInfo,
  CouponRecord,
  CustomerProfile,
  FeedbackRecord,
  InventoryItem,
  MenuCategory,
  MenuItem,
  OrderRecord,
  Outlet,
  PetpoojaSyncLog,
  PrintJobRecord,
  PromoCampaignLog,
  RecipeMapping,
  ReservationRecord,
  StaffAccount,
  StockMovement,
  SupplierRecord,
  TableInfo,
  WaiterCallRecord,
  WaitlistEntry,
} from "./types";

const DEFAULT_PROJECT_ID = "zyuoplfmkhypbjlgfcpy";

export interface SupabaseStatusInfo {
  configured: boolean;
  connected: boolean;
  projectUrl: string;
  keyType: "service_role" | "anon" | "missing";
  message: string;
}

export interface PersistedCafeStore {
  outlets: Outlet[];
  settings: CafeSettings;
  tables: TableInfo[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  customers: CustomerProfile[];
  orders: OrderRecord[];
  waiterCalls: WaiterCallRecord[];
  reservations: ReservationRecord[];
  waitlist: WaitlistEntry[];
  inventory: InventoryItem[];
  suppliers?: SupplierRecord[];
  printJobs?: PrintJobRecord[];
  recipes: RecipeMapping[];
  stockMovements: StockMovement[];
  coupons: CouponRecord[];
  campaigns: PromoCampaignLog[];
  staff: StaffAccount[];
  activityLogs: ActivityLog[];
  feedback: FeedbackRecord[];
  petpoojaLogs: PetpoojaSyncLog[];
  nextIds: {
    table: number;
    category: number;
    menuItem: number;
    order: number;
    orderItem: number;
    waiterCall: number;
    reservation: number;
    waitlist: number;
    inventory: number;
    supplier?: number;
    printJob?: number;
    stockMovement: number;
    coupon: number;
    campaign: number;
    staff: number;
    activity: number;
    feedback: number;
    log: number;
  };
}

export function getSupabaseConfig(): {
  url: string;
  key: string;
  keyType: "service_role" | "anon" | "missing";
} {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    `https://${process.env.SUPABASE_PROJECT_ID || DEFAULT_PROJECT_ID}.supabase.co`;

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

  if (serviceKey) {
    return { url, key: serviceKey, keyType: "service_role" };
  }
  if (anonKey) {
    return { url, key: anonKey, keyType: "anon" };
  }
  return { url, key: "", keyType: "missing" };
}

let cachedClient: SupabaseClient | null = null;
let cachedKey = "";

function createTimeoutFetch(): typeof fetch {
  return (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.signal || typeof AbortSignal.timeout !== "function") {
      return fetch(input, init);
    }
    return fetch(input, {
      ...init,
      signal: AbortSignal.timeout(8000),
    });
  };
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) return null;
  const sig = `${url}|${key}`;
  if (!cachedClient || cachedKey !== sig) {
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: createTimeoutFetch() },
    });
    cachedKey = sig;
  }
  return cachedClient;
}

export async function checkSupabaseHealth(): Promise<SupabaseStatusInfo> {
  const cfg = getSupabaseConfig();
  if (!cfg.key) {
    return {
      configured: false,
      connected: false,
      projectUrl: cfg.url,
      keyType: "missing",
      message:
        "Add SUPABASE_SERVICE_ROLE_KEY in .env.local (and Vercel Env Vars) and run supabase/schema.sql in Supabase SQL Editor.",
    };
  }
  const client = getSupabaseClient();
  if (!client) {
    return {
      configured: false,
      connected: false,
      projectUrl: cfg.url,
      keyType: cfg.keyType,
      message: "Supabase client unavailable",
    };
  }

  try {
    const { error } = await client
      .from("cafes")
      .select("id")
      .eq("id", "default")
      .maybeSingle();

    if (error) {
      const hint =
        cfg.keyType === "anon"
          ? "Using anon key (blocked by RLS). Add SUPABASE_SERVICE_ROLE_KEY in .env.local and Vercel Env Vars, then restart the server."
          : "Run supabase/schema.sql in Supabase SQL Editor.";
      return {
        configured: true,
        connected: false,
        projectUrl: cfg.url,
        keyType: cfg.keyType,
        message: `Connected to ${cfg.url}, but cafes table check failed (${error.message}). ${hint}`,
      };
    }

    return {
      configured: true,
      connected: true,
      projectUrl: cfg.url,
      keyType: cfg.keyType,
      message: `Connected to Supabase multi-tenant DB (${cfg.url})`,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      projectUrl: cfg.url,
      keyType: cfg.keyType,
      message: err instanceof Error ? err.message : "Supabase connection error",
    };
  }
}

export async function resolveCafeInSupabase(
  idOrSlug: string
): Promise<CafeTenantInfo | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const clean = idOrSlug.trim().toLowerCase();
  try {
    const { data, error } = await client
      .from("cafes")
      .select("id, slug, name, plan, is_active")
      .or(`id.eq.${clean},slug.eq.${clean}`)
      .maybeSingle();
    if (error || !data) return null;
    return {
      id: String(data.id),
      slug: String(data.slug),
      name: String(data.name),
      plan: String(data.plan || "starter"),
      isActive: Boolean(data.is_active),
    };
  } catch {
    return null;
  }
}

export async function listCafesInSupabase(): Promise<CafeTenantInfo[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("cafes")
      .select("id, slug, name, plan, is_active")
      .order("created_at", { ascending: true })
      .limit(1000);
    if (error || !data) return [];
    return data.map((row) => ({
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      plan: String(row.plan || "starter"),
      isActive: Boolean(row.is_active),
    }));
  } catch {
    return [];
  }
}

export async function findCafeIdByStaffEmailInSupabase(
  email: string
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await client
      .from("staff")
      .select("cafe_id")
      .eq("email", cleanEmail)
      .limit(1)
      .maybeSingle();
    if (error || !data?.cafe_id) return null;
    return String(data.cafe_id);
  } catch {
    return null;
  }
}

export async function loadStateFromSupabaseWithStatus<T = PersistedCafeStore>(
  cafeId: string = "default"
): Promise<{ status: "ok" | "not_found" | "error"; data: T | null }> {
  const client = getSupabaseClient();
  if (!client) return { status: "error", data: null };

  try {
    // Fast single-query path: load pre-hydrated JSON snapshot from rms_state (1 DB query instead of 22)
    const { data: snapRow, error: snapErr } = await client
      .from("rms_state")
      .select("state")
      .eq("id", cafeId)
      .maybeSingle();

    if (snapErr) {
      return { status: "error", data: null };
    }

    const snap = snapRow?.state as PersistedCafeStore | undefined;
    if (
      snap &&
      Array.isArray(snap.tables) &&
      Array.isArray(snap.outlets) &&
      Array.isArray(snap.staff)
    ) {
      return { status: "ok", data: snap as unknown as T };
    }

    const [
      cafeRes,
      outletsRes,
      tablesRes,
      catsRes,
      menuRes,
      ordersRes,
      callsRes,
      custRes,
      resvRes,
      wlRes,
      invRes,
      recRes,
      movRes,
      coupRes,
      campRes,
      staffRes,
      actRes,
      fbRes,
      ppRes,
      supRes,
      printRes,
      legacyRes,
    ] = await Promise.all([
      client.from("cafes").select("*").eq("id", cafeId).maybeSingle(),
      client.from("outlets").select("*").eq("cafe_id", cafeId),
      client
        .from("cafe_tables")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("menu_categories")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("sort_order", { ascending: true }),
      client
        .from("menu_items")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("orders")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("waiter_calls")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client.from("customers").select("*").eq("cafe_id", cafeId),
      client
        .from("reservations")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("waitlist")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("inventory")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client.from("recipes").select("*").eq("cafe_id", cafeId),
      client
        .from("stock_movements")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("coupons")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("campaigns")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("staff")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("activity_logs")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true })
        .limit(500),
      client
        .from("feedback")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("petpooja_logs")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true })
        .limit(200),
      client
        .from("suppliers")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true }),
      client
        .from("print_jobs")
        .select("*")
        .eq("cafe_id", cafeId)
        .order("id", { ascending: true })
        .limit(200),
      client.from("rms_state").select("state").eq("id", cafeId).maybeSingle(),
    ]);

    const legacy = legacyRes.data?.state as PersistedCafeStore | undefined;
    const cafeRow = cafeRes.data;

    if (cafeRes.error || legacyRes.error) {
      return { status: "error", data: null };
    }

    if (!cafeRow && !legacy) {
      return { status: "not_found", data: null };
    }

    // If relational rows exist for this cafe, hydrate directly from normalized PostgreSQL tables
    const hasRelationalOutlets =
      !outletsRes.error && (outletsRes.data?.length || 0) > 0;
    const hasRelationalStaff =
      !staffRes.error && (staffRes.data?.length || 0) > 0;

    if (cafeRow && hasRelationalOutlets && hasRelationalStaff) {
      const legacyMenuMap = new Map<number, MenuItem>(
        (legacy?.menuItems || []).map((m) => [m.id, m])
      );
      const legacyStaffMap = new Map<number, StaffAccount>(
        (legacy?.staff || []).map((s) => [s.id, s])
      );

      const outlets: Outlet[] = (outletsRes.data || []).map((o) => ({
        id: String(o.id),
        code: String(o.code),
        name: String(o.name),
        city: String(o.city),
        address: String(o.address),
        phone: String(o.phone),
        gstin: String(o.gstin || ""),
        isActive: Boolean(o.is_active),
      }));

      const tables: TableInfo[] = (tablesRes.data || []).map((t) => ({
        id: Number(t.id),
        outletId: String(t.outlet_id),
        code: String(t.code),
        name: String(t.name),
        zone: String(t.zone),
        seats: Number(t.seats),
        status: t.status as TableInfo["status"],
        seatedAt: t.seated_at ? String(t.seated_at) : null,
        guestName: t.guest_name ? String(t.guest_name) : null,
        partySize: t.party_size != null ? Number(t.party_size) : null,
        assignedWaiter: t.assigned_waiter ? String(t.assigned_waiter) : null,
        mergedWithCode: t.merged_with_code ? String(t.merged_with_code) : null,
      }));

      const categories: MenuCategory[] =
        (catsRes.data?.length || 0) > 0
          ? (catsRes.data || []).map((c) => ({
              id: Number(c.id),
              slug: String(c.slug),
              name: String(c.name),
              station: c.station as MenuCategory["station"],
              sortOrder: Number(c.sort_order || 1),
            }))
          : legacy?.categories || [];

      const menuItems: MenuItem[] = (menuRes.data || []).map((m) => {
        const legacyItem = legacyMenuMap.get(Number(m.id));
        const customizations = Array.isArray(m.customizations)
          ? m.customizations
          : [];
        const outletPrices =
          m.outlet_prices &&
          typeof m.outlet_prices === "object" &&
          Object.keys(m.outlet_prices).length > 0
            ? (m.outlet_prices as Record<string, number>)
            : legacyItem?.outletPrices;

        return {
          id: Number(m.id),
          categoryId: Number(m.category_id),
          categoryName: String(m.category_name),
          station: m.station as MenuItem["station"],
          itemNumber: String(
            m.item_number ||
              String(m.petpooja_item_id || "").replace(/^PP-/i, "") ||
              m.id
          ),
          petpoojaItemId: String(m.petpooja_item_id),
          name: String(m.name),
          description: String(m.description || ""),
          price: Number(m.price),
          outletPrices,
          imageUrl: String(m.image_url || legacyItem?.imageUrl || ""),
          isVeg: Boolean(m.is_veg),
          isAvailable: Boolean(m.is_available),
          isBestseller: Boolean(m.is_bestseller || legacyItem?.isBestseller),
          isCombo: Boolean(m.is_combo || legacyItem?.isCombo),
          comboSummary: String(m.combo_summary || legacyItem?.comboSummary || ""),
          prepTimeMins: Number(m.prep_time_mins || 5),
          customizations:
            customizations.length > 0
              ? customizations
              : legacyItem?.customizations || [],
        };
      });

      const orders: OrderRecord[] = (ordersRes.data || []).map((o) => ({
        id: Number(o.id),
        outletId: String(o.outlet_id),
        orderNumber: String(o.order_number),
        orderType: o.order_type as OrderRecord["orderType"],
        dispatchStatus: (o.dispatch_status || null) as OrderRecord["dispatchStatus"],
        deliveryAddress: String(o.delivery_address || ""),
        deliveryChannel: (o.delivery_channel || "direct") as OrderRecord["deliveryChannel"],
        tableCode: String(o.table_code),
        tableName: String(o.table_name),
        customerName: String(o.customer_name),
        customerPhone: String(o.customer_phone || ""),
        status: o.status as OrderRecord["status"],
        paymentStatus: o.payment_status as OrderRecord["paymentStatus"],
        paymentMethod: (o.payment_method || null) as OrderRecord["paymentMethod"],
        paidAmount: Number(o.paid_amount || 0),
        refundedAmount: Number(o.refunded_amount || 0),
        refundReason: o.refund_reason ? String(o.refund_reason) : null,
        paymentEntries: Array.isArray(o.payment_entries) ? o.payment_entries : [],
        subtotal: Number(o.subtotal || o.total_amount || 0),
        cgstAmount: Number(o.cgst_amount || 0),
        sgstAmount: Number(o.sgst_amount || 0),
        serviceChargeAmount: Number(o.service_charge_amount || 0),
        discountAmount: Number(o.discount_amount || 0),
        discountReason: o.discount_reason ? String(o.discount_reason) : null,
        couponCode: o.coupon_code ? String(o.coupon_code) : null,
        cancelReason: o.cancel_reason ? String(o.cancel_reason) : null,
        totalAmount: Number(o.total_amount),
        loyaltyPointsEarned: Number(o.loyalty_points_earned || 0),
        loyaltyPointsRedeemed: Number(o.loyalty_points_redeemed || 0),
        petpoojaSyncStatus: (o.petpooja_sync_status ||
          "synced") as OrderRecord["petpoojaSyncStatus"],
        petpoojaOrderId: o.petpooja_order_id ? String(o.petpooja_order_id) : null,
        petpoojaKotNumber: o.petpooja_kot_number
          ? String(o.petpooja_kot_number)
          : null,
        petpoojaSyncError: o.petpooja_sync_error
          ? String(o.petpooja_sync_error)
          : null,
        createdAt: String(o.created_at),
        updatedAt: String(o.updated_at),
        items: Array.isArray(o.items) ? o.items : [],
      }));

      const waiterCalls: WaiterCallRecord[] = (callsRes.data || []).map((w) => ({
        id: Number(w.id),
        outletId: String(w.outlet_id),
        tableCode: String(w.table_code),
        tableName: String(w.table_name),
        requestType: w.request_type as WaiterCallRecord["requestType"],
        note: String(w.note || ""),
        status: w.status as WaiterCallRecord["status"],
        createdAt: String(w.created_at),
        resolvedAt: w.resolved_at ? String(w.resolved_at) : null,
      }));

      const customers: CustomerProfile[] = (custRes.data || []).map((c) => ({
        phone: String(c.phone),
        name: String(c.name),
        loyaltyPoints: Number(c.loyalty_points || 0),
        totalVisits: Number(c.total_visits || 1),
        totalSpent: Number(c.total_spent || 0),
        optedInPromo: Boolean(c.opted_in_promo),
        birthDate: c.birth_date ? String(c.birth_date) : "",
        lastVisitAt: String(c.last_visit_at),
      }));

      const reservations: ReservationRecord[] = (resvRes.data || []).map((r) => ({
        id: Number(r.id),
        outletId: String(r.outlet_id),
        guestName: String(r.guest_name),
        phone: String(r.phone),
        partySize: Number(r.party_size),
        date: String(r.date),
        time: String(r.time),
        tableCode: r.table_code ? String(r.table_code) : null,
        notes: String(r.notes || ""),
        status: r.status as ReservationRecord["status"],
        reminderSent: Boolean(r.reminder_sent),
        createdAt: String(r.created_at),
      }));

      const waitlist: WaitlistEntry[] = (wlRes.data || []).map((w) => ({
        id: Number(w.id),
        outletId: String(w.outlet_id),
        guestName: String(w.guest_name),
        phone: String(w.phone),
        partySize: Number(w.party_size),
        estimatedWaitMins: Number(w.estimated_wait_mins),
        status: w.status as WaitlistEntry["status"],
        tableCode: w.table_code ? String(w.table_code) : null,
        createdAt: String(w.created_at),
      }));

      const inventory: InventoryItem[] = (invRes.data || []).map((i) => ({
        id: Number(i.id),
        outletId: String(i.outlet_id),
        name: String(i.name),
        sku: String(i.sku),
        unit: String(i.unit),
        quantity: Number(i.quantity),
        minThreshold: Number(i.min_threshold),
        costPerUnit: Number(i.cost_per_unit || 0),
        supplierName: String(i.supplier_name || ""),
        lastRestockedAt: String(i.last_restocked_at),
      }));

      const recipes: RecipeMapping[] = (recRes.data || []).map((r) => ({
        menuItemId: Number(r.menu_item_id),
        menuItemName: String(r.menu_item_name),
        ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
      }));

      const stockMovements: StockMovement[] = (movRes.data || []).map((m) => ({
        id: Number(m.id),
        outletId: String(m.outlet_id),
        inventoryId: Number(m.inventory_id),
        itemName: String(m.item_name),
        type: m.type as StockMovement["type"],
        delta: Number(m.delta),
        reason: String(m.reason || ""),
        staffName: String(m.staff_name || "System"),
        createdAt: String(m.created_at),
      }));

      const coupons: CouponRecord[] = (coupRes.data || []).map((c) => ({
        id: Number(c.id),
        code: String(c.code),
        description: String(c.description || ""),
        discountType: c.discount_type as CouponRecord["discountType"],
        discountValue: Number(c.discount_value),
        minOrderAmount: Number(c.min_order_amount || 0),
        isActive: Boolean(c.is_active),
        usageCount: Number(c.usage_count || 0),
      }));

      const campaigns: PromoCampaignLog[] = (campRes.data || []).map((c) => ({
        id: Number(c.id),
        title: String(c.title),
        message: String(c.message),
        channel: c.channel as PromoCampaignLog["channel"],
        recipientCount: Number(c.recipient_count || 0),
        sentAt: String(c.created_at),
      }));

      const staff: StaffAccount[] = (staffRes.data || []).map((s) => {
        const legacyStaff = legacyStaffMap.get(Number(s.id));
        return {
          id: Number(s.id),
          outletId: String(s.outlet_id),
          name: String(s.name),
          email: String(s.email),
          password: String(s.password_hash || legacyStaff?.password || "staff123"),
          role: s.role as StaffAccount["role"],
          assignedSection: String(s.assigned_section),
          isClockedIn: Boolean(s.is_clocked_in),
          lastClockInAt: s.last_clock_in_at ? String(s.last_clock_in_at) : null,
          totalShifts: Number(s.total_shifts || 0),
        };
      });

      const activityLogs: ActivityLog[] = (actRes.data || []).map((a) => ({
        id: Number(a.id),
        outletId: String(a.outlet_id),
        actorName: String(a.actor_name),
        actorRole: a.actor_role as ActivityLog["actorRole"],
        action: String(a.action),
        details: String(a.details),
        createdAt: String(a.created_at),
      }));

      const feedback: FeedbackRecord[] = (fbRes.data || []).map((f) => ({
        id: Number(f.id),
        outletId: String(f.outlet_id),
        orderId: null,
        tableCode: String(f.table_code),
        customerName: String(f.customer_name),
        customerPhone: "",
        rating: Number(f.rating),
        comment: String(f.comment || ""),
        createdAt: String(f.created_at),
      }));

      const petpoojaLogs: PetpoojaSyncLog[] = (ppRes.data || []).map((p) => ({
        id: Number(p.id),
        direction: "outbound",
        action: String(p.action),
        orderNumber: p.order_number ? String(p.order_number) : null,
        status: (p.status === "failed" ? "failed" : "success") as PetpoojaSyncLog["status"],
        payloadJson: JSON.stringify(p.payload || {}),
        responseJson: JSON.stringify(p.response || {}),
        createdAt: String(p.created_at),
      }));

      const suppliers: SupplierRecord[] = (supRes.data || []).map((s) => ({
        id: Number(s.id),
        outletId: String(s.outlet_id),
        name: String(s.name),
        phone: String(s.phone || ""),
        email: String(s.email || ""),
        gstin: String(s.gstin || ""),
        category: String(s.category || "General"),
        notes: String(s.notes || ""),
        totalPurchases: Number(s.total_purchases || 0),
        lastPurchaseAt: s.last_purchase_at ? String(s.last_purchase_at) : null,
      }));

      const printJobs: PrintJobRecord[] = (printRes.data || []).map((pj) => ({
        id: Number(pj.id),
        outletId: String(pj.outlet_id),
        jobType: (pj.job_type === "receipt" ? "receipt" : "kot") as PrintJobRecord["jobType"],
        targetPrinter: (pj.target_printer === "counter"
          ? "counter"
          : "kitchen") as PrintJobRecord["targetPrinter"],
        orderNumber: String(pj.order_number),
        payload: (pj.payload || {}) as Record<string, unknown>,
        status: (pj.status || "queued") as PrintJobRecord["status"],
        createdAt: String(pj.created_at),
        printedAt: pj.printed_at ? String(pj.printed_at) : null,
      }));

      const nextIds = {
        table:
          Number(cafeRow.next_ids?.table) ||
          Math.max(1, ...tables.map((t) => t.id + 1)),
        category:
          Number(cafeRow.next_ids?.category) ||
          Math.max(1, ...categories.map((c) => c.id + 1)),
        menuItem:
          Number(cafeRow.next_ids?.menuItem) ||
          Math.max(1, ...menuItems.map((m) => m.id + 1)),
        order:
          Number(cafeRow.next_ids?.order) ||
          Math.max(1, ...orders.map((o) => o.id + 1)),
        orderItem:
          Number(cafeRow.next_ids?.orderItem) ||
          Math.max(
            1,
            ...orders.flatMap((o) => o.items.map((i) => i.id + 1))
          ),
        waiterCall:
          Number(cafeRow.next_ids?.waiterCall) ||
          Math.max(1, ...waiterCalls.map((w) => w.id + 1)),
        reservation:
          Number(cafeRow.next_ids?.reservation) ||
          Math.max(1, ...reservations.map((r) => r.id + 1)),
        waitlist:
          Number(cafeRow.next_ids?.waitlist) ||
          Math.max(1, ...waitlist.map((w) => w.id + 1)),
        inventory:
          Number(cafeRow.next_ids?.inventory) ||
          Math.max(1, ...inventory.map((i) => i.id + 1)),
        supplier:
          Number(cafeRow.next_ids?.supplier) ||
          Math.max(1, ...suppliers.map((s) => s.id + 1)),
        printJob:
          Number(cafeRow.next_ids?.printJob) ||
          Math.max(1, ...printJobs.map((p) => p.id + 1)),
        stockMovement:
          Number(cafeRow.next_ids?.stockMovement) ||
          Math.max(1, ...stockMovements.map((m) => m.id + 1)),
        coupon:
          Number(cafeRow.next_ids?.coupon) ||
          Math.max(1, ...coupons.map((c) => c.id + 1)),
        campaign:
          Number(cafeRow.next_ids?.campaign) ||
          Math.max(1, ...campaigns.map((c) => c.id + 1)),
        staff:
          Number(cafeRow.next_ids?.staff) ||
          Math.max(1, ...staff.map((s) => s.id + 1)),
        activity:
          Number(cafeRow.next_ids?.activity) ||
          Math.max(1, ...activityLogs.map((a) => a.id + 1)),
        feedback:
          Number(cafeRow.next_ids?.feedback) ||
          Math.max(1, ...feedback.map((f) => f.id + 1)),
        log:
          Number(cafeRow.next_ids?.log) ||
          Math.max(1, ...petpoojaLogs.map((l) => l.id + 1)),
      };

      const settings: CafeSettings = {
        cafeId: String(cafeRow.id),
        cafeSlug: String(cafeRow.slug),
        plan: String(cafeRow.plan || "starter"),
        cafeName: String(cafeRow.name),
        tagline: String(cafeRow.tagline || ""),
        poweredBy: String(cafeRow.powered_by || "BePrompter Services"),
        logoUrl: String(cafeRow.logo_url || ""),
        gstRate: Number(cafeRow.gst_rate ?? 5),
        serviceChargeRate: Number(cafeRow.service_charge_rate ?? 5),
        upiVpa: String(cafeRow.upi_vpa || ""),
        upiMerchantName: String(cafeRow.upi_merchant_name || cafeRow.name),
        loyaltyPointsPer100: Number(cafeRow.loyalty_points_per_100 ?? 10),
        petpoojaMode:
          cafeRow.petpooja_mode === "official_api" ? "official_api" : "sandbox",
        petpoojaRestaurantId: String(cafeRow.petpooja_restaurant_id || ""),
        petpoojaApiBaseUrl: String(
          cafeRow.petpooja_api_base_url || "https://api.petpooja.com/V1"
        ),
        petpoojaConnected: Boolean(cafeRow.petpooja_connected),
        petpoojaLastSyncAt: cafeRow.petpooja_last_sync_at
          ? String(cafeRow.petpooja_last_sync_at)
          : null,
      };

      const store: PersistedCafeStore = {
        outlets,
        settings,
        tables,
        categories,
        menuItems,
        customers,
        orders,
        waiterCalls,
        reservations,
        waitlist,
        inventory,
        suppliers,
        printJobs,
        recipes,
        stockMovements,
        coupons,
        campaigns,
        staff,
        activityLogs,
        feedback,
        petpoojaLogs,
        nextIds,
      };
      return { status: "ok", data: store as unknown as T };
    }

    if (legacy) {
      return { status: "ok", data: legacy as unknown as T };
    }
    return { status: "not_found", data: null };
  } catch {
    return { status: "error", data: null };
  }
}

export async function loadStateFromSupabase<T = PersistedCafeStore>(
  cafeId: string = "default"
): Promise<T | null> {
  const res = await loadStateFromSupabaseWithStatus<T>(cafeId);
  return res.data;
}

export async function saveStateToSupabase(
  state: PersistedCafeStore,
  cafeId: string = "default",
  options?: { syncRelational?: boolean }
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const slug =
    state.settings.cafeSlug ||
    (cafeId === "default" ? "roast-ritual" : cafeId.replace(/[^a-z0-9-]/gi, "-"));

  try {
    // 1. Always persist atomic rms_state snapshot first (1 single DB query -> never floods PostgREST's 10-connection pool)
    const { error: snapErr } = await client.from("rms_state").upsert(
      {
        id: cafeId,
        state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (snapErr) return false;

    if (!options?.syncRelational) {
      return true;
    }

    const { error: cafeErr } = await client.from("cafes").upsert(
      {
        id: cafeId,
        slug,
        name: state.settings.cafeName,
        tagline: state.settings.tagline,
        powered_by: state.settings.poweredBy,
        logo_url: state.settings.logoUrl || "",
        plan: state.settings.plan || (cafeId === "default" ? "growth" : "starter"),
        is_active: true,
        gst_rate: state.settings.gstRate,
        service_charge_rate: state.settings.serviceChargeRate,
        upi_vpa: state.settings.upiVpa,
        upi_merchant_name: state.settings.upiMerchantName,
        loyalty_points_per_100: state.settings.loyaltyPointsPer100,
        petpooja_mode: state.settings.petpoojaMode,
        petpooja_restaurant_id: state.settings.petpoojaRestaurantId,
        petpooja_api_base_url: state.settings.petpoojaApiBaseUrl,
        petpooja_connected: state.settings.petpoojaConnected,
        petpooja_last_sync_at: state.settings.petpoojaLastSyncAt,
        next_ids: state.nextIds,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (cafeErr) return false;

    const relationalOps: Array<() => PromiseLike<unknown>> = [
      () =>
        state.outlets.length > 0
          ? client.from("outlets").upsert(
              state.outlets.map((o) => ({
                cafe_id: cafeId,
                id: o.id,
                code: o.code,
                name: o.name,
                city: o.city,
                address: o.address,
                phone: o.phone,
                gstin: o.gstin,
                is_active: o.isActive,
              })),
              { onConflict: "cafe_id,id" }
            )
          : Promise.resolve(),
      () =>
        state.tables.length > 0
          ? client.from("cafe_tables").upsert(
              state.tables.map((t) => ({
                cafe_id: cafeId,
                id: t.id,
                outlet_id: t.outletId,
                code: t.code,
                name: t.name,
                zone: t.zone,
                seats: t.seats,
                status: t.status,
                guest_name: t.guestName,
              party_size: t.partySize,
              seated_at: t.seatedAt,
              assigned_waiter: t.assignedWaiter,
              merged_with_code: t.mergedWithCode,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.categories.length > 0
        ? client.from("menu_categories").upsert(
            state.categories.map((c) => ({
              cafe_id: cafeId,
              id: c.id,
              slug: c.slug,
              name: c.name,
              station: c.station,
              sort_order: c.sortOrder,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.menuItems.length > 0
        ? client.from("menu_items").upsert(
            state.menuItems.map((m) => ({
              cafe_id: cafeId,
              id: m.id,
              category_id: m.categoryId,
              category_name: m.categoryName,
              station: m.station,
              item_number: m.itemNumber || String(m.id),
              petpooja_item_id: m.petpoojaItemId,
              name: m.name,
              description: m.description,
              price: m.price,
              outlet_prices: m.outletPrices || {},
              image_url: m.imageUrl,
              is_veg: m.isVeg,
              is_available: m.isAvailable,
              is_bestseller: m.isBestseller,
              is_combo: Boolean(m.isCombo),
              combo_summary: m.comboSummary || "",
              prep_time_mins: m.prepTimeMins,
              customizations: m.customizations || [],
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.orders.length > 0
        ? client.from("orders").upsert(
            state.orders.map((o) => ({
              cafe_id: cafeId,
              id: o.id,
              outlet_id: o.outletId,
              order_number: o.orderNumber,
              order_type: o.orderType,
              dispatch_status: o.dispatchStatus,
              delivery_address: o.deliveryAddress,
              delivery_channel: o.deliveryChannel,
              table_code: o.tableCode,
              table_name: o.tableName,
              customer_name: o.customerName,
              customer_phone: o.customerPhone,
              status: o.status,
              payment_status: o.paymentStatus,
              payment_method: o.paymentMethod,
              paid_amount: o.paidAmount,
              refunded_amount: o.refundedAmount,
              refund_reason: o.refundReason,
              payment_entries: o.paymentEntries || [],
              subtotal: o.subtotal,
              cgst_amount: o.cgstAmount,
              sgst_amount: o.sgstAmount,
              service_charge_amount: o.serviceChargeAmount,
              discount_amount: o.discountAmount,
              discount_reason: o.discountReason,
              coupon_code: o.couponCode,
              cancel_reason: o.cancelReason,
              total_amount: o.totalAmount,
              loyalty_points_earned: o.loyaltyPointsEarned,
              loyalty_points_redeemed: o.loyaltyPointsRedeemed,
              petpooja_sync_status: o.petpoojaSyncStatus,
              petpooja_order_id: o.petpoojaOrderId,
              petpooja_kot_number: o.petpoojaKotNumber,
              petpooja_sync_error: o.petpoojaSyncError,
              items: o.items,
              created_at: o.createdAt,
              updated_at: o.updatedAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.waiterCalls.length > 0
        ? client.from("waiter_calls").upsert(
            state.waiterCalls.map((w) => ({
              cafe_id: cafeId,
              id: w.id,
              outlet_id: w.outletId,
              table_code: w.tableCode,
              table_name: w.tableName,
              request_type: w.requestType,
              note: w.note,
              status: w.status,
              created_at: w.createdAt,
              resolved_at: w.resolvedAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.customers.length > 0
        ? client.from("customers").upsert(
            state.customers.map((c) => ({
              cafe_id: cafeId,
              phone: c.phone,
              name: c.name,
              loyalty_points: c.loyaltyPoints,
              total_visits: c.totalVisits,
              total_spent: c.totalSpent,
              opted_in_promo: c.optedInPromo,
              birth_date: c.birthDate || "",
              last_visit_at: c.lastVisitAt,
            })),
            { onConflict: "cafe_id,phone" }
          )
        : Promise.resolve(),
      () =>
        state.reservations.length > 0
        ? client.from("reservations").upsert(
            state.reservations.map((r) => ({
              cafe_id: cafeId,
              id: r.id,
              outlet_id: r.outletId,
              guest_name: r.guestName,
              phone: r.phone,
              party_size: r.partySize,
              date: r.date,
              time: r.time,
              table_code: r.tableCode,
              status: r.status,
              notes: r.notes,
              reminder_sent: r.reminderSent,
              created_at: r.createdAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.waitlist.length > 0
        ? client.from("waitlist").upsert(
            state.waitlist.map((w) => ({
              cafe_id: cafeId,
              id: w.id,
              outlet_id: w.outletId,
              guest_name: w.guestName,
              phone: w.phone,
              party_size: w.partySize,
              estimated_wait_mins: w.estimatedWaitMins,
              status: w.status,
              table_code: w.tableCode,
              created_at: w.createdAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.inventory.length > 0
        ? client.from("inventory").upsert(
            state.inventory.map((i) => ({
              cafe_id: cafeId,
              id: i.id,
              outlet_id: i.outletId,
              name: i.name,
              sku: i.sku,
              unit: i.unit,
              quantity: i.quantity,
              min_threshold: i.minThreshold,
              cost_per_unit: i.costPerUnit,
              supplier_name: i.supplierName,
              last_restocked_at: i.lastRestockedAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.recipes.length > 0
        ? client.from("recipes").upsert(
            state.recipes.map((r) => ({
              cafe_id: cafeId,
              menu_item_id: r.menuItemId,
              menu_item_name: r.menuItemName,
              ingredients: r.ingredients,
            })),
            { onConflict: "cafe_id,menu_item_id" }
          )
        : Promise.resolve(),
      () =>
        state.stockMovements.length > 0
        ? client.from("stock_movements").upsert(
            state.stockMovements.slice(-200).map((m) => ({
              cafe_id: cafeId,
              id: m.id,
              outlet_id: m.outletId,
              inventory_id: m.inventoryId,
              item_name: m.itemName,
              type: m.type,
              delta: m.delta,
              reason: m.reason,
              staff_name: m.staffName,
              created_at: m.createdAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.coupons.length > 0
        ? client.from("coupons").upsert(
            state.coupons.map((c) => ({
              cafe_id: cafeId,
              id: c.id,
              code: c.code,
              description: c.description,
              discount_type: c.discountType,
              discount_value: c.discountValue,
              min_order_amount: c.minOrderAmount,
              is_active: c.isActive,
              usage_count: c.usageCount,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.campaigns.length > 0
        ? client.from("campaigns").upsert(
            state.campaigns.map((c) => ({
              cafe_id: cafeId,
              id: c.id,
              title: c.title,
              message: c.message,
              channel: c.channel,
              recipient_count: c.recipientCount,
              created_at: c.sentAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.staff.length > 0
        ? client.from("staff").upsert(
            state.staff.map((s) => ({
              cafe_id: cafeId,
              id: s.id,
              outlet_id: s.outletId,
              name: s.name,
              email: s.email.toLowerCase(),
              role: s.role,
              assigned_section: s.assignedSection,
              is_clocked_in: s.isClockedIn,
              password_hash: s.password,
              last_clock_in_at: s.lastClockInAt,
              total_shifts: s.totalShifts,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.activityLogs.length > 0
        ? client.from("activity_logs").upsert(
            state.activityLogs.slice(-150).map((a) => ({
              cafe_id: cafeId,
              id: a.id,
              outlet_id: a.outletId,
              actor_name: a.actorName,
              actor_role: a.actorRole,
              action: a.action,
              details: a.details,
              created_at: a.createdAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.feedback.length > 0
        ? client.from("feedback").upsert(
            state.feedback.map((f) => ({
              cafe_id: cafeId,
              id: f.id,
              outlet_id: f.outletId,
              table_code: f.tableCode,
              customer_name: f.customerName,
              rating: f.rating,
              comment: f.comment,
              created_at: f.createdAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        state.petpoojaLogs.length > 0
        ? client.from("petpooja_logs").upsert(
            state.petpoojaLogs.slice(-100).map((p) => ({
              cafe_id: cafeId,
              id: p.id,
              order_number: p.orderNumber || "",
              action: p.action,
              mode: state.settings.petpoojaMode,
              status: p.status,
              payload: safeJsonParse(p.payloadJson),
              response: safeJsonParse(p.responseJson),
              created_at: p.createdAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        (state.suppliers || []).length > 0
        ? client.from("suppliers").upsert(
            (state.suppliers || []).map((s) => ({
              cafe_id: cafeId,
              id: s.id,
              outlet_id: s.outletId,
              name: s.name,
              phone: s.phone,
              email: s.email,
              gstin: s.gstin,
              category: s.category,
              notes: s.notes,
              total_purchases: s.totalPurchases,
              last_purchase_at: s.lastPurchaseAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
      () =>
        (state.printJobs || []).length > 0
        ? client.from("print_jobs").upsert(
            (state.printJobs || []).slice(-100).map((pj) => ({
              cafe_id: cafeId,
              id: pj.id,
              outlet_id: pj.outletId,
              job_type: pj.jobType,
              target_printer: pj.targetPrinter,
              order_number: pj.orderNumber,
              payload: pj.payload || {},
              status: pj.status,
              created_at: pj.createdAt,
              printed_at: pj.printedAt,
            })),
            { onConflict: "cafe_id,id" }
          )
        : Promise.resolve(),
    ];

    let allOk = true;
    for (let i = 0; i < relationalOps.length; i += 2) {
      const batch = relationalOps.slice(i, i + 2).map((fn) => fn());
      const batchRes = await Promise.allSettled(batch);
      if (batchRes.some((r) => r.status === "rejected")) {
        allOk = false;
      }
    }

    return allOk;
  } catch {
    return false;
  }
}

function safeJsonParse(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}
