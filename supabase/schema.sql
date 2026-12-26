-- BePrompter Multi-Tenant Cafe & Restaurant Management System (RMS)
-- Supports 500+ isolated cafes (`cafe_id`) in Supabase PostgreSQL (project: zyuoplfmkhypbjlgfcpy)

-- 1. Master Tenant Directory (one row per cafe business)
CREATE TABLE IF NOT EXISTS public.cafes (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT 'Specialty Coffee, All-Day Kitchen & Artisanal Bakes',
  powered_by TEXT NOT NULL DEFAULT 'BePrompter Services',
  logo_url TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'starter',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  gst_rate NUMERIC(5,2) NOT NULL DEFAULT 5.0,
  service_charge_rate NUMERIC(5,2) NOT NULL DEFAULT 5.0,
  upi_vpa TEXT NOT NULL DEFAULT '',
  upi_merchant_name TEXT NOT NULL DEFAULT '',
  loyalty_points_per_100 INTEGER NOT NULL DEFAULT 10,
  petpooja_mode TEXT NOT NULL DEFAULT 'sandbox',
  petpooja_restaurant_id TEXT NOT NULL DEFAULT '',
  petpooja_api_base_url TEXT NOT NULL DEFAULT 'https://api.petpooja.com/V1',
  petpooja_connected BOOLEAN NOT NULL DEFAULT FALSE,
  petpooja_last_sync_at TIMESTAMPTZ,
  next_ids JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Legacy compatibility / per-cafe snapshot mirror keyed by cafe_id
CREATE TABLE IF NOT EXISTS public.rms_state (
  id TEXT PRIMARY KEY,
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tenant-Scoped Relational Tables (composite PKs scoped by cafe_id)
CREATE TABLE IF NOT EXISTS public.outlets (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  gstin TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.cafe_tables (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  zone TEXT NOT NULL,
  seats INTEGER NOT NULL,
  status TEXT NOT NULL,
  guest_name TEXT,
  party_size INTEGER,
  seated_at TIMESTAMPTZ,
  assigned_waiter TEXT,
  merged_with_code TEXT,
  PRIMARY KEY (cafe_id, id),
  UNIQUE (cafe_id, code)
);

CREATE TABLE IF NOT EXISTS public.menu_categories (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  station TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.menu_items (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  category_id INTEGER NOT NULL,
  category_name TEXT NOT NULL,
  station TEXT NOT NULL,
  item_number TEXT NOT NULL DEFAULT '',
  petpooja_item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price NUMERIC NOT NULL,
  outlet_prices JSONB NOT NULL DEFAULT '{}'::jsonb,
  image_url TEXT NOT NULL DEFAULT '',
  is_veg BOOLEAN NOT NULL DEFAULT TRUE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
  is_combo BOOLEAN NOT NULL DEFAULT FALSE,
  combo_summary TEXT NOT NULL DEFAULT '',
  prep_time_mins INTEGER NOT NULL DEFAULT 5,
  customizations JSONB NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.orders (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  order_type TEXT NOT NULL,
  dispatch_status TEXT,
  delivery_address TEXT NOT NULL DEFAULT '',
  delivery_channel TEXT NOT NULL DEFAULT 'direct',
  table_code TEXT NOT NULL,
  table_name TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  payment_method TEXT,
  paid_amount NUMERIC NOT NULL DEFAULT 0,
  refunded_amount NUMERIC NOT NULL DEFAULT 0,
  refund_reason TEXT,
  payment_entries JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  cgst_amount NUMERIC NOT NULL DEFAULT 0,
  sgst_amount NUMERIC NOT NULL DEFAULT 0,
  service_charge_amount NUMERIC NOT NULL DEFAULT 0,
  discount_amount NUMERIC NOT NULL DEFAULT 0,
  discount_reason TEXT,
  coupon_code TEXT,
  cancel_reason TEXT,
  total_amount NUMERIC NOT NULL,
  loyalty_points_earned INTEGER NOT NULL DEFAULT 0,
  loyalty_points_redeemed INTEGER NOT NULL DEFAULT 0,
  petpooja_sync_status TEXT NOT NULL DEFAULT 'pending',
  petpooja_order_id TEXT,
  petpooja_kot_number TEXT,
  petpooja_sync_error TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, id),
  UNIQUE (cafe_id, order_number)
);

CREATE TABLE IF NOT EXISTS public.waiter_calls (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  table_code TEXT NOT NULL,
  table_name TEXT NOT NULL,
  request_type TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.customers (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  name TEXT NOT NULL,
  loyalty_points INTEGER NOT NULL DEFAULT 0,
  total_visits INTEGER NOT NULL DEFAULT 1,
  total_spent NUMERIC NOT NULL DEFAULT 0,
  opted_in_promo BOOLEAN NOT NULL DEFAULT TRUE,
  birth_date TEXT NOT NULL DEFAULT '',
  last_visit_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, phone)
);

CREATE TABLE IF NOT EXISTS public.reservations (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  party_size INTEGER NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  table_code TEXT,
  status TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.waitlist (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  party_size INTEGER NOT NULL,
  estimated_wait_mins INTEGER NOT NULL,
  status TEXT NOT NULL,
  table_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.inventory (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  unit TEXT NOT NULL,
  quantity NUMERIC NOT NULL,
  min_threshold NUMERIC NOT NULL,
  cost_per_unit NUMERIC NOT NULL DEFAULT 0,
  supplier_name TEXT NOT NULL,
  last_restocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.recipes (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  menu_item_id INTEGER NOT NULL,
  menu_item_name TEXT NOT NULL,
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (cafe_id, menu_item_id)
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  inventory_id INTEGER NOT NULL,
  item_name TEXT NOT NULL,
  type TEXT NOT NULL,
  delta NUMERIC NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  staff_name TEXT NOT NULL DEFAULT 'System',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.coupons (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  code TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  discount_type TEXT NOT NULL,
  discount_value NUMERIC NOT NULL,
  min_order_amount NUMERIC NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  usage_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (cafe_id, id),
  UNIQUE (cafe_id, code)
);

CREATE TABLE IF NOT EXISTS public.campaigns (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  channel TEXT NOT NULL,
  recipient_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.staff (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  assigned_section TEXT NOT NULL,
  is_clocked_in BOOLEAN NOT NULL DEFAULT FALSE,
  password_hash TEXT NOT NULL DEFAULT '',
  last_clock_in_at TIMESTAMPTZ,
  total_shifts INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (cafe_id, id),
  UNIQUE (cafe_id, email)
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.feedback (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  table_code TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.petpooja_logs (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  order_number TEXT NOT NULL,
  action TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  response JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.suppliers (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General',
  notes TEXT NOT NULL DEFAULT '',
  total_purchases NUMERIC NOT NULL DEFAULT 0,
  last_purchase_at TIMESTAMPTZ,
  PRIMARY KEY (cafe_id, id)
);

CREATE TABLE IF NOT EXISTS public.print_jobs (
  cafe_id TEXT NOT NULL DEFAULT 'default' REFERENCES public.cafes(id) ON DELETE CASCADE,
  id INTEGER NOT NULL,
  outlet_id TEXT NOT NULL,
  job_type TEXT NOT NULL,
  target_printer TEXT NOT NULL,
  order_number TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  printed_at TIMESTAMPTZ,
  PRIMARY KEY (cafe_id, id)
);

CREATE INDEX IF NOT EXISTS idx_suppliers_cafe_outlet ON public.suppliers (cafe_id, outlet_id);
CREATE INDEX IF NOT EXISTS idx_print_jobs_cafe_status ON public.print_jobs (cafe_id, outlet_id, status);

CREATE INDEX IF NOT EXISTS idx_cafes_slug ON public.cafes (slug);
CREATE INDEX IF NOT EXISTS idx_cafe_tables_cafe_outlet ON public.cafe_tables (cafe_id, outlet_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_cafe_cat ON public.menu_items (cafe_id, category_id);
CREATE INDEX IF NOT EXISTS idx_orders_cafe_outlet_created ON public.orders (cafe_id, outlet_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_cafe_table_code ON public.orders (cafe_id, table_code);
CREATE INDEX IF NOT EXISTS idx_waiter_calls_cafe_status ON public.waiter_calls (cafe_id, outlet_id, status);
CREATE INDEX IF NOT EXISTS idx_reservations_cafe_date ON public.reservations (cafe_id, outlet_id, date);
CREATE INDEX IF NOT EXISTS idx_staff_cafe_email ON public.staff (cafe_id, email);
CREATE INDEX IF NOT EXISTS idx_staff_email ON public.staff (email);
CREATE INDEX IF NOT EXISTS idx_activity_logs_cafe_created ON public.activity_logs (cafe_id, outlet_id, created_at DESC);

-- Enable RLS across all tables (Next.js server routes use SUPABASE_SERVICE_ROLE_KEY)
ALTER TABLE public.cafes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rms_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cafe_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waiter_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.petpooja_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.print_jobs ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO service_role;
