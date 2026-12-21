-- Separate operational step after approval and deployment of compatible clients and Edge Function.
-- Review any outstanding legacy queue entries before pausing legacy counters.
do $$
begin
  if exists(select from public.notification_digest_queue) then
    raise exception 'Pending legacy digests must be reviewed before cutover';
  end if;
  perform cron.alter_job(job_id:=jobid,active:=false) from cron.job
    where jobname in ('notification-digest-daily','notification-digest-weekly','nearby-events-digest');
  perform cron.schedule('nv2-tick','*/5 * * * *','select nv2.tick()');
end $$;
