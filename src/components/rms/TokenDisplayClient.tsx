"use client";

import { CheckCircle2, Clock, Package, Utensils } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { CafeLogo } from "@/components/CafeLogo";

interface PreparingToken {
  orderId: number;
  orderNumber: string;
  queueNumber: number;
  orderType: "dine_in" | "takeaway" | "delivery";
  tableCode: string;
  status: string;
  estimatedWaitMins: number;
  estimatedReadyAt: string;
  itemCount: number;
}

interface ReadyToken {
  orderId: number;
  orderNumber: string;
  orderType: "dine_in" | "takeaway" | "delivery";
  tableCode: string;
  updatedAt: string;
}

interface TokenDisplayClientProps {
  cafeId: string;
  cafeName: string;
  cafeLogoUrl?: string;
  outletId: string;
  initialPreparing: PreparingToken[];
  initialReady: ReadyToken[];
}

export function TokenDisplayClient({
  cafeId,
  cafeName,
  cafeLogoUrl,
  outletId,
  initialPreparing,
  initialReady,
}: TokenDisplayClientProps) {
  const [preparing, setPreparing] = useState<PreparingToken[]>(initialPreparing);
  const [ready, setReady] = useState<ReadyToken[]>(initialReady);
  const [logoUrl, setLogoUrl] = useState<string>(cafeLogoUrl || "");
  const [live, setLive] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        outletId,
        includeDisplay: "1",
      });
      if (cafeId !== "default") qs.set("cafeId", cafeId);
      const res = await fetch(`/api/queue?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.preparingTokens)) setPreparing(d.preparingTokens);
        if (Array.isArray(d.readyTokens)) setReady(d.readyTokens);
        if (typeof d.cafeLogoUrl === "string") setLogoUrl(d.cafeLogoUrl);
      }
    } catch {
      // ignore transient poll errors
    }
  }, [cafeId, outletId]);

  useEffect(() => {
    const qs = new URLSearchParams({ includeQueue: "1" });
    if (cafeId !== "default") qs.set("cafeId", cafeId);
    const es = new EventSource(`/api/events?${qs.toString()}`);
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.onmessage = (evt) => {
      try {
        const d = JSON.parse(evt.data) as { type?: string };
        if (d.type && d.type !== "connected") void refresh();
      } catch {
        // ignore
      }
    };
    const poll = setInterval(() => {
      void refresh();
    }, 4000);
    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [cafeId, refresh]);

  return (
    <div className="min-h-screen bg-stone-950 p-4 text-white sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-4">
          <div className="flex items-center gap-3">
            <CafeLogo
              logoUrl={logoUrl}
              cafeName={cafeName}
              fallback="tv"
              className="h-11 w-11 rounded-2xl bg-amber-700 text-white"
              iconClassName="h-6 w-6"
            />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                {cafeName} — Live Order Token Board
              </h1>
              <p className="text-xs text-stone-400">
                Watch your Order Number & Queue Position update in real time
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${
              live
                ? "bg-emerald-950 text-emerald-300 border border-emerald-700"
                : "bg-stone-900 text-stone-400 border border-stone-700"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                live ? "bg-emerald-400 animate-pulse" : "bg-stone-500"
              }`}
            />
            {live ? "LIVE SYNC" : "AUTO REFRESH"}
          </span>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* LEFT COLUMN: PREPARING / IN LINE */}
          <section className="rounded-3xl border border-stone-800 bg-stone-900/80 p-5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-amber-300">
              <Clock className="h-5 w-5" />
              Preparing Now ({preparing.length} in line)
            </h2>

            {preparing.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-stone-700 p-10 text-center text-sm text-stone-400">
                No orders currently waiting in queue.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {preparing.map((tok) => {
                  const isParcel =
                    tok.orderType === "takeaway" || tok.tableCode === "TAKEAWAY";
                  return (
                    <div
                      key={tok.orderId}
                      className="flex items-center justify-between rounded-2xl border border-stone-700 bg-stone-950 px-4 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-700 text-base font-black text-white">
                          #{tok.queueNumber}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xl font-black tracking-wide text-white">
                              {tok.orderNumber}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                                isParcel
                                  ? "bg-indigo-900 text-indigo-200"
                                  : "bg-stone-800 text-stone-200"
                              }`}
                            >
                              {isParcel ? (
                                <>
                                  <Package className="h-3 w-3" /> PARCEL
                                </>
                              ) : (
                                <>
                                  <Utensils className="h-3 w-3" /> {tok.tableCode}
                                </>
                              )}
                            </span>
                          </div>
                          <p className="text-xs text-stone-400">
                            {tok.itemCount} item{tok.itemCount > 1 ? "s" : ""} •{" "}
                            {tok.status === "preparing" ? "Cooking now" : "In queue"}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="block text-lg font-extrabold text-amber-300">
                          ~{tok.estimatedWaitMins}m
                        </span>
                        <span className="text-[11px] text-stone-400">
                          Est. Ready
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIGHT COLUMN: READY FOR PICKUP / SERVE */}
          <section className="rounded-3xl border border-emerald-700/60 bg-emerald-950/30 p-5">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              Ready Now — Collect Order ({ready.length})
            </h2>

            {ready.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-emerald-900 p-10 text-center text-sm text-emerald-200/60">
                Completed orders will flash here for pickup!
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {ready.map((tok) => {
                  const isParcel =
                    tok.orderType === "takeaway" || tok.tableCode === "TAKEAWAY";
                  return (
                    <div
                      key={tok.orderId}
                      className="rounded-2xl border-2 border-emerald-500 bg-emerald-900/40 p-4 text-center shadow-lg"
                    >
                      <span className="block text-3xl font-black tracking-wider text-white">
                        {tok.orderNumber}
                      </span>
                      <span
                        className={`mt-2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                          isParcel
                            ? "bg-indigo-600 text-white"
                            : "bg-emerald-500 text-stone-950"
                        }`}
                      >
                        {isParcel
                          ? "PARCEL PICKUP AT COUNTER"
                          : `SERVING AT ${tok.tableCode}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
