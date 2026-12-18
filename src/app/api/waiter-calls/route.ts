import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  createWaiterCall,
  ensureStoreReady,
  flushStoreToSupabase,
  getWaiterCalls,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import type { WaiterRequestType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureStoreReady();
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Staff login required" },
      { status: 401 }
    );
  }
  const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "1";
  const outletId = req.nextUrl.searchParams.get("outletId") || undefined;
  const calls = getWaiterCalls(activeOnly, outletId);
  return NextResponse.json({ waiterCalls: calls });
}

export async function POST(req: NextRequest) {
  try {
    await ensureStoreReady();
    const body = (await req.json()) as {
      tableCode: string;
      requestType?: WaiterRequestType;
      note?: string;
    };

    if (!body.tableCode) {
      return NextResponse.json(
        { error: "tableCode is required" },
        { status: 400 }
      );
    }

    const call = createWaiterCall({
      tableCode: body.tableCode,
      requestType: body.requestType || "waiter",
      note: body.note,
    });

    publishRealtime("waiter_call_created", call.tableCode, {
      callId: call.id,
      requestType: call.requestType,
    });
    await flushStoreToSupabase();

    return NextResponse.json({ waiterCall: call }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to call waiter" },
      { status: 400 }
    );
  }
}
