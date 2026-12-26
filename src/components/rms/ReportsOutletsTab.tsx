"use client";

import {
  BarChart3,
  Building2,
  Calendar,
  Download,
  Layers,
  Plus,
  Printer,
  Star,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import type {
  AnalyticsRangeFilter,
  AnalyticsSummary,
  Outlet,
} from "@/lib/types";

interface ReportsOutletsTabProps {
  outletId: string;
  analytics: AnalyticsSummary;
  outlets: Outlet[];
  canManageOutlets: boolean;
  onSelectOutlet: (id: string) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function ReportsOutletsTab({
  outletId,
  analytics,
  outlets,
  canManageOutlets,
  onSelectOutlet,
  onRefresh,
  onNotify,
}: ReportsOutletsTabProps) {
  const [range, setRange] = useState<AnalyticsRangeFilter["range"]>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [scopedAnalytics, setScopedAnalytics] =
    useState<AnalyticsSummary>(analytics);
  const [loadingRange, setLoadingRange] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (range === "all") {
      setScopedAnalytics(analytics);
    }
  }, [analytics, range]);

  const fetchFilteredAnalytics = async (
    nextRange: AnalyticsRangeFilter["range"],
    nextFrom?: string,
    nextTo?: string
  ) => {
    setRange(nextRange);
    setLoadingRange(true);
    try {
      const qs = new URLSearchParams({
        outletId,
        range: nextRange || "all",
      });
      if (nextRange === "custom") {
        if (nextFrom) qs.set("from", nextFrom);
        if (nextTo) qs.set("to", nextTo);
      }
      const res = await fetch(`/api/analytics?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setScopedAnalytics(data.analytics);
      }
    } finally {
      setLoadingRange(false);
    }
  };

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

  const data = scopedAnalytics;

  const handleDownloadCsv = () => {
    const csvEscape = (val: string | number) => {
      const s = String(val ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows: string[] = [
      ["Section", "Name", "Category / Detail", "Qty / Count", "Amount (INR)", "Share / Note"]
        .map(csvEscape)
        .join(","),
      ["Summary", "Period", data.rangeLabel, data.todayOrders, data.todayRevenue, `AOV INR ${data.avgOrderValue}`]
        .map(csvEscape)
        .join(","),
      ["Summary", "Discounts", "All non-cancelled", "", data.totalDiscounts, ""]
        .map(csvEscape)
        .join(","),
      ["Summary", "Refunds", "Processed refunds", "", data.totalRefunds, ""]
        .map(csvEscape)
        .join(","),
      ["Summary", "Cancelled Orders", "Lost revenue", data.cancelledOrdersCount, data.cancelledRevenueLost, ""]
        .map(csvEscape)
        .join(","),
      ...data.paymentBreakdown.map((p) =>
        ["Payment", p.method.toUpperCase(), "Settlement", p.count, p.amount, ""]
          .map(csvEscape)
          .join(",")
      ),
      ...data.categorySales.map((c) =>
        ["Category", c.categoryName, "Category Sales", c.quantity, c.revenue, `${c.sharePercent}%`]
          .map(csvEscape)
          .join(",")
      ),
      ...data.itemSales.map((i) =>
        ["Item", i.name, i.categoryName, i.quantity, i.revenue, `${i.sharePercent}%`]
          .map(csvEscape)
          .join(",")
      ),
      ...data.cancelledOrders.map((co) =>
        ["Cancelled", co.orderNumber, co.tableCode, 1, co.totalAmount, co.cancelReason]
          .map(csvEscape)
          .join(",")
      ),
    ];

    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `beprompter-sales-${outletId.toLowerCase()}-${range || "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify("Sales report CSV downloaded!");
  };

  return (
    <div className="space-y-6">
      {/* Date Range Filter Bar + Export Buttons */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-amber-800" />
          <span className="text-xs font-extrabold text-stone-900">
            Sales Period: {data.rangeLabel}
          </span>
          {loadingRange && (
            <span className="text-[11px] text-stone-500">Refreshing...</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-stone-200 bg-stone-50 p-1 text-xs font-bold">
            {(
              [
                { id: "today", label: "Today" },
                { id: "week", label: "Weekly (7d)" },
                { id: "month", label: "Monthly (30d)" },
                { id: "all", label: "All Time" },
                { id: "custom", label: "Custom" },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  if (r.id === "custom") {
                    setRange("custom");
                  } else {
                    void fetchFilteredAnalytics(r.id);
                  }
                }}
                className={`rounded-lg px-2.5 py-1 ${
                  range === r.id
                    ? "bg-stone-900 text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {range === "custom" && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-lg border border-stone-200 px-2 py-1 text-xs"
              />
              <span>to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-lg border border-stone-200 px-2 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() =>
                  void fetchFilteredAnalytics("custom", fromDate, toDate)
                }
                className="rounded-lg bg-amber-800 px-3 py-1 font-bold text-white"
              >
                Apply
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Owner KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs text-stone-500">Outlet Sales Revenue</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            ₹{data.todayRevenue}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Dine-In: {data.dineInOrders} • Parcel: {data.takeawayOrders} •
            Delivery: {data.deliveryOrders}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs text-stone-500">Orders & Avg Bill Value</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {data.todayOrders} • ₹{data.avgOrderValue}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Discounts: ₹{data.totalDiscounts} • Refunds: ₹{data.totalRefunds}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs text-stone-500">Cancellations & Wastage</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-700">
            {data.cancelledOrdersCount} Cancelled (₹{data.cancelledRevenueLost})
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            {data.lowStockCount} low stock • {data.wastageEventsCount} wastage logs
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs text-stone-500">Guest Satisfaction</p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold text-amber-600">
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            {data.avgRating} / 5
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Active Tables: {data.activeTablesCount}
          </p>
        </div>
      </div>

      {/* Category-Wise Sales & Payment Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <Layers className="h-4 w-4 text-amber-800" />
            Category-Wise Sales Breakdown
          </h3>
          {data.categorySales.length === 0 ? (
            <p className="mt-3 text-xs text-stone-500">
              No category sales in selected period.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.categorySales.map((cat) => (
                <div key={cat.categoryName} className="space-y-1 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span className="text-stone-900">{cat.categoryName}</span>
                    <span className="text-stone-600">
                      {cat.quantity} sold • ₹{cat.revenue} ({cat.sharePercent}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-stone-100">
                    <div
                      className="h-2.5 rounded-full bg-amber-700"
                      style={{ width: `${cat.sharePercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <h3 className="mt-6 text-sm font-bold text-stone-900">
            Payment Method Breakdown
          </h3>
          <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
            {data.paymentBreakdown.map((p) => (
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

        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <BarChart3 className="h-4 w-4 text-amber-800" />
            Peak Hour Demand
          </h3>
          {data.peakHours.length === 0 ? (
            <p className="mt-3 text-xs text-stone-500">
              No hourly order data yet.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {data.peakHours.map((h) => {
                const maxOrders = Math.max(
                  1,
                  ...data.peakHours.map((x) => x.orders)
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
                        className="h-2.5 rounded-full bg-stone-900"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Full Item-Wise Sales & Cancelled Orders Audit */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="text-sm font-bold text-stone-900">
            Full Item-Wise Sales ({data.itemSales.length} Items Sold)
          </h3>
          {data.itemSales.length === 0 ? (
            <p className="mt-3 text-xs text-stone-500">No items sold yet.</p>
          ) : (
            <div className="mt-3 max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 text-[10px] uppercase text-stone-500">
                  <tr>
                    <th className="py-2">Item</th>
                    <th className="py-2">Category</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.itemSales.map((item) => (
                    <tr key={item.name}>
                      <td className="py-2 font-semibold text-stone-900">
                        {item.name}
                      </td>
                      <td className="py-2 text-stone-500">
                        {item.categoryName}
                      </td>
                      <td className="py-2 text-right font-bold">
                        {item.quantity}
                      </td>
                      <td className="py-2 text-right font-bold text-emerald-700">
                        ₹{item.revenue} ({item.sharePercent}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <XCircle className="h-4 w-4 text-rose-700" />
            Discounts, Refunds & Cancellation Report
          </h3>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-stone-50 p-2.5 border border-stone-100">
              <span className="text-[10px] text-stone-500">Discounts</span>
              <p className="font-extrabold text-stone-900">
                ₹{data.totalDiscounts}
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 p-2.5 border border-stone-100">
              <span className="text-[10px] text-stone-500">Refunds</span>
              <p className="font-extrabold text-amber-800">
                ₹{data.totalRefunds}
              </p>
            </div>
            <div className="rounded-xl bg-rose-50 p-2.5 border border-rose-100">
              <span className="text-[10px] text-rose-700">Cancelled</span>
              <p className="font-extrabold text-rose-800">
                {data.cancelledOrdersCount} (₹{data.cancelledRevenueLost})
              </p>
            </div>
          </div>

          {data.cancelledOrders.length === 0 ? (
            <p className="mt-4 text-xs text-stone-500">
              Zero cancelled orders in this period.
            </p>
          ) : (
            <div className="mt-3 max-h-52 space-y-2 overflow-y-auto text-xs">
              {data.cancelledOrders.map((co) => (
                <div
                  key={co.id}
                  className="flex items-center justify-between rounded-xl border border-rose-100 bg-rose-50/50 px-3 py-2"
                >
                  <div>
                    <p className="font-bold text-stone-900">
                      {co.orderNumber} ({co.tableCode}) • {co.customerName}
                    </p>
                    <p className="text-[11px] text-rose-700">
                      Reason: {co.cancelReason}
                    </p>
                  </div>
                  <span className="font-extrabold text-rose-800">
                    ₹{co.totalAmount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Multi-Outlet Comparison & Management */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <Building2 className="h-4 w-4 text-amber-800" />
          Multi-Outlet Performance Comparison ({outlets.length} Branches)
        </h3>

        <div className="grid gap-3 md:grid-cols-2">
          {data.outletComparison.map((row) => (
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
