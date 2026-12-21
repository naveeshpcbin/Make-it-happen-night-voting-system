# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in this repository, **do not open a public GitHub issue**.
Please report it privately to the repository maintainer via GitHub Security Advisories (Private Vulnerability Reporting) or direct private contact, including:

- A clear description of the issue and potential impact
- Steps to reproduce or a minimal proof of concept
- Any affected files, endpoints, or configuration details

We will acknowledge receipt and work on a remediation before any public disclosure.

---

## Deployment & Repository Hygiene

### 1. Never Commit `.env*` or Secret Artifacts
- Never commit `.env`, `.env.local`, `.env.*`, private keys (`*.pem`, `*.key`, `*.p12`, `*.pfx`), or local CLI state (`.vercel/`, `.supabase/`, `supabase/.temp/`).
- Only `.env.example` with safe, non-functional dummy placeholders may be committed to version control.
- If a secret is ever committed by mistake, rotate the credential immediately and scrub it from Git history before pushing.

### 2. Keep Server-Only Secrets Strictly Server-Side
- **`ACCESS_CODE_PEPPER`**: Must remain server-side only (used for access-code hashing, voter session cookie signing, and client IP hashing). Never prefix it with `NEXT_PUBLIC_` and never import it into Client Components. Use a unique 32-byte random hex value (`openssl rand -hex 32`) in production instead of fallback defaults.
- **`SUPABASE_SERVICE_ROLE_KEY`**: Bypasses Supabase Row-Level Security (RLS). Never expose it in browser code or `NEXT_PUBLIC_*` variables; restrict its use to trusted local/CLI administrative tasks such as `scripts/create-admin.mjs`.

### 3. Rotate Admin Passwords & Credentials
- Provision admin accounts with strong, unique passwords (minimum 12 characters) and avoid storing real admin passwords in `.env*` files, scripts, tests, or documentation.
- Rotate admin passwords immediately after initial setup, QA testing, or any team/environment change.

### 4. Supabase RLS & Vercel Environment Storage
- Keep **Supabase Row-Level Security (RLS)** enabled across all database tables and verify that anonymous/voter/admin access paths rely on least-privilege RLS policies and vetted server-side queries.
- Store production and preview secrets (`ACCESS_CODE_PEPPER`, Supabase keys) in **Vercel Project Environment Variables** (properly scoped to Production / Preview / Development), never in source code or committed config files.
