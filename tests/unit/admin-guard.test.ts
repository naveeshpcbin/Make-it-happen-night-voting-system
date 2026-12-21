import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getClientIpHash } from "../../src/lib/http/client-meta.ts";
import { sanitizePostgrestSearch } from "../../src/lib/http/search.ts";
import { signDeviceToken } from "../../src/lib/http/voter-session.ts";

describe("client metadata helper", () => {
  it("hashes client IP deterministically without returning raw IP", () => {
    const req = new Request("https://example.com/api/vote/validate", {
      headers: { "x-forwarded-for": "203.0.113.42, 10.0.0.1" },
    });
    const hashed = getClientIpHash(req);
    assert.equal(hashed.length, 32);
    assert.equal(hashed.includes("203.0.113.42"), false);
  });

  it("fails closed in production for voter-session and client-meta without ACCESS_CODE_PEPPER", () => {
    const prevEnv = process.env.NODE_ENV;
    const prevPepper = process.env.ACCESS_CODE_PEPPER;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ACCESS_CODE_PEPPER;
      const req = new Request("https://example.com/api/vote/validate");
      assert.throws(() => getClientIpHash(req), /ACCESS_CODE_PEPPER/);
      assert.throws(() => signDeviceToken("tok"), /ACCESS_CODE_PEPPER/);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
      if (prevPepper === undefined) {
        delete process.env.ACCESS_CODE_PEPPER;
      } else {
        process.env.ACCESS_CODE_PEPPER = prevPepper;
      }
    }
  });

  it("strips PostgREST syntax characters from search queries", () => {
    assert.equal(sanitizePostgrestSearch("  alice,status.eq.active) "), "alicestatus.eq.active");
    assert.equal(sanitizePostgrestSearch("(test)"), "test");
    assert.equal(sanitizePostgrestSearch(null), "");
  });
});
