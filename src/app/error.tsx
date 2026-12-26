"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("BePrompter RMS Error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fbf8f3] p-6 text-stone-900">
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-7 text-center shadow-xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-stone-900">
          Something hit a snag
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
          {error.message ||
            "We could not complete this request cleanly. Try refreshing or returning to the menu."}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            QR Scanner Home
          </Link>
        </div>
      </div>
    </div>
  );
}
