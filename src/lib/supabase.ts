import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  ActivityLog,
  CustomerProfile,
  FeedbackRecord,
  InventoryItem,
  MenuItem,
  OrderRecord,
  Outlet,
  ReservationRecord,
  StaffAccount,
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

export function getSupabaseClient(): SupabaseClient | null {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) return null;
  const sig = `${url}|${key}`;
  if (!cachedClient || cachedKey !== sig) {
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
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
      .from("rms_state")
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
        message: `Connected to ${cfg.url}, but rms_state check failed (${error.message}). ${hint}`,
      };
    }

    return {
      configured: true,
      connected: true,
      projectUrl: cfg.url,
      keyType: cfg.keyType,
      message: `Connected to Supabase (${cfg.url})`,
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

export async function loadStateFromSupabase<T>(): Promise<T | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from("rms_state")
      .select("state")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data?.state) return null;
    return data.state as T;
  } catch {
    return null;
  }
}

interface MirrorableStore {
  outlets: Outlet[];
  tables: TableInfo[];
  menuItems: MenuItem[];
  orders: OrderRecord[];
  waiterCalls: WaiterCallRecord[];
  customers: CustomerProfile[];
  reservations: ReservationRecord[];
  waitlist: WaitlistEntry[];
  inventory: InventoryItem[];
  staff: StaffAccount[];
  activityLogs: ActivityLog[];
  feedback: FeedbackRecord[];
}

export async function saveStateToSupabase(state: MirrorableStore): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client.from("rms_state").upsert(
      {
        id: "default",
        state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (error) return false;

    // Best-effort mirror to relational tables for Supabase Table Editor visibility
    await Promise.allSettled([
      state.outlets.length > 0
        ? client.from("outlets").upsert(
            state.outlets.map((o) => ({
              id: o.id,
              code: o.code,
              name: o.name,
              city: o.city,
              address: o.address,
              phone: o.phone,
              gstin: o.gstin,
              is_active: o.isActive,
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.tables.length > 0
        ? client.from("cafe_tables").upsert(
            state.tables.map((t) => ({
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
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.menuItems.length > 0
        ? client.from("menu_items").upsert(
            state.menuItems.map((m) => ({
              id: m.id,
              category_id: m.categoryId,
              category_name: m.categoryName,
              station: m.station,
              petpooja_item_id: m.petpoojaItemId,
              name: m.name,
              description: m.description,
              price: m.price,
              is_veg: m.isVeg,
              is_available: m.isAvailable,
              prep_time_mins: m.prepTimeMins,
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.orders.length > 0
        ? client.from("orders").upsert(
            state.orders.map((o) => ({
              id: o.id,
              outlet_id: o.outletId,
              order_number: o.orderNumber,
              order_type: o.orderType,
              table_code: o.tableCode,
              table_name: o.tableName,
              customer_name: o.customerName,
              customer_phone: o.customerPhone,
              status: o.status,
              payment_status: o.paymentStatus,
              payment_method: o.paymentMethod,
              paid_amount: o.paidAmount,
              total_amount: o.totalAmount,
              items: o.items,
              created_at: o.createdAt,
              updated_at: o.updatedAt,
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.waiterCalls.length > 0
        ? client.from("waiter_calls").upsert(
            state.waiterCalls.map((w) => ({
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
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.customers.length > 0
        ? client.from("customers").upsert(
            state.customers.map((c) => ({
              phone: c.phone,
              name: c.name,
              loyalty_points: c.loyaltyPoints,
              total_visits: c.totalVisits,
              total_spent: c.totalSpent,
              opted_in_promo: c.optedInPromo,
              last_visit_at: c.lastVisitAt,
            })),
            { onConflict: "phone" }
          )
        : Promise.resolve(),
      state.reservations.length > 0
        ? client.from("reservations").upsert(
            state.reservations.map((r) => ({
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
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.waitlist.length > 0
        ? client.from("waitlist").upsert(
            state.waitlist.map((w) => ({
              id: w.id,
              outlet_id: w.outletId,
              guest_name: w.guestName,
              phone: w.phone,
              party_size: w.partySize,
              estimated_wait_mins: w.estimatedWaitMins,
              status: w.status,
              table_code: w.tableCode,
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.inventory.length > 0
        ? client.from("inventory").upsert(
            state.inventory.map((i) => ({
              id: i.id,
              outlet_id: i.outletId,
              name: i.name,
              sku: i.sku,
              unit: i.unit,
              quantity: i.quantity,
              min_threshold: i.minThreshold,
              supplier_name: i.supplierName,
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.staff.length > 0
        ? client.from("staff").upsert(
            state.staff.map((s) => ({
              id: s.id,
              outlet_id: s.outletId,
              name: s.name,
              email: s.email,
              role: s.role,
              assigned_section: s.assignedSection,
              is_clocked_in: s.isClockedIn,
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.activityLogs.length > 0
        ? client.from("activity_logs").upsert(
            state.activityLogs.slice(-100).map((a) => ({
              id: a.id,
              outlet_id: a.outletId,
              actor_name: a.actorName,
              actor_role: a.actorRole,
              action: a.action,
              details: a.details,
              created_at: a.createdAt,
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
      state.feedback.length > 0
        ? client.from("feedback").upsert(
            state.feedback.map((f) => ({
              id: f.id,
              outlet_id: f.outletId,
              table_code: f.tableCode,
              customer_name: f.customerName,
              rating: f.rating,
              comment: f.comment,
              created_at: f.createdAt,
            })),
            { onConflict: "id" }
          )
        : Promise.resolve(),
    ]);

    return true;
  } catch {
    return false;
  }
}
