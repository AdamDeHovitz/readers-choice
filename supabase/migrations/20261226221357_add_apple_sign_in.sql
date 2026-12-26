-- Sign in with Apple, on the website and in the app.
--
-- Purely additive: a nullable column and a new table that no deployed code
-- reads, so it is safe to apply before the code that uses them deploys.

-- Apple's id for the person. The same on the website and in the app.
ALTER TABLE public.users ADD COLUMN apple_id text UNIQUE;

-- What we need to end the link with Apple when someone deletes their account,
-- which Apple requires. The website and the app are different clients to
-- Apple, so a person can have one token for each.
CREATE TABLE public.apple_tokens (
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  refresh_token text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, client_id)
);

ALTER TABLE public.apple_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.apple_tokens FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.apple_tokens TO service_role;
