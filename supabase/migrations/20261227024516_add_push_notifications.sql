-- Push notifications: which phones to reach, and what each person turned off.
--
-- Additive for deployed code: new tables and functions nothing uses yet, and
-- a trigger on mobile_sessions that only deletes from one of the new tables.

-- One phone per app session. It goes when the session does, so signing out,
-- being suspended or deleting the account stops notifications.
CREATE TABLE public.push_devices (
  session_id uuid PRIMARY KEY
    REFERENCES public.mobile_sessions(id) ON DELETE CASCADE,
  -- Expo's address for the app on this phone. Whoever signed in last has it.
  token text NOT NULL UNIQUE CHECK (char_length(token) <= 200),
  -- Where the phone is, to write dates in its time ("America/New_York").
  -- Null if the app didn't say, or said something we don't know.
  time_zone text CHECK (char_length(time_zone) <= 100),
  -- When the app was last opened. Someone's latest phone says where they are.
  last_active_at timestamptz NOT NULL DEFAULT now()
);

-- Everything is on until someone turns it off. The categories are
-- listed in packages/core/notifications.ts, so a new one needs no migration.
CREATE TABLE public.notification_opt_outs (
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (char_length(category) <= 50),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, category)
);

ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_opt_outs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_devices, public.notification_opt_outs
  FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.push_devices, public.notification_opt_outs TO service_role;

-- Every way a session ends sets revoked_at, whichever code does it.
CREATE FUNCTION public.forget_push_device()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  DELETE FROM push_devices WHERE session_id = NEW.id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER forget_push_device
  AFTER UPDATE OF revoked_at ON public.mobile_sessions
  FOR EACH ROW WHEN (NEW.revoked_at IS NOT NULL)
  EXECUTE FUNCTION public.forget_push_device();

-- Remember the phone behind a session, each time the app opens. Access tokens outlive a sign-out by up
-- to 15 minutes, so check the session itself. The lock makes a sign-out under
-- way finish first, or wait and then forget what this saves.
CREATE FUNCTION public.register_push_device(
  p_session_id uuid,
  p_user_id uuid,
  p_token text,
  p_time_zone text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  PERFORM 1 FROM mobile_sessions
    WHERE id = p_session_id AND user_id = p_user_id AND revoked_at IS NULL
    FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'session_ended';
  END IF;

  DELETE FROM push_devices
   WHERE token = p_token AND session_id <> p_session_id;
  INSERT INTO push_devices (session_id, token, time_zone)
  VALUES (p_session_id, p_token, p_time_zone)
  ON CONFLICT (session_id) DO UPDATE
    SET token = EXCLUDED.token,
        time_zone = EXCLUDED.time_zone,
        last_active_at = now();
END;
$$;

-- The phones to notify, out of the people something concerns. Leaves out
-- whoever did it, people who blocked them, people who turned this category off,
-- suspended and demo accounts, and sessions unused since p_active_since.
CREATE FUNCTION public.push_recipients(
  p_user_ids uuid[],
  p_category text,
  p_active_since timestamptz,
  p_actor_id uuid DEFAULT NULL
)
RETURNS TABLE (token text, time_zone text)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT d.token, d.time_zone
    FROM push_devices d
    JOIN mobile_sessions s ON s.id = d.session_id
    JOIN users u ON u.id = s.user_id
   WHERE u.id = ANY (p_user_ids)
     AND u.id IS DISTINCT FROM p_actor_id
     AND u.suspended_at IS NULL
     AND NOT u.is_demo
     AND s.revoked_at IS NULL
     AND s.last_used_at > p_active_since
     AND NOT EXISTS (
       SELECT 1 FROM notification_opt_outs o
        WHERE o.user_id = u.id AND o.category = p_category
     )
     AND NOT EXISTS (
       SELECT 1 FROM user_blocks b
        WHERE b.blocker_id = u.id AND b.blocked_id = p_actor_id
     );
$$;

REVOKE ALL ON FUNCTION public.forget_push_device(),
  public.register_push_device(uuid, uuid, text, text),
  public.push_recipients(uuid[], text, timestamptz, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.register_push_device(uuid, uuid, text, text),
  public.push_recipients(uuid[], text, timestamptz, uuid) TO service_role;
