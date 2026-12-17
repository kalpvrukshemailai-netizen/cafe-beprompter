"use client";

import { AlertTriangle, Boxes, PackagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import type {
  InventoryItem,
  MenuItem,
  RecipeMapping,
  StockMovement,
} from "@/lib/types";

interface InventoryRecipesTabProps {
  outletId: string;
  inventory: InventoryItem[];
  recipes: RecipeMapping[];
  movements: StockMovement[];
  menu: MenuItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function InventoryRecipesTab({
  outletId,
  inventory,
  recipes,
  movements,
  menu,
  onRefresh,
  onNotify,
}: InventoryRecipesTabProps) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [unit, setUnit] = useState("grams");
  const [qty, setQty] = useState("");
  const [minThreshold, setMinThreshold] = useState("");
  const [costPerUnit, setCostPerUnit] = useState("");
  const [supplier, setSupplier] = useState("");

  // Recipe form
  const [recipeMenuId, setRecipeMenuId] = useState(menu[0]?.id || 1);
  const [recipeInvId, setRecipeInvId] = useState(inventory[0]?.id || 1);
  const [recipeQty, setRecipeQty] = useState("20");

  const lowStock = inventory.filter((i) => i.quantity <= i.minThreshold);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_item",
        outletId,
        name,
        sku,
        unit,
        quantity: Number(qty || 0),
        minThreshold: Number(minThreshold || 10),
        costPerUnit: Number(costPerUnit || 0),
        supplierName: supplier || "Local Supplier",
      }),
    });
    if (res.ok) {
      setName("");
      setSku("");
      setQty("");
      setMinThreshold("");
      setCostPerUnit("");
      setSupplier("");
      await onRefresh();
      onNotify("Ingredient added to inventory!");
    }
  };

  const handleStockAction = async (
    inventoryId: number,
    type: "purchase" | "wastage"
  ) => {
    const promptLabel =
      type === "purchase"
        ? "Enter quantity purchased / restocked:"
        : "Enter quantity wasted / spoiled:";
    const deltaRaw = window.prompt(promptLabel, "100");
    if (!deltaRaw) return;
    const delta = Number(deltaRaw);
    if (!Number.isFinite(delta) || delta <= 0) return;
    const reason =
      window.prompt(
        "Enter note / invoice or wastage reason:",
        type === "purchase" ? "Supplier restock" : "Expired / Spillage"
      ) || type;

    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "adjust_stock",
        inventoryId,
        type,
        delta,
        reason,
      }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify(
        type === "purchase"
          ? `Restocked +${delta}`
          : `Recorded wastage -${delta}`
      );
    }
  };

  const handleAddRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsert_recipe",
        menuItemId: Number(recipeMenuId),
        inventoryId: Number(recipeInvId),
        qtyPerServing: Number(recipeQty),
      }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify("Recipe usage rule saved!");
    }
  };

  return (
    <div className="space-y-6">
      {lowStock.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
          <p className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 text-rose-700" />
            Low-Stock Alerts ({lowStock.length} Ingredients)
          </p>
          <p className="mt-1">
            {lowStock
              .map(
                (i) =>
                  `${i.name} (${i.quantity} ${i.unit} left, min ${i.minThreshold})`
              )
              .join(" • ")}
          </p>
        </div>
      )}

      {/* Add Ingredient Form */}
      <form
        onSubmit={handleCreateItem}
        className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-4"
      >
        <h2 className="text-sm font-bold text-stone-900 sm:col-span-4">
          Add Ingredient / Stock Item
        </h2>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ingredient Name"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          value={sku}
          onChange={(e) => setSku(e.target.value)}
          placeholder="SKU (e.g. ING-101)"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          required
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="Unit (grams, ml, pcs)"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          required
          type="number"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          placeholder="Current Stock"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          type="number"
          value={minThreshold}
          onChange={(e) => setMinThreshold(e.target.value)}
          placeholder="Low-Stock Alert Threshold"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          type="number"
          step="0.01"
          value={costPerUnit}
          onChange={(e) => setCostPerUnit(e.target.value)}
          placeholder="Cost per unit (₹)"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          value={supplier}
          onChange={(e) => setSupplier(e.target.value)}
          placeholder="Supplier Name"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="rounded-xl bg-amber-800 px-4 py-2 text-xs font-bold text-white"
        >
          Add Ingredient
        </button>
      </form>

      {/* Inventory Table */}
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-xs">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-stone-200 bg-stone-50 text-[11px] uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Ingredient</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Available</th>
              <th className="px-4 py-3">Alert Level</th>
              <th className="px-4 py-3 text-right">Stock Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {inventory.map((item) => {
              const isLow = item.quantity <= item.minThreshold;
              return (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-stone-900">{item.name}</p>
                    <p className="text-[11px] text-stone-500">
                      {item.sku} • ₹{item.costPerUnit}/{item.unit}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    {item.supplierName}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-extrabold ${
                        isLow ? "text-rose-700" : "text-emerald-700"
                      }`}
                    >
                      {item.quantity} {item.unit}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    {item.minThreshold} {item.unit}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        onClick={() => handleStockAction(item.id, "purchase")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        <PackagePlus className="h-3 w-3" /> Purchase
                      </button>
                      <button
                        onClick={() => handleStockAction(item.id, "wastage")}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-800"
                      >
                        <Trash2 className="h-3 w-3" /> Wastage
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Recipes & Stock Movements */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <Boxes className="h-4 w-4 text-amber-800" />
            Recipe Auto-Deduction Rules
          </h3>
          <form onSubmit={handleAddRecipe} className="mt-3 flex flex-wrap gap-2">
            <select
              value={recipeMenuId}
              onChange={(e) => setRecipeMenuId(Number(e.target.value))}
              className="flex-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs"
            >
              {menu.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <select
              value={recipeInvId}
              onChange={(e) => setRecipeInvId(Number(e.target.value))}
              className="flex-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs"
            >
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.1"
              value={recipeQty}
              onChange={(e) => setRecipeQty(e.target.value)}
              className="w-20 rounded-xl border border-stone-200 px-2 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-bold text-white"
            >
              Link
            </button>
          </form>

          <div className="mt-3 space-y-2 text-xs">
            {recipes.map((r) => (
              <div
                key={r.menuItemId}
                className="rounded-xl bg-stone-50 p-3 border border-stone-100"
              >
                <p className="font-bold text-stone-900">{r.menuItemName}</p>
                <p className="mt-0.5 text-stone-600">
                  {r.ingredients
                    .map(
                      (ing) =>
                        `${ing.inventoryName}: ${ing.qtyPerServing} ${ing.unit}`
                    )
                    .join(" • ")}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="text-sm font-bold text-stone-900">
            Recent Stock Movements (Purchases, Usage & Wastage)
          </h3>
          <div className="mt-3 max-h-72 space-y-2 overflow-y-auto text-xs">
            {movements.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2"
              >
                <div>
                  <p className="font-bold text-stone-900">
                    {m.itemName} ({m.type})
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {m.reason} • {m.staffName}
                  </p>
                </div>
                <span
                  className={`font-extrabold ${
                    m.delta >= 0 ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {m.delta >= 0 ? `+${m.delta}` : m.delta}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
