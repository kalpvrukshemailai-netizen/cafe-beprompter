export type OrderStatus = "new" | "preparing" | "ready" | "served" | "cancelled";

export type OrderType = "dine_in" | "takeaway" | "delivery";

export type DispatchStatus =
  | "pending"
  | "packed"
  | "out_for_delivery"
  | "delivered";

export type PaymentStatus =
  | "unpaid"
  | "pending_cash"
  | "upi_pending"
  | "partial"
  | "paid"
  | "refunded";

export type PaymentMethod = "upi" | "cash" | "card" | "mixed" | null;

export type PetpoojaSyncStatus = "pending" | "synced" | "failed" | "manual";

export type KitchenStation = "coffee_bar" | "hot_kitchen" | "bakery_cold";

export type StaffRole =
  | "owner"
  | "manager"
  | "cashier"
  | "waiter"
  | "kitchen"
  | "reception";

export type WaiterRequestType =
  | "waiter"
  | "water"
  | "bill_help"
  | "cutlery"
  | "assistance";

export type WaiterCallStatus = "open" | "acknowledged" | "resolved";

export interface Outlet {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  gstin: string;
  isActive: boolean;
}

export interface CustomizationOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface CustomizationGroup {
  id: string;
  name: string;
  required: boolean;
  multiSelect: boolean;
  options: CustomizationOption[];
}

export interface SelectedCustomization {
  groupName: string;
  optionLabel: string;
  priceDelta: number;
}

export interface CafeTenantInfo {
  id: string;
  slug: string;
  name: string;
  plan: string;
  isActive: boolean;
}

export interface CafeSettings {
  cafeId?: string;
  cafeSlug?: string;
  plan?: string;
  cafeName: string;
  tagline: string;
  poweredBy: string;
  logoUrl?: string;
  gstRate: number;
  serviceChargeRate: number;
  upiVpa: string;
  upiMerchantName: string;
  loyaltyPointsPer100: number;
  petpoojaMode: "sandbox" | "official_api";
  petpoojaRestaurantId: string;
  petpoojaApiBaseUrl: string;
  petpoojaConnected: boolean;
  petpoojaLastSyncAt: string | null;
}

export type TableStatus =
  | "available"
  | "occupied"
  | "reserved"
  | "cleaning"
  | "bill_requested";

export interface TableInfo {
  id: number;
  outletId: string;
  code: string;
  name: string;
  zone: string;
  seats: number;
  status: TableStatus;
  seatedAt: string | null;
  guestName: string | null;
  partySize: number | null;
  assignedWaiter: string | null;
  mergedWithCode: string | null;
}

export interface MenuCategory {
  id: number;
  slug: string;
  name: string;
  station: KitchenStation;
  sortOrder: number;
}

export interface MenuItem {
  id: number;
  categoryId: number;
  categoryName: string;
  station: KitchenStation;
  itemNumber: string;
  petpoojaItemId: string;
  name: string;
  description: string;
  price: number;
  outletPrices?: Record<string, number>;
  imageUrl: string;
  isVeg: boolean;
  isAvailable: boolean;
  isBestseller: boolean;
  isCombo?: boolean;
  comboSummary?: string;
  prepTimeMins: number;
  customizations: CustomizationGroup[];
}

export interface OrderItemRecord {
  id: number;
  orderId: number;
  menuItemId: number;
  itemNumber?: string;
  itemName: string;
  station: KitchenStation;
  unitPrice: number;
  quantity: number;
  selectedCustomizations: SelectedCustomization[];
  specialInstructions: string;
  lineTotal: number;
}

export interface PaymentEntry {
  id: string;
  method: "upi" | "cash" | "card";
  amount: number;
  status: "success" | "pending" | "failed" | "refunded";
  note: string;
  createdAt: string;
}

export interface OrderRecord {
  id: number;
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
  paidAmount: number;
  refundedAmount: number;
  refundReason: string | null;
  paymentEntries: PaymentEntry[];
  subtotal: number;
  cgstAmount: number;
  sgstAmount: number;
  serviceChargeAmount: number;
  discountAmount: number;
  discountReason: string | null;
  couponCode: string | null;
  cancelReason: string | null;
  totalAmount: number;
  loyaltyPointsEarned: number;
  loyaltyPointsRedeemed: number;
  petpoojaSyncStatus: PetpoojaSyncStatus;
  petpoojaOrderId: string | null;
  petpoojaKotNumber: string | null;
  petpoojaSyncError: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemRecord[];
}

export interface WaiterCallRecord {
  id: number;
  outletId: string;
  tableCode: string;
  tableName: string;
  requestType: WaiterRequestType;
  note: string;
  status: WaiterCallStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export interface ReservationRecord {
  id: number;
  outletId: string;
  guestName: string;
  phone: string;
  partySize: number;
  date: string;
  time: string;
  tableCode: string | null;
  notes: string;
  status: "pending" | "confirmed" | "seated" | "cancelled" | "no_show";
  reminderSent: boolean;
  createdAt: string;
}

export interface WaitlistEntry {
  id: number;
  outletId: string;
  guestName: string;
  phone: string;
  partySize: number;
  estimatedWaitMins: number;
  status: "waiting" | "notified" | "seated" | "skipped" | "no_show";
  tableCode: string | null;
  createdAt: string;
}

export interface InventoryItem {
  id: number;
  outletId: string;
  name: string;
  sku: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  costPerUnit: number;
  supplierName: string;
  lastRestockedAt: string;
}

export interface RecipeIngredient {
  inventoryId: number;
  inventoryName: string;
  unit: string;
  qtyPerServing: number;
}

export interface RecipeMapping {
  menuItemId: number;
  menuItemName: string;
  ingredients: RecipeIngredient[];
}

export interface StockMovement {
  id: number;
  outletId: string;
  inventoryId: number;
  itemName: string;
  type: "purchase" | "usage" | "wastage" | "adjustment";
  delta: number;
  reason: string;
  staffName: string;
  createdAt: string;
}

export interface CouponRecord {
  id: number;
  code: string;
  description: string;
  discountType: "percent" | "flat";
  discountValue: number;
  minOrderAmount: number;
  isActive: boolean;
  usageCount: number;
}

export interface PromoCampaignLog {
  id: number;
  title: string;
  message: string;
  channel: "whatsapp" | "sms";
  recipientCount: number;
  sentAt: string;
}

export interface StaffAccount {
  id: number;
  outletId: string;
  name: string;
  email: string;
  password: string;
  role: StaffRole;
  assignedSection: string;
  isClockedIn: boolean;
  lastClockInAt: string | null;
  totalShifts: number;
}

export interface ActivityLog {
  id: number;
  outletId: string;
  actorName: string;
  actorRole: StaffRole | "system" | "guest";
  action: string;
  details: string;
  createdAt: string;
}

export interface FeedbackRecord {
  id: number;
  outletId: string;
  orderId: number | null;
  tableCode: string;
  customerName: string;
  customerPhone: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CustomerProfile {
  phone: string;
  name: string;
  loyaltyPoints: number;
  totalVisits: number;
  totalSpent: number;
  optedInPromo: boolean;
  birthDate?: string;
  lastVisitAt: string;
}

export interface PrintJobRecord {
  id: number;
  outletId: string;
  jobType: "kot" | "receipt";
  targetPrinter: "kitchen" | "counter";
  orderNumber: string;
  payload: Record<string, unknown>;
  status: "queued" | "printed" | "failed";
  createdAt: string;
  printedAt: string | null;
}

export interface PetpoojaSyncLog {
  id: number;
  direction: "outbound" | "inbound_webhook";
  action: string;
  orderNumber: string | null;
  status: "success" | "failed";
  payloadJson: string;
  responseJson: string;
  createdAt: string;
}

export interface OutletComparisonRow {
  outletId: string;
  outletName: string;
  revenue: number;
  orders: number;
  avgOrderValue: number;
  activeTables: number;
}

export interface SupplierRecord {
  id: number;
  outletId: string;
  name: string;
  phone: string;
  email: string;
  gstin: string;
  category: string;
  notes: string;
  totalPurchases: number;
  lastPurchaseAt: string | null;
}

export interface CategorySalesRow {
  categoryName: string;
  quantity: number;
  revenue: number;
  sharePercent: number;
}

export interface ItemSalesRow {
  name: string;
  categoryName: string;
  quantity: number;
  revenue: number;
  sharePercent: number;
}

export interface CancelledOrderSummary {
  id: number;
  orderNumber: string;
  tableCode: string;
  customerName: string;
  totalAmount: number;
  cancelReason: string;
  createdAt: string;
}

export interface AnalyticsRangeFilter {
  range?: "today" | "week" | "month" | "all" | "custom";
  from?: string;
  to?: string;
}

export interface AnalyticsSummary {
  todayRevenue: number;
  todayOrders: number;
  avgOrderValue: number;
  activeTablesCount: number;
  openWaiterCallsCount: number;
  petpoojaSyncedOrders: number;
  petpoojaPendingOrFailed: number;
  avgRating: number;
  totalDiscounts: number;
  totalRefunds: number;
  cancelledOrdersCount: number;
  cancelledRevenueLost: number;
  lowStockCount: number;
  wastageEventsCount: number;
  dineInOrders: number;
  takeawayOrders: number;
  deliveryOrders: number;
  rangeLabel: string;
  peakHours: { hourLabel: string; orders: number; revenue: number }[];
  topItems: { name: string; quantity: number; revenue: number }[];
  itemSales: ItemSalesRow[];
  categorySales: CategorySalesRow[];
  cancelledOrders: CancelledOrderSummary[];
  paymentBreakdown: { method: string; count: number; amount: number }[];
  outletComparison: OutletComparisonRow[];
}
