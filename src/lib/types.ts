export type OrderStatus = "new" | "preparing" | "ready" | "served" | "cancelled";

export type PaymentStatus = "unpaid" | "pending_cash" | "upi_pending" | "paid";

export type PaymentMethod = "upi" | "cash" | null;

export type PetpoojaSyncStatus = "pending" | "synced" | "failed" | "manual";

export type WaiterRequestType =
  | "waiter"
  | "water"
  | "bill_help"
  | "cutlery"
  | "assistance";

export type WaiterCallStatus = "open" | "acknowledged" | "resolved";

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

export interface CafeSettings {
  cafeName: string;
  tagline: string;
  poweredBy: string;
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

export interface TableInfo {
  id: number;
  code: string;
  name: string;
  zone: string;
  seats: number;
  status: "available" | "occupied" | "bill_requested";
}

export interface MenuCategory {
  id: number;
  slug: string;
  name: string;
  sortOrder: number;
}

export interface MenuItem {
  id: number;
  categoryId: number;
  categoryName: string;
  petpoojaItemId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isVeg: boolean;
  isAvailable: boolean;
  isBestseller: boolean;
  prepTimeMins: number;
  customizations: CustomizationGroup[];
}

export interface OrderItemRecord {
  id: number;
  orderId: number;
  menuItemId: number;
  itemName: string;
  unitPrice: number;
  quantity: number;
  selectedCustomizations: SelectedCustomization[];
  specialInstructions: string;
  lineTotal: number;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  tableCode: string;
  tableName: string;
  customerName: string;
  customerPhone: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  subtotal: number;
  cgstAmount: number;
  sgstAmount: number;
  serviceChargeAmount: number;
  discountAmount: number;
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
  tableCode: string;
  tableName: string;
  requestType: WaiterRequestType;
  note: string;
  status: WaiterCallStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export interface FeedbackRecord {
  id: number;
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
  lastVisitAt: string;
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

export interface AnalyticsSummary {
  todayRevenue: number;
  todayOrders: number;
  avgOrderValue: number;
  activeTablesCount: number;
  openWaiterCallsCount: number;
  petpoojaSyncedOrders: number;
  petpoojaPendingOrFailed: number;
  avgRating: number;
  peakHours: { hourLabel: string; orders: number; revenue: number }[];
  topItems: { name: string; quantity: number; revenue: number }[];
  paymentBreakdown: { method: string; count: number; amount: number }[];
}
