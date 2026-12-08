import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { getAdminSession } from "@/lib/auth";
import {
  getOrderById,
  getSettings,
  updateOrderPayment,
  updateOrderStatus,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import type { OrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isFinite(orderId)) {
      return NextResponse.json({ error: "Invalid order id" }, { status: 400 });
    }

    const existing = getOrderById(orderId);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const body = (await req.json()) as {
      status?: OrderStatus;
      paymentAction?: "initiate_upi" | "pay_cash" | "mark_paid";
      paymentMethod?: "upi" | "cash";
    };

    const requiresAdmin =
      Boolean(body.status) ||
      (body.paymentAction === "mark_paid" && body.paymentMethod === "cash");
    if (requiresAdmin) {
      const session = await getAdminSession();
      if (!session) {
        return NextResponse.json(
          { error: "Admin login required" },
          { status: 401 }
        );
      }
    }

    let updated = existing;

    if (body.status) {
      const next = updateOrderStatus(orderId, body.status);
      if (next) updated = next;
      publishRealtime("order_updated", updated.tableCode, {
        orderId: updated.id,
        status: updated.status,
      });
    }

    if (body.paymentAction === "initiate_upi") {
      const next = updateOrderPayment(orderId, {
        paymentMethod: "upi",
        paymentStatus: "upi_pending",
      });
      if (next) updated = next;
      const settings = getSettings();
      const upiUrl = `upi://pay?pa=${encodeURIComponent(
        settings.upiVpa
      )}&pn=${encodeURIComponent(
        settings.upiMerchantName
      )}&am=${updated.totalAmount.toFixed(2)}&cu=INR&tr=${encodeURIComponent(
        updated.orderNumber
      )}&tn=${encodeURIComponent(
        `${updated.tableName} Order ${updated.orderNumber}`
      )}`;
      const upiQrDataUrl = await QRCode.toDataURL(upiUrl, {
        width: 240,
        margin: 2,
      });
      publishRealtime("payment_updated", updated.tableCode, {
        orderId: updated.id,
        paymentStatus: updated.paymentStatus,
      });
      return NextResponse.json({ order: updated, upiUrl, upiQrDataUrl });
    }

    if (body.paymentAction === "pay_cash") {
      const next = updateOrderPayment(orderId, {
        paymentMethod: "cash",
        paymentStatus: "pending_cash",
      });
      if (next) updated = next;
      publishRealtime("payment_updated", updated.tableCode, {
        orderId: updated.id,
        paymentStatus: updated.paymentStatus,
      });
    }

    if (body.paymentAction === "mark_paid") {
      const next = updateOrderPayment(orderId, {
        paymentMethod: body.paymentMethod || existing.paymentMethod || "upi",
        paymentStatus: "paid",
      });
      if (next) updated = next;
      publishRealtime("payment_updated", updated.tableCode, {
        orderId: updated.id,
        paymentStatus: "paid",
      });
    }

    return NextResponse.json({ order: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order" },
      { status: 500 }
    );
  }
}
