import {
  Coffee,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { QrScanner } from "@/components/QrScanner";
import { getAdminSession } from "@/lib/auth";
import {
  ensureStoreReady,
  getAnalyticsSummary,
  getSettings,
  getTables,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureStoreReady();
  const settings = getSettings();
  const tables = getTables();
  const session = await getAdminSession();
  const analytics = session ? getAnalyticsSummary() : null;

  return (
    <div className="min-h-screen bg-[#fbf8f3] text-stone-900">
      {/* Top Bar: Brand on Left, Menu & Admin Login/Dashboard on Right-Up Side */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3.5 py-3 sm:gap-3 sm:px-5 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-800 text-white shadow-sm sm:h-10 sm:w-10">
              <Coffee className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-stone-900 sm:text-base">
                {settings.cafeName}
              </h1>
              <p className="truncate text-[10px] text-stone-500 sm:text-[11px]">
                Powered by{" "}
                <strong className="text-amber-800">{settings.poweredBy}</strong>
              </p>
            </div>
          </div>

          {/* Right-Up Side Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Link
              href="/menu"
              className="inline-flex items-center gap-1 rounded-xl bg-amber-800 px-2.5 py-2 text-[11px] font-bold text-white shadow-sm transition hover:bg-amber-900 active:scale-95 sm:gap-1.5 sm:px-4 sm:text-xs"
            >
              <Utensils className="h-3.5 w-3.5" />
              <span>See Menu</span>
            </Link>

            {session ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-2.5 py-2 text-[11px] font-bold text-white shadow-sm transition hover:bg-stone-800 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden xs:inline sm:inline">Admin</span>
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-[11px] font-bold text-stone-800 transition hover:bg-stone-50 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
              >
                <Lock className="h-3.5 w-3.5 text-amber-800" />
                <span>Admin</span>
                <span className="hidden sm:inline">Login</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-3.5 py-4 sm:px-5 sm:py-8">
        {/* Admin-only quick summary (only shown when logged in as admin) */}
        {session && analytics && (
          <section className="mb-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs sm:mb-6 sm:flex-row sm:items-center sm:px-5 sm:py-3.5">
            <div className="flex items-center gap-2 font-semibold text-emerald-950">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <span>
                Admin Signed In ({session.email}) • Revenue: ₹
                {analytics.todayRevenue} • Active Tables:{" "}
                {analytics.activeTablesCount}/{tables.length} • Waiter Calls:{" "}
                {analytics.openWaiterCallsCount}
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

        {/* Primary QR Code Scanner View */}
        <QrScanner tables={tables} />
      </main>
    </div>
  );
}
