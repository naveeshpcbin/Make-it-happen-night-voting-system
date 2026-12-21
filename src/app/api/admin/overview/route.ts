import { NextResponse } from "next/server";
import { requireAdminContext } from "@/lib/auth/admin";
import type { EventSettingsRecord, LeaderboardEntry } from "@/types/voting";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const { supabase } = auth;

  const [
    participantsRes,
    votersRes,
    codesRes,
    ballotsRes,
    settingsRes,
    leaderboardRes,
  ] = await Promise.all([
    supabase.from("participants").select("id, status"),
    supabase.from("voters").select("id, status, has_voted"),
    supabase
      .from("voting_access_codes")
      .select("id, code_scope, code_hint, status, created_at")
      .eq("code_scope", "event")
      .order("created_at", { ascending: false }),
    supabase.from("ballots").select("id, status"),
    supabase.from("event_settings").select("*").eq("singleton_key", true).single(),
    supabase.rpc("get_admin_leaderboard"),
  ]);

  if (
    participantsRes.error ||
    votersRes.error ||
    codesRes.error ||
    ballotsRes.error ||
    settingsRes.error ||
    leaderboardRes.error
  ) {
    return NextResponse.json(
      { error: "Failed to load overview metrics." },
      { status: 500 },
    );
  }

  const participants = participantsRes.data ?? [];
  const voters = votersRes.data ?? [];
  const codes = codesRes.data ?? [];
  const ballots = ballotsRes.data ?? [];
  const settings = settingsRes.data as EventSettingsRecord;
  const leaderboard = ((leaderboardRes.data ?? []) as Array<Record<string, unknown>>).map(
    (row): LeaderboardEntry => ({
      rank: Number(row.rank),
      participant_id: String(row.participant_id),
      display_name: String(row.display_name),
      presentation_title: row.presentation_title ? String(row.presentation_title) : null,
      status: row.status as LeaderboardEntry["status"],
      sort_order: Number(row.sort_order),
      three_star_votes: Number(row.three_star_votes),
      two_star_votes: Number(row.two_star_votes),
      one_star_votes: Number(row.one_star_votes),
      total_points: Number(row.total_points),
    }),
  );

  const activeNominees = participants.filter((p) => p.status === "active").length;
  const activeVoters = voters.filter((v) => v.status === "active");
  const validBallots = ballots.filter((b) => b.status === "accepted").length;
  const invalidBallots = ballots.filter((b) => b.status === "rejected").length;
  const pendingReviewBallots = ballots.filter((b) => b.status === "pending_review").length;

  const targetDenominator =
    activeVoters.length > 0 ? activeVoters.length : activeNominees;
  const remainingVoters = Math.max(0, targetDenominator - validBallots);
  const completionPercentage =
    targetDenominator > 0
      ? Math.min(100, Math.round((validBallots / targetDenominator) * 1000) / 10)
      : 0;

  const activeEventCode = codes.find((c) => c.status === "active") ?? null;
  const usedAccessCodes = codes.filter((c) => c.status === "used").length;
  const unusedAccessCodes = codes.filter((c) => c.status === "active").length;
  const revokedAccessCodes = codes.filter(
    (c) => c.status === "revoked" || c.status === "expired",
  ).length;

  const highestScore = leaderboard.length > 0 ? leaderboard[0].total_points : 0;
  const leadingNominees =
    highestScore > 0
      ? leaderboard.filter((row) => row.total_points === highestScore)
      : [];

  const now = Date.now();
  const isVotingOpen =
    settings.voting_status === "open" &&
    (!settings.voting_start_at || now >= Date.parse(settings.voting_start_at)) &&
    (!settings.voting_end_at || now <= Date.parse(settings.voting_end_at));

  return NextResponse.json(
    {
      totalNominees: participants.length,
      activeNominees,
      totalVoters: voters.length,
      activeVoters: activeVoters.length,
      totalSubmittedBallots: ballots.length,
      validBallots,
      invalidBallots,
      pendingReviewBallots,
      usedAccessCodes,
      unusedAccessCodes,
      revokedAccessCodes,
      remainingVoters,
      completionPercentage,
      leadingNominees,
      highestScore,
      votingStatus: settings.voting_status,
      isVotingOpen,
      activeEventCode,
      settings: { ...settings, is_voting_open: isVotingOpen },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
