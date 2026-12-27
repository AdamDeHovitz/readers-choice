-- Who gets a notification, and which phone is whose. `npm run test:db` runs
-- this against the local database, and rolls it back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;
SELECT plan(15);

-- Two readers and an admin with a phone each: tokens "ann", "ben" and "cat".
INSERT INTO users (id, email, name) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'ann@push.test', 'Ann'),
  ('a0000000-0000-4000-8000-000000000002', 'ben@push.test', 'Ben'),
  ('a0000000-0000-4000-8000-000000000003', 'cat@push.test', 'Cat');

CREATE FUNCTION pg_temp.id(n int) RETURNS uuid LANGUAGE sql AS
  $$ SELECT ('a0000000-0000-4000-8000-00000000000' || n)::uuid $$;
CREATE FUNCTION pg_temp.session(n int, person int) RETURNS void LANGUAGE sql AS
  $$ INSERT INTO mobile_sessions (id, user_id, refresh_token_hash)
     VALUES (pg_temp.id(n), pg_temp.id(person), encode(sha256(('push-test-' || n)::bytea), 'hex')) $$;
CREATE FUNCTION pg_temp.recipients(actor uuid DEFAULT NULL, since interval DEFAULT '1 day')
RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(token, ' ' ORDER BY token), '')
    FROM push_recipients(
      ARRAY[pg_temp.id(1), pg_temp.id(2), pg_temp.id(3)],
      'voting', now() - since, actor)
$$;

SELECT pg_temp.session(1, 1), pg_temp.session(2, 2), pg_temp.session(3, 3);
SELECT register_push_device(pg_temp.id(1), pg_temp.id(1), 'ann', 'America/New_York');
SELECT register_push_device(pg_temp.id(2), pg_temp.id(2), 'ben', 'Europe/Paris');
SELECT register_push_device(pg_temp.id(3), pg_temp.id(3), 'cat');

SELECT is(pg_temp.recipients(), 'ann ben cat', 'everyone with a phone');
SELECT is(pg_temp.recipients(pg_temp.id(1)), 'ben cat', 'not whoever did it');

INSERT INTO user_blocks (blocker_id, blocked_id) VALUES (pg_temp.id(2), pg_temp.id(1));
SELECT is(pg_temp.recipients(pg_temp.id(1)), 'cat', 'not someone who blocked them');
SELECT is(pg_temp.recipients(pg_temp.id(2)), 'ann cat', 'but someone they blocked, yes');
SELECT is(pg_temp.recipients(), 'ann ben cat', 'a block says nothing about a reminder');

INSERT INTO notification_opt_outs (user_id, category) VALUES
  (pg_temp.id(1), 'voting'), (pg_temp.id(2), 'nominations');
SELECT is(pg_temp.recipients(), 'ben cat', 'not who turned this category off');
DELETE FROM notification_opt_outs;

UPDATE users SET suspended_at = now() WHERE id = pg_temp.id(1);
SELECT is(pg_temp.recipients(), 'ben cat', 'not a suspended account');
UPDATE users SET suspended_at = NULL, is_demo = true WHERE id = pg_temp.id(1);
SELECT is(pg_temp.recipients(), 'ben cat', 'not a demo account');
UPDATE users SET is_demo = false WHERE id = pg_temp.id(1);

UPDATE mobile_sessions SET last_used_at = now() - interval '2 days' WHERE id = pg_temp.id(1);
SELECT is(pg_temp.recipients(), 'ben cat', 'not a session gone idle');
SELECT is(pg_temp.recipients(since => '3 days'), 'ann ben cat', 'idle is up to the caller');

-- Ben signs in on Ann's phone.
SELECT pg_temp.session(4, 2);
SELECT register_push_device(pg_temp.id(4), pg_temp.id(2), 'ann', 'Asia/Tokyo');
SELECT results_eq(
  $$ SELECT session_id FROM push_devices WHERE token = 'ann' $$,
  $$ SELECT pg_temp.id(4) $$,
  'a phone belongs to whoever signed in last');

UPDATE push_devices SET last_active_at = now() - interval '1 hour' WHERE token = 'ben';
SELECT results_eq(
  $$ SELECT user_id, time_zone FROM latest_time_zones(ARRAY[pg_temp.id(1), pg_temp.id(2), pg_temp.id(3)]) ORDER BY 1 $$,
  $$ VALUES (pg_temp.id(2), 'Asia/Tokyo'), (pg_temp.id(3), NULL::text) $$,
  'someone is where they used the app last');

UPDATE mobile_sessions SET revoked_at = now() WHERE id = pg_temp.id(4);
SELECT is(pg_temp.recipients(), 'ben cat', 'ending a session forgets its phone');
SELECT throws_ok(
  $$ SELECT register_push_device(pg_temp.id(4), pg_temp.id(2), 'ann') $$,
  'session_ended', 'an ended session can''t register');
SELECT throws_ok(
  $$ SELECT register_push_device(pg_temp.id(3), pg_temp.id(2), 'ben') $$,
  'session_ended', 'nor can someone else''s');

SELECT * FROM finish();
ROLLBACK;
