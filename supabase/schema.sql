-- BePrompter Cafe & Restaurant Management System (RMS)
-- Run this SQL once in Supabase SQL Editor for project: zyuoplfmkhypbjlgfcpy

-- 1. Primary atomic state store (used by Next.js / Vercel serverless APIs)
CREATE TABLE IF NOT EXISTS public.rms_state (
  id TEXT PRIMARY KEY,
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Relational mirror tables for live browsing & analytics in Supabase Table Editor
CREATE TABLE IF NOT EXISTS public.outlets (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  gstin TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.cafe_tables (
  id INTEGER PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  zone TEXT NOT NULL,
  seats INTEGER NOT NULL,
  status TEXT NOT NULL,
  guest_name TEXT,
  party_size INTEGER,
  seated_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.menu_items (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL,
  category_name TEXT NOT NULL,
  station TEXT NOT NULL,
  petpooja_item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price NUMERIC NOT NULL,
  is_veg BOOLEAN NOT NULL DEFAULT TRUE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  prep_time_mins INTEGER NOT NULL DEFAULT 5
);

CREATE TABLE IF NOT EXISTS public.orders (
  id INTEGER PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  order_number TEXT NOT NULL UNIQUE,
  order_type TEXT NOT NULL,
  table_code TEXT NOT NULL,
  table_name TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  payment_method TEXT,
  paid_amount NUMERIC NOT NULL DEFAULT 0,
  total_amount NUMERIC NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.waiter_calls (
  id INTEGER PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  table_code TEXT NOT NULL,
  table_name TEXT NOT NULL,
  request_type TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.customers (
  phone TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  loyalty_points INTEGER NOT NULL DEFAULT 0,
  total_visits INTEGER NOT NULL DEFAULT 1,
  total_spent NUMERIC NOT NULL DEFAULT 0,
  opted_in_promo BOOLEAN NOT NULL DEFAULT TRUE,
  last_visit_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reservations (
  id INTEGER PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  party_size INTEGER NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  table_code TEXT,
  status TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.waitlist (
  id INTEGER PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  party_size INTEGER NOT NULL,
  estimated_wait_mins INTEGER NOT NULL,
  status TEXT NOT NULL,
  table_code TEXT
);

CREATE TABLE IF NOT EXISTS public.inventory (
  id INTEGER PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  unit TEXT NOT NULL,
  quantity NUMERIC NOT NULL,
  min_threshold NUMERIC NOT NULL,
  supplier_name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.staff (
  id INTEGER PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  assigned_section TEXT NOT NULL,
  is_clocked_in BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id INTEGER PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.feedback (
  id INTEGER PRIMARY KEY,
  outlet_id TEXT NOT NULL,
  table_code TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cafe_tables_outlet ON public.cafe_tables (outlet_id);
CREATE INDEX IF NOT EXISTS idx_orders_outlet_created ON public.orders (outlet_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_table_code ON public.orders (table_code);
CREATE INDEX IF NOT EXISTS idx_waiter_calls_outlet_status ON public.waiter_calls (outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_reservations_outlet_date ON public.reservations (outlet_id, date);
CREATE INDEX IF NOT EXISTS idx_activity_logs_outlet_created ON public.activity_logs (outlet_id, created_at DESC);

-- Enable RLS (server routes use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS safely)
ALTER TABLE public.rms_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cafe_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waiter_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
