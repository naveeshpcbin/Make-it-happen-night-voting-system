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

  const { data: participants } = await auth.supabase
    .from("participants")
    .select("id, display_name");

  const participantByName = new Map<string, string>();
  for (const p of participants ?? []) {
    participantByName.set(p.display_name.trim().toLowerCase(), p.id);
  }

  const toInsert: Array<{
    full_name: string;
    email: string | null;
    participant_id: string | null;
    status: "active" | "inactive" | "archived";
  }> = [];

  for (const row of rows) {
    const fullName = (row.full_name || row.name || row.voter_name || "").trim();
    if (!fullName) continue;
    const rawEmail = (row.email || "").trim().toLowerCase();
    const rawStatus = (row.status || "active").trim().toLowerCase();
    const status =
      rawStatus === "inactive" || rawStatus === "archived" ? rawStatus : "active";

    let participantId: string | null = null;
    const rawParticipantId = (row.participant_id || "").trim();
    const rawParticipantName = (row.participant_name || row.nominee || "").trim().toLowerCase();
    if (/^[0-9a-f-]{36}$/i.test(rawParticipantId)) {
      participantId = rawParticipantId;
    } else if (rawParticipantName && participantByName.has(rawParticipantName)) {
      participantId = participantByName.get(rawParticipantName) ?? null;
    }

    toInsert.push({
      full_name: fullName.slice(0, 120),
      email: rawEmail || null,
      participant_id: participantId,
      status,
    });
  }

  if (toInsert.length === 0) {
    return NextResponse.json(
      { error: "CSV must include a full_name or name column with non-empty values." },
      { status: 400 },
    );
  }

  const { data, error } = await auth.supabase
    .from("voters")
    .insert(toInsert)
    .select("*");

  if (error) {
    const msg =
      error.code === "23505"
        ? "One or more voter emails in the CSV already exist."
        : "Failed to import voters.";
    return NextResponse.json({ error: msg }, { status: error.code === "23505" ? 409 : 500 });
  }

  await auth.supabase.from("admin_audit_logs").insert({
    actor_user_id: auth.userId,
    actor_email: auth.email,
    event_type: "voters_csv_imported",
    entity_type: "voter",
    severity: "info",
    details: { imported_count: data?.length ?? 0 },
  });

  return NextResponse.json({ importedCount: data?.length ?? 0, voters: data ?? [] });
}
