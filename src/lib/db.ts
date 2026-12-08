import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  AnalyticsSummary,
  CafeSettings,
  CustomerProfile,
  CustomizationGroup,
  FeedbackRecord,
  MenuCategory,
  MenuItem,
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

interface StoreState {
  settings: CafeSettings;
  tables: TableInfo[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  customers: CustomerProfile[];
  orders: OrderRecord[];
  waiterCalls: WaiterCallRecord[];
  feedback: FeedbackRecord[];
  petpoojaLogs: PetpoojaSyncLog[];
  nextIds: {
    table: number;
    category: number;
    menuItem: number;
    order: number;
    orderItem: number;
    waiterCall: number;
    feedback: number;
    log: number;
  };
}

const globalForStore = globalThis as unknown as {
  __beprompterStore?: StoreState;
  __beprompterPersistPath?: string;
};

function resolvePersistPath(): string {
  if (globalForStore.__beprompterPersistPath) {
    return globalForStore.__beprompterPersistPath;
  }

  // On Vercel or read-only serverless file systems, process.cwd() is read-only;
  // use os.tmpdir() (/tmp) there, and ./data/cafe.json in writable local environments.
  const isServerless = Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.VERCEL_ENV
  );

  const candidates = isServerless
    ? [path.join(os.tmpdir(), "beprompter-cafe.json")]
    : [
        path.join(process.cwd(), "data", "cafe.json"),
        path.join(os.tmpdir(), "beprompter-cafe.json"),
      ];

  for (const filePath of candidates) {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.accessSync(dir, fs.constants.W_OK);
      globalForStore.__beprompterPersistPath = filePath;
      return filePath;
    } catch {
      // Try next candidate
    }
  }

  globalForStore.__beprompterPersistPath = path.join(
    os.tmpdir(),
    "beprompter-cafe.json"
  );
  return globalForStore.__beprompterPersistPath;
}

function createSeedState(): StoreState {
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

  const settings: CafeSettings = {
    cafeName,
    tagline: "Specialty Coffee, All-Day Kitchen & Artisanal Bakes",
    poweredBy,
    gstRate: 5.0,
    serviceChargeRate: 5.0,
    upiVpa,
    upiMerchantName,
    loyaltyPointsPer100: 10,
    petpoojaMode,
    petpoojaRestaurantId,
    petpoojaApiBaseUrl,
    petpoojaConnected: true,
    petpoojaLastSyncAt: isoNow,
  };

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

  const tables: TableInfo[] = zones.map((z, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    const code = `T${num}`;
    return {
      id: idx + 1,
      code,
      name: `Table ${num}`,
      zone: z.zone,
      seats: z.seats,
      status: code === "T03" || code === "T07" ? "occupied" : "available",
    };
  });

  const categories: MenuCategory[] = [
    { id: 1, slug: "coffee", name: "Specialty Coffee", sortOrder: 1 },
    { id: 2, slug: "cold-brews", name: "Cold Brews & Coolers", sortOrder: 2 },
    { id: 3, slug: "all-day", name: "All-Day Toast & Bowls", sortOrder: 3 },
    { id: 4, slug: "sandwiches", name: "Artisanal Sandwiches", sortOrder: 4 },
    { id: 5, slug: "bakery", name: "Bakery & Desserts", sortOrder: 5 },
  ];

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

  const menuItems: MenuItem[] = [
    {
      id: 1,
      categoryId: 1,
      categoryName: "Specialty Coffee",
      petpoojaItemId: "PP-101",
      name: "Velvet Flat White",
      description:
        "Double ristretto of Chikmagalur single-estate Arabica with silky micro-foam.",
      price: 210,
      imageUrl:
        "https://images.unsplash.com/photo-1577968897966-3d4325b36b61?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: true,
      prepTimeMins: 5,
      customizations: [milkGroup, coffeeAddons],
    },
    {
      id: 2,
      categoryId: 1,
      categoryName: "Specialty Coffee",
      petpoojaItemId: "PP-102",
      name: "Cinnamon Cortado",
      description:
        "Equal parts rich espresso and textured milk finished with Ceylon cinnamon.",
      price: 195,
      imageUrl:
        "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: false,
      prepTimeMins: 4,
      customizations: [milkGroup],
    },
    {
      id: 3,
      categoryId: 1,
      categoryName: "Specialty Coffee",
      petpoojaItemId: "PP-103",
      name: "Salted Jaggery Latte",
      description:
        "Signature house latte sweetened with organic palm jaggery and sea salt caramel.",
      price: 245,
      imageUrl:
        "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: true,
      prepTimeMins: 6,
      customizations: [milkGroup, coffeeAddons],
    },
    {
      id: 4,
      categoryId: 2,
      categoryName: "Cold Brews & Coolers",
      petpoojaItemId: "PP-201",
      name: "18-Hour Valencia Cold Brew",
      description:
        "Slow-steeped Ratnagiri Estate cold brew shaken over crystal ice with orange zest.",
      price: 230,
      imageUrl:
        "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: true,
      prepTimeMins: 4,
      customizations: [coffeeAddons],
    },
    {
      id: 5,
      categoryId: 2,
      categoryName: "Cold Brews & Coolers",
      petpoojaItemId: "PP-202",
      name: "Iced Ceremonial Matcha Latte",
      description:
        "First-harvest Uji matcha whisked cold over milk and lightly kissed with vanilla.",
      price: 275,
      imageUrl:
        "https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: false,
      prepTimeMins: 5,
      customizations: [milkGroup],
    },
    {
      id: 6,
      categoryId: 2,
      categoryName: "Cold Brews & Coolers",
      petpoojaItemId: "PP-203",
      name: "Hibiscus Yuzu Cooler",
      description:
        "Sparkling botanical infusion with tart yuzu citrus, hibiscus petals, and mint.",
      price: 215,
      imageUrl:
        "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: false,
      prepTimeMins: 4,
      customizations: [],
    },
    {
      id: 7,
      categoryId: 3,
      categoryName: "All-Day Toast & Bowls",
      petpoojaItemId: "PP-301",
      name: "Smashed Avocado & Dukkah Toast",
      description:
        "Creamy Hass avocado, charred cherry tomatoes, toasted hazelnut dukkah, and microgreens.",
      price: 340,
      imageUrl:
        "https://images.unsplash.com/photo-1541519227354-08fa5d50c44d?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: true,
      prepTimeMins: 12,
      customizations: [breadGroup, spiceGroup],
    },
    {
      id: 8,
      categoryId: 3,
      categoryName: "All-Day Toast & Bowls",
      petpoojaItemId: "PP-302",
      name: "Truffle Scrambled Eggs on Brioche",
      description:
        "Soft-folded free-range eggs with chives, aged parmesan, and roasted garlic butter.",
      price: 360,
      imageUrl:
        "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=600&q=80",
      isVeg: false,
      isAvailable: true,
      isBestseller: false,
      prepTimeMins: 12,
      customizations: [spiceGroup],
    },
    {
      id: 9,
      categoryId: 3,
      categoryName: "All-Day Toast & Bowls",
      petpoojaItemId: "PP-303",
      name: "Mediterranean Quinoa Harvest Bowl",
      description:
        "Warm herbed quinoa, spiced chickpeas, charred zucchini, hummus, and tahini lemon dressing.",
      price: 385,
      imageUrl:
        "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: false,
      prepTimeMins: 14,
      customizations: [spiceGroup],
    },
    {
      id: 10,
      categoryId: 4,
      categoryName: "Artisanal Sandwiches",
      petpoojaItemId: "PP-401",
      name: "Pesto Burrata Sourdough Melt",
      description:
        "Fresh basil pesto, creamy burrata, sun-dried tomatoes, and wild rocket pressed golden.",
      price: 395,
      imageUrl:
        "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: true,
      prepTimeMins: 12,
      customizations: [breadGroup, spiceGroup],
    },
    {
      id: 11,
      categoryId: 4,
      categoryName: "Artisanal Sandwiches",
      petpoojaItemId: "PP-402",
      name: "Smoked Chicken & Chipotle Panini",
      description:
        "Pulled smoked chicken, smoky chipotle aioli, caramelized onions, and sharp cheddar.",
      price: 420,
      imageUrl:
        "https://images.unsplash.com/photo-1550507992-eb63ffee0847?auto=format&fit=crop&w=600&q=80",
      isVeg: false,
      isAvailable: true,
      isBestseller: true,
      prepTimeMins: 14,
      customizations: [breadGroup, spiceGroup],
    },
    {
      id: 12,
      categoryId: 5,
      categoryName: "Bakery & Desserts",
      petpoojaItemId: "PP-501",
      name: "French Butter Croissant",
      description:
        "27-layer laminated flaky pastry baked every morning with cultured Normandy butter.",
      price: 175,
      imageUrl:
        "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: true,
      prepTimeMins: 3,
      customizations: [],
    },
    {
      id: 13,
      categoryId: 5,
      categoryName: "Bakery & Desserts",
      petpoojaItemId: "PP-502",
      name: "Burnt Basque Cheesecake",
      description:
        "Caramelized crust with a molten cream-cheese center, served with warm berry compote.",
      price: 295,
      imageUrl:
        "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: true,
      isBestseller: true,
      prepTimeMins: 4,
      customizations: [],
    },
    {
      id: 14,
      categoryId: 5,
      categoryName: "Bakery & Desserts",
      petpoojaItemId: "PP-503",
      name: "Dark Chocolate Sea Salt Cookie",
      description:
        "Warm 70% Belgian dark chocolate chunk cookie finished with Maldon flaky salt.",
      price: 155,
      imageUrl:
        "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=600&q=80",
      isVeg: true,
      isAvailable: false,
      isBestseller: false,
      prepTimeMins: 3,
      customizations: [],
    },
  ];

  const customers: CustomerProfile[] = [
    {
      phone: "9876543210",
      name: "Aarav Sharma",
      loyaltyPoints: 145,
      totalVisits: 4,
      totalSpent: 2480,
      lastVisitAt: hoursAgo(2),
    },
    {
      phone: "9811122334",
      name: "Meera Nair",
      loyaltyPoints: 80,
      totalVisits: 2,
      totalSpent: 1120,
      lastVisitAt: hoursAgo(4),
    },
  ];

  const seedOrdersDef: {
    orderNumber: string;
    tableCode: string;
    tableName: string;
    customerName: string;
    customerPhone: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    createdAt: string;
    items: { item: MenuItem; qty: number; note: string }[];
  }[] = [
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
        { item: menuItems[0], qty: 2, note: "Extra hot" },
        { item: menuItems[6], qty: 1, note: "" },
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
        { item: menuItems[3], qty: 2, note: "Less ice" },
        { item: menuItems[9], qty: 1, note: "" },
        { item: menuItems[11], qty: 2, note: "Warm please" },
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
        { item: menuItems[2], qty: 1, note: "" },
        { item: menuItems[10], qty: 1, note: "Cut into halves" },
        { item: menuItems[12], qty: 1, note: "" },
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
        { item: menuItems[0], qty: 1, note: "Oat milk" },
        { item: menuItems[6], qty: 1, note: "No chili flakes" },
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
        { item: menuItems[3], qty: 2, note: "" },
        { item: menuItems[10], qty: 2, note: "Extra crispy" },
        { item: menuItems[12], qty: 1, note: "" },
      ],
    },
  ];

  let nextOrderItemId = 1;
  const orders: OrderRecord[] = [];
  const petpoojaLogs: PetpoojaSyncLog[] = [];

  seedOrdersDef.forEach((o, idx) => {
    const orderId = idx + 1;
    const subtotal = o.items.reduce((sum, l) => sum + l.item.price * l.qty, 0);
    const cgst = Math.round(subtotal * 0.025 * 100) / 100;
    const sgst = Math.round(subtotal * 0.025 * 100) / 100;
    const svc = Math.round(subtotal * 0.05 * 100) / 100;
    const total = Math.round(subtotal + cgst + sgst + svc);
    const earned = Math.floor(total / 100) * 10;
    const ppOrderId = `PP-ORD-${4901 + idx}`;
    const ppKot = `KOT-${201 + idx}`;

    const items = o.items.map((l) => ({
      id: nextOrderItemId++,
      orderId,
      menuItemId: l.item.id,
      itemName: l.item.name,
      unitPrice: l.item.price,
      quantity: l.qty,
      selectedCustomizations: [],
      specialInstructions: l.note,
      lineTotal: l.item.price * l.qty,
    }));

    orders.push({
      id: orderId,
      orderNumber: o.orderNumber,
      tableCode: o.tableCode,
      tableName: o.tableName,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      status: o.status,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      subtotal,
      cgstAmount: cgst,
      sgstAmount: sgst,
      serviceChargeAmount: svc,
      discountAmount: 0,
      totalAmount: total,
      loyaltyPointsEarned: earned,
      loyaltyPointsRedeemed: 0,
      petpoojaSyncStatus: "synced",
      petpoojaOrderId: ppOrderId,
      petpoojaKotNumber: ppKot,
      petpoojaSyncError: null,
      createdAt: o.createdAt,
      updatedAt: o.createdAt,
      items,
    });

    petpoojaLogs.push({
      id: idx + 1,
      direction: "outbound",
      action: "save_order",
      orderNumber: o.orderNumber,
      status: "success",
      payloadJson: JSON.stringify({
        orderNumber: o.orderNumber,
        tableNo: o.tableCode,
        restaurantId: petpoojaRestaurantId,
        total,
      }),
      responseJson: JSON.stringify({
        success: "1",
        petpoojaOrderId: ppOrderId,
        kotNumber: ppKot,
        message: "Order synced to Petpooja Desktop POS",
      }),
      createdAt: o.createdAt,
    });
  });

  const waiterCalls: WaiterCallRecord[] = [
    {
      id: 1,
      tableCode: "T03",
      tableName: "Table 03",
      requestType: "water",
      note: "2 glasses of cold water please",
      status: "open",
      createdAt: minsAgo(2),
      resolvedAt: null,
    },
  ];

  const feedback: FeedbackRecord[] = [
    {
      id: 1,
      orderId: 1,
      tableCode: "T01",
      customerName: "Aarav Sharma",
      customerPhone: "9876543210",
      rating: 5,
      comment: "Super smooth QR menu and the Flat White was spot on!",
      createdAt: hoursAgo(3),
    },
    {
      id: 2,
      orderId: 2,
      tableCode: "T04",
      customerName: "Meera Nair",
      customerPhone: "9811122334",
      rating: 5,
      comment: "Loved splitting the bill with friends right at the table.",
      createdAt: hoursAgo(2),
    },
  ];

  return {
    settings,
    tables,
    categories,
    menuItems,
    customers,
    orders,
    waiterCalls,
    feedback,
    petpoojaLogs,
    nextIds: {
      table: tables.length + 1,
      category: categories.length + 1,
      menuItem: menuItems.length + 1,
      order: orders.length + 1,
      orderItem: nextOrderItemId,
      waiterCall: waiterCalls.length + 1,
      feedback: feedback.length + 1,
      log: petpoojaLogs.length + 1,
    },
  };
}

function getStore(): StoreState {
  if (globalForStore.__beprompterStore) {
    return globalForStore.__beprompterStore;
  }

  const filePath = resolvePersistPath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw) as StoreState;
      if (parsed && Array.isArray(parsed.tables) && parsed.tables.length > 0) {
        globalForStore.__beprompterStore = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed state
  }

  const seeded = createSeedState();
  globalForStore.__beprompterStore = seeded;
  persistStore(seeded);
  return seeded;
}

function persistStore(state: StoreState): void {
  try {
    const filePath = resolvePersistPath();
    fs.writeFileSync(filePath, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Keep operating in memory even if disk write fails in strict serverless sandbox
  }
}

export function getSettings(): CafeSettings {
  return { ...getStore().settings };
}

export function updateSettings(partial: Partial<CafeSettings>): CafeSettings {
  const store = getStore();
  store.settings = { ...store.settings, ...partial };
  persistStore(store);
  return { ...store.settings };
}

export function getTables(): TableInfo[] {
  return [...getStore().tables].sort((a, b) => a.code.localeCompare(b.code));
}

export function getTableByCode(code: string): TableInfo | null {
  const upper = code.toUpperCase();
  return (
    getStore().tables.find((t) => t.code.toUpperCase() === upper) || null
  );
}

export function createTable(input: {
  code: string;
  name: string;
  zone: string;
  seats: number;
}): TableInfo {
  const store = getStore();
  const code = input.code.toUpperCase();
  if (store.tables.some((t) => t.code.toUpperCase() === code)) {
    throw new Error(`Table ${code} already exists`);
  }
  const table: TableInfo = {
    id: store.nextIds.table++,
    code,
    name: input.name,
    zone: input.zone,
    seats: input.seats,
    status: "available",
  };
  store.tables.push(table);
  persistStore(store);
  return table;
}

export function updateTableStatus(
  code: string,
  status: TableInfo["status"]
): TableInfo | null {
  const store = getStore();
  const table = store.tables.find(
    (t) => t.code.toUpperCase() === code.toUpperCase()
  );
  if (!table) return null;
  table.status = status;
  persistStore(store);
  return table;
}

export function getCategories(): MenuCategory[] {
  return [...getStore().categories].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getMenuItems(): MenuItem[] {
  const store = getStore();
  const catOrder = new Map(store.categories.map((c) => [c.id, c.sortOrder]));
  return [...store.menuItems].sort((a, b) => {
    const ca = catOrder.get(a.categoryId) || 99;
    const cb = catOrder.get(b.categoryId) || 99;
    if (ca !== cb) return ca - cb;
    if (a.isBestseller !== b.isBestseller) return a.isBestseller ? -1 : 1;
    return a.id - b.id;
  });
}

export function getMenuItemById(id: number): MenuItem | null {
  return getStore().menuItems.find((m) => m.id === id) || null;
}

export function toggleMenuItemAvailability(
  id: number,
  isAvailable: boolean
): MenuItem | null {
  const store = getStore();
  const item = store.menuItems.find((m) => m.id === id);
  if (!item) return null;
  item.isAvailable = isAvailable;
  persistStore(store);
  return item;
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
  const store = getStore();
  const cat = store.categories.find((c) => c.id === input.categoryId);
  const item: MenuItem = {
    id: store.nextIds.menuItem++,
    categoryId: input.categoryId,
    categoryName: cat?.name || "Cafe Special",
    petpoojaItemId:
      input.petpoojaItemId || `PP-${Math.floor(600 + Math.random() * 399)}`,
    name: input.name,
    description: input.description,
    price: input.price,
    imageUrl:
      input.imageUrl ||
      "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
    isVeg: input.isVeg,
    isAvailable: true,
    isBestseller: false,
    prepTimeMins: input.prepTimeMins || 8,
    customizations: [],
  };
  store.menuItems.push(item);
  persistStore(store);
  return item;
}

export function getOrders(filters?: {
  tableCode?: string;
  activeOnly?: boolean;
}): OrderRecord[] {
  const store = getStore();
  return [...store.orders]
    .filter((o) => {
      if (
        filters?.tableCode &&
        o.tableCode.toUpperCase() !== filters.tableCode.toUpperCase()
      ) {
        return false;
      }
      if (filters?.activeOnly) {
        return (
          o.status !== "cancelled" &&
          (o.status !== "served" || o.paymentStatus !== "paid")
        );
      }
      return true;
    })
    .sort((a, b) => b.id - a.id)
    .slice(0, 100);
}

export function getOrderById(id: number): OrderRecord | null {
  return getStore().orders.find((o) => o.id === id) || null;
}

export function getOrderByNumber(orderNumber: string): OrderRecord | null {
  return (
    getStore().orders.find((o) => o.orderNumber === orderNumber) || null
  );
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
  const store = getStore();
  const table = getTableByCode(input.tableCode);
  if (!table) {
    throw new Error(`Unknown table: ${input.tableCode}`);
  }
  if (!input.items || input.items.length === 0) {
    throw new Error("Order must include at least one item");
  }

  const settings = store.settings;
  const cleanPhone = (input.customerPhone || "").replace(/\D/g, "").slice(-10);
  const customerName = (input.customerName || "Guest").trim() || "Guest";

  const orderId = store.nextIds.order++;
  let subtotal = 0;

  const resolvedLines = input.items.map((line) => {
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
    return {
      id: store.nextIds.orderItem++,
      orderId,
      menuItemId: menuItem.id,
      itemName: menuItem.name,
      unitPrice,
      quantity: qty,
      selectedCustomizations: line.selectedCustomizations || [],
      specialInstructions: (line.specialInstructions || "").trim(),
      lineTotal,
    };
  });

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
  const orderNumber = `BP-${1000 + orderId}`;
  const initialPaymentMethod: PaymentMethod =
    input.paymentMethod === "upi"
      ? "upi"
      : input.paymentMethod === "cash"
        ? "cash"
        : null;
  const initialPaymentStatus: PaymentStatus =
    input.paymentMethod === "upi"
      ? "upi_pending"
      : input.paymentMethod === "cash"
        ? "pending_cash"
        : "unpaid";

  const order: OrderRecord = {
    id: orderId,
    orderNumber,
    tableCode: table.code,
    tableName: table.name,
    customerName,
    customerPhone: cleanPhone,
    status: "new",
    paymentStatus: initialPaymentStatus,
    paymentMethod: initialPaymentMethod,
    subtotal,
    cgstAmount,
    sgstAmount,
    serviceChargeAmount,
    discountAmount,
    totalAmount,
    loyaltyPointsEarned: pointsEarned,
    loyaltyPointsRedeemed: pointsRedeemed,
    petpoojaSyncStatus: "pending",
    petpoojaOrderId: null,
    petpoojaKotNumber: null,
    petpoojaSyncError: null,
    createdAt: now,
    updatedAt: now,
    items: resolvedLines,
  };

  store.orders.push(order);

  const tableRef = store.tables.find(
    (t) => t.code.toUpperCase() === table.code.toUpperCase()
  );
  if (tableRef) {
    tableRef.status = "occupied";
  }

  if (cleanPhone.length === 10) {
    const existing = store.customers.find((c) => c.phone === cleanPhone);
    if (existing) {
      existing.name = customerName;
      existing.loyaltyPoints = Math.max(
        0,
        existing.loyaltyPoints - pointsRedeemed + pointsEarned
      );
      existing.totalVisits += 1;
      existing.totalSpent += totalAmount;
      existing.lastVisitAt = now;
    } else {
      store.customers.push({
        phone: cleanPhone,
        name: customerName,
        loyaltyPoints: pointsEarned,
        totalVisits: 1,
        totalSpent: totalAmount,
        lastVisitAt: now,
      });
    }
  }

  persistStore(store);
  return order;
}

export function updateOrderStatus(
  id: number,
  status: OrderStatus
): OrderRecord | null {
  const store = getStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order) return null;
  order.status = status;
  order.updatedAt = new Date().toISOString();
  if (status === "served" && order.paymentStatus === "paid") {
    maybeReleaseTable(order.tableCode);
  }
  persistStore(store);
  return order;
}

export function updateOrderPayment(
  id: number,
  input: {
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
  }
): OrderRecord | null {
  const store = getStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order) return null;
  order.paymentMethod = input.paymentMethod;
  order.paymentStatus = input.paymentStatus;
  order.updatedAt = new Date().toISOString();

  if (
    input.paymentStatus === "pending_cash" ||
    input.paymentStatus === "upi_pending"
  ) {
    updateTableStatus(order.tableCode, "bill_requested");
  } else if (input.paymentStatus === "paid") {
    maybeReleaseTable(order.tableCode);
  }
  persistStore(store);
  return order;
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
  const store = getStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order) return null;
  order.petpoojaSyncStatus = input.petpoojaSyncStatus;
  if (input.petpoojaOrderId !== undefined) {
    order.petpoojaOrderId = input.petpoojaOrderId;
  }
  if (input.petpoojaKotNumber !== undefined) {
    order.petpoojaKotNumber = input.petpoojaKotNumber;
  }
  order.petpoojaSyncError = input.petpoojaSyncError ?? null;
  order.updatedAt = new Date().toISOString();
  persistStore(store);
  return order;
}

function maybeReleaseTable(tableCode: string): void {
  const store = getStore();
  const hasOpenOrders = store.orders.some(
    (o) =>
      o.tableCode.toUpperCase() === tableCode.toUpperCase() &&
      o.status !== "cancelled" &&
      (o.paymentStatus !== "paid" ||
        o.status === "new" ||
        o.status === "preparing" ||
        o.status === "ready")
  );
  if (!hasOpenOrders) {
    const t = store.tables.find(
      (x) => x.code.toUpperCase() === tableCode.toUpperCase()
    );
    if (t) t.status = "available";
  }
}

export function getWaiterCalls(activeOnly = false): WaiterCallRecord[] {
  return [...getStore().waiterCalls]
    .filter((w) => (activeOnly ? w.status !== "resolved" : true))
    .sort((a, b) => b.id - a.id)
    .slice(0, 50);
}

export function createWaiterCall(input: {
  tableCode: string;
  requestType: WaiterRequestType;
  note?: string;
}): WaiterCallRecord {
  const store = getStore();
  const table = getTableByCode(input.tableCode);
  if (!table) throw new Error(`Unknown table: ${input.tableCode}`);
  const call: WaiterCallRecord = {
    id: store.nextIds.waiterCall++,
    tableCode: table.code,
    tableName: table.name,
    requestType: input.requestType,
    note: (input.note || "").trim(),
    status: "open",
    createdAt: new Date().toISOString(),
    resolvedAt: null,
  };
  store.waiterCalls.push(call);
  persistStore(store);
  return call;
}

export function updateWaiterCallStatus(
  id: number,
  status: WaiterCallStatus
): WaiterCallRecord | null {
  const store = getStore();
  const call = store.waiterCalls.find((w) => w.id === id);
  if (!call) return null;
  call.status = status;
  if (status === "resolved") {
    call.resolvedAt = new Date().toISOString();
  }
  persistStore(store);
  return call;
}

export function getCustomerByPhone(phone: string): CustomerProfile | null {
  const clean = phone.replace(/\D/g, "").slice(-10);
  if (!clean) return null;
  return getStore().customers.find((c) => c.phone === clean) || null;
}

export function getCustomers(): CustomerProfile[] {
  return [...getStore().customers]
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 50);
}

export function getFeedback(): FeedbackRecord[] {
  return [...getStore().feedback].sort((a, b) => b.id - a.id).slice(0, 30);
}

export function createFeedback(input: {
  orderId?: number | null;
  tableCode: string;
  customerName?: string;
  customerPhone?: string;
  rating: number;
  comment?: string;
}): FeedbackRecord {
  const store = getStore();
  const entry: FeedbackRecord = {
    id: store.nextIds.feedback++,
    orderId: input.orderId ?? null,
    tableCode: input.tableCode.toUpperCase(),
    customerName: (input.customerName || "Guest").trim(),
    customerPhone: (input.customerPhone || "").replace(/\D/g, "").slice(-10),
    rating: Math.max(1, Math.min(5, Math.round(input.rating))),
    comment: (input.comment || "").trim(),
    createdAt: new Date().toISOString(),
  };
  store.feedback.push(entry);
  persistStore(store);
  return entry;
}

export function addPetpoojaLog(input: {
  direction: "outbound" | "inbound_webhook";
  action: string;
  orderNumber: string | null;
  status: "success" | "failed";
  payloadJson: string;
  responseJson: string;
}): void {
  const store = getStore();
  store.petpoojaLogs.push({
    id: store.nextIds.log++,
    direction: input.direction,
    action: input.action,
    orderNumber: input.orderNumber,
    status: input.status,
    payloadJson: input.payloadJson,
    responseJson: input.responseJson,
    createdAt: new Date().toISOString(),
  });
  persistStore(store);
}

export function getPetpoojaLogs(): PetpoojaSyncLog[] {
  return [...getStore().petpoojaLogs]
    .sort((a, b) => b.id - a.id)
    .slice(0, 40);
}

export function getAnalyticsSummary(): AnalyticsSummary {
  const store = getStore();
  const nonCancelled = store.orders.filter((o) => o.status !== "cancelled");
  const todayRevenue = nonCancelled.reduce((s, o) => s + o.totalAmount, 0);
  const todayOrders = nonCancelled.length;
  const avgOrderValue =
    todayOrders > 0 ? Math.round(todayRevenue / todayOrders) : 0;

  const activeTablesCount = store.tables.filter(
    (t) => t.status !== "available"
  ).length;
  const openWaiterCallsCount = store.waiterCalls.filter(
    (w) => w.status !== "resolved"
  ).length;
  const petpoojaSyncedOrders = nonCancelled.filter(
    (o) => o.petpoojaSyncStatus === "synced"
  ).length;
  const petpoojaPendingOrFailed = nonCancelled.filter(
    (o) =>
      o.petpoojaSyncStatus === "pending" || o.petpoojaSyncStatus === "failed"
  ).length;

  const avgRating =
    store.feedback.length > 0
      ? Math.round(
          (store.feedback.reduce((s, f) => s + f.rating, 0) /
            store.feedback.length) *
            10
        ) / 10
      : 5.0;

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

  const itemAgg = new Map<string, { quantity: number; revenue: number }>();
  for (const o of nonCancelled) {
    for (const line of o.items) {
      const cur = itemAgg.get(line.itemName) || { quantity: 0, revenue: 0 };
      cur.quantity += line.quantity;
      cur.revenue += line.lineTotal;
      itemAgg.set(line.itemName, cur);
    }
  }
  const topItems = Array.from(itemAgg.entries())
    .sort((a, b) => b[1].quantity - a[1].quantity || b[1].revenue - a[1].revenue)
    .slice(0, 5)
    .map(([name, stats]) => ({
      name,
      quantity: stats.quantity,
      revenue: Math.round(stats.revenue),
    }));

  const payAgg = new Map<string, { count: number; amount: number }>();
  for (const o of nonCancelled) {
    const key = o.paymentMethod || "unpaid";
    const cur = payAgg.get(key) || { count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += o.totalAmount;
    payAgg.set(key, cur);
  }
  const paymentBreakdown = Array.from(payAgg.entries()).map(
    ([method, stats]) => ({
      method,
      count: stats.count,
      amount: Math.round(stats.amount),
    })
  );

  return {
    todayRevenue: Math.round(todayRevenue),
    todayOrders,
    avgOrderValue,
    activeTablesCount,
    openWaiterCallsCount,
    petpoojaSyncedOrders,
    petpoojaPendingOrFailed,
    avgRating,
    peakHours,
    topItems,
    paymentBreakdown,
  };
}
