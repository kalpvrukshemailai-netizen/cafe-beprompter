import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { getAdminSession } from "@/lib/auth";
import { createTable, getTables } from "@/lib/db";
import { publishRealtime } from "@/lib/events";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const tables = getTables();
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
      const url = `${origin}/t/${t.code}`;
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
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Admin login required" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as {
      code: string;
      name: string;
      zone?: string;
      seats?: number;
    };
    if (!body.code || !body.name) {
      return NextResponse.json(
        { error: "code and name are required" },
        { status: 400 }
      );
    }
    const table = createTable({
      code: body.code.trim().toUpperCase(),
      name: body.name.trim(),
      zone: (body.zone || "Main Floor").trim(),
      seats: Number(body.seats || 4),
    });
    publishRealtime("table_updated", table.code, { status: table.status });
    return NextResponse.json({ table }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create table" },
      { status: 400 }
    );
  }
}
