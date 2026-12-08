import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { toggleMenuItemAvailability } from "@/lib/db";
import { publishRealtime } from "@/lib/events";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Admin login required" },
        { status: 401 }
      );
    }
    const { id } = await context.params;
    const itemId = Number(id);
    if (!Number.isFinite(itemId)) {
      return NextResponse.json({ error: "Invalid item id" }, { status: 400 });
    }
    const body = (await req.json()) as { isAvailable?: boolean };
    if (typeof body.isAvailable !== "boolean") {
      return NextResponse.json(
        { error: "isAvailable boolean is required" },
        { status: 400 }
      );
    }

    const item = toggleMenuItemAvailability(itemId, body.isAvailable);
    if (!item) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }

    publishRealtime("menu_updated", undefined, {
      itemId: item.id,
      isAvailable: item.isAvailable,
    });
    return NextResponse.json({ item });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update item" },
      { status: 500 }
    );
  }
}
