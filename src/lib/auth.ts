import crypto from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "beprompter_admin_session";

const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@beprompter.in";
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const AUTH_SECRET =
  process.env.AUTH_SECRET || "beprompter-cafe-dev-secret-change-in-prod";

export interface AdminSession {
  email: string;
  role: "admin";
  exp: number;
}

function sign(payloadBase64: string): string {
  return crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payloadBase64)
    .digest("base64url");
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  const normalizedEmail = email.trim().toLowerCase();
  const expectedEmail = DEFAULT_ADMIN_EMAIL.trim().toLowerCase();
  return (
    normalizedEmail === expectedEmail && password === DEFAULT_ADMIN_PASSWORD
  );
}

export function createSessionToken(email: string): string {
  const session: AdminSession = {
    email: email.trim().toLowerCase(),
    role: "admin",
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const payloadBase64 = Buffer.from(JSON.stringify(session)).toString(
    "base64url"
  );
  const sig = sign(payloadBase64);
  return `${payloadBase64}.${sig}`;
}

export function parseSessionToken(token: string | undefined): AdminSession | null {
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
    ) as AdminSession;
    if (!parsed || parsed.role !== "admin" || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return parseSessionToken(raw);
}
