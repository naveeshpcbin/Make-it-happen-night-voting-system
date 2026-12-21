#!/usr/bin/env node
import { createClient } from "@supabase/supabase-js";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || (!serviceRoleKey && !anonKey)) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or anon key) in environment.",
  );
  process.exit(1);
}

const rl = readline.createInterface({ input, output });
const email = (
  process.env.ADMIN_EMAIL || (await rl.question("Admin email: "))
).trim().toLowerCase();
const password =
  process.env.ADMIN_PASSWORD || (await rl.question("Admin password (min 12 chars): "));
rl.close();

if (!email || password.length < 12) {
  console.error("Valid email and password of at least 12 characters are required.");
  process.exit(1);
}

if (serviceRoleKey) {
  const adminClient = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: created, error: createErr } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (createErr || !created.user) {
    console.error("Failed to create auth user:", createErr?.message);
    process.exit(1);
  }

  const { error: roleErr } = await adminClient.from("admin_users").upsert({
    user_id: created.user.id,
    email,
    role: "super_admin",
    is_active: true,
  });

  if (roleErr) {
    console.error("Failed to register admin_users row:", roleErr.message);
    process.exit(1);
  }

  console.log(`Admin account provisioned and activated for ${email} (${created.user.id}).`);
} else {
  const client = createClient(url, anonKey);
  const { data, error } = await client.auth.signUp({ email, password });
  if (error || !data.user) {
    console.error("Sign-up failed:", error?.message);
    process.exit(1);
  }
  console.log(
    `Auth user created (${data.user.id}). Confirm email if required and insert (${data.user.id}, '${email}', 'super_admin', true) into public.admin_users.`,
  );
}
