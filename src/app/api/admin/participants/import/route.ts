import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminContext } from "@/lib/auth/admin";
import { parseCsvRows } from "@/lib/voting/csv";

const importSchema = z.object({
  csvText: z.string().trim().min(1).max(200_000),
});

export async function POST(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "CSV content is required." }, { status: 400 });
  }

  const rows = parseCsvRows(parsed.data.csvText);
  if (rows.length === 0) {
    return NextResponse.json({ error: "No valid rows found in CSV." }, { status: 400 });
  }

  const { data: maxRow } = await auth.supabase
    .from("participants")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  let nextOrder = (maxRow?.sort_order ?? 0) + 1;
  const toInsert: Array<{
    display_name: string;
    presentation_title: string | null;
    status: "active" | "inactive" | "archived";
    sort_order: number;
  }> = [];

  for (const row of rows) {
    const name = (row.display_name || row.name || row.nominee || "").trim();
    if (!name) continue;
    const title = (row.presentation_title || row.title || row.topic || "").trim() || null;
    const rawStatus = (row.status || "active").trim().toLowerCase();
    const status =
      rawStatus === "inactive" || rawStatus === "archived" ? rawStatus : "active";
    const parsedOrder = Number.parseInt(row.sort_order || "", 10);
    toInsert.push({
      display_name: name.slice(0, 120),
      presentation_title: title ? title.slice(0, 200) : null,
      status,
      sort_order: Number.isFinite(parsedOrder) && parsedOrder >= 0 ? parsedOrder : nextOrder++,
    });
  }

  if (toInsert.length === 0) {
    return NextResponse.json(
      { error: "CSV must include a display_name or name column with non-empty values." },
      { status: 400 },
    );
  }

  const { data, error } = await auth.supabase
    .from("participants")
    .insert(toInsert)
    .select("*");

  if (error) {
    return NextResponse.json({ error: "Failed to import participants." }, { status: 500 });
  }

  await auth.supabase.from("admin_audit_logs").insert({
    actor_user_id: auth.userId,
    actor_email: auth.email,
    event_type: "participants_csv_imported",
    entity_type: "participant",
    severity: "info",
    details: { imported_count: data?.length ?? 0 },
  });

  return NextResponse.json({ importedCount: data?.length ?? 0, participants: data ?? [] });
}
