import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminContext } from "@/lib/auth/admin";
import { sanitizePostgrestSearch } from "@/lib/http/search";

export const dynamic = "force-dynamic";

const createVoterSchema = z.object({
  full_name: z.string().trim().min(1, "Voter name is required").max(120),
  email: z.string().trim().email("Invalid email").max(200).nullable().optional().or(z.literal("")),
  participant_id: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
});

const updateVoterSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email("Invalid email").max(200).nullable().optional().or(z.literal("")),
  participant_id: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
});

const deleteVoterSchema = z.object({
  id: z.string().uuid(),
  mode: z.enum(["archive", "delete"]).optional(),
});

export async function GET(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const q = sanitizePostgrestSearch(searchParams.get("q"));

  let query = auth.supabase
    .from("voters")
    .select(
      "id, full_name, email, participant_id, status, has_voted, voted_at, created_at, updated_at, participant:participants(id, display_name), codes:voting_access_codes(id, code_hint, status, created_at, used_at, revoked_at, expires_at)",
    )
    .order("created_at", { ascending: true });

  if (status && ["active", "inactive", "archived"].includes(status)) {
    query = query.eq("status", status);
  }
  if (q) {
    query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to load voters." }, { status: 500 });
  }

  const voters = (data ?? []).map((row) => {
    const codes = Array.isArray(row.codes) ? row.codes : [];
    const sortedCodes = [...codes].sort(
      (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
    );
    const activeCode = sortedCodes.find((c) => c.status === "active") ?? null;
    const latestCode = sortedCodes[0] ?? null;
    return {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      participant_id: row.participant_id,
      status: row.status,
      has_voted: row.has_voted,
      voted_at: row.voted_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
      participant: row.participant ?? null,
      active_code: activeCode,
      latest_code: latestCode,
    };
  });

  return NextResponse.json({ voters });
}

export async function POST(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createVoterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid voter payload." },
      { status: 400 },
    );
  }

  const cleanEmail = parsed.data.email?.trim() ? parsed.data.email.trim().toLowerCase() : null;

  const { data, error } = await auth.supabase
    .from("voters")
    .insert({
      full_name: parsed.data.full_name,
      email: cleanEmail,
      participant_id: parsed.data.participant_id ?? null,
      status: parsed.data.status ?? "active",
    })
    .select("*")
    .single();

  if (error || !data) {
    const msg = error?.code === "23505" ? "A voter with this email already exists." : "Failed to add voter.";
    return NextResponse.json({ error: msg }, { status: error?.code === "23505" ? 409 : 500 });
  }

  await auth.supabase.from("admin_audit_logs").insert({
    actor_user_id: auth.userId,
    actor_email: auth.email,
    event_type: "voter_created",
    entity_type: "voter",
    entity_id: data.id,
    severity: "info",
    details: { full_name: data.full_name, email: data.email },
  });

  return NextResponse.json({ voter: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = updateVoterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid voter update." },
      { status: 400 },
    );
  }

  const { id, ...rest } = parsed.data;
  const updates: Record<string, unknown> = {};
  if (rest.full_name !== undefined) updates.full_name = rest.full_name;
  if (rest.email !== undefined) {
    updates.email = rest.email && rest.email.trim() ? rest.email.trim().toLowerCase() : null;
  }
  if (rest.participant_id !== undefined) updates.participant_id = rest.participant_id;
  if (rest.status !== undefined) updates.status = rest.status;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields provided to update." }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("voters")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    const msg = error?.code === "23505" ? "A voter with this email already exists." : "Voter not found or update failed.";
    return NextResponse.json({ error: msg }, { status: error?.code === "23505" ? 409 : 404 });
  }

  await auth.supabase.from("admin_audit_logs").insert({
    actor_user_id: auth.userId,
    actor_email: auth.email,
    event_type: "voter_updated",
    entity_type: "voter",
    entity_id: data.id,
    severity: "info",
    details: updates,
  });

  return NextResponse.json({ voter: data });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = deleteVoterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid voter ID is required." }, { status: 400 });
  }

  const { id, mode = "archive" } = parsed.data;

  // Check if voter has ballot history; preserve audit trail by archiving rather than deleting
  const { count: ballotCount } = await auth.supabase
    .from("ballots")
    .select("id", { count: "exact", head: true })
    .eq("voter_id", id);

  if (mode === "delete" && (ballotCount ?? 0) === 0) {
    const { error } = await auth.supabase.from("voters").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: "Failed to remove voter." }, { status: 500 });
    }
    await auth.supabase.from("admin_audit_logs").insert({
      actor_user_id: auth.userId,
      actor_email: auth.email,
      event_type: "voter_deleted",
      entity_type: "voter",
      entity_id: id,
      severity: "warning",
      details: {},
    });
    return NextResponse.json({ action: "deleted" });
  }

  // Archive voter and revoke any unused active codes
  const { data, error } = await auth.supabase
    .from("voters")
    .update({ status: "archived" })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Voter not found." }, { status: 404 });
  }

  await auth.supabase
    .from("voting_access_codes")
    .update({ status: "revoked", revoked_at: new Date().toISOString() })
    .eq("voter_id", id)
    .eq("status", "active");

  await auth.supabase.from("admin_audit_logs").insert({
    actor_user_id: auth.userId,
    actor_email: auth.email,
    event_type: "voter_archived",
    entity_type: "voter",
    entity_id: id,
    severity: "info",
    details: { preserved_ballot_count: ballotCount ?? 0 },
  });

  return NextResponse.json({ action: "archived", voter: data });
}
