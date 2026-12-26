import { Coffee, Store, Tv } from "lucide-react";

interface CafeLogoProps {
  logoUrl?: string;
  cafeName: string;
  fallback?: "coffee" | "store" | "tv";
  className?: string;
  iconClassName?: string;
}

export function CafeLogo({
  logoUrl,
  cafeName,
  fallback = "coffee",
  className = "h-10 w-10 rounded-xl bg-amber-800 text-white",
  iconClassName = "h-5 w-5",
}: CafeLogoProps) {
  const cleanUrl = (logoUrl || "").trim();
  if (cleanUrl) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden border border-stone-200 bg-white ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={cleanUrl}
          alt={`${cafeName} logo`}
          className="h-full w-full object-contain p-0.5"
        />
      </div>
    );
  }

  const Icon = fallback === "store" ? Store : fallback === "tv" ? Tv : Coffee;
  return (
    <div className={`flex shrink-0 items-center justify-center ${className}`}>
      <Icon className={iconClassName} />
    </div>
  );
}
