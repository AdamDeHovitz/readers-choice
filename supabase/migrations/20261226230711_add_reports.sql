-- Reports of content or people that break the community rules.
--
-- Purely additive: a new table and column that no deployed code reads, so it is
-- safe to apply before the code that uses them deploys.

CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- What was reported. target_id isn't a foreign key: it points at a different
  -- table for each kind, and the report outlives what it's about.
  kind text NOT NULL
    CHECK (kind IN ('club', 'theme', 'nomination', 'meeting', 'person')),
  target_id uuid NOT NULL,
  -- The text as it was when reported, since its author can edit it.
  content text NOT NULL,
  reason text NOT NULL
    CHECK (reason IN ('hate', 'harassment', 'sexual', 'spam', 'other')),
  details text CHECK (char_length(details) <= 1000),
  -- The people and club involved. A report stays when they go.
  reporter_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reported_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  book_club_id uuid REFERENCES public.book_clubs(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  resolved_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  resolution text CHECK (resolution IN ('dismissed', 'removed')),
  CHECK ((resolved_at IS NULL) = (resolution IS NULL))
);

-- Reporting the same thing again while it waits updates the first report.
CREATE UNIQUE INDEX reports_open_once_idx
  ON public.reports (reporter_id, kind, target_id)
  WHERE resolved_at IS NULL;
CREATE INDEX reports_open_idx
  ON public.reports (created_at) WHERE resolved_at IS NULL;
CREATE INDEX reports_reported_user_id_idx ON public.reports (reported_user_id);
CREATE INDEX reports_book_club_id_idx ON public.reports (book_club_id);
CREATE INDEX reports_resolved_by_idx ON public.reports (resolved_by);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reports FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reports TO service_role;

-- A super admin took away the name and picture. Without this, the next Google
-- sign-in would bring them back.
ALTER TABLE public.users ADD COLUMN profile_removed_at timestamptz;

-- Deleting your account erases your name and your notes, so the copies in
-- reports go too. Themes and clubs outlive their author, and so do reports
-- of those.
CREATE FUNCTION public.delete_reports_about_user()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  DELETE FROM reports
   WHERE reported_user_id = OLD.id
     AND kind IN ('person', 'nomination');
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_reports_about_user()
  FROM anon, authenticated, PUBLIC;

CREATE TRIGGER delete_reports_about_user
  BEFORE DELETE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.delete_reports_about_user();
