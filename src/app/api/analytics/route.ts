import { NextRequest, NextResponse } from "next/server";
import { getAnalyticsSummary } from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";
import type { AnalyticsRangeFilter } from "@/lib/types";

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
    const range = (req.nextUrl.searchParams.get("range") ||
      "all") as AnalyticsRangeFilter["range"];
    const from = req.nextUrl.searchParams.get("from") || undefined;
    const to = req.nextUrl.searchParams.get("to") || undefined;
    return NextResponse.json({
      analytics: getAnalyticsSummary(outletId, { range, from, to }),
    });
  });
}
