"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, RefreshCw, ShieldOff } from "lucide-react";
import type { EventAccessCodeRecord, VotingStatus } from "@/types/voting";

interface AccessCodesSectionProps {
  activeEventCode: EventAccessCodeRecord | null;
  codeHistory: EventAccessCodeRecord[];
  votingStatus: VotingStatus;
  onRefresh: () => Promise<void>;
}

export function AccessCodesSection({
  activeEventCode,
  codeHistory,
  votingStatus,
  onRefresh,
}: AccessCodesSectionProps) {
  const [customCode, setCustomCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [latestPlaintext, setLatestPlaintext] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveCode(useRandom: boolean) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const payload = useRandom
        ? { action: "set_event_code" }
        : { action: "set_event_code", customCode: customCode.trim() };

      if (!useRandom && customCode.trim().length < 4) {
        setError("Enter an access code of at least 4 characters.");
        return;
      }

      const res = await fetch("/api/admin/codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to update event access code.");
        return;
      }
      setLatestPlaintext(data.plaintextCode);
      setCustomCode("");
      setFeedback(
        votingStatus === "open"
          ? "Event access code updated and active now. Share it with participants."
          : "Event access code saved. Click 'Open Voting' in Overview or Event Settings so participants can use it.",
      );
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(codeId: string) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_event_code", codeId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to revoke access code.");
        return;
      }
      setLatestPlaintext(null);
      setFeedback("Event access code revoked.");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function copyShareText() {
    if (!latestPlaintext) return;
    const url =
      typeof window !== "undefined" ? `${window.location.origin}/vote` : "/vote";
    await navigator.clipboard.writeText(
      `My 2027 – Official Voting Portal: ${url}\nAccess Code: ${latestPlaintext}`,
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Single Event Access Code Card */}
      <div className="rounded-2xl border border-glass-border bg-navy-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink">
              Single Event Access Code
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Set or generate the single access code shared with participants. It only works while voting is{" "}
              <strong className="text-ink">Open</strong>; once you close voting, the access code becomes invalid automatically.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              activeEventCode && votingStatus === "open"
                ? "border border-emerald-verify/40 bg-emerald-verify/15 text-emerald-verify"
                : activeEventCode
                  ? "border border-star-gold/40 bg-star-gold/15 text-star-light"
                  : "border border-glass-border bg-surface-container text-ink-muted"
            }`}
          >
            {activeEventCode && votingStatus === "open"
              ? "Active & Live"
              : activeEventCode
                ? `Saved (Voting ${votingStatus})`
                : "No Active Code"}
          </span>
        </div>

        {/* Active Code Status Display */}
        {activeEventCode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-glass-border-strong bg-surface-container p-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Current Event Code
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-star-light">
                {latestPlaintext ?? `${activeEventCode.code_hint} (Hashed)`}
              </div>
              <div className="mt-0.5 text-xs text-ink-muted">
                Accepted ballots with this code:{" "}
                <span className="font-mono font-semibold text-ink">
                  {activeEventCode.accepted_ballots ?? 0}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {latestPlaintext && (
                <button
                  type="button"
                  onClick={copyShareText}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-verify/40 bg-emerald-verify/15 px-3.5 text-xs font-semibold text-emerald-verify"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied Link & Code
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Link & Code
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRevoke(activeEventCode.id)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-danger/40 bg-danger-bg/30 px-3.5 text-xs font-semibold text-danger hover:bg-danger-bg/50 disabled:opacity-40"
              >
                <ShieldOff className="h-3.5 w-3.5" />
                Revoke Code
              </button>
            </div>
          </div>
        )}

        {/* Set Custom Code or Generate Random */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <input
            type="text"
            value={customCode}
            onChange={(e) => setCustomCode(e.target.value)}
            placeholder="Enter custom code (e.g. MY27-NIGHT)"
            className="min-h-[46px] rounded-xl border border-glass-border-strong bg-surface-lowest px-4 font-mono text-sm uppercase tracking-wider text-ink placeholder:normal-case placeholder:tracking-normal placeholder:text-ink-subtle sm:col-span-6"
          />
          <button
            type="button"
            disabled={busy || customCode.trim().length < 4}
            onClick={() => saveCode(false)}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-star-gold px-4 text-xs font-semibold text-[#2A1700] hover:bg-star-light disabled:pointer-events-none disabled:opacity-40 sm:col-span-3"
          >
            <KeyRound className="h-4 w-4" />
            Set Custom Code
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => saveCode(true)}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-cyan-live/40 bg-cyan-live/10 px-4 text-xs font-semibold text-cyan-live hover:bg-cyan-live/20 disabled:opacity-40 sm:col-span-3"
          >
            <RefreshCw className="h-4 w-4" />
            Generate Random Code
          </button>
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
      </div>

      {/* History Table */}
      <div className="overflow-x-auto rounded-2xl border border-glass-border bg-navy-surface">
        <div className="border-b border-glass-border px-5 py-3.5 text-sm font-semibold text-ink">
          Event Access Code History
        </div>
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-glass-border bg-surface-low text-xs uppercase text-ink-subtle">
              <th className="px-4 py-3">Masked Code</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Accepted Ballots</th>
              <th className="px-4 py-3">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-glass-border">
            {codeHistory.map((c) => (
              <tr key={c.id} className="hover:bg-surface-container/60">
                <td className="px-4 py-3 font-mono text-xs text-ink">
                  {c.code_hint}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      c.status === "active"
                        ? "bg-emerald-verify/15 text-emerald-verify"
                        : "bg-surface-high text-ink-subtle"
                    }`}
                  >
                    {c.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-ink tabular-nums">
                  {c.accepted_ballots ?? 0}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-ink-subtle">
                  {new Date(c.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
            {codeHistory.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-sm text-ink-muted">
                  No event access code has been set yet. Enter a custom code or generate one above.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
