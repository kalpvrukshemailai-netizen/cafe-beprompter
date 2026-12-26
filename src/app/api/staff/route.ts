import { NextRequest, NextResponse } from "next/server";
import { canAccess } from "@/lib/auth";
import {
  createStaffAccount,
  flushStoreToSupabase,
  getStaff,
  logActivity,
  updateStaffMember,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { withTenantContext } from "@/lib/tenant";
import type { StaffRole } from "@/lib/types";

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
    return NextResponse.json({ staff: getStaff(outletId) });
  });
}

export async function POST(req: NextRequest) {
  try {
    return await withTenantContext(req, async ({ session }) => {
      if (!session || !canAccess(session.role, ["owner", "manager"])) {
        return NextResponse.json(
          { error: "Owner or Manager access required" },
          { status: 403 }
        );
      }
    const body = (await req.json()) as {
      outletId?: string;
      name: string;
      email: string;
      password?: string;
      role: StaffRole;
      assignedSection?: string;
    };
    if (!body.name || !body.email || !body.role) {
      return NextResponse.json(
        { error: "name, email, and role are required" },
        { status: 400 }
      );
    }
    const member = createStaffAccount({
      outletId: body.outletId || session.outletId || "OUT-01",
      name: body.name,
      email: body.email,
      password: body.password || "staff123",
      role: body.role,
      assignedSection: body.assignedSection || "General",
    });
    logActivity({
      outletId: member.outletId,
      actorName: session.name,
      actorRole: session.role,
      action: "STAFF_CREATED",
      details: `Added ${member.name} as ${member.role}`,
    });
    publishRealtime("staff_updated");
    await flushStoreToSupabase(undefined, { syncRelational: true });
    return NextResponse.json({ member }, { status: 201 });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create staff" },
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
      role?: StaffRole;
      assignedSection?: string;
      toggleShift?: boolean;
    };
    if (!body.id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    if (
      (body.role || body.assignedSection !== undefined) &&
      !canAccess(session.role, ["owner", "manager"])
    ) {
      return NextResponse.json(
        { error: "Manager access required to change roles or sections" },
        { status: 403 }
      );
    }
    const member = updateStaffMember(body.id, body);
    if (!member) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }
    logActivity({
      outletId: member.outletId,
      actorName: session.name,
      actorRole: session.role,
      action: body.toggleShift ? "SHIFT_ATTENDANCE" : "STAFF_UPDATED",
      details: body.toggleShift
        ? `${member.name} ${member.isClockedIn ? "clocked IN" : "clocked OUT"}`
        : `Updated ${member.name} (${member.role}, ${member.assignedSection})`,
    });
    publishRealtime("staff_updated");
    await flushStoreToSupabase(undefined, { syncRelational: true });
    return NextResponse.json({ member });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update staff" },
      { status: 400 }
    );
  }
}
