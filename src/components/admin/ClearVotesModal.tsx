"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

interface ClearVotesModalProps {
  open: boolean;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function ClearVotesModal({
  open,
  busy,
  error,
  onCancel,
  onConfirm,
}: ClearVotesModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="clear-votes-title"
      aria-describedby="clear-votes-desc"
    >
      <div className="w-full max-w-md rounded-2xl border border-danger/40 bg-navy-surface p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-danger-bg/50 text-danger">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3
              id="clear-votes-title"
              className="font-display text-xl text-ink"
            >
              Are you sure you want to clear all votes?
            </h3>
            <p
              id="clear-votes-desc"
              className="mt-2 text-sm leading-relaxed text-ink-muted"
            >
              Clicking <strong>OK</strong> will remove all voted ballots and reset
              leaderboard charts/scores to zero so voting starts from scratch and
              re-opens for all users. Your participant names and event access code
              will be preserved.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-danger/40 bg-danger-bg/40 p-3 text-xs text-danger">
            {error}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-glass-border-strong bg-surface-container px-4 text-xs font-semibold text-ink hover:bg-surface-high disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-danger-bg px-5 text-xs font-semibold text-danger hover:bg-danger-bg/80 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {busy ? "Clearing..." : "OK, Clear & Open All Users"}
          </button>
        </div>
      </div>
    </div>
  );
}
