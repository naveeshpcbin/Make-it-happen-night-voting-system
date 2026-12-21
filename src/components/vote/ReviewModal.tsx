"use client";

import { AlertCircle, CheckCircle2, Star, X } from "lucide-react";
import type { PublicNominee } from "@/types/voting";

interface ReviewModalProps {
  open: boolean;
  threeStar: PublicNominee | null;
  twoStar: PublicNominee | null;
  oneStar: PublicNominee | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function ReviewModal({
  open,
  threeStar,
  twoStar,
  oneStar,
  submitting,
  errorMessage,
  onClose,
  onConfirm,
}: ReviewModalProps) {
  if (!open) return null;

  const rows = [
    { stars: 3, label: "3 Stars – First Preference", nominee: threeStar },
    { stars: 2, label: "2 Stars – Second Preference", nominee: twoStar },
    { stars: 1, label: "1 Star – Third Preference", nominee: oneStar },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div className="w-full max-w-lg rounded-t-2xl border border-glass-border-strong bg-navy-surface p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2
              id="review-modal-title"
              className="font-display text-xl text-ink sm:text-2xl"
            >
              Review Your Ballot
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Once submitted, your one-time access code will be consumed and your
              choices cannot be changed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close review dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-glass-border bg-surface-container text-ink hover:bg-surface-high disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3">
          {rows.map((row) => (
            <div
              key={row.stars}
              className="flex items-center justify-between gap-3 rounded-xl border border-glass-border bg-surface-container px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-star-light">
                  <Star className="h-3.5 w-3.5 fill-star-gold text-star-gold" />
                  {row.label}
                </div>
                <div className="mt-1 truncate text-base font-semibold text-ink">
                  {row.nominee?.display_name ?? "Not selected"}
                </div>
                {row.nominee?.presentation_title && (
                  <div className="truncate text-xs text-ink-subtle">
                    {row.nominee.presentation_title}
                  </div>
                )}
              </div>
              <span className="shrink-0 rounded-full bg-star-gold/20 px-3 py-1 font-mono text-sm font-semibold text-star-light">
                {row.stars}★
              </span>
            </div>
          ))}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger-bg/40 p-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[48px] rounded-xl border border-glass-border-strong bg-surface-container px-5 text-sm font-semibold text-ink transition-colors hover:bg-surface-high disabled:opacity-40"
          >
            Edit Selections
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting || !threeStar || !twoStar || !oneStar}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-star-gold px-6 text-sm font-semibold text-[#2A1700] transition-colors hover:bg-star-light disabled:pointer-events-none disabled:opacity-40"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? "Submitting Ballot..." : "Confirm & Submit Ballot"}
          </button>
        </div>
      </div>
    </div>
  );
}
