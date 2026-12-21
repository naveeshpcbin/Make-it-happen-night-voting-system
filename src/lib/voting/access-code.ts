import { createHmac, randomInt } from "crypto";
import { resolveAccessCodePepper } from "../security/pepper.ts";

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function normalizeAccessCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.startsWith("MY27") && cleaned.length === 12) {
    return `MY27-${cleaned.slice(4, 8)}-${cleaned.slice(8, 12)}`;
  }
  return raw.trim().toUpperCase().replace(/\s+/g, "-");
}

export function generateRawAccessCode(): string {
  let part1 = "";
  let part2 = "";
  for (let i = 0; i < 4; i++) {
    part1 += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
    part2 += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  }
  return `MY27-${part1}-${part2}`;
}

export function hashAccessCode(rawCode: string, customPepper?: string): string {
  const normalized = normalizeAccessCode(rawCode);
  const pepper = resolveAccessCodePepper(customPepper);
  return createHmac("sha256", pepper).update(normalized).digest("hex");
}

export function maskAccessCode(rawCode: string): string {
  const normalized = normalizeAccessCode(rawCode);
  const tail = normalized.slice(-4);
  if (normalized.startsWith("MY27-") && normalized.length === 14) {
    return `MY27-••••-${tail}`;
  }
  if (normalized.length <= 4) {
    return "••••";
  }
  return `••••-${tail}`;
}
