import { NextRequest, NextResponse } from "next/server";
import {
  createCoupon,
  flushStoreToSupabase,
  getCoupons,
  toggleCoupon,
} from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async () => {
    return NextResponse.json({ coupons: getCoupons() });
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
        code: string;
        description: string;
        discountType: "percent" | "flat";
        discountValue: number;
        minOrderAmount?: number;
      };
      if (!body.code || !body.discountValue) {
        return NextResponse.json(
          { error: "code and discountValue are required" },
          { status: 400 }
        );
      }
      const coupon = createCoupon({
        code: body.code,
        description: body.description || "Promotional offer",
        discountType: body.discountType || "percent",
        discountValue: Number(body.discountValue),
        minOrderAmount: Number(body.minOrderAmount || 0),
      });
      await flushStoreToSupabase();
      return NextResponse.json({ coupon }, { status: 201 });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create coupon" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  return withTenantContext(req, async ({ session }) => {
    if (!session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as { id: number; isActive: boolean };
    const coupon = toggleCoupon(body.id, body.isActive);
    if (!coupon) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }
    await flushStoreToSupabase();
    return NextResponse.json({ coupon });
  });
}
