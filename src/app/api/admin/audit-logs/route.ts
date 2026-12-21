import { NextResponse } from "next/server";
import { requireAdminContext } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const severity = searchParams.get("severity");

  let query = auth.supabase
    .from("admin_audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(250);

  if (severity && ["info", "warning", "security"].includes(severity)) {
    query = query.eq("severity", severity);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to load audit logs." }, { status: 500 });
  }

  return NextResponse.json({ logs: data ?? [] });
}
