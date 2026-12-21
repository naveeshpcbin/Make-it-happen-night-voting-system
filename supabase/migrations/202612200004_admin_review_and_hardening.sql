-- Mirror of applied remote RPCs and privilege hardening
-- (See remote migrations rls_and_rpcs, admin_review_rpc, and harden_function_privileges)
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.verify_accepted_ballot_integrity() SECURITY DEFINER SET search_path = public;
ALTER FUNCTION public.verify_accepted_ballot_row_integrity() SECURITY DEFINER SET search_path = public;
