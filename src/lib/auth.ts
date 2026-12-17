import crypto from "node:crypto";
import { cookies } from "next/headers";
import { authenticateStaff } from "./db";
import type { StaffRole } from "./types";

export const SESSION_COOKIE_NAME = "beprompter_admin_session";

const AUTH_SECRET =
  process.env.AUTH_SECRET || "beprompter-cafe-dev-secret-change-in-prod";

export interface StaffSession {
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
  password: string
): { email: string; name: string; role: StaffRole; outletId: string } | null {
  const staff = authenticateStaff(email, password);
  if (!staff) return null;
  return {
    email: staff.email,
    name: staff.name,
    role: staff.role,
    outletId: staff.outletId,
  };
}

export function createSessionToken(user: {
  email: string;
  name: string;
  role: StaffRole;
  outletId: string;
}): string {
  const session: StaffSession = {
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
      email?: string;
      name?: string;
      role?: string;
      outletId?: string;
      exp?: number;
    };
    if (!parsed || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    // Support legacy "admin" tokens cleanly as "owner"
    const rawRole = String(parsed.role || "");
    const role: StaffRole =
      rawRole === "admin"
        ? "owner"
        : VALID_ROLES.includes(rawRole as StaffRole)
          ? (rawRole as StaffRole)
          : "owner";

    return {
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
  if (role === "owner") return true;
  return allowed.includes(role);
}
