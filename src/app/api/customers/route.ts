import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { ensureStoreReady, getCustomerByPhone, getCustomers } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureStoreReady();
  const phone = req.nextUrl.searchParams.get("phone");
  if (phone) {
    const customer = getCustomerByPhone(phone);
    return NextResponse.json({ customer });
  }
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin login required" }, { status: 401 });
  }
  return NextResponse.json({ customers: getCustomers() });
}
