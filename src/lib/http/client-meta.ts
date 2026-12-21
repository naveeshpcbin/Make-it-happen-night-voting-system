import { createHash } from "crypto";
import { resolveAccessCodePepper } from "../security/pepper.ts";

export function getClientIpHash(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ip = forwarded?.split(",")[0]?.trim() || realIp?.trim() || "unknown";
  const pepper = resolveAccessCodePepper();
  return createHash("sha256").update(`${pepper}:${ip}`).digest("hex").slice(0, 32);
}

export function getSafeUserAgent(request: Request): string {
  const ua = request.headers.get("user-agent") || "unknown";
  return ua.slice(0, 250);
}
