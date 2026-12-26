import crypto from "node:crypto";

const SCRYPT_PREFIX = "scrypt$";
const KEY_LEN = 64;

export function isHashedPassword(value: string): boolean {
  return typeof value === "string" && value.startsWith(SCRYPT_PREFIX);
}

/**
 * Hashes a plaintext password using Node's built-in scrypt KDF with a 16-byte random salt.
 */
export function hashPassword(plain: string): string {
  if (!plain) return "";
  if (isHashedPassword(plain)) return plain;
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, KEY_LEN).toString("hex");
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

/**
 * Verifies a plaintext password against a scrypt hash (or legacy plaintext during migration).
 */
export function verifyPassword(plain: string, stored: string): boolean {
  if (!plain || !stored) return false;
  if (!isHashedPassword(stored)) {
    const a = Buffer.from(plain);
    const b = Buffer.from(stored);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const parts = stored.split("$");
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, KEY_LEN);
    const expected = Buffer.from(expectedHex, "hex");
    return (
      derived.length === expected.length &&
      crypto.timingSafeEqual(derived, expected)
    );
  } catch {
    return false;
  }
}
