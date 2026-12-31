"use client";

import {
  Bell,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  CreditCard,
  Droplets,
  Flame,
  Gift,
  HandPlatter,
  Minus,
  Package,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Timer,
  Users,
  Utensils,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CafeLogo } from "./CafeLogo";
import { MenuImage } from "./MenuImage";
import { QrScanner } from "./QrScanner";
import type { CustomerQueueSummary } from "@/lib/queue";
import type {
  CafeSettings,
  CustomerProfile,
  CustomizationGroup,
  MenuCategory,
  MenuItem,
  OrderRecord,
  SelectedCustomization,
  TableInfo,
  WaiterCallRecord,
  WaiterRequestType,
} from "@/lib/types";

interface CartLine {
  uid: string;
  menuItem: MenuItem;
  quantity: number;
  selectedCustomizations: SelectedCustomization[];
  specialInstructions: string;
  unitPrice: number;
}

interface CustomerTableClientProps {
  initialTable: TableInfo;
  allTables?: TableInfo[];
  allowTableSelect?: boolean;
  initialCategories: MenuCategory[];
  initialItems: MenuItem[];
  initialOrders: OrderRecord[];
  initialWaiterCalls: WaiterCallRecord[];
  initialSettings: CafeSettings;
  initialQueueSummary?: CustomerQueueSummary;
}

const TRACKED_ORDERS_KEY = "beprompter_my_order_ids";

const ORDER_STEPS: { key: OrderRecord["status"]; label: string }[] = [
  { key: "new", label: "Received" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "served", label: "Served" },
];

export function CustomerTableClient({
  initialTable,
  allTables,
  allowTableSelect = false,
  initialCategories,
  initialItems,
  initialOrders,
  initialWaiterCalls,
  initialSettings,
  initialQueueSummary,
}: CustomerTableClientProps) {
  const [table, setTable] = useState<TableInfo>(initialTable);
  const [categories] = useState<MenuCategory[]>(initialCategories);
  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [waiterCalls, setWaiterCalls] =
    useState<WaiterCallRecord[]>(initialWaiterCalls);
  const [settings, setSettings] = useState<CafeSettings>(initialSettings);
  const [queueSummary, setQueueSummary] = useState<CustomerQueueSummary>(
    initialQueueSummary || {
      totalInLine: 0,
      totalDishUnits: 0,
      avgWaitMins: 0,
      readyCount: 0,
      positionsByOrderId: {},
    }
  );
  const trackedIdsRef = useRef<number[]>([]);
  const [orderMode, setOrderMode] = useState<"dine_in" | "takeaway">("dine_in");
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(
    null
  );

  const [activeTab, setActiveTab] = useState<"menu" | "orders" | "loyalty">(
    "menu"
  );
  const [selectedCategory, setSelectedCategory] = useState<number | "all">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [bestsellerOnly, setBestsellerOnly] = useState(false);

  // Cart & customization modal state
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, string[]>
  >({});
  const [itemNote, setItemNote] = useState("");

  // Checkout drawer state
  const [cartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [loyaltyProfile, setLoyaltyProfile] = useState<CustomerProfile | null>(
    null
  );
  const [birthDate, setBirthDate] = useState("");
  const [savingBirthday, setSavingBirthday] = useState(false);
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState<
    "upi" | "cash" | "pay_later"
  >("upi");
  const [checkoutSplitEnabled, setCheckoutSplitEnabled] = useState(false);
  const [checkoutSplitMode, setCheckoutSplitMode] = useState<
    "equal" | "custom"
  >("equal");
  const [checkoutSplitCount, setCheckoutSplitCount] = useState(2);
  const [checkoutCustomShare, setCheckoutCustomShare] = useState("");
  const [checkoutQrOpen, setCheckoutQrOpen] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Waiter call modal state
  const [waiterModalOpen, setWaiterModalOpen] = useState(false);
  const [waiterNote, setWaiterNote] = useState("");
  const [sendingWaiter, setSendingWaiter] = useState(false);

  // Billing, Split Bills & UPI state
  const [splitMode, setSplitMode] = useState<"equal" | "items" | "custom">(
    "equal"
  );
  const [splitCount, setSplitCount] = useState(1);
  const [selectedSplitItemIds, setSelectedSplitItemIds] = useState<number[]>(
    []
  );
  const [customSplitAmount, setCustomSplitAmount] = useState("");
  const [upiModal, setUpiModal] = useState<{
    orderId: number;
    orderIds?: number[];
    orderNumber: string;
    amount: number;
    upiUrl: string;
    qrDataUrl: string;
  } | null>(null);
  const [payingBusy, setPayingBusy] = useState(false);

  // Feedback state
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);

  // Live banner/toast
  const [toast, setToast] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(false);

  const activeCafeId = settings.cafeId || "default";
  const activeCafeSlug = settings.cafeSlug || "roast-ritual";
  const tenantQuery =
    activeCafeId !== "default"
      ? `cafeId=${encodeURIComponent(activeCafeId)}`
      : "";
  const trackedStorageKey = `${TRACKED_ORDERS_KEY}_${activeCafeId}`;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const refreshTableState = useCallback(async () => {
    try {
      const trackedQuery =
        trackedIdsRef.current.length > 0
          ? `&orderIds=${encodeURIComponent(trackedIdsRef.current.join(","))}`
          : "";
      const cafeParam = tenantQuery ? `&${tenantQuery}` : "";
      const [tableRes, menuRes, queueRes] = await Promise.all([
        fetch(
          `/api/tables/${encodeURIComponent(table.code)}${tenantQuery ? `?${tenantQuery}` : ""}`,
          { cache: "no-store" }
        ),
        fetch(`/api/menu${tenantQuery ? `?${tenantQuery}` : ""}`, {
          cache: "no-store",
        }),
        fetch(
          `/api/queue?outletId=${encodeURIComponent(table.outletId || "OUT-01")}${cafeParam}${trackedQuery}`,
          { cache: "no-store" }
        ),
      ]);

      let mergedOrders: OrderRecord[] = [];
      if (tableRes.ok) {
        const data = await tableRes.json();
        setTable(data.table);
        mergedOrders = data.orders || [];
        setWaiterCalls(data.waiterCalls);
        setSettings(data.settings);
        if (data.queueSummary) {
          setQueueSummary(data.queueSummary);
        }
      }
      if (queueRes.ok) {
        const qData = await queueRes.json();
        setQueueSummary({
          totalInLine: qData.totalInLine ?? 0,
          totalDishUnits: qData.totalDishUnits ?? 0,
          avgWaitMins: qData.avgWaitMins ?? 0,
          readyCount: qData.readyCount ?? 0,
          positionsByOrderId: qData.positionsByOrderId || {},
        });
        if (Array.isArray(qData.trackedOrders) && qData.trackedOrders.length > 0) {
          const byId = new Map<number, OrderRecord>();
          for (const o of mergedOrders) byId.set(o.id, o);
          for (const o of qData.trackedOrders as OrderRecord[]) byId.set(o.id, o);
          mergedOrders = Array.from(byId.values()).sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }
      }
      if (tableRes.ok || queueRes.ok) {
        setOrders(mergedOrders);
      }
      if (menuRes.ok) {
        const menuData = await menuRes.json();
        setItems(menuData.items);
      }
    } catch {
      // ignore transient network errors
    }
  }, [table.code, table.outletId, tenantQuery]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(trackedStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          trackedIdsRef.current = parsed.filter(
            (n): n is number => typeof n === "number" && Number.isFinite(n)
          );
        }
      }
    } catch {
      // ignore storage errors
    }
    void refreshTableState();
  }, [refreshTableState, trackedStorageKey]);

  // Real-time SSE listener scoped to this cafe & table + global queue updates + 5s poll fallback
  useEffect(() => {
    const es = new EventSource(
      `/api/events?tableCode=${encodeURIComponent(table.code)}&includeQueue=1${tenantQuery ? `&${tenantQuery}` : ""}`
    );
    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as { type?: string };
        if (data.type && data.type !== "connected") {
          void refreshTableState();
        }
      } catch {
        // ignore
      }
    };
    const poll = setInterval(() => {
      void refreshTableState();
    }, 5000);
    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [table.code, tenantQuery, refreshTableState]);

  // Lookup loyalty points when 10-digit phone is entered
  useEffect(() => {
    const clean = customerPhone.replace(/\D/g, "");
    if (clean.length === 10) {
      fetch(`/api/customers?phone=${clean}${tenantQuery ? `&${tenantQuery}` : ""}`)
        .then((r) => r.json())
        .then((d) => {
          setLoyaltyProfile(d.customer || null);
          if (d.customer?.birthDate) setBirthDate(d.customer.birthDate);
          if (d.customer?.name && !customerName) {
            setCustomerName(d.customer.name);
          }
        })
        .catch(() => setLoyaltyProfile(null));
    } else {
      setLoyaltyProfile(null);
      setRedeemPoints(false);
    }
  }, [customerPhone, customerName, tenantQuery]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategory !== "all" && item.categoryId !== selectedCategory) {
        return false;
      }
      if (vegOnly && !item.isVeg) return false;
      if (bestsellerOnly && !item.isBestseller) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          (item.itemNumber || "").toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.categoryName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, selectedCategory, vegOnly, bestsellerOnly, searchQuery]);

  const openCustomizeModal = (item: MenuItem) => {
    if (!item.isAvailable) return;
    if (item.customizations.length === 0) {
      addToCartDirect(item, [], "");
      return;
    }
    const defaults: Record<string, string[]> = {};
    for (const grp of item.customizations) {
      if (grp.required && grp.options.length > 0) {
        defaults[grp.id] = [grp.options[0].id];
      } else {
        defaults[grp.id] = [];
      }
    }
    setSelectedOptions(defaults);
    setItemNote("");
    setCustomizingItem(item);
  };

  const addToCartDirect = (
    menuItem: MenuItem,
    selectedCustomizations: SelectedCustomization[],
    specialInstructions: string
  ) => {
    const addonTotal = selectedCustomizations.reduce(
      (s, c) => s + c.priceDelta,
      0
    );
    const unitPrice = menuItem.price + addonTotal;
    const signature = JSON.stringify({
      id: menuItem.id,
      c: selectedCustomizations,
      n: specialInstructions.trim(),
    });

    setCart((prev) => {
      const existing = prev.find((l) => l.uid === signature);
      if (existing) {
        return prev.map((l) =>
          l.uid === signature ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          uid: signature,
          menuItem,
          quantity: 1,
          selectedCustomizations,
          specialInstructions: specialInstructions.trim(),
          unitPrice,
        },
      ];
    });
    showToast(`Added ${menuItem.name} to cart`);
  };

  const toggleGroupOption = (
    grp: CustomizationGroup,
    optionId: string
  ) => {
    setSelectedOptions((prev) => {
      const current = prev[grp.id] || [];
      if (!grp.multiSelect) {
        return { ...prev, [grp.id]: [optionId] };
      }
      if (current.includes(optionId)) {
        return { ...prev, [grp.id]: current.filter((x) => x !== optionId) };
      }
      return { ...prev, [grp.id]: [...current, optionId] };
    });
  };

  const confirmCustomItem = () => {
    if (!customizingItem) return;
    const chosen: SelectedCustomization[] = [];
    for (const grp of customizingItem.customizations) {
      const ids = selectedOptions[grp.id] || [];
      for (const optId of ids) {
        const opt = grp.options.find((o) => o.id === optId);
        if (opt) {
          chosen.push({
            groupName: grp.name,
            optionLabel: opt.label,
            priceDelta: opt.priceDelta,
          });
        }
      }
    }
    addToCartDirect(customizingItem, chosen, itemNote);
    setCustomizingItem(null);
  };

  const updateCartQty = (uid: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.uid === uid ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0)
    );
  };

  const getItemCartCount = (itemId: number) =>
    cart
      .filter((l) => l.menuItem.id === itemId)
      .reduce((s, l) => s + l.quantity, 0);

  // Cart totals preview
  const cartSubtotal = cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const cartCount = cart.reduce((s, l) => s + l.quantity, 0);
  const redeemablePts =
    redeemPoints && loyaltyProfile
      ? Math.min(loyaltyProfile.loyaltyPoints, Math.floor(cartSubtotal * 0.25))
      : 0;
  const taxableCart = Math.max(0, cartSubtotal - redeemablePts);
  const cartGst =
    Math.round(taxableCart * (settings.gstRate / 100) * 100) / 100;
  const cartSvc =
    orderMode === "dine_in"
      ? Math.round(taxableCart * (settings.serviceChargeRate / 100) * 100) / 100
      : 0;
  const cartGrandTotal = Math.round(taxableCart + cartGst + cartSvc);
  const checkoutShareAmount = !checkoutSplitEnabled
    ? cartGrandTotal
    : checkoutSplitMode === "custom" && Number(checkoutCustomShare) > 0
      ? Math.min(cartGrandTotal, Math.round(Number(checkoutCustomShare)))
      : Math.ceil(cartGrandTotal / Math.max(2, checkoutSplitCount));

  const handlePlaceOrder = async () => {
    if (cart.length === 0 || placingOrder) return;
    setPlacingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cafeId: activeCafeId,
          cafeSlug: activeCafeSlug,
          outletId: table.outletId || "OUT-01",
          orderType: orderMode,
          tableCode: orderMode === "dine_in" ? table.code : undefined,
          customerName: customerName.trim() || "Guest",
          customerPhone: customerPhone.trim(),
          redeemPoints: redeemablePts,
          couponCode: couponCode.trim() || undefined,
          paymentMethod: checkoutPaymentMethod,
          items: cart.map((l) => ({
            menuItemId: l.menuItem.id,
            quantity: l.quantity,
            selectedCustomizations: l.selectedCustomizations,
            specialInstructions: l.specialInstructions,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not place order");
        return;
      }
      if (data.order?.id) {
        const nextIds = Array.from(
          new Set([Number(data.order.id), ...trackedIdsRef.current])
        ).slice(0, 20);
        trackedIdsRef.current = nextIds;
        try {
          window.localStorage.setItem(
            trackedStorageKey,
            JSON.stringify(nextIds)
          );
        } catch {
          // ignore
        }
      }
      const actualOrderTotal = Number(data.order.totalAmount || cartGrandTotal);
      const shareToPay = !checkoutSplitEnabled
        ? actualOrderTotal
        : checkoutSplitMode === "custom" && Number(checkoutCustomShare) > 0
          ? Math.min(actualOrderTotal, Math.round(Number(checkoutCustomShare)))
          : Math.ceil(actualOrderTotal / Math.max(2, checkoutSplitCount));

      if (checkoutSplitEnabled) {
        setSplitMode(checkoutSplitMode === "custom" ? "custom" : "equal");
        setSplitCount(checkoutSplitCount);
        if (checkoutSplitMode === "custom") {
          setCustomSplitAmount(String(shareToPay));
        }
      }

      setCart([]);
      setCartOpen(false);
      setRedeemPoints(false);
      setCouponCode("");
      await refreshTableState();
      setActiveTab("orders");

      if (checkoutPaymentMethod === "upi") {
        if (checkoutSplitEnabled && shareToPay < actualOrderTotal) {
          const splitRes = await fetch(`/api/orders/${data.order.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              cafeId: activeCafeId,
              paymentAction: "initiate_upi",
              paymentAmount: shareToPay,
            }),
          });
          const splitData = await splitRes.json();
          if (splitRes.ok && splitData.upiQrDataUrl) {
            setUpiModal({
              orderId: data.order.id,
              orderNumber: data.order.orderNumber,
              amount: shareToPay,
              upiUrl: splitData.upiUrl,
              qrDataUrl: splitData.upiQrDataUrl,
            });
          }
        } else if (data.upiQrDataUrl) {
          setUpiModal({
            orderId: data.order.id,
            orderNumber: data.order.orderNumber,
            amount: actualOrderTotal,
            upiUrl: data.upiUrl,
            qrDataUrl: data.upiQrDataUrl,
          });
        }
      }

      setCheckoutSplitEnabled(false);
      setCheckoutCustomShare("");
      showToast(
        checkoutPaymentMethod === "pay_later"
          ? `Order ${data.order.orderNumber} sent to kitchen & added to your open bill!`
          : checkoutPaymentMethod === "cash"
            ? `Order ${data.order.orderNumber} placed! ${
                checkoutSplitEnabled
                  ? `Split bill ready (₹${shareToPay} share) — pay at counter.`
                  : `Pay ₹${actualOrderTotal} cash at counter.`
              }`
            : `Order ${data.order.orderNumber} placed! Pay ₹${shareToPay} via UPI.`
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleWaiterCall = async (requestType: WaiterRequestType) => {
    setSendingWaiter(true);
    try {
      const res = await fetch("/api/waiter-calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cafeId: activeCafeId,
          tableCode: table.code,
          requestType,
          note: waiterNote,
        }),
      });
      if (res.ok) {
        setWaiterNote("");
        setWaiterModalOpen(false);
        await refreshTableState();
        showToast("Staff notified! Someone will be at your table shortly.");
      }
    } finally {
      setSendingWaiter(false);
    }
  };

  const handleCancelOrder = async (order: OrderRecord) => {
    if (order.status !== "new" || cancellingOrderId) return;
    setCancellingOrderId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cafeId: activeCafeId,
          status: "cancelled",
          customerCancel: true,
          orderNumber: order.orderNumber,
          cancelReason: "Cancelled by customer",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not cancel order");
        return;
      }
      await refreshTableState();
      showToast(`Order ${order.orderNumber} cancelled. Kitchen queue updated!`);
    } finally {
      setCancellingOrderId(null);
    }
  };

  const unpaidOrders = orders.filter(
    (o) =>
      o.status !== "cancelled" &&
      o.paymentStatus !== "paid" &&
      o.paymentStatus !== "refunded"
  );
  const unpaidTotal = unpaidOrders.reduce(
    (s, o) => s + Math.max(0, o.totalAmount - o.paidAmount),
    0
  );
  const unpaidSubtotal = unpaidOrders.reduce((s, o) => s + o.subtotal, 0);
  const unpaidCgst = unpaidOrders.reduce((s, o) => s + o.cgstAmount, 0);
  const unpaidSgst = unpaidOrders.reduce((s, o) => s + o.sgstAmount, 0);
  const unpaidSvc = unpaidOrders.reduce((s, o) => s + o.serviceChargeAmount, 0);
  const unpaidDiscount = unpaidOrders.reduce((s, o) => s + o.discountAmount, 0);

  const unpaidItemsList = unpaidOrders.flatMap((o) => o.items);
  const itemSplitRaw = unpaidItemsList
    .filter((i) => selectedSplitItemIds.includes(i.id))
    .reduce((s, i) => s + i.lineTotal, 0);
  const itemSplitWithTax = Math.round(
    itemSplitRaw * (1 + (settings.gstRate + settings.serviceChargeRate) / 100)
  );
  const activePayableShare =
    splitMode === "equal" && splitCount > 1
      ? Math.ceil(unpaidTotal / splitCount)
      : splitMode === "items" && itemSplitWithTax > 0
        ? Math.min(unpaidTotal, itemSplitWithTax)
        : splitMode === "custom" && Number(customSplitAmount) > 0
          ? Math.min(unpaidTotal, Math.round(Number(customSplitAmount)))
          : unpaidTotal;

  const handleReorder = (order: OrderRecord) => {
    for (const line of order.items) {
      const menuItem = items.find((m) => m.id === line.menuItemId);
      if (menuItem && menuItem.isAvailable) {
        for (let i = 0; i < line.quantity; i++) {
          addToCartDirect(
            menuItem,
            line.selectedCustomizations,
            line.specialInstructions
          );
        }
      }
    }
    setActiveTab("menu");
    setCartOpen(true);
  };

  const handlePayUpiForOrder = async (
    order: OrderRecord,
    overrideAmount?: number,
    orderIds?: number[]
  ) => {
    setPayingBusy(true);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cafeId: activeCafeId,
          paymentAction: "initiate_upi",
          paymentAmount: overrideAmount,
        }),
      });
      const data = await res.json();
      if (res.ok && data.upiQrDataUrl) {
        const isMulti = Boolean(orderIds && orderIds.length > 1);
        setUpiModal({
          orderId: order.id,
          orderIds,
          orderNumber: isMulti
            ? `Combined Bill (${orderIds!.length} orders)`
            : order.orderNumber,
          amount:
            overrideAmount && overrideAmount > 0
              ? overrideAmount
              : Math.max(1, order.totalAmount - order.paidAmount),
          upiUrl: data.upiUrl,
          qrDataUrl: data.upiQrDataUrl,
        });
        await refreshTableState();
      }
    } finally {
      setPayingBusy(false);
    }
  };

  const handleConfirmUpiPaid = async () => {
    if (!upiModal) return;
    setPayingBusy(true);
    try {
      const targetIds =
        upiModal.orderIds && upiModal.orderIds.length > 0
          ? upiModal.orderIds
          : [upiModal.orderId];

      let remainingToAllocate = upiModal.amount;
      let anyOk = false;

      for (const oid of targetIds) {
        if (remainingToAllocate <= 0) break;
        const targetOrder = orders.find((o) => o.id === oid);
        const orderRemaining = targetOrder
          ? Math.max(0, targetOrder.totalAmount - targetOrder.paidAmount)
          : remainingToAllocate;
        if (orderRemaining <= 0) continue;

        const applied = Math.min(remainingToAllocate, orderRemaining);
        const isPartial = applied < orderRemaining;

        const res = await fetch(`/api/orders/${oid}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isPartial
              ? {
                  cafeId: activeCafeId,
                  paymentAction: "record_payment",
                  paymentMethod: "upi",
                  paymentAmount: applied,
                  paymentNote: "Split share UPI payment",
                }
              : {
                  cafeId: activeCafeId,
                  paymentAction: "mark_paid",
                  paymentMethod: "upi",
                }
          ),
        });
        if (res.ok) {
          anyOk = true;
          remainingToAllocate -= applied;
        }
      }

      if (anyOk) {
        showToast(
          `UPI payment ₹${upiModal.amount} confirmed for ${upiModal.orderNumber}!`
        );
        setUpiModal(null);
        setSelectedSplitItemIds([]);
        setCustomSplitAmount("");
        await refreshTableState();
      }
    } finally {
      setPayingBusy(false);
    }
  };

  const handlePayCashAll = async () => {
    if (unpaidOrders.length === 0) return;
    setPayingBusy(true);
    try {
      await Promise.all(
        unpaidOrders.map((o) =>
          fetch(`/api/orders/${o.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              cafeId: activeCafeId,
              paymentAction: "pay_cash",
            }),
          })
        )
      );
      await refreshTableState();
      showToast(
        "Cash at Counter requested! Please pay at the billing desk."
      );
    } finally {
      setPayingBusy(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cafeId: activeCafeId,
        orderId: orders[0]?.id ?? null,
        tableCode: table.code,
        customerName: customerName || orders[0]?.customerName || "Guest",
        customerPhone: customerPhone || orders[0]?.customerPhone || "",
        rating,
        comment: feedbackComment,
      }),
    });
    if (res.ok) {
      setFeedbackSent(true);
      setFeedbackComment("");
      showToast("Thank you for rating your experience!");
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 pb-28 sm:py-6">
      <div className="mx-auto min-h-screen max-w-md bg-[#fbf8f3] shadow-xl sm:min-h-[calc(100vh-3rem)] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-stone-200">
        {/* Top Brand Header */}
        <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#fbf8f3]/95 px-4 pt-4 pb-3 backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {allowTableSelect && allTables && allTables.length > 0 ? (
                  <select
                    aria-label="Select table"
                    value={table.code}
                    onChange={(e) => {
                      if (e.target.value === "COUNTER") {
                        setTable({
                          id: 0,
                          outletId: "OUT-01",
                          code: "COUNTER",
                          name: "No Table (Keep Empty)",
                          zone: "Counter / Dine-In",
                          seats: 1,
                          status: "available",
                          seatedAt: null,
                          guestName: null,
                          partySize: null,
                          assignedWaiter: null,
                          mergedWithCode: null,
                        });
                        return;
                      }
                      const next = allTables.find(
                        (t) => t.code === e.target.value
                      );
                      if (next) setTable(next);
                    }}
                    className="rounded-full bg-amber-900 px-2.5 py-0.5 text-[11px] font-semibold text-amber-50 focus:outline-none"
                  >
                    <option value="COUNTER" className="text-stone-900">
                      No Table (Keep Empty)
                    </option>
                    {allTables.map((t) => (
                      <option key={t.id} value={t.code} className="text-stone-900">
                        {t.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-900 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-amber-50">
                    {table.name}
                  </span>
                )}
                <span className="text-[11px] font-medium text-stone-500">
                  {table.zone}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                    sseConnected ? "text-emerald-700" : "text-stone-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      sseConnected ? "bg-emerald-500 animate-pulse" : "bg-stone-300"
                    }`}
                  />
                  Live
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                {settings.logoUrl && (
                  <CafeLogo
                    logoUrl={settings.logoUrl}
                    cafeName={settings.cafeName}
                    className="h-9 w-9 rounded-xl"
                    iconClassName="h-4 w-4"
                  />
                )}
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-bold tracking-tight text-stone-900">
                    {settings.cafeName}
                  </h1>
                  <p className="truncate text-xs text-stone-500">
                    {settings.tagline}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <button
                onClick={() => setWaiterModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-stone-800 active:scale-95"
              >
                <Bell className="h-3.5 w-3.5 text-amber-400" />
                Call Waiter
              </button>
              <Link
                href={activeCafeId !== "default" ? `/c/${encodeURIComponent(activeCafeSlug)}` : "/"}
                className="text-[10px] font-medium text-stone-400 underline-offset-2 hover:text-stone-700 hover:underline"
              >
                Scan Table QR
              </Link>
            </div>
          </div>

          {/* Active Waiter Calls Banner */}
          {waiterCalls.length > 0 && (
            <div className="mt-2.5 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <div className="flex items-center gap-2">
                <HandPlatter className="h-4 w-4 text-amber-700" />
                <span>
                  Request sent:{" "}
                  <strong className="capitalize">
                    {waiterCalls[0].requestType.replace("_", " ")}
                  </strong>
                </span>
              </div>
              <span className="rounded-full bg-amber-200/70 px-2 py-0.5 text-[10px] font-semibold uppercase">
                {waiterCalls[0].status === "acknowledged"
                  ? "On the way"
                  : "Notified"}
              </span>
            </div>
          )}

          {/* Live Kitchen Queue & Service Mode Strip */}
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-stone-700">
              <Timer className="h-3.5 w-3.5 text-amber-800" />
              <span>
                In Line:{" "}
                <strong className="text-stone-900">
                  {queueSummary.totalInLine}
                </strong>{" "}
                • Wait:{" "}
                <strong className="text-amber-900">
                  {queueSummary.totalInLine > 0
                    ? `~${queueSummary.avgWaitMins}m`
                    : "No wait"}
                </strong>
              </span>
            </div>
            <div className="flex rounded-lg bg-stone-100 p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setOrderMode("dine_in")}
                className={`rounded-md px-2 py-0.5 transition ${
                  orderMode === "dine_in"
                    ? "bg-stone-900 text-white"
                    : "text-stone-600"
                }`}
              >
                Dine-In
              </button>
              <button
                type="button"
                onClick={() => setOrderMode("takeaway")}
                className={`rounded-md px-2 py-0.5 transition ${
                  orderMode === "takeaway"
                    ? "bg-indigo-700 text-white"
                    : "text-stone-600"
                }`}
              >
                Parcel
              </button>
            </div>
          </div>

          {/* Primary Navigation Tabs */}
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-stone-200/70 p-1">
            <button
              onClick={() => setActiveTab("menu")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                activeTab === "menu"
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Utensils className="h-3.5 w-3.5" />
              Menu
            </button>
            <button
              onClick={() => setActiveTab("orders")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                activeTab === "orders"
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Orders & Bill
              {orders.length > 0 && (
                <span className="rounded-full bg-amber-600 px-1.5 py-0.2 text-[10px] text-white">
                  {orders.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("loyalty")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                activeTab === "loyalty"
                  ? "bg-white text-stone-900 shadow-sm"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Rewards
            </button>
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="mx-4 mt-3 flex items-center justify-between rounded-xl bg-stone-900 px-3.5 py-2.5 text-xs font-medium text-white shadow-lg">
            <span>{toast}</span>
            <button onClick={() => setToast(null)} className="text-stone-400">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: DIGITAL MENU */}
        {activeTab === "menu" && (
          <main className="px-4 pt-3 pb-6">
            {unpaidOrders.length > 0 && (
              <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-bold text-amber-950">
                    Open Running Bill • ₹{unpaidTotal} Due
                  </p>
                  <p className="text-[11px] text-amber-800">
                    Add more items below and choose &ldquo;Continue Bill (Pay Later)&rdquo; or settle all at once.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className="shrink-0 rounded-xl bg-amber-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-950"
                >
                  View Bill →
                </button>
              </div>
            )}

            {/* Search & Dietary Filters */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search coffee, sourdough, cheesecake..."
                className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pr-3 pl-9 text-base text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none sm:text-sm"
              />
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                onClick={() => setVegOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  vegOnly
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-stone-200 bg-white text-stone-600"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                Veg Only
              </button>
              <button
                onClick={() => setBestsellerOnly((b) => !b)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  bestsellerOnly
                    ? "border-amber-600 bg-amber-50 text-amber-900"
                    : "border-stone-200 bg-white text-stone-600"
                }`}
              >
                <Flame className="h-3 w-3 text-amber-600" />
                Bestsellers
              </button>
            </div>

            {/* Category Pills */}
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              <button
                onClick={() => setSelectedCategory("all")}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === "all"
                    ? "bg-amber-800 text-white"
                    : "bg-white text-stone-600 border border-stone-200"
                }`}
              >
                All Items
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedCategory === cat.id
                      ? "bg-amber-800 text-white"
                      : "bg-white text-stone-600 border border-stone-200"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Menu Item List */}
            <div className="mt-4 space-y-3">
              {filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
                  <Coffee className="mx-auto h-8 w-8 text-stone-300" />
                  <p className="mt-2 text-sm font-medium text-stone-600">
                    No dishes match your filter.
                  </p>
                </div>
              ) : (
                filteredItems.map((item) => {
                  const qtyInCart = getItemCartCount(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex gap-3 rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs transition ${
                        !item.isAvailable ? "opacity-60" : ""
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-700">
                            #{item.itemNumber || item.id}
                          </span>
                          <span
                            className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-xs border ${
                              item.isVeg
                                ? "border-emerald-700"
                                : "border-rose-700"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                item.isVeg ? "bg-emerald-700" : "bg-rose-700"
                              }`}
                            />
                          </span>
                          {item.isBestseller && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                              Bestseller
                            </span>
                          )}
                          {item.isCombo && (
                            <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-900">
                              Combo Deal
                            </span>
                          )}
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-stone-400">
                            <Clock className="h-2.5 w-2.5" />
                            {item.prepTimeMins}m
                          </span>
                        </div>

                        <h3 className="mt-1 text-sm font-bold text-stone-900">
                          {item.name}
                        </h3>
                        {item.isCombo && item.comboSummary && (
                          <p className="mt-0.5 text-[11px] font-semibold text-purple-800">
                            Includes: {item.comboSummary}
                          </p>
                        )}
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-stone-500">
                          {item.description}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between">
                          <div>
                            <span className="text-sm font-bold text-stone-900">
                              ₹{item.price}
                            </span>
                            {item.customizations.length > 0 && (
                              <span className="ml-1.5 text-[10px] font-medium text-amber-700">
                                Customizable
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-center justify-between">
                        <MenuImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-20 w-20 rounded-xl sm:h-22 sm:w-22"
                        />
                        {!item.isAvailable ? (
                          <span className="-mt-3 rounded-lg border border-stone-300 bg-stone-100 px-2.5 py-1 text-[10px] font-semibold text-stone-500">
                            Sold Out
                          </span>
                        ) : qtyInCart > 0 && item.customizations.length === 0 ? (
                          <div className="-mt-3 inline-flex items-center gap-2 rounded-xl border border-amber-700 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900 shadow-xs">
                            <button
                              onClick={() => {
                                const match = cart.find(
                                  (c) => c.menuItem.id === item.id
                                );
                                if (match) updateCartQty(match.uid, -1);
                              }}
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span>{qtyInCart}</span>
                            <button
                              onClick={() => openCustomizeModal(item)}
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => openCustomizeModal(item)}
                            className="-mt-3 inline-flex items-center gap-1 rounded-xl border border-amber-700 bg-white px-3.5 py-1 text-xs font-bold text-amber-800 shadow-xs transition hover:bg-amber-50 active:scale-95"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {qtyInCart > 0 ? `Add (${qtyInCart})` : "ADD"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </main>
        )}

        {/* TAB 2: LIVE ORDERS & BILLING */}
        {activeTab === "orders" && (
          <main className="space-y-4 px-4 pt-4 pb-8">
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
                <Receipt className="mx-auto h-9 w-9 text-stone-300" />
                <h3 className="mt-2 text-sm font-bold text-stone-800">
                  No orders on {table.name} yet
                </h3>
                <p className="mt-1 text-xs text-stone-500">
                  Browse the menu to send your first order directly to the
                  kitchen & Petpooja POS.
                </p>
                <button
                  onClick={() => setActiveTab("menu")}
                  className="mt-4 rounded-xl bg-amber-800 px-4 py-2 text-xs font-semibold text-white"
                >
                  Explore Menu
                </button>
              </div>
            ) : (
              <>
                {/* Live Kitchen Line Banner */}
                <section className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Timer className="h-4 w-4 text-amber-800" />
                      <div>
                        <p className="text-xs font-extrabold text-stone-900">
                          Kitchen Queue: {queueSummary.totalInLine} Order
                          {queueSummary.totalInLine === 1 ? "" : "s"} in Line
                        </p>
                        <p className="text-[11px] text-amber-900/90">
                          {queueSummary.totalInLine > 0
                            ? `Avg preparation time ~${queueSummary.avgWaitMins} mins • Updates live`
                            : "Kitchen is clear — your order starts right away"}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-amber-900 border border-amber-200">
                      {queueSummary.totalDishUnits} dishes cooking
                    </span>
                  </div>
                </section>

                {/* Consolidated Bill & Payment Card */}
                <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-semibold tracking-wider text-amber-800 uppercase">
                        Table Bill Summary
                      </p>
                      <h2 className="text-base font-bold text-stone-900">
                        {unpaidOrders.length > 0
                          ? `₹${unpaidTotal} Due`
                          : "All Bills Settled"}
                      </h2>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        unpaidOrders.length === 0
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {unpaidOrders.length === 0
                        ? "Paid"
                        : `${unpaidOrders.length} Unpaid Order${
                            unpaidOrders.length > 1 ? "s" : ""
                          }`}
                    </span>
                  </div>

                  {unpaidOrders.length > 0 && (
                    <>
                      <div className="mt-3 space-y-1.5 border-t border-stone-100 pt-3 text-xs text-stone-600">
                        <div className="flex justify-between">
                          <span>Items Subtotal</span>
                          <span>₹{unpaidSubtotal.toFixed(2)}</span>
                        </div>
                        {unpaidDiscount > 0 && (
                          <div className="flex justify-between text-emerald-700">
                            <span>Loyalty Points Discount</span>
                            <span>-₹{unpaidDiscount.toFixed(2)}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>CGST ({settings.gstRate / 2}%)</span>
                          <span>₹{unpaidCgst.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>SGST ({settings.gstRate / 2}%)</span>
                          <span>₹{unpaidSgst.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>
                            Service Charge ({settings.serviceChargeRate}%)
                          </span>
                          <span>₹{unpaidSvc.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between border-t border-stone-100 pt-2 text-sm font-bold text-stone-900">
                          <span>Grand Total</span>
                          <span>₹{unpaidTotal}</span>
                        </div>
                      </div>

                      {/* Split Bill Modes: Equal, Item-wise, or Custom Amount */}
                      <div className="mt-3 rounded-xl bg-stone-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                            <Users className="h-3.5 w-3.5 text-amber-700" />
                            Split Bill Options
                          </span>
                          <div className="flex gap-1 text-[10px] font-bold">
                            {(
                              [
                                { id: "equal", label: "Equal" },
                                { id: "items", label: "By Items" },
                                { id: "custom", label: "Custom ₹" },
                              ] as const
                            ).map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setSplitMode(m.id)}
                                className={`rounded-lg px-2 py-1 ${
                                  splitMode === m.id
                                    ? "bg-stone-900 text-white"
                                    : "bg-white text-stone-600 border border-stone-200"
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {splitMode === "equal" && (
                          <div className="mt-2.5 flex items-center justify-between">
                            <span className="text-[11px] text-stone-600">
                              {splitCount > 1
                                ? `Each pays ₹${Math.ceil(unpaidTotal / splitCount)}`
                                : "Select guests to split equally"}
                            </span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => setSplitCount(n)}
                                  className={`h-6 w-6 rounded-lg text-xs font-bold transition ${
                                    splitCount === n
                                      ? "bg-amber-800 text-white"
                                      : "bg-white text-stone-600 border border-stone-200"
                                  }`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {splitMode === "items" && (
                          <div className="mt-2.5 space-y-1.5">
                            {unpaidItemsList.map((line) => {
                              const checked = selectedSplitItemIds.includes(
                                line.id
                              );
                              return (
                                <label
                                  key={line.id}
                                  className="flex cursor-pointer items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-[11px] border border-stone-200"
                                >
                                  <span className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setSelectedSplitItemIds((prev) =>
                                          checked
                                            ? prev.filter((x) => x !== line.id)
                                            : [...prev, line.id]
                                        )
                                      }
                                      className="accent-amber-800"
                                    />
                                    {line.quantity}× {line.itemName}
                                  </span>
                                  <span className="font-semibold">
                                    ₹{line.lineTotal}
                                  </span>
                                </label>
                              );
                            })}
                            <p className="text-[11px] font-semibold text-stone-700">
                              Selected share (incl. taxes): ₹{itemSplitWithTax}
                            </p>
                          </div>
                        )}

                        {splitMode === "custom" && (
                          <div className="mt-2.5 flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              max={unpaidTotal}
                              value={customSplitAmount}
                              onChange={(e) =>
                                setCustomSplitAmount(e.target.value)
                              }
                              placeholder={`Enter amount (max ₹${unpaidTotal})`}
                              className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        )}
                      </div>

                      {/* Payment Action Buttons */}
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          onClick={() =>
                            handlePayUpiForOrder(
                              unpaidOrders[0],
                              activePayableShare,
                              unpaidOrders.map((o) => o.id)
                            )
                          }
                          disabled={payingBusy}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <QrCode className="h-4 w-4" />
                          Pay ₹{activePayableShare} UPI
                        </button>
                        <button
                          onClick={handlePayCashAll}
                          disabled={payingBusy}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-stone-800 transition hover:bg-stone-50 disabled:opacity-50"
                        >
                          <Wallet className="h-4 w-4 text-amber-700" />
                          Cash at Counter
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutPaymentMethod("pay_later");
                          setActiveTab("menu");
                          showToast("Add more items from Menu — your open bill stays running!");
                        }}
                        className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 py-2.5 text-xs font-bold text-amber-950 transition hover:bg-amber-100"
                      >
                        <Plus className="h-4 w-4 text-amber-800" />
                        Order More &amp; Continue Bill
                      </button>
                    </>
                  )}
                  {unpaidOrders.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("menu")}
                      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 py-2.5 text-xs font-bold text-stone-800 transition hover:bg-stone-100"
                    >
                      <Plus className="h-4 w-4 text-amber-800" />
                      Order More Items
                    </button>
                  )}
                </section>

                {/* Individual Order Cards with Live Kitchen Queue & ETA Tracking */}
                {orders.map((order) => {
                  const activeStepIdx = ORDER_STEPS.findIndex(
                    (s) => s.key === order.status
                  );
                  const qPos = queueSummary.positionsByOrderId[order.id];
                  const isCancelled = order.status === "cancelled";
                  const isParcel =
                    order.orderType === "takeaway" ||
                    order.tableCode === "TAKEAWAY";
                  return (
                    <div
                      key={order.id}
                      className={`rounded-2xl border bg-white p-4 shadow-xs ${
                        isCancelled
                          ? "border-rose-200 bg-rose-50/40"
                          : "border-stone-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {qPos && !isCancelled && (
                              <span className="rounded-md bg-amber-900 px-2 py-0.5 text-[11px] font-extrabold text-white">
                                Queue #{qPos.queueNumber}
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                isParcel
                                  ? "bg-indigo-100 text-indigo-800"
                                  : "bg-stone-900 text-white"
                              }`}
                            >
                              {isParcel ? (
                                <>
                                  <Package className="h-3 w-3" /> PARCEL
                                </>
                              ) : (
                                <>
                                  <Utensils className="h-3 w-3" /> DINE-IN •{" "}
                                  {order.tableCode}
                                </>
                              )}
                            </span>
                            <span className="text-sm font-bold text-stone-900">
                              {order.orderNumber}
                            </span>
                            {order.petpoojaKotNumber && (
                              <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                                {order.petpoojaKotNumber}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-stone-500">
                            {new Date(order.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            • {order.customerName}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isCancelled
                              ? "bg-rose-100 text-rose-800"
                              : order.paymentStatus === "paid"
                                ? "bg-emerald-100 text-emerald-800"
                                : order.paymentStatus === "pending_cash"
                                  ? "bg-blue-100 text-blue-800"
                                  : order.paymentStatus === "upi_pending"
                                    ? "bg-purple-100 text-purple-800"
                                    : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {isCancelled
                            ? "Cancelled"
                            : order.paymentStatus === "paid"
                              ? `Paid (${order.paymentMethod?.toUpperCase()})`
                              : order.paymentStatus === "pending_cash"
                                ? "Cash Requested"
                                : order.paymentStatus === "upi_pending"
                                  ? "UPI Pending"
                                  : order.paymentStatus === "unpaid"
                                    ? `Open Bill • ₹${order.totalAmount}`
                                    : `₹${order.totalAmount}`}
                        </span>
                      </div>

                      {/* Live Queue & Estimated Time Section */}
                      {isCancelled ? (
                        <div className="mt-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                          <span className="font-semibold">
                            Order Cancelled ({order.cancelReason || "Removed from queue"})
                          </span>
                        </div>
                      ) : qPos ? (
                        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-center text-[11px]">
                          <div>
                            <span className="block text-[10px] font-semibold uppercase text-amber-900/70">
                              In Line
                            </span>
                            <strong className="text-stone-900">
                              #{qPos.queueNumber} of {qPos.totalInLine}
                            </strong>
                            <span className="block text-[10px] text-stone-500">
                              {qPos.ordersAhead === 0
                                ? "Next up!"
                                : `${qPos.ordersAhead} ahead`}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] font-semibold uppercase text-amber-900/70">
                              Prep Time
                            </span>
                            <strong className="text-amber-900">
                              ~{qPos.estimatedWaitMins} mins
                            </strong>
                            <span className="block text-[10px] text-stone-500">
                              Dish cook: {qPos.basePrepMins}m
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] font-semibold uppercase text-amber-900/70">
                              Ready Around
                            </span>
                            <strong className="text-stone-900">
                              {new Date(qPos.estimatedReadyAt).toLocaleTimeString(
                                [],
                                {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }
                              )}
                            </strong>
                            <span className="block truncate text-[10px] text-stone-500">
                              {qPos.isSingleDish ? "Solo priority" : "Combo order"}
                            </span>
                          </div>
                        </div>
                      ) : order.status === "ready" ? (
                        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                          {isParcel
                            ? "Your Parcel is READY for pickup at the counter!"
                            : `Your order is READY! Waiter is bringing it to ${order.tableName}.`}
                        </div>
                      ) : null}

                      {/* 4-Step Progress Tracker */}
                      {!isCancelled && (
                        <div className="mt-3 grid grid-cols-4 gap-1">
                          {ORDER_STEPS.map((step, idx) => {
                            const completed = idx <= activeStepIdx;
                            return (
                              <div key={step.key} className="text-center">
                                <div
                                  className={`h-1.5 rounded-full transition-all ${
                                    completed ? "bg-amber-600" : "bg-stone-200"
                                  }`}
                                />
                                <span
                                  className={`mt-1 block text-[10px] font-medium ${
                                    completed
                                      ? "text-stone-900 font-semibold"
                                      : "text-stone-400"
                                  }`}
                                >
                                  {step.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Ordered Items */}
                      <ul className="mt-3 space-y-1.5 border-t border-stone-100 pt-2.5 text-xs">
                        {order.items.map((line) => (
                          <li key={line.id} className="flex justify-between">
                            <div>
                              <span className="font-semibold text-stone-800">
                                {line.quantity}× {line.itemName}
                              </span>
                              {line.selectedCustomizations.length > 0 && (
                                <p className="text-[10px] text-stone-500">
                                  {line.selectedCustomizations
                                    .map((c) => c.optionLabel)
                                    .join(", ")}
                                </p>
                              )}
                              {line.specialInstructions && (
                                <p className="text-[10px] italic text-amber-800">
                                  Note: {line.specialInstructions}
                                </p>
                              )}
                            </div>
                            <span className="font-medium text-stone-700">
                              ₹{line.lineTotal}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCheckoutPaymentMethod("pay_later");
                              setActiveTab("menu");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100"
                          >
                            <Plus className="h-3 w-3" />
                            Order More
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReorder(order)}
                            className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                          >
                            Reorder Items
                          </button>
                          {order.status === "new" && (
                            <button
                              type="button"
                              disabled={cancellingOrderId === order.id}
                              onClick={() => handleCancelOrder(order)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <XCircle className="h-3 w-3" />
                              {cancellingOrderId === order.id
                                ? "Cancelling..."
                                : "Cancel Order"}
                            </button>
                          )}
                        </div>
                        {!isCancelled &&
                          (order.paymentStatus !== "paid" ? (
                            <button
                              onClick={() => handlePayUpiForOrder(order)}
                              className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              <CreditCard className="h-3 w-3" />
                              Pay ₹{Math.max(0, order.totalAmount - order.paidAmount)}
                            </button>
                          ) : (
                            <span className="text-[11px] font-semibold text-emerald-700">
                              Digital Receipt Issued
                            </span>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </main>
        )}

        {/* TAB 3: LOYALTY & FEEDBACK */}
        {activeTab === "loyalty" && (
          <main className="space-y-4 px-4 pt-4 pb-8">
            <section className="rounded-2xl bg-gradient-to-br from-amber-900 via-stone-900 to-stone-950 p-5 text-white shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-amber-300 uppercase">
                    {settings.cafeName} Club
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold">
                    Dine & Earn Rewards
                  </h2>
                </div>
                <Gift className="h-7 w-7 text-amber-300" />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-300">
                Earn{" "}
                <strong className="text-white">
                  {settings.loyaltyPointsPer100} points per ₹100
                </strong>{" "}
                spent on every QR order. Redeem points directly at checkout for
                instant bill discounts!
              </p>

              <div className="mt-4">
                <label className="block text-[11px] font-medium text-amber-200">
                  Check your points balance (10-digit mobile)
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Try 9876543210"
                  className="mt-1 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-stone-400 focus:border-amber-400 focus:outline-none"
                />
                {loyaltyProfile && (
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-white/10 px-3 py-2.5 text-xs">
                    <div>
                      <p className="font-bold text-white">
                        {loyaltyProfile.name}
                      </p>
                      <p className="text-stone-300">
                        {loyaltyProfile.totalVisits} visits • ₹
                        {loyaltyProfile.totalSpent} spent
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-extrabold text-amber-300">
                        {loyaltyProfile.loyaltyPoints}
                      </span>
                      <span className="block text-[10px] text-amber-200">
                        PTS (= ₹{loyaltyProfile.loyaltyPoints})
                      </span>
                    </div>
                  </div>
                )}

                {customerPhone.replace(/\D/g, "").length === 10 && (
                  <div className="mt-3 rounded-xl border border-white/15 bg-white/10 p-3 text-xs">
                    <label className="block text-[11px] font-semibold text-amber-200">
                      Birthday (unlock free Birthday Treat offer!)
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        type="date"
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="flex-1 rounded-lg border border-white/20 bg-stone-900 px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={savingBirthday || !birthDate}
                        onClick={async () => {
                          setSavingBirthday(true);
                          try {
                            const r = await fetch("/api/customers", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                cafeId: activeCafeId,
                                phone: customerPhone,
                                name: customerName || undefined,
                                birthDate,
                              }),
                            });
                            if (r.ok) {
                              const d = await r.json();
                              setLoyaltyProfile(d.customer);
                              showToast("Birthday saved! Watch for your Birthday Treat offer.");
                            }
                          } finally {
                            setSavingBirthday(false);
                          }
                        }}
                        className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-stone-950 disabled:opacity-50"
                      >
                        {savingBirthday ? "Saving..." : "Save"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Feedback Card */}
            <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <h3 className="text-sm font-bold text-stone-900">
                Rate Your Cafe Experience
              </h3>
              <p className="mt-0.5 text-xs text-stone-500">
                Your feedback goes straight to the cafe owner.
              </p>

              {feedbackSent ? (
                <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-center text-emerald-900">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600" />
                  <p className="mt-1.5 text-xs font-bold">
                    Thank you! Your review has been shared.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitFeedback} className="mt-3 space-y-3">
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setRating(star)}
                        className="p-1 transition hover:scale-110"
                      >
                        <Star
                          className={`h-7 w-7 ${
                            star <= rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-stone-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="How was the coffee, food, and ordering speed?"
                    className="w-full rounded-xl border border-stone-200 p-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-stone-900 py-2.5 text-xs font-bold text-white transition hover:bg-stone-800"
                  >
                    Submit Feedback
                  </button>
                </form>
              )}
            </section>

            <p className="text-center text-[11px] text-stone-400">
              Customer Experience by{" "}
              <span className="font-semibold text-stone-600">
                {settings.poweredBy}
              </span>{" "}
              • Integrated with Petpooja POS
            </p>
          </main>
        )}
      </div>

      {/* Sticky Bottom Cart Bar */}
      {cartCount > 0 && activeTab === "menu" && (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto max-w-md px-4">
          <button
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-amber-800 px-4 py-3.5 text-white shadow-xl transition hover:bg-amber-900 active:scale-[0.99]"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <div className="text-left">
                <p className="text-xs font-bold">
                  {cartCount} {cartCount === 1 ? "item" : "items"} in cart
                </p>
                <p className="text-[11px] text-amber-100">
                  Est. total ₹{cartGrandTotal} (incl. GST & charges)
                </p>
              </div>
            </div>
            <span className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-amber-900">
              View Cart →
            </span>
          </button>
        </div>
      )}

      {/* Customization Modal */}
      {customizingItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  {customizingItem.name}
                </h3>
                <p className="text-xs text-stone-500">
                  Base price ₹{customizingItem.price}
                </p>
              </div>
              <button
                onClick={() => setCustomizingItem(null)}
                className="rounded-full bg-stone-100 p-1.5 text-stone-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {customizingItem.customizations.map((grp) => (
                <div key={grp.id}>
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-stone-800">
                      {grp.name}
                    </h4>
                    <span className="text-[10px] font-medium text-stone-400">
                      {grp.required ? "Required" : "Optional"} •{" "}
                      {grp.multiSelect ? "Select multiple" : "Pick 1"}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {grp.options.map((opt) => {
                      const active = (selectedOptions[grp.id] || []).includes(
                        opt.id
                      );
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleGroupOption(grp, opt.id)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs transition ${
                            active
                              ? "border-amber-700 bg-amber-50 font-semibold text-amber-950"
                              : "border-stone-200 bg-white text-stone-700"
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span>
                            {opt.priceDelta > 0
                              ? `+₹${opt.priceDelta}`
                              : "Included"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div>
                <label className="text-xs font-bold uppercase tracking-wide text-stone-800">
                  Special Kitchen Instructions
                </label>
                <input
                  type="text"
                  value={itemNote}
                  onChange={(e) => setItemNote(e.target.value)}
                  placeholder="e.g., Less ice, extra hot, no sugar..."
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:border-amber-700 focus:outline-none"
                />
              </div>
            </div>

            <button
              onClick={confirmCustomItem}
              className="mt-5 w-full rounded-xl bg-amber-800 py-3 text-sm font-bold text-white shadow-md hover:bg-amber-900"
            >
              Add to Cart
            </button>
          </div>
        </div>
      )}

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900">
                Your Order • {table.name}
              </h3>
              <button
                onClick={() => setCartOpen(false)}
                className="rounded-full bg-stone-100 p-1.5 text-stone-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {cart.map((line) => (
                <div
                  key={line.uid}
                  className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-stone-900">
                      {line.menuItem.name}
                    </p>
                    {line.selectedCustomizations.length > 0 && (
                      <p className="mt-0.5 text-[11px] text-stone-500">
                        {line.selectedCustomizations
                          .map((c) => c.optionLabel)
                          .join(", ")}
                      </p>
                    )}
                    {line.specialInstructions && (
                      <p className="mt-0.5 text-[11px] italic text-amber-800">
                        &ldquo;{line.specialInstructions}&rdquo;
                      </p>
                    )}
                    <p className="mt-1 text-xs font-semibold text-stone-700">
                      ₹{line.unitPrice * line.quantity}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-bold">
                    <button onClick={() => updateCartQty(line.uid, -1)}>
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span>{line.quantity}</span>
                    <button onClick={() => updateCartQty(line.uid, 1)}>
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Guest Details & Loyalty */}
            <div className="mt-4 space-y-2.5 rounded-2xl bg-stone-50 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-stone-600">
                Your Details (Optional — Earn Loyalty Points)
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your Name"
                  className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-base focus:border-amber-700 focus:outline-none sm:py-2 sm:text-xs"
                />
                <input
                  type="tel"
                  maxLength={10}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit Mobile"
                  className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-base focus:border-amber-700 focus:outline-none sm:py-2 sm:text-xs"
                />
              </div>

              {loyaltyProfile && loyaltyProfile.loyaltyPoints > 0 && (
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                  <span>
                    Redeem{" "}
                    <strong>
                      {Math.min(
                        loyaltyProfile.loyaltyPoints,
                        Math.floor(cartSubtotal * 0.25)
                      )}{" "}
                      pts
                    </strong>{" "}
                    (Avail: {loyaltyProfile.loyaltyPoints})
                  </span>
                  <input
                    type="checkbox"
                    checked={redeemPoints}
                    onChange={(e) => setRedeemPoints(e.target.checked)}
                    className="h-4 w-4 accent-amber-700"
                  />
                </label>
              )}

              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Promo / Coupon code (e.g. WELCOME10)"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-base uppercase focus:border-amber-700 focus:outline-none sm:text-xs"
              />
            </div>

            {/* Order Type: Dine-In vs Parcel */}
            <div className="mt-4 rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-stone-700">
                Dining Option (Dine-In / Parcel)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOrderMode("dine_in")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    orderMode === "dine_in"
                      ? "border-stone-900 bg-stone-900 text-white shadow-xs"
                      : "border-stone-200 bg-white text-stone-700"
                  }`}
                >
                  <Utensils className="h-4 w-4" />
                  Dine-In
                </button>
                <button
                  type="button"
                  onClick={() => setOrderMode("takeaway")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    orderMode === "takeaway"
                      ? "border-indigo-700 bg-indigo-700 text-white shadow-xs"
                      : "border-stone-200 bg-white text-stone-700"
                  }`}
                >
                  <Package className="h-4 w-4" />
                  Parcel (Takeaway)
                </button>
              </div>
            </div>

            {orderMode === "takeaway" ? (
              <div className="mt-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-950">
                <p className="font-bold">Parcel / Takeaway Order</p>
                <p className="mt-0.5 text-[11px] text-indigo-900/90">
                  Packed fresh for pickup with no table required and zero service charge. Live queue number & ready time shown after placing order.
                </p>
              </div>
            ) : (
              /* Table Number + QR Scanner + Keep Empty */
              <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wide text-amber-900">
                  Table Number (Optional)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCheckoutQrOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-stone-800"
                  >
                    <QrCode className="h-3 w-3 text-amber-400" />
                    Scan Table QR
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTable({
                        id: 0,
                        outletId: "OUT-01",
                        code: "COUNTER",
                        name: "No Table (Keep Empty)",
                        zone: "Counter / Dine-In",
                        seats: 1,
                        status: "available",
                        seatedAt: null,
                        guestName: null,
                        partySize: null,
                        assignedWaiter: null,
                        mergedWithCode: null,
                      })
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      table.code === "COUNTER"
                        ? "bg-amber-800 text-white"
                        : "border border-amber-300 bg-white text-amber-900"
                    }`}
                  >
                    Keep Empty
                  </button>
                </div>
              </div>

              {allTables && allTables.length > 0 ? (
                <select
                  aria-label="Table Number"
                  value={table.code}
                  onChange={(e) => {
                    if (e.target.value === "COUNTER") {
                      setTable({
                        id: 0,
                        outletId: "OUT-01",
                        code: "COUNTER",
                        name: "No Table (Keep Empty)",
                        zone: "Counter / Dine-In",
                        seats: 1,
                        status: "available",
                        seatedAt: null,
                        guestName: null,
                        partySize: null,
                        assignedWaiter: null,
                        mergedWithCode: null,
                      });
                      return;
                    }
                    const next = allTables.find(
                      (t) => t.code === e.target.value
                    );
                    if (next) setTable(next);
                  }}
                  className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900"
                >
                  <option value="COUNTER">Keep Empty (No Table Number)</option>
                  {allTables.map((t) => (
                    <option key={t.id} value={t.code}>
                      {t.name} ({t.zone})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-stone-900">
                  {table.code === "COUNTER"
                    ? "Kept Empty (No Table Number)"
                    : `${table.name} (${table.zone})`}
                </div>
              )}

              <p className="text-[11px] text-amber-900/90">
                {table.code === "COUNTER"
                  ? "Order will be sent to the kitchen & POS without a table number."
                  : `Order goes to Kitchen & POS. Waiter will be notified to serve water & food to ${table.name}.`}
              </p>
            </div>
            )}

            {/* Split Bill Option in Checkout */}
            <div className="mt-4 rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-800">
                  <Users className="h-4 w-4 text-amber-800" />
                  Split Bill with Friends?
                </span>
                <button
                  type="button"
                  onClick={() => setCheckoutSplitEnabled((v) => !v)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    checkoutSplitEnabled
                      ? "bg-amber-800 text-white"
                      : "border border-stone-300 bg-white text-stone-700"
                  }`}
                >
                  {checkoutSplitEnabled ? "Split ON" : "Split Bill"}
                </button>
              </div>

              {checkoutSplitEnabled && (
                <div className="mt-3 space-y-2.5 border-t border-stone-200 pt-2.5">
                  <div className="flex gap-1.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setCheckoutSplitMode("equal")}
                      className={`flex-1 rounded-lg py-1.5 ${
                        checkoutSplitMode === "equal"
                          ? "bg-stone-900 text-white"
                          : "border border-stone-200 bg-white text-stone-600"
                      }`}
                    >
                      Split Equally
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutSplitMode("custom")}
                      className={`flex-1 rounded-lg py-1.5 ${
                        checkoutSplitMode === "custom"
                          ? "bg-stone-900 text-white"
                          : "border border-stone-200 bg-white text-stone-600"
                      }`}
                    >
                      Custom Share (₹)
                    </button>
                  </div>

                  {checkoutSplitMode === "equal" ? (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-stone-600">
                        Diners:{" "}
                        <strong className="text-stone-900">
                          ₹{checkoutShareAmount} each
                        </strong>
                      </span>
                      <div className="flex items-center gap-1">
                        {[2, 3, 4, 5, 6].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setCheckoutSplitCount(n)}
                            className={`h-7 w-7 rounded-lg text-xs font-bold ${
                              checkoutSplitCount === n
                                ? "bg-amber-800 text-white"
                                : "border border-stone-200 bg-white text-stone-700"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <input
                      type="number"
                      min={1}
                      max={cartGrandTotal}
                      value={checkoutCustomShare}
                      onChange={(e) => setCheckoutCustomShare(e.target.value)}
                      placeholder={`Your share ₹ (total ₹${cartGrandTotal})`}
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-base focus:border-amber-700 focus:outline-none sm:text-xs"
                    />
                  )}
                </div>
              )}
            </div>

            {/* Payment Option Selection at Checkout */}
            <div className="mt-4 space-y-2 rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-stone-700">
                Payment Method
              </p>
              {unpaidOrders.length > 0 && (
                <p className="rounded-lg bg-amber-100/80 px-2.5 py-1.5 text-[11px] font-medium text-amber-950">
                  Open Running Bill: <strong>₹{unpaidTotal} Due</strong> ({unpaidOrders.length} orders). Choose <strong>Continue Bill</strong> to add this to your tab &amp; pay together later.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCheckoutPaymentMethod("upi")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    checkoutPaymentMethod === "upi"
                      ? "border-emerald-700 bg-emerald-50 text-emerald-900 shadow-xs"
                      : "border-stone-200 bg-white text-stone-700"
                  }`}
                >
                  <QrCode className="h-4 w-4 text-emerald-700" />
                  Pay Online (UPI)
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutPaymentMethod("cash")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    checkoutPaymentMethod === "cash"
                      ? "border-amber-800 bg-amber-50 text-amber-950 shadow-xs"
                      : "border-stone-200 bg-white text-stone-700"
                  }`}
                >
                  <Wallet className="h-4 w-4 text-amber-800" />
                  Pay in Cash
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutPaymentMethod("pay_later");
                    setCheckoutSplitEnabled(false);
                  }}
                  className={`col-span-2 flex flex-col items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    checkoutPaymentMethod === "pay_later"
                      ? "border-stone-900 bg-stone-900 text-white shadow-xs"
                      : "border-amber-300 bg-amber-50/70 text-amber-950 hover:bg-amber-50"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Receipt className="h-3.5 w-3.5" />
                    Continue Bill (Pay Later)
                  </span>
                  <span
                    className={`mt-0.5 text-[10px] font-medium ${
                      checkoutPaymentMethod === "pay_later"
                        ? "text-stone-300"
                        : "text-amber-800"
                    }`}
                  >
                    Send to kitchen now &amp; pay combined bill when finished
                  </span>
                </button>
              </div>
            </div>

            {/* Bill Breakdown */}
            <div className="mt-4 space-y-1.5 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{cartSubtotal.toFixed(2)}</span>
              </div>
              {redeemablePts > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Loyalty Discount</span>
                  <span>-₹{redeemablePts.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>GST ({settings.gstRate}%)</span>
                <span>₹{cartGst.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>
                  Service Charge (
                  {orderMode === "dine_in" ? `${settings.serviceChargeRate}%` : "Parcel ₹0"})
                </span>
                <span>₹{cartSvc.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-bold text-stone-900">
                <span>Total Payable</span>
                <span>₹{cartGrandTotal}</span>
              </div>
              {checkoutSplitEnabled && (
                <div className="flex justify-between text-xs font-bold text-amber-900">
                  <span>Your Split Share</span>
                  <span>₹{checkoutShareAmount}</span>
                </div>
              )}
            </div>

            <button
              onClick={handlePlaceOrder}
              disabled={placingOrder}
              className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white shadow-md transition disabled:opacity-50 ${
                checkoutPaymentMethod === "upi"
                  ? "bg-emerald-700 hover:bg-emerald-800"
                  : checkoutPaymentMethod === "pay_later"
                    ? "bg-stone-900 hover:bg-stone-800"
                    : "bg-amber-800 hover:bg-amber-900"
              }`}
            >
              <ChefHat className="h-4 w-4" />
              {placingOrder
                ? "Sending to Kitchen & Petpooja..."
                : checkoutPaymentMethod === "pay_later"
                  ? `Send to Kitchen & Continue Bill • ₹${cartGrandTotal}`
                  : checkoutPaymentMethod === "upi"
                    ? checkoutSplitEnabled
                      ? `Place Order & Pay Share • ₹${checkoutShareAmount}`
                      : `Place Order & Pay Online • ₹${cartGrandTotal}`
                    : checkoutSplitEnabled
                      ? `Place Split Order (Cash) • ₹${checkoutShareAmount} each`
                      : `Place Order (Pay Cash) • ₹${cartGrandTotal}`}
            </button>
          </div>
        </div>
      )}

      {/* Waiter Call Modal */}
      {waiterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Request Assistance • {table.name}
                </h3>
                <p className="text-xs text-stone-500">
                  Staff receive an instant live alert on their dashboard.
                </p>
              </div>
              <button
                onClick={() => setWaiterModalOpen(false)}
                className="rounded-full bg-stone-100 p-1.5 text-stone-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                onClick={() => handleWaiterCall("waiter")}
                disabled={sendingWaiter}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs font-bold text-stone-800 hover:border-amber-700 hover:bg-amber-50"
              >
                <HandPlatter className="h-5 w-5 text-amber-800" />
                Call Waiter
              </button>
              <button
                onClick={() => handleWaiterCall("water")}
                disabled={sendingWaiter}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs font-bold text-stone-800 hover:border-amber-700 hover:bg-amber-50"
              >
                <Droplets className="h-5 w-5 text-sky-600" />
                Water Refill
              </button>
              <button
                onClick={() => handleWaiterCall("cutlery")}
                disabled={sendingWaiter}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs font-bold text-stone-800 hover:border-amber-700 hover:bg-amber-50"
              >
                <Utensils className="h-5 w-5 text-stone-700" />
                Cutlery / Napkins
              </button>
              <button
                onClick={() => handleWaiterCall("bill_help")}
                disabled={sendingWaiter}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs font-bold text-stone-800 hover:border-amber-700 hover:bg-amber-50"
              >
                <Receipt className="h-5 w-5 text-emerald-700" />
                Bill Assistance
              </button>
            </div>

            <input
              type="text"
              value={waiterNote}
              onChange={(e) => setWaiterNote(e.target.value)}
              placeholder="Optional note (e.g., baby chair, tissues, extra cups)"
              className="mt-3 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-xs focus:border-amber-700 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* UPI Payment QR & Intent Modal */}
      {upiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 text-center shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                UPI Instant Pay
              </span>
              <button
                onClick={() => setUpiModal(null)}
                className="rounded-full bg-stone-100 p-1 text-stone-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-2 text-base font-bold text-stone-900">
              Pay ₹{upiModal.amount} for {upiModal.orderNumber}
            </h3>
            <p className="text-xs text-stone-500">
              Scan with GPay, PhonePe, Paytm, or BHIM
            </p>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={upiModal.qrDataUrl}
              alt="UPI QR Code"
              className="mx-auto mt-3 h-48 w-48 rounded-2xl border border-stone-200 p-2"
            />

            <p className="mt-2 text-[11px] text-stone-500">
              Merchant VPA: <strong>{settings.upiVpa}</strong>
            </p>

            <div className="mt-4 space-y-2">
              <a
                href={upiModal.upiUrl}
                className="block w-full rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800"
              >
                Open UPI App on Phone
              </a>
              <button
                onClick={handleConfirmUpiPaid}
                disabled={payingBusy}
                className="w-full rounded-xl border border-emerald-700 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100"
              >
                {payingBusy
                  ? "Confirming..."
                  : "Simulate / Confirm UPI Payment Success"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUpiModal(null);
                  setCheckoutPaymentMethod("pay_later");
                  setActiveTab("menu");
                  showToast("Bill kept open — order more items and pay once at the end!");
                }}
                className="w-full rounded-xl border border-amber-300 bg-amber-50 py-2.5 text-xs font-bold text-amber-950 transition hover:bg-amber-100"
              >
                + Continue Bill / Order More (Pay Later)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Inline QR Scanner Modal */}
      {checkoutQrOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-900">
                Scan Table QR Code
              </h3>
              <button
                type="button"
                onClick={() => setCheckoutQrOpen(false)}
                className="rounded-full bg-stone-100 p-1.5 text-stone-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <QrScanner
              compact
              tables={allTables || [table]}
              onDetectedCode={(code) => {
                const match = (allTables || []).find(
                  (t) => t.code.toUpperCase() === code.toUpperCase()
                );
                if (match) {
                  setTable(match);
                  showToast(`Selected ${match.name}`);
                } else if (code === "COUNTER") {
                  setTable({
                    id: 0,
                    outletId: "OUT-01",
                    code: "COUNTER",
                    name: "No Table (Keep Empty)",
                    zone: "Counter / Dine-In",
                    seats: 1,
                    status: "available",
                    seatedAt: null,
                    guestName: null,
                    partySize: null,
                    assignedWaiter: null,
                    mergedWithCode: null,
                  });
                }
                setCheckoutQrOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
