import {
  LayoutDashboard,
  Lock,
  ShieldCheck,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CafeLogo } from "@/components/CafeLogo";
import { QrScanner } from "@/components/QrScanner";
import { getAdminSession } from "@/lib/auth";
import { getAnalyticsSummary, getSettings, getTables } from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function TenantHomePage({
  params,
}: {
  params: Promise<{ cafeSlug: string }>;
}) {
  const { cafeSlug } = await params;
  const session = await getAdminSession();

  try {
    return await withTenantContext(
      undefined,
      async ({ cafeId }) => {
        const settings = getSettings();
        const tables = getTables();
        const isSameCafeAdmin = Boolean(session && session.cafeId === cafeId);
        const analytics = isSameCafeAdmin ? getAnalyticsSummary() : null;
        const basePath = `/c/${encodeURIComponent(cafeSlug)}`;

        return (
          <div className="min-h-screen bg-[#fbf8f3] text-stone-900">
            <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md">
              <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3.5 py-3 sm:gap-3 sm:px-5 sm:py-3.5">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <CafeLogo
                    logoUrl={settings.logoUrl}
                    cafeName={settings.cafeName}
                    fallback="coffee"
                    className="h-9 w-9 rounded-xl bg-amber-800 text-white shadow-sm sm:h-10 sm:w-10"
                    iconClassName="h-4 w-4 sm:h-5 sm:w-5"
                  />
                  <div className="min-w-0">
                    <h1 className="truncate text-sm font-bold tracking-tight text-stone-900 sm:text-base">
                      {settings.cafeName}
                    </h1>
                    <p className="truncate text-[10px] text-stone-500 sm:text-[11px]">
                      Powered by{" "}
                      <strong className="text-amber-800">
                        {settings.poweredBy}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                  <Link
                    href={`${basePath}/menu`}
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-800 px-2.5 py-2 text-[11px] font-bold text-white shadow-sm transition hover:bg-amber-900 active:scale-95 sm:gap-1.5 sm:px-4 sm:text-xs"
                  >
                    <Utensils className="h-3.5 w-3.5" />
                    <span>See Menu</span>
                  </Link>

                  {isSameCafeAdmin ? (
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-2.5 py-2 text-[11px] font-bold text-white shadow-sm transition hover:bg-stone-800 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5 text-amber-400" />
                      <span className="hidden sm:inline">Admin Dashboard</span>
                    </Link>
                  ) : (
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-[11px] font-bold text-stone-800 transition hover:bg-stone-50 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
                    >
                      <Lock className="h-3.5 w-3.5 text-amber-800" />
                      <span>Login</span>
                    </Link>
                  )}
                </div>
              </div>
            </header>

            <main className="mx-auto max-w-5xl px-3.5 py-4 sm:px-5 sm:py-8">
              {isSameCafeAdmin && analytics && session && (
                <section className="mb-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs sm:mb-6 sm:flex-row sm:items-center sm:px-5 sm:py-3.5">
                  <div className="flex items-center gap-2 font-semibold text-emerald-950">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    <span>
                      Admin ({session.email}) • Revenue: ₹{analytics.todayRevenue} •
                      Active Tables: {analytics.activeTablesCount}/{tables.length}
                    </span>
                  </div>
                  <Link
                    href="/dashboard"
                    className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-900"
                  >
                    Open Full Dashboard →
                  </Link>
                </section>
              )}

              {/* Quick Order Strip: Dine-In, Parcel & Live Token Queue */}
              <section className="mb-4 flex flex-col justify-between gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50 via-white to-stone-50 px-4 py-3.5 shadow-xs sm:mb-6 sm:flex-row sm:items-center sm:px-5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-stone-700">
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-950">
                    Dine-In Table QR
                  </span>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-800">
                    Counter / Parcel Pickup
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-900">
                    Live Kitchen Queue &amp; Split UPI
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`${basePath}/display`}
                    className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
                  >
                    Live Queue TV
                  </Link>
                  <Link
                    href={`${basePath}/menu`}
                    className="rounded-xl bg-amber-800 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-amber-900"
                  >
                    Order Menu / Parcel →
                  </Link>
                </div>
              </section>

              <QrScanner tables={tables} basePath={basePath} />
            </main>
          </div>
        );
      },
      cafeSlug
    );
  } catch {
    notFound();
  }
}
