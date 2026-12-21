-- See applied remote migration: initial_schema
-- Create tables, constraints, indexes, and deferred ballot integrity trigger.
-- Stored in repo for reproducible deployments and migrations.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL CHECK (char_length(trim(display_name)) > 0),
  presentation_title text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_participants_status_order ON public.participants (status, sort_order, display_name);

CREATE TABLE IF NOT EXISTS public.voters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(trim(full_name)) > 0),
  email text,
  participant_id uuid REFERENCES public.participants(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
  has_voted boolean NOT NULL DEFAULT false,
  voted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_voters_unique_email ON public.voters (lower(trim(email))) WHERE email IS NOT NULL AND char_length(trim(email)) > 0;
CREATE INDEX IF NOT EXISTS idx_voters_status ON public.voters (status, full_name);
CREATE INDEX IF NOT EXISTS idx_voters_participant_id ON public.voters (participant_id) WHERE participant_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.voting_access_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  voter_id uuid NOT NULL REFERENCES public.voters(id) ON DELETE CASCADE,
  code_hash text NOT NULL UNIQUE,
  code_hint text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used', 'revoked', 'expired')),
  expires_at timestamptz,
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_voting_access_codes_one_active_per_voter
  ON public.voting_access_codes (voter_id)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_voting_access_codes_voter_status ON public.voting_access_codes (voter_id, status);

CREATE TABLE IF NOT EXISTS public.event_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton_key = true),
  event_title text NOT NULL DEFAULT 'My 2027 – Make It Happen Night',
  portal_title text NOT NULL DEFAULT 'My 2027 – Official Voting Portal',
  portal_subtitle text NOT NULL DEFAULT 'Recognise creativity, clarity and the effort behind every presentation.',
  description text NOT NULL DEFAULT 'Private star-based voting platform for My 2027 – Make It Happen Night.',
  voting_instructions text NOT NULL DEFAULT 'Enter your individual one-time access code, assign 3 Stars (1st preference), 2 Stars (2nd preference), and 1 Star (3rd preference) to three different participants, then review and confirm your submission.',
  voting_status text NOT NULL DEFAULT 'draft' CHECK (voting_status IN ('draft', 'open', 'paused', 'closed')),
  voting_start_at timestamptz,
  voting_end_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ballots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  voter_id uuid REFERENCES public.voters(id) ON DELETE SET NULL,
  access_code_id uuid REFERENCES public.voting_access_codes(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'accepted' CHECK (status IN ('accepted', 'rejected', 'pending_review')),
  attempt_type text NOT NULL DEFAULT 'valid' CHECK (attempt_type IN (
    'valid', 'invalid_code', 'revoked_code', 'expired_code', 'used_code',
    'duplicate_submission', 'self_vote', 'duplicate_nominee', 'incomplete_ballot',
    'inactive_nominee', 'voting_closed', 'rate_limited', 'other'
  )),
  validation_reason text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  ip_hash text,
  user_agent text,
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ballots_one_accepted_per_voter ON public.ballots (voter_id) WHERE status = 'accepted';
CREATE UNIQUE INDEX IF NOT EXISTS idx_ballots_one_accepted_per_code ON public.ballots (access_code_id) WHERE status = 'accepted';
CREATE INDEX IF NOT EXISTS idx_ballots_status_submitted ON public.ballots (status, submitted_at DESC);

CREATE TABLE IF NOT EXISTS public.ballot_selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ballot_id uuid NOT NULL REFERENCES public.ballots(id) ON DELETE CASCADE,
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE RESTRICT,
  stars integer NOT NULL CHECK (stars IN (1, 2, 3)),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ballot_id, stars),
  UNIQUE (ballot_id, participant_id)
);

CREATE INDEX IF NOT EXISTS idx_ballot_selections_participant ON public.ballot_selections (participant_id, stars);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text,
  event_type text NOT NULL,
  entity_type text,
  entity_id uuid,
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'security')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_event_type ON public.admin_audit_logs (event_type, created_at DESC);

CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 1,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz
);
