"use client";

import { ArrowLeft, Coffee, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

const DEMO_ACCOUNTS = [
  { label: "Owner / Admin", email: "admin@beprompter.in", pass: "admin123", role: "All Access" },
  { label: "Manager", email: "manager@beprompter.in", pass: "staff123", role: "Ops & Stock" },
  { label: "Cashier", email: "cashier@beprompter.in", pass: "staff123", role: "POS & Split Bills" },
  { label: "Waiter", email: "waiter@beprompter.in", pass: "staff123", role: "Tables & Orders" },
  { label: "Kitchen (KDS)", email: "kitchen@beprompter.in", pass: "staff123", role: "KDS Tickets" },
  { label: "Reception", email: "reception@beprompter.in", pass: "staff123", role: "Bookings & Queue" },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("admin@beprompter.in");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        return;
      }
      if (data.user?.role === "kitchen" && nextUrl === "/dashboard") {
        router.push("/dashboard?tab=kds");
      } else if (data.user?.role === "reception" && nextUrl === "/dashboard") {
        router.push("/dashboard?tab=reservations");
      } else if (data.user?.role === "cashier" && nextUrl === "/dashboard") {
        router.push("/dashboard?tab=billing");
      } else {
        router.push(nextUrl);
      }
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-xl sm:p-7">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-800 text-white">
          <Coffee className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-extrabold text-stone-900">
            Staff & Admin Login
          </h1>
          <p className="text-xs text-stone-500">
            BePrompter Restaurant Management System
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
        <div className="flex items-center gap-1.5 font-semibold">
          <ShieldCheck className="h-4 w-4 text-amber-800" />
          Quick Role Switcher (Demo Accounts)
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setEmail(acc.email);
                setPassword(acc.pass);
              }}
              className="rounded-lg border border-amber-300/80 bg-white px-2.5 py-1.5 text-left transition hover:bg-amber-100"
            >
              <p className="text-[11px] font-bold text-stone-900">{acc.label}</p>
              <p className="text-[10px] text-stone-500">{acc.role}</p>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-bold text-stone-700">
            Staff / Admin Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@beprompter.in"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-base text-stone-900 focus:border-amber-700 focus:outline-none sm:text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700">
            Password
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-base text-stone-900 focus:border-amber-700 focus:outline-none sm:text-sm"
          />
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 py-3 text-sm font-bold text-white transition hover:bg-stone-800 disabled:opacity-50"
        >
          <Lock className="h-4 w-4 text-amber-400" />
          {busy ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div className="mt-5 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-stone-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to QR Scanner & Menu
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fbf8f3] p-4">
      <Suspense fallback={<div className="text-sm text-stone-500">Loading...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
