import { Coffee } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#fbf8f3] p-6 text-stone-900">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-800 text-white shadow-md animate-pulse">
        <Coffee className="h-7 w-7" />
      </div>
      <p className="mt-4 text-sm font-bold text-stone-800">
        Loading BePrompter Cloud POS...
      </p>
      <p className="mt-1 text-xs text-stone-500">
        Syncing live kitchen queue, menu & tables
      </p>
    </div>
  );
}
