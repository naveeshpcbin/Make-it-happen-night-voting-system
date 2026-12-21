import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AdminUserRecord {
  user_id: string;
  email: string;
  role: "super_admin" | "admin";
  is_active: boolean;
}

export type AdminAuthResult =
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
      userId: string;
      email: string;
      admin: AdminUserRecord;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireAdminContext(): Promise<AdminAuthResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      ),
    };
  }

  const { data: adminRow, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id, email, role, is_active")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (adminError || !adminRow) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Administrator access denied." },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true,
    supabase,
    userId: user.id,
    email: adminRow.email,
    admin: adminRow as AdminUserRecord,
  };
}
