-- The job that deletes expired credentials, daily at 04:45 UTC. What goes, and
-- when: the delete_expired_credentials migration.
--
-- Run by hand against PRODUCTION, once, like supabase/reminders-cron.sql.
-- Other databases are rebuilt often, so nothing piles up there. Running it
-- again is safe.
--
-- Is it working? (Runs are kept for 7 days.)
--   select r.status, r.return_message, r.start_time
--     from cron.job_run_details r join cron.job j using (jobid)
--    where j.jobname = 'delete-expired-credentials'
--    order by r.start_time desc limit 5;
--
-- Undo:
--   select cron.unschedule('delete-expired-credentials');

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'delete-expired-credentials',
  '45 4 * * *',
  $$ select public.delete_expired_credentials() $$
);
