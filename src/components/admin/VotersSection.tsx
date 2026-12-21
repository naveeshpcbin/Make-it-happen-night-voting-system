"use client";

import { useMemo, useState } from "react";
import { Download, Plus, Search, Upload } from "lucide-react";
import type { EntityStatus, ParticipantRecord, VoterRecord } from "@/types/voting";
import { serializeCsv } from "@/lib/voting/csv";

interface VotersSectionProps {
  voters: VoterRecord[];
  participants: ParticipantRecord[];
  onRefresh: () => Promise<void>;
  onOpenCodesTab: () => void;
}

export function VotersSection({
  voters,
  participants,
  onRefresh,
  onOpenCodesTab,
}: VotersSectionProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | EntityStatus>("all");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [participantId, setParticipantId] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editParticipantId, setEditParticipantId] = useState("");

  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return voters.filter((v) => {
      if (statusFilter !== "all" && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.full_name.toLowerCase().includes(q) ||
        (v.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [voters, search, statusFilter]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/voters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim() || null,
          participant_id: participantId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add voter.");
        return;
      }
      setFullName("");
      setEmail("");
      setParticipantId("");
      setFeedback(`Added voter "${data.voter.full_name}".`);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  function startEdit(v: VoterRecord) {
    setEditingId(v.id);
    setEditName(v.full_name);
    setEditEmail(v.email ?? "");
    setEditParticipantId(v.participant_id ?? "");
  }

  async function saveEdit(id: string) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/voters", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          full_name: editName.trim(),
          email: editEmail.trim() || null,
          participant_id: editParticipantId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update voter.");
        return;
      }
      setEditingId(null);
      setFeedback("Voter updated.");
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function setVoterStatus(id: string, status: EntityStatus) {
    setError(null);
    const res = await fetch("/api/admin/voters", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to update voter status.");
      return;
    }
    setFeedback(`Voter marked ${status}.`);
    await onRefresh();
  }

  async function removeOrArchiveVoter(id: string) {
    setError(null);
    const res = await fetch("/api/admin/voters", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, mode: "delete" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to remove voter.");
      return;
    }
    setFeedback(
      data.action === "deleted"
        ? "Voter removed cleanly."
        : "Voter archived to preserve historical ballot audit records.",
    );
    await onRefresh();
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    if (!csvText.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/voters/import", {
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
      setFeedback(`Imported ${data.importedCount} voters.`);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const csv = serializeCsv(
      ["id", "full_name", "email", "linked_participant", "status", "has_voted", "voted_at"],
      filtered.map((v) => [
        v.id,
        v.full_name,
        v.email ?? "",
        v.participant?.display_name ?? "",
        v.status,
        v.has_voted ? "yes" : "no",
        v.voted_at ?? "",
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-2027-voters.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-glass-border bg-navy-surface p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg text-ink">Add Eligible Voter</h2>
            <p className="text-xs text-ink-muted">
              Optionally link a voter to their nominee profile to enforce self-voting prevention.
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
            placeholder="Full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-h-[44px] rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink placeholder:text-ink-subtle sm:col-span-4"
          />
          <input
            type="email"
            placeholder="Email address (optional)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-[44px] rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink placeholder:text-ink-subtle sm:col-span-4"
          />
          <select
            value={participantId}
            onChange={(e) => setParticipantId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-glass-border-strong bg-surface-lowest px-3 text-sm text-ink sm:col-span-2"
          >
            <option value="">No linked nominee</option>
            {participants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.display_name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-star-gold px-4 text-sm font-semibold text-[#2A1700] hover:bg-star-light disabled:opacity-40 sm:col-span-2"
          >
            <Plus className="h-4 w-4" />
            Add Voter
          </button>
        </div>
      </form>

      {csvOpen && (
        <form
          onSubmit={handleCsvImport}
          className="rounded-2xl border border-cyan-live/30 bg-surface-container p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">
              Import Voters CSV (`full_name,email,participant_name,status`)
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
            placeholder={"full_name,email,participant_name,status\nRiya Patel,riya@example.com,PERSON 01,active"}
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            placeholder="Search voters by name or email..."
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

      <div className="overflow-x-auto rounded-2xl border border-glass-border bg-navy-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-glass-border bg-surface-low text-xs uppercase text-ink-subtle">
              <th className="px-4 py-3">Voter</th>
              <th className="px-4 py-3">Linked Nominee (Self-Vote Block)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Voting Status</th>
              <th className="px-4 py-3">Code Hint</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-glass-border">
            {filtered.map((v) => {
              const isEditing = editingId === v.id;
              return (
                <tr key={v.id} className="hover:bg-surface-container/60">
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full rounded-lg border border-glass-border-strong bg-surface-lowest px-2.5 py-1 text-sm text-ink"
                        />
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          placeholder="Email"
                          className="w-full rounded-lg border border-glass-border-strong bg-surface-lowest px-2.5 py-1 text-xs text-ink"
                        />
                      </div>
                    ) : (
                      <div>
                        <div className="font-semibold text-ink">{v.full_name}</div>
                        <div className="text-xs text-ink-subtle">{v.email || "No email"}</div>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {isEditing ? (
                      <select
                        value={editParticipantId}
                        onChange={(e) => setEditParticipantId(e.target.value)}
                        className="rounded-lg border border-glass-border-strong bg-surface-lowest px-2 py-1 text-xs text-ink"
                      >
                        <option value="">None</option>
                        {participants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.display_name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      v.participant?.display_name ?? <span className="text-ink-subtle">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        v.status === "active"
                          ? "bg-emerald-verify/15 text-emerald-verify"
                          : v.status === "inactive"
                            ? "bg-star-gold/15 text-star-light"
                            : "bg-surface-high text-ink-subtle"
                      }`}
                    >
                      {v.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {v.has_voted ? (
                      <span className="inline-flex rounded-full bg-emerald-verify/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-verify">
                        Voted
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-surface-high px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                        Not Voted
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-muted">
                    {v.active_code ? (
                      <span className="text-cyan-live">{v.active_code.code_hint}</span>
                    ) : v.latest_code ? (
                      <span>
                        {v.latest_code.code_hint} ({v.latest_code.status})
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenCodesTab}
                        className="text-star-light hover:underline"
                      >
                        Issue code →
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => saveEdit(v.id)}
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
                            onClick={() => startEdit(v)}
                            className="rounded-lg border border-glass-border-strong px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-high"
                          >
                            Edit
                          </button>
                          {v.status === "active" ? (
                            <button
                              type="button"
                              onClick={() => setVoterStatus(v.id, "inactive")}
                              className="rounded-lg border border-star-gold/40 px-2.5 py-1 text-xs text-star-light"
                            >
                              Deactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setVoterStatus(v.id, "active")}
                              className="rounded-lg border border-emerald-verify/40 px-2.5 py-1 text-xs text-emerald-verify"
                            >
                              Activate
                            </button>
                          )}
                          {v.status !== "archived" && (
                            <button
                              type="button"
                              onClick={() => removeOrArchiveVoter(v.id)}
                              className="rounded-lg border border-glass-border px-2.5 py-1 text-xs text-ink-subtle hover:text-danger"
                            >
                              Remove
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-muted">
                  No voters added yet. Add voters individually or import a CSV above.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
