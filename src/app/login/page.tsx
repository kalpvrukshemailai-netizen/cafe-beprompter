"use client";

import { ArrowLeft, Coffee, Lock, PlusCircle, ShieldCheck } from "lucide-react";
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

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("admin@beprompter.in");
  const [password, setPassword] = useState("");
  const [cafeSlug, setCafeSlug] = useState("");

  // New Cafe Registration State
  const [newCafeName, setNewCafeName] = useState("");
  const [newCafeSlug, setNewCafeSlug] = useState("");
  const [newCity, setNewCity] = useState("Bengaluru");
  const [newUpiVpa, setNewUpiVpa] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const computedSlug = (newCafeSlug || newCafeName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          cafeSlug: cafeSlug.trim() || undefined,
        }),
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

  const handleRegisterCafe = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/cafes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCafeName,
          slug: computedSlug,
          city: newCity,
          upiVpa: newUpiVpa,
          ownerName: ownerName || "Cafe Owner",
          ownerEmail,
          ownerPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create cafe account");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while registering cafe");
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
            {mode === "login" ? "Staff & Admin Login" : "Register New Cafe"}
          </h1>
          <p className="text-xs text-stone-500">
            BePrompter Multi-Cafe Cloud POS
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`rounded-lg py-2 transition ${
            mode === "login"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600"
          }`}
        >
          Staff Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError(null);
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 transition ${
            mode === "register"
              ? "bg-amber-800 text-white shadow-xs"
              : "text-stone-600"
          }`}
        >
          <PlusCircle className="h-3.5 w-3.5" />
          New Cafe Signup
        </button>
      </div>

      {mode === "login" ? (
        <>
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <div className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-4 w-4 text-amber-800" />
              Pilot Cafe Demo Accounts (Roast & Ritual)
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    setCafeSlug("roast-ritual");
                  }}
                  className="rounded-lg border border-amber-300/80 bg-white px-2.5 py-1.5 text-left transition hover:bg-amber-100"
                >
                  <p className="text-[11px] font-bold text-stone-900">
                    {acc.label}
                  </p>
                  <p className="text-[10px] text-stone-500">{acc.role}</p>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-stone-700">
                Cafe Code / Slug (Optional)
              </label>
              <input
                type="text"
                value={cafeSlug}
                onChange={(e) => setCafeSlug(e.target.value)}
                placeholder="Auto-detect from email (or e.g. roast-ritual)"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2 text-xs text-stone-900 focus:border-amber-700 focus:outline-none"
              />
            </div>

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
        </>
      ) : (
        <form onSubmit={handleRegisterCafe} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-bold text-stone-700">
              Cafe / Restaurant Name
            </label>
            <input
              required
              value={newCafeName}
              onChange={(e) => setNewCafeName(e.target.value)}
              placeholder="e.g. Brew Lab Cafe"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-stone-700">
                Menu URL Slug
              </label>
              <input
                value={newCafeSlug}
                onChange={(e) => setNewCafeSlug(e.target.value)}
                placeholder={computedSlug || "brew-lab"}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs lowercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700">
                City
              </label>
              <input
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                placeholder="Bengaluru"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {computedSlug && (
            <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-950">
              Your QR Menu URL: <strong>/c/{computedSlug}/menu</strong>
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-stone-700">
                Owner Name
              </label>
              <input
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Full Name"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700">
                UPI ID (Optional)
              </label>
              <input
                value={newUpiVpa}
                onChange={(e) => setNewUpiVpa(e.target.value)}
                placeholder="cafe@okaxis"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700">
              Owner Login Email
            </label>
            <input
              type="email"
              required
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="owner@brewlab.in"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700">
              Password (min 6 chars)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={ownerPassword}
              onChange={(e) => setOwnerPassword(e.target.value)}
              placeholder="Create strong password"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-800 py-3 text-sm font-bold text-white transition hover:bg-amber-900 disabled:opacity-50"
          >
            <PlusCircle className="h-4 w-4" />
            {busy ? "Provisioning Cafe in Supabase..." : "Create Cafe & Open Dashboard"}
          </button>
        </form>
      )}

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
