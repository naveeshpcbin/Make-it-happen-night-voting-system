"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import type { PublicNominee, PublicVotingState } from "@/types/voting";
import { VoteStepper } from "./VoteStepper";
import { NomineeCard, type StarTier } from "./NomineeCard";
import { ReviewModal } from "./ReviewModal";

interface VotingPortalProps {
  initialState: PublicVotingState;
}

const THANK_YOU_MESSAGE =
  "Your vote has been submitted successfully. Thank you for participating in My 2027 – Make It Happen Night!";

export function VotingPortal({ initialState }: VotingPortalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(
    initialState.has_already_voted ? 4 : 1,
  );
  const [accessCode, setAccessCode] = useState("");
  const [validating, setValidating] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);

  const [nominees, setNominees] = useState<PublicNominee[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [threeStarId, setThreeStarId] = useState<string | null>(null);
  const [twoStarId, setTwoStarId] = useState<string | null>(null);
  const [oneStarId, setOneStarId] = useState<string | null>(null);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(
    initialState.has_already_voted ? THANK_YOU_MESSAGE : null,
  );

  const nomineeMap = useMemo(
    () => new Map(nominees.map((n) => [n.id, n])),
    [nominees],
  );

  const filteredNominees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return nominees;
    return nominees.filter(
      (n) =>
        n.display_name.toLowerCase().includes(q) ||
        (n.presentation_title ?? "").toLowerCase().includes(q),
    );
  }, [nominees, searchQuery]);

  async function handleValidateCode(e: React.FormEvent) {
    e.preventDefault();
    setCodeError(null);
    const trimmed = accessCode.trim();
    if (!trimmed) {
      setCodeError("Please enter the access code provided by the administrator.");
      return;
    }

    setValidating(true);
    try {
      const res = await fetch("/api/vote/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessCode: trimmed }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        if (data.reasonCode === "already_voted") {
          setSuccessMessage(THANK_YOU_MESSAGE);
          setStep(4);
          return;
        }
        setCodeError(
          data.message || "Invalid or expired access code.",
        );
        return;
      }

      setNominees(data.nominees ?? []);
      setStep(2);
    } catch {
      setCodeError("Network error while verifying the access code. Please try again.");
    } finally {
      setValidating(false);
    }
  }

  function getSelectedStar(nomineeId: string): StarTier | null {
    if (threeStarId === nomineeId) return 3;
    if (twoStarId === nomineeId) return 2;
    if (oneStarId === nomineeId) return 1;
    return null;
  }

  function handleAssignStar(nomineeId: string, stars: StarTier) {
    setSubmitError(null);

    if (stars === 3 && threeStarId === nomineeId) {
      setThreeStarId(null);
      return;
    }
    if (stars === 2 && twoStarId === nomineeId) {
      setTwoStarId(null);
      return;
    }
    if (stars === 1 && oneStarId === nomineeId) {
      setOneStarId(null);
      return;
    }

    if (threeStarId === nomineeId) setThreeStarId(null);
    if (twoStarId === nomineeId) setTwoStarId(null);
    if (oneStarId === nomineeId) setOneStarId(null);

    if (stars === 3) setThreeStarId(nomineeId);
    else if (stars === 2) setTwoStarId(nomineeId);
    else setOneStarId(nomineeId);
  }

  const allThreeSelected = Boolean(
    threeStarId &&
      twoStarId &&
      oneStarId &&
      threeStarId !== twoStarId &&
      threeStarId !== oneStarId &&
      twoStarId !== oneStarId,
  );

  async function handleConfirmSubmit() {
    if (!allThreeSelected || !threeStarId || !twoStarId || !oneStarId) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/vote/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessCode: accessCode.trim(),
          threeStarParticipantId: threeStarId,
          twoStarParticipantId: twoStarId,
          oneStarParticipantId: oneStarId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSubmitError(
          data.message || "Unable to submit your ballot. Please review your selections.",
        );
        return;
      }

      setReviewOpen(false);
      setSuccessMessage(data.message || THANK_YOU_MESSAGE);
      setStep(4);
      setAccessCode("");
    } catch {
      setSubmitError("Network error while submitting your ballot. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-navy-void text-ink">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.12),transparent_65%)]"
      />

      <main className="relative mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pb-32 pt-6 sm:px-6 sm:pt-10">
        <header className="rounded-2xl border border-glass-border bg-navy-surface/90 p-5 backdrop-blur-sm sm:p-7">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-glass-border-strong bg-surface-container px-3 py-1 text-xs font-medium text-ink-muted">
            <Sparkles className="h-3.5 w-3.5 text-star-gold" />
            <span>{initialState.event_title}</span>
          </div>
          <h1 className="font-display text-2xl tracking-tight text-ink sm:text-4xl">
            {initialState.portal_title}
          </h1>
          <p className="mt-2 text-sm text-ink-muted sm:text-base">
            {initialState.portal_subtitle}
          </p>
        </header>

        {!initialState.is_voting_open && step !== 4 && (
          <section
            role="status"
            className="rounded-2xl border border-star-gold/40 bg-surface-container p-5"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-star-gold" />
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Voting is currently {initialState.voting_status}
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  {initialState.voting_status === "closed"
                    ? "The voting window for My 2027 – Make It Happen Night has closed. Access codes are no longer active."
                    : "The administrator has not opened the voting window yet. Please check back once voting opens."}
                </p>
              </div>
            </div>
          </section>
        )}

        {step < 4 && <VoteStepper currentStep={reviewOpen ? 3 : step} />}

        {step === 1 && (
          <section className="rounded-2xl border border-glass-border bg-navy-surface p-5 sm:p-7">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-star-gold/15 text-star-gold">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-xl text-ink">
                  Enter Event Access Code
                </h2>
                <p className="text-sm text-ink-muted">
                  Enter the access code shared by the administrator to open your ballot.
                </p>
              </div>
            </div>

            {initialState.voting_instructions && (
              <p className="mt-4 rounded-xl border border-glass-border bg-surface-low p-3.5 text-sm leading-relaxed text-ink-muted">
                {initialState.voting_instructions}
              </p>
            )}

            <form onSubmit={handleValidateCode} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="access-code-input"
                  className="mb-1.5 block text-sm font-semibold text-ink"
                >
                  Access Code
                </label>
                <input
                  id="access-code-input"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="Enter access code"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  disabled={!initialState.is_voting_open || validating}
                  className="min-h-[52px] w-full rounded-xl border border-glass-border-strong bg-surface-lowest px-4 font-mono text-base tracking-widest text-ink placeholder:text-ink-subtle/60 focus:border-star-gold focus:outline-none disabled:opacity-50"
                />
              </div>

              {codeError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger-bg/40 p-3.5 text-sm text-danger"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{codeError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!initialState.is_voting_open || validating}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-star-gold px-6 text-base font-semibold text-[#2A1700] transition-colors hover:bg-star-light disabled:pointer-events-none disabled:opacity-40"
              >
                <span>{validating ? "Verifying Code..." : "Open Voting Window"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2 pt-1 text-xs text-ink-subtle">
                <ShieldCheck className="h-4 w-4 text-emerald-verify" />
                <span>
                  No email or name verification required. Each participant may submit one ballot only.
                </span>
              </div>
            </form>
          </section>
        )}

        {step === 2 && (
          <section className="space-y-4">
            <div className="rounded-2xl border border-glass-border bg-navy-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg text-ink sm:text-xl">
                  Select 3 Different Participants
                </h2>
                <span className="rounded-full border border-emerald-verify/40 bg-emerald-verify/10 px-3 py-1 text-xs font-semibold text-emerald-verify">
                  Voting Window Open
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-muted sm:text-sm">
                Assign 3 Stars – First Preference, 2 Stars – Second Preference,
                and 1 Star – Third Preference to three different participants.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  { tier: 3 as const, label: "3 Stars – First Preference", id: threeStarId },
                  { tier: 2 as const, label: "2 Stars – Second Preference", id: twoStarId },
                  { tier: 1 as const, label: "1 Star – Third Preference", id: oneStarId },
                ].map((slot) => {
                  const chosen = slot.id ? nomineeMap.get(slot.id) : null;
                  return (
                    <div
                      key={slot.tier}
                      className={`rounded-xl border px-3 py-2.5 ${
                        chosen
                          ? "border-star-gold/60 bg-surface-container"
                          : "border-dashed border-glass-border-strong bg-surface-low"
                      }`}
                    >
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-star-light">
                        <Star className="h-3 w-3 fill-star-gold text-star-gold" />
                        <span>{slot.label}</span>
                      </div>
                      <div className="mt-1 truncate text-sm font-semibold text-ink">
                        {chosen ? chosen.display_name : "Tap a participant below"}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="relative mt-4">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="search"
                  placeholder="Search participant name or presentation..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-glass-border bg-surface-lowest pl-10 pr-4 text-sm text-ink placeholder:text-ink-subtle focus:border-star-gold focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredNominees.map((nominee) => (
                <NomineeCard
                  key={nominee.id}
                  nominee={nominee}
                  selectedStar={getSelectedStar(nominee.id)}
                  onAssignStar={handleAssignStar}
                />
              ))}
            </div>

            {filteredNominees.length === 0 && (
              <div className="rounded-2xl border border-glass-border bg-navy-surface p-8 text-center text-sm text-ink-muted">
                No active participants match your search.
              </div>
            )}
          </section>
        )}

        {step === 4 && (
          <section className="rounded-2xl border border-emerald-verify/40 bg-navy-surface p-7 text-center sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-verify/15 text-emerald-verify">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h2 className="mt-5 font-display text-2xl text-ink sm:text-3xl">
              Ballot Recorded
            </h2>
            <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-ink-muted">
              {successMessage || THANK_YOU_MESSAGE}
            </p>
          </section>
        )}
      </main>

      {step === 2 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-glass-border-strong bg-navy-surface/95 px-4 py-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Ballot Progress
              </div>
              <div className="text-sm font-semibold text-ink tabular-nums">
                {[threeStarId, twoStarId, oneStarId].filter(Boolean).length} of 3 stars assigned
              </div>
            </div>
            <button
              type="button"
              disabled={!allThreeSelected}
              onClick={() => {
                setSubmitError(null);
                setReviewOpen(true);
              }}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-star-gold px-5 text-sm font-semibold text-[#2A1700] transition-colors hover:bg-star-light disabled:pointer-events-none disabled:opacity-40"
            >
              <span>Review Ballot</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <ReviewModal
        open={reviewOpen}
        threeStar={threeStarId ? nomineeMap.get(threeStarId) ?? null : null}
        twoStar={twoStarId ? nomineeMap.get(twoStarId) ?? null : null}
        oneStar={oneStarId ? nomineeMap.get(oneStarId) ?? null : null}
        submitting={submitting}
        errorMessage={submitError}
        onClose={() => setReviewOpen(false)}
        onConfirm={handleConfirmSubmit}
      />
    </div>
  );
}
