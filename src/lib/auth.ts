import crypto from "node:crypto";
import { cookies } from "next/headers";
import { authenticateStaff, getSettings } from "./db";
import type { StaffRole } from "./types";

export const SESSION_COOKIE_NAME = "beprompter_admin_session";

const AUTH_SECRET =
  process.env.AUTH_SECRET || "beprompter-cafe-dev-secret-change-in-prod";

export interface StaffSession {
  cafeId: string;
  cafeSlug: string;
  email: string;
  name: string;
  role: StaffRole;
  outletId: string;
  exp: number;
}

const VALID_ROLES: StaffRole[] = [
  "owner",
  "manager",
  "cashier",
  "waiter",
  "kitchen",
  "reception",
];

function sign(payloadBase64: string): string {
  return crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payloadBase64)
    .digest("base64url");
}

export function verifyStaffCredentials(
  email: string,
  password: string,
  cafeId?: string
): {
  cafeId: string;
  cafeSlug: string;
  email: string;
  name: string;
  role: StaffRole;
  outletId: string;
} | null {
  const staff = authenticateStaff(email, password, cafeId);
  if (!staff) return null;
  const settings = getSettings();
  const resolvedCafeId = settings.cafeId || cafeId || "default";
  const resolvedSlug =
    settings.cafeSlug ||
    (resolvedCafeId === "default" ? "roast-ritual" : resolvedCafeId);

  return {
    cafeId: resolvedCafeId,
    cafeSlug: resolvedSlug,
    email: staff.email,
    name: staff.name,
    role: staff.role,
    outletId: staff.outletId,
  };
}

export function createSessionToken(user: {
  cafeId?: string;
  cafeSlug?: string;
  email: string;
  name: string;
  role: StaffRole;
  outletId: string;
}): string {
  const cafeId = user.cafeId || "default";
  const cafeSlug =
    user.cafeSlug || (cafeId === "default" ? "roast-ritual" : cafeId);
  const session: StaffSession = {
    cafeId,
    cafeSlug,
    email: user.email.trim().toLowerCase(),
    name: user.name,
    role: user.role,
    outletId: user.outletId,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const payloadBase64 = Buffer.from(JSON.stringify(session)).toString(
    "base64url"
  );
  const sig = sign(payloadBase64);
  return `${payloadBase64}.${sig}`;
}

export function parseSessionToken(token: string | undefined): StaffSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadBase64, sig] = parts;
  const expectedSig = sign(payloadBase64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadBase64, "base64url").toString("utf8")
    ) as {
      cafeId?: string;
      cafeSlug?: string;
      email?: string;
      name?: string;
      role?: string;
      outletId?: string;
      exp?: number;
    };
    if (!parsed || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    const rawRole = String(parsed.role || "");
    const role: StaffRole =
      rawRole === "admin"
        ? "owner"
        : VALID_ROLES.includes(rawRole as StaffRole)
          ? (rawRole as StaffRole)
          : "owner";

    const cafeId = parsed.cafeId || "default";
    return {
      cafeId,
      cafeSlug:
        parsed.cafeSlug || (cafeId === "default" ? "roast-ritual" : cafeId),
      email: parsed.email || "admin@beprompter.in",
      name: parsed.name || "Shaurya Pratap (Owner)",
      role,
      outletId: parsed.outletId || "OUT-01",
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<StaffSession | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return parseSessionToken(raw);
}

export function canAccess(role: StaffRole, allowed: StaffRole[]): boolean {
  return allowed.includes(role);
}
