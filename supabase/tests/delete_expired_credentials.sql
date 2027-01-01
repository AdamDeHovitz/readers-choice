-- What the daily cleanup deletes, and above all what it leaves. `npm run
-- test:db` runs this against the local database, and rolls it back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;
SELECT plan(7);

INSERT INTO users (id, email, name) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'ann@cleanup.test', 'Ann');

CREATE FUNCTION pg_temp.ann() RETURNS uuid LANGUAGE sql AS
  $$ SELECT 'a0000000-0000-4000-8000-000000000001'::uuid $$;
CREATE FUNCTION pg_temp.hash(name text) RETURNS text LANGUAGE sql AS
  $$ SELECT encode(sha256(('cleanup-' || name)::bytea), 'hex') $$;
CREATE FUNCTION pg_temp.ago(days numeric) RETURNS timestamptz LANGUAGE sql AS
  $$ SELECT now() - days * interval '1 day' $$;
CREATE FUNCTION pg_temp.client(name text, created numeric, fetched numeric DEFAULT NULL)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO oauth_clients (id, kind, client_name, redirect_uris, created_at, metadata_fetched_at)
  VALUES (name, CASE WHEN fetched IS NULL THEN 'registered' ELSE 'metadata_document' END,
          name, '{https://app.test/cb}', pg_temp.ago(created), pg_temp.ago(fetched))
$$;
CREATE FUNCTION pg_temp.code(name text, client text, expired numeric)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO oauth_authorization_codes
    (code_hash, client_id, user_id, redirect_uri, code_challenge, scope, resource, expires_at)
  VALUES (pg_temp.hash(name), client, pg_temp.ann(), 'https://app.test/cb',
          repeat('x', 43), 'read', 'https://rc.test/api/mcp', pg_temp.ago(expired))
$$;
-- Named by device_name for sessions and redirect_uri for grants.
CREATE FUNCTION pg_temp.session(name text, used numeric, revoked numeric DEFAULT NULL)
RETURNS void LANGUAGE sql AS $$
  WITH s AS (
    INSERT INTO mobile_sessions
      (user_id, refresh_token_hash, device_name, created_at, last_used_at, revoked_at)
    VALUES (pg_temp.ann(), pg_temp.hash(name), name, pg_temp.ago(500),
            pg_temp.ago(used), pg_temp.ago(revoked))
    RETURNING id
  )
  INSERT INTO push_devices (session_id, token) SELECT id, name FROM s
$$;
CREATE FUNCTION pg_temp.grant_(name text, client text, created numeric, used numeric, revoked numeric DEFAULT NULL)
RETURNS void LANGUAGE sql AS $$
  INSERT INTO oauth_grants
    (user_id, client_id, scope, resource, redirect_uri, refresh_token_hash,
     created_at, last_used_at, revoked_at)
  VALUES (pg_temp.ann(), client, 'read', 'https://rc.test/api/mcp', name,
          pg_temp.hash(name), pg_temp.ago(created), pg_temp.ago(used), pg_temp.ago(revoked))
$$;

SELECT pg_temp.session('in use', 0), pg_temp.session('idle 89', 89),
       pg_temp.session('idle 119', 119), pg_temp.session('idle 121', 121),
       pg_temp.session('revoked 29', 29, 29), pg_temp.session('revoked 31', 31, 31);

SELECT pg_temp.client('connected', 400), pg_temp.client('ended', 400),
       pg_temp.client('new', 6), pg_temp.client('unused', 8),
       pg_temp.client('approving', 8),
       pg_temp.client('document', 400, 1), pg_temp.client('old document', 400, 8);
SELECT pg_temp.grant_('in use', 'connected', 364, 0),
       pg_temp.grant_('idle 89', 'connected', 89, 89),
       pg_temp.grant_('idle 121', 'connected', 121, 121),
       pg_temp.grant_('age 394', 'connected', 394, 0),
       pg_temp.grant_('age 396', 'connected', 396, 0),
       pg_temp.grant_('revoked 29', 'connected', 29, 29, 29),
       pg_temp.grant_('revoked 31', 'ended', 31, 31, 31);
SELECT pg_temp.code('live', 'approving', -0.003), pg_temp.code('just used', 'connected', 0.9),
       pg_temp.code('old', 'unused', 1.1);

INSERT INTO rate_limits (key, window_start, count) VALUES
  ('cleanup-test:today', pg_temp.ago(0.9), 1),
  ('cleanup-test:old', pg_temp.ago(1.1), 1);

SELECT delete_expired_credentials();

SELECT results_eq(
  $$ SELECT device_name FROM mobile_sessions WHERE user_id = pg_temp.ann() ORDER BY 1 $$,
  ARRAY['idle 119', 'idle 89', 'in use', 'revoked 29'],
  'sessions go 30 days after they end');
SELECT results_eq(
  $$ SELECT d.token FROM push_devices d JOIN mobile_sessions s ON s.id = d.session_id
      WHERE s.user_id = pg_temp.ann() ORDER BY 1 $$,
  ARRAY['idle 119', 'idle 89', 'in use', 'revoked 29'],
  'a phone stays as long as its session');
SELECT results_eq(
  $$ SELECT redirect_uri FROM oauth_grants WHERE user_id = pg_temp.ann() ORDER BY 1 $$,
  ARRAY['age 394', 'idle 89', 'in use', 'revoked 29'],
  'so do grants');
SELECT results_eq(
  $$ SELECT code_hash FROM oauth_authorization_codes WHERE user_id = pg_temp.ann() ORDER BY 1 $$,
  $$ SELECT unnest(ARRAY[pg_temp.hash('live'), pg_temp.hash('just used')]) ORDER BY 1 $$,
  'codes go a day after they expire');
SELECT results_eq(
  $$ SELECT id FROM oauth_clients WHERE redirect_uris = '{https://app.test/cb}' ORDER BY 1 $$,
  ARRAY['approving', 'connected', 'document', 'new'],
  'clients go once a week old with no grant or code');
SELECT results_eq(
  $$ SELECT key FROM rate_limits WHERE key LIKE 'cleanup-test:%' $$,
  ARRAY['cleanup-test:today'],
  'rate limits go after a day');
SELECT ok(
  NOT has_function_privilege('service_role', 'delete_expired_credentials()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'delete_expired_credentials()', 'EXECUTE'),
  'the API can''t call it');

SELECT * FROM finish();
ROLLBACK;
