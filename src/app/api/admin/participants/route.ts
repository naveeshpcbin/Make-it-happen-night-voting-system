import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminContext } from "@/lib/auth/admin";
import { sanitizePostgrestSearch } from "@/lib/http/search";

export const dynamic = "force-dynamic";

const createParticipantSchema = z.object({
  display_name: z.string().trim().min(1, "Display name is required").max(120),
  presentation_title: z.string().trim().max(200).nullable().optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  sort_order: z.number().int().min(0).max(10000).optional(),
});

const updateParticipantSchema = z.object({
  id: z.string().uuid(),
  display_name: z.string().trim().min(1).max(120).optional(),
  presentation_title: z.string().trim().max(200).nullable().optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  sort_order: z.number().int().min(0).max(10000).optional(),
});

export async function GET(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const q = sanitizePostgrestSearch(searchParams.get("q"));

  let query = auth.supabase
    .from("participants")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("display_name", { ascending: true });

  if (status && ["active", "inactive", "archived"].includes(status)) {
    query = query.eq("status", status);
  }
  if (q) {
    query = query.or(`display_name.ilike.%${q}%,presentation_title.ilike.%${q}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to load participants." }, { status: 500 });
  }

  return NextResponse.json({ participants: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createParticipantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid participant payload." },
      { status: 400 },
    );
  }

  let sortOrder = parsed.data.sort_order;
  if (sortOrder === undefined) {
    const { data: maxRow } = await auth.supabase
      .from("participants")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    sortOrder = (maxRow?.sort_order ?? 0) + 1;
  }

  const { data, error } = await auth.supabase
    .from("participants")
    .insert({
      display_name: parsed.data.display_name,
      presentation_title: parsed.data.presentation_title ?? null,
      status: parsed.data.status ?? "active",
      sort_order: sortOrder,
    })
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Failed to add participant." }, { status: 500 });
  }

  await auth.supabase.from("admin_audit_logs").insert({
    actor_user_id: auth.userId,
    actor_email: auth.email,
    event_type: "participant_created",
    entity_type: "participant",
    entity_id: data.id,
    severity: "info",
    details: { display_name: data.display_name, status: data.status },
  });

  return NextResponse.json({ participant: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = updateParticipantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid participant update." },
      { status: 400 },
    );
  }

  const { id, ...updates } = parsed.data;
  const cleanUpdates = Object.fromEntries(
    Object.entries(updates).filter(([, value]) => value !== undefined),
  );

  if (Object.keys(cleanUpdates).length === 0) {
    return NextResponse.json({ error: "No fields provided to update." }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from("participants")
    .update(cleanUpdates)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Participant not found or update failed." }, { status: 404 });
  }

  await auth.supabase.from("admin_audit_logs").insert({
    actor_user_id: auth.userId,
    actor_email: auth.email,
    event_type: "participant_updated",
    entity_type: "participant",
    entity_id: data.id,
    severity: "info",
    details: cleanUpdates,
  });

  return NextResponse.json({ participant: data });
}
