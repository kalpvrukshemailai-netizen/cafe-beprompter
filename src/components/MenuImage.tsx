"use client";

import { Coffee } from "lucide-react";
import { useState } from "react";

interface MenuImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function MenuImage({ src, alt, className = "" }: MenuImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-amber-100 via-orange-50 to-stone-100 text-amber-800 ${className}`}
      >
        <Coffee className="h-7 w-7 opacity-70" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
      loading="lazy"
    />
  );
}
