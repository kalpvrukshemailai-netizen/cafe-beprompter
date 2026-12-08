import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { getAdminSession } from "@/lib/auth";
import { createOrder, getOrders, getSettings } from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { pushOrderToPetpooja } from "@/lib/petpooja";
import type { SelectedCustomization } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const tableCode = req.nextUrl.searchParams.get("tableCode") || undefined;
  if (!tableCode) {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Admin login required" },
        { status: 401 }
      );
    }
  }
  const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "1";
  const orders = getOrders({ tableCode, activeOnly });
  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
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
    };

    if (!body.tableCode || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: "tableCode and non-empty items array are required" },
        { status: 400 }
      );
    }

    const created = createOrder(body);
    publishRealtime("order_created", created.tableCode, {
      orderId: created.id,
      orderNumber: created.orderNumber,
    });

    const syncedOrder = await pushOrderToPetpooja(created);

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
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to place order" },
      { status: 400 }
    );
  }
}
