import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  createMenuItem,
  getCategories,
  getMenuItems,
  getSettings,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";

export const dynamic = "force-dynamic";

export async function GET() {
  const categories = getCategories();
  const items = getMenuItems();
  const settings = getSettings();
  return NextResponse.json({ categories, items, settings });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Admin login required" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as {
      categoryId: number;
      petpoojaItemId?: string;
      name: string;
      description?: string;
      price: number;
      imageUrl?: string;
      isVeg?: boolean;
      prepTimeMins?: number;
    };

    if (!body.name || !body.categoryId || typeof body.price !== "number") {
      return NextResponse.json(
        { error: "name, categoryId, and numeric price are required" },
        { status: 400 }
      );
    }

    const item = createMenuItem({
      categoryId: Number(body.categoryId),
      petpoojaItemId: body.petpoojaItemId || "",
      name: body.name.trim(),
      description: (body.description || "").trim(),
      price: Number(body.price),
      imageUrl: body.imageUrl,
      isVeg: body.isVeg ?? true,
      prepTimeMins: body.prepTimeMins,
    });

    publishRealtime("menu_updated", undefined, { itemId: item.id });
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create item" },
      { status: 500 }
    );
  }
}
