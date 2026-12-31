import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  createOrder,
  enqueuePrintJob,
  flushStoreToSupabase,
  getOrders,
  getSettings,
  logActivity,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { pushOrderToPetpooja } from "@/lib/petpooja";
import { withTenantContext } from "@/lib/tenant";
import type { OrderType, SelectedCustomization } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async ({ session }) => {
    const tableCode = req.nextUrl.searchParams.get("tableCode") || undefined;
    const outletId = req.nextUrl.searchParams.get("outletId") || undefined;
    const orderType = (req.nextUrl.searchParams.get("orderType") ||
      undefined) as OrderType | undefined;
    if (!tableCode) {
      if (!session) {
        return NextResponse.json(
          { error: "Staff login required" },
          { status: 401 }
        );
      }
    }
    const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "1";
    const orders = getOrders({ outletId, tableCode, activeOnly, orderType });
    return NextResponse.json({ orders });
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      cafeId?: string;
      cafeSlug?: string;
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
      paymentMethod?: "upi" | "cash" | "card" | "pay_later";
      items: {
        menuItemId: number;
        quantity: number;
        selectedCustomizations: SelectedCustomization[];
        specialInstructions?: string;
      }[];
    };

    return await withTenantContext(
      req,
      async ({ session }) => {
        const orderType = body.orderType || "dine_in";
        if (
          (orderType === "dine_in" && !body.tableCode) ||
          !Array.isArray(body.items) ||
          body.items.length === 0
        ) {
          return NextResponse.json(
            { error: "Valid tableCode (for dine-in) and items are required" },
            { status: 400 }
          );
        }

        if (body.manualDiscount && body.manualDiscount > 0 && !session) {
          return NextResponse.json(
            { error: "Staff login required to apply manual discounts" },
            { status: 401 }
          );
        }

        const created = createOrder(body);
        enqueuePrintJob({
          outletId: created.outletId,
          jobType: "kot",
          targetPrinter: "kitchen",
          orderNumber: created.orderNumber,
          payload: {
            orderNumber: created.orderNumber,
            orderType: created.orderType,
            tableCode: created.tableCode,
            tableName: created.tableName,
            items: created.items.map((l) => ({
              itemName: l.itemName,
              quantity: l.quantity,
              station: l.station,
              specialInstructions: l.specialInstructions,
            })),
          },
        });
        logActivity({
          outletId: created.outletId,
          actorName: session?.name || created.customerName,
          actorRole: session?.role || "guest",
          action: "ORDER_CREATED",
          details: `${created.orderNumber} (${created.orderType}) for ${created.tableName} • ₹${created.totalAmount}`,
        });

        publishRealtime("order_created", created.tableCode, {
          orderId: created.id,
          orderNumber: created.orderNumber,
        });
        if (
          created.tableCode &&
          created.tableCode !== "COUNTER" &&
          created.tableCode !== "TAKEAWAY" &&
          created.tableCode !== "DELIVERY"
        ) {
          publishRealtime("waiter_call_created", created.tableCode, {
            requestType: "water",
            orderNumber: created.orderNumber,
          });
        }
        publishRealtime("inventory_updated", undefined, {
          orderId: created.id,
        });

        const syncedOrder = await pushOrderToPetpooja(created);
        await flushStoreToSupabase();

        if (syncedOrder.paymentMethod === "upi") {
          const settings = getSettings();
          const upiUrl = `upi://pay?pa=${encodeURIComponent(
            settings.upiVpa
          )}&pn=${encodeURIComponent(
            settings.upiMerchantName
          )}&am=${syncedOrder.totalAmount.toFixed(2)}&cu=INR&tr=${encodeURIComponent(
            syncedOrder.orderNumber
          )}&tn=${encodeURIComponent(
            `${syncedOrder.tableName} Order ${syncedOrder.orderNumber}`
          )}`;
          const upiQrDataUrl = await QRCode.toDataURL(upiUrl, {
            width: 240,
            margin: 2,
          });
          return NextResponse.json(
            { order: syncedOrder, upiUrl, upiQrDataUrl },
            { status: 201 }
          );
        }

        return NextResponse.json({ order: syncedOrder }, { status: 201 });
      },
      body.cafeSlug || body.cafeId
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to place order" },
      { status: 400 }
    );
  }
}
