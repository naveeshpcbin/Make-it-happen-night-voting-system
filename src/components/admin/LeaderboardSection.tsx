"use client";

import { BarChart3, Download, Printer, RotateCcw, Trophy } from "lucide-react";
import type { LeaderboardEntry } from "@/types/voting";
import { serializeCsv } from "@/lib/voting/csv";

interface LeaderboardSectionProps {
  leaderboard: LeaderboardEntry[];
  acceptedBallotsCount: number;
  onRequestClearVotes: () => void;
}

export function LeaderboardSection({
  leaderboard,
  acceptedBallotsCount,
  onRequestClearVotes,
}: LeaderboardSectionProps) {
  function handleExportCsv() {
    const csv = serializeCsv(
      [
        "Rank",
        "Nominee",
        "Presentation Title",
        "3-Star Votes",
        "2-Star Votes",
        "1-Star Votes",
        "Total Points",
      ],
      leaderboard.map((row) => [
        row.rank,
        row.display_name,
        row.presentation_title ?? "",
        row.three_star_votes,
        row.two_star_votes,
        row.one_star_votes,
        row.total_points,
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-2027-leaderboard.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const maxPoints = leaderboard.reduce(
    (max, row) => Math.max(max, row.total_points),
    0,
  );
  const scoredRows = leaderboard.filter((row) => row.total_points > 0);

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-glass-border bg-navy-surface p-5">
        <div>
          <h2 className="font-display text-lg text-ink">
            Official Private Leaderboard
          </h2>
          <p className="text-xs text-ink-muted">
            Formula: (3 × 3-Star) + (2 × 2-Star) + (1 × 1-Star) across{" "}
            <strong className="font-mono text-ink tabular-nums">
              {acceptedBallotsCount}
            </strong>{" "}
            accepted valid ballots.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRequestClearVotes}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-danger/40 bg-danger-bg/30 px-4 text-xs font-semibold text-danger hover:bg-danger-bg/50"
          >
            <RotateCcw className="h-4 w-4" />
            Clear Votes
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-glass-border-strong bg-surface-container px-4 text-xs font-semibold text-ink hover:bg-surface-high"
          >
            <Download className="h-4 w-4 text-cyan-live" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-star-gold px-4 text-xs font-semibold text-[#2A1700] hover:bg-star-light"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* Voted Distribution Chart — only shown when votes exist */}
      {acceptedBallotsCount > 0 && maxPoints > 0 && (
        <div className="rounded-2xl border border-glass-border bg-navy-surface p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <BarChart3 className="h-4 w-4 text-star-gold" />
            <span>Score Distribution Chart</span>
          </div>
          <div className="space-y-2.5">
            {scoredRows.map((row) => {
              const pct = Math.max(4, Math.round((row.total_points / maxPoints) * 100));
              return (
                <div key={row.participant_id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">
                      #{row.rank} {row.display_name}
                    </span>
                    <span className="font-mono font-semibold text-star-light tabular-nums">
                      {row.total_points} pts
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-lowest">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-star-gold to-emerald-verify transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="print-surface overflow-x-auto rounded-2xl border border-glass-border bg-navy-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-glass-border bg-surface-low text-xs uppercase text-ink-subtle">
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3">Nominee</th>
              <th className="px-4 py-3 text-right">3-Star Votes</th>
              <th className="px-4 py-3 text-right">2-Star Votes</th>
              <th className="px-4 py-3 text-right">1-Star Votes</th>
              <th className="px-4 py-3 text-right">Total Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-glass-border">
            {leaderboard.map((row) => (
              <tr
                key={row.participant_id}
                className={
                  row.rank === 1 && row.total_points > 0
                    ? "bg-star-gold/10"
                    : "hover:bg-surface-container/60"
                }
              >
                <td className="px-4 py-3 font-mono text-sm font-semibold tabular-nums">
                  <span
                    className={`inline-flex items-center gap-1.5 ${
                      row.rank === 1 && row.total_points > 0
                        ? "text-star-gold"
                        : "text-ink-muted"
                    }`}
                  >
                    {row.rank === 1 && row.total_points > 0 && (
                      <Trophy className="h-4 w-4 text-star-gold" />
                    )}
                    #{row.rank}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-ink">{row.display_name}</div>
                  {row.presentation_title && (
                    <div className="text-xs text-ink-subtle">
                      {row.presentation_title}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-mono text-ink tabular-nums">
                  {row.three_star_votes}
                </td>
                <td className="px-4 py-3 text-right font-mono text-ink tabular-nums">
                  {row.two_star_votes}
                </td>
                <td className="px-4 py-3 text-right font-mono text-ink tabular-nums">
                  {row.one_star_votes}
                </td>
                <td className="px-4 py-3 text-right font-mono text-base font-semibold text-star-light tabular-nums">
                  {row.total_points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
