import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  combineTables,
  createTable,
  flushStoreToSupabase,
  getTables,
  logActivity,
  moveTableOrders,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async ({ cafeId, cafeSlug }) => {
    const outletId = req.nextUrl.searchParams.get("outletId") || undefined;
    const tables = getTables(outletId);
    const includeQr = req.nextUrl.searchParams.get("includeQr") === "1";
    const origin =
      req.nextUrl.searchParams.get("origin") ||
      req.headers.get("origin") ||
      `${req.nextUrl.protocol}//${req.nextUrl.host}`;

    if (!includeQr) {
      return NextResponse.json({ tables });
    }

    const withQr = await Promise.all(
      tables.map(async (t) => {
        const url =
          cafeId === "default"
            ? `${origin}/t/${t.code}`
            : `${origin}/c/${cafeSlug}/t/${t.code}`;
        const qrDataUrl = await QRCode.toDataURL(url, {
          width: 280,
          margin: 2,
          color: {
            dark: "#1c1917",
            light: "#fffdf9",
          },
        });
        return { ...t, url, qrDataUrl };
      })
    );

    return NextResponse.json({ tables: withQr });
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
      action?: "create" | "move" | "combine";
      outletId?: string;
      code?: string;
      name?: string;
      zone?: string;
      seats?: number;
      fromCode?: string;
      toCode?: string;
      primaryCode?: string;
      secondaryCode?: string;
    };

    if (body.action === "move" && body.fromCode && body.toCode) {
      const target = moveTableOrders(body.fromCode, body.toCode);
      logActivity({
        outletId: target.outletId,
        actorName: session.name,
        actorRole: session.role,
        action: "TABLE_MOVED",
        details: `Moved party/orders from ${body.fromCode} -> ${body.toCode}`,
      });
      publishRealtime("table_updated", target.code, { status: target.status });
      publishRealtime("order_updated", target.code, {});
      await flushStoreToSupabase();
      return NextResponse.json({ table: target });
    }

    if (body.action === "combine" && body.primaryCode && body.secondaryCode) {
      const primary = combineTables(body.primaryCode, body.secondaryCode);
      logActivity({
        outletId: primary.outletId,
        actorName: session.name,
        actorRole: session.role,
        action: "TABLES_COMBINED",
        details: `Combined ${body.primaryCode} + ${body.secondaryCode}`,
      });
      publishRealtime("table_updated", primary.code, { status: primary.status });
      await flushStoreToSupabase();
      return NextResponse.json({ table: primary });
    }

    if (!body.code || !body.name) {
      return NextResponse.json(
        { error: "code and name are required" },
        { status: 400 }
      );
    }
    const table = createTable({
      outletId: body.outletId || session.outletId || "OUT-01",
      code: body.code.trim().toUpperCase(),
      name: body.name.trim(),
      zone: (body.zone || "Main Floor").trim(),
      seats: Number(body.seats || 4),
    });
    publishRealtime("table_updated", table.code, { status: table.status });
    await flushStoreToSupabase();
    return NextResponse.json({ table }, { status: 201 });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Table operation failed" },
      { status: 400 }
    );
  }
}
