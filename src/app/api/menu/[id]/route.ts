import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  ensureStoreReady,
  flushStoreToSupabase,
  toggleMenuItemAvailability,
  updateMenuItem,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import type { KitchenStation } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureStoreReady();
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }
    const { id } = await context.params;
    const itemId = Number(id);
    if (!Number.isFinite(itemId)) {
      return NextResponse.json({ error: "Invalid item id" }, { status: 400 });
    }

    const body = (await req.json()) as {
      isAvailable?: boolean;
      name?: string;
      description?: string;
      price?: number;
      station?: KitchenStation;
      outletIdForPrice?: string;
      outletPrice?: number;
    };

    const item =
      typeof body.isAvailable === "boolean" &&
      body.price === undefined &&
      body.outletPrice === undefined &&
      body.name === undefined
        ? toggleMenuItemAvailability(itemId, body.isAvailable)
        : updateMenuItem(itemId, body);

    if (!item) {
      return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
    }

    publishRealtime("menu_updated", undefined, {
      itemId: item.id,
      isAvailable: item.isAvailable,
    });
    await flushStoreToSupabase();
    return NextResponse.json({ item });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update item" },
      { status: 500 }
    );
  }
}
