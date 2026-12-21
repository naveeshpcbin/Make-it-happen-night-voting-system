import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminContext } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

const reviewSchema = z.object({
  ballotId: z.string().uuid(),
  decision: z.enum(["accepted", "rejected"]),
  reviewNotes: z.string().trim().min(2, "Review notes are required.").max(500),
});

export async function GET(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const attemptType = searchParams.get("attempt_type");

  let query = auth.supabase
    .from("ballots")
    .select(
      "id, voter_id, access_code_id, status, attempt_type, validation_reason, reviewed_by, reviewed_at, review_notes, ip_hash, user_agent, submitted_at, voter:voters(id, full_name, email), access_code:voting_access_codes(id, code_hint, status), selections:ballot_selections(id, stars, participant_id, participant:participants(id, display_name))",
    )
    .order("submitted_at", { ascending: false })
    .limit(250);

  if (status && ["accepted", "rejected", "pending_review"].includes(status)) {
    query = query.eq("status", status);
  }
  if (attemptType) {
    query = query.eq("attempt_type", attemptType);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to load ballot records." }, { status: 500 });
  }

  return NextResponse.json({ ballots: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid review payload." },
      { status: 400 },
    );
  }

  const { data, error } = await auth.supabase.rpc("admin_review_ballot", {
    p_ballot_id: parsed.data.ballotId,
    p_decision: parsed.data.decision,
    p_review_notes: parsed.data.reviewNotes,
  });

  if (error || !data) {
    return NextResponse.json({ error: "Failed to review ballot." }, { status: 500 });
  }

  if (!data.ok) {
    return NextResponse.json({ error: data.message }, { status: 400 });
  }

  return NextResponse.json(data);
}
