import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminContext } from "@/lib/auth/admin";
import {
  generateRawAccessCode,
  hashAccessCode,
  maskAccessCode,
  normalizeAccessCode,
} from "@/lib/voting/access-code";

export const dynamic = "force-dynamic";

const codeActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_event_code"),
    customCode: z.string().trim().min(4).max(40).optional(),
    expiresAt: z.string().datetime().nullable().optional(),
  }),
  z.object({
    action: z.literal("revoke_event_code"),
    codeId: z.string().uuid(),
  }),
]);

export async function GET() {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const [codesRes, ballotsRes] = await Promise.all([
    auth.supabase
      .from("voting_access_codes")
      .select("id, code_scope, code_hint, status, expires_at, revoked_at, created_at")
      .eq("code_scope", "event")
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("ballots")
      .select("access_code_id, status")
      .eq("status", "accepted"),
  ]);

  if (codesRes.error) {
    return NextResponse.json({ error: "Failed to load access codes." }, { status: 500 });
  }

  const countByCode = new Map<string, number>();
  for (const b of ballotsRes.data ?? []) {
    if (b.access_code_id) {
      countByCode.set(b.access_code_id, (countByCode.get(b.access_code_id) ?? 0) + 1);
    }
  }

  const codes = (codesRes.data ?? []).map((c) => ({
    ...c,
    accepted_ballots: countByCode.get(c.id) ?? 0,
  }));

  const activeEventCode = codes.find((c) => c.status === "active") ?? null;

  return NextResponse.json({ activeEventCode, codes });
}

export async function POST(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = codeActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid access code request." },
      { status: 400 },
    );
  }

  const payload = parsed.data;

  if (payload.action === "revoke_event_code") {
    const { data, error } = await auth.supabase
      .from("voting_access_codes")
      .update({ status: "revoked", revoked_at: new Date().toISOString() })
      .eq("id", payload.codeId)
      .eq("code_scope", "event")
      .eq("status", "active")
      .select("id, code_scope, code_hint, status, revoked_at, created_at")
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "No active event access code found to revoke." },
        { status: 400 },
      );
    }

    await auth.supabase.from("admin_audit_logs").insert({
      actor_user_id: auth.userId,
      actor_email: auth.email,
      event_type: "event_access_code_revoked",
      entity_type: "voting_access_code",
      entity_id: data.id,
      severity: "warning",
      details: { code_hint: data.code_hint },
    });

    return NextResponse.json({ code: data });
  }

  // set_event_code: revoke any existing active event code and issue ONE new active code
  const rawCode = payload.customCode
    ? normalizeAccessCode(payload.customCode)
    : generateRawAccessCode();

  if (rawCode.length < 4) {
    return NextResponse.json(
      { error: "Access code must be at least 4 characters." },
      { status: 400 },
    );
  }

  await auth.supabase
    .from("voting_access_codes")
    .update({ status: "revoked", revoked_at: new Date().toISOString() })
    .eq("code_scope", "event")
    .eq("status", "active");

  const codeHash = hashAccessCode(rawCode);
  const codeHint = maskAccessCode(rawCode);

  const { data: inserted, error: insertErr } = await auth.supabase
    .from("voting_access_codes")
    .insert({
      voter_id: null,
      code_scope: "event",
      code_hash: codeHash,
      code_hint: codeHint,
      status: "active",
      expires_at: payload.expiresAt ?? null,
    })
    .select("id, code_scope, code_hint, status, expires_at, created_at")
    .single();

  if (insertErr || !inserted) {
    const msg =
      insertErr?.code === "23505"
        ? "This access code was used previously. Please choose a fresh code."
        : "Failed to save event access code.";
    return NextResponse.json(
      { error: msg },
      { status: insertErr?.code === "23505" ? 409 : 500 },
    );
  }

  await auth.supabase.from("admin_audit_logs").insert({
    actor_user_id: auth.userId,
    actor_email: auth.email,
    event_type: "event_access_code_updated",
    entity_type: "voting_access_code",
    entity_id: inserted.id,
    severity: "security",
    details: { code_hint: codeHint, custom: Boolean(payload.customCode) },
  });

  return NextResponse.json({
    activeEventCode: { ...inserted, accepted_ballots: 0 },
    plaintextCode: rawCode,
  });
}
