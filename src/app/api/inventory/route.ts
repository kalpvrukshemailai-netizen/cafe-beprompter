import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  adjustInventoryStock,
  createInventoryItem,
  ensureStoreReady,
  flushStoreToSupabase,
  getInventory,
  getRecipes,
  getStockMovements,
  logActivity,
  upsertRecipe,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureStoreReady();
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Staff login required" }, { status: 401 });
  }
  const outletId = req.nextUrl.searchParams.get("outletId") || undefined;
  return NextResponse.json({
    inventory: getInventory(outletId),
    recipes: getRecipes(),
    movements: getStockMovements(outletId),
  });
}

export async function POST(req: NextRequest) {
  try {
    await ensureStoreReady();
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as {
      action: "create_item" | "adjust_stock" | "upsert_recipe";
      outletId?: string;
      name?: string;
      sku?: string;
      unit?: string;
      quantity?: number;
      minThreshold?: number;
      costPerUnit?: number;
      supplierName?: string;
      inventoryId?: number;
      type?: "purchase" | "wastage" | "adjustment";
      delta?: number;
      reason?: string;
      menuItemId?: number;
      qtyPerServing?: number;
    };

    if (body.action === "create_item") {
      if (!body.name || !body.unit) {
        return NextResponse.json(
          { error: "name and unit are required" },
          { status: 400 }
        );
      }
      const item = createInventoryItem({
        outletId: body.outletId || session.outletId || "OUT-01",
        name: body.name,
        sku: body.sku || `ING-${Math.floor(100 + Math.random() * 899)}`,
        unit: body.unit,
        quantity: Number(body.quantity || 0),
        minThreshold: Number(body.minThreshold || 10),
        costPerUnit: Number(body.costPerUnit || 0),
        supplierName: body.supplierName || "Local Supplier",
      });
      publishRealtime("inventory_updated");
      await flushStoreToSupabase();
      return NextResponse.json({ item }, { status: 201 });
    }

    if (body.action === "adjust_stock") {
      if (!body.inventoryId || !body.type || typeof body.delta !== "number") {
        return NextResponse.json(
          { error: "inventoryId, type, and numeric delta are required" },
          { status: 400 }
        );
      }
      const item = adjustInventoryStock({
        inventoryId: Number(body.inventoryId),
        type: body.type,
        delta: Number(body.delta),
        reason: body.reason || body.type,
        staffName: session.name,
      });
      logActivity({
        outletId: item.outletId,
        actorName: session.name,
        actorRole: session.role,
        action: `STOCK_${body.type.toUpperCase()}`,
        details: `${item.name}: ${body.delta > 0 ? "+" : ""}${body.delta} ${item.unit} (${
          body.reason || body.type
        })`,
      });
      publishRealtime("inventory_updated");
      await flushStoreToSupabase();
      return NextResponse.json({ item });
    }

    if (body.action === "upsert_recipe") {
      if (!body.menuItemId || !body.inventoryId || !body.qtyPerServing) {
        return NextResponse.json(
          { error: "menuItemId, inventoryId, and qtyPerServing are required" },
          { status: 400 }
        );
      }
      const recipe = upsertRecipe({
        menuItemId: Number(body.menuItemId),
        inventoryId: Number(body.inventoryId),
        qtyPerServing: Number(body.qtyPerServing),
      });
      publishRealtime("inventory_updated");
      await flushStoreToSupabase();
      return NextResponse.json({ recipe });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Inventory update failed" },
      { status: 400 }
    );
  }
}
