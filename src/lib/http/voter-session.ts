import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { resolveAccessCodePepper } from "../security/pepper.ts";

export const VOTER_SESSION_COOKIE = "my27_voter_session";

function getPepper(): string {
  return resolveAccessCodePepper();
}

export function signDeviceToken(rawToken: string): string {
  const sig = createHmac("sha256", getPepper())
    .update(`device:${rawToken}`)
    .digest("hex");
  return `${rawToken}.${sig}`;
}

export function verifySignedDeviceToken(cookieValue: string | undefined | null): string | null {
  if (!cookieValue) return null;
  const dotIdx = cookieValue.indexOf(".");
  if (dotIdx <= 0) return null;
  const rawToken = cookieValue.slice(0, dotIdx);
  const providedSig = cookieValue.slice(dotIdx + 1);
  if (!rawToken || !providedSig) return null;

  const expectedSig = createHmac("sha256", getPepper())
    .update(`device:${rawToken}`)
    .digest("hex");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }
  return rawToken;
}

export function hashDeviceToken(rawToken: string): string {
  return createHash("sha256")
    .update(`${getPepper()}:dev:${rawToken}`)
    .digest("hex");
}

export function createNewDeviceSession(): {
  rawToken: string;
  signedCookieValue: string;
  tokenHash: string;
} {
  const rawToken = randomBytes(24).toString("base64url");
  return {
    rawToken,
    signedCookieValue: signDeviceToken(rawToken),
    tokenHash: hashDeviceToken(rawToken),
  };
}
