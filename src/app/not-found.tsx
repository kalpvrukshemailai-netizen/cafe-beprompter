import { Coffee } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fbf8f3] p-6 text-stone-900">
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-7 text-center shadow-xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-900">
          <Coffee className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-stone-900">
          Page or Cafe Not Found
        </h1>
        <p className="mt-1.5 text-xs text-stone-600">
          Check the table QR code or cafe menu link, or sign in to manage your cafe.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link
            href="/menu"
            className="rounded-xl bg-amber-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-900"
          >
            Open Menu
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            QR Scanner
          </Link>
          <Link
            href="/login"
            className="rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-stone-800"
          >
            Staff Login
          </Link>
        </div>
      </div>
    </div>
  );
}
