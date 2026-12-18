import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { ensureStoreReady, getAnalyticsSummary } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureStoreReady();
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Staff login required" }, { status: 401 });
  }
  const outletId = req.nextUrl.searchParams.get("outletId") || undefined;
  return NextResponse.json({ analytics: getAnalyticsSummary(outletId) });
}
