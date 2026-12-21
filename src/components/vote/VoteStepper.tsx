"use client";

import { Check } from "lucide-react";

interface VoteStepperProps {
  currentStep: 1 | 2 | 3 | 4;
}

const STEPS = [
  { num: 1, shortLabel: "Code", label: "Access Code" },
  { num: 2, shortLabel: "Stars", label: "Assign Stars" },
  { num: 3, shortLabel: "Review", label: "Review & Submit" },
] as const;

export function VoteStepper({ currentStep }: VoteStepperProps) {
  return (
    <nav aria-label="Voting progress" className="w-full">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((step) => {
          const isComplete = currentStep > step.num;
          const isActive = currentStep === step.num;
          return (
            <li
              key={step.num}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2.5 transition-colors duration-150 sm:px-3 ${
                isActive
                  ? "border-star-gold/70 bg-surface-container text-ink"
                  : isComplete
                    ? "border-emerald-verify/40 bg-surface-low text-emerald-verify"
                    : "border-glass-border bg-surface-lowest/70 text-ink-subtle"
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                  isComplete
                    ? "bg-emerald-verify text-[#002114]"
                    : isActive
                      ? "bg-star-gold text-[#2A1700]"
                      : "bg-surface-high text-ink-muted"
                }`}
              >
                {isComplete ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : step.num}
              </span>
              <span className="truncate text-xs font-semibold sm:hidden">
                {step.shortLabel}
              </span>
              <span className="hidden truncate text-sm font-semibold sm:inline">
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
