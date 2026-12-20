import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { ensureStoreReady, getMenuItems, getOrders } from "@/lib/db";
import { computeKitchenQueue } from "@/lib/queue";
import type { OrderRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

function sanitizeCustomerOrder(order: OrderRecord): OrderRecord {
  return {
    ...order,
    customerPhone: "",
    deliveryAddress: "",
  };
}

export async function GET(req: NextRequest) {
  await ensureStoreReady();
  const outletId = req.nextUrl.searchParams.get("outletId") || "OUT-01";
  const idsParam = req.nextUrl.searchParams.get("orderIds") || "";
  const requestedIds = idsParam
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);

  const allOrders = getOrders({ outletId });
  const menuItems = getMenuItems(outletId);
  const snapshot = computeKitchenQueue(allOrders, menuItems);

  const positionsByOrderId: Record<
    number,
    {
      queueNumber: number;
      totalInLine: number;
      ordersAhead: number;
      basePrepMins: number;
      estimatedWaitMins: number;
      estimatedReadyAt: string;
      elapsedMins: number;
      isSingleDish: boolean;
      primaryBatchDish: string;
      primaryBatchOrderCount: number;
      queueReason: string;
    }
  > = {};

  for (const q of snapshot.queuedOrders) {
    positionsByOrderId[q.order.id] = {
      queueNumber: q.queueNumber,
      totalInLine: q.totalInLine,
      ordersAhead: q.ordersAhead,
      basePrepMins: q.basePrepMins,
      estimatedWaitMins: q.estimatedWaitMins,
      estimatedReadyAt: q.estimatedReadyAt,
      elapsedMins: q.elapsedMins,
      isSingleDish: q.isSingleDish,
      primaryBatchDish: q.primaryBatchDish,
      primaryBatchOrderCount: q.primaryBatchOrderCount,
      queueReason: q.queueReason,
    };
  }

  const session = await getAdminSession();
  const trackedOrders =
    requestedIds.length > 0
      ? getOrders()
          .filter((o) => requestedIds.includes(o.id))
          .map((o) => (session ? o : sanitizeCustomerOrder(o)))
      : [];

  return NextResponse.json({
    generatedAt: snapshot.generatedAt,
    outletId,
    totalInLine: snapshot.totalInLine,
    totalDishUnits: snapshot.totalDishUnits,
    avgWaitMins: snapshot.avgWaitMins,
    maxWaitMins: snapshot.maxWaitMins,
    readyCount: snapshot.readyCount,
    positionsByOrderId,
    trackedOrders,
    ...(session ? { dishBatches: snapshot.dishBatches } : {}),
  });
}
