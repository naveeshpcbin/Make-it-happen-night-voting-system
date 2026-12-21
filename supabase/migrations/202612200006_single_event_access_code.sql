-- Mirror of applied remote migration: single_event_access_code
ALTER TABLE public.voting_access_codes
  ALTER COLUMN voter_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS code_scope text NOT NULL DEFAULT 'event' CHECK (code_scope IN ('event', 'voter'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_voting_access_codes_one_active_event
  ON public.voting_access_codes (code_scope)
  WHERE code_scope = 'event' AND status = 'active';

DROP INDEX IF EXISTS public.idx_ballots_one_accepted_per_code;

ALTER TABLE public.ballots
  ADD COLUMN IF NOT EXISTS device_token_hash text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_ballots_one_accepted_per_device_code
  ON public.ballots (access_code_id, device_token_hash)
  WHERE status = 'accepted' AND device_token_hash IS NOT NULL;

ALTER TABLE public.voting_access_codes
  DROP CONSTRAINT IF EXISTS voting_access_codes_code_hash_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_voting_access_codes_active_hash
  ON public.voting_access_codes (code_hash)
  WHERE status = 'active';
