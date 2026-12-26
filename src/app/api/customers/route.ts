import { NextRequest, NextResponse } from "next/server";
import {
  flushStoreToSupabase,
  getCustomerByPhone,
  getCustomerOrderHistory,
  getCustomers,
  updateCustomerProfile,
} from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async ({ session }) => {
    const phone = req.nextUrl.searchParams.get("phone");
    const includeOrders = req.nextUrl.searchParams.get("includeOrders") === "1";

    if (phone && includeOrders) {
      if (!session) {
        return NextResponse.json(
          { error: "Staff login required for full customer order history" },
          { status: 401 }
        );
      }
      const history = getCustomerOrderHistory(phone);
      return NextResponse.json(history);
    }

    if (phone) {
      const customer = getCustomerByPhone(phone);
      return NextResponse.json({ customer });
    }

    if (!session) {
      return NextResponse.json(
        { error: "Admin login required" },
        { status: 401 }
      );
    }
    return NextResponse.json({ customers: getCustomers() });
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      cafeId?: string;
      cafeSlug?: string;
      phone?: string;
      name?: string;
      birthDate?: string;
      optedInPromo?: boolean;
    };

    return await withTenantContext(
      req,
      async () => {
        if (!body.phone) {
          return NextResponse.json(
            { error: "10-digit mobile phone is required" },
            { status: 400 }
          );
        }
        const customer = updateCustomerProfile({
          phone: body.phone,
          name: body.name,
          birthDate: body.birthDate,
          optedInPromo: body.optedInPromo,
        });
        await flushStoreToSupabase();
        return NextResponse.json({ customer });
      },
      body.cafeSlug || body.cafeId
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save profile" },
      { status: 400 }
    );
  }
}
