-- Year in review: a club's awards for a calendar year (UTC). The awards are
-- computed live from meetings, votes and rankings on every view
-- (packages/core/year-review/awards.ts); this table only holds what admins
-- chose: whether members can see the review, and per award whether it's
-- hidden, a custom title and a note. No row means a draft with defaults.
--
-- award_settings maps an award key to {"hidden": bool, "title": text|null,
-- "note": text|null}; a missing field means the default. The app validates
-- its shape when reading.
--
-- Purely additive: no existing tables or functions change, so this is safe to
-- apply before the code that uses it deploys.

CREATE TABLE public.year_reviews (
  book_club_id uuid NOT NULL REFERENCES public.book_clubs(id) ON DELETE CASCADE,
  year int NOT NULL CHECK (year BETWEEN 2000 AND 2200),
  published_at timestamptz,
  published_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  award_settings jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(award_settings) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (book_club_id, year)
);

-- Same model as every other table: RLS on, no policies, service role only.
ALTER TABLE public.year_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.year_reviews FROM anon, authenticated, PUBLIC;
GRANT ALL ON public.year_reviews TO service_role;

-- Merge the given fields into one award's settings, leaving every other
-- field and award alone, so two admins editing at once don't overwrite each
-- other.
CREATE FUNCTION public.set_year_review_award(
  p_book_club_id uuid,
  p_year int,
  p_award_key text,
  p_settings jsonb
)
RETURNS void
LANGUAGE sql
SET search_path = public
AS $$
  INSERT INTO public.year_reviews (book_club_id, year, award_settings)
  VALUES (p_book_club_id, p_year, jsonb_build_object(p_award_key, p_settings))
  ON CONFLICT (book_club_id, year) DO UPDATE
    SET award_settings = year_reviews.award_settings
          || jsonb_build_object(
               p_award_key,
               COALESCE(year_reviews.award_settings -> p_award_key, '{}'::jsonb)
                 || p_settings
             ),
        updated_at = now();
$$;

REVOKE ALL ON FUNCTION public.set_year_review_award(uuid, int, text, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_year_review_award(uuid, int, text, jsonb)
  TO service_role;
