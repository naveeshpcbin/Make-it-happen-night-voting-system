import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { hashAccessCode } from "@/lib/voting/access-code";
import { getClientIpHash } from "@/lib/http/client-meta";
import {
  VOTER_SESSION_COOKIE,
  createNewDeviceSession,
  hashDeviceToken,
  verifySignedDeviceToken,
} from "@/lib/http/voter-session";

const validateSchema = z.object({
  accessCode: z.string().trim().min(3).max(64),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          valid: false,
          reasonCode: "invalid_format",
          message: "Please enter the access code provided by the administrator.",
        },
        { status: 400 },
      );
    }

    const cookieStore = await cookies();
    const existingRaw = verifySignedDeviceToken(
      cookieStore.get(VOTER_SESSION_COOKIE)?.value,
    );

    let deviceTokenHash: string;
    let newSignedCookie: string | null = null;
    if (existingRaw) {
      deviceTokenHash = hashDeviceToken(existingRaw);
    } else {
      const created = createNewDeviceSession();
      deviceTokenHash = created.tokenHash;
      newSignedCookie = created.signedCookieValue;
    }

    const codeHash = hashAccessCode(parsed.data.accessCode);
    const ipHash = getClientIpHash(request);

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("validate_voting_access_code", {
      p_code_hash: codeHash,
      p_ip_hash: ipHash,
      p_device_token_hash: deviceTokenHash,
    });

    if (error || !data) {
      return NextResponse.json(
        {
          valid: false,
          reasonCode: "server_error",
          message: "Unable to verify access code right now. Please try again.",
        },
        { status: 500 },
      );
    }

    if (!data.valid) {
      const status =
        data.reason_code === "rate_limited"
          ? 429
          : data.reason_code === "voting_closed"
            ? 403
            : data.reason_code === "already_voted"
              ? 409
              : 401;
      return NextResponse.json(
        {
          valid: false,
          reasonCode: data.reason_code,
          message: data.message,
        },
        { status },
      );
    }

    const response = NextResponse.json(
      {
        valid: true,
        nominees: data.nominees ?? [],
      },
      { headers: { "Cache-Control": "no-store" } },
    );

    if (newSignedCookie) {
      const isHttps =
        request.headers.get("x-forwarded-proto") === "https" ||
        request.url.startsWith("https://");
      response.cookies.set(VOTER_SESSION_COOKIE, newSignedCookie, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch {
    return NextResponse.json(
      {
        valid: false,
        reasonCode: "server_error",
        message: "Unable to verify access code right now.",
      },
      { status: 500 },
    );
  }
}
