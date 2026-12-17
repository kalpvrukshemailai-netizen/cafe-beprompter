"use client";

import { Clock, ShieldCheck, UserPlus } from "lucide-react";
import { useState } from "react";
import type { ActivityLog, StaffAccount, StaffRole } from "@/lib/types";

interface StaffActivityTabProps {
  outletId: string;
  staff: Omit<StaffAccount, "password">[];
  activityLogs: ActivityLog[];
  canManageStaff: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function StaffActivityTab({
  outletId,
  staff,
  activityLogs,
  canManageStaff,
  onRefresh,
  onNotify,
}: StaffActivityTabProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("staff123");
  const [role, setRole] = useState<StaffRole>("waiter");
  const [section, setSection] = useState("Main Floor");

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        outletId,
        name,
        email,
        password,
        role,
        assignedSection: section,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Failed to add staff");
      return;
    }
    setName("");
    setEmail("");
    await onRefresh();
    onNotify(`Added ${data.member.name} (${data.member.role})`);
  };

  const handleToggleShift = async (id: number) => {
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, toggleShift: true }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify("Shift attendance updated");
    }
  };

  const handleSectionUpdate = async (id: number) => {
    const nextSection = window.prompt("Assign table/floor section:");
    if (nextSection === null) return;
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, assignedSection: nextSection }),
    });
    if (res.ok) {
      await onRefresh();
      onNotify("Section updated");
    }
  };

  return (
    <div className="space-y-6">
      {canManageStaff && (
        <form
          onSubmit={handleCreateStaff}
          className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-6"
        >
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-stone-900 sm:col-span-6">
            <UserPlus className="h-4 w-4 text-amber-800" />
            Create Staff Account & Role Access
          </h2>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name"
            className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
          />
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
          />
          <input
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRole)}
            className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
          >
            <option value="manager">Manager</option>
            <option value="cashier">Cashier</option>
            <option value="waiter">Waiter</option>
            <option value="kitchen">Kitchen</option>
            <option value="reception">Reception</option>
          </select>
          <input
            value={section}
            onChange={(e) => setSection(e.target.value)}
            placeholder="Assigned Section"
            className="rounded-xl border border-stone-200 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-xl bg-amber-800 px-4 py-2 text-xs font-bold text-white"
          >
            Add Staff
          </button>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <ShieldCheck className="h-4 w-4 text-amber-800" />
            Staff Roster, Sections & Shift Attendance
          </h3>
          <div className="mt-3 space-y-2.5 text-xs">
            {staff.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50 p-3"
              >
                <div>
                  <p className="font-bold text-stone-900">
                    {m.name}{" "}
                    <span className="ml-1 rounded bg-stone-900 px-1.5 py-0.5 text-[10px] uppercase text-amber-300">
                      {m.role}
                    </span>
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {m.email} • Section: <strong>{m.assignedSection}</strong> •{" "}
                    {m.totalShifts} shifts
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {canManageStaff && (
                    <button
                      onClick={() => handleSectionUpdate(m.id)}
                      className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold"
                    >
                      Assign Section
                    </button>
                  )}
                  <button
                    onClick={() => handleToggleShift(m.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      m.isClockedIn
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-stone-200 text-stone-700"
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    {m.isClockedIn ? "On Shift" : "Clock In"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h3 className="text-sm font-bold text-stone-900">
            Staff Activity & Security Audit Log
          </h3>
          <div className="mt-3 max-h-96 space-y-2 overflow-y-auto text-xs">
            {activityLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-stone-100 bg-stone-50 p-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900">
                    {log.action}
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                </div>
                <p className="mt-0.5 text-stone-600">{log.details}</p>
                <p className="mt-0.5 text-[10px] text-stone-400">
                  By {log.actorName} ({log.actorRole})
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
