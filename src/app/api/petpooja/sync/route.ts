import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  ensureStoreReady,
  flushStoreToSupabase,
  getOrderById,
  getPetpoojaLogs,
  getSettings,
} from "@/lib/db";
import {
  processPetpoojaStatusWebhook,
  pushOrderToPetpooja,
} from "@/lib/petpooja";
import type { OrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureStoreReady();
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin login required" }, { status: 401 });
  }
  const settings = getSettings();
  const logs = getPetpoojaLogs();
  return NextResponse.json({
    mode: settings.petpoojaMode,
    restaurantId: settings.petpoojaRestaurantId,
    connected: settings.petpoojaConnected,
    lastSyncAt: settings.petpoojaLastSyncAt,
    logs,
  });
}

export async function POST(req: NextRequest) {
  try {
    await ensureStoreReady();
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Admin login required" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as {
      action: "retry_order" | "webhook_status";
      orderId?: number;
      orderNumber?: string;
      posStatus?: OrderStatus;
      markPaid?: boolean;
      paymentMethod?: "upi" | "cash";
    };

    if (body.action === "retry_order") {
      if (!body.orderId) {
        return NextResponse.json(
          { error: "orderId is required" },
          { status: 400 }
        );
      }
      const order = getOrderById(body.orderId);
      if (!order) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      const synced = await pushOrderToPetpooja(order);
      await flushStoreToSupabase();
      return NextResponse.json({ order: synced });
    }

    if (body.action === "webhook_status") {
      if (!body.orderNumber) {
        return NextResponse.json(
          { error: "orderNumber is required" },
          { status: 400 }
        );
      }
      const updated = processPetpoojaStatusWebhook({
        orderNumber: body.orderNumber,
        posStatus: body.posStatus,
        markPaid: body.markPaid,
        paymentMethod: body.paymentMethod,
      });
      await flushStoreToSupabase();
      return NextResponse.json({ order: updated });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Petpooja sync failed" },
      { status: 400 }
    );
  }
}
