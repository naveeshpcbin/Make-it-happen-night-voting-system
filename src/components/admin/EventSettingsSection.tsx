"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import type { EventSettingsRecord, VotingStatus } from "@/types/voting";

interface EventSettingsSectionProps {
  settings: EventSettingsRecord | null;
  onRefresh: () => Promise<void>;
  onNavigateTab: (tab: string) => void;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function EventSettingsSection({
  settings,
  onRefresh,
  onNavigateTab,
}: EventSettingsSectionProps) {
  const [eventTitle, setEventTitle] = useState("");
  const [portalTitle, setPortalTitle] = useState("");
  const [portalSubtitle, setPortalSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [votingStatus, setVotingStatus] = useState<VotingStatus>("draft");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setEventTitle(settings.event_title);
    setPortalTitle(settings.portal_title);
    setPortalSubtitle(settings.portal_subtitle);
    setDescription(settings.description);
    setInstructions(settings.voting_instructions);
    setVotingStatus(settings.voting_status);
    setStartAt(toDatetimeLocalValue(settings.voting_start_at));
    setEndAt(toDatetimeLocalValue(settings.voting_end_at));
  }, [settings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_title: eventTitle.trim(),
          portal_title: portalTitle.trim(),
          portal_subtitle: portalSubtitle.trim(),
          description: description.trim(),
          voting_instructions: instructions.trim(),
          voting_status: votingStatus,
          voting_start_at: startAt ? new Date(startAt).toISOString() : null,
          voting_end_at: endAt ? new Date(endAt).toISOString() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save settings.");
        return;
      }
      setFeedback("Event settings saved.");
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="rounded-2xl border border-glass-border bg-navy-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg text-ink">
              Event & Voting Window Settings
            </h2>
            <p className="text-xs text-ink-muted">
              Changes take effect immediately on the public voting portal.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab("participants")}
              className="rounded-xl border border-glass-border-strong px-3 py-1.5 text-xs font-medium text-cyan-live hover:bg-surface-high"
            >
              Manage Participants →
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("voters")}
              className="rounded-xl border border-glass-border-strong px-3 py-1.5 text-xs font-medium text-cyan-live hover:bg-surface-high"
            >
              Manage Voters →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Event Title
            </label>
            <input
              type="text"
              required
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Voting Status
            </label>
            <select
              value={votingStatus}
              onChange={(e) => setVotingStatus(e.target.value as VotingStatus)}
              className="min-h-[44px] w-full rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink"
            >
              <option value="draft">Draft (Closed to public)</option>
              <option value="open">Open (Accepting ballots)</option>
              <option value="paused">Paused (Temporarily closed)</option>
              <option value="closed">Closed (Voting ended)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Public Portal Title
            </label>
            <input
              type="text"
              required
              value={portalTitle}
              onChange={(e) => setPortalTitle(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Public Portal Subtitle
            </label>
            <input
              type="text"
              required
              value={portalSubtitle}
              onChange={(e) => setPortalSubtitle(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Voting Start Date (Optional)
            </label>
            <input
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Voting End Date (Optional)
            </label>
            <input
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-glass-border-strong bg-surface-lowest px-3.5 text-sm text-ink"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Event Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-glass-border-strong bg-surface-lowest p-3 text-sm text-ink"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Voting Instructions (Shown on /vote)
          </label>
          <textarea
            rows={3}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            className="w-full rounded-xl border border-glass-border-strong bg-surface-lowest p-3 text-sm text-ink"
          />
        </div>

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

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-star-gold px-6 text-sm font-semibold text-[#2A1700] hover:bg-star-light disabled:opacity-40"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Event Settings"}
          </button>
        </div>
      </div>
    </form>
  );
}
