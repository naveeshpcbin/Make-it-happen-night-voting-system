import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { hashAccessCode } from "@/lib/voting/access-code";
import { getClientIpHash, getSafeUserAgent } from "@/lib/http/client-meta";
import {
  VOTER_SESSION_COOKIE,
  hashDeviceToken,
  verifySignedDeviceToken,
} from "@/lib/http/voter-session";

const uuidOrNull = z.string().uuid().nullable().optional();

const submitSchema = z.object({
  accessCode: z.string().trim().min(3).max(64),
  threeStarParticipantId: uuidOrNull,
  twoStarParticipantId: uuidOrNull,
  oneStarParticipantId: uuidOrNull,
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "invalid_payload",
          message:
            "Please select three valid, different participants for 3 Stars, 2 Stars, and 1 Star.",
        },
        { status: 400 },
      );
    }

    const cookieStore = await cookies();
    const rawToken = verifySignedDeviceToken(
      cookieStore.get(VOTER_SESSION_COOKIE)?.value,
    );
    if (!rawToken) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "invalid_session",
          message: "Please verify the access code before submitting your ballot.",
        },
        { status: 401 },
      );
    }

    const deviceTokenHash = hashDeviceToken(rawToken);
    const codeHash = hashAccessCode(parsed.data.accessCode);
    const ipHash = getClientIpHash(request);
    const userAgent = getSafeUserAgent(request);

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("submit_ballot_tx", {
      p_code_hash: codeHash,
      p_three_star_id: parsed.data.threeStarParticipantId ?? null,
      p_two_star_id: parsed.data.twoStarParticipantId ?? null,
      p_one_star_id: parsed.data.oneStarParticipantId ?? null,
      p_device_token_hash: deviceTokenHash,
      p_ip_hash: ipHash,
      p_user_agent: userAgent,
    });

    if (error || !data) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "server_error",
          message: "Unable to record your ballot right now. Please try again.",
        },
        { status: 500 },
      );
    }

    if (!data.ok) {
      const statusMap: Record<string, number> = {
        rate_limited: 429,
        voting_closed: 403,
        invalid_code: 401,
        invalid_session: 401,
        duplicate_submission: 409,
        duplicate_nominee: 400,
        incomplete_ballot: 400,
        inactive_nominee: 400,
      };
      return NextResponse.json(
        {
          ok: false,
          errorCode: data.error_code,
          message: data.message,
        },
        { status: statusMap[data.error_code] ?? 400 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: data.message,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "server_error",
        message: "Unable to record your ballot right now.",
      },
      { status: 500 },
    );
  }
}
