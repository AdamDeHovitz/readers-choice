-- Reminders: what each club sends, what was sent already, and receipts to ask
-- Expo about. The job that sends them is set up by hand, in production only:
-- supabase/reminders-cron.sql.
--
-- Additive for deployed code: columns with defaults, new tables, a function.

-- What a club's admins can turn off for its members.
ALTER TABLE public.book_clubs
  ADD COLUMN notify_nominations boolean NOT NULL DEFAULT true,
  ADD COLUMN notify_voting boolean NOT NULL DEFAULT true,
  ADD COLUMN notify_meetings boolean NOT NULL DEFAULT true;

-- One row per reminder a person was sent, written just before sending. The
-- key makes each go out once, even when two runs overlap. A moved deadline or
-- meeting is a new target, so it's reminded about again.
CREATE TABLE public.sent_reminders (
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  meeting_id uuid NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (char_length(kind) <= 50),
  -- The deadline or meeting date it's about.
  target timestamptz NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (meeting_id, kind, target, user_id)
);
CREATE INDEX idx_sent_reminders_user_id ON public.sent_reminders (user_id);

-- Messages Expo took, until it says whether they arrived. Kept a day at most.
CREATE TABLE public.push_receipts (
  id text PRIMARY KEY CHECK (char_length(id) <= 200),
  token text NOT NULL CHECK (char_length(token) <= 200),
  sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_push_receipts_sent_at ON public.push_receipts (sent_at);

ALTER TABLE public.sent_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sent_reminders, public.push_receipts
  FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.sent_reminders, public.push_receipts TO service_role;

-- Where people are, by the phone each used last. Leaves out people without one.
CREATE FUNCTION public.latest_time_zones(p_user_ids uuid[])
RETURNS TABLE (user_id uuid, time_zone text)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT DISTINCT ON (s.user_id) s.user_id, d.time_zone
    FROM push_devices d
    JOIN mobile_sessions s ON s.id = d.session_id
   WHERE s.user_id = ANY (p_user_ids)
   ORDER BY s.user_id, d.last_active_at DESC;
$$;

REVOKE ALL ON FUNCTION public.latest_time_zones(uuid[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.latest_time_zones(uuid[]) TO service_role;
