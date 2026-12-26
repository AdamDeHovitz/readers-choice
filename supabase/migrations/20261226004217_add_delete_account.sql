-- Let people delete their own account, from the app and the website.
--
-- Purely additive: one new function that nothing calls yet, so it is safe to
-- apply before the code that uses it deploys.
--
-- What happens to a person's data:
--   Deleted, by existing foreign keys: memberships, votes, ballots, rankings,
--     theme votes, join requests, libraries, calendar links, app sessions and
--     connected apps.
--   Kept without their name, by existing foreign keys: the books they
--     nominated, the themes they suggested, and the clubs they created.
--   Erased here: the notes they wrote on nominations.
--   Clubs where they're the only admin pass to the member who joined first.
--     Clubs with no other members are deleted.

-- Does nothing if the account is already gone, so a retry succeeds.
CREATE FUNCTION public.delete_account(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_club_id uuid;
BEGIN
  -- Hold the account row first: nobody can add them to a club (a foreign key
  -- check on this row) between the loop below and the delete.
  PERFORM 1 FROM users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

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

  -- These run before the delete, which clears who added what.
  UPDATE book_options
     SET nomination_note = NULL
   WHERE added_by = p_user_id
     AND nomination_note IS NOT NULL;

  -- A starter theme they made their own would turn back into a starter, and
  -- could leave the club's list. Keep it as the club's.
  UPDATE themes
     SET starter_key = NULL
   WHERE submitted_by = p_user_id
     AND starter_key IS NOT NULL;

  DELETE FROM users WHERE id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_account(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_account(uuid) TO service_role;
