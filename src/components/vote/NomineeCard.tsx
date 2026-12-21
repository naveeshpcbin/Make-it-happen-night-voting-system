"use client";

import { Star } from "lucide-react";
import type { PublicNominee } from "@/types/voting";

export type StarTier = 3 | 2 | 1;

interface NomineeCardProps {
  nominee: PublicNominee;
  selectedStar: StarTier | null;
  onAssignStar: (nomineeId: string, stars: StarTier) => void;
}

const STAR_OPTIONS: Array<{
  stars: StarTier;
  shortLabel: string;
  prefLabel: string;
}> = [
  { stars: 3, shortLabel: "3★", prefLabel: "1st" },
  { stars: 2, shortLabel: "2★", prefLabel: "2nd" },
  { stars: 1, shortLabel: "1★", prefLabel: "3rd" },
];

export function NomineeCard({
  nominee,
  selectedStar,
  onAssignStar,
}: NomineeCardProps) {
  return (
    <article
      className={`rounded-2xl border p-4 transition-colors duration-150 ${
        selectedStar
          ? "border-star-gold/75 bg-surface-container shadow-[0_0_0_1px_rgba(245,158,11,0.25)]"
          : "border-glass-border bg-navy-surface hover:border-glass-border-strong"
      }`}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium tracking-wider text-cyan-live">
              #{String(nominee.sort_order).padStart(2, "0")}
            </span>
            {selectedStar && (
              <span className="inline-flex items-center gap-1 rounded-full bg-star-gold/20 px-2.5 py-0.5 text-xs font-semibold text-star-light">
                <Star className="h-3 w-3 fill-star-gold text-star-gold" />
                {selectedStar === 3
                  ? "3 Stars – First Preference"
                  : selectedStar === 2
                    ? "2 Stars – Second Preference"
                    : "1 Star – Third Preference"}
              </span>
            )}
          </div>
          <h3 className="mt-1 truncate text-base font-semibold text-ink sm:text-lg">
            {nominee.display_name}
          </h3>
          {nominee.presentation_title && (
            <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted sm:text-sm">
              {nominee.presentation_title}
            </p>
          )}
        </div>
      </div>

      <div
        className="grid grid-cols-3 gap-2"
        role="group"
        aria-label={`Assign stars to ${nominee.display_name}`}
      >
        {STAR_OPTIONS.map((option) => {
          const active = selectedStar === option.stars;
          return (
            <button
              key={option.stars}
              type="button"
              aria-pressed={active}
              onClick={() => onAssignStar(nominee.id, option.stars)}
              className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-star-gold active:scale-[0.98] ${
                active
                  ? "border-star-gold bg-star-gold font-semibold text-[#2A1700] shadow-sm"
                  : "border-glass-border-strong bg-surface-container text-ink hover:border-star-gold/60 hover:bg-surface-high"
              }`}
            >
              <span className="text-sm font-semibold leading-tight">
                {option.shortLabel}
              </span>
              <span
                className={`text-[11px] leading-tight ${
                  active ? "text-[#2A1700]/80" : "text-ink-subtle"
                }`}
              >
                {option.prefLabel}
              </span>
            </button>
          );
        })}
      </div>
    </article>
  );
}
