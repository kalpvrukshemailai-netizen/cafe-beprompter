import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  ActivityLog,
  AnalyticsSummary,
  CafeSettings,
  CouponRecord,
  CustomerProfile,
  CustomizationGroup,
  DispatchStatus,
  FeedbackRecord,
  InventoryItem,
  KitchenStation,
  MenuCategory,
  MenuItem,
  OrderRecord,
  OrderStatus,
  OrderType,
  Outlet,
  PaymentEntry,
  PaymentMethod,
  PaymentStatus,
  PetpoojaSyncLog,
  PetpoojaSyncStatus,
  PromoCampaignLog,
  RecipeMapping,
  ReservationRecord,
  SelectedCustomization,
  StaffAccount,
  StaffRole,
  StockMovement,
  TableInfo,
  TableStatus,
  WaiterCallRecord,
  WaiterCallStatus,
  WaiterRequestType,
  WaitlistEntry,
} from "./types";

interface StoreState {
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
    stockMovement: number;
    coupon: number;
    campaign: number;
    staff: number;
    activity: number;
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

  const isServerless = Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.VERCEL_ENV
  );

  const candidates = isServerless
    ? [path.join(os.tmpdir(), "beprompter-rms-v2.json")]
    : [
        path.join(process.cwd(), "data", "cafe-rms.json"),
        path.join(os.tmpdir(), "beprompter-rms-v2.json"),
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
    "beprompter-rms-v2.json"
  );
  return globalForStore.__beprompterPersistPath;
}

function createSeedState(): StoreState {
  const now = new Date();
  const isoNow = now.toISOString();
  const todayStr = isoNow.slice(0, 10);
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

  const outlets: Outlet[] = [
    {
      id: "OUT-01",
      code: "KRM",
      name: `${cafeName} — Koramangala Flagship`,
      city: "Bengaluru",
      address: "80 Feet Road, 4th Block, Koramangala",
      phone: "+91 80 4123 8801",
      gstin: "29AABCR1084K1Z5",
      isActive: true,
    },
    {
      id: "OUT-02",
      code: "IND",
      name: `${cafeName} — Indiranagar Express`,
      city: "Bengaluru",
      address: "100 Feet Road, HAL 2nd Stage, Indiranagar",
      phone: "+91 80 4123 8802",
      gstin: "29AABCR1084K2Z3",
      isActive: true,
    },
  ];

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
    const isT03 = code === "T03";
    const isT07 = code === "T07";
    const isT09 = code === "T09";
    const isT11 = code === "T11";
    return {
      id: idx + 1,
      outletId: "OUT-01",
      code,
      name: `Table ${num}`,
      zone: z.zone,
      seats: z.seats,
      status: isT03 || isT07
        ? "occupied"
        : isT09
          ? "reserved"
          : isT11
            ? "cleaning"
            : "available",
      seatedAt: isT03 ? minsAgo(24) : isT07 ? minsAgo(8) : null,
      guestName: isT03 ? "Priya Kapoor" : isT07 ? "Kabir Malhotra" : isT09 ? "Vikram Rao (7:30 PM)" : null,
      partySize: isT03 ? 3 : isT07 ? 5 : isT09 ? 4 : null,
      assignedWaiter: idx < 6 ? "Ravi Kumar" : "Ananya Verma",
      mergedWithCode: null,
    };
  });

  // Add 4 tables for Outlet 2 so multi-outlet floor plan works out of the box
  for (let i = 1; i <= 4; i++) {
    const code = `IND-T0${i}`;
    tables.push({
      id: 14 + i,
      outletId: "OUT-02",
      code,
      name: `Indiranagar T0${i}`,
      zone: i <= 2 ? "Counter" : "Lounge",
      seats: i <= 2 ? 2 : 4,
      status: i === 1 ? "occupied" : "available",
      seatedAt: i === 1 ? minsAgo(15) : null,
      guestName: i === 1 ? "Sneha Iyer" : null,
      partySize: i === 1 ? 2 : null,
      assignedWaiter: "Karthik S",
      mergedWithCode: null,
    });
  }

  const categories: MenuCategory[] = [
    { id: 1, slug: "coffee", name: "Specialty Coffee", station: "coffee_bar", sortOrder: 1 },
    { id: 2, slug: "cold-brews", name: "Cold Brews & Coolers", station: "coffee_bar", sortOrder: 2 },
    { id: 3, slug: "all-day", name: "All-Day Toast & Bowls", station: "hot_kitchen", sortOrder: 3 },
    { id: 4, slug: "sandwiches", name: "Artisanal Sandwiches", station: "hot_kitchen", sortOrder: 4 },
    { id: 5, slug: "bakery", name: "Bakery & Desserts", station: "bakery_cold", sortOrder: 5 },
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
      station: "coffee_bar",
      petpoojaItemId: "PP-101",
      name: "Velvet Flat White",
      description:
        "Double ristretto of Chikmagalur single-estate Arabica with silky micro-foam.",
      price: 210,
      outletPrices: { "OUT-01": 210, "OUT-02": 225 },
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
      station: "coffee_bar",
      petpoojaItemId: "PP-102",
      name: "Cinnamon Cortado",
      description:
        "Equal parts rich espresso and textured milk finished with Ceylon cinnamon.",
      price: 195,
      outletPrices: { "OUT-01": 195, "OUT-02": 205 },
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
      station: "coffee_bar",
      petpoojaItemId: "PP-103",
      name: "Salted Jaggery Latte",
      description:
        "Signature house latte sweetened with organic palm jaggery and sea salt caramel.",
      price: 245,
      outletPrices: { "OUT-01": 245, "OUT-02": 260 },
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
      station: "coffee_bar",
      petpoojaItemId: "PP-201",
      name: "18-Hour Valencia Cold Brew",
      description:
        "Slow-steeped Ratnagiri Estate cold brew shaken over crystal ice with orange zest.",
      price: 230,
      outletPrices: { "OUT-01": 230, "OUT-02": 240 },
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
      station: "coffee_bar",
      petpoojaItemId: "PP-202",
      name: "Iced Ceremonial Matcha Latte",
      description:
        "First-harvest Uji matcha whisked cold over milk and lightly kissed with vanilla.",
      price: 275,
      outletPrices: { "OUT-01": 275, "OUT-02": 290 },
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
      station: "bakery_cold",
      petpoojaItemId: "PP-203",
      name: "Hibiscus Yuzu Cooler",
      description:
        "Sparkling botanical infusion with tart yuzu citrus, hibiscus petals, and mint.",
      price: 215,
      outletPrices: { "OUT-01": 215, "OUT-02": 225 },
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
      station: "hot_kitchen",
      petpoojaItemId: "PP-301",
      name: "Smashed Avocado & Dukkah Toast",
      description:
        "Creamy Hass avocado, charred cherry tomatoes, toasted hazelnut dukkah, and microgreens.",
      price: 340,
      outletPrices: { "OUT-01": 340, "OUT-02": 360 },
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
      station: "hot_kitchen",
      petpoojaItemId: "PP-302",
      name: "Truffle Scrambled Eggs on Brioche",
      description:
        "Soft-folded free-range eggs with chives, aged parmesan, and roasted garlic butter.",
      price: 360,
      outletPrices: { "OUT-01": 360, "OUT-02": 375 },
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
      station: "hot_kitchen",
      petpoojaItemId: "PP-303",
      name: "Mediterranean Quinoa Harvest Bowl",
      description:
        "Warm herbed quinoa, spiced chickpeas, charred zucchini, hummus, and tahini lemon dressing.",
      price: 385,
      outletPrices: { "OUT-01": 385, "OUT-02": 395 },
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
      station: "hot_kitchen",
      petpoojaItemId: "PP-401",
      name: "Pesto Burrata Sourdough Melt",
      description:
        "Fresh basil pesto, creamy burrata, sun-dried tomatoes, and wild rocket pressed golden.",
      price: 395,
      outletPrices: { "OUT-01": 395, "OUT-02": 410 },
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
      station: "hot_kitchen",
      petpoojaItemId: "PP-402",
      name: "Smoked Chicken & Chipotle Panini",
      description:
        "Pulled smoked chicken, smoky chipotle aioli, caramelized onions, and sharp cheddar.",
      price: 420,
      outletPrices: { "OUT-01": 420, "OUT-02": 440 },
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
      station: "bakery_cold",
      petpoojaItemId: "PP-501",
      name: "French Butter Croissant",
      description:
        "27-layer laminated flaky pastry baked every morning with cultured Normandy butter.",
      price: 175,
      outletPrices: { "OUT-01": 175, "OUT-02": 185 },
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
      station: "bakery_cold",
      petpoojaItemId: "PP-502",
      name: "Burnt Basque Cheesecake",
      description:
        "Caramelized crust with a molten cream-cheese center, served with warm berry compote.",
      price: 295,
      outletPrices: { "OUT-01": 295, "OUT-02": 310 },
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
      station: "bakery_cold",
      petpoojaItemId: "PP-503",
      name: "Dark Chocolate Sea Salt Cookie",
      description:
        "Warm 70% Belgian dark chocolate chunk cookie finished with Maldon flaky salt.",
      price: 155,
      outletPrices: { "OUT-01": 155, "OUT-02": 165 },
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
      optedInPromo: true,
      lastVisitAt: hoursAgo(2),
    },
    {
      phone: "9811122334",
      name: "Meera Nair",
      loyaltyPoints: 80,
      totalVisits: 2,
      totalSpent: 1120,
      optedInPromo: true,
      lastVisitAt: hoursAgo(4),
    },
    {
      phone: "9900112233",
      name: "Priya Kapoor",
      loyaltyPoints: 55,
      totalVisits: 3,
      totalSpent: 1640,
      optedInPromo: false,
      lastVisitAt: minsAgo(11),
    },
  ];

  const seedOrdersDef: {
    outletId: string;
    orderNumber: string;
    orderType: OrderType;
    dispatchStatus: DispatchStatus | null;
    deliveryAddress: string;
    deliveryChannel: "direct" | "zomato" | "swiggy";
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
      outletId: "OUT-01",
      orderNumber: "BP-1001",
      orderType: "dine_in",
      dispatchStatus: null,
      deliveryAddress: "",
      deliveryChannel: "direct",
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
      outletId: "OUT-01",
      orderNumber: "BP-1002",
      orderType: "dine_in",
      dispatchStatus: null,
      deliveryAddress: "",
      deliveryChannel: "direct",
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
      outletId: "OUT-01",
      orderNumber: "BP-1003",
      orderType: "takeaway",
      dispatchStatus: "delivered",
      deliveryAddress: "Pickup Counter",
      deliveryChannel: "direct",
      tableCode: "TAKEAWAY",
      tableName: "Takeaway",
      customerName: "Rohan Verma",
      customerPhone: "9888776655",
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
      outletId: "OUT-01",
      orderNumber: "BP-1004",
      orderType: "dine_in",
      dispatchStatus: null,
      deliveryAddress: "",
      deliveryChannel: "direct",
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
      outletId: "OUT-01",
      orderNumber: "BP-1005",
      orderType: "dine_in",
      dispatchStatus: null,
      deliveryAddress: "",
      deliveryChannel: "direct",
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
    {
      outletId: "OUT-01",
      orderNumber: "BP-1006",
      orderType: "delivery",
      dispatchStatus: "packed",
      deliveryAddress: "Flat 402, Greenview Residency, 6th Block Koramangala",
      deliveryChannel: "direct",
      tableCode: "DELIVERY",
      tableName: "Delivery",
      customerName: "Devika Menon",
      customerPhone: "9945001122",
      status: "ready",
      paymentStatus: "paid",
      paymentMethod: "upi",
      createdAt: minsAgo(9),
      items: [
        { item: menuItems[1], qty: 2, note: "Separate sugar sachets" },
        { item: menuItems[11], qty: 2, note: "" },
      ],
    },
    {
      outletId: "OUT-02",
      orderNumber: "BP-1007",
      orderType: "dine_in",
      dispatchStatus: null,
      deliveryAddress: "",
      deliveryChannel: "direct",
      tableCode: "IND-T01",
      tableName: "Indiranagar T01",
      customerName: "Sneha Iyer",
      customerPhone: "9845112200",
      status: "preparing",
      paymentStatus: "unpaid",
      paymentMethod: null,
      createdAt: minsAgo(15),
      items: [
        { item: menuItems[0], qty: 2, note: "" },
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
    const svc = o.orderType === "dine_in" ? Math.round(subtotal * 0.05 * 100) / 100 : 0;
    const total = Math.round(subtotal + cgst + sgst + svc);
    const earned = Math.floor(total / 100) * 10;
    const ppOrderId = `PP-ORD-${4901 + idx}`;
    const ppKot = `KOT-${201 + idx}`;

    const items = o.items.map((l) => ({
      id: nextOrderItemId++,
      orderId,
      menuItemId: l.item.id,
      itemName: l.item.name,
      station: l.item.station,
      unitPrice: l.item.price,
      quantity: l.qty,
      selectedCustomizations: [],
      specialInstructions: l.note,
      lineTotal: l.item.price * l.qty,
    }));

    const paymentEntries: PaymentEntry[] =
      o.paymentStatus === "paid" && o.paymentMethod
        ? [
            {
              id: `pay-${orderId}-1`,
              method: o.paymentMethod === "cash" ? "cash" : "upi",
              amount: total,
              status: "success",
              note: "Full settlement",
              createdAt: o.createdAt,
            },
          ]
        : [];

    orders.push({
      id: orderId,
      outletId: o.outletId,
      orderNumber: o.orderNumber,
      orderType: o.orderType,
      dispatchStatus: o.dispatchStatus,
      deliveryAddress: o.deliveryAddress,
      deliveryChannel: o.deliveryChannel,
      tableCode: o.tableCode,
      tableName: o.tableName,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      status: o.status,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      paidAmount: o.paymentStatus === "paid" ? total : 0,
      refundedAmount: 0,
      refundReason: null,
      paymentEntries,
      subtotal,
      cgstAmount: cgst,
      sgstAmount: sgst,
      serviceChargeAmount: svc,
      discountAmount: 0,
      discountReason: null,
      couponCode: null,
      cancelReason: null,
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
        outletId: o.outletId,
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
      outletId: "OUT-01",
      tableCode: "T03",
      tableName: "Table 03",
      requestType: "water",
      note: "2 glasses of cold water please",
      status: "open",
      createdAt: minsAgo(2),
      resolvedAt: null,
    },
  ];

  const reservations: ReservationRecord[] = [
    {
      id: 1,
      outletId: "OUT-01",
      guestName: "Vikram Rao",
      phone: "9845011223",
      partySize: 4,
      date: todayStr,
      time: "19:30",
      tableCode: "T09",
      notes: "Birthday dessert candle on cheesecake",
      status: "confirmed",
      reminderSent: true,
      createdAt: hoursAgo(3),
    },
    {
      id: 2,
      outletId: "OUT-01",
      guestName: "Neha & Arjun",
      phone: "9916022334",
      partySize: 2,
      date: todayStr,
      time: "20:15",
      tableCode: "T02",
      notes: "Window table preferred",
      status: "pending",
      reminderSent: false,
      createdAt: hoursAgo(1),
    },
  ];

  const waitlist: WaitlistEntry[] = [
    {
      id: 1,
      outletId: "OUT-01",
      guestName: "Siddharth Jain",
      phone: "9740055667",
      partySize: 3,
      estimatedWaitMins: 10,
      status: "waiting",
      tableCode: null,
      createdAt: minsAgo(6),
    },
    {
      id: 2,
      outletId: "OUT-01",
      guestName: "Tanvi Kulkarni",
      phone: "9880123456",
      partySize: 2,
      estimatedWaitMins: 15,
      status: "notified",
      tableCode: null,
      createdAt: minsAgo(12),
    },
  ];

  const inventory: InventoryItem[] = [
    {
      id: 1,
      outletId: "OUT-01",
      name: "Single-Estate Arabica Beans",
      sku: "ING-COF-01",
      unit: "grams",
      quantity: 4200,
      minThreshold: 1500,
      costPerUnit: 1.4,
      supplierName: "Chikmagalur Roasters",
      lastRestockedAt: hoursAgo(24),
    },
    {
      id: 2,
      outletId: "OUT-01",
      name: "Whole Dairy Milk",
      sku: "ING-MLK-01",
      unit: "ml",
      quantity: 3800,
      minThreshold: 5000, // Intentionally low-stock alert for demo!
      costPerUnit: 0.07,
      supplierName: "Nandini Dairy Supply",
      lastRestockedAt: hoursAgo(10),
    },
    {
      id: 3,
      outletId: "OUT-01",
      name: "Barista Oat Milk",
      sku: "ING-MLK-02",
      unit: "ml",
      quantity: 2400,
      minThreshold: 1000,
      costPerUnit: 0.28,
      supplierName: "AltDairy Distributors",
      lastRestockedAt: hoursAgo(48),
    },
    {
      id: 4,
      outletId: "OUT-01",
      name: "Hass Avocado",
      sku: "ING-PRO-01",
      unit: "pcs",
      quantity: 9,
      minThreshold: 10, // Low stock alert
      costPerUnit: 85,
      supplierName: "FreshHarvest Organics",
      lastRestockedAt: hoursAgo(18),
    },
    {
      id: 5,
      outletId: "OUT-01",
      name: "House Sourdough Loaf Slices",
      sku: "ING-BAK-01",
      unit: "slices",
      quantity: 34,
      minThreshold: 15,
      costPerUnit: 22,
      supplierName: "Artisan Bakehouse",
      lastRestockedAt: hoursAgo(6),
    },
    {
      id: 6,
      outletId: "OUT-01",
      name: "Smoked Chicken Breast",
      sku: "ING-MEAT-01",
      unit: "grams",
      quantity: 2200,
      minThreshold: 800,
      costPerUnit: 0.65,
      supplierName: "Metro Cold Chain",
      lastRestockedAt: hoursAgo(20),
    },
  ];

  const recipes: RecipeMapping[] = [
    {
      menuItemId: 1,
      menuItemName: "Velvet Flat White",
      ingredients: [
        { inventoryId: 1, inventoryName: "Single-Estate Arabica Beans", unit: "grams", qtyPerServing: 18 },
        { inventoryId: 2, inventoryName: "Whole Dairy Milk", unit: "ml", qtyPerServing: 160 },
      ],
    },
    {
      menuItemId: 3,
      menuItemName: "Salted Jaggery Latte",
      ingredients: [
        { inventoryId: 1, inventoryName: "Single-Estate Arabica Beans", unit: "grams", qtyPerServing: 18 },
        { inventoryId: 2, inventoryName: "Whole Dairy Milk", unit: "ml", qtyPerServing: 200 },
      ],
    },
    {
      menuItemId: 7,
      menuItemName: "Smashed Avocado & Dukkah Toast",
      ingredients: [
        { inventoryId: 4, inventoryName: "Hass Avocado", unit: "pcs", qtyPerServing: 1 },
        { inventoryId: 5, inventoryName: "House Sourdough Loaf Slices", unit: "slices", qtyPerServing: 2 },
      ],
    },
    {
      menuItemId: 11,
      menuItemName: "Smoked Chicken & Chipotle Panini",
      ingredients: [
        { inventoryId: 6, inventoryName: "Smoked Chicken Breast", unit: "grams", qtyPerServing: 120 },
        { inventoryId: 5, inventoryName: "House Sourdough Loaf Slices", unit: "slices", qtyPerServing: 2 },
      ],
    },
  ];

  const stockMovements: StockMovement[] = [
    {
      id: 1,
      outletId: "OUT-01",
      inventoryId: 1,
      itemName: "Single-Estate Arabica Beans",
      type: "purchase",
      delta: 5000,
      reason: "Morning roastery batch #R-42",
      staffName: "Aditi Joshi",
      createdAt: hoursAgo(24),
    },
    {
      id: 2,
      outletId: "OUT-01",
      inventoryId: 4,
      itemName: "Hass Avocado",
      type: "wastage",
      delta: -2,
      reason: "Overripe bruised batch",
      staffName: "Chef Imran",
      createdAt: hoursAgo(5),
    },
  ];

  const coupons: CouponRecord[] = [
    {
      id: 1,
      code: "WELCOME10",
      description: "10% off on orders above ₹300",
      discountType: "percent",
      discountValue: 10,
      minOrderAmount: 300,
      isActive: true,
      usageCount: 14,
    },
    {
      id: 2,
      code: "CAFE100",
      description: "Flat ₹100 off on orders above ₹700",
      discountType: "flat",
      discountValue: 100,
      minOrderAmount: 700,
      isActive: true,
      usageCount: 6,
    },
  ];

  const campaigns: PromoCampaignLog[] = [
    {
      id: 1,
      title: "Weekend Pour-Over Tasting",
      message: "Show code WELCOME10 for 10% off your Saturday brunch at Roast & Ritual!",
      channel: "whatsapp",
      recipientCount: 2,
      sentAt: hoursAgo(20),
    },
  ];

  const staff: StaffAccount[] = [
    {
      id: 1,
      outletId: "OUT-01",
      name: "Shaurya Pratap (Owner)",
      email: process.env.ADMIN_EMAIL || "admin@beprompter.in",
      password: process.env.ADMIN_PASSWORD || "admin123",
      role: "owner",
      assignedSection: "All Outlets",
      isClockedIn: true,
      lastClockInAt: hoursAgo(6),
      totalShifts: 42,
    },
    {
      id: 2,
      outletId: "OUT-01",
      name: "Aditi Joshi",
      email: "manager@beprompter.in",
      password: "staff123",
      role: "manager",
      assignedSection: "Koramangala Floor",
      isClockedIn: true,
      lastClockInAt: hoursAgo(5),
      totalShifts: 31,
    },
    {
      id: 3,
      outletId: "OUT-01",
      name: "Rakesh Nair",
      email: "cashier@beprompter.in",
      password: "staff123",
      role: "cashier",
      assignedSection: "Billing Counter",
      isClockedIn: true,
      lastClockInAt: hoursAgo(5),
      totalShifts: 28,
    },
    {
      id: 4,
      outletId: "OUT-01",
      name: "Ravi Kumar",
      email: "waiter@beprompter.in",
      password: "staff123",
      role: "waiter",
      assignedSection: "Window & Main Floor (T01-T06)",
      isClockedIn: true,
      lastClockInAt: hoursAgo(4),
      totalShifts: 25,
    },
    {
      id: 5,
      outletId: "OUT-01",
      name: "Chef Imran Khan",
      email: "kitchen@beprompter.in",
      password: "staff123",
      role: "kitchen",
      assignedSection: "Hot Kitchen & Coffee Bar",
      isClockedIn: true,
      lastClockInAt: hoursAgo(6),
      totalShifts: 36,
    },
    {
      id: 6,
      outletId: "OUT-01",
      name: "Diya Menon",
      email: "reception@beprompter.in",
      password: "staff123",
      role: "reception",
      assignedSection: "Host Desk & Waitlist",
      isClockedIn: false,
      lastClockInAt: hoursAgo(24),
      totalShifts: 19,
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: 1,
      outletId: "OUT-01",
      actorName: "Aditi Joshi",
      actorRole: "manager",
      action: "RESERVATION_CONFIRMED",
      details: "Confirmed reservation for Vikram Rao (4 guests) at T09",
      createdAt: hoursAgo(2),
    },
    {
      id: 2,
      outletId: "OUT-01",
      actorName: "Rakesh Nair",
      actorRole: "cashier",
      action: "PAYMENT_SETTLED",
      details: "Settled BP-1002 via CASH",
      createdAt: hoursAgo(3),
    },
  ];

  const feedback: FeedbackRecord[] = [
    {
      id: 1,
      outletId: "OUT-01",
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
      outletId: "OUT-01",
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
    recipes,
    stockMovements,
    coupons,
    campaigns,
    staff,
    activityLogs,
    feedback,
    petpoojaLogs,
    nextIds: {
      table: tables.length + 1,
      category: categories.length + 1,
      menuItem: menuItems.length + 1,
      order: orders.length + 1,
      orderItem: nextOrderItemId,
      waiterCall: waiterCalls.length + 1,
      reservation: reservations.length + 1,
      waitlist: waitlist.length + 1,
      inventory: inventory.length + 1,
      stockMovement: stockMovements.length + 1,
      coupon: coupons.length + 1,
      campaign: campaigns.length + 1,
      staff: staff.length + 1,
      activity: activityLogs.length + 1,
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
      if (
        parsed &&
        Array.isArray(parsed.tables) &&
        Array.isArray(parsed.outlets) &&
        Array.isArray(parsed.staff)
      ) {
        globalForStore.__beprompterStore = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed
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
    // Continue in memory if filesystem is locked
  }
}

export function logActivity(input: {
  outletId?: string;
  actorName: string;
  actorRole: ActivityLog["actorRole"];
  action: string;
  details: string;
}): void {
  const store = getStore();
  store.activityLogs.push({
    id: store.nextIds.activity++,
    outletId: input.outletId || "OUT-01",
    actorName: input.actorName,
    actorRole: input.actorRole,
    action: input.action,
    details: input.details,
    createdAt: new Date().toISOString(),
  });
  persistStore(store);
}

export function getActivityLogs(outletId?: string): ActivityLog[] {
  return [...getStore().activityLogs]
    .filter((l) => !outletId || l.outletId === outletId)
    .sort((a, b) => b.id - a.id)
    .slice(0, 60);
}

/* ==================== OUTLETS (MODULE O) ==================== */

export function getOutlets(): Outlet[] {
  return [...getStore().outlets];
}

export function createOutlet(input: {
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  gstin?: string;
}): Outlet {
  const store = getStore();
  const id = `OUT-0${store.outlets.length + 1}`;
  const outlet: Outlet = {
    id,
    code: input.code.toUpperCase(),
    name: input.name,
    city: input.city,
    address: input.address,
    phone: input.phone,
    gstin: input.gstin || "",
    isActive: true,
  };
  store.outlets.push(outlet);
  persistStore(store);
  return outlet;
}

/* ==================== SETTINGS ==================== */

export function getSettings(): CafeSettings {
  return { ...getStore().settings };
}

export function updateSettings(partial: Partial<CafeSettings>): CafeSettings {
  const store = getStore();
  store.settings = { ...store.settings, ...partial };
  persistStore(store);
  return { ...store.settings };
}

/* ==================== TABLES & FLOOR (MODULE B) ==================== */

export function getTables(outletId?: string): TableInfo[] {
  return [...getStore().tables]
    .filter((t) => !outletId || t.outletId === outletId)
    .sort((a, b) => a.code.localeCompare(b.code));
}

export function getTableByCode(code: string): TableInfo | null {
  const upper = code.toUpperCase();
  return (
    getStore().tables.find((t) => t.code.toUpperCase() === upper) || null
  );
}

export function createTable(input: {
  outletId?: string;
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
    outletId: input.outletId || "OUT-01",
    code,
    name: input.name,
    zone: input.zone,
    seats: input.seats,
    status: "available",
    seatedAt: null,
    guestName: null,
    partySize: null,
    assignedWaiter: null,
    mergedWithCode: null,
  };
  store.tables.push(table);
  persistStore(store);
  return table;
}

export function updateTableStatus(
  code: string,
  status: TableStatus,
  meta?: {
    guestName?: string | null;
    partySize?: number | null;
    assignedWaiter?: string | null;
    mergedWithCode?: string | null;
  }
): TableInfo | null {
  const store = getStore();
  const table = store.tables.find(
    (t) => t.code.toUpperCase() === code.toUpperCase()
  );
  if (!table) return null;
  table.status = status;
  if (status === "occupied" && !table.seatedAt) {
    table.seatedAt = new Date().toISOString();
  }
  if (status === "available") {
    table.seatedAt = null;
    table.guestName = null;
    table.partySize = null;
    table.mergedWithCode = null;
  }
  if (meta) {
    if (meta.guestName !== undefined) table.guestName = meta.guestName;
    if (meta.partySize !== undefined) table.partySize = meta.partySize;
    if (meta.assignedWaiter !== undefined)
      table.assignedWaiter = meta.assignedWaiter;
    if (meta.mergedWithCode !== undefined)
      table.mergedWithCode = meta.mergedWithCode;
  }
  persistStore(store);
  return table;
}

export function moveTableOrders(fromCode: string, toCode: string): TableInfo {
  const store = getStore();
  const fromTable = getTableByCode(fromCode);
  const toTable = getTableByCode(toCode);
  if (!fromTable || !toTable) {
    throw new Error("Both source and destination tables must exist");
  }
  for (const order of store.orders) {
    if (
      order.tableCode.toUpperCase() === fromTable.code.toUpperCase() &&
      order.status !== "cancelled" &&
      (order.status !== "served" || order.paymentStatus !== "paid")
    ) {
      order.tableCode = toTable.code;
      order.tableName = toTable.name;
      order.updatedAt = new Date().toISOString();
    }
  }
  toTable.status = "occupied";
  toTable.seatedAt = fromTable.seatedAt || new Date().toISOString();
  toTable.guestName = fromTable.guestName;
  toTable.partySize = fromTable.partySize;
  fromTable.status = "cleaning";
  fromTable.seatedAt = null;
  fromTable.guestName = null;
  fromTable.partySize = null;
  persistStore(store);
  return toTable;
}

export function combineTables(primaryCode: string, secondaryCode: string): TableInfo {
  const store = getStore();
  const primary = getTableByCode(primaryCode);
  const secondary = getTableByCode(secondaryCode);
  if (!primary || !secondary) {
    throw new Error("Both tables must exist");
  }
  if (primary.code === secondary.code) {
    throw new Error("Cannot combine a table with itself");
  }
  primary.status = "occupied";
  if (!primary.seatedAt) primary.seatedAt = new Date().toISOString();
  primary.mergedWithCode = secondary.code;
  secondary.status = "occupied";
  secondary.mergedWithCode = primary.code;
  secondary.guestName = `Combined w/ ${primary.code}`;
  persistStore(store);
  return primary;
}

/* ==================== MENU & PRICING (MODULE I) ==================== */

export function getCategories(): MenuCategory[] {
  return [...getStore().categories].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function createCategory(input: {
  name: string;
  station: KitchenStation;
}): MenuCategory {
  const store = getStore();
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const cat: MenuCategory = {
    id: store.nextIds.category++,
    slug: slug || `cat-${store.nextIds.category}`,
    name: input.name.trim(),
    station: input.station,
    sortOrder: store.categories.length + 1,
  };
  store.categories.push(cat);
  persistStore(store);
  return cat;
}

export function getMenuItems(outletId?: string): MenuItem[] {
  const store = getStore();
  const catOrder = new Map(store.categories.map((c) => [c.id, c.sortOrder]));
  return [...store.menuItems]
    .map((item) => {
      if (outletId && item.outletPrices && item.outletPrices[outletId] != null) {
        return { ...item, price: item.outletPrices[outletId] };
      }
      return item;
    })
    .sort((a, b) => {
      const ca = catOrder.get(a.categoryId) || 99;
      const cb = catOrder.get(b.categoryId) || 99;
      if (ca !== cb) return ca - cb;
      if (a.isBestseller !== b.isBestseller) return a.isBestseller ? -1 : 1;
      return a.id - b.id;
    });
}

export function getMenuItemById(id: number, outletId?: string): MenuItem | null {
  const item = getStore().menuItems.find((m) => m.id === id) || null;
  if (!item) return null;
  if (outletId && item.outletPrices && item.outletPrices[outletId] != null) {
    return { ...item, price: item.outletPrices[outletId] };
  }
  return item;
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

export function updateMenuItem(
  id: number,
  patch: Partial<{
    name: string;
    description: string;
    price: number;
    station: KitchenStation;
    isAvailable: boolean;
    outletIdForPrice: string;
    outletPrice: number;
  }>
): MenuItem | null {
  const store = getStore();
  const item = store.menuItems.find((m) => m.id === id);
  if (!item) return null;
  if (patch.name !== undefined) item.name = patch.name;
  if (patch.description !== undefined) item.description = patch.description;
  if (patch.price !== undefined) item.price = patch.price;
  if (patch.station !== undefined) item.station = patch.station;
  if (patch.isAvailable !== undefined) item.isAvailable = patch.isAvailable;
  if (patch.outletIdForPrice && typeof patch.outletPrice === "number") {
    item.outletPrices = {
      ...(item.outletPrices || {}),
      [patch.outletIdForPrice]: patch.outletPrice,
    };
  }
  persistStore(store);
  return item;
}

export function createMenuItem(input: {
  categoryId: number;
  petpoojaItemId: string;
  name: string;
  description: string;
  price: number;
  station?: KitchenStation;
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
    station: input.station || cat?.station || "hot_kitchen",
    petpoojaItemId:
      input.petpoojaItemId || `PP-${Math.floor(600 + Math.random() * 399)}`,
    name: input.name,
    description: input.description,
    price: input.price,
    outletPrices: { "OUT-01": input.price, "OUT-02": input.price },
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

/* ==================== ORDERS, POS, SPLIT & PAYMENTS (MODULES A, G, H, N) ==================== */

function recalculateOrderTotals(order: OrderRecord): void {
  const settings = getStore().settings;
  const subtotal = order.items.reduce((s, l) => s + l.lineTotal, 0);
  order.subtotal = Math.round(subtotal * 100) / 100;
  const taxable = Math.max(0, order.subtotal - order.discountAmount);
  const halfGst = settings.gstRate / 2 / 100;
  order.cgstAmount = Math.round(taxable * halfGst * 100) / 100;
  order.sgstAmount = Math.round(taxable * halfGst * 100) / 100;
  order.serviceChargeAmount =
    order.orderType === "dine_in"
      ? Math.round(taxable * (settings.serviceChargeRate / 100) * 100) / 100
      : 0;
  order.totalAmount = Math.round(
    taxable + order.cgstAmount + order.sgstAmount + order.serviceChargeAmount
  );
  if (order.paidAmount >= order.totalAmount && order.totalAmount > 0) {
    order.paymentStatus = "paid";
  } else if (order.paidAmount > 0 && order.paidAmount < order.totalAmount) {
    order.paymentStatus = "partial";
  }
}

export function getOrders(filters?: {
  outletId?: string;
  tableCode?: string;
  activeOnly?: boolean;
  orderType?: OrderType;
}): OrderRecord[] {
  const store = getStore();
  return [...store.orders]
    .filter((o) => {
      if (filters?.outletId && o.outletId !== filters.outletId) return false;
      if (
        filters?.tableCode &&
        o.tableCode.toUpperCase() !== filters.tableCode.toUpperCase()
      ) {
        return false;
      }
      if (filters?.orderType && o.orderType !== filters.orderType) return false;
      if (filters?.activeOnly) {
        return (
          o.status !== "cancelled" &&
          (o.status !== "served" ||
            (o.paymentStatus !== "paid" && o.paymentStatus !== "refunded"))
        );
      }
      return true;
    })
    .sort((a, b) => b.id - a.id)
    .slice(0, 150);
}

export function getOrderById(id: number): OrderRecord | null {
  return getStore().orders.find((o) => o.id === id) || null;
}

export function getOrderByNumber(orderNumber: string): OrderRecord | null {
  return (
    getStore().orders.find((o) => o.orderNumber === orderNumber) || null
  );
}

function deductInventoryForItems(
  outletId: string,
  items: { menuItemId: number; quantity: number }[]
): void {
  const store = getStore();
  for (const line of items) {
    const recipe = store.recipes.find((r) => r.menuItemId === line.menuItemId);
    if (!recipe) continue;
    for (const ing of recipe.ingredients) {
      const inv = store.inventory.find(
        (i) => i.id === ing.inventoryId && i.outletId === outletId
      );
      if (!inv) continue;
      const used = ing.qtyPerServing * line.quantity;
      inv.quantity = Math.max(0, Math.round((inv.quantity - used) * 100) / 100);
      store.stockMovements.push({
        id: store.nextIds.stockMovement++,
        outletId,
        inventoryId: inv.id,
        itemName: inv.name,
        type: "usage",
        delta: -used,
        reason: `Auto-deducted for ${recipe.menuItemName} ×${line.quantity}`,
        staffName: "System Recipe Engine",
        createdAt: new Date().toISOString(),
      });
    }
  }
}

export function createOrder(input: {
  outletId?: string;
  tableCode?: string;
  orderType?: OrderType;
  deliveryAddress?: string;
  deliveryChannel?: "direct" | "zomato" | "swiggy";
  customerName?: string;
  customerPhone?: string;
  redeemPoints?: number;
  couponCode?: string;
  manualDiscount?: number;
  discountReason?: string;
  paymentMethod?: "upi" | "cash" | "card";
  items: {
    menuItemId: number;
    quantity: number;
    selectedCustomizations: SelectedCustomization[];
    specialInstructions?: string;
  }[];
}): OrderRecord {
  const store = getStore();
  const orderType: OrderType = input.orderType || "dine_in";
  const outletId = input.outletId || "OUT-01";

  let resolvedTableCode = "TAKEAWAY";
  let resolvedTableName = "Takeaway";
  let resolvedOutletId = outletId;

  if (orderType === "dine_in") {
    const table = getTableByCode(input.tableCode || "");
    if (!table) {
      throw new Error(`Unknown table: ${input.tableCode}`);
    }
    resolvedTableCode = table.code;
    resolvedTableName = table.name;
    resolvedOutletId = table.outletId;
  } else if (orderType === "delivery") {
    resolvedTableCode = "DELIVERY";
    resolvedTableName =
      input.deliveryChannel && input.deliveryChannel !== "direct"
        ? `Delivery (${input.deliveryChannel})`
        : "Delivery";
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
    const menuItem = getMenuItemById(line.menuItemId, resolvedOutletId);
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
      station: menuItem.station,
      unitPrice,
      quantity: qty,
      selectedCustomizations: line.selectedCustomizations || [],
      specialInstructions: (line.specialInstructions || "").trim(),
      lineTotal,
    };
  });

  // Loyalty redemption
  let pointsRedeemed = 0;
  let discountAmount = 0;
  let discountReason = input.discountReason || null;
  let appliedCouponCode: string | null = null;

  if (cleanPhone.length === 10 && input.redeemPoints && input.redeemPoints > 0) {
    const profile = getCustomerByPhone(cleanPhone);
    if (profile && profile.loyaltyPoints > 0) {
      const maxRedeemable = Math.floor(subtotal * 0.25);
      pointsRedeemed = Math.min(
        profile.loyaltyPoints,
        Math.floor(input.redeemPoints),
        maxRedeemable
      );
      discountAmount += pointsRedeemed;
      discountReason = discountReason || "Loyalty points redeemed";
    }
  }

  // Coupon validation
  if (input.couponCode) {
    const coupon = store.coupons.find(
      (c) =>
        c.code.toUpperCase() === input.couponCode!.trim().toUpperCase() &&
        c.isActive
    );
    if (!coupon) {
      throw new Error(`Invalid or expired coupon: ${input.couponCode}`);
    }
    if (subtotal < coupon.minOrderAmount) {
      throw new Error(
        `Coupon ${coupon.code} requires minimum order ₹${coupon.minOrderAmount}`
      );
    }
    const couponDiscount =
      coupon.discountType === "percent"
        ? Math.round((subtotal * coupon.discountValue) / 100)
        : coupon.discountValue;
    discountAmount += couponDiscount;
    appliedCouponCode = coupon.code;
    coupon.usageCount += 1;
    discountReason = `Coupon ${coupon.code}`;
  }

  // Staff manual controlled discount
  if (input.manualDiscount && input.manualDiscount > 0) {
    discountAmount += Math.min(subtotal, Math.round(input.manualDiscount));
    discountReason = input.discountReason || "Manager discount";
  }

  discountAmount = Math.min(subtotal, discountAmount);

  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const halfGstRate = settings.gstRate / 2 / 100;
  const cgstAmount = Math.round(taxableSubtotal * halfGstRate * 100) / 100;
  const sgstAmount = Math.round(taxableSubtotal * halfGstRate * 100) / 100;
  const serviceChargeAmount =
    orderType === "dine_in"
      ? Math.round(taxableSubtotal * (settings.serviceChargeRate / 100) * 100) /
        100
      : 0;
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
        : input.paymentMethod === "card"
          ? "card"
          : null;
  const initialPaymentStatus: PaymentStatus =
    input.paymentMethod === "upi"
      ? "upi_pending"
      : input.paymentMethod === "cash"
        ? "pending_cash"
        : "unpaid";

  const order: OrderRecord = {
    id: orderId,
    outletId: resolvedOutletId,
    orderNumber,
    orderType,
    dispatchStatus: orderType === "dine_in" ? null : "pending",
    deliveryAddress: (input.deliveryAddress || "").trim(),
    deliveryChannel: input.deliveryChannel || "direct",
    tableCode: resolvedTableCode,
    tableName: resolvedTableName,
    customerName,
    customerPhone: cleanPhone,
    status: "new",
    paymentStatus: initialPaymentStatus,
    paymentMethod: initialPaymentMethod,
    paidAmount: 0,
    refundedAmount: 0,
    refundReason: null,
    paymentEntries: [],
    subtotal,
    cgstAmount,
    sgstAmount,
    serviceChargeAmount,
    discountAmount,
    discountReason,
    couponCode: appliedCouponCode,
    cancelReason: null,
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

  // Auto-deduct inventory based on configured recipes
  deductInventoryForItems(resolvedOutletId, input.items);

  if (orderType === "dine_in") {
    updateTableStatus(resolvedTableCode, "occupied", {
      guestName: customerName,
    });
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
        optedInPromo: true,
        lastVisitAt: now,
      });
    }
  }

  persistStore(store);
  return order;
}

export function editOrderItems(
  orderId: number,
  input: {
    addItem?: { menuItemId: number; quantity: number; specialInstructions?: string };
    updateItemQty?: { orderItemId: number; quantity: number };
    discountAmount?: number;
    discountReason?: string;
  }
): OrderRecord | null {
  const store = getStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) return null;

  if (input.addItem) {
    const menuItem = getMenuItemById(input.addItem.menuItemId, order.outletId);
    if (!menuItem) throw new Error("Menu item not found");
    const qty = Math.max(1, input.addItem.quantity);
    order.items.push({
      id: store.nextIds.orderItem++,
      orderId: order.id,
      menuItemId: menuItem.id,
      itemName: menuItem.name,
      station: menuItem.station,
      unitPrice: menuItem.price,
      quantity: qty,
      selectedCustomizations: [],
      specialInstructions: input.addItem.specialInstructions || "",
      lineTotal: menuItem.price * qty,
    });
    deductInventoryForItems(order.outletId, [
      { menuItemId: menuItem.id, quantity: qty },
    ]);
  }

  if (input.updateItemQty) {
    const line = order.items.find((l) => l.id === input.updateItemQty!.orderItemId);
    if (line) {
      if (input.updateItemQty.quantity <= 0) {
        order.items = order.items.filter((l) => l.id !== line.id);
      } else {
        line.quantity = input.updateItemQty.quantity;
        line.lineTotal = line.unitPrice * line.quantity;
      }
    }
  }

  if (typeof input.discountAmount === "number") {
    order.discountAmount = Math.max(0, input.discountAmount);
    order.discountReason = input.discountReason || "POS discount";
  }

  recalculateOrderTotals(order);
  order.updatedAt = new Date().toISOString();
  persistStore(store);
  return order;
}

export function updateOrderStatus(
  id: number,
  status: OrderStatus,
  cancelReason?: string
): OrderRecord | null {
  const store = getStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order) return null;
  order.status = status;
  if (status === "cancelled" && cancelReason) {
    order.cancelReason = cancelReason;
  }
  order.updatedAt = new Date().toISOString();
  if (status === "served" && order.paymentStatus === "paid" && order.orderType === "dine_in") {
    maybeReleaseTable(order.tableCode);
  }
  if (status === "cancelled" && order.orderType === "dine_in") {
    maybeReleaseTable(order.tableCode);
  }
  persistStore(store);
  return order;
}

export function updateOrderDispatch(
  id: number,
  dispatchStatus: DispatchStatus
): OrderRecord | null {
  const store = getStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order) return null;
  order.dispatchStatus = dispatchStatus;
  if (dispatchStatus === "delivered") {
    order.status = "served";
  }
  order.updatedAt = new Date().toISOString();
  persistStore(store);
  return order;
}

export function recordPartialOrFullPayment(
  id: number,
  input: {
    method: "upi" | "cash" | "card";
    amount?: number;
    note?: string;
    attemptStatus?: "success" | "failed";
  }
): OrderRecord | null {
  const store = getStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order) return null;

  const remaining = Math.max(0, order.totalAmount - order.paidAmount);
  const amt =
    typeof input.amount === "number" && input.amount > 0
      ? Math.min(remaining || order.totalAmount, Math.round(input.amount))
      : remaining || order.totalAmount;

  const entryStatus = input.attemptStatus || "success";
  order.paymentEntries.push({
    id: `pay-${order.id}-${order.paymentEntries.length + 1}`,
    method: input.method,
    amount: amt,
    status: entryStatus,
    note: input.note || `${input.method.toUpperCase()} payment`,
    createdAt: new Date().toISOString(),
  });

  if (entryStatus === "success") {
    order.paidAmount = Math.min(order.totalAmount, order.paidAmount + amt);
    const methods = new Set(
      order.paymentEntries
        .filter((e) => e.status === "success")
        .map((e) => e.method)
    );
    order.paymentMethod = methods.size > 1 ? "mixed" : input.method;
    order.paymentStatus =
      order.paidAmount >= order.totalAmount ? "paid" : "partial";

    if (order.paymentStatus === "paid" && order.orderType === "dine_in") {
      maybeReleaseTable(order.tableCode);
    }
  }

  order.updatedAt = new Date().toISOString();
  persistStore(store);
  return order;
}

export function refundOrderPayment(
  id: number,
  input: { amount: number; reason: string }
): OrderRecord | null {
  const store = getStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order) return null;
  const refundAmt = Math.min(order.paidAmount, Math.max(1, Math.round(input.amount)));
  order.refundedAmount += refundAmt;
  order.refundReason = input.reason;
  order.paidAmount = Math.max(0, order.paidAmount - refundAmt);
  order.paymentEntries.push({
    id: `ref-${order.id}-${order.paymentEntries.length + 1}`,
    method: order.paymentMethod === "cash" ? "cash" : "upi",
    amount: refundAmt,
    status: "refunded",
    note: `Refund: ${input.reason}`,
    createdAt: new Date().toISOString(),
  });
  order.paymentStatus = order.paidAmount === 0 ? "refunded" : "partial";
  order.updatedAt = new Date().toISOString();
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
  if (input.paymentStatus === "paid") {
    const remaining = Math.max(0, order.totalAmount - order.paidAmount);
    if (remaining > 0) {
      order.paymentEntries.push({
        id: `pay-${order.id}-${order.paymentEntries.length + 1}`,
        method:
          input.paymentMethod === "cash"
            ? "cash"
            : input.paymentMethod === "card"
              ? "card"
              : "upi",
        amount: remaining,
        status: "success",
        note: "Settled",
        createdAt: new Date().toISOString(),
      });
    }
    order.paidAmount = order.totalAmount;
  }
  order.updatedAt = new Date().toISOString();

  if (
    order.orderType === "dine_in" &&
    (input.paymentStatus === "pending_cash" ||
      input.paymentStatus === "upi_pending")
  ) {
    updateTableStatus(order.tableCode, "bill_requested");
  } else if (input.paymentStatus === "paid" && order.orderType === "dine_in") {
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
      ((o.paymentStatus !== "paid" && o.paymentStatus !== "refunded") ||
        o.status === "new" ||
        o.status === "preparing" ||
        o.status === "ready")
  );
  if (!hasOpenOrders) {
    const t = store.tables.find(
      (x) => x.code.toUpperCase() === tableCode.toUpperCase()
    );
    if (t) {
      t.status = "available";
      t.seatedAt = null;
      t.guestName = null;
      t.partySize = null;
    }
  }
}

/* ==================== WAITER CALLS ==================== */

export function getWaiterCalls(
  activeOnly = false,
  outletId?: string
): WaiterCallRecord[] {
  return [...getStore().waiterCalls]
    .filter((w) => (!outletId || w.outletId === outletId))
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
    outletId: table.outletId,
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

/* ==================== RESERVATIONS (MODULE E) ==================== */

export function getReservations(outletId?: string): ReservationRecord[] {
  return [...getStore().reservations]
    .filter((r) => !outletId || r.outletId === outletId)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

export function createReservation(input: {
  outletId?: string;
  guestName: string;
  phone: string;
  partySize: number;
  date: string;
  time: string;
  tableCode?: string | null;
  notes?: string;
}): ReservationRecord {
  const store = getStore();
  const outletId = input.outletId || "OUT-01";
  const rec: ReservationRecord = {
    id: store.nextIds.reservation++,
    outletId,
    guestName: input.guestName.trim(),
    phone: input.phone.trim(),
    partySize: Math.max(1, input.partySize),
    date: input.date,
    time: input.time,
    tableCode: input.tableCode || null,
    notes: (input.notes || "").trim(),
    status: "confirmed",
    reminderSent: false,
    createdAt: new Date().toISOString(),
  };
  store.reservations.push(rec);
  if (rec.tableCode) {
    updateTableStatus(rec.tableCode, "reserved", {
      guestName: `${rec.guestName} (${rec.time})`,
      partySize: rec.partySize,
    });
  }
  persistStore(store);
  return rec;
}

export function updateReservation(
  id: number,
  patch: Partial<
    Pick<
      ReservationRecord,
      "status" | "date" | "time" | "tableCode" | "reminderSent" | "notes"
    >
  >
): ReservationRecord | null {
  const store = getStore();
  const rec = store.reservations.find((r) => r.id === id);
  if (!rec) return null;
  if (patch.date !== undefined) rec.date = patch.date;
  if (patch.time !== undefined) rec.time = patch.time;
  if (patch.tableCode !== undefined) rec.tableCode = patch.tableCode;
  if (patch.reminderSent !== undefined) rec.reminderSent = patch.reminderSent;
  if (patch.notes !== undefined) rec.notes = patch.notes;
  if (patch.status !== undefined) {
    rec.status = patch.status;
    if (rec.tableCode) {
      if (patch.status === "seated") {
        updateTableStatus(rec.tableCode, "occupied", {
          guestName: rec.guestName,
          partySize: rec.partySize,
        });
      } else if (patch.status === "cancelled" || patch.status === "no_show") {
        updateTableStatus(rec.tableCode, "available");
      }
    }
  }
  persistStore(store);
  return rec;
}

/* ==================== WAITING LIST & QUEUE (MODULE F) ==================== */

export function getWaitlist(outletId?: string): WaitlistEntry[] {
  return [...getStore().waitlist]
    .filter((w) => !outletId || w.outletId === outletId)
    .sort((a, b) => a.id - b.id);
}

export function createWaitlistEntry(input: {
  outletId?: string;
  guestName: string;
  phone: string;
  partySize: number;
  estimatedWaitMins?: number;
}): WaitlistEntry {
  const store = getStore();
  const waitingCount = store.waitlist.filter((w) => w.status === "waiting").length;
  const entry: WaitlistEntry = {
    id: store.nextIds.waitlist++,
    outletId: input.outletId || "OUT-01",
    guestName: input.guestName.trim(),
    phone: input.phone.trim(),
    partySize: Math.max(1, input.partySize),
    estimatedWaitMins: input.estimatedWaitMins || (waitingCount + 1) * 10,
    status: "waiting",
    tableCode: null,
    createdAt: new Date().toISOString(),
  };
  store.waitlist.push(entry);
  persistStore(store);
  return entry;
}

export function updateWaitlistEntry(
  id: number,
  patch: {
    status: WaitlistEntry["status"];
    tableCode?: string | null;
  }
): WaitlistEntry | null {
  const store = getStore();
  const entry = store.waitlist.find((w) => w.id === id);
  if (!entry) return null;
  entry.status = patch.status;
  if (patch.tableCode) {
    entry.tableCode = patch.tableCode;
  }
  if (patch.status === "seated" && entry.tableCode) {
    updateTableStatus(entry.tableCode, "occupied", {
      guestName: entry.guestName,
      partySize: entry.partySize,
    });
  }
  persistStore(store);
  return entry;
}

/* ==================== INVENTORY & RECIPES (MODULE J) ==================== */

export function getInventory(outletId?: string): InventoryItem[] {
  return [...getStore().inventory].filter(
    (i) => !outletId || i.outletId === outletId
  );
}

export function getRecipes(): RecipeMapping[] {
  return [...getStore().recipes];
}

export function getStockMovements(outletId?: string): StockMovement[] {
  return [...getStore().stockMovements]
    .filter((m) => !outletId || m.outletId === outletId)
    .sort((a, b) => b.id - a.id)
    .slice(0, 60);
}

export function createInventoryItem(input: {
  outletId?: string;
  name: string;
  sku: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  costPerUnit: number;
  supplierName: string;
}): InventoryItem {
  const store = getStore();
  const item: InventoryItem = {
    id: store.nextIds.inventory++,
    outletId: input.outletId || "OUT-01",
    name: input.name.trim(),
    sku: input.sku.trim().toUpperCase(),
    unit: input.unit.trim(),
    quantity: input.quantity,
    minThreshold: input.minThreshold,
    costPerUnit: input.costPerUnit,
    supplierName: input.supplierName.trim(),
    lastRestockedAt: new Date().toISOString(),
  };
  store.inventory.push(item);
  persistStore(store);
  return item;
}

export function adjustInventoryStock(input: {
  inventoryId: number;
  type: "purchase" | "wastage" | "adjustment";
  delta: number;
  reason: string;
  staffName: string;
}): InventoryItem {
  const store = getStore();
  const item = store.inventory.find((i) => i.id === input.inventoryId);
  if (!item) throw new Error("Inventory item not found");
  const signedDelta =
    input.type === "wastage" ? -Math.abs(input.delta) : input.delta;
  item.quantity = Math.max(0, Math.round((item.quantity + signedDelta) * 100) / 100);
  if (input.type === "purchase" && signedDelta > 0) {
    item.lastRestockedAt = new Date().toISOString();
  }
  store.stockMovements.push({
    id: store.nextIds.stockMovement++,
    outletId: item.outletId,
    inventoryId: item.id,
    itemName: item.name,
    type: input.type,
    delta: signedDelta,
    reason: input.reason,
    staffName: input.staffName,
    createdAt: new Date().toISOString(),
  });
  persistStore(store);
  return item;
}

export function upsertRecipe(input: {
  menuItemId: number;
  inventoryId: number;
  qtyPerServing: number;
}): RecipeMapping {
  const store = getStore();
  const menu = getMenuItemById(input.menuItemId);
  const inv = store.inventory.find((i) => i.id === input.inventoryId);
  if (!menu || !inv) throw new Error("Invalid menu item or ingredient");

  let recipe = store.recipes.find((r) => r.menuItemId === input.menuItemId);
  if (!recipe) {
    recipe = {
      menuItemId: menu.id,
      menuItemName: menu.name,
      ingredients: [],
    };
    store.recipes.push(recipe);
  }
  const existing = recipe.ingredients.find(
    (ing) => ing.inventoryId === inv.id
  );
  if (existing) {
    existing.qtyPerServing = input.qtyPerServing;
  } else {
    recipe.ingredients.push({
      inventoryId: inv.id,
      inventoryName: inv.name,
      unit: inv.unit,
      qtyPerServing: input.qtyPerServing,
    });
  }
  persistStore(store);
  return recipe;
}

/* ==================== CRM, COUPONS & CAMPAIGNS (MODULE K) ==================== */

export function getCustomerByPhone(phone: string): CustomerProfile | null {
  const clean = phone.replace(/\D/g, "").slice(-10);
  if (!clean) return null;
  return getStore().customers.find((c) => c.phone === clean) || null;
}

export function getCustomers(): CustomerProfile[] {
  return [...getStore().customers]
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 100);
}

export function getCoupons(): CouponRecord[] {
  return [...getStore().coupons];
}

export function createCoupon(input: {
  code: string;
  description: string;
  discountType: "percent" | "flat";
  discountValue: number;
  minOrderAmount: number;
}): CouponRecord {
  const store = getStore();
  const code = input.code.trim().toUpperCase();
  if (store.coupons.some((c) => c.code === code)) {
    throw new Error(`Coupon ${code} already exists`);
  }
  const coupon: CouponRecord = {
    id: store.nextIds.coupon++,
    code,
    description: input.description.trim(),
    discountType: input.discountType,
    discountValue: input.discountValue,
    minOrderAmount: input.minOrderAmount,
    isActive: true,
    usageCount: 0,
  };
  store.coupons.push(coupon);
  persistStore(store);
  return coupon;
}

export function toggleCoupon(id: number, isActive: boolean): CouponRecord | null {
  const store = getStore();
  const coupon = store.coupons.find((c) => c.id === id);
  if (!coupon) return null;
  coupon.isActive = isActive;
  persistStore(store);
  return coupon;
}

export function getCampaigns(): PromoCampaignLog[] {
  return [...getStore().campaigns].sort((a, b) => b.id - a.id);
}

export function sendPromoCampaign(input: {
  title: string;
  message: string;
  channel: "whatsapp" | "sms";
}): PromoCampaignLog {
  const store = getStore();
  const optedInCount = store.customers.filter((c) => c.optedInPromo).length;
  const campaign: PromoCampaignLog = {
    id: store.nextIds.campaign++,
    title: input.title.trim(),
    message: input.message.trim(),
    channel: input.channel,
    recipientCount: optedInCount,
    sentAt: new Date().toISOString(),
  };
  store.campaigns.push(campaign);
  persistStore(store);
  return campaign;
}

/* ==================== STAFF, ROLES & SHIFTS (MODULE L) ==================== */

export function getStaff(outletId?: string): Omit<StaffAccount, "password">[] {
  return [...getStore().staff]
    .filter((s) => !outletId || s.outletId === outletId || s.role === "owner")
    .map((s) => ({
      id: s.id,
      outletId: s.outletId,
      name: s.name,
      email: s.email,
      role: s.role,
      assignedSection: s.assignedSection,
      isClockedIn: s.isClockedIn,
      lastClockInAt: s.lastClockInAt,
      totalShifts: s.totalShifts,
    }));
}

export function authenticateStaff(
  email: string,
  password: string
): StaffAccount | null {
  const normalized = email.trim().toLowerCase();
  const match = getStore().staff.find(
    (s) => s.email.trim().toLowerCase() === normalized && s.password === password
  );
  return match || null;
}

export function createStaffAccount(input: {
  outletId: string;
  name: string;
  email: string;
  password: string;
  role: StaffRole;
  assignedSection: string;
}): Omit<StaffAccount, "password"> {
  const store = getStore();
  const email = input.email.trim().toLowerCase();
  if (store.staff.some((s) => s.email.toLowerCase() === email)) {
    throw new Error(`Staff email ${email} already exists`);
  }
  const account: StaffAccount = {
    id: store.nextIds.staff++,
    outletId: input.outletId || "OUT-01",
    name: input.name.trim(),
    email,
    password: input.password || "staff123",
    role: input.role,
    assignedSection: input.assignedSection.trim() || "General",
    isClockedIn: false,
    lastClockInAt: null,
    totalShifts: 0,
  };
  store.staff.push(account);
  persistStore(store);
  return {
    id: account.id,
    outletId: account.outletId,
    name: account.name,
    email: account.email,
    role: account.role,
    assignedSection: account.assignedSection,
    isClockedIn: account.isClockedIn,
    lastClockInAt: account.lastClockInAt,
    totalShifts: account.totalShifts,
  };
}

export function updateStaffMember(
  id: number,
  patch: Partial<{
    role: StaffRole;
    assignedSection: string;
    toggleShift: boolean;
  }>
): Omit<StaffAccount, "password"> | null {
  const store = getStore();
  const member = store.staff.find((s) => s.id === id);
  if (!member) return null;
  if (patch.role) member.role = patch.role;
  if (patch.assignedSection !== undefined) {
    member.assignedSection = patch.assignedSection;
  }
  if (patch.toggleShift) {
    member.isClockedIn = !member.isClockedIn;
    if (member.isClockedIn) {
      member.lastClockInAt = new Date().toISOString();
      member.totalShifts += 1;
    }
  }
  persistStore(store);
  return {
    id: member.id,
    outletId: member.outletId,
    name: member.name,
    email: member.email,
    role: member.role,
    assignedSection: member.assignedSection,
    isClockedIn: member.isClockedIn,
    lastClockInAt: member.lastClockInAt,
    totalShifts: member.totalShifts,
  };
}

/* ==================== FEEDBACK & PETPOOJA LOGS ==================== */

export function getFeedback(outletId?: string): FeedbackRecord[] {
  return [...getStore().feedback]
    .filter((f) => !outletId || f.outletId === outletId)
    .sort((a, b) => b.id - a.id)
    .slice(0, 30);
}

export function createFeedback(input: {
  outletId?: string;
  orderId?: number | null;
  tableCode: string;
  customerName?: string;
  customerPhone?: string;
  rating: number;
  comment?: string;
}): FeedbackRecord {
  const store = getStore();
  const table = getTableByCode(input.tableCode);
  const entry: FeedbackRecord = {
    id: store.nextIds.feedback++,
    outletId: input.outletId || table?.outletId || "OUT-01",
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

/* ==================== OWNER REPORTS & ANALYTICS (MODULE M & O) ==================== */

export function getAnalyticsSummary(outletId?: string): AnalyticsSummary {
  const store = getStore();
  const scopedOrders = store.orders.filter(
    (o) => !outletId || o.outletId === outletId
  );
  const nonCancelled = scopedOrders.filter((o) => o.status !== "cancelled");
  const todayRevenue = nonCancelled.reduce((s, o) => s + o.totalAmount, 0);
  const todayOrders = nonCancelled.length;
  const avgOrderValue =
    todayOrders > 0 ? Math.round(todayRevenue / todayOrders) : 0;

  const scopedTables = store.tables.filter(
    (t) => !outletId || t.outletId === outletId
  );
  const activeTablesCount = scopedTables.filter(
    (t) => t.status !== "available"
  ).length;
  const openWaiterCallsCount = store.waiterCalls.filter(
    (w) => (!outletId || w.outletId === outletId) && w.status !== "resolved"
  ).length;

  const petpoojaSyncedOrders = nonCancelled.filter(
    (o) => o.petpoojaSyncStatus === "synced"
  ).length;
  const petpoojaPendingOrFailed = nonCancelled.filter(
    (o) =>
      o.petpoojaSyncStatus === "pending" || o.petpoojaSyncStatus === "failed"
  ).length;

  const scopedFeedback = store.feedback.filter(
    (f) => !outletId || f.outletId === outletId
  );
  const avgRating =
    scopedFeedback.length > 0
      ? Math.round(
          (scopedFeedback.reduce((s, f) => s + f.rating, 0) /
            scopedFeedback.length) *
            10
        ) / 10
      : 5.0;

  const totalDiscounts = Math.round(
    nonCancelled.reduce((s, o) => s + o.discountAmount, 0)
  );
  const totalRefunds = Math.round(
    scopedOrders.reduce((s, o) => s + o.refundedAmount, 0)
  );

  const scopedInventory = store.inventory.filter(
    (i) => !outletId || i.outletId === outletId
  );
  const lowStockCount = scopedInventory.filter(
    (i) => i.quantity <= i.minThreshold
  ).length;
  const wastageEventsCount = store.stockMovements.filter(
    (m) => (!outletId || m.outletId === outletId) && m.type === "wastage"
  ).length;

  const dineInOrders = nonCancelled.filter((o) => o.orderType === "dine_in").length;
  const takeawayOrders = nonCancelled.filter(
    (o) => o.orderType === "takeaway"
  ).length;
  const deliveryOrders = nonCancelled.filter(
    (o) => o.orderType === "delivery"
  ).length;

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

  const outletComparison = store.outlets.map((outlet) => {
    const oOrders = store.orders.filter(
      (o) => o.outletId === outlet.id && o.status !== "cancelled"
    );
    const rev = Math.round(oOrders.reduce((s, o) => s + o.totalAmount, 0));
    const actTables = store.tables.filter(
      (t) => t.outletId === outlet.id && t.status !== "available"
    ).length;
    return {
      outletId: outlet.id,
      outletName: outlet.name,
      revenue: rev,
      orders: oOrders.length,
      avgOrderValue: oOrders.length > 0 ? Math.round(rev / oOrders.length) : 0,
      activeTables: actTables,
    };
  });

  return {
    todayRevenue: Math.round(todayRevenue),
    todayOrders,
    avgOrderValue,
    activeTablesCount,
    openWaiterCallsCount,
    petpoojaSyncedOrders,
    petpoojaPendingOrFailed,
    avgRating,
    totalDiscounts,
    totalRefunds,
    lowStockCount,
    wastageEventsCount,
    dineInOrders,
    takeawayOrders,
    deliveryOrders,
    peakHours,
    topItems,
    paymentBreakdown,
    outletComparison,
  };
}
