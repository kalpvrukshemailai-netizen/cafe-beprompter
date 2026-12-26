import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyStaffCredentials,
} from "@/lib/auth";
import {
  ensureStoreReady,
  findCafeIdForLogin,
  flushStoreToSupabase,
  logActivity,
  runWithCafeContext,
} from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      cafeSlug?: string;
    };
    const email = body.email || "";
    const password = body.password || "";
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const cafeId = await findCafeIdForLogin(email, body.cafeSlug);
    await ensureStoreReady(cafeId);

    return await runWithCafeContext(cafeId, async () => {
      const user = verifyStaffCredentials(email, password, cafeId);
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
        details: `${user.name} (${user.role}) signed into ${user.cafeSlug} RMS portal`,
      });
      await flushStoreToSupabase(cafeId);

      const res = NextResponse.json({ ok: true, user });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      return res;
    });
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 400 });
  }
}
