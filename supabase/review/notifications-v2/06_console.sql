-- Only a reviewed release can unlock the transition from volunteers to live.
alter table nv2.controls add column release_approved boolean not null default false;
create function public.nv2_console(
  p_action text default 'overview',p_target uuid default null,p_feature text default null,
  p_value text default null,p_at timestamptz default now(),p_days integer default 7
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor_id uuid:=auth.uid(); overview jsonb; selection jsonb; preview jsonb; reasons text[]:='{}';
  since_time timestamptz:=now()-make_interval(days=>greatest(1,least(p_days,90)));
  pref public.user_preferences%rowtype;
begin
  if actor_id is null or public.is_moderator() is not true then raise exception 'forbidden'; end if;
  if p_action in ('mode','tester') then
    if coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' and not exists(
      select from public.profiles where id=actor_id and role='admin'
    ) then raise exception 'admin required'; end if;
    if p_action='mode' then
      update nv2.controls set mode=p_value where feature=p_feature
        and (p_value in ('paused','test') or (p_value='live' and release_approved));
      if not found then raise exception 'release not approved'; end if;
    else
      if p_target is null or p_value is null or p_value not in ('on','off') then raise exception 'invalid account'; end if;
      insert into nv2.testers(user_id,enabled) values(p_target,p_value='on')
        on conflict(user_id) do update set enabled=excluded.enabled;
    end if;
    insert into nv2.audit(actor,action,feature,value,target) values(actor_id,p_action,p_feature,p_value,p_target);
  elsif p_action='simulate' then
    if p_feature is null or p_feature not in ('daily','weekly') or p_at is null then raise exception 'invalid period'; end if;
    if not exists(select from nv2.testers where user_id=p_target and enabled) then raise exception 'test account required'; end if;
    select * into pref from public.user_preferences where user_id=p_target;
    if pref.home_location is null then reasons:=array_append(reasons,'Domicile absent'); end if;
    if not coalesce(pref.notify_event_nearby,false) then reasons:=array_append(reasons,'Récap désactivé'); end if;
    if not coalesce(pref.push_enabled,false) then reasons:=array_append(reasons,'Push désactivés'); end if;
    if pref.notify_frequency is distinct from p_feature then reasons:=array_append(reasons,'Autre fréquence choisie'); end if;
    if not nv2.allowed(p_feature,p_target) then reasons:=array_append(reasons,'Automatisation en pause'); end if;
    if nv2.quiet_until(pref.notification_timezone,pref.quiet_hours_start,pref.quiet_hours_end,p_at) is not null then
      reasons:=array_append(reasons,'Heures silencieuses'); end if;
    if extract(hour from timezone('Europe/Paris',p_at))<>18 or
       (p_feature='weekly' and extract(isodow from timezone('Europe/Paris',p_at))<>4)
      then reasons:=array_append(reasons,'Hors créneau planifié'); end if;
    selection:=nv2.select_events(p_target,p_at,p_feature);
    select coalesce(jsonb_agg(x||jsonb_build_object('title',e.title) order by pos),'[]')
      into preview from jsonb_array_elements(selection) with ordinality as i(x,pos)
      join public.events e on e.id=(x->>'id')::uuid;
    return jsonb_build_object('copy',nv2.copy_for(selection),'items',preview,'reasons',reasons,'total',jsonb_array_length(selection));
  elsif p_action is distinct from 'overview' then raise exception 'unknown action'; end if;
  with logs as (
    select n.type::text as category,d.status,d.reason,d.created_at,d.due_at,d.receipt_status,
      d.accepted_at is not null as accepted,d.opened_at is not null as opened
    from nv2.delivery d join public.notifications n on n.id=d.notification_id where d.created_at>=since_time
  )
  select jsonb_build_object(
    'totals',(select jsonb_build_object('total',count(*),'accepted',count(*) filter(where accepted),
      'opened',count(*) filter(where opened and accepted),'deferred',count(*) filter(where status='deferred'),
      'skipped',count(*) filter(where status='skipped'),'failed',count(*) filter(where status='failed')) from logs),
    'log',coalesce((select jsonb_agg(x) from (select * from logs order by created_at desc limit 200) x),'[]'),
    'controls',(select jsonb_agg(c order by feature) from nv2.controls c),
    'testers',coalesce((select jsonb_agg(t.user_id order by t.user_id) from nv2.testers t where enabled),'[]'),
    'audit',coalesce((select jsonb_agg(a) from (select at_time,action,feature,value from nv2.audit order by at_time desc limit 20) a),'[]'),
    'jobs',coalesce((select jsonb_agg(jsonb_build_object('name',j.jobname,'schedule',j.schedule,'active',j.active,
      'last',(select status from cron.job_run_details d where d.jobid=j.jobid order by start_time desc limit 1)))
      from cron.job j where j.jobname in ('nv2-tick','event-soon-reminders','marketing-dispatch-due','notification-digest-daily','notification-digest-weekly')),'[]')
  ) into overview;
  return overview;
end $$;
revoke all on function public.nv2_console(text,uuid,text,text,timestamptz,integer) from public,anon;
grant execute on function public.nv2_console(text,uuid,text,text,timestamptz,integer) to authenticated;
revoke all on all functions in schema nv2 from public,anon,authenticated;
