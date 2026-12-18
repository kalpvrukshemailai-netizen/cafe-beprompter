import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { ensureStoreReady, flushStoreToSupabase } from "@/lib/db";
import { checkSupabaseHealth } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Staff login required" }, { status: 401 });
  }
  const status = await checkSupabaseHealth();
  return NextResponse.json(status);
}

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Staff login required" }, { status: 401 });
  }
  await ensureStoreReady();
  await flushStoreToSupabase();
  const status = await checkSupabaseHealth();
  return NextResponse.json(status);
}
