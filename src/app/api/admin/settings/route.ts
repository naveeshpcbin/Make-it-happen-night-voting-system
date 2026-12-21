import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminContext } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

const updateSettingsSchema = z.object({
  event_title: z.string().trim().min(1).max(160).optional(),
  portal_title: z.string().trim().min(1).max(160).optional(),
  portal_subtitle: z.string().trim().min(1).max(300).optional(),
  description: z.string().trim().max(1000).optional(),
  voting_instructions: z.string().trim().max(1000).optional(),
  voting_status: z.enum(["draft", "open", "paused", "closed"]).optional(),
  voting_start_at: z.string().datetime().nullable().optional(),
  voting_end_at: z.string().datetime().nullable().optional(),
});

export async function GET() {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("event_settings")
    .select("*")
    .eq("singleton_key", true)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Failed to load event settings." }, { status: 500 });
  }

  return NextResponse.json({ settings: data });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid event settings payload." },
      { status: 400 },
    );
  }

  const updates = Object.fromEntries(
    Object.entries(parsed.data).filter(([, v]) => v !== undefined),
  );

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No settings fields provided." }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("event_settings")
    .update(updates)
    .eq("singleton_key", true)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Failed to update event settings." }, { status: 500 });
  }

  await auth.supabase.from("admin_audit_logs").insert({
    actor_user_id: auth.userId,
    actor_email: auth.email,
    event_type: "event_settings_updated",
    entity_type: "event_settings",
    entity_id: data.id,
    severity: updates.voting_status ? "security" : "info",
    details: updates,
  });

  return NextResponse.json({ settings: data });
}
