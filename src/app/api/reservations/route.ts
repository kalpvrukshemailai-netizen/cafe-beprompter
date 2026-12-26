import { NextRequest, NextResponse } from "next/server";
import {
  createReservation,
  flushStoreToSupabase,
  getReservations,
  logActivity,
  updateReservation,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { withTenantContext } from "@/lib/tenant";
import type { ReservationRecord } from "@/lib/types";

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
    return NextResponse.json({ reservations: getReservations(outletId) });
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
      date: string;
      time: string;
      tableCode?: string | null;
      notes?: string;
    };
    if (!body.guestName || !body.phone || !body.date || !body.time) {
      return NextResponse.json(
        { error: "guestName, phone, date, and time are required" },
        { status: 400 }
      );
    }
    const reservation = createReservation({
      ...body,
      outletId: body.outletId || session.outletId || "OUT-01",
    });
    logActivity({
      outletId: reservation.outletId,
      actorName: session.name,
      actorRole: session.role,
      action: "RESERVATION_CREATED",
      details: `${reservation.guestName} (${reservation.partySize}p) on ${reservation.date} ${reservation.time}`,
    });
    publishRealtime("reservation_updated", reservation.tableCode || undefined);
    publishRealtime("table_updated", reservation.tableCode || undefined);
    await flushStoreToSupabase();
    return NextResponse.json({ reservation }, { status: 201 });
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create reservation",
      },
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
      status?: ReservationRecord["status"];
      date?: string;
      time?: string;
      tableCode?: string | null;
      reminderSent?: boolean;
    };
    if (!body.id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    const reservation = updateReservation(body.id, body);
    if (!reservation) {
      return NextResponse.json(
        { error: "Reservation not found" },
        { status: 404 }
      );
    }
    logActivity({
      outletId: reservation.outletId,
      actorName: session.name,
      actorRole: session.role,
      action: "RESERVATION_UPDATED",
      details: `${reservation.guestName} -> ${reservation.status}`,
    });
    publishRealtime("reservation_updated", reservation.tableCode || undefined);
    publishRealtime("table_updated", reservation.tableCode || undefined);
    await flushStoreToSupabase();
    return NextResponse.json({ reservation });
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update reservation",
      },
      { status: 400 }
    );
  }
}
