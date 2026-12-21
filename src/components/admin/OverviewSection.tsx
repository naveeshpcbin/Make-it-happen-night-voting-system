"use client";

import {
  Activity,
  Award,
  CheckCircle2,
  KeyRound,
  ShieldAlert,
  Users,
  Vote,
} from "lucide-react";
import type { AdminOverviewData, VotingStatus } from "@/types/voting";

interface OverviewSectionProps {
  overview: AdminOverviewData | null;
  realtimeConnected: boolean;
  onChangeVotingStatus: (status: VotingStatus) => Promise<void>;
  onNavigateTab: (tab: string) => void;
  onRequestClearVotes: () => void;
}

export function OverviewSection({
  overview,
  realtimeConnected,
  onChangeVotingStatus,
  onNavigateTab,
  onRequestClearVotes,
}: OverviewSectionProps) {
  if (!overview) {
    return (
      <div className="rounded-2xl border border-glass-border bg-navy-surface p-8 text-sm text-ink-muted">
        Loading overview metrics...
      </div>
    );
  }

  const leadingText =
    overview.leadingNominees.length > 0
      ? overview.leadingNominees.map((n) => n.display_name).join(" · ")
      : "No votes yet";

  const cards = [
    {
      label: "Total Nominees",
      value: `${overview.activeNominees} / ${overview.totalNominees}`,
      sub: "Active / Total listed",
      icon: Users,
      accent: "text-cyan-live",
    },
    {
      label: "Total Eligible Voters",
      value: String(overview.activeVoters || overview.activeNominees),
      sub: overview.activeVoters > 0 ? `${overview.totalVoters} listed` : "Using active nominees count",
      icon: Users,
      accent: "text-ink",
    },
    {
      label: "Total Submitted Ballots",
      value: String(overview.totalSubmittedBallots),
      sub: "Includes all logged attempts",
      icon: Vote,
      accent: "text-star-light",
    },
    {
      label: "Valid Ballots",
      value: String(overview.validBallots),
      sub: "Accepted into leaderboard",
      icon: CheckCircle2,
      accent: "text-emerald-verify",
    },
    {
      label: "Invalid Ballots",
      value: String(overview.invalidBallots),
      sub: `${overview.pendingReviewBallots} pending review`,
      icon: ShieldAlert,
      accent: "text-danger",
    },
    {
      label: "Event Access Code",
      value: overview.activeEventCode ? overview.activeEventCode.code_hint : "Not Set",
      sub: overview.isVotingOpen ? "Active for voting" : `Disabled while ${overview.votingStatus}`,
      icon: KeyRound,
      accent: overview.activeEventCode ? "text-cyan-live" : "text-star-gold",
    },
    {
      label: "Remaining Voters",
      value: String(overview.remainingVoters),
      sub: `${overview.completionPercentage}% completion`,
      icon: Activity,
      accent: "text-star-gold",
    },
    {
      label: "Highest Score",
      value: `${overview.highestScore} pts`,
      sub: leadingText,
      icon: Award,
      accent: "text-emerald-verify",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-glass-border bg-navy-surface p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
              Voting Status
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                overview.isVotingOpen
                  ? "border border-emerald-verify/40 bg-emerald-verify/15 text-emerald-verify"
                  : overview.votingStatus === "closed"
                    ? "border border-danger/40 bg-danger-bg/40 text-danger"
                    : "border border-star-gold/40 bg-star-gold/15 text-star-light"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  overview.isVotingOpen ? "bg-emerald-verify" : "bg-star-gold"
                }`}
              />
              {overview.votingStatus}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs ${
                realtimeConnected
                  ? "border-cyan-live/40 bg-cyan-live/10 text-cyan-live"
                  : "border-glass-border bg-surface-container text-ink-subtle"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  realtimeConnected ? "animate-pulse bg-cyan-live" : "bg-ink-subtle"
                }`}
              />
              {realtimeConnected ? "Realtime Live" : "Connecting..."}
            </span>
          </div>
          <p className="text-sm text-ink-muted">
            {overview.activeEventCode
              ? `Single Event Access Code: ${overview.activeEventCode.code_hint}`
              : "Set an event access code in Access Code Management before opening voting."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab("codes")}
            className="min-h-[42px] rounded-xl border border-cyan-live/40 bg-cyan-live/10 px-4 text-xs font-semibold text-cyan-live hover:bg-cyan-live/20"
          >
            Manage Access Code
          </button>
          {overview.votingStatus !== "open" && (
            <button
              type="button"
              onClick={() => onChangeVotingStatus("open")}
              className="min-h-[42px] rounded-xl bg-emerald-verify px-4 text-xs font-semibold text-[#002114] transition-opacity hover:opacity-90"
            >
              Open Voting
            </button>
          )}
          {overview.votingStatus === "open" && (
            <button
              type="button"
              onClick={() => onChangeVotingStatus("paused")}
              className="min-h-[42px] rounded-xl border border-star-gold/50 bg-star-gold/15 px-4 text-xs font-semibold text-star-light hover:bg-star-gold/25"
            >
              Pause Voting
            </button>
          )}
          {overview.votingStatus !== "closed" && (
            <button
              type="button"
              onClick={() => onChangeVotingStatus("closed")}
              className="min-h-[42px] rounded-xl border border-danger/40 bg-danger-bg/40 px-4 text-xs font-semibold text-danger hover:bg-danger-bg/60"
            >
              Close Voting
            </button>
          )}
          <button
            type="button"
            onClick={onRequestClearVotes}
            className="min-h-[42px] rounded-xl border border-danger/50 bg-surface-container px-4 text-xs font-semibold text-danger hover:bg-danger-bg/40"
          >
            Clear All Votes
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-star-gold/40 bg-gradient-to-br from-surface-container to-navy-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-star-light">
              Current Leading Nominee
            </span>
            <Award className="h-5 w-5 text-star-gold" />
          </div>
          <p className="mt-2 font-display text-2xl text-ink">{leadingText}</p>
          <p className="mt-1 text-xs text-ink-muted">
            {overview.leadingNominees.length > 1
              ? "Currently tied at Rank #1"
              : "Rank #1 based on accepted ballots"}
          </p>
        </div>

        <div className="rounded-2xl border border-glass-border bg-navy-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
              Valid Ballots & Leaderboard
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab("leaderboard")}
              className="text-xs font-semibold text-cyan-live hover:underline"
            >
              View Full Leaderboard →
            </button>
          </div>
          <div className="mt-2 flex items-baseline gap-4">
            <span className="font-mono text-3xl font-semibold text-star-gold tabular-nums">
              {overview.highestScore} pts
            </span>
            <span className="font-mono text-lg text-emerald-verify tabular-nums">
              {overview.validBallots} valid ballots
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-lowest">
            <div
              className="h-full rounded-full bg-gradient-to-r from-star-gold to-emerald-verify transition-all duration-300"
              style={{ width: `${Math.min(100, overview.completionPercentage)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="rounded-2xl border border-glass-border bg-navy-surface p-4 sm:p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  {card.label}
                </h3>
                <Icon className={`h-4 w-4 ${card.accent}`} />
              </div>
              <p className={`mt-2 truncate font-mono text-2xl font-semibold tabular-nums ${card.accent}`}>
                {card.value}
              </p>
              <p className="mt-1 truncate text-xs text-ink-muted">{card.sub}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
