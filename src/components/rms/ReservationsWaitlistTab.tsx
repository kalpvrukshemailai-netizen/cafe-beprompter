"use client";

import { CalendarClock, Clock, Send, UserCheck, Users } from "lucide-react";
import { useState } from "react";
import type {
  ReservationRecord,
  TableInfo,
  WaitlistEntry,
} from "@/lib/types";

interface ReservationsWaitlistTabProps {
  outletId: string;
  tables: TableInfo[];
  reservations: ReservationRecord[];
  waitlist: WaitlistEntry[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function ReservationsWaitlistTab({
  outletId,
  tables,
  reservations,
  waitlist,
  onRefresh,
  onNotify,
}: ReservationsWaitlistTabProps) {
  const todayStr = new Date().toISOString().slice(0, 10);

  // Reservation Form
  const [resName, setResName] = useState("");
  const [resPhone, setResPhone] = useState("");
  const [resGuests, setResGuests] = useState(2);
  const [resDate, setResDate] = useState(todayStr);
  const [resTime, setResTime] = useState("19:30");
  const [resTable, setResTable] = useState("");
  const [resNotes, setResNotes] = useState("");

  // Waitlist Form
  const [wlName, setWlName] = useState("");
  const [wlPhone, setWlPhone] = useState("");
  const [wlGuests, setWlGuests] = useState(2);
  const [wlMins, setWlMins] = useState(15);
  const [seatTarget, setSeatTarget] = useState<Record<number, string>>({});

  const handleAddReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        outletId,
        guestName: resName,
        phone: resPhone,
        partySize: Number(resGuests),
        date: resDate,
        time: resTime,
        tableCode: resTable || null,
        notes: resNotes,
      }),
    });
    if (res.ok) {
      setResName("");
      setResPhone("");
      setResNotes("");
      await onRefresh();
      onNotify("Reservation booked!");
    }
  };

  const handleReservationAction = async (
    id: number,
    patch: { status?: ReservationRecord["status"]; reminderSent?: boolean }
  ) => {
    const res = await fetch("/api/reservations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify(
        patch.reminderSent
          ? "Confirmation / reminder sent to guest!"
          : `Reservation updated to ${patch.status}`
      );
    }
  };

  const handleAddWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        outletId,
        guestName: wlName,
        phone: wlPhone,
        partySize: Number(wlGuests),
        estimatedWaitMins: Number(wlMins),
      }),
    });
    if (res.ok) {
      setWlName("");
      setWlPhone("");
      await onRefresh();
      onNotify("Guest added to walk-in waiting queue!");
    }
  };

  const handleWaitlistAction = async (
    id: number,
    status: WaitlistEntry["status"],
    tableCode?: string
  ) => {
    const res = await fetch("/api/waitlist", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, tableCode: tableCode || null }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify(`Waitlist updated to ${status}`);
    }
  };

  const availableTables = tables.filter((t) => t.status === "available");

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* LEFT: ADVANCE RESERVATIONS */}
      <section className="space-y-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <CalendarClock className="h-4 w-4 text-amber-800" />
            Advance Table Reservations ({reservations.length})
          </h2>

          <form
            onSubmit={handleAddReservation}
            className="mt-3 grid gap-2.5 sm:grid-cols-3"
          >
            <input
              required
              value={resName}
              onChange={(e) => setResName(e.target.value)}
              placeholder="Guest Name"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <input
              required
              value={resPhone}
              onChange={(e) => setResPhone(e.target.value)}
              placeholder="Phone"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={1}
              value={resGuests}
              onChange={(e) => setResGuests(Number(e.target.value))}
              placeholder="Guests"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={resDate}
              onChange={(e) => setResDate(e.target.value)}
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <input
              type="time"
              value={resTime}
              onChange={(e) => setResTime(e.target.value)}
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <select
              value={resTable}
              onChange={(e) => setResTable(e.target.value)}
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            >
              <option value="">Assign Table (Auto/Later)</option>
              {tables.map((t) => (
                <option key={t.id} value={t.code}>
                  {t.name} ({t.seats}p)
                </option>
              ))}
            </select>
            <input
              value={resNotes}
              onChange={(e) => setResNotes(e.target.value)}
              placeholder="Special request / occasion..."
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs sm:col-span-2"
            />
            <button
              type="submit"
              className="rounded-xl bg-amber-800 px-4 py-2 text-xs font-bold text-white"
            >
              Book Table
            </button>
          </form>
        </div>

        <div className="space-y-3">
          {reservations.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-stone-200 bg-white p-4 text-xs shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    {r.guestName} • {r.partySize} guests
                  </p>
                  <p className="text-stone-500">
                    {r.date} at {r.time} • {r.phone}{" "}
                    {r.tableCode ? `• Table ${r.tableCode}` : ""}
                  </p>
                  {r.notes && (
                    <p className="mt-1 italic text-amber-900">{r.notes}</p>
                  )}
                </div>
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-stone-700">
                  {r.status}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.status === "pending" && (
                  <button
                    onClick={() =>
                      handleReservationAction(r.id, { status: "confirmed" })
                    }
                    className="rounded-lg bg-emerald-700 px-2.5 py-1 font-bold text-white"
                  >
                    Confirm
                  </button>
                )}
                {(r.status === "pending" || r.status === "confirmed") && (
                  <>
                    <button
                      onClick={() =>
                        handleReservationAction(r.id, { status: "seated" })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 font-bold text-white"
                    >
                      <UserCheck className="h-3 w-3" /> Seat Now
                    </button>
                    <button
                      onClick={() =>
                        handleReservationAction(r.id, { reminderSent: true })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 font-semibold"
                    >
                      <Send className="h-3 w-3" />
                      {r.reminderSent ? "Reminder Sent" : "Send Reminder"}
                    </button>
                    <button
                      onClick={() =>
                        handleReservationAction(r.id, { status: "cancelled" })
                      }
                      className="rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-700"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* RIGHT: WALK-IN WAITING LIST */}
      <section className="space-y-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <Users className="h-4 w-4 text-amber-800" />
            Walk-In Waiting List Queue ({waitlist.filter((w) => w.status === "waiting" || w.status === "notified").length} Waiting)
          </h2>

          <form
            onSubmit={handleAddWaitlist}
            className="mt-3 grid gap-2.5 sm:grid-cols-4"
          >
            <input
              required
              value={wlName}
              onChange={(e) => setWlName(e.target.value)}
              placeholder="Guest Name"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <input
              required
              value={wlPhone}
              onChange={(e) => setWlPhone(e.target.value)}
              placeholder="Phone"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={1}
              value={wlGuests}
              onChange={(e) => setWlGuests(Number(e.target.value))}
              placeholder="Party size"
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                min={5}
                value={wlMins}
                onChange={(e) => setWlMins(Number(e.target.value))}
                className="w-16 rounded-xl border border-stone-200 px-2 py-2 text-xs"
                title="Estimated wait mins"
              />
              <button
                type="submit"
                className="flex-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white"
              >
                Add Queue
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-3">
          {waitlist.map((w, idx) => (
            <div
              key={w.id}
              className="rounded-2xl border border-stone-200 bg-white p-4 text-xs shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-amber-900 px-2 py-0.5 font-bold text-white">
                      #{idx + 1}
                    </span>
                    <span className="text-sm font-bold text-stone-900">
                      {w.guestName} ({w.partySize}p)
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-stone-500">
                    <Clock className="h-3 w-3" /> Est. {w.estimatedWaitMins}m •{" "}
                    {w.phone}
                  </p>
                </div>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                  {w.status.replace("_", " ")}
                </span>
              </div>

              {(w.status === "waiting" || w.status === "notified") && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {w.status === "waiting" && (
                    <button
                      onClick={() => handleWaitlistAction(w.id, "notified")}
                      className="rounded-lg border border-amber-700 bg-amber-50 px-2.5 py-1 font-bold text-amber-900"
                    >
                      Notify Table Ready
                    </button>
                  )}
                  <select
                    value={seatTarget[w.id] || availableTables[0]?.code || ""}
                    onChange={(e) =>
                      setSeatTarget((prev) => ({
                        ...prev,
                        [w.id]: e.target.value,
                      }))
                    }
                    className="rounded-lg border border-stone-200 px-2 py-1 text-xs"
                  >
                    {availableTables.map((t) => (
                      <option key={t.id} value={t.code}>
                        {t.code} ({t.seats}p)
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() =>
                      handleWaitlistAction(
                        w.id,
                        "seated",
                        seatTarget[w.id] || availableTables[0]?.code
                      )
                    }
                    className="rounded-lg bg-emerald-700 px-2.5 py-1 font-bold text-white"
                  >
                    Seat
                  </button>
                  <button
                    onClick={() => handleWaitlistAction(w.id, "skipped")}
                    className="rounded-lg border border-stone-200 px-2 py-1 text-stone-600"
                  >
                    Skip
                  </button>
                  <button
                    onClick={() => handleWaitlistAction(w.id, "no_show")}
                    className="rounded-lg border border-rose-200 px-2 py-1 text-rose-700"
                  >
                    No-Show
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
