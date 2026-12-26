"use client";

import { ArrowRightLeft, Clock, Link2, Plus, Printer, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CafeLogo } from "@/components/CafeLogo";
import type { CafeSettings, TableInfo, TableStatus } from "@/lib/types";

interface TableWithQr extends TableInfo {
  url?: string;
  qrDataUrl?: string;
}

interface FloorTablesTabProps {
  outletId: string;
  settings: CafeSettings;
  tables: TableWithQr[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

function formatDuration(seatedAt: string | null): string {
  if (!seatedAt) return "";
  const mins = Math.max(
    1,
    Math.round((Date.now() - new Date(seatedAt).getTime()) / 60000)
  );
  return `${mins}m`;
}

export function FloorTablesTab({
  outletId,
  settings,
  tables,
  onRefresh,
  onNotify,
}: FloorTablesTabProps) {
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newZone, setNewZone] = useState("Main Floor");
  const [newSeats, setNewSeats] = useState(4);

  // Move / Combine state
  const [moveFrom, setMoveFrom] = useState(tables[0]?.code || "");
  const [moveTo, setMoveTo] = useState(tables[1]?.code || "");
  const [combineA, setCombineA] = useState(tables[0]?.code || "");
  const [combineB, setCombineB] = useState(tables[1]?.code || "");
  const [showQrSheet, setShowQrSheet] = useState(false);

  const handleStatusChange = async (code: string, status: TableStatus) => {
    let guestName: string | undefined;
    let partySize: number | undefined;
    if (status === "occupied") {
      const name = window.prompt(`Assign guest name for ${code}:`, "Walk-in Guest");
      if (name === null) return;
      guestName = name || "Walk-in Guest";
      partySize = Number(window.prompt("Party size:", "2") || "2");
    }
    const res = await fetch(`/api/tables/${encodeURIComponent(code)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, guestName, partySize }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify(`${code} marked ${status}`);
    }
  };

  const handleMoveTable = async () => {
    const res = await fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "move",
        fromCode: moveFrom,
        toCode: moveTo,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Could not move table");
      return;
    }
    await onRefresh();
    onNotify(`Moved ${moveFrom} -> ${moveTo}`);
  };

  const handleCombineTables = async () => {
    const res = await fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "combine",
        primaryCode: combineA,
        secondaryCode: combineB,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Could not combine tables");
      return;
    }
    await onRefresh();
    onNotify(`Combined ${combineA} + ${combineB}`);
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        outletId,
        code: newCode,
        name: newName,
        zone: newZone,
        seats: Number(newSeats),
      }),
    });
    if (res.ok) {
      setNewCode("");
      setNewName("");
      await onRefresh();
      onNotify("Table added to floor plan!");
    }
  };

  const counts = {
    available: tables.filter((t) => t.status === "available").length,
    occupied: tables.filter((t) => t.status === "occupied").length,
    reserved: tables.filter((t) => t.status === "reserved").length,
    cleaning: tables.filter((t) => t.status === "cleaning").length,
  };

  return (
    <div className="space-y-6">
      {/* Floor Summary & Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5">
        <div>
          <h2 className="text-base font-bold text-stone-900">
            Visual Floor Plan & Table Operations ({tables.length} Tables)
          </h2>
          <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-bold">
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800">
              Available: {counts.available}
            </span>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
              Occupied: {counts.occupied}
            </span>
            <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-purple-800">
              Reserved: {counts.reserved}
            </span>
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-800">
              Cleaning: {counts.cleaning}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowQrSheet((v) => !v)}
            className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            {showQrSheet ? "Show Floor Map" : "Show Printable QR Codes"}
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white"
          >
            <Printer className="h-3.5 w-3.5" /> Print QRs
          </button>
        </div>
      </div>

      {/* Move & Combine Tools */}
      {!showQrSheet && (
        <div className="no-print grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <ArrowRightLeft className="h-3.5 w-3.5 text-amber-800" />
              Move Table / Transfer Orders
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <select
                value={moveFrom}
                onChange={(e) => setMoveFrom(e.target.value)}
                className="flex-1 rounded-xl border border-stone-200 px-2.5 py-2 text-xs"
              >
                {tables.map((t) => (
                  <option key={t.id} value={t.code}>
                    From {t.code} ({t.status})
                  </option>
                ))}
              </select>
              <select
                value={moveTo}
                onChange={(e) => setMoveTo(e.target.value)}
                className="flex-1 rounded-xl border border-stone-200 px-2.5 py-2 text-xs"
              >
                {tables.map((t) => (
                  <option key={t.id} value={t.code}>
                    To {t.code} ({t.status})
                  </option>
                ))}
              </select>
              <button
                onClick={handleMoveTable}
                className="rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white"
              >
                Move
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <Link2 className="h-3.5 w-3.5 text-amber-800" />
              Combine Tables for Large Party
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <select
                value={combineA}
                onChange={(e) => setCombineA(e.target.value)}
                className="flex-1 rounded-xl border border-stone-200 px-2.5 py-2 text-xs"
              >
                {tables.map((t) => (
                  <option key={t.id} value={t.code}>
                    {t.code}
                  </option>
                ))}
              </select>
              <select
                value={combineB}
                onChange={(e) => setCombineB(e.target.value)}
                className="flex-1 rounded-xl border border-stone-200 px-2.5 py-2 text-xs"
              >
                {tables.map((t) => (
                  <option key={t.id} value={t.code}>
                    {t.code}
                  </option>
                ))}
              </select>
              <button
                onClick={handleCombineTables}
                className="rounded-xl bg-amber-800 px-3 py-2 text-xs font-bold text-white"
              >
                Combine
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Table Form */}
      <form
        onSubmit={handleAddTable}
        className="no-print grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-5"
      >
        <input
          required
          value={newCode}
          onChange={(e) => setNewCode(e.target.value)}
          placeholder="Code (e.g. T15)"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          required
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Name (e.g. Table 15)"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          value={newZone}
          onChange={(e) => setNewZone(e.target.value)}
          placeholder="Zone"
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <input
          type="number"
          min={1}
          max={20}
          value={newSeats}
          onChange={(e) => setNewSeats(Number(e.target.value))}
          className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-800 px-4 py-2 text-xs font-bold text-white"
        >
          <Plus className="h-4 w-4" /> Add Table
        </button>
      </form>

      {/* Visual Floor Plan Grid vs Printable QR Cards */}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {tables.map((t) => {
          const borderStyle =
            t.status === "occupied"
              ? "border-amber-400 bg-amber-50/40"
              : t.status === "reserved"
                ? "border-purple-300 bg-purple-50/40"
                : t.status === "cleaning"
                  ? "border-sky-300 bg-sky-50/40"
                  : t.status === "bill_requested"
                    ? "border-blue-400 bg-blue-50/40"
                    : "border-emerald-200 bg-white";

          return (
            <div
              key={t.id}
              className={`flex flex-col justify-between rounded-2xl border p-4 shadow-xs break-inside-avoid ${borderStyle}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-stone-900">
                    {t.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      t.status === "occupied"
                        ? "bg-amber-200 text-amber-950"
                        : t.status === "reserved"
                          ? "bg-purple-200 text-purple-900"
                          : t.status === "cleaning"
                            ? "bg-sky-200 text-sky-900"
                            : t.status === "bill_requested"
                              ? "bg-blue-200 text-blue-900"
                              : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {t.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  {t.zone} • {t.seats} seats{" "}
                  {t.assignedWaiter ? `• ${t.assignedWaiter}` : ""}
                </p>

                {t.guestName && (
                  <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-stone-800">
                    <Users className="h-3.5 w-3.5 text-amber-800" />
                    {t.guestName}
                    {t.partySize ? ` (${t.partySize}p)` : ""}
                  </p>
                )}
                {t.seatedAt && (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-amber-900">
                    <Clock className="h-3 w-3" /> Dining: {formatDuration(t.seatedAt)}
                  </p>
                )}
                {t.mergedWithCode && (
                  <p className="mt-0.5 text-[11px] font-bold text-purple-800">
                    Combined w/ {t.mergedWithCode}
                  </p>
                )}

                {showQrSheet && t.qrDataUrl && (
                  <div className="mt-3 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={t.qrDataUrl}
                      alt={`QR for ${t.name}`}
                      className="mx-auto h-36 w-36 rounded-xl border border-stone-200"
                    />
                    <div className="mt-1.5 flex items-center justify-center gap-1.5">
                      {settings.logoUrl && (
                        <CafeLogo
                          logoUrl={settings.logoUrl}
                          cafeName={settings.cafeName}
                          className="h-5 w-5 rounded-md"
                          iconClassName="h-3 w-3"
                        />
                      )}
                      <p className="text-[10px] font-semibold text-stone-600">
                        {settings.cafeName} • Scan to Order
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="no-print mt-3 space-y-1.5">
                <div className="flex gap-1.5">
                  <select
                    value={t.status}
                    onChange={(e) =>
                      handleStatusChange(t.code, e.target.value as TableStatus)
                    }
                    className="flex-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold"
                  >
                    <option value="available">Available</option>
                    <option value="occupied">Occupied (Seat)</option>
                    <option value="reserved">Reserved</option>
                    <option value="cleaning">Cleaning</option>
                    <option value="bill_requested">Bill Requested</option>
                  </select>
                  <Link
                    href={`/t/${t.code}`}
                    target="_blank"
                    className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50"
                  >
                    QR Menu
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
