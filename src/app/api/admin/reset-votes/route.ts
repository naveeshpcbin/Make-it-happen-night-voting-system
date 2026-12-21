import { NextResponse } from "next/server";
import { requireAdminContext } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireAdminContext();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase.rpc("admin_reset_all_votes");
  if (error || !data) {
    return NextResponse.json(
      { error: "Failed to clear voted details." },
      { status: 500 },
    );
  }

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
