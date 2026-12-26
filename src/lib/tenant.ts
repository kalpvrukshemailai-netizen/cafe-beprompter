import type { NextRequest } from "next/server";
import { getAdminSession, type StaffSession } from "./auth";
import { ensureStoreReady, resolveCafe, runWithCafeContext } from "./db";

export interface ResolvedTenant {
  cafeId: string;
  cafeSlug: string;
  name: string;
  session: StaffSession | null;
}

/**
 * Resolves the active cafe tenant for a request:
 * 1. Explicit cafe slug/id (from route param, query ?cafe= / ?cafeId=, or x-cafe-id header)
 * 2. Authenticated staff session's cafeId
 * 3. Default pilot cafe ("default")
 */
export async function resolveTenantContext(
  req?: NextRequest,
  explicitCafeSlugOrId?: string
): Promise<ResolvedTenant> {
  const session = await getAdminSession();
  const fromQuery =
    req?.nextUrl.searchParams.get("cafe") ||
    req?.nextUrl.searchParams.get("cafeSlug") ||
    req?.nextUrl.searchParams.get("cafeId") ||
    req?.headers.get("x-cafe-id") ||
    undefined;

  const candidate = explicitCafeSlugOrId || fromQuery || session?.cafeId || "default";
  const resolved = await resolveCafe(candidate);
  if (!resolved) {
    if (candidate === "default") {
      return {
        cafeId: "default",
        cafeSlug: "roast-ritual",
        name: process.env.NEXT_PUBLIC_CAFE_NAME || "Roast & Ritual Cafe",
        session,
      };
    }
    throw new Error(`Cafe "${candidate}" not found`);
  }

  return {
    cafeId: resolved.id,
    cafeSlug: resolved.slug,
    name: resolved.name,
    session,
  };
}

export async function withTenantContext<T>(
  req: NextRequest | undefined,
  fn: (tenant: ResolvedTenant) => Promise<T>,
  explicitCafeSlugOrId?: string
): Promise<T> {
  const tenant = await resolveTenantContext(req, explicitCafeSlugOrId);
  await ensureStoreReady(tenant.cafeId);
  return runWithCafeContext(tenant.cafeId, () => fn(tenant));
}
