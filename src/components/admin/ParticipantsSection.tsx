"use client";

import { useMemo, useState } from "react";
import { Download, Plus, Search, Upload } from "lucide-react";
import type { EntityStatus, ParticipantRecord } from "@/types/voting";
import { serializeCsv } from "@/lib/voting/csv";

interface ParticipantsSectionProps {
  participants: ParticipantRecord[];
  onRefresh: () => Promise<void>;
}

export function ParticipantsSection({
  participants,
  onRefresh,
}: ParticipantsSectionProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | EntityStatus>("all");

  const [newName, setNewName] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editOrder, setEditOrder] = useState<number>(1);

  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.display_name.toLowerCase().includes(q) ||
        (p.presentation_title ?? "").toLowerCase().includes(q)
      );
    });
  }, [participants, search, statusFilter]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/participants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: newName.trim(),
          presentation_title: newTitle.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add participant.");
        return;
      }
      setNewName("");
      setNewTitle("");
      setFeedback(`Added participant "${data.participant.display_name}".`);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  function startEdit(p: ParticipantRecord) {
    setEditingId(p.id);
    setEditName(p.display_name);
    setEditTitle(p.presentation_title ?? "");
    setEditOrder(p.sort_order);
  }

  async function saveEdit(id: string) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/participants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          display_name: editName.trim(),
          presentation_title: editTitle.trim() || null,
          sort_order: Number(editOrder),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update participant.");
        return;
      }
      setEditingId(null);
      setFeedback("Participant updated (UUID & historical votes preserved).");
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: EntityStatus) {
    setError(null);
    const res = await fetch("/api/admin/participants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to update status.");
      return;
    }
    setFeedback(`Participant marked ${status}.`);
    await onRefresh();
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    if (!csvText.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/participants/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "CSV import failed.");
        return;
      }
      setCsvText("");
      setCsvOpen(false);
      setFeedback(`Imported ${data.importedCount} participants.`);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const csv = serializeCsv(
      ["id", "sort_order", "display_name", "presentation_title", "status"],
      filtered.map((p) => [
        p.id,
        p.sort_order,
        p.display_name,
        p.presentation_title ?? "",
        p.status,
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-2027-participants.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Add Participant Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-glass-border bg-navy-surface p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg text-ink">Add Nominee / Participant</h2>
            <p className="text-xs text-ink-muted">
              Add or edit participants dynamically. Public voting shows active participants only.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCsvOpen((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-glass-border-strong bg-surface-container px-3.5 text-xs font-semibold text-ink hover:bg-surface-high"
            >
              <Upload className="h-3.5 w-3.5 text-cyan-live" />
              Import CSV
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-glass-border-strong bg-surface-container px-3.5 text-xs font-semibold text-ink hover:bg-surface-high"
            >
              <Download className="h-3.5 w-3.5 text-star-gold" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <input
            type="text"
            required
            placeholder="Participant name (e.g., Aarav Mehta)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="min-h-[44px] rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink placeholder:text-ink-subtle sm:col-span-5"
          />
          <input
            type="text"
            placeholder="Presentation title (optional)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="min-h-[44px] rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink placeholder:text-ink-subtle sm:col-span-5"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-star-gold px-4 text-sm font-semibold text-[#2A1700] hover:bg-star-light disabled:opacity-40 sm:col-span-2"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>
      </form>

      {/* CSV Import Drawer */}
      {csvOpen && (
        <form
          onSubmit={handleCsvImport}
          className="rounded-2xl border border-cyan-live/30 bg-surface-container p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">
              Import Participants CSV (`display_name,presentation_title,status`)
            </h3>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setCsvText(await file.text());
              }}
              className="text-xs text-ink-muted"
            />
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={"display_name,presentation_title,status\nDr. Maya Lin,Quantum Edge,active"}
            className="w-full rounded-xl border border-glass-border-strong bg-surface-lowest p-3 font-mono text-xs text-ink"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCsvOpen(false)}
              className="rounded-xl border border-glass-border px-4 py-2 text-xs text-ink-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-cyan-live px-4 py-2 text-xs font-semibold text-[#002026]"
            >
              Run CSV Import
            </button>
          </div>
        </form>
      )}

      {(feedback || error) && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            error
              ? "border-danger/40 bg-danger-bg/40 text-danger"
              : "border-emerald-verify/40 bg-emerald-verify/10 text-emerald-verify"
          }`}
        >
          {error ?? feedback}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            placeholder="Search participants..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-glass-border bg-navy-surface pl-9 pr-4 text-sm text-ink placeholder:text-ink-subtle"
          />
        </div>
        <div className="flex gap-1.5">
          {(["all", "active", "inactive", "archived"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold capitalize ${
                statusFilter === st
                  ? "border-star-gold bg-star-gold/15 text-star-light"
                  : "border-glass-border bg-navy-surface text-ink-muted hover:text-ink"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-glass-border bg-navy-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-glass-border bg-surface-low text-xs uppercase text-ink-subtle">
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Nominee Name</th>
              <th className="px-4 py-3">Presentation Title</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-glass-border">
            {filtered.map((p) => {
              const isEditing = editingId === p.id;
              return (
                <tr key={p.id} className="hover:bg-surface-container/60">
                  <td className="px-4 py-3 font-mono text-xs text-cyan-live tabular-nums">
                    {isEditing ? (
                      <input
                        type="number"
                        value={editOrder}
                        onChange={(e) => setEditOrder(Number(e.target.value))}
                        className="w-16 rounded-lg border border-glass-border-strong bg-surface-lowest px-2 py-1 text-xs text-ink"
                      />
                    ) : (
                      String(p.sort_order).padStart(2, "0")
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold text-ink">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full rounded-lg border border-glass-border-strong bg-surface-lowest px-2.5 py-1.5 text-sm text-ink"
                      />
                    ) : (
                      p.display_name
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Presentation title"
                        className="w-full rounded-lg border border-glass-border-strong bg-surface-lowest px-2.5 py-1.5 text-sm text-ink"
                      />
                    ) : (
                      p.presentation_title || <span className="text-ink-subtle">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        p.status === "active"
                          ? "bg-emerald-verify/15 text-emerald-verify"
                          : p.status === "inactive"
                            ? "bg-star-gold/15 text-star-light"
                            : "bg-surface-high text-ink-subtle"
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => saveEdit(p.id)}
                            disabled={saving}
                            className="rounded-lg bg-emerald-verify px-2.5 py-1 text-xs font-semibold text-[#002114]"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-glass-border px-2.5 py-1 text-xs text-ink-muted"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(p)}
                            className="rounded-lg border border-glass-border-strong px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-high"
                          >
                            Edit
                          </button>
                          {p.status !== "active" && (
                            <button
                              type="button"
                              onClick={() => updateStatus(p.id, "active")}
                              className="rounded-lg border border-emerald-verify/40 px-2.5 py-1 text-xs font-medium text-emerald-verify hover:bg-emerald-verify/10"
                            >
                              Activate
                            </button>
                          )}
                          {p.status === "active" && (
                            <button
                              type="button"
                              onClick={() => updateStatus(p.id, "inactive")}
                              className="rounded-lg border border-star-gold/40 px-2.5 py-1 text-xs font-medium text-star-light hover:bg-star-gold/10"
                            >
                              Deactivate
                            </button>
                          )}
                          {p.status !== "archived" && (
                            <button
                              type="button"
                              onClick={() => updateStatus(p.id, "archived")}
                              className="rounded-lg border border-glass-border px-2.5 py-1 text-xs text-ink-subtle hover:text-danger"
                            >
                              Archive
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
