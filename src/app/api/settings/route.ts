import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getSettings, updateSettings } from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import type { CafeSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ settings: getSettings() });
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Admin login required" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as Partial<CafeSettings>;
    const updated = updateSettings(body);
    publishRealtime("settings_updated", undefined, {
      petpoojaMode: updated.petpoojaMode,
    });
    return NextResponse.json({ settings: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update settings" },
      { status: 400 }
    );
  }
}
