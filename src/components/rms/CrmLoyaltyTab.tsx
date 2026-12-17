"use client";

import { Gift, Megaphone, Star, Tag, Users } from "lucide-react";
import { useState } from "react";
import type {
  CouponRecord,
  CustomerProfile,
  FeedbackRecord,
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
              className="flex items-center justify-between rounded-xl border border-stone-100 bg-stone-50 px-3 py-2"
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
              <div className="text-right">
                <p className="inline-flex items-center gap-1 font-bold text-amber-800">
                  <Gift className="h-3 w-3" /> {c.loyaltyPoints} pts
                </p>
                <p className="text-[11px] text-stone-500">₹{c.totalSpent} LTV</p>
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
    </div>
  );
}
