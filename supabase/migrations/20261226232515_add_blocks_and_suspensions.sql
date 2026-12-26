-- Blocking someone (one person stops seeing what another writes) and
-- suspending an account (a super admin shuts someone out).
--
-- Additive for deployed code: a new table, a nullable column, new functions,
-- and triggers that only refuse suspended accounts, of which there are none.
-- delete_account does what it did before.

CREATE TABLE public.user_blocks (
  blocker_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX user_blocks_blocked_id_idx ON public.user_blocks (blocked_id);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_blocks FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_blocks TO service_role;

ALTER TABLE public.users ADD COLUMN suspended_at timestamptz;

-- Take someone out of every club: a club where they're the only admin passes
-- to the member who joined first, and an empty club is deleted. Erases their
-- nomination notes. The caller holds their users row.
CREATE FUNCTION public.withdraw_from_clubs(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_club_id uuid;
BEGIN
  FOR v_club_id IN
    SELECT book_club_id FROM members
     WHERE user_id = p_user_id
     ORDER BY book_club_id
  LOOP
    -- The lock every other admin change takes (set_member_admin,
    -- remove_club_member), so the admins can't change under us.
    PERFORM 1 FROM book_clubs WHERE id = v_club_id FOR UPDATE;

    -- They may have been removed while we waited for it.
    DELETE FROM members
     WHERE book_club_id = v_club_id
       AND user_id = p_user_id;
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM members WHERE book_club_id = v_club_id) THEN
      DELETE FROM book_clubs WHERE id = v_club_id;
    ELSIF NOT EXISTS (
      SELECT 1 FROM members WHERE book_club_id = v_club_id AND is_admin
    ) THEN
      UPDATE members
         SET is_admin = true
       WHERE id = (
         SELECT id FROM members
          WHERE book_club_id = v_club_id
          ORDER BY joined_at NULLS LAST, id
          LIMIT 1
       );
    END IF;
  END LOOP;

  UPDATE book_options
     SET nomination_note = NULL
   WHERE added_by = p_user_id
     AND nomination_note IS NOT NULL;
END;
$$;

-- Does nothing if the account is already gone, so a retry succeeds.
CREATE OR REPLACE FUNCTION public.delete_account(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Hold the account row first: nobody can add them to a club (a foreign key
  -- check on this row) between leaving their clubs and the delete.
  PERFORM 1 FROM users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  PERFORM withdraw_from_clubs(p_user_id);

  -- Before the delete, which clears who added what. A starter theme they made
  -- their own would turn back into a starter, and could leave the club's
  -- list. Keep it as the club's.
  UPDATE themes
     SET starter_key = NULL
   WHERE submitted_by = p_user_id
     AND starter_key IS NOT NULL;

  DELETE FROM users WHERE id = p_user_id;
END;
$$;

-- Shut someone out: out of their clubs, and signed out of the app and of
-- connected apps. They keep an empty account, which they can still delete.
CREATE FUNCTION public.suspend_account(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  PERFORM 1 FROM users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'account_not_found';
  END IF;
  IF EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND is_super_admin) THEN
    RAISE EXCEPTION 'cannot_suspend_super_admin';
  END IF;

  UPDATE users SET suspended_at = now() WHERE id = p_user_id;
  -- Invite links don't expire, and nothing stops a new account using one they
  -- kept. An admin can make a new link.
  UPDATE invite_links SET is_active = false
   WHERE is_active
     AND book_club_id IN (
       SELECT book_club_id FROM members WHERE user_id = p_user_id
     );
  PERFORM withdraw_from_clubs(p_user_id);
  DELETE FROM join_requests WHERE user_id = p_user_id;
  UPDATE mobile_sessions SET revoked_at = now()
   WHERE user_id = p_user_id AND revoked_at IS NULL;
  UPDATE oauth_grants SET revoked_at = now()
   WHERE user_id = p_user_id AND revoked_at IS NULL;
END;
$$;

-- Every way into a club or an app session ends in one of these inserts, so
-- refusing here covers all of them, whatever client is asking.
CREATE FUNCTION public.refuse_suspended_account()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_suspended_at timestamptz;
BEGIN
  -- The lock waits for a suspension in progress, then sees its result.
  SELECT suspended_at INTO v_suspended_at
    FROM users WHERE id = NEW.user_id FOR KEY SHARE;
  IF v_suspended_at IS NOT NULL THEN
    RAISE EXCEPTION 'account_suspended';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER refuse_suspended_account BEFORE INSERT ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.refuse_suspended_account();
CREATE TRIGGER refuse_suspended_account BEFORE INSERT ON public.join_requests
  FOR EACH ROW EXECUTE FUNCTION public.refuse_suspended_account();
CREATE TRIGGER refuse_suspended_account BEFORE INSERT ON public.mobile_sessions
  FOR EACH ROW EXECUTE FUNCTION public.refuse_suspended_account();
CREATE TRIGGER refuse_suspended_account BEFORE INSERT ON public.oauth_grants
  FOR EACH ROW EXECUTE FUNCTION public.refuse_suspended_account();

REVOKE ALL ON FUNCTION public.withdraw_from_clubs(uuid),
  public.suspend_account(uuid), public.refuse_suspended_account()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_from_clubs(uuid),
  public.suspend_account(uuid) TO service_role;
