"use client";

import jsQR from "jsqr";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ImageUp,
  QrCode,
  ScanLine,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { TableInfo } from "@/lib/types";

interface QrScannerProps {
  tables: TableInfo[];
  onDetectedCode?: (tableCode: string) => void;
  compact?: boolean;
  basePath?: string;
}

function extractTableCode(rawText: string, validCodes: string[]): string | null {
  const trimmed = rawText.trim();
  // Match /t/T03 or /t/t03
  const pathMatch = trimmed.match(/\/t\/([a-zA-Z0-9_-]+)/i);
  if (pathMatch?.[1]) {
    const code = pathMatch[1].toUpperCase();
    if (validCodes.includes(code)) return code;
    return code;
  }
  // Match T03 or Table 03
  const numMatch = trimmed.match(/^(?:table\s*)?0?(\d{1,2})$/i);
  if (numMatch?.[1]) {
    const padded = `T${numMatch[1].padStart(2, "0")}`;
    if (validCodes.includes(padded)) return padded;
  }
  const upper = trimmed.toUpperCase();
  if (validCodes.includes(upper)) return upper;
  return null;
}

export function QrScanner({
  tables,
  onDetectedCode,
  compact = false,
  basePath = "",
}: QrScannerProps) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detected, setDetected] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");

  const validCodes = tables.map((t) => t.code.toUpperCase());

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }, []);

  const handleDecoded = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      const code = extractTableCode(trimmed, validCodes);
      if (code) {
        setDetected(code);
        stopCamera();
        if (onDetectedCode) {
          onDetectedCode(code);
        } else {
          router.push(`${basePath}/t/${encodeURIComponent(code)}`);
        }
        return true;
      }

      // Open digital menu for cafe QR URLs (including external shortlinks like scan.page)
      if (
        /^https?:\/\//i.test(trimmed) ||
        /\/menu\b/i.test(trimmed) ||
        /^menu$/i.test(trimmed)
      ) {
        setDetected("Menu");
        stopCamera();
        if (onDetectedCode) {
          onDetectedCode("COUNTER");
        } else {
          router.push(`${basePath}/menu`);
        }
        return true;
      }

      setCameraError(
        `QR scanned ("${trimmed}"), but it is not a recognized table or menu QR.`
      );
      return false;
    },
    [basePath, onDetectedCode, router, stopCamera, validCodes]
  );

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setDetected(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera API unavailable in this browser. Upload a QR image or choose your table below."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);
    } catch {
      setCameraError(
        "Camera permission denied or no camera found. You can upload a QR image or select your table below."
      );
      setScanning(false);
    }
  }, []);

  // Auto-start scanner on mount and clean up on unmount
  useEffect(() => {
    void startCamera();
    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  // Continuous frame scan loop when camera is active
  useEffect(() => {
    if (!scanning) return;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= video.HAVE_ENOUGH_DATA) {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (w > 0 && h > 0) {
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, w, h);
            const imgData = ctx.getImageData(0, 0, w, h);
            const code = jsQR(imgData.data, w, h, {
              inversionAttempts: "attemptBoth",
            });
            if (code?.data) {
              if (handleDecoded(code.data)) return;
            }
          }
        }
      }
      setTimeout(tick, 180);
    };

    const timer = setTimeout(tick, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [scanning, handleDecoded]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const tryDecode = (w: number, h: number) => {
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(img, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          return jsQR(imgData.data, w, h, { inversionAttempts: "attemptBoth" });
        };

        let code = tryDecode(img.width, img.height);
        if (!code && Math.max(img.width, img.height) > 900) {
          const scale = 900 / Math.max(img.width, img.height);
          code = tryDecode(
            Math.round(img.width * scale),
            Math.round(img.height * scale)
          );
        }

        if (code?.data) {
          handleDecoded(code.data);
        } else {
          setCameraError("No QR code detected in that image.");
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleManualGo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    const resolved =
      extractTableCode(manualCode, validCodes) ||
      manualCode.trim().toUpperCase();
    if (onDetectedCode) {
      stopCamera();
      onDetectedCode(resolved);
    } else {
      router.push(`/t/${encodeURIComponent(resolved)}`);
    }
  };

  return (
    <div
      className={
        compact
          ? "space-y-3"
          : "rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6"
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900 sm:text-xs">
            <QrCode className="h-3.5 w-3.5" />
            Table QR Code Scanner
          </span>
          <h2 className="mt-2 text-lg font-extrabold tracking-tight text-stone-900 sm:text-2xl">
            Scan Your Table QR to Order
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-stone-500">
            Point your camera at the QR code on your cafe table to open your
            table menu, call a waiter, and pay online or in cash.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          {scanning ? (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50 active:scale-95 sm:py-2"
            >
              <CameraOff className="h-3.5 w-3.5" />
              Stop Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-800 px-3 py-2.5 text-xs font-bold text-white hover:bg-amber-900 active:scale-95 sm:py-2"
            >
              <Camera className="h-3.5 w-3.5" />
              Start Scanner
            </button>
          )}
          <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50 active:scale-95 sm:py-2">
            <ImageUp className="h-3.5 w-3.5 text-amber-800" />
            Upload QR
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Camera Viewport */}
      <div className="relative mt-4 overflow-hidden rounded-2xl bg-stone-950 sm:mt-5">
        <video
          ref={videoRef}
          muted
          playsInline
          className={`h-72 w-full object-cover sm:h-80 ${
            scanning ? "block" : "hidden"
          }`}
        />
        <canvas ref={canvasRef} className="hidden" />

        {scanning ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-40 w-40 rounded-2xl border-2 border-amber-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] sm:h-48 sm:w-48">
              <ScanLine className="absolute inset-x-2 top-1/2 h-6 w-[calc(100%-1rem)] -translate-y-1/2 text-amber-300 animate-pulse" />
            </div>
          </div>
        ) : (
          <div className="flex h-72 flex-col items-center justify-center px-5 text-center text-stone-300 sm:h-80 sm:px-6">
            {detected ? (
              <>
                <CheckCircle2 className="h-10 w-10 text-emerald-400" />
                <p className="mt-2 text-sm font-bold text-white">
                  Detected {detected}! Opening menu...
                </p>
              </>
            ) : (
              <>
                <QrCode className="h-11 w-11 text-amber-400/80 sm:h-12 sm:w-12" />
                <p className="mt-2 text-xs font-semibold text-white sm:text-sm">
                  {cameraError || "Tap 'Start Scanner' to scan a table QR"}
                </p>
                <p className="mt-1 text-[11px] text-stone-400 sm:text-xs">
                  Works with printed table QR codes from the cafe or QR PNGs.
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Manual / Quick Table Picker Fallback */}
      <div className="mt-4 border-t border-stone-100 pt-4 sm:mt-5">
        <form onSubmit={handleManualGo} className="flex gap-2">
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Table number (e.g. T03)"
            className="min-w-0 flex-1 rounded-xl border border-stone-200 px-3 py-2.5 text-base text-stone-900 focus:border-amber-700 focus:outline-none sm:px-3.5 sm:py-2 sm:text-xs"
          />
          <button
            type="submit"
            className="shrink-0 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-stone-800 active:scale-95 sm:py-2"
          >
            Go
          </button>
        </form>

        <div className="mt-3 grid grid-cols-5 gap-1.5 sm:flex sm:flex-wrap">
          {tables.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (onDetectedCode) {
                  stopCamera();
                  onDetectedCode(t.code);
                } else {
                  router.push(`${basePath}/t/${t.code}`);
                }
              }}
              className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5 text-center text-[11px] font-bold text-stone-700 transition hover:border-amber-700 hover:bg-amber-50 hover:text-amber-900 active:scale-95 sm:px-2.5 sm:py-1"
            >
              {t.code}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
