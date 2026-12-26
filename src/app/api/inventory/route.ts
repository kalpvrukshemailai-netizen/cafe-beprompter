import { NextRequest, NextResponse } from "next/server";
import {
  adjustInventoryStock,
  createInventoryItem,
  createSupplier,
  flushStoreToSupabase,
  getInventory,
  getRecipes,
  getStockMovements,
  getSuppliers,
  logActivity,
  recordPurchaseEntry,
  upsertRecipe,
} from "@/lib/db";
import { publishRealtime } from "@/lib/events";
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
    const outletId = req.nextUrl.searchParams.get("outletId") || undefined;
    return NextResponse.json({
      inventory: getInventory(outletId),
      suppliers: getSuppliers(outletId),
      recipes: getRecipes(),
      movements: getStockMovements(outletId),
    });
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
        action:
          | "create_item"
          | "adjust_stock"
          | "upsert_recipe"
          | "create_supplier"
          | "record_purchase";
        outletId?: string;
        name?: string;
        sku?: string;
        unit?: string;
        quantity?: number;
        minThreshold?: number;
        costPerUnit?: number;
        supplierName?: string;
        supplierId?: number;
        phone?: string;
        email?: string;
        gstin?: string;
        category?: string;
        notes?: string;
        unitCost?: number;
        invoiceNumber?: string;
        inventoryId?: number;
        type?: "purchase" | "wastage" | "adjustment";
        delta?: number;
        reason?: string;
        menuItemId?: number;
        qtyPerServing?: number;
      };

      if (body.action === "create_supplier") {
        if (!body.name) {
          return NextResponse.json(
            { error: "Supplier name is required" },
            { status: 400 }
          );
        }
        const supplier = createSupplier({
          outletId: body.outletId || session.outletId || "OUT-01",
          name: body.name,
          phone: body.phone,
          email: body.email,
          gstin: body.gstin,
          category: body.category,
          notes: body.notes,
        });
        logActivity({
          outletId: supplier.outletId,
          actorName: session.name,
          actorRole: session.role,
          action: "SUPPLIER_CREATED",
          details: `Added supplier ${supplier.name} (${supplier.category})`,
        });
        publishRealtime("inventory_updated");
        await flushStoreToSupabase();
        return NextResponse.json({ supplier }, { status: 201 });
      }

      if (body.action === "record_purchase") {
        if (!body.inventoryId || !body.quantity || body.quantity <= 0) {
          return NextResponse.json(
            { error: "inventoryId and positive quantity are required" },
            { status: 400 }
          );
        }
        const result = recordPurchaseEntry({
          inventoryId: Number(body.inventoryId),
          supplierId: body.supplierId ? Number(body.supplierId) : undefined,
          quantity: Number(body.quantity),
          unitCost:
            typeof body.unitCost === "number" ? Number(body.unitCost) : undefined,
          invoiceNumber: body.invoiceNumber,
          staffName: session.name,
        });
        logActivity({
          outletId: result.item.outletId,
          actorName: session.name,
          actorRole: session.role,
          action: "PURCHASE_RECORDED",
          details: `+${body.quantity} ${result.item.unit} ${result.item.name} (${
            result.supplier?.name || result.item.supplierName || "Supplier"
          })`,
        });
        publishRealtime("inventory_updated");
        await flushStoreToSupabase();
        return NextResponse.json(result, { status: 201 });
      }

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
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Inventory update failed" },
      { status: 400 }
    );
  }
}
