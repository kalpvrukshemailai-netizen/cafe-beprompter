import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { canAccess } from "@/lib/auth";
import {
  editOrderItems,
  flushStoreToSupabase,
  getOrderById,
  getSettings,
  logActivity,
  recordPartialOrFullPayment,
  refundOrderPayment,
  updateOrderDispatch,
  updateOrderPayment,
  updateOrderStatus,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { withTenantContext } from "@/lib/tenant";
import type { DispatchStatus, OrderStatus } from "@/lib/types";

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

    const body = (await req.json()) as {
      cafeId?: string;
      cafeSlug?: string;
      status?: OrderStatus;
      cancelReason?: string;
      customerCancel?: boolean;
      orderNumber?: string;
      dispatchStatus?: DispatchStatus;
      paymentAction?:
        | "initiate_upi"
        | "pay_cash"
        | "mark_paid"
        | "record_payment"
        | "refund";
      paymentMethod?: "upi" | "cash" | "card";
      paymentAmount?: number;
      paymentNote?: string;
      attemptStatus?: "success" | "failed";
      refundAmount?: number;
      refundReason?: string;
      editOrder?: {
        addItem?: {
          menuItemId: number;
          quantity: number;
          specialInstructions?: string;
        };
        updateItemQty?: { orderItemId: number; quantity: number };
        discountAmount?: number;
        discountReason?: string;
      };
    };

    return await withTenantContext(
      req,
      async ({ session }) => {
        const existing = getOrderById(orderId);
        if (!existing) {
          return NextResponse.json({ error: "Order not found" }, { status: 404 });
        }

    const isAllowedCustomerCancel =
      !session &&
      body.status === "cancelled" &&
      body.customerCancel === true &&
      typeof body.orderNumber === "string" &&
      body.orderNumber.trim().toUpperCase() ===
        existing.orderNumber.toUpperCase() &&
      existing.status === "new";

    const requiresStaff =
      (Boolean(body.status) && !isAllowedCustomerCancel) ||
      Boolean(body.dispatchStatus) ||
      Boolean(body.editOrder) ||
      body.paymentAction === "refund" ||
      (body.paymentAction === "mark_paid" && body.paymentMethod !== "upi") ||
      (body.paymentAction === "record_payment" && body.paymentMethod !== "upi");

    if (requiresStaff && !session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }

    // Controlled cancellations, discounts & refunds require manager/owner/cashier (or kitchen cancelling unstarted order)
    if (
      session &&
      (body.status === "cancelled" ||
        body.paymentAction === "refund" ||
        typeof body.editOrder?.discountAmount === "number") &&
      !canAccess(session.role, ["owner", "manager", "cashier"])
    ) {
      return NextResponse.json(
        { error: "Manager or Cashier permission required for this action" },
        { status: 403 }
      );
    }

    let updated = existing;

    if (body.editOrder) {
      const next = editOrderItems(orderId, body.editOrder);
      if (next) updated = next;
      logActivity({
        outletId: updated.outletId,
        actorName: session?.name || "Staff",
        actorRole: session?.role || "manager",
        action: "ORDER_EDITED",
        details: `Edited ${updated.orderNumber} (Total now ₹${updated.totalAmount})`,
      });
      publishRealtime("order_updated", updated.tableCode, {
        orderId: updated.id,
      });
    }

    if (body.status) {
      const next = updateOrderStatus(orderId, body.status, body.cancelReason);
      if (next) updated = next;
      logActivity({
        outletId: updated.outletId,
        actorName: session?.name || "Staff",
        actorRole: session?.role || "kitchen",
        action:
          body.status === "cancelled" ? "ORDER_CANCELLED" : "ORDER_STATUS",
        details: `${updated.orderNumber} -> ${body.status}${
          body.cancelReason ? ` (${body.cancelReason})` : ""
        }`,
      });
      publishRealtime("order_updated", updated.tableCode, {
        orderId: updated.id,
        status: updated.status,
      });
      if (body.status === "ready") {
        publishRealtime("waiter_call_created", updated.tableCode, {
          requestType: "assistance",
          orderNumber: updated.orderNumber,
        });
      }
      if (body.status === "served") {
        publishRealtime("waiter_call_updated", updated.tableCode, {
          orderNumber: updated.orderNumber,
        });
      }
    }

    if (body.dispatchStatus) {
      const next = updateOrderDispatch(orderId, body.dispatchStatus);
      if (next) updated = next;
      logActivity({
        outletId: updated.outletId,
        actorName: session?.name || "Staff",
        actorRole: session?.role || "waiter",
        action: "DISPATCH_UPDATED",
        details: `${updated.orderNumber} dispatch -> ${body.dispatchStatus}`,
      });
      publishRealtime("order_updated", updated.tableCode, {
        orderId: updated.id,
        dispatchStatus: updated.dispatchStatus,
      });
    }

    if (body.paymentAction === "initiate_upi") {
      const next = updateOrderPayment(orderId, {
        paymentMethod: "upi",
        paymentStatus: "upi_pending",
      });
      if (next) updated = next;
      const settings = getSettings();
      const amountDue =
        typeof body.paymentAmount === "number" && body.paymentAmount > 0
          ? body.paymentAmount
          : Math.max(1, updated.totalAmount - updated.paidAmount);
      const upiUrl = `upi://pay?pa=${encodeURIComponent(
        settings.upiVpa
      )}&pn=${encodeURIComponent(
        settings.upiMerchantName
      )}&am=${amountDue.toFixed(2)}&cu=INR&tr=${encodeURIComponent(
        updated.orderNumber
      )}&tn=${encodeURIComponent(
        `${updated.tableName} Order ${updated.orderNumber}`
      )}`;
      const upiQrDataUrl = await QRCode.toDataURL(upiUrl, {
        width: 240,
        margin: 2,
      });
      await flushStoreToSupabase();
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
      logActivity({
        outletId: updated.outletId,
        actorName: session?.name || "Customer UPI",
        actorRole: session?.role || "guest",
        action: "PAYMENT_SETTLED",
        details: `${updated.orderNumber} paid ₹${updated.totalAmount} via ${(
          body.paymentMethod || "upi"
        ).toUpperCase()}`,
      });
      publishRealtime("payment_updated", updated.tableCode, {
        orderId: updated.id,
        paymentStatus: "paid",
      });
    }

    if (body.paymentAction === "record_payment") {
      const next = recordPartialOrFullPayment(orderId, {
        method: body.paymentMethod || "cash",
        amount: body.paymentAmount,
        note: body.paymentNote,
        attemptStatus: body.attemptStatus,
      });
      if (next) updated = next;
      logActivity({
        outletId: updated.outletId,
        actorName: session?.name || "Customer",
        actorRole: session?.role || "guest",
        action: "SPLIT_PAYMENT_RECORDED",
        details: `${updated.orderNumber} ${body.attemptStatus || "success"} ${
          body.paymentMethod || "cash"
        } ₹${body.paymentAmount || updated.totalAmount}`,
      });
      publishRealtime("payment_updated", updated.tableCode, {
        orderId: updated.id,
        paymentStatus: updated.paymentStatus,
      });
    }

    if (body.paymentAction === "refund") {
      const next = refundOrderPayment(orderId, {
        amount: body.refundAmount || existing.paidAmount,
        reason: body.refundReason || "Customer refund",
      });
      if (next) updated = next;
      logActivity({
        outletId: updated.outletId,
        actorName: session?.name || "Manager",
        actorRole: session?.role || "manager",
        action: "PAYMENT_REFUNDED",
        details: `Refunded ₹${body.refundAmount || existing.paidAmount} on ${
          updated.orderNumber
        } (${body.refundReason || "Customer refund"})`,
      });
      publishRealtime("payment_updated", updated.tableCode, {
        orderId: updated.id,
        paymentStatus: updated.paymentStatus,
      });
    }

    await flushStoreToSupabase();
    return NextResponse.json({ order: updated });
      },
      body.cafeSlug || body.cafeId
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order" },
      { status: 500 }
    );
  }
}
