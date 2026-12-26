import { NextRequest, NextResponse } from "next/server";
import { canAccess } from "@/lib/auth";
import {
  createOutlet,
  flushStoreToSupabase,
  getOutlets,
  logActivity,
} from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async ({ session }) => {
    if (!session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }
    return NextResponse.json({ outlets: getOutlets() });
  });
}

export async function POST(req: NextRequest) {
  try {
    return await withTenantContext(req, async ({ session }) => {
      if (!session || !canAccess(session.role, ["owner", "manager"])) {
        return NextResponse.json(
          { error: "Owner or Manager access required" },
          { status: 403 }
        );
      }
      const body = (await req.json()) as {
        code: string;
        name: string;
        city: string;
        address: string;
        phone: string;
        gstin?: string;
      };
      if (!body.code || !body.name || !body.city) {
        return NextResponse.json(
          { error: "code, name, and city are required" },
          { status: 400 }
        );
      }
      const outlet = createOutlet(body);
      logActivity({
        outletId: outlet.id,
        actorName: session.name,
        actorRole: session.role,
        action: "OUTLET_CREATED",
        details: `Added new branch: ${outlet.name} (${outlet.city})`,
      });
      await flushStoreToSupabase();
      return NextResponse.json({ outlet }, { status: 201 });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create outlet" },
      { status: 400 }
    );
  }
}
