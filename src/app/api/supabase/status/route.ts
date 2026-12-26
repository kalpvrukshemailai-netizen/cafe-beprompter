import { NextRequest, NextResponse } from "next/server";
import { flushStoreToSupabase } from "@/lib/db";
import { checkSupabaseHealth } from "@/lib/supabase";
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
    const status = await checkSupabaseHealth();
    return NextResponse.json(status);
  });
}

export async function POST(req: NextRequest) {
  return withTenantContext(req, async ({ cafeId, session }) => {
    if (!session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }
    await flushStoreToSupabase(cafeId, { syncRelational: true });
    const status = await checkSupabaseHealth();
    return NextResponse.json(status);
  });
}
