import { NextRequest, NextResponse } from "next/server";
import {
  createWaitlistEntry,
  flushStoreToSupabase,
  getWaitlist,
  logActivity,
  updateWaitlistEntry,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { withTenantContext } from "@/lib/tenant";
import type { WaitlistEntry } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async ({ session }) => {
    if (!session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }
    const outletId = req.nextUrl.searchParams.get("outletId") || undefined;
    return NextResponse.json({ waitlist: getWaitlist(outletId) });
  });
}

export async function POST(req: NextRequest) {
  try {
    return await withTenantContext(req, async ({ session }) => {
      if (!session) {
        return NextResponse.json(
          { error: "Staff login required" },
          { status: 401 }
        );
      }
    const body = (await req.json()) as {
      outletId?: string;
      guestName: string;
      phone: string;
      partySize: number;
      estimatedWaitMins?: number;
    };
    if (!body.guestName || !body.phone) {
      return NextResponse.json(
        { error: "guestName and phone are required" },
        { status: 400 }
      );
    }
    const entry = createWaitlistEntry({
      ...body,
      outletId: body.outletId || session.outletId || "OUT-01",
    });
    logActivity({
      outletId: entry.outletId,
      actorName: session.name,
      actorRole: session.role,
      action: "WAITLIST_ADDED",
      details: `${entry.guestName} (${entry.partySize}p, est ${entry.estimatedWaitMins}m)`,
    });
    publishRealtime("waitlist_updated");
    await flushStoreToSupabase();
    return NextResponse.json({ entry }, { status: 201 });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add to queue" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    return await withTenantContext(req, async ({ session }) => {
      if (!session) {
        return NextResponse.json(
          { error: "Staff login required" },
          { status: 401 }
        );
      }
    const body = (await req.json()) as {
      id: number;
      status: WaitlistEntry["status"];
      tableCode?: string | null;
    };
    if (!body.id || !body.status) {
      return NextResponse.json(
        { error: "id and status are required" },
        { status: 400 }
      );
    }
    const entry = updateWaitlistEntry(body.id, {
      status: body.status,
      tableCode: body.tableCode,
    });
    if (!entry) {
      return NextResponse.json(
        { error: "Waitlist entry not found" },
        { status: 404 }
      );
    }
    logActivity({
      outletId: entry.outletId,
      actorName: session.name,
      actorRole: session.role,
      action: "WAITLIST_UPDATED",
      details: `${entry.guestName} -> ${entry.status}${
        entry.tableCode ? ` at ${entry.tableCode}` : ""
      }`,
    });
    publishRealtime("waitlist_updated");
    publishRealtime("table_updated", entry.tableCode || undefined);
    await flushStoreToSupabase();
    return NextResponse.json({ entry });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update waitlist" },
      { status: 400 }
    );
  }
}
