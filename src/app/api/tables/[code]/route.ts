import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  getOrders,
  getSettings,
  getTableByCode,
  getWaiterCalls,
  updateTableStatus,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import type { TableInfo } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const table = getTableByCode(code);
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
  return NextResponse.json({ table, orders, waiterCalls, settings });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Admin login required" },
      { status: 401 }
    );
  }
  const { code } = await context.params;
  const body = (await req.json()) as { status?: TableInfo["status"] };
  if (!body.status) {
    return NextResponse.json({ error: "status is required" }, { status: 400 });
  }
  const table = updateTableStatus(code, body.status);
  if (!table) {
    return NextResponse.json({ error: "Table not found" }, { status: 404 });
  }
  publishRealtime("table_updated", table.code, { status: table.status });
  return NextResponse.json({ table });
}
