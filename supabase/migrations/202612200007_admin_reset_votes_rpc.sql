CREATE OR REPLACE FUNCTION public.admin_reset_all_votes()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_email text;
  v_deleted_ballots integer := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT email INTO v_actor_email FROM public.admin_users WHERE user_id = auth.uid();

  SELECT COUNT(*) INTO v_deleted_ballots FROM public.ballots;

  DELETE FROM public.ballot_selections WHERE id IS NOT NULL;
  DELETE FROM public.ballots WHERE id IS NOT NULL;
  DELETE FROM public.rate_limit_buckets WHERE bucket_key IS NOT NULL;

  UPDATE public.voters
  SET has_voted = false,
      voted_at = NULL
  WHERE id IS NOT NULL;

  UPDATE public.event_settings
  SET voting_status = 'open',
      updated_at = now()
  WHERE singleton_key = true;

  INSERT INTO public.admin_audit_logs (
    actor_user_id,
    actor_email,
    event_type,
    entity_type,
    severity,
    details
  )
  VALUES (
    auth.uid(),
    v_actor_email,
    'votes_cleared_reset_to_scratch',
    'ballot',
    'security',
    jsonb_build_object(
      'cleared_ballots', v_deleted_ballots,
      'voting_status_set', 'open'
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'cleared_ballots', v_deleted_ballots,
    'voting_status', 'open'
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_reset_all_votes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_all_votes() TO authenticated;
