import assert from "node:assert/strict";
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const raw = fs.readFileSync(".env.local", "utf8");
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf("=");
    if (idx > 0) {
      env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  }
  return env;
}

const env = loadEnvLocal();
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const ADMIN_EMAIL = process.env.QA_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.QA_ADMIN_PASSWORD;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error("Set QA_ADMIN_EMAIL and QA_ADMIN_PASSWORD env vars to run live E2E tests.");
  process.exit(1);
}

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }
  absorb(res) {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const first = raw.split(";")[0];
      const eq = first.indexOf("=");
      if (eq > 0) {
        this.cookies.set(first.slice(0, eq).trim(), first.slice(eq + 1).trim());
      }
    }
  }
  header() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
}

async function api(path, { method = "GET", body, jar } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (jar && jar.cookies.size > 0) {
    headers["Cookie"] = jar.header();
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    redirect: "manual",
    body: body ? JSON.stringify(body) : undefined,
  });
  if (jar) jar.absorb(res);
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json };
}

async function main() {
  console.log("1. Verifying public portal & unauthenticated admin protections...");
  const voteHtmlRes = await fetch(`${BASE_URL}/vote`);
  assert.equal(voteHtmlRes.status, 200);
  const voteHtml = await voteHtmlRes.text();
  assert.match(voteHtml, /My 2027/);

  const adminRedirectRes = await fetch(`${BASE_URL}/admin`, { redirect: "manual" });
  assert.ok([302, 307, 308].includes(adminRedirectRes.status));

  for (const adminPath of [
    "/api/admin/overview",
    "/api/admin/participants",
    "/api/admin/codes",
    "/api/admin/ballots",
    "/api/admin/leaderboard",
    "/api/admin/audit-logs",
    "/api/admin/settings",
  ]) {
    const unauth = await api(adminPath);
    assert.equal(unauth.status, 401);
  }

  console.log("2. Verifying direct Supabase REST anon access is blocked by RLS...");
  for (const table of [
    "participants",
    "voters",
    "voting_access_codes",
    "ballots",
    "ballot_selections",
    "admin_audit_logs",
    "admin_users",
    "event_settings",
  ]) {
    const restRes = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${table}?select=*`, {
      headers: {
        apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
      },
    });
    const data = await restRes.json();
    assert.ok(
      restRes.status === 401 || restRes.status === 403 || (Array.isArray(data) && data.length === 0),
    );
  }

  console.log("3. Signing in as admin & setting the single event access code...");
  const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const { data: signInData, error: signInErr } = await sb.auth.signInWithPassword({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  assert.ifError(signInErr);

  const projectRef = new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
  const adminJar = new CookieJar();
  adminJar.cookies.set(
    `sb-${projectRef}-auth-token`,
    "base64-" + Buffer.from(JSON.stringify(signInData.session)).toString("base64url"),
  );

  // Ensure voting is draft before setting code -> must reject public validation
  await api("/api/admin/settings", {
    method: "PATCH",
    jar: adminJar,
    body: { voting_status: "draft" },
  });

  // Set custom single access code while voting is draft -> must still reject public validation
  const setCodeRes = await api("/api/admin/codes", {
    method: "POST",
    jar: adminJar,
    body: { action: "set_event_code", customCode: "MY27-LIVE-9999" },
  });
  assert.equal(setCodeRes.status, 200);
  const sharedCode = setCodeRes.json.plaintextCode;
  assert.equal(sharedCode, "MY27-LIVE-9999");

  const draftVal = await api("/api/vote/validate", {
    method: "POST",
    body: { accessCode: sharedCode },
  });
  assert.equal(draftVal.status, 403);

  console.log("4. Opening voting & testing two independent voter devices with same single code...");
  const openRes = await api("/api/admin/settings", {
    method: "PATCH",
    jar: adminJar,
    body: { voting_status: "open" },
  });
  assert.equal(openRes.status, 200);

  const participantsList = await api("/api/admin/participants?status=active", { jar: adminJar });
  const pList = participantsList.json.participants;
  assert.ok(pList.length >= 4, "Need at least 4 active participants");
  const [p1, p2, p3, p4] = pList;

  const device1 = new CookieJar();
  const valDev1 = await api("/api/vote/validate", {
    method: "POST",
    jar: device1,
    body: { accessCode: sharedCode },
  });
  assert.equal(valDev1.status, 200);
  assert.equal(valDev1.json.valid, true);
  assert.equal(valDev1.json.nominees.length, pList.length);

  // Duplicate nominee & incomplete checks on device1
  const dupRes = await api("/api/vote/submit", {
    method: "POST",
    jar: device1,
    body: {
      accessCode: sharedCode,
      threeStarParticipantId: p1.id,
      twoStarParticipantId: p1.id,
      oneStarParticipantId: p2.id,
    },
  });
  assert.equal(dupRes.status, 400);

  // Concurrent double-submit from same device1 -> exactly [200, 409]
  const [raceA, raceB] = await Promise.all([
    api("/api/vote/submit", {
      method: "POST",
      jar: device1,
      body: {
        accessCode: sharedCode,
        threeStarParticipantId: p1.id,
        twoStarParticipantId: p2.id,
        oneStarParticipantId: p3.id,
      },
    }),
    api("/api/vote/submit", {
      method: "POST",
      jar: device1,
      body: {
        accessCode: sharedCode,
        threeStarParticipantId: p1.id,
        twoStarParticipantId: p2.id,
        oneStarParticipantId: p3.id,
      },
    }),
  ]);
  assert.deepEqual([raceA.status, raceB.status].sort(), [200, 409]);

  // Same device1 cannot validate or reload to vote again
  const stateDev1 = await api("/api/vote/state", { jar: device1 });
  assert.equal(stateDev1.json.has_already_voted, true);

  const reValDev1 = await api("/api/vote/validate", {
    method: "POST",
    jar: device1,
    body: { accessCode: sharedCode },
  });
  assert.equal(reValDev1.status, 409);

  // Device 2 (different voter) uses the SAME single event access code!
  const device2 = new CookieJar();
  const valDev2 = await api("/api/vote/validate", {
    method: "POST",
    jar: device2,
    body: { accessCode: sharedCode },
  });
  assert.equal(valDev2.status, 200);

  const submitDev2 = await api("/api/vote/submit", {
    method: "POST",
    jar: device2,
    body: {
      accessCode: sharedCode,
      threeStarParticipantId: p4.id,
      twoStarParticipantId: p3.id,
      oneStarParticipantId: p2.id,
    },
  });
  assert.equal(submitDev2.status, 200);

  console.log("5. Verifying scoring & tied competition ranking across shared code ballots...");
  // Points: p1=3, p2=2+1=3 (TIED Rank #1), p3=1+2=3 (TIED Rank #1), p4=3 (TIED Rank #1)!
  const lbRes = await api("/api/admin/leaderboard", { jar: adminJar });
  assert.equal(lbRes.status, 200);
  assert.equal(lbRes.json.acceptedBallotsCount, 2);
  for (const p of [p1, p2, p3, p4]) {
    const row = lbRes.json.leaderboard.find((r) => r.participant_id === p.id);
    assert.equal(row.total_points, 3);
    assert.equal(row.rank, 1);
  }

  console.log("6. Closing voting & confirming the access code immediately becomes invalid...");
  const closeRes = await api("/api/admin/settings", {
    method: "PATCH",
    jar: adminJar,
    body: { voting_status: "closed" },
  });
  assert.equal(closeRes.status, 200);

  const device3 = new CookieJar();
  const closedVal = await api("/api/vote/validate", {
    method: "POST",
    jar: device3,
    body: { accessCode: sharedCode },
  });
  assert.equal(closedVal.status, 403);

  console.log("ALL SINGLE-EVENT-CODE E2E CHECKS PASSED!");
}

main().catch((err) => {
  console.error("E2E QA FAILED:", err);
  process.exit(1);
});
