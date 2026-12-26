import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  flushStoreToSupabase,
  getOrderByNumber,
  logActivity,
  recordPartialOrFullPayment,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "";
    const sig = req.headers.get("x-razorpay-signature") || "";

    if (webhookSecret) {
      const expected = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");
      const a = Buffer.from(sig);
      const b = Buffer.from(expected);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json(
          { error: "Invalid Razorpay signature" },
          { status: 401 }
        );
      }
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            amount?: number;
            method?: string;
            notes?: {
              cafeId?: string;
              orderNumber?: string;
            };
          };
        };
      };
    };

    const paymentEntity = payload.payload?.payment?.entity;
    const orderNumber = paymentEntity?.notes?.orderNumber;
    const cafeId = paymentEntity?.notes?.cafeId || "default";

    if (!orderNumber) {
      return NextResponse.json({ ok: true, ignored: "No orderNumber in notes" });
    }

    return await withTenantContext(
      req,
      async () => {
        const order = getOrderByNumber(orderNumber);
        if (!order) {
          return NextResponse.json(
            { error: "Order not found" },
            { status: 404 }
          );
        }

        const amountInr =
          typeof paymentEntity?.amount === "number"
            ? Math.round(paymentEntity.amount / 100)
            : order.totalAmount;

        const method =
          paymentEntity?.method === "card"
            ? "card"
            : paymentEntity?.method === "cash"
              ? "cash"
              : "upi";

        const updated = recordPartialOrFullPayment(order.id, {
          method,
          amount: amountInr,
          note: `Razorpay webhook (${payload.event || "payment.captured"})`,
          attemptStatus: "success",
        });

        logActivity({
          outletId: order.outletId,
          actorName: "Razorpay Gateway",
          actorRole: "system",
          action: "GATEWAY_PAYMENT_CAPTURED",
          details: `${order.orderNumber} ₹${amountInr} captured via ${method.toUpperCase()}`,
        });

        publishRealtime("payment_updated", order.tableCode, {
          orderId: order.id,
          paymentStatus: updated?.paymentStatus,
        });
        await flushStoreToSupabase();

        return NextResponse.json({ ok: true, order: updated });
      },
      cafeId
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook error" },
      { status: 400 }
    );
  }
}
