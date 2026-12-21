# My 2027 Voting System

A Next.js and Supabase event voting platform built for **Make It Happen Night**, supporting single-code voter access, scored/ranked ballot submission, live results aggregation, and an authenticated admin console.

## Features

- **Voter Flow (`/vote`)**: Validate an event access code, submit scored ballots, and enforce one accepted ballot per voter device session.
- **Admin Console (`/admin`, `/admin/login`)**: Manage event settings, access codes, participants, voters, ballots, leaderboard standings, CSV imports, and audit logs.
- **API Routes (`/api/vote/*`, `/api/admin/*`)**: Server-side validation, ballot submission, admin reporting, and vote reset endpoints.

## Security Architecture

- **Single Access Code HMAC Hashing**: Access codes (`MY27-XXXX-XXXX`) are normalized and hashed server-side using HMAC-SHA256 keyed by `ACCESS_CODE_PEPPER` (`src/lib/voting/access-code.ts`). In production (`NODE_ENV === "production"`), `resolveAccessCodePepper()` (`src/lib/security/pepper.ts`) **fails closed** if `ACCESS_CODE_PEPPER` is missing or blank.
- **Voter Session Cookie**: Validated sessions receive an `HttpOnly`, `SameSite=Lax` cookie (`my27_voter_session`, `Secure` on HTTPS) containing a random token signed with HMAC-SHA256 and verified via `crypto.timingSafeEqual` (`src/lib/http/voter-session.ts`). Its salted hash (`device_token_hash`) prevents duplicate accepted ballots per access code and device.
- **Supabase Row-Level Security (RLS)**: RLS is enabled across all database tables (`participants`, `voters`, `voting_access_codes`, `event_settings`, `ballots`, `ballot_selections`, `admin_audit_logs`, `admin_users`, `rate_limit_buckets`) with `public.is_admin()` checks and RPC enforcement.
- **HTTP Security Headers**: Configured in `next.config.ts` (`poweredByHeader: false`, `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`).
- **Repository Guardrails**: GitHub Actions CI (`ci.yml`), automated secret/env scanning (`secret-scan.yml`), Dependabot (`dependabot.yml`), and a local `.githooks/pre-commit` hook. See [SECURITY.md](SECURITY.md) for vulnerability reporting and deployment hygiene.

## Local Setup

### 1. Prerequisites

- Node.js 22+ and npm
- A Supabase project (or local Supabase stack)

### 2. Install Dependencies & Enable Pre-Commit Hook

```sh
npm install
git config core.hooksPath .githooks
```

Enabling `.githooks` activates the pre-commit hook that blocks staging `.env*` files (except `.env.example`), private key/certificate extensions (`*.pem`, `*.key`, `*.p12`, `*.pfx`), and common secret token formats.

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your own values (never commit `.env.local`):

```sh
cp .env.example .env.local
```

Required variables:

- `NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-publishable-key` (and/or `NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key`)
- `ACCESS_CODE_PEPPER=replace-with-32-byte-random-hex-pepper` (generate with `openssl rand -hex 32`)

Optional variables (for CLI admin creation or live E2E tests only; do not expose to the browser):

- `SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key`
- `ADMIN_EMAIL=admin@example.com`
- `ADMIN_PASSWORD=replace-with-strong-12-plus-char-password`
- `BASE_URL=http://localhost:3000`
- `QA_ADMIN_EMAIL=qa-admin@example.com`
- `QA_ADMIN_PASSWORD=replace-with-qa-admin-password`

### 4. Apply Database Migrations

Apply the SQL migrations in `supabase/migrations/` in filename order to your Supabase database:

1. `202612200001_initial_schema.sql`
2. `202612200002_seed_initial_data.sql`
3. `202612200003_rls_and_rpcs.sql`
4. `202612200004_admin_review_and_hardening.sql`
5. `202612200006_single_event_access_code.sql`
6. `202612200007_admin_reset_votes_rpc.sql`
7. `202612210008_revoke_trigger_execute.sql`

### 5. Provision an Admin User (Optional CLI)

With `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set in your shell environment, run:

```sh
node scripts/create-admin.mjs
```

### 6. Run the Development Server

```sh
npm run dev
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the Next.js production bundle |
| `npm start` | Start the production Next.js server |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (`eslint .`) |
| `npm test` | Run unit tests (`node --test tests/unit/*.test.ts`) |
| `npm run test:watch` | Run Vitest in watch mode |
| `node tests/e2e/verify-live.mjs` | Run live E2E checks against a running server (`QA_ADMIN_EMAIL` / `QA_ADMIN_PASSWORD` required) |
