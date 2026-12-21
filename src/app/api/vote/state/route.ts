import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  VOTER_SESSION_COOKIE,
  hashDeviceToken,
  verifySignedDeviceToken,
} from "@/lib/http/voter-session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(VOTER_SESSION_COOKIE)?.value;
    const rawToken = verifySignedDeviceToken(rawCookie);
    const deviceTokenHash = rawToken ? hashDeviceToken(rawToken) : null;

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("get_public_voting_state", {
      p_device_token_hash: deviceTokenHash,
    });

    if (error) {
      return NextResponse.json(
        { error: "Unable to load voting portal state." },
        { status: 500 },
      );
    }

    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load voting portal state." },
      { status: 500 },
    );
  }
}
