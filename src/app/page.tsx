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
import { getAnalyticsSummary, getSettings, getTables } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = getSettings();
  const tables = getTables();
  const session = await getAdminSession();
  const analytics = session ? getAnalyticsSummary() : null;

  return (
    <div className="min-h-screen bg-[#fbf8f3] text-stone-900">
      {/* Top Bar: Brand on Left, Menu & Admin Login/Dashboard on Right-Up Side */}
      <header className="border-b border-stone-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-800 text-white shadow-sm">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-stone-900">
                {settings.cafeName}
              </h1>
              <p className="text-[11px] text-stone-500">
                Powered by{" "}
                <strong className="text-amber-800">{settings.poweredBy}</strong>
              </p>
            </div>
          </div>

          {/* Right-Up Side Actions */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/menu"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-800 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-900"
            >
              <Utensils className="h-3.5 w-3.5" />
              See Menu
            </Link>

            {session ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-stone-800"
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-amber-400" />
                Admin Dashboard
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 transition hover:bg-stone-50"
              >
                <Lock className="h-3.5 w-3.5 text-amber-800" />
                Admin Login
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8">
        {/* Admin-only quick summary (only shown when logged in as admin) */}
        {session && analytics && (
          <section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-3.5 text-xs">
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
