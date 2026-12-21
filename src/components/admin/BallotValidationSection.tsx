"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import type { BallotRecord, BallotStatus } from "@/types/voting";

interface BallotValidationSectionProps {
  ballots: BallotRecord[];
  onRefresh: () => Promise<void>;
  onRequestClearVotes: () => void;
}

export function BallotValidationSection({
  ballots,
  onRefresh,
  onRequestClearVotes,
}: BallotValidationSectionProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | BallotStatus>("all");
  const [attemptFilter, setAttemptFilter] = useState<string>("all");

  const [reviewTarget, setReviewTarget] = useState<{
    ballot: BallotRecord;
    decision: "accepted" | "rejected";
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const attemptTypes = useMemo(() => {
    const set = new Set(ballots.map((b) => b.attempt_type));
    return ["all", ...Array.from(set)];
  }, [ballots]);

  const filtered = useMemo(() => {
    return ballots.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (attemptFilter !== "all" && b.attempt_type !== attemptFilter) return false;
      return true;
    });
  }, [ballots, statusFilter, attemptFilter]);

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget || !reviewNotes.trim()) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/ballots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ballotId: reviewTarget.ballot.id,
          decision: reviewTarget.decision,
          reviewNotes: reviewNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to apply review decision.");
        return;
      }
      setFeedback(
        `Ballot ${reviewTarget.ballot.id.slice(0, 8)} marked ${reviewTarget.decision} and logged to audit trail.`,
      );
      setReviewTarget(null);
      setReviewNotes("");
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-glass-border bg-navy-surface p-5">
        <div>
          <h2 className="font-display text-lg text-ink">
            Ballot Validation & Security Review
          </h2>
          <p className="text-xs text-ink-muted">
            Inspect valid ballots, self-voting blocks, duplicate attempts, and manually approve or reject records with full audit preservation.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(["all", "accepted", "rejected", "pending_review"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold capitalize ${
                statusFilter === st
                  ? "border-star-gold bg-star-gold/15 text-star-light"
                  : "border-glass-border bg-surface-container text-ink-muted"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
          <select
            value={attemptFilter}
            onChange={(e) => setAttemptFilter(e.target.value)}
            aria-label="Filter by attempt type"
            className="min-h-[38px] rounded-xl border border-glass-border bg-surface-container px-3 text-xs text-ink"
          >
            {attemptTypes.map((type) => (
              <option key={type} value={type}>
                {type === "all" ? "All attempt types" : type}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onRequestClearVotes}
            className="min-h-[38px] rounded-xl border border-danger/40 bg-danger-bg/30 px-3 text-xs font-semibold text-danger hover:bg-danger-bg/50"
          >
            Clear All Votes
          </button>
        </div>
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

      <div className="space-y-3">
        {filtered.map((b) => {
          const sortedSel = [...(b.selections ?? [])].sort((a, z) => z.stars - a.stars);
          return (
            <article
              key={b.id}
              className="rounded-2xl border border-glass-border bg-navy-surface p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        b.status === "accepted"
                          ? "bg-emerald-verify/15 text-emerald-verify"
                          : b.status === "rejected"
                            ? "bg-danger-bg/50 text-danger"
                            : "bg-star-gold/15 text-star-light"
                      }`}
                    >
                      {b.status === "accepted" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <ShieldAlert className="h-3 w-3" />
                      )}
                      {b.status.replace("_", " ")}
                    </span>
                    <span className="rounded-full border border-glass-border bg-surface-container px-2.5 py-0.5 font-mono text-xs text-cyan-live">
                      {b.attempt_type}
                    </span>
                    <span className="font-mono text-xs text-ink-subtle">
                      {new Date(b.submitted_at).toLocaleString()}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-ink">
                    {b.voter ? b.voter.full_name : "Event Portal Voter"}
                    {b.access_code && (
                      <span className="ml-2 font-mono text-xs font-normal text-ink-subtle">
                        ({b.access_code.code_hint})
                      </span>
                    )}
                  </div>

                  {b.validation_reason && (
                    <p className="text-xs text-ink-muted">{b.validation_reason}</p>
                  )}

                  {b.review_notes && (
                    <p className="text-xs text-star-light">
                      Admin review: {b.review_notes} (
                      {b.reviewed_at ? new Date(b.reviewed_at).toLocaleString() : ""})
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {b.status !== "accepted" && b.access_code_id && b.selections.length === 3 && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget({ ballot: b, decision: "accepted" });
                        setReviewNotes("");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-verify/40 bg-emerald-verify/10 px-3 py-1.5 text-xs font-semibold text-emerald-verify hover:bg-emerald-verify/20"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  )}
                  {b.status !== "rejected" && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget({ ballot: b, decision: "rejected" });
                        setReviewNotes("");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-danger/40 bg-danger-bg/30 px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger-bg/50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  )}
                </div>
              </div>

              {sortedSel.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-glass-border pt-3 sm:grid-cols-3">
                  {sortedSel.map((sel) => (
                    <div
                      key={sel.id}
                      className="flex items-center justify-between rounded-xl border border-glass-border bg-surface-low px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-ink">
                        {sel.participant?.display_name ?? sel.participant_id}
                      </span>
                      <span className="ml-2 shrink-0 font-mono font-semibold text-star-gold">
                        {sel.stars}★
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-glass-border bg-navy-surface p-8 text-center text-sm text-ink-muted">
            No ballot records match the current filters.
          </div>
        )}
      </div>

      {/* Review Decision Modal */}
      {reviewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={submitReview}
            className="w-full max-w-md rounded-2xl border border-glass-border-strong bg-navy-surface p-6 shadow-2xl"
          >
            <h3 className="font-display text-xl text-ink">
              {reviewTarget.decision === "accepted"
                ? "Approve Ballot Record"
                : "Reject Ballot Record"}
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Original ballot and selection records remain preserved in the audit trail.
            </p>
            <textarea
              required
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Enter mandatory audit justification..."
              className="mt-4 w-full rounded-xl border border-glass-border-strong bg-surface-lowest p-3 text-sm text-ink"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded-xl border border-glass-border px-4 py-2 text-xs font-semibold text-ink-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !reviewNotes.trim()}
                className={`rounded-xl px-4 py-2 text-xs font-semibold ${
                  reviewTarget.decision === "accepted"
                    ? "bg-emerald-verify text-[#002114]"
                    : "bg-danger-bg text-danger"
                } disabled:opacity-40`}
              >
                {submitting ? "Saving..." : "Confirm Decision"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
