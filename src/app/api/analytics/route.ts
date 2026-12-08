import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getAnalyticsSummary } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin login required" }, { status: 401 });
  }
  return NextResponse.json({ analytics: getAnalyticsSummary() });
}
