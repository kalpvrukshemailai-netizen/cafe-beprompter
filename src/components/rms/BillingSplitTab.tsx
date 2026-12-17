"use client";

import {
  CreditCard,
  Printer,
  Receipt,
  RotateCcw,
  Users,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import type { CafeSettings, OrderRecord } from "@/lib/types";

interface BillingSplitTabProps {
  settings: CafeSettings;
  orders: OrderRecord[];
  canRefund: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function BillingSplitTab({
  settings,
  orders,
  canRefund,
  onRefresh,
  onNotify,
}: BillingSplitTabProps) {
  const billableOrders = orders.filter((o) => o.status !== "cancelled");
  const [selectedOrderId, setSelectedOrderId] = useState<number>(
    billableOrders[0]?.id || 0
  );
  const [splitMode, setSplitMode] = useState<"equal" | "items" | "custom">(
    "equal"
  );
  const [equalPeople, setEqualPeople] = useState(2);
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const [customAmt, setCustomAmt] = useState("");
  const [payMethod, setPayMethod] = useState<"upi" | "cash" | "card">("upi");
  const [refundAmt, setRefundAmt] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const activeOrder =
    billableOrders.find((o) => o.id === selectedOrderId) || billableOrders[0];

  if (!activeOrder) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
        No orders available for billing.
      </div>
    );
  }

  const remainingDue = Math.max(
    0,
    activeOrder.totalAmount - activeOrder.paidAmount
  );

  const selectedItemsRaw = activeOrder.items
    .filter((i) => selectedItemIds.includes(i.id))
    .reduce((s, i) => s + i.lineTotal, 0);
  const selectedItemsTaxed = Math.round(
    selectedItemsRaw *
      (1 +
        (settings.gstRate +
          (activeOrder.orderType === "dine_in"
            ? settings.serviceChargeRate
            : 0)) /
          100)
  );

  const suggestedPayment =
    splitMode === "equal"
      ? Math.min(remainingDue, Math.ceil(activeOrder.totalAmount / equalPeople))
      : splitMode === "items" && selectedItemsTaxed > 0
        ? Math.min(remainingDue, selectedItemsTaxed)
        : splitMode === "custom" && Number(customAmt) > 0
          ? Math.min(remainingDue, Math.round(Number(customAmt)))
          : remainingDue;

  const handleRecordPayment = async (
    amount: number,
    attemptStatus: "success" | "failed" = "success"
  ) => {
    const res = await fetch(`/api/orders/${activeOrder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentAction: "record_payment",
        paymentMethod: payMethod,
        paymentAmount: amount,
        paymentNote: `${splitMode} split (${payMethod.toUpperCase()})`,
        attemptStatus,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Payment failed");
      return;
    }
    setSelectedItemIds([]);
    setCustomAmt("");
    await onRefresh();
    onNotify(
      attemptStatus === "failed"
        ? "Logged failed payment attempt"
        : `Recorded ₹${amount} via ${payMethod.toUpperCase()}`
    );
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(refundAmt || activeOrder.paidAmount);
    const res = await fetch(`/api/orders/${activeOrder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentAction: "refund",
        refundAmount: amt,
        refundReason: refundReason || "Customer refund",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Refund denied");
      return;
    }
    setRefundAmt("");
    setRefundReason("");
    await onRefresh();
    onNotify(`Refunded ₹${amt} on ${activeOrder.orderNumber}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Bill Selector */}
      <div className="no-print space-y-2 lg:col-span-4">
        <h2 className="text-sm font-bold text-stone-900">
          Select Bill / Table Order
        </h2>
        <div className="max-h-[600px] space-y-2 overflow-y-auto pr-1">
          {billableOrders.map((o) => (
            <button
              key={o.id}
              onClick={() => setSelectedOrderId(o.id)}
              className={`w-full rounded-2xl border p-3.5 text-left transition ${
                o.id === activeOrder.id
                  ? "border-amber-700 bg-amber-50/70 shadow-xs"
                  : "border-stone-200 bg-white hover:bg-stone-50"
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-stone-900">
                  {o.orderNumber} • {o.tableCode}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    o.paymentStatus === "paid"
                      ? "bg-emerald-100 text-emerald-800"
                      : o.paymentStatus === "partial"
                        ? "bg-purple-100 text-purple-800"
                        : o.paymentStatus === "refunded"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {o.paymentStatus.replace("_", " ")}
                </span>
              </div>
              <p className="mt-1 text-xs text-stone-500">
                {o.customerName} • Total ₹{o.totalAmount} (Paid ₹{o.paidAmount})
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Right: Digital Receipt, Split Calculator & Mixed Settlement */}
      <div className="space-y-5 lg:col-span-8">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                {settings.cafeName} • Digital Tax Invoice
              </p>
              <h3 className="text-lg font-extrabold text-stone-900">
                {activeOrder.orderNumber} ({activeOrder.tableName})
              </h3>
              <p className="text-xs text-stone-500">
                Guest: {activeOrder.customerName} •{" "}
                {new Date(activeOrder.createdAt).toLocaleString()}
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
            >
              <Printer className="h-3.5 w-3.5" /> Print Receipt
            </button>
          </div>

          <div className="mt-4 space-y-2 text-xs">
            {activeOrder.items.map((line) => (
              <div key={line.id} className="flex justify-between">
                <span className="font-medium text-stone-800">
                  {line.quantity}× {line.itemName}
                </span>
                <span className="font-semibold">₹{line.lineTotal}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-1 border-t border-stone-100 pt-3 text-xs text-stone-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>₹{activeOrder.subtotal.toFixed(2)}</span>
            </div>
            {activeOrder.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount ({activeOrder.discountReason || "Offer"})</span>
                <span>-₹{activeOrder.discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>CGST + SGST ({settings.gstRate}%)</span>
              <span>
                ₹{(activeOrder.cgstAmount + activeOrder.sgstAmount).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Service Charge</span>
              <span>₹{activeOrder.serviceChargeAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-extrabold text-stone-900">
              <span>Bill Total</span>
              <span>₹{activeOrder.totalAmount}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-emerald-700">
              <span>Paid So Far</span>
              <span>₹{activeOrder.paidAmount}</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-amber-900">
              <span>Balance Remaining</span>
              <span>₹{remainingDue}</span>
            </div>
          </div>
        </section>

        {/* Split & Partial / Mixed Payment Controls */}
        {remainingDue > 0 && (
          <section className="no-print rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-sm font-bold text-stone-900">
                <Users className="h-4 w-4 text-amber-800" />
                Split Bill & Partial / Mixed Settlement
              </h4>
              <div className="flex gap-1 text-xs font-bold">
                {(
                  [
                    { id: "equal", label: "Split Equally" },
                    { id: "items", label: "Split Items" },
                    { id: "custom", label: "Custom Amount" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSplitMode(m.id)}
                    className={`rounded-lg px-2.5 py-1 ${
                      splitMode === m.id
                        ? "bg-stone-900 text-white"
                        : "border border-stone-200 text-stone-600"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {splitMode === "equal" && (
              <div className="flex items-center gap-3 text-xs">
                <span>Split between guests:</span>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    onClick={() => setEqualPeople(n)}
                    className={`h-7 w-7 rounded-lg font-bold ${
                      equalPeople === n
                        ? "bg-amber-800 text-white"
                        : "border border-stone-200 bg-stone-50"
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <span className="font-bold text-stone-900">
                  (Share: ₹{suggestedPayment})
                </span>
              </div>
            )}

            {splitMode === "items" && (
              <div className="space-y-1.5">
                {activeOrder.items.map((line) => {
                  const checked = selectedItemIds.includes(line.id);
                  return (
                    <label
                      key={line.id}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedItemIds((prev) =>
                              checked
                                ? prev.filter((x) => x !== line.id)
                                : [...prev, line.id]
                            )
                          }
                        />
                        {line.quantity}× {line.itemName}
                      </span>
                      <span className="font-bold">₹{line.lineTotal}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {splitMode === "custom" && (
              <input
                type="number"
                min={1}
                max={remainingDue}
                value={customAmt}
                onChange={(e) => setCustomAmt(e.target.value)}
                placeholder={`Enter partial amount (max ₹${remainingDue})`}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
              {(["upi", "cash", "card"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setPayMethod(m)}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold uppercase ${
                    payMethod === m
                      ? "bg-amber-800 text-white"
                      : "border border-stone-200 bg-white text-stone-700"
                  }`}
                >
                  {m === "cash" ? (
                    <Wallet className="h-3.5 w-3.5" />
                  ) : (
                    <CreditCard className="h-3.5 w-3.5" />
                  )}
                  {m}
                </button>
              ))}

              <button
                onClick={() => handleRecordPayment(suggestedPayment, "success")}
                className="ml-auto rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                Record ₹{suggestedPayment} Payment
              </button>
              <button
                onClick={() => handleRecordPayment(remainingDue, "success")}
                className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
              >
                Settle Full ₹{remainingDue}
              </button>
            </div>
          </section>
        )}

        {/* Payment Ledger & Refunds */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-stone-900">
            <Receipt className="h-4 w-4 text-amber-800" />
            Payment Attempts, Partial Receipts & Refunds
          </h4>
          {activeOrder.paymentEntries.length === 0 ? (
            <p className="mt-2 text-xs text-stone-500">No payments recorded yet.</p>
          ) : (
            <div className="mt-3 space-y-2 text-xs">
              {activeOrder.paymentEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2"
                >
                  <div>
                    <span className="font-bold uppercase text-stone-900">
                      {entry.method}
                    </span>{" "}
                    • {entry.note}
                  </div>
                  <span
                    className={`font-bold ${
                      entry.status === "refunded" || entry.status === "failed"
                        ? "text-rose-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {entry.status.toUpperCase()} • ₹{entry.amount}
                  </span>
                </div>
              ))}
            </div>
          )}

          {canRefund && activeOrder.paidAmount > 0 && (
            <form
              onSubmit={handleRefund}
              className="no-print mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3"
            >
              <input
                type="number"
                min={1}
                max={activeOrder.paidAmount}
                value={refundAmt}
                onChange={(e) => setRefundAmt(e.target.value)}
                placeholder={`Refund ₹ (max ${activeOrder.paidAmount})`}
                className="w-40 rounded-xl border border-stone-200 px-3 py-1.5 text-xs"
              />
              <input
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Refund reason (required)"
                className="flex-1 rounded-xl border border-stone-200 px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-rose-700 px-3 py-1.5 text-xs font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Process Refund
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
