-- Deletes credentials that stopped working a while ago, which otherwise pile up
-- forever (#103). Supabase Cron calls it daily: supabase/cleanup-cron.sql.
--
-- Additive for deployed code: a new function that nothing in the app calls.
--
-- "A while" is 30 days past the end of a session or grant, so there's a trace
-- if someone asks why they were signed out. The lifetimes are the app's:
-- IDLE_DAYS (apps/web/server/mobile-sessions.ts), GRANT_IDLE_DAYS and
-- GRANT_MAX_DAYS (apps/web/server/oauth/config.ts). Raise one there and this
-- must wait longer first, or it deletes credentials that still work.

CREATE FUNCTION public.delete_expired_credentials()
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_unused_clients text[];
BEGIN
  -- Codes live 5 minutes.
  DELETE FROM oauth_authorization_codes
   WHERE expires_at < now() - interval '1 day';

  DELETE FROM oauth_grants
   WHERE revoked_at < now() - interval '30 days'
      OR last_used_at < now() - interval '120 days'  -- 90 idle, then 30
      OR created_at < now() - interval '395 days';   -- 365 at most, then 30

  -- Takes the session's push_devices row along, which no longer gets anything:
  -- push_recipients skips sessions idle for 90 days, and revoking deletes it.
  DELETE FROM mobile_sessions
   WHERE revoked_at < now() - interval '30 days'
      OR last_used_at < now() - interval '120 days';

  -- Apps nobody approved, or whose every connection is deleted by now. Lock
  -- first, then look again: deleting a client deletes its codes and grants, so
  -- one approved between looking and deleting would be lost. An approval needs
  -- the row too, so SKIP LOCKED leaves out a client being approved right now.
  v_unused_clients := ARRAY(
    SELECT c.id FROM oauth_clients c
     WHERE greatest(c.created_at, c.metadata_fetched_at) < now() - interval '7 days'
       AND NOT EXISTS (SELECT 1 FROM oauth_grants g WHERE g.client_id = c.id)
       AND NOT EXISTS (
         SELECT 1 FROM oauth_authorization_codes a WHERE a.client_id = c.id
       )
       FOR UPDATE OF c SKIP LOCKED
  );
  DELETE FROM oauth_clients c
   WHERE c.id = ANY (v_unused_clients)
     AND NOT EXISTS (SELECT 1 FROM oauth_grants g WHERE g.client_id = c.id)
     AND NOT EXISTS (
       SELECT 1 FROM oauth_authorization_codes a WHERE a.client_id = c.id
     );

  -- The longest window is a day. consume_rate_limit does this too, but only
  -- about once in 100 calls.
  DELETE FROM rate_limits WHERE window_start < now() - interval '1 day';
END;
$$;

-- Only the cron job runs it, as the owner.
REVOKE ALL ON FUNCTION public.delete_expired_credentials()
  FROM PUBLIC, anon, authenticated, service_role;
