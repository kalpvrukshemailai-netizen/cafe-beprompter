"use client";

import { BarChart3, Building2, Plus, Star } from "lucide-react";
import { useState } from "react";
import type { AnalyticsSummary, Outlet } from "@/lib/types";

interface ReportsOutletsTabProps {
  analytics: AnalyticsSummary;
  outlets: Outlet[];
  canManageOutlets: boolean;
  onSelectOutlet: (id: string) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function ReportsOutletsTab({
  analytics,
  outlets,
  canManageOutlets,
  onSelectOutlet,
  onRefresh,
  onNotify,
}: ReportsOutletsTabProps) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");

  const handleCreateOutlet = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/outlets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, name, city, address, phone }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Could not create outlet");
      return;
    }
    setCode("");
    setName("");
    setCity("");
    setAddress("");
    setPhone("");
    await onRefresh();
    onNotify(`Added outlet ${data.outlet.name}`);
  };

  return (
    <div className="space-y-6">
      {/* Owner KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs text-stone-500">Outlet Sales Revenue</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            ₹{analytics.todayRevenue}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Dine-In: {analytics.dineInOrders} • Takeaway:{" "}
            {analytics.takeawayOrders} • Delivery: {analytics.deliveryOrders}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs text-stone-500">Orders & Avg Bill Value</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {analytics.todayOrders} • ₹{analytics.avgOrderValue}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Discounts: ₹{analytics.totalDiscounts} • Refunds: ₹
            {analytics.totalRefunds}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs text-stone-500">Stock & Wastage Health</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-800">
            {analytics.lowStockCount} Low Stock
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            {analytics.wastageEventsCount} wastage logs recorded
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs text-stone-500">Guest Satisfaction</p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold text-amber-600">
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            {analytics.avgRating} / 5
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Active Tables: {analytics.activeTablesCount}
          </p>
        </div>
      </div>

      {/* Peak Hours, Top Items & Payments */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <BarChart3 className="h-4 w-4 text-amber-800" />
            Peak Hour Demand
          </h3>
          <div className="mt-4 space-y-2.5">
            {analytics.peakHours.map((h) => {
              const maxOrders = Math.max(
                1,
                ...analytics.peakHours.map((x) => x.orders)
              );
              const pct = Math.round((h.orders / maxOrders) * 100);
              return (
                <div key={h.hourLabel} className="space-y-1 text-xs">
                  <div className="flex justify-between font-medium">
                    <span>{h.hourLabel}</span>
                    <span>
                      {h.orders} orders (₹{h.revenue})
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-stone-100">
                    <div
                      className="h-2.5 rounded-full bg-amber-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="text-sm font-bold text-stone-900">Top Selling Items</h3>
          <ul className="mt-3 space-y-2 text-xs">
            {analytics.topItems.map((item) => (
              <li
                key={item.name}
                className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2"
              >
                <span className="font-semibold text-stone-800">{item.name}</span>
                <span className="text-stone-600">
                  <strong>{item.quantity}</strong> sold • ₹{item.revenue}
                </span>
              </li>
            ))}
          </ul>

          <h3 className="mt-5 text-sm font-bold text-stone-900">
            Payment Method Breakdown
          </h3>
          <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
            {analytics.paymentBreakdown.map((p) => (
              <div
                key={p.method}
                className="rounded-xl border border-stone-200 p-2.5 text-center"
              >
                <p className="font-bold uppercase text-stone-700">
                  {p.method}
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-stone-900">
                  ₹{p.amount}
                </p>
                <p className="text-[10px] text-stone-500">{p.count} orders</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Multi-Outlet Comparison & Management */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <Building2 className="h-4 w-4 text-amber-800" />
          Multi-Outlet Performance Comparison ({outlets.length} Branches)
        </h3>

        <div className="grid gap-3 md:grid-cols-2">
          {analytics.outletComparison.map((row) => (
            <div
              key={row.outletId}
              className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 p-4 text-xs"
            >
              <div>
                <p className="text-sm font-bold text-stone-900">
                  {row.outletName}
                </p>
                <p className="mt-0.5 text-stone-600">
                  {row.orders} orders • AOV ₹{row.avgOrderValue} •{" "}
                  {row.activeTables} active tables
                </p>
              </div>
              <div className="text-right">
                <p className="text-base font-extrabold text-emerald-700">
                  ₹{row.revenue}
                </p>
                <button
                  onClick={() => onSelectOutlet(row.outletId)}
                  className="mt-1 text-[11px] font-bold text-amber-800 hover:underline"
                >
                  Switch to Outlet →
                </button>
              </div>
            </div>
          ))}
        </div>

        {canManageOutlets && (
          <form
            onSubmit={handleCreateOutlet}
            className="grid gap-2.5 border-t border-stone-100 pt-4 sm:grid-cols-6"
          >
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Code (HSR)"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs uppercase"
            />
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Branch Name"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs sm:col-span-2"
            />
            <input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Address"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Outlet
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
