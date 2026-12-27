-- Email verification for new password accounts, and password reset.
--
-- Additive for deployed code: a column that defaults to "nothing to verify",
-- a new table and new functions, and a trigger that only refuses accounts
-- marked unverified, which only the new code creates.

-- True from sign-up with a password until the person opens our email. Google
-- and Apple vouch for the address, and accounts from before this are exempt.
ALTER TABLE public.users
  ADD COLUMN email_unverified boolean NOT NULL DEFAULT false;

-- Website sessions started before this are over. Null: none were ended.
ALTER TABLE public.users ADD COLUMN sessions_valid_after timestamptz;

-- The links we email. Only a hash of each token is stored.
CREATE TABLE public.email_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_tokens_user_id_idx ON public.email_tokens (user_id);
CREATE INDEX email_tokens_expires_at_idx ON public.email_tokens (expires_at);

ALTER TABLE public.email_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_tokens FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_tokens TO service_role;

-- False if the link is unknown or expired. The token stays until it expires,
-- so opening the link twice works.
CREATE FUNCTION public.verify_email(p_token_hash text)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE users SET email_unverified = false
   WHERE id = (
     SELECT user_id FROM email_tokens
      WHERE token_hash = p_token_hash
        AND purpose = 'verify_email'
        AND expires_at > now()
   );
  RETURN FOUND;
END;
$$;

-- Sets the password, and signs the account out of the website, the app and
-- connected apps, in case someone else had the old one. Works once: false if the link is
-- unknown, used or expired. Opening it also proves the address is theirs.
CREATE FUNCTION public.reset_password(p_token_hash text, p_password_hash text)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  -- Of two requests with one token, the second waits here and finds nothing.
  DELETE FROM email_tokens
   WHERE token_hash = p_token_hash
     AND purpose = 'reset_password'
     AND expires_at > now()
  RETURNING user_id INTO v_user_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE users
     SET password_hash = p_password_hash,
         email_unverified = false,
         sessions_valid_after = now()
   WHERE id = v_user_id;
  DELETE FROM email_tokens WHERE user_id = v_user_id;
  UPDATE mobile_sessions SET revoked_at = now()
   WHERE user_id = v_user_id AND revoked_at IS NULL;
  UPDATE oauth_grants SET revoked_at = now()
   WHERE user_id = v_user_id AND revoked_at IS NULL;
  -- An approval still on its way to an app would start a new connection.
  DELETE FROM oauth_authorization_codes WHERE user_id = v_user_id;
  RETURN true;
END;
$$;

-- Every way into a club ends in one of these inserts, creating one included.
CREATE FUNCTION public.refuse_unverified_account()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM users WHERE id = NEW.user_id AND email_unverified
  ) THEN
    RAISE EXCEPTION 'email_unverified';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER refuse_unverified_account BEFORE INSERT ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.refuse_unverified_account();
CREATE TRIGGER refuse_unverified_account BEFORE INSERT ON public.join_requests
  FOR EACH ROW EXECUTE FUNCTION public.refuse_unverified_account();

REVOKE ALL ON FUNCTION public.verify_email(text),
  public.reset_password(text, text), public.refuse_unverified_account()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_email(text),
  public.reset_password(text, text) TO service_role;
