import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { listAllCafes, registerNewCafe, resolveCafe } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  if (slug) {
    const cafe = await resolveCafe(slug);
    if (!cafe) {
      return NextResponse.json({ error: "Cafe not found" }, { status: 404 });
    }
    return NextResponse.json({ cafe });
  }
  const cafes = await listAllCafes();
  return NextResponse.json({ cafes });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      name?: string;
      slug?: string;
      city?: string;
      address?: string;
      phone?: string;
      gstin?: string;
      upiVpa?: string;
      logoUrl?: string;
      ownerName?: string;
      ownerEmail?: string;
      ownerPassword?: string;
    };

    if (!body.name || !body.ownerEmail || !body.ownerPassword) {
      return NextResponse.json(
        { error: "Cafe name, owner email, and password are required" },
        { status: 400 }
      );
    }

    const cafe = await registerNewCafe({
      name: body.name,
      slug: body.slug,
      city: body.city,
      address: body.address,
      phone: body.phone,
      gstin: body.gstin,
      upiVpa: body.upiVpa,
      logoUrl: body.logoUrl,
      ownerName: body.ownerName || "Cafe Owner",
      ownerEmail: body.ownerEmail,
      ownerPassword: body.ownerPassword,
    });

    const user = {
      cafeId: cafe.cafeId,
      cafeSlug: cafe.slug,
      email: cafe.ownerEmail,
      name: body.ownerName?.trim() || "Cafe Owner",
      role: "owner" as const,
      outletId: cafe.outletId,
    };
    const token = createSessionToken(user);

    const res = NextResponse.json({ ok: true, cafe, user }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create cafe" },
      { status: 400 }
    );
  }
}
