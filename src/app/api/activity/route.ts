import { NextRequest, NextResponse } from "next/server";
import { getActivityLogs } from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";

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
    return NextResponse.json({ logs: getActivityLogs(outletId) });
  });
}
