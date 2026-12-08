import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  AnalyticsSummary,
  CafeSettings,
  CustomerProfile,
  CustomizationGroup,
  FeedbackRecord,
  MenuCategory,
  MenuItem,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PetpoojaSyncLog,
  PetpoojaSyncStatus,
  SelectedCustomization,
  TableInfo,
  WaiterCallRecord,
  WaiterCallStatus,
  WaiterRequestType,
} from "./types";

const globalForDb = globalThis as unknown as {
  __beprompterDb?: DatabaseSync;
  __beprompterSeeded?: boolean;
};

function getDbPath(): string {
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, "cafe.db");
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__beprompterDb) {
    const db = new DatabaseSync(getDbPath());
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    initSchema(db);
    globalForDb.__beprompterDb = db;
  }
  if (!globalForDb.__beprompterSeeded) {
    seedIfEmpty(globalForDb.__beprompterDb);
    globalForDb.__beprompterSeeded = true;
  }
  return globalForDb.__beprompterDb;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      cafe_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      powered_by TEXT NOT NULL,
      gst_rate REAL NOT NULL DEFAULT 5.0,
      service_charge_rate REAL NOT NULL DEFAULT 5.0,
      upi_vpa TEXT NOT NULL,
      upi_merchant_name TEXT NOT NULL,
      loyalty_points_per_100 INTEGER NOT NULL DEFAULT 10,
      petpooja_mode TEXT NOT NULL DEFAULT 'sandbox',
      petpooja_restaurant_id TEXT NOT NULL DEFAULT 'PP-CAF-1084',
      petpooja_api_base_url TEXT NOT NULL DEFAULT 'https://api.petpooja.com/V1',
      petpooja_connected INTEGER NOT NULL DEFAULT 1,
      petpooja_last_sync_at TEXT
    );

    CREATE TABLE IF NOT EXISTS cafe_tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      zone TEXT NOT NULL,
      seats INTEGER NOT NULL DEFAULT 4,
      status TEXT NOT NULL DEFAULT 'available'
    );

    CREATE TABLE IF NOT EXISTS menu_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES menu_categories(id) ON DELETE CASCADE,
      petpooja_item_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      image_url TEXT NOT NULL,
      is_veg INTEGER NOT NULL DEFAULT 1,
      is_available INTEGER NOT NULL DEFAULT 1,
      is_bestseller INTEGER NOT NULL DEFAULT 0,
      prep_time_mins INTEGER NOT NULL DEFAULT 10,
      customizations_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS customers (
      phone TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      loyalty_points INTEGER NOT NULL DEFAULT 0,
      total_visits INTEGER NOT NULL DEFAULT 1,
      total_spent REAL NOT NULL DEFAULT 0,
      last_visit_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      table_code TEXT NOT NULL,
      table_name TEXT NOT NULL,
      customer_name TEXT NOT NULL DEFAULT 'Guest',
      customer_phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      payment_status TEXT NOT NULL DEFAULT 'unpaid',
      payment_method TEXT,
      subtotal REAL NOT NULL,
      cgst_amount REAL NOT NULL,
      sgst_amount REAL NOT NULL,
      service_charge_amount REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      loyalty_points_earned INTEGER NOT NULL DEFAULT 0,
      loyalty_points_redeemed INTEGER NOT NULL DEFAULT 0,
      petpooja_sync_status TEXT NOT NULL DEFAULT 'pending',
      petpooja_order_id TEXT,
      petpooja_kot_number TEXT,
      petpooja_sync_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      menu_item_id INTEGER NOT NULL,
      item_name TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      selected_customizations_json TEXT NOT NULL DEFAULT '[]',
      special_instructions TEXT NOT NULL DEFAULT '',
      line_total REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS waiter_calls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_code TEXT NOT NULL,
      table_name TEXT NOT NULL,
      request_type TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      table_code TEXT NOT NULL,
      customer_name TEXT NOT NULL DEFAULT 'Guest',
      customer_phone TEXT NOT NULL DEFAULT '',
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS petpooja_sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      direction TEXT NOT NULL,
      action TEXT NOT NULL,
      order_number TEXT,
      status TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      response_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function seedIfEmpty(db: DatabaseSync): void {
  const tableCountRow = db
    .prepare("SELECT COUNT(*) as count FROM cafe_tables")
    .get() as { count: number };

  if (tableCountRow.count > 0) {
    return;
  }

  const now = new Date();
  const isoNow = now.toISOString();
  const hoursAgo = (h: number) =>
    new Date(now.getTime() - h * 60 * 60 * 1000).toISOString();
  const minsAgo = (m: number) =>
    new Date(now.getTime() - m * 60 * 1000).toISOString();

  const cafeName = process.env.NEXT_PUBLIC_CAFE_NAME || "Roast & Ritual Cafe";
  const poweredBy = process.env.NEXT_PUBLIC_POWERED_BY || "BePrompter Services";
  const upiVpa = process.env.CAFE_UPI_VPA || "roastritual@okaxis";
  const upiMerchantName =
    process.env.CAFE_UPI_MERCHANT_NAME || "Roast & Ritual Cafe";
  const petpoojaMode =
    process.env.PETPOOJA_MODE === "official_api" ? "official_api" : "sandbox";
  const petpoojaRestaurantId =
    process.env.PETPOOJA_RESTAURANT_ID || "PP-CAF-1084";
  const petpoojaApiBaseUrl =
    process.env.PETPOOJA_API_BASE_URL || "https://api.petpooja.com/V1";

  db.prepare(
    `INSERT INTO settings (
      id, cafe_name, tagline, powered_by, gst_rate, service_charge_rate,
      upi_vpa, upi_merchant_name, loyalty_points_per_100,
      petpooja_mode, petpooja_restaurant_id, petpooja_api_base_url,
      petpooja_connected, petpooja_last_sync_at
    ) VALUES (1, ?, ?, ?, 5.0, 5.0, ?, ?, 10, ?, ?, ?, 1, ?)`
  ).run(
    cafeName,
    "Specialty Coffee, All-Day Kitchen & Artisanal Bakes",
    poweredBy,
    upiVpa,
    upiMerchantName,
    petpoojaMode,
    petpoojaRestaurantId,
    petpoojaApiBaseUrl,
    isoNow
  );

  // 14 tables (fits 10-20 table cafe pilot)
  const zones = [
    { zone: "Window", seats: 2 },
    { zone: "Window", seats: 2 },
    { zone: "Main Floor", seats: 4 },
    { zone: "Main Floor", seats: 4 },
    { zone: "Main Floor", seats: 4 },
    { zone: "Main Floor", seats: 2 },
    { zone: "Booth", seats: 6 },
    { zone: "Booth", seats: 6 },
    { zone: "Booth", seats: 4 },
    { zone: "Patio", seats: 4 },
    { zone: "Patio", seats: 4 },
    { zone: "Patio", seats: 2 },
    { zone: "Garden Deck", seats: 4 },
    { zone: "Garden Deck", seats: 6 },
  ];

  const insertTable = db.prepare(
    "INSERT INTO cafe_tables (code, name, zone, seats, status) VALUES (?, ?, ?, ?, ?)"
  );
  zones.forEach((z, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    const code = `T${num}`;
    const status =
      code === "T03" || code === "T07" ? "occupied" : "available";
    insertTable.run(code, `Table ${num}`, z.zone, z.seats, status);
  });

  // Categories
  const categories = [
    { slug: "coffee", name: "Specialty Coffee", sortOrder: 1 },
    { slug: "cold-brews", name: "Cold Brews & Coolers", sortOrder: 2 },
    { slug: "all-day", name: "All-Day Toast & Bowls", sortOrder: 3 },
    { slug: "sandwiches", name: "Artisanal Sandwiches", sortOrder: 4 },
    { slug: "bakery", name: "Bakery & Desserts", sortOrder: 5 },
  ];

  const insertCat = db.prepare(
    "INSERT INTO menu_categories (slug, name, sort_order) VALUES (?, ?, ?)"
  );
  const catIds: Record<string, number> = {};
  for (const c of categories) {
    const res = insertCat.run(c.slug, c.name, c.sortOrder);
    catIds[c.slug] = Number(res.lastInsertRowid);
  }

  const milkGroup: CustomizationGroup = {
    id: "milk",
    name: "Milk Choice",
    required: true,
    multiSelect: false,
    options: [
      { id: "regular", label: "Whole Dairy Milk", priceDelta: 0 },
      { id: "oat", label: "Oat Milk", priceDelta: 50 },
      { id: "almond", label: "Almond Milk", priceDelta: 45 },
      { id: "soy", label: "Soy Milk", priceDelta: 35 },
    ],
  };

  const coffeeAddons: CustomizationGroup = {
    id: "coffee-addons",
    name: "Espresso & Flavor Add-ons",
    required: false,
    multiSelect: true,
    options: [
      { id: "extra-shot", label: "Extra Espresso Shot", priceDelta: 60 },
      { id: "hazelnut", label: "Roasted Hazelnut Syrup", priceDelta: 40 },
      { id: "vanilla", label: "Madagascar Vanilla", priceDelta: 40 },
      { id: "cinnamon", label: "Cinnamon Dusting", priceDelta: 0 },
    ],
  };

  const breadGroup: CustomizationGroup = {
    id: "bread",
    name: "Bread Style",
    required: true,
    multiSelect: false,
    options: [
      { id: "sourdough", label: "House Sourdough", priceDelta: 0 },
      { id: "multigrain", label: "Seeded Multigrain", priceDelta: 20 },
      { id: "glutenfree", label: "Gluten-Free Loaf", priceDelta: 60 },
    ],
  };

  const spiceGroup: CustomizationGroup = {
    id: "spice",
    name: "Spice & Dressing",
    required: false,
    multiSelect: true,
    options: [
      { id: "extra-cheese", label: "Extra Aged Cheddar", priceDelta: 55 },
      { id: "jalapeno", label: "Pickled Jalapenos", priceDelta: 25 },
      { id: "truffle-oil", label: "White Truffle Drizzle", priceDelta: 75 },
    ],
  };

  const menuSeed = [
    {
      cat: "coffee",
      ppId: "PP-101",
      name: "Velvet Flat White",
      description:
        "Double ristretto of Chikmagalur single-estate Arabica with silky micro-foam.",
      price: 210,
      imageUrl:
        "https://images.unsplash.com/photo-1577968897966-3d4325b36b61?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 1,
      prepTimeMins: 5,
      customizations: [milkGroup, coffeeAddons],
    },
    {
      cat: "coffee",
      ppId: "PP-102",
      name: "Cinnamon Cortado",
      description:
        "Equal parts rich espresso and textured milk finished with Ceylon cinnamon.",
      price: 195,
      imageUrl:
        "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 0,
      prepTimeMins: 4,
      customizations: [milkGroup],
    },
    {
      cat: "coffee",
      ppId: "PP-103",
      name: "Salted Jaggery Latte",
      description:
        "Signature house latte sweetened with organic palm jaggery and sea salt caramel.",
      price: 245,
      imageUrl:
        "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 1,
      prepTimeMins: 6,
      customizations: [milkGroup, coffeeAddons],
    },
    {
      cat: "cold-brews",
      ppId: "PP-201",
      name: "18-Hour Valencia Cold Brew",
      description:
        "Slow-steeped Ratnagiri Estate cold brew shaken over crystal ice with orange zest.",
      price: 230,
      imageUrl:
        "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 1,
      prepTimeMins: 4,
      customizations: [coffeeAddons],
    },
    {
      cat: "cold-brews",
      ppId: "PP-202",
      name: "Iced Ceremonial Matcha Latte",
      description:
        "First-harvest Uji matcha whisked cold over milk and lightly kissed with vanilla.",
      price: 275,
      imageUrl:
        "https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 0,
      prepTimeMins: 5,
      customizations: [milkGroup],
    },
    {
      cat: "cold-brews",
      ppId: "PP-203",
      name: "Hibiscus Yuzu Cooler",
      description:
        "Sparkling botanical infusion with tart yuzu citrus, hibiscus petals, and mint.",
      price: 215,
      imageUrl:
        "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 0,
      prepTimeMins: 4,
      customizations: [],
    },
    {
      cat: "all-day",
      ppId: "PP-301",
      name: "Smashed Avocado & Dukkah Toast",
      description:
        "Creamy Hass avocado, charred cherry tomatoes, toasted hazelnut dukkah, and microgreens.",
      price: 340,
      imageUrl:
        "https://images.unsplash.com/photo-1541519227354-08fa5d50c44d?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 1,
      prepTimeMins: 12,
      customizations: [breadGroup, spiceGroup],
    },
    {
      cat: "all-day",
      ppId: "PP-302",
      name: "Truffle Scrambled Eggs on Brioche",
      description:
        "Soft-folded free-range eggs with chives, aged parmesan, and roasted garlic butter.",
      price: 360,
      imageUrl:
        "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=600&q=80",
      isVeg: 0,
      isAvailable: 1,
      isBestseller: 0,
      prepTimeMins: 12,
      customizations: [spiceGroup],
    },
    {
      cat: "all-day",
      ppId: "PP-303",
      name: "Mediterranean Quinoa Harvest Bowl",
      description:
        "Warm herbed quinoa, spiced chickpeas, charred zucchini, hummus, and tahini lemon dressing.",
      price: 385,
      imageUrl:
        "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 0,
      prepTimeMins: 14,
      customizations: [spiceGroup],
    },
    {
      cat: "sandwiches",
      ppId: "PP-401",
      name: "Pesto Burrata Sourdough Melt",
      description:
        "Fresh basil pesto, creamy burrata, sun-dried tomatoes, and wild rocket pressed golden.",
      price: 395,
      imageUrl:
        "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 1,
      prepTimeMins: 12,
      customizations: [breadGroup, spiceGroup],
    },
    {
      cat: "sandwiches",
      ppId: "PP-402",
      name: "Smoked Chicken & Chipotle Panini",
      description:
        "Pulled smoked chicken, smoky chipotle aioli, caramelized onions, and sharp cheddar.",
      price: 420,
      imageUrl:
        "https://images.unsplash.com/photo-1550507992-eb63ffee0847?auto=format&fit=crop&w=600&q=80",
      isVeg: 0,
      isAvailable: 1,
      isBestseller: 1,
      prepTimeMins: 14,
      customizations: [breadGroup, spiceGroup],
    },
    {
      cat: "bakery",
      ppId: "PP-501",
      name: "French Butter Croissant",
      description:
        "27-layer laminated flaky pastry baked every morning with cultured Normandy butter.",
      price: 175,
      imageUrl:
        "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 1,
      prepTimeMins: 3,
      customizations: [],
    },
    {
      cat: "bakery",
      ppId: "PP-502",
      name: "Burnt Basque Cheesecake",
      description:
        "Caramelized crust with a molten cream-cheese center, served with warm berry compote.",
      price: 295,
      imageUrl:
        "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 1,
      isBestseller: 1,
      prepTimeMins: 4,
      customizations: [],
    },
    {
      cat: "bakery",
      ppId: "PP-503",
      name: "Dark Chocolate Sea Salt Cookie",
      description:
        "Warm 70% Belgian dark chocolate chunk cookie finished with Maldon flaky salt.",
      price: 155,
      imageUrl:
        "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=600&q=80",
      isVeg: 1,
      isAvailable: 0,
      isBestseller: 0,
      prepTimeMins: 3,
      customizations: [],
    },
  ];

  const insertItem = db.prepare(
    `INSERT INTO menu_items (
      category_id, petpooja_item_id, name, description, price, image_url,
      is_veg, is_available, is_bestseller, prep_time_mins, customizations_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertedItems: { id: number; name: string; price: number; ppId: string }[] = [];
  for (const m of menuSeed) {
    const res = insertItem.run(
      catIds[m.cat],
      m.ppId,
      m.name,
      m.description,
      m.price,
      m.imageUrl,
      m.isVeg,
      m.isAvailable,
      m.isBestseller,
      m.prepTimeMins,
      JSON.stringify(m.customizations)
    );
    insertedItems.push({
      id: Number(res.lastInsertRowid),
      name: m.name,
      price: m.price,
      ppId: m.ppId,
    });
  }

  // Loyalty customer seed
  db.prepare(
    `INSERT INTO customers (phone, name, loyalty_points, total_visits, total_spent, last_visit_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run("9876543210", "Aarav Sharma", 145, 4, 2480, hoursAgo(2));

  db.prepare(
    `INSERT INTO customers (phone, name, loyalty_points, total_visits, total_spent, last_visit_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run("9811122334", "Meera Nair", 80, 2, 1120, hoursAgo(4));

  // Historical + live orders for realistic dashboard & analytics
  const insertOrder = db.prepare(
    `INSERT INTO orders (
      order_number, table_code, table_name, customer_name, customer_phone,
      status, payment_status, payment_method, subtotal, cgst_amount, sgst_amount,
      service_charge_amount, discount_amount, total_amount,
      loyalty_points_earned, loyalty_points_redeemed,
      petpooja_sync_status, petpooja_order_id, petpooja_kot_number, petpooja_sync_error,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertOrderItem = db.prepare(
    `INSERT INTO order_items (
      order_id, menu_item_id, item_name, unit_price, quantity,
      selected_customizations_json, special_instructions, line_total
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertSyncLog = db.prepare(
    `INSERT INTO petpooja_sync_logs (
      direction, action, order_number, status, payload_json, response_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  const seedOrders = [
    {
      orderNumber: "BP-1001",
      tableCode: "T01",
      tableName: "Table 01",
      customerName: "Aarav Sharma",
      customerPhone: "9876543210",
      status: "served",
      paymentStatus: "paid",
      paymentMethod: "upi",
      createdAt: hoursAgo(4),
      items: [
        { item: insertedItems[0], qty: 2, note: "Extra hot" },
        { item: insertedItems[6], qty: 1, note: "" },
      ],
    },
    {
      orderNumber: "BP-1002",
      tableCode: "T04",
      tableName: "Table 04",
      customerName: "Meera Nair",
      customerPhone: "9811122334",
      status: "served",
      paymentStatus: "paid",
      paymentMethod: "cash",
      createdAt: hoursAgo(3),
      items: [
        { item: insertedItems[3], qty: 2, note: "Less ice" },
        { item: insertedItems[9], qty: 1, note: "" },
        { item: insertedItems[11], qty: 2, note: "Warm please" },
      ],
    },
    {
      orderNumber: "BP-1003",
      tableCode: "T08",
      tableName: "Table 08",
      customerName: "Rohan Verma",
      customerPhone: "",
      status: "served",
      paymentStatus: "paid",
      paymentMethod: "upi",
      createdAt: hoursAgo(1),
      items: [
        { item: insertedItems[2], qty: 1, note: "" },
        { item: insertedItems[10], qty: 1, note: "Cut into halves" },
        { item: insertedItems[12], qty: 1, note: "" },
      ],
    },
    {
      orderNumber: "BP-1004",
      tableCode: "T03",
      tableName: "Table 03",
      customerName: "Priya Kapoor",
      customerPhone: "9900112233",
      status: "preparing",
      paymentStatus: "unpaid",
      paymentMethod: null,
      createdAt: minsAgo(11),
      items: [
        { item: insertedItems[0], qty: 1, note: "Oat milk" },
        { item: insertedItems[6], qty: 1, note: "No chili flakes" },
      ],
    },
    {
      orderNumber: "BP-1005",
      tableCode: "T07",
      tableName: "Table 07",
      customerName: "Kabir Malhotra",
      customerPhone: "",
      status: "new",
      paymentStatus: "unpaid",
      paymentMethod: null,
      createdAt: minsAgo(3),
      items: [
        { item: insertedItems[3], qty: 2, note: "" },
        { item: insertedItems[10], qty: 2, note: "Extra crispy" },
        { item: insertedItems[12], qty: 1, note: "" },
      ],
    },
  ];

  seedOrders.forEach((o, index) => {
    const subtotal = o.items.reduce((sum, l) => sum + l.item.price * l.qty, 0);
    const cgst = Math.round(subtotal * 0.025 * 100) / 100;
    const sgst = Math.round(subtotal * 0.025 * 100) / 100;
    const svc = Math.round(subtotal * 0.05 * 100) / 100;
    const total = Math.round(subtotal + cgst + sgst + svc);
    const earned = Math.floor(total / 100) * 10;
    const ppOrderId = `PP-ORD-${4901 + index}`;
    const ppKot = `KOT-${201 + index}`;

    const res = insertOrder.run(
      o.orderNumber,
      o.tableCode,
      o.tableName,
      o.customerName,
      o.customerPhone,
      o.status,
      o.paymentStatus,
      o.paymentMethod,
      subtotal,
      cgst,
      sgst,
      svc,
      0,
      total,
      earned,
      0,
      "synced",
      ppOrderId,
      ppKot,
      null,
      o.createdAt,
      o.createdAt
    );

    const orderId = Number(res.lastInsertRowid);
    for (const l of o.items) {
      insertOrderItem.run(
        orderId,
        l.item.id,
        l.item.name,
        l.item.price,
        l.qty,
        "[]",
        l.note,
        l.item.price * l.qty
      );
    }

    insertSyncLog.run(
      "outbound",
      "save_order",
      o.orderNumber,
      "success",
      JSON.stringify({
        orderNumber: o.orderNumber,
        tableNo: o.tableCode,
        restaurantId: petpoojaRestaurantId,
        total,
      }),
      JSON.stringify({
        success: "1",
        petpoojaOrderId: ppOrderId,
        kotNumber: ppKot,
        message: "Order synced to Petpooja Desktop POS",
      }),
      o.createdAt
    );
  });

  // Seed one open waiter call on T03
  db.prepare(
    `INSERT INTO waiter_calls (table_code, table_name, request_type, note, status, created_at, resolved_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL)`
  ).run("T03", "Table 03", "water", "2 glasses of cold water please", "open", minsAgo(2));

  // Seed feedback
  db.prepare(
    `INSERT INTO feedback (order_id, table_code, customer_name, customer_phone, rating, comment, created_at)
     VALUES (1, 'T01', 'Aarav Sharma', '9876543210', 5, 'Super smooth QR menu and the Flat White was spot on!', ?)`
  ).run(hoursAgo(3));
  db.prepare(
    `INSERT INTO feedback (order_id, table_code, customer_name, customer_phone, rating, comment, created_at)
     VALUES (2, 'T04', 'Meera Nair', '9811122334', 5, 'Loved splitting the bill with friends right at the table.', ?)`
  ).run(hoursAgo(2));
}

export function getSettings(): CafeSettings {
  const db = getDb();
  const row = db.prepare("SELECT * FROM settings WHERE id = 1").get() as Record<
    string,
    unknown
  >;
  return {
    cafeName: String(row.cafe_name),
    tagline: String(row.tagline),
    poweredBy: String(row.powered_by),
    gstRate: Number(row.gst_rate),
    serviceChargeRate: Number(row.service_charge_rate),
    upiVpa: String(row.upi_vpa),
    upiMerchantName: String(row.upi_merchant_name),
    loyaltyPointsPer100: Number(row.loyalty_points_per_100),
    petpoojaMode:
      row.petpooja_mode === "official_api" ? "official_api" : "sandbox",
    petpoojaRestaurantId: String(row.petpooja_restaurant_id),
    petpoojaApiBaseUrl: String(row.petpooja_api_base_url),
    petpoojaConnected: Boolean(row.petpooja_connected),
    petpoojaLastSyncAt: row.petpooja_last_sync_at
      ? String(row.petpooja_last_sync_at)
      : null,
  };
}

export function updateSettings(partial: Partial<CafeSettings>): CafeSettings {
  const db = getDb();
  const current = getSettings();
  const next = { ...current, ...partial };
  db.prepare(
    `UPDATE settings SET
      cafe_name = ?, tagline = ?, gst_rate = ?, service_charge_rate = ?,
      upi_vpa = ?, upi_merchant_name = ?, loyalty_points_per_100 = ?,
      petpooja_mode = ?, petpooja_restaurant_id = ?, petpooja_api_base_url = ?,
      petpooja_connected = ?, petpooja_last_sync_at = ?
    WHERE id = 1`
  ).run(
    next.cafeName,
    next.tagline,
    next.gstRate,
    next.serviceChargeRate,
    next.upiVpa,
    next.upiMerchantName,
    next.loyaltyPointsPer100,
    next.petpoojaMode,
    next.petpoojaRestaurantId,
    next.petpoojaApiBaseUrl,
    next.petpoojaConnected ? 1 : 0,
    next.petpoojaLastSyncAt
  );
  return getSettings();
}

export function getTables(): TableInfo[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM cafe_tables ORDER BY code ASC")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    code: String(r.code),
    name: String(r.name),
    zone: String(r.zone),
    seats: Number(r.seats),
    status: String(r.status) as TableInfo["status"],
  }));
}

export function getTableByCode(code: string): TableInfo | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM cafe_tables WHERE UPPER(code) = UPPER(?)")
    .get(code) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    code: String(row.code),
    name: String(row.name),
    zone: String(row.zone),
    seats: Number(row.seats),
    status: String(row.status) as TableInfo["status"],
  };
}

export function createTable(input: {
  code: string;
  name: string;
  zone: string;
  seats: number;
}): TableInfo {
  const db = getDb();
  db.prepare(
    "INSERT INTO cafe_tables (code, name, zone, seats, status) VALUES (?, ?, ?, ?, 'available')"
  ).run(input.code.toUpperCase(), input.name, input.zone, input.seats);
  const created = getTableByCode(input.code);
  if (!created) throw new Error("Failed to create table");
  return created;
}

export function updateTableStatus(
  code: string,
  status: TableInfo["status"]
): TableInfo | null {
  const db = getDb();
  db.prepare(
    "UPDATE cafe_tables SET status = ? WHERE UPPER(code) = UPPER(?)"
  ).run(status, code);
  return getTableByCode(code);
}

export function getCategories(): MenuCategory[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM menu_categories ORDER BY sort_order ASC")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    slug: String(r.slug),
    name: String(r.name),
    sortOrder: Number(r.sort_order),
  }));
}

export function getMenuItems(): MenuItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT m.*, c.name AS category_name
       FROM menu_items m
       JOIN menu_categories c ON c.id = m.category_id
       ORDER BY c.sort_order ASC, m.is_bestseller DESC, m.id ASC`
    )
    .all() as Record<string, unknown>[];

  return rows.map((r) => ({
    id: Number(r.id),
    categoryId: Number(r.category_id),
    categoryName: String(r.category_name),
    petpoojaItemId: String(r.petpooja_item_id),
    name: String(r.name),
    description: String(r.description),
    price: Number(r.price),
    imageUrl: String(r.image_url),
    isVeg: Boolean(r.is_veg),
    isAvailable: Boolean(r.is_available),
    isBestseller: Boolean(r.is_bestseller),
    prepTimeMins: Number(r.prep_time_mins),
    customizations: JSON.parse(
      String(r.customizations_json || "[]")
    ) as CustomizationGroup[],
  }));
}

export function getMenuItemById(id: number): MenuItem | null {
  const db = getDb();
  const r = db
    .prepare(
      `SELECT m.*, c.name AS category_name
       FROM menu_items m
       JOIN menu_categories c ON c.id = m.category_id
       WHERE m.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    id: Number(r.id),
    categoryId: Number(r.category_id),
    categoryName: String(r.category_name),
    petpoojaItemId: String(r.petpooja_item_id),
    name: String(r.name),
    description: String(r.description),
    price: Number(r.price),
    imageUrl: String(r.image_url),
    isVeg: Boolean(r.is_veg),
    isAvailable: Boolean(r.is_available),
    isBestseller: Boolean(r.is_bestseller),
    prepTimeMins: Number(r.prep_time_mins),
    customizations: JSON.parse(
      String(r.customizations_json || "[]")
    ) as CustomizationGroup[],
  };
}

export function toggleMenuItemAvailability(
  id: number,
  isAvailable: boolean
): MenuItem | null {
  const db = getDb();
  db.prepare("UPDATE menu_items SET is_available = ? WHERE id = ?").run(
    isAvailable ? 1 : 0,
    id
  );
  return getMenuItemById(id);
}

export function createMenuItem(input: {
  categoryId: number;
  petpoojaItemId: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  isVeg: boolean;
  prepTimeMins?: number;
}): MenuItem {
  const db = getDb();
  const res = db
    .prepare(
      `INSERT INTO menu_items (
        category_id, petpooja_item_id, name, description, price, image_url,
        is_veg, is_available, is_bestseller, prep_time_mins, customizations_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, ?, '[]')`
    )
    .run(
      input.categoryId,
      input.petpoojaItemId || `PP-${Math.floor(600 + Math.random() * 399)}`,
      input.name,
      input.description,
      input.price,
      input.imageUrl ||
        "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
      input.isVeg ? 1 : 0,
      input.prepTimeMins || 8
    );
  const created = getMenuItemById(Number(res.lastInsertRowid));
  if (!created) throw new Error("Failed to create menu item");
  return created;
}

function hydrateOrders(orderRows: Record<string, unknown>[]): OrderRecord[] {
  if (orderRows.length === 0) return [];
  const db = getDb();
  const orderIds = orderRows.map((o) => Number(o.id));
  const placeholders = orderIds.map(() => "?").join(",");
  const itemRows = db
    .prepare(
      `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`
    )
    .all(...orderIds) as Record<string, unknown>[];

  const itemsByOrder = new Map<number, OrderItemRecord[]>();
  for (const r of itemRows) {
    const orderId = Number(r.order_id);
    const list = itemsByOrder.get(orderId) || [];
    list.push({
      id: Number(r.id),
      orderId,
      menuItemId: Number(r.menu_item_id),
      itemName: String(r.item_name),
      unitPrice: Number(r.unit_price),
      quantity: Number(r.quantity),
      selectedCustomizations: JSON.parse(
        String(r.selected_customizations_json || "[]")
      ) as SelectedCustomization[],
      specialInstructions: String(r.special_instructions || ""),
      lineTotal: Number(r.line_total),
    });
    itemsByOrder.set(orderId, list);
  }

  return orderRows.map((o) => ({
    id: Number(o.id),
    orderNumber: String(o.order_number),
    tableCode: String(o.table_code),
    tableName: String(o.table_name),
    customerName: String(o.customer_name),
    customerPhone: String(o.customer_phone || ""),
    status: String(o.status) as OrderStatus,
    paymentStatus: String(o.payment_status) as PaymentStatus,
    paymentMethod: (o.payment_method ? String(o.payment_method) : null) as PaymentMethod,
    subtotal: Number(o.subtotal),
    cgstAmount: Number(o.cgst_amount),
    sgstAmount: Number(o.sgst_amount),
    serviceChargeAmount: Number(o.service_charge_amount),
    discountAmount: Number(o.discount_amount),
    totalAmount: Number(o.total_amount),
    loyaltyPointsEarned: Number(o.loyalty_points_earned),
    loyaltyPointsRedeemed: Number(o.loyalty_points_redeemed),
    petpoojaSyncStatus: String(o.petpooja_sync_status) as PetpoojaSyncStatus,
    petpoojaOrderId: o.petpooja_order_id ? String(o.petpooja_order_id) : null,
    petpoojaKotNumber: o.petpooja_kot_number
      ? String(o.petpooja_kot_number)
      : null,
    petpoojaSyncError: o.petpooja_sync_error
      ? String(o.petpooja_sync_error)
      : null,
    createdAt: String(o.created_at),
    updatedAt: String(o.updated_at),
    items: itemsByOrder.get(Number(o.id)) || [],
  }));
}

export function getOrders(filters?: {
  tableCode?: string;
  activeOnly?: boolean;
}): OrderRecord[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.tableCode) {
    clauses.push("UPPER(table_code) = UPPER(?)");
    params.push(filters.tableCode);
  }
  if (filters?.activeOnly) {
    clauses.push("(status != 'cancelled' AND (status != 'served' OR payment_status != 'paid'))");
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(`SELECT * FROM orders ${where} ORDER BY id DESC LIMIT 100`)
    .all(...params) as Record<string, unknown>[];

  return hydrateOrders(rows);
}

export function getOrderById(id: number): OrderRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return hydrateOrders([row])[0] || null;
}

export function getOrderByNumber(orderNumber: string): OrderRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM orders WHERE order_number = ?")
    .get(orderNumber) as Record<string, unknown> | undefined;
  if (!row) return null;
  return hydrateOrders([row])[0] || null;
}

export function createOrder(input: {
  tableCode: string;
  customerName?: string;
  customerPhone?: string;
  redeemPoints?: number;
  paymentMethod?: "upi" | "cash";
  items: {
    menuItemId: number;
    quantity: number;
    selectedCustomizations: SelectedCustomization[];
    specialInstructions?: string;
  }[];
}): OrderRecord {
  const db = getDb();
  const table = getTableByCode(input.tableCode);
  if (!table) {
    throw new Error(`Unknown table: ${input.tableCode}`);
  }
  if (!input.items || input.items.length === 0) {
    throw new Error("Order must include at least one item");
  }

  const settings = getSettings();
  const cleanPhone = (input.customerPhone || "").replace(/\D/g, "").slice(-10);
  const customerName = (input.customerName || "Guest").trim() || "Guest";

  const resolvedLines: {
    menuItemId: number;
    itemName: string;
    unitPrice: number;
    quantity: number;
    selectedCustomizations: SelectedCustomization[];
    specialInstructions: string;
    lineTotal: number;
  }[] = [];

  let subtotal = 0;

  for (const line of input.items) {
    const menuItem = getMenuItemById(line.menuItemId);
    if (!menuItem) {
      throw new Error(`Menu item #${line.menuItemId} not found`);
    }
    if (!menuItem.isAvailable) {
      throw new Error(`${menuItem.name} is currently unavailable`);
    }
    const qty = Math.max(1, Math.min(50, Math.floor(line.quantity)));
    const addonTotal = (line.selectedCustomizations || []).reduce(
      (s, c) => s + Number(c.priceDelta || 0),
      0
    );
    const unitPrice = menuItem.price + addonTotal;
    const lineTotal = Math.round(unitPrice * qty * 100) / 100;
    subtotal += lineTotal;
    resolvedLines.push({
      menuItemId: menuItem.id,
      itemName: menuItem.name,
      unitPrice,
      quantity: qty,
      selectedCustomizations: line.selectedCustomizations || [],
      specialInstructions: (line.specialInstructions || "").trim(),
      lineTotal,
    });
  }

  // Loyalty redemption (1 point = Rs 1 discount, max 25% of subtotal)
  let pointsRedeemed = 0;
  let discountAmount = 0;
  if (cleanPhone.length === 10 && input.redeemPoints && input.redeemPoints > 0) {
    const profile = getCustomerByPhone(cleanPhone);
    if (profile && profile.loyaltyPoints > 0) {
      const maxRedeemable = Math.floor(subtotal * 0.25);
      pointsRedeemed = Math.min(
        profile.loyaltyPoints,
        Math.floor(input.redeemPoints),
        maxRedeemable
      );
      discountAmount = pointsRedeemed;
    }
  }

  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const halfGstRate = settings.gstRate / 2 / 100;
  const cgstAmount = Math.round(taxableSubtotal * halfGstRate * 100) / 100;
  const sgstAmount = Math.round(taxableSubtotal * halfGstRate * 100) / 100;
  const serviceChargeAmount =
    Math.round(taxableSubtotal * (settings.serviceChargeRate / 100) * 100) /
    100;
  const totalAmount = Math.round(
    taxableSubtotal + cgstAmount + sgstAmount + serviceChargeAmount
  );
  const pointsEarned =
    cleanPhone.length === 10
      ? Math.floor(totalAmount / 100) * settings.loyaltyPointsPer100
      : 0;

  const now = new Date().toISOString();
  const maxRow = db
    .prepare("SELECT COALESCE(MAX(id), 0) AS max_id FROM orders")
    .get() as { max_id: number };
  const orderNumber = `BP-${1001 + Number(maxRow.max_id)}`;

  const initialPaymentMethod =
    input.paymentMethod === "upi"
      ? "upi"
      : input.paymentMethod === "cash"
        ? "cash"
        : null;
  const initialPaymentStatus =
    input.paymentMethod === "upi"
      ? "upi_pending"
      : input.paymentMethod === "cash"
        ? "pending_cash"
        : "unpaid";

  const res = db
    .prepare(
      `INSERT INTO orders (
        order_number, table_code, table_name, customer_name, customer_phone,
        status, payment_status, payment_method, subtotal, cgst_amount, sgst_amount,
        service_charge_amount, discount_amount, total_amount,
        loyalty_points_earned, loyalty_points_redeemed,
        petpooja_sync_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    )
    .run(
      orderNumber,
      table.code,
      table.name,
      customerName,
      cleanPhone,
      initialPaymentStatus,
      initialPaymentMethod,
      subtotal,
      cgstAmount,
      sgstAmount,
      serviceChargeAmount,
      discountAmount,
      totalAmount,
      pointsEarned,
      pointsRedeemed,
      now,
      now
    );

  const orderId = Number(res.lastInsertRowid);
  const insertLine = db.prepare(
    `INSERT INTO order_items (
      order_id, menu_item_id, item_name, unit_price, quantity,
      selected_customizations_json, special_instructions, line_total
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const line of resolvedLines) {
    insertLine.run(
      orderId,
      line.menuItemId,
      line.itemName,
      line.unitPrice,
      line.quantity,
      JSON.stringify(line.selectedCustomizations),
      line.specialInstructions,
      line.lineTotal
    );
  }

  // Mark table occupied
  updateTableStatus(table.code, "occupied");

  // Update customer loyalty profile if phone provided
  if (cleanPhone.length === 10) {
    const existing = getCustomerByPhone(cleanPhone);
    if (existing) {
      const updatedPts = Math.max(
        0,
        existing.loyaltyPoints - pointsRedeemed + pointsEarned
      );
      db.prepare(
        `UPDATE customers
         SET name = ?, loyalty_points = ?, total_visits = total_visits + 1,
             total_spent = total_spent + ?, last_visit_at = ?
         WHERE phone = ?`
      ).run(customerName, updatedPts, totalAmount, now, cleanPhone);
    } else {
      db.prepare(
        `INSERT INTO customers (phone, name, loyalty_points, total_visits, total_spent, last_visit_at)
         VALUES (?, ?, ?, 1, ?, ?)`
      ).run(cleanPhone, customerName, pointsEarned, totalAmount, now);
    }
  }

  const created = getOrderById(orderId);
  if (!created) throw new Error("Failed to load newly created order");
  return created;
}

export function updateOrderStatus(
  id: number,
  status: OrderStatus
): OrderRecord | null {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(
    status,
    now,
    id
  );
  const updated = getOrderById(id);
  if (updated && status === "served" && updated.paymentStatus === "paid") {
    maybeReleaseTable(updated.tableCode);
  }
  return updated;
}

export function updateOrderPayment(
  id: number,
  input: {
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
  }
): OrderRecord | null {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    "UPDATE orders SET payment_method = ?, payment_status = ?, updated_at = ? WHERE id = ?"
  ).run(input.paymentMethod, input.paymentStatus, now, id);

  const updated = getOrderById(id);
  if (updated) {
    if (input.paymentStatus === "pending_cash" || input.paymentStatus === "upi_pending") {
      updateTableStatus(updated.tableCode, "bill_requested");
    } else if (input.paymentStatus === "paid") {
      maybeReleaseTable(updated.tableCode);
    }
  }
  return updated;
}

export function updateOrderPetpoojaSync(
  id: number,
  input: {
    petpoojaSyncStatus: PetpoojaSyncStatus;
    petpoojaOrderId?: string | null;
    petpoojaKotNumber?: string | null;
    petpoojaSyncError?: string | null;
  }
): OrderRecord | null {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE orders SET
      petpooja_sync_status = ?,
      petpooja_order_id = COALESCE(?, petpooja_order_id),
      petpooja_kot_number = COALESCE(?, petpooja_kot_number),
      petpooja_sync_error = ?,
      updated_at = ?
    WHERE id = ?`
  ).run(
    input.petpoojaSyncStatus,
    input.petpoojaOrderId ?? null,
    input.petpoojaKotNumber ?? null,
    input.petpoojaSyncError ?? null,
    now,
    id
  );
  return getOrderById(id);
}

function maybeReleaseTable(tableCode: string): void {
  const db = getDb();
  const openOrders = db
    .prepare(
      `SELECT COUNT(*) AS count FROM orders
       WHERE UPPER(table_code) = UPPER(?)
         AND status != 'cancelled'
         AND (payment_status != 'paid' OR status IN ('new', 'preparing', 'ready'))`
    )
    .get(tableCode) as { count: number };

  if (openOrders.count === 0) {
    updateTableStatus(tableCode, "available");
  }
}

export function getWaiterCalls(activeOnly = false): WaiterCallRecord[] {
  const db = getDb();
  const where = activeOnly ? "WHERE status != 'resolved'" : "";
  const rows = db
    .prepare(`SELECT * FROM waiter_calls ${where} ORDER BY id DESC LIMIT 50`)
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    tableCode: String(r.table_code),
    tableName: String(r.table_name),
    requestType: String(r.request_type) as WaiterRequestType,
    note: String(r.note || ""),
    status: String(r.status) as WaiterCallStatus,
    createdAt: String(r.created_at),
    resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
  }));
}

export function createWaiterCall(input: {
  tableCode: string;
  requestType: WaiterRequestType;
  note?: string;
}): WaiterCallRecord {
  const db = getDb();
  const table = getTableByCode(input.tableCode);
  if (!table) throw new Error(`Unknown table: ${input.tableCode}`);
  const now = new Date().toISOString();
  const res = db
    .prepare(
      `INSERT INTO waiter_calls (table_code, table_name, request_type, note, status, created_at)
       VALUES (?, ?, ?, ?, 'open', ?)`
    )
    .run(table.code, table.name, input.requestType, (input.note || "").trim(), now);
  const row = db
    .prepare("SELECT * FROM waiter_calls WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as Record<string, unknown>;
  return {
    id: Number(row.id),
    tableCode: String(row.table_code),
    tableName: String(row.table_name),
    requestType: String(row.request_type) as WaiterRequestType,
    note: String(row.note || ""),
    status: String(row.status) as WaiterCallStatus,
    createdAt: String(row.created_at),
    resolvedAt: null,
  };
}

export function updateWaiterCallStatus(
  id: number,
  status: WaiterCallStatus
): WaiterCallRecord | null {
  const db = getDb();
  const resolvedAt = status === "resolved" ? new Date().toISOString() : null;
  db.prepare(
    "UPDATE waiter_calls SET status = ?, resolved_at = COALESCE(?, resolved_at) WHERE id = ?"
  ).run(status, resolvedAt, id);
  const row = db
    .prepare("SELECT * FROM waiter_calls WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    tableCode: String(row.table_code),
    tableName: String(row.table_name),
    requestType: String(row.request_type) as WaiterRequestType,
    note: String(row.note || ""),
    status: String(row.status) as WaiterCallStatus,
    createdAt: String(row.created_at),
    resolvedAt: row.resolved_at ? String(row.resolved_at) : null,
  };
}

export function getCustomerByPhone(phone: string): CustomerProfile | null {
  const db = getDb();
  const clean = phone.replace(/\D/g, "").slice(-10);
  if (!clean) return null;
  const row = db
    .prepare("SELECT * FROM customers WHERE phone = ?")
    .get(clean) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    phone: String(row.phone),
    name: String(row.name),
    loyaltyPoints: Number(row.loyalty_points),
    totalVisits: Number(row.total_visits),
    totalSpent: Number(row.total_spent),
    lastVisitAt: String(row.last_visit_at),
  };
}

export function getCustomers(): CustomerProfile[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM customers ORDER BY total_spent DESC LIMIT 50")
    .all() as Record<string, unknown>[];
  return rows.map((row) => ({
    phone: String(row.phone),
    name: String(row.name),
    loyaltyPoints: Number(row.loyalty_points),
    totalVisits: Number(row.total_visits),
    totalSpent: Number(row.total_spent),
    lastVisitAt: String(row.last_visit_at),
  }));
}

export function getFeedback(): FeedbackRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM feedback ORDER BY id DESC LIMIT 30")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    orderId: r.order_id ? Number(r.order_id) : null,
    tableCode: String(r.table_code),
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone || ""),
    rating: Number(r.rating),
    comment: String(r.comment || ""),
    createdAt: String(r.created_at),
  }));
}

export function createFeedback(input: {
  orderId?: number | null;
  tableCode: string;
  customerName?: string;
  customerPhone?: string;
  rating: number;
  comment?: string;
}): FeedbackRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const rating = Math.max(1, Math.min(5, Math.round(input.rating)));
  const res = db
    .prepare(
      `INSERT INTO feedback (order_id, table_code, customer_name, customer_phone, rating, comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.orderId ?? null,
      input.tableCode.toUpperCase(),
      (input.customerName || "Guest").trim(),
      (input.customerPhone || "").replace(/\D/g, "").slice(-10),
      rating,
      (input.comment || "").trim(),
      now
    );
  const row = db
    .prepare("SELECT * FROM feedback WHERE id = ?")
    .get(Number(res.lastInsertRowid)) as Record<string, unknown>;
  return {
    id: Number(row.id),
    orderId: row.order_id ? Number(row.order_id) : null,
    tableCode: String(row.table_code),
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone || ""),
    rating: Number(row.rating),
    comment: String(row.comment || ""),
    createdAt: String(row.created_at),
  };
}

export function addPetpoojaLog(input: {
  direction: "outbound" | "inbound_webhook";
  action: string;
  orderNumber: string | null;
  status: "success" | "failed";
  payloadJson: string;
  responseJson: string;
}): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO petpooja_sync_logs (
      direction, action, order_number, status, payload_json, response_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    input.direction,
    input.action,
    input.orderNumber,
    input.status,
    input.payloadJson,
    input.responseJson,
    new Date().toISOString()
  );
}

export function getPetpoojaLogs(): PetpoojaSyncLog[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM petpooja_sync_logs ORDER BY id DESC LIMIT 40")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    direction: String(r.direction) as PetpoojaSyncLog["direction"],
    action: String(r.action),
    orderNumber: r.order_number ? String(r.order_number) : null,
    status: String(r.status) as PetpoojaSyncLog["status"],
    payloadJson: String(r.payload_json),
    responseJson: String(r.response_json),
    createdAt: String(r.created_at),
  }));
}

export function getAnalyticsSummary(): AnalyticsSummary {
  const db = getDb();
  const orders = getOrders();
  const nonCancelled = orders.filter((o) => o.status !== "cancelled");
  const todayRevenue = nonCancelled.reduce((s, o) => s + o.totalAmount, 0);
  const todayOrders = nonCancelled.length;
  const avgOrderValue =
    todayOrders > 0 ? Math.round(todayRevenue / todayOrders) : 0;

  const activeTablesCount = (
    db
      .prepare(
        "SELECT COUNT(*) AS count FROM cafe_tables WHERE status != 'available'"
      )
      .get() as { count: number }
  ).count;

  const openWaiterCallsCount = (
    db
      .prepare(
        "SELECT COUNT(*) AS count FROM waiter_calls WHERE status != 'resolved'"
      )
      .get() as { count: number }
  ).count;

  const petpoojaSyncedOrders = nonCancelled.filter(
    (o) => o.petpoojaSyncStatus === "synced"
  ).length;
  const petpoojaPendingOrFailed = nonCancelled.filter(
    (o) => o.petpoojaSyncStatus === "pending" || o.petpoojaSyncStatus === "failed"
  ).length;

  const avgRatingRow = db
    .prepare("SELECT COALESCE(AVG(rating), 5.0) AS avg_rating FROM feedback")
    .get() as { avg_rating: number };

  // Peak hour buckets
  const hourMap = new Map<number, { orders: number; revenue: number }>();
  for (const o of nonCancelled) {
    const h = new Date(o.createdAt).getHours();
    const cur = hourMap.get(h) || { orders: 0, revenue: 0 };
    cur.orders += 1;
    cur.revenue += o.totalAmount;
    hourMap.set(h, cur);
  }
  const peakHours = Array.from(hourMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([hour, stats]) => {
      const suffix = hour >= 12 ? "PM" : "AM";
      const h12 = hour % 12 === 0 ? 12 : hour % 12;
      return {
        hourLabel: `${h12} ${suffix}`,
        orders: stats.orders,
        revenue: Math.round(stats.revenue),
      };
    });

  // Top selling items
  const topRows = db
    .prepare(
      `SELECT item_name, SUM(quantity) AS qty, SUM(line_total) AS rev
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelled'
       GROUP BY item_name
       ORDER BY qty DESC, rev DESC
       LIMIT 5`
    )
    .all() as { item_name: string; qty: number; rev: number }[];

  const paymentRows = db
    .prepare(
      `SELECT COALESCE(payment_method, 'unpaid') AS method, COUNT(*) AS cnt, COALESCE(SUM(total_amount), 0) AS amt
       FROM orders
       WHERE status != 'cancelled'
       GROUP BY COALESCE(payment_method, 'unpaid')`
    )
    .all() as { method: string; cnt: number; amt: number }[];

  return {
    todayRevenue: Math.round(todayRevenue),
    todayOrders,
    avgOrderValue,
    activeTablesCount,
    openWaiterCallsCount,
    petpoojaSyncedOrders,
    petpoojaPendingOrFailed,
    avgRating: Math.round(Number(avgRatingRow.avg_rating) * 10) / 10,
    peakHours,
    topItems: topRows.map((r) => ({
      name: r.item_name,
      quantity: Number(r.qty),
      revenue: Math.round(Number(r.rev)),
    })),
    paymentBreakdown: paymentRows.map((r) => ({
      method: r.method,
      count: Number(r.cnt),
      amount: Math.round(Number(r.amt)),
    })),
  };
}
