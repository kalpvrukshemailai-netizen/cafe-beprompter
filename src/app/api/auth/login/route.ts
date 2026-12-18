import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyStaffCredentials,
} from "@/lib/auth";
import { ensureStoreReady, flushStoreToSupabase, logActivity } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    await ensureStoreReady();
    const body = (await req.json()) as { email?: string; password?: string };
    const email = body.email || "";
    const password = body.password || "";

    const user = verifyStaffCredentials(email, password);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid staff email or password" },
        { status: 401 }
      );
    }

    const token = createSessionToken(user);
    logActivity({
      outletId: user.outletId,
      actorName: user.name,
      actorRole: user.role,
      action: "STAFF_LOGIN",
      details: `${user.name} (${user.role}) signed into RMS portal`,
    });
    await flushStoreToSupabase();

    const res = NextResponse.json({
      ok: true,
      user,
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 400 });
  }
}
