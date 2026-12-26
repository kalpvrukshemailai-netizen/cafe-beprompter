import { NextRequest, NextResponse } from "next/server";
import {
  flushStoreToSupabase,
  getMenuItems,
  getOrders,
  getSettings,
  getTableByCode,
  getWaiterCalls,
  logActivity,
  updateTableStatus,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { computeKitchenQueue } from "@/lib/queue";
import { withTenantContext } from "@/lib/tenant";
import type { TableStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  return withTenantContext(req, async () => {
    const { code } = await context.params;
  const upper = code.toUpperCase();
  const table =
    upper === "COUNTER"
      ? {
          id: 0,
          outletId: "OUT-01",
          code: "COUNTER",
          name: "No Table (Keep Empty)",
          zone: "Counter / Dine-In",
          seats: 1,
          status: "available" as const,
          seatedAt: null,
          guestName: null,
          partySize: null,
          assignedWaiter: null,
          mergedWithCode: null,
        }
      : getTableByCode(code);
  if (!table) {
    return NextResponse.json({ error: "Table not found" }, { status: 404 });
  }
  const orders = getOrders({ tableCode: table.code }).filter(
    (o) => o.status !== "cancelled"
  );
  const waiterCalls = getWaiterCalls(true).filter(
    (w) => w.tableCode.toUpperCase() === table.code.toUpperCase()
  );
  const settings = getSettings();
  const outletOrders = getOrders({ outletId: table.outletId });
  const queue = computeKitchenQueue(
    outletOrders,
    getMenuItems(table.outletId)
  );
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
  for (const q of queue.queuedOrders) {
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
  return NextResponse.json({
    table,
    orders,
    waiterCalls,
    settings,
    queueSummary: {
      totalInLine: queue.totalInLine,
      totalDishUnits: queue.totalDishUnits,
      avgWaitMins: queue.avgWaitMins,
      readyCount: queue.readyCount,
      positionsByOrderId,
    },
  });
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  return withTenantContext(req, async ({ session }) => {
    if (!session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }
  const { code } = await context.params;
  const body = (await req.json()) as {
    status?: TableStatus;
    guestName?: string | null;
    partySize?: number | null;
    assignedWaiter?: string | null;
  };
  if (!body.status) {
    return NextResponse.json({ error: "status is required" }, { status: 400 });
  }
  const table = updateTableStatus(code, body.status, {
    guestName: body.guestName,
    partySize: body.partySize,
    assignedWaiter: body.assignedWaiter,
  });
  if (!table) {
    return NextResponse.json({ error: "Table not found" }, { status: 404 });
  }
  logActivity({
    outletId: table.outletId,
    actorName: session.name,
    actorRole: session.role,
    action: "TABLE_STATUS_CHANGED",
    details: `${table.code} marked ${body.status}${
      body.guestName ? ` (${body.guestName})` : ""
    }`,
  });
  publishRealtime("table_updated", table.code, { status: table.status });
  await flushStoreToSupabase();
  return NextResponse.json({ table });
  });
}
