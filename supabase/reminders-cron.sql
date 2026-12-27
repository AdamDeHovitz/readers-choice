-- The job that sends reminders: every 5 minutes the database calls the site.
--
-- Run by hand against PRODUCTION, once. It isn't a migration because local,
-- preview and restored databases must not call the live site. Running it again
-- is safe. First:
--
--   1. Deploy a site with /api/reminders and REMINDERS_SECRET set.
--   2. Store the same value in Vault as `reminders_secret`: in the dashboard,
--      Integrations > Vault. Not in the SQL editor, which saves queries.
--
-- Is it working?
--   select status, return_message, start_time from cron.job_run_details
--     order by start_time desc limit 5;             -- the database's side
--   select status_code, content, timed_out, created from net._http_response
--     order by created desc limit 5;                -- the site's answers
--
-- Change the secret: give Vercel a new REMINDERS_SECRET and redeploy, then edit
-- `reminders_secret` in Vault. In between, runs get a 401, and the next good one
-- catches up. In SQL, it's vault.update_secret(id, '<new>').
--
-- Undo:
--   select cron.unschedule('send-reminders');
--   select cron.unschedule('forget-cron-history');
--   delete from vault.secrets where name = 'reminders_secret';

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'send-reminders',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://readers-choice.dehovitz.com/api/reminders',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets
         where name = 'reminders_secret'
      )
    ),
    timeout_milliseconds := 60000
  );
  $$
);

-- pg_cron keeps a row per run forever. (pg_net clears its own answers.)
select cron.schedule(
  'forget-cron-history',
  '30 4 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '7 days' $$
);
