# My 2027 – Make It Happen Night: Private Star Voting Platform Design Spec

## 1. Intent & Scope
Build **My 2027 – Make It Happen Night**, a private star-based voting platform with two strictly separated interfaces:
1. **Public Participant Voting Portal (`/vote`)**: Mobile-first interface allowing eligible voters with a one-time access code to assign 3 Stars (1st preference), 2 Stars (2nd preference), and 1 Star (3rd preference) to three distinct active nominees. Voters never see scores, rankings, or other voters' codes.
2. **Private Administrator Dashboard (`/admin`)**: Authenticated command center (no public signup, no hardcoded credentials) providing live Realtime KPIs, participant & voter management (independently editable UUID records), one-time access code lifecycle management, ballot validation & review, automated competition-ranked leaderboard with CSV/print export, audit logs, and event settings.

## 2. Database & Security Architecture (Supabase PostgreSQL)
- **Tables** (`supabase/migrations/`):
  - `participants` (UUID PK, `display_name`, `presentation_title`, `status` active/inactive/archived, `sort_order`; seeded with `PERSON 01`..`PERSON 19`).
  - `voters` (UUID PK, `full_name`, `email`, optional `participant_id` FK to `participants`, `status` active/inactive/archived, `has_voted`, `voted_at`).
  - `voting_access_codes` (UUID PK, `voter_id` FK, `code_hash` SHA-256/HMAC unique, `code_hint` masked suffix, `status` active/used/revoked/expired, `expires_at`, `used_at`, `revoked_at`; partial unique index enforcing max 1 active code per voter).
  - `event_settings` (singleton row: `event_title`, `portal_title`, `portal_subtitle`, `description`, `voting_instructions`, `voting_status` draft/open/paused/closed, `voting_start_at`, `voting_end_at`).
  - `ballots` (UUID PK, `voter_id`, `access_code_id`, `status` accepted/rejected/pending_review, `attempt_type`, `validation_reason`, `reviewed_by`, `reviewed_at`, `review_notes`, `ip_hash`, `user_agent`, `submitted_at`; partial unique indexes enforcing 1 accepted ballot per voter and 1 accepted ballot per access code).
  - `ballot_selections` (UUID PK, `ballot_id`, `participant_id`, `stars` 1|2|3; `UNIQUE(ballot_id, stars)` and `UNIQUE(ballot_id, participant_id)`).
  - `admin_audit_logs` (immutable audit trail for code events, ballot submissions/rejections, admin edits, and ballot reviews).
  - `admin_users` (`user_id` PK FK to `auth.users`, `email`, `role`, `is_active`).
  - `rate_limit_buckets` (DB-backed sliding-window rate limiter).
- **Deferred Integrity Trigger**: `verify_accepted_ballot_integrity` verifies at commit that every `accepted` ballot has 3 selections summing to 6 stars and no selection matches `voters.participant_id`.
- **RLS & RPCs**:
  - `anon` has zero direct table permissions; public routes call `SECURITY DEFINER` RPCs (`get_public_voting_state`, `validate_voting_access_code`, `submit_ballot_tx`).
  - `submit_ballot_tx` acquires `FOR UPDATE OF vac, v` row locks to serialize concurrent submissions atomically.
  - `authenticated` access requires `public.is_admin()`.
  - `get_admin_leaderboard()` computes `(3 * three_star) + (2 * two_star) + (1 * one_star)`, includes all active zero-vote nominees, and applies standard competition ranking (`RANK() OVER (ORDER BY total_points DESC)`).
  - `admin_review_ballot()` enforces `is_admin()`, requires `review_notes`, updates status/voter flags, and logs an audit entry.
  - Supabase Realtime publication streams table changes only to authenticated admin clients via RLS.

## 3. UI/UX Design System (Stitch – *My 2027 – Midnight Starlight*)
- Dark navy palette (`#070B18` void, `#0F172A` surface, `#171F33` / `#222A3D` containers, `#283044` glass borders).
- Gold/amber (`#F59E0B`) for star preferences and primary CTAs; emerald (`#4EDEA3`) for verification; cyan (`#54DDFC`) for realtime telemetry.
- Typography: `Alata` display headings, `Instrument Sans` UI/body, `Spline Sans Mono` for nominee IDs, masked code hints, and tabular-nums metrics.
- Mobile-first `/vote` with 48px+ touch targets, 3-step stepper, and sticky selection bar; `/admin` with 260px sidebar navigation across 8 sections.
