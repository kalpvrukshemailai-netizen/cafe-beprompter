"use client";

import { ArrowLeft, Coffee, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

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
      router.push(nextUrl);
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-7 shadow-xl">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-800 text-white">
          <Coffee className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-extrabold text-stone-900">
            Admin & Staff Login
          </h1>
          <p className="text-xs text-stone-500">
            Roast & Ritual Cafe • Powered by BePrompter
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
        <div>
          <p className="font-semibold">Protected Admin Area</p>
          <p className="mt-0.5 text-[11px] text-amber-900">
            Demo Admin: <code>admin@beprompter.in</code> / <code>admin123</code>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-bold text-stone-700">
            Admin Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@beprompter.in"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm text-stone-900 focus:border-amber-700 focus:outline-none"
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
            placeholder="Enter admin password"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm text-stone-900 focus:border-amber-700 focus:outline-none"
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
          {busy ? "Signing in..." : "Sign In as Admin"}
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
