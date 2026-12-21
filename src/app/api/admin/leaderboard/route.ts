import { NextResponse } from "next/server";
import { requireAdminContext } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const [leaderboardRes, acceptedCountRes] = await Promise.all([
    auth.supabase.rpc("get_admin_leaderboard"),
    auth.supabase
      .from("ballots")
      .select("id", { count: "exact", head: true })
      .eq("status", "accepted"),
  ]);

  if (leaderboardRes.error || acceptedCountRes.error) {
    return NextResponse.json({ error: "Failed to calculate leaderboard." }, { status: 500 });
  }

  const leaderboard = ((leaderboardRes.data ?? []) as Array<Record<string, unknown>>).map(
    (row) => ({
      rank: Number(row.rank),
      participant_id: String(row.participant_id),
      display_name: String(row.display_name),
      presentation_title: row.presentation_title ? String(row.presentation_title) : null,
      status: String(row.status),
      sort_order: Number(row.sort_order),
      three_star_votes: Number(row.three_star_votes),
      two_star_votes: Number(row.two_star_votes),
      one_star_votes: Number(row.one_star_votes),
      total_points: Number(row.total_points),
    }),
  );

  return NextResponse.json(
    {
      leaderboard,
      acceptedBallotsCount: acceptedCountRes.count ?? 0,
      generatedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
