"use client";

import {
  Cake,
  Gift,
  History,
  Megaphone,
  Star,
  Tag,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import type {
  CouponRecord,
  CustomerProfile,
  FeedbackRecord,
  OrderRecord,
  PromoCampaignLog,
} from "@/lib/types";

interface CrmLoyaltyTabProps {
  customers: CustomerProfile[];
  feedback: FeedbackRecord[];
  coupons: CouponRecord[];
  campaigns: PromoCampaignLog[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function CrmLoyaltyTab({
  customers,
  feedback,
  coupons,
  campaigns,
  onRefresh,
  onNotify,
}: CrmLoyaltyTabProps) {
  const [code, setCode] = useState("");
  const [desc, setDesc] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "flat">(
    "percent"
  );
  const [discountValue, setDiscountValue] = useState("15");
  const [minOrder, setMinOrder] = useState("300");

  const [campTitle, setCampTitle] = useState("");
  const [campMsg, setCampMsg] = useState("");
  const [campChannel, setCampChannel] = useState<"whatsapp" | "sms">(
    "whatsapp"
  );
  const [historyModal, setHistoryModal] = useState<{
    customer: CustomerProfile;
    orders: OrderRecord[];
    feedback: FeedbackRecord[];
  } | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const handleOpenHistory = async (customer: CustomerProfile) => {
    setLoadingHistory(true);
    try {
      const res = await fetch(
        `/api/customers?phone=${encodeURIComponent(customer.phone)}&includeOrders=1`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setHistoryModal({
          customer: data.customer || customer,
          orders: data.orders || [],
          feedback: data.feedback || [],
        });
      }
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        description: desc,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrder),
      }),
    });
    if (res.ok) {
      setCode("");
      setDesc("");
      await onRefresh();
      onNotify("Coupon created!");
    }
  };

  const handleToggleCoupon = async (c: CouponRecord) => {
    const res = await fetch("/api/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
    });
    if (res.ok) await onRefresh();
  };

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: campTitle,
        message: campMsg,
        channel: campChannel,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setCampTitle("");
      setCampMsg("");
      await onRefresh();
      onNotify(
        `Sent to ${data.campaign.recipientCount} opted-in customers via ${campChannel.toUpperCase()}`
      );
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Coupons & Offers */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <Tag className="h-4 w-4 text-amber-800" />
          Loyalty Coupons & Promo Codes
        </h2>
        <form onSubmit={handleCreateCoupon} className="grid gap-2 sm:grid-cols-2">
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Code (e.g. BRUNCH20)"
            className="rounded-xl border border-stone-200 px-3 py-2 text-xs uppercase"
          />
          <input
            required
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Description"
            className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
          />
          <select
            value={discountType}
            onChange={(e) =>
              setDiscountType(e.target.value as "percent" | "flat")
            }
            className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
          >
            <option value="percent">Percent (%)</option>
            <option value="flat">Flat (₹)</option>
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder="Value"
              className="w-20 rounded-xl border border-stone-200 px-2 py-2 text-xs"
            />
            <input
              type="number"
              value={minOrder}
              onChange={(e) => setMinOrder(e.target.value)}
              placeholder="Min ₹"
              className="flex-1 rounded-xl border border-stone-200 px-2 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-amber-800 py-2 text-xs font-bold text-white sm:col-span-2"
          >
            Create Coupon
          </button>
        </form>

        <div className="space-y-2 text-xs">
          {coupons.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5 border border-stone-100"
            >
              <div>
                <p className="font-bold text-stone-900">
                  {c.code} •{" "}
                  {c.discountType === "percent"
                    ? `${c.discountValue}% OFF`
                    : `₹${c.discountValue} OFF`}
                </p>
                <p className="text-[11px] text-stone-500">
                  {c.description} • Used {c.usageCount}×
                </p>
              </div>
              <button
                onClick={() => handleToggleCoupon(c)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                  c.isActive
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-stone-200 text-stone-600"
                }`}
              >
                {c.isActive ? "Active" : "Paused"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Consent-Based Promotional Broadcasts */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <Megaphone className="h-4 w-4 text-amber-800" />
          Opted-In Promotional Broadcasts
        </h2>
        <form onSubmit={handleSendCampaign} className="space-y-2.5">
          <div className="flex gap-2">
            <input
              required
              value={campTitle}
              onChange={(e) => setCampTitle(e.target.value)}
              placeholder="Campaign title"
              className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <select
              value={campChannel}
              onChange={(e) =>
                setCampChannel(e.target.value as "whatsapp" | "sms")
              }
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
            </select>
          </div>
          <textarea
            required
            rows={2}
            value={campMsg}
            onChange={(e) => setCampMsg(e.target.value)}
            placeholder="Message for opted-in guests..."
            className="w-full rounded-xl border border-stone-200 p-2.5 text-xs"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-stone-900 py-2 text-xs font-bold text-white"
          >
            Send to {customers.filter((c) => c.optedInPromo).length} Opted-In Guests
          </button>
        </form>

        <div className="space-y-2 text-xs">
          {campaigns.map((cp) => (
            <div
              key={cp.id}
              className="rounded-xl bg-stone-50 p-3 border border-stone-100"
            >
              <div className="flex justify-between font-bold text-stone-900">
                <span>{cp.title}</span>
                <span className="uppercase text-emerald-700">
                  {cp.channel} • {cp.recipientCount} sent
                </span>
              </div>
              <p className="mt-1 text-stone-600">{cp.message}</p>
            </div>
          ))}
        </div>

        {/* Birthday Club Alerts */}
        {(() => {
          const currentMonth = String(new Date().getMonth() + 1).padStart(2, "0");
          const bdayGuests = customers.filter(
            (c) => c.birthDate && c.birthDate.slice(5, 7) === currentMonth
          );
          return (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold text-amber-950">
                  <Cake className="h-4 w-4 text-amber-800" />
                  Birthday Offers This Month ({bdayGuests.length})
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch("/api/campaigns", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        title: "Happy Birthday 20% Off Treat",
                        message:
                          "Happy Birthday from our cafe! Enjoy 20% off your celebration coffee & dessert this week.",
                        channel: "whatsapp",
                      }),
                    });
                    if (res.ok) {
                      await onRefresh();
                      onNotify("Birthday offer broadcast sent!");
                    }
                  }}
                  className="rounded-lg bg-amber-800 px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  Send Birthday Offer
                </button>
              </div>
              {bdayGuests.length > 0 && (
                <p className="mt-1.5 text-[11px] text-amber-900">
                  Celebrating:{" "}
                  {bdayGuests
                    .map((g) => `${g.name} (${g.birthDate?.slice(5)})`)
                    .join(", ")}
                </p>
              )}
            </div>
          );
        })()}
      </section>

      {/* Customer CRM List */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <Users className="h-4 w-4 text-amber-800" />
          Customer Profiles & Visit History ({customers.length})
        </h3>
        <div className="mt-3 space-y-2 text-xs">
          {customers.map((c) => (
            <div
              key={c.phone}
              className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50 px-3 py-2.5"
            >
              <div>
                <p className="font-bold text-stone-900">
                  {c.name}{" "}
                  {c.optedInPromo && (
                    <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] text-emerald-800">
                      OPT-IN
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-stone-500">
                  +91 {c.phone} • {c.totalVisits} visits
                </p>
              </div>
              <div className="flex items-center gap-3 text-right">
                <div>
                  <p className="inline-flex items-center gap-1 font-bold text-amber-800">
                    <Gift className="h-3 w-3" /> {c.loyaltyPoints} pts
                  </p>
                  <p className="text-[11px] text-stone-500">₹{c.totalSpent} LTV</p>
                </div>
                <button
                  type="button"
                  disabled={loadingHistory}
                  onClick={() => handleOpenHistory(c)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                >
                  <History className="h-3 w-3 text-amber-800" />
                  Orders
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Guest Feedback */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <Star className="h-4 w-4 text-amber-500" />
          Guest Feedback & Ratings
        </h3>
        <div className="mt-3 space-y-2 text-xs">
          {feedback.map((f) => (
            <div
              key={f.id}
              className="rounded-xl border border-stone-100 bg-stone-50 p-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-900">
                  {f.customerName} ({f.tableCode})
                </span>
                <span className="font-bold text-amber-600">
                  {"★".repeat(f.rating)}
                </span>
              </div>
              {f.comment && <p className="mt-1 text-stone-600">{f.comment}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* Customer Order History Drawer / Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-stone-900">
                  {historyModal.customer.name}
                </h3>
                <p className="text-xs text-stone-500">
                  +91 {historyModal.customer.phone} •{" "}
                  {historyModal.customer.totalVisits} visits • ₹
                  {historyModal.customer.totalSpent} spent •{" "}
                  {historyModal.customer.loyaltyPoints} pts
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="rounded-full bg-stone-100 p-1.5 text-stone-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <p className="font-bold uppercase tracking-wide text-stone-500">
                Past Orders ({historyModal.orders.length})
              </p>
              {historyModal.orders.length === 0 ? (
                <p className="text-stone-500">No itemized orders recorded yet.</p>
              ) : (
                historyModal.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-stone-200 bg-stone-50 p-3"
                  >
                    <div className="flex items-center justify-between font-bold text-stone-900">
                      <span>
                        {ord.orderNumber} • {ord.tableCode} (
                        {ord.orderType === "takeaway" ? "Parcel" : "Dine-In"})
                      </span>
                      <span>₹{ord.totalAmount}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      {new Date(ord.createdAt).toLocaleString()} •{" "}
                      <span className="uppercase">{ord.status}</span> •{" "}
                      <span className="uppercase">{ord.paymentStatus}</span>
                    </p>
                    <ul className="mt-2 space-y-0.5 border-t border-stone-200 pt-1.5 text-[11px] text-stone-700">
                      {ord.items.map((l) => (
                        <li key={l.id} className="flex justify-between">
                          <span>
                            {l.quantity}× {l.itemName}
                          </span>
                          <span>₹{l.lineTotal}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
