import { NextRequest, NextResponse } from "next/server";
import {
  createCategory,
  createMenuItem,
  flushStoreToSupabase,
  getCategories,
  getMenuItems,
  getSettings,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { withTenantContext } from "@/lib/tenant";
import type { KitchenStation } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async () => {
    const outletId = req.nextUrl.searchParams.get("outletId") || undefined;
    const categories = getCategories();
    const items = getMenuItems(outletId);
    const settings = getSettings();
    return NextResponse.json({ categories, items, settings });
  });
}

export async function POST(req: NextRequest) {
  try {
    return await withTenantContext(req, async ({ session }) => {
      if (!session) {
        return NextResponse.json(
          { error: "Staff login required" },
          { status: 401 }
        );
      }

    const body = (await req.json()) as {
      type?: "category" | "item";
      categoryId?: number;
      itemNumber?: string;
      petpoojaItemId?: string;
      name: string;
      description?: string;
      price?: number;
      station?: KitchenStation;
      imageUrl?: string;
      isVeg?: boolean;
      isCombo?: boolean;
      comboSummary?: string;
      prepTimeMins?: number;
    };

    if (body.type === "category") {
      if (!body.name) {
        return NextResponse.json(
          { error: "Category name required" },
          { status: 400 }
        );
      }
      const category = createCategory({
        name: body.name,
        station: body.station || "hot_kitchen",
      });
      publishRealtime("menu_updated", undefined, { categoryId: category.id });
      await flushStoreToSupabase();
      return NextResponse.json({ category }, { status: 201 });
    }

    if (!body.name || !body.categoryId || typeof body.price !== "number") {
      return NextResponse.json(
        { error: "name, categoryId, and numeric price are required" },
        { status: 400 }
      );
    }

    const item = createMenuItem({
      categoryId: Number(body.categoryId),
      itemNumber: body.itemNumber,
      petpoojaItemId: body.petpoojaItemId || "",
      name: body.name.trim(),
      description: (body.description || "").trim(),
      price: Number(body.price),
      station: body.station,
      imageUrl: body.imageUrl,
      isVeg: body.isVeg ?? true,
      isCombo: body.isCombo,
      comboSummary: body.comboSummary,
      prepTimeMins: body.prepTimeMins,
    });

    publishRealtime("menu_updated", undefined, { itemId: item.id });
    await flushStoreToSupabase();
    return NextResponse.json({ item }, { status: 201 });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create item" },
      { status: 500 }
    );
  }
}
