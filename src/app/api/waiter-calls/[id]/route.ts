import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  ensureStoreReady,
  flushStoreToSupabase,
  updateWaiterCallStatus,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import type { WaiterCallStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureStoreReady();
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Admin login required" },
        { status: 401 }
      );
    }
    const { id } = await context.params;
    const callId = Number(id);
    if (!Number.isFinite(callId)) {
      return NextResponse.json({ error: "Invalid call id" }, { status: 400 });
    }
    const body = (await req.json()) as { status?: WaiterCallStatus };
    if (!body.status) {
      return NextResponse.json({ error: "status is required" }, { status: 400 });
    }
    const updated = updateWaiterCallStatus(callId, body.status);
    if (!updated) {
      return NextResponse.json({ error: "Waiter call not found" }, { status: 404 });
    }
    publishRealtime("waiter_call_updated", updated.tableCode, {
      callId: updated.id,
      status: updated.status,
    });
    await flushStoreToSupabase();
    return NextResponse.json({ waiterCall: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update call" },
      { status: 500 }
    );
  }
}
