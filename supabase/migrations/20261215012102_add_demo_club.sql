-- The demo club: one club of sample data that visitors can look around
-- without an account (/demo). The app rebuilds it every day from
-- apps/web/server/demo/ through replace_demo_club below.
--
-- Purely additive: two columns defaulting to false and a new function, so it
-- is safe to apply before the code that uses it deploys.

-- Demo accounts: the shared visitor account and the sample members. The app
-- refuses every write from them (apps/web/server/demo/guard.ts). None has a
-- password or Google id, and their emails use the reserved .invalid domain,
-- so the only way in is the demo sign-in, which only ever signs in the visitor.
ALTER TABLE public.users
  ADD COLUMN is_demo BOOLEAN NOT NULL DEFAULT false;

-- The club replace_demo_club may wipe and rebuild. Nothing else is ever
-- touched by it.
ALTER TABLE public.book_clubs
  ADD COLUMN is_demo BOOLEAN NOT NULL DEFAULT false;

-- Replace the demo club's contents with p_data in one transaction: delete the
-- club (its rows cascade), then insert everything again under the same ids.
-- Accounts and books are upserted, never deleted.
--
-- Refuses (demo_conflict) to overwrite a club, account or book that isn't
-- demo data, so a bad payload can't clobber real rows.
--
-- p_data keys and their columns:
--   club              {id, name, description, created_by}
--   users             [{id, email, name}]
--   books             [{id, external_id, title, author, description,
--                       page_count, published_year, cover_url}]
--   members           [{user_id, is_admin}]
--   themes            [{id, name, description, submitted_by}]
--   theme_votes       [{theme_id, user_id}]
--   meetings          [{id, meeting_date, nomination_deadline, voting_deadline,
--                       theme_id, is_finalized, finalized_at, finalized_by,
--                       selected_book_id, details, tally_rules}]
--   book_options      [{id, meeting_id, book_id, added_by, nomination_note}]
--   voting_preferences [{meeting_id, user_id, voting_method}]
--   votes             [{book_option_id, user_id}]
--   ranked_votes      [{meeting_id, user_id, book_option_id, rank}]
--   personal_rankings [{user_id, book_id, year, rank}]
CREATE FUNCTION public.replace_demo_club(p_data JSONB)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_club_id UUID := (p_data->'club'->>'id')::uuid;
BEGIN
  -- Two refreshes at once would interleave their deletes and inserts.
  PERFORM pg_advisory_xact_lock(hashtext('replace_demo_club'));

  IF EXISTS (
    SELECT 1 FROM book_clubs WHERE id = v_club_id AND NOT is_demo
  ) THEN
    RAISE EXCEPTION 'demo_conflict: club % is not a demo club', v_club_id;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_data->'users') AS u(id uuid)
    JOIN users ON users.id = u.id
    WHERE NOT users.is_demo
  ) THEN
    RAISE EXCEPTION 'demo_conflict: an account in the payload is not a demo account';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_data->'users') AS u(id uuid, email text)
    JOIN users ON lower(users.email) = lower(u.email) AND users.id <> u.id
  ) THEN
    RAISE EXCEPTION 'demo_conflict: an email in the payload belongs to another account';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_data->'books') AS b(id uuid)
    JOIN books ON books.id = b.id
    WHERE books.external_source IS DISTINCT FROM 'demo'
  ) THEN
    RAISE EXCEPTION 'demo_conflict: a book in the payload is not a demo book';
  END IF;

  INSERT INTO users (id, email, name, is_demo)
  SELECT u.id, u.email, u.name, true
  FROM jsonb_to_recordset(p_data->'users') AS u(id uuid, email text, name text)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name;

  INSERT INTO books (id, external_id, external_source, title, author,
                     description, page_count, published_year, cover_url)
  SELECT b.id, b.external_id, 'demo', b.title, b.author,
         b.description, b.page_count, b.published_year, b.cover_url
  FROM jsonb_to_recordset(p_data->'books') AS b(
    id uuid, external_id text, title text, author text, description text,
    page_count int, published_year int, cover_url text)
  ON CONFLICT (id) DO UPDATE SET
    external_id = EXCLUDED.external_id,
    title = EXCLUDED.title,
    author = EXCLUDED.author,
    description = EXCLUDED.description,
    page_count = EXCLUDED.page_count,
    published_year = EXCLUDED.published_year,
    cover_url = EXCLUDED.cover_url;

  -- Everything the club owns cascades.
  DELETE FROM book_clubs WHERE id = v_club_id;

  INSERT INTO book_clubs (id, name, description, created_by, join_policy, is_demo)
  SELECT c.id, c.name, c.description, c.created_by, 'invite_only', true
  FROM jsonb_to_record(p_data->'club') AS c(
    id uuid, name text, description text, created_by uuid);

  INSERT INTO members (book_club_id, user_id, is_admin)
  SELECT v_club_id, m.user_id, m.is_admin
  FROM jsonb_to_recordset(p_data->'members') AS m(user_id uuid, is_admin boolean);

  INSERT INTO themes (id, book_club_id, name, description, submitted_by)
  SELECT t.id, v_club_id, t.name, t.description, t.submitted_by
  FROM jsonb_to_recordset(p_data->'themes') AS t(
    id uuid, name text, description text, submitted_by uuid);

  INSERT INTO theme_votes (theme_id, user_id)
  SELECT tv.theme_id, tv.user_id
  FROM jsonb_to_recordset(p_data->'theme_votes') AS tv(theme_id uuid, user_id uuid);

  INSERT INTO meetings (id, book_club_id, meeting_date, nomination_deadline,
                        voting_deadline, theme_id, is_finalized, finalized_at,
                        finalized_by, selected_book_id, details, tally_rules)
  SELECT m.id, v_club_id, m.meeting_date, m.nomination_deadline,
         m.voting_deadline, m.theme_id, m.is_finalized, m.finalized_at,
         m.finalized_by, m.selected_book_id, m.details, m.tally_rules
  FROM jsonb_to_recordset(p_data->'meetings') AS m(
    id uuid, meeting_date timestamptz, nomination_deadline timestamptz,
    voting_deadline timestamptz, theme_id uuid, is_finalized boolean,
    finalized_at timestamptz, finalized_by uuid, selected_book_id uuid,
    details text, tally_rules smallint);

  -- Nominations snapshot the book's description and length, as the app does.
  INSERT INTO book_options (id, meeting_id, book_id, added_by, nomination_note,
                            description_override, page_count_override)
  SELECT o.id, o.meeting_id, o.book_id, o.added_by, o.nomination_note,
         books.description, books.page_count
  FROM jsonb_to_recordset(p_data->'book_options') AS o(
    id uuid, meeting_id uuid, book_id uuid, added_by uuid, nomination_note text)
  JOIN books ON books.id = o.book_id;

  INSERT INTO meeting_voting_preferences (meeting_id, user_id, voting_method)
  SELECT p.meeting_id, p.user_id, p.voting_method
  FROM jsonb_to_recordset(p_data->'voting_preferences') AS p(
    meeting_id uuid, user_id uuid, voting_method text);

  INSERT INTO votes (book_option_id, user_id)
  SELECT v.book_option_id, v.user_id
  FROM jsonb_to_recordset(p_data->'votes') AS v(book_option_id uuid, user_id uuid);

  INSERT INTO meeting_ranked_votes (meeting_id, user_id, book_option_id, rank)
  SELECT r.meeting_id, r.user_id, r.book_option_id, r.rank
  FROM jsonb_to_recordset(p_data->'ranked_votes') AS r(
    meeting_id uuid, user_id uuid, book_option_id uuid, rank int);

  INSERT INTO personal_rankings (user_id, book_club_id, book_id, year, rank)
  SELECT pr.user_id, v_club_id, pr.book_id, pr.year, pr.rank
  FROM jsonb_to_recordset(p_data->'personal_rankings') AS pr(
    user_id uuid, book_id uuid, year int, rank int);
END;
$$;

REVOKE ALL ON FUNCTION public.replace_demo_club(JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_demo_club(JSONB) TO service_role;
