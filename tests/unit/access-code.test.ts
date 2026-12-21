import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  generateRawAccessCode,
  hashAccessCode,
  maskAccessCode,
  normalizeAccessCode,
} from "../../src/lib/voting/access-code.ts";

describe("access-code utilities", () => {
  it("normalizes whitespace, lowercase, and hyphens consistently", () => {
    assert.equal(normalizeAccessCode("  my27-ab3d-ef7h "), "MY27-AB3D-EF7H");
    assert.equal(normalizeAccessCode("my27 ab3d ef7h"), "MY27-AB3D-EF7H");
    assert.equal(normalizeAccessCode("my27ab3def7h"), "MY27-AB3D-EF7H");
  });

  it("generates unique human-readable MY27 codes without ambiguous characters", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const code = generateRawAccessCode();
      assert.match(
        code,
        /^MY27-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/,
      );
      codes.add(code);
    }
    assert.equal(codes.size, 50);
  });

  it("hashes normalized variants identically and differs across peppers", () => {
    const h1 = hashAccessCode("my27-ab3d-ef7h", "pepper-a");
    const h2 = hashAccessCode("MY27AB3DEF7H", "pepper-a");
    const h3 = hashAccessCode("MY27-AB3D-EF7H", "pepper-b");
    assert.equal(h1, h2);
    assert.equal(h1.length, 64);
    assert.notEqual(h1, h3);
  });

  it("masks code leaving only final 4 characters visible", () => {
    assert.equal(maskAccessCode("MY27-AB3D-EF7H"), "MY27-••••-EF7H");
    assert.equal(maskAccessCode("MAKEIT2027"), "••••-2027");
  });

  it("fails closed in production when ACCESS_CODE_PEPPER is missing", () => {
    const prevEnv = process.env.NODE_ENV;
    const prevPepper = process.env.ACCESS_CODE_PEPPER;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ACCESS_CODE_PEPPER;
      assert.throws(() => hashAccessCode("MY27-AB3D-EF7H"), /ACCESS_CODE_PEPPER/);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
      if (prevPepper === undefined) {
        delete process.env.ACCESS_CODE_PEPPER;
      } else {
        process.env.ACCESS_CODE_PEPPER = prevPepper;
      }
    }
  });
});
