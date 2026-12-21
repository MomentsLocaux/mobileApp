-- Only push-dispatch may claim and finish deliveries. The DB owns the payload.
create function nv2.quiet_until(p_zone text,p_start time,p_end time,p_at timestamptz)
returns timestamptz language sql stable set search_path='' as $$
  with local_clock as (select timezone(p_zone,p_at) as t)
  select case when (p_start<p_end and t::time>=p_start and t::time<p_end)
    or (p_start>p_end and (t::time>=p_start or t::time<p_end))
    then (t::date+(t::time>=p_end)::integer+p_end) at time zone p_zone end from local_clock;
$$;
create function nv2.used(p_user uuid,p_zone text) returns integer language sql stable set search_path='' as $$
  select count(*)::integer from nv2.delivery
  where user_id=p_user and charged and (
    accepted_at>=date_trunc('day',now(),p_zone)
    or (status='sending' and claimed_at>now()-interval '10 minutes')
  );
$$;

create function public.nv2_claim(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  n record;
  u public.user_preferences%rowtype;
  prev nv2.delivery%rowtype;
  kind text; typ text; skip_reason text; due timestamptz; urgent boolean; exempt boolean;
  internal_test boolean:=false; period_name text; snap uuid; v_items jsonb; total integer;
  grouped integer:=0; day_start timestamptz;
begin
  select * into n from public.notifications where id=p_id;
  if not found then return jsonb_build_object('status','missing'); end if;
  perform pg_advisory_xact_lock(hashtextextended(n.user_id::text,42));
  select * into prev from nv2.delivery where notification_id=n.id for update;
  if found and prev.status<>'retry' then return jsonb_build_object('status','duplicate'); end if;
  select * into u from public.user_preferences where user_id=n.user_id;
  typ:=n.type::text;
  kind:=coalesce(n.data->>'kind','');
  day_start:=date_trunc('day',now(),coalesce(u.notification_timezone,'Europe/Paris'));
  if prev.status='retry' and (n.read or n.created_at<now()-interval '24 hours') then skip_reason:='expired';
  elsif u.push_enabled is not true then skip_reason:='push_disabled';
  elsif typ in ('social_like','social_follow','social_mention') and not u.notify_social then skip_reason:='social_disabled';
  elsif typ in ('mission_completed','lumo_reward','boost_expired') and not u.notify_rewards then skip_reason:='rewards_disabled';
  elsif typ='followed_creator_published' and not u.notify_followed_creator then skip_reason:='creator_disabled';
  elsif typ='event_nearby_new' and kind not in ('digest_single','digest_v2') then skip_reason:='instant_disabled';
  elsif kind in ('digest_single','digest_v2') then
    snap:=(n.data->>'digestId')::uuid;
    select period into period_name from nv2.snapshots where id=snap and user_id=n.user_id;
    if not u.notify_event_nearby or period_name is distinct from u.notify_frequency or not nv2.allowed(period_name,n.user_id) then
      skip_reason:='digest_disabled';
    elsif prev.status='retry' then
      v_items:=nv2.select_events(n.user_id,now(),period_name,snap);
      total:=jsonb_array_length(v_items);
      if total=0 or exists(select from nv2.snapshots where user_id=n.user_id and created_at>n.created_at) then
        skip_reason:='superseded';
      else
        update nv2.snapshots set items=v_items where id=snap;
        n.data:=jsonb_strip_nulls(jsonb_build_object('digestId',snap,'kind',case when total=1 then 'digest_single' else 'digest_v2' end,
          'eventId',case when total=1 then v_items->0->>'id' end));
        n.title:=nv2.copy_for(v_items)->>'title';
        n.body:=nv2.copy_for(v_items)->>'body';
        update public.notifications set data=n.data,title=n.title,body=n.body where id=n.id;
      end if;
    end if;
  elsif typ='event_nearby_live' then
    if not u.notify_proximity_live or n.created_at<now()-interval '10 minutes' then skip_reason:='proximity_expired';
    elsif nv2.legacy_proximity(n.user_id) and n.data->>'source'='proximity_live' then
      null; -- Legacy proximity still respects the global quiet hours and daily budget below.
    elsif not nv2.allowed('proximity',n.user_id) then skip_reason:='proximity_disabled';
    elsif (select count(*) from nv2.delivery d join public.notifications x on x.id=d.notification_id
      where d.user_id=n.user_id and x.type='event_nearby_live' and (d.accepted_at>=day_start or d.status='sending'))>=2
      or exists(select from nv2.delivery d join public.notifications x on x.id=d.notification_id
        where d.user_id=n.user_id and x.type='event_nearby_live' and (d.accepted_at>now()-interval '3 hours' or d.status='sending'))
      then skip_reason:='proximity_limit';
    end if;
  elsif typ='event_soon' and (not u.notify_event_reminders or not exists(
    select from public.events e where e.id=(n.data->>'eventId')::uuid and e.status='published' and e.cancelled_at is null and e.starts_at>now()
    and (exists(select from public.favorites f where f.profile_id=n.user_id and f.event_id=e.id)
      or exists(select from public.event_interests i where i.user_id=n.user_id and i.event_id=e.id))
  )) then skip_reason:='reminder_expired';
  elsif kind='marketing_campaign' then
    internal_test:=exists(select from nv2.testers where user_id=n.user_id and enabled)
      and coalesce(n.data->>'bypassFatigue','false')='true';
    if not u.notify_marketing or not nv2.allowed('marketing',n.user_id)
      or (coalesce(n.data->>'bypassFatigue','false')='true' and not internal_test)
      or not exists(select from public.marketing_campaigns c join public.marketing_campaign_recipients r on r.campaign_id=c.id
        where c.id=(n.data->>'campaignId')::uuid and r.user_id=n.user_id and r.notification_id=n.id and c.status<>'cancelled'
          and c.bypass_fatigue is not distinct from internal_test and (c.expires_at is null or c.expires_at>now()))
      then skip_reason:='campaign_ineligible'; end if;
  elsif kind in ('event_cancelled','event_changed') and (not nv2.allowed('changes',n.user_id) or not u.notify_event_reminders) then
    skip_reason:='changes_disabled';
  end if;

  urgent:=internal_test or typ in ('user_banned','warning_received') or
    (kind in ('event_cancelled','event_changed') and coalesce(n.data->>'urgent'='true',false));
  exempt:=urgent or typ in ('direct_message','social_mention','event_published','event_refused','event_request_changes','media_approved','media_rejected');
  if skip_reason is null then
    if not urgent then due:=nv2.quiet_until(u.notification_timezone,u.quiet_hours_start,u.quiet_hours_end,now()); end if;
    if due is not null then skip_reason:='quiet_hours';
    elsif not exempt and exists(select from nv2.delivery d where d.user_id=n.user_id and d.charged
      and d.status='sending' and d.claimed_at>now()-interval '10 minutes') then
      due:=now()+interval '1 minute';
      skip_reason:='in_flight';
    elsif not exempt and u.max_push_per_day>0 and nv2.used(n.user_id,u.notification_timezone)>=u.max_push_per_day then
      due:=timezone(u.notification_timezone,timezone(u.notification_timezone,now())::date+1+time '00:00');
      skip_reason:='quota';
    end if;
    if due is not null and typ='event_nearby_live' then due:=null; end if;
    if due is not null then due:=due+random()*interval '15 minutes'; end if;
  end if;
  if skip_reason is null and prev.status='retry' and typ in ('social_like','social_follow','social_mention') then
    update nv2.delivery d set status='grouped',reason='social_summary',due_at=null from public.notifications x
      where x.id=d.notification_id and d.user_id=n.user_id and d.notification_id<>n.id and x.type=n.type
      and d.status in ('deferred','retry') and d.due_at<now()+interval '15 minutes';
    get diagnostics grouped=row_count;
    if grouped>0 then
      n.title:=format('%s nouvelles interactions',grouped+1);
      n.body:='Retrouve les détails dans tes notifications.';
      n.data:=jsonb_build_object('route','inbox');
    end if;
  end if;
  insert into nv2.delivery(notification_id,user_id,status,reason,due_at,claimed_at,charged)
  values(n.id,n.user_id,case when due is not null then 'deferred' when skip_reason is not null then 'skipped' else 'sending' end,
    skip_reason,due,now(),not exempt)
  on conflict(notification_id) do update set status=excluded.status,reason=excluded.reason,due_at=excluded.due_at,
    claimed_at=now(),charged=excluded.charged;
  return case when skip_reason is null then jsonb_build_object('status','sending','record',to_jsonb(n))
    else jsonb_build_object('status',skip_reason,'due',due) end;
end $$;

create function public.nv2_finish(p_id uuid,p_tickets jsonb,p_reason text) returns void
language sql security definer set search_path='' as $$
  update nv2.delivery set tickets=p_tickets, reason=p_reason,
    status=case when jsonb_array_length(p_tickets)>0 then 'accepted' else 'failed' end,
    accepted_at=case when jsonb_array_length(p_tickets)>0 then now() end
  where notification_id=p_id and status='sending';
$$;
revoke all on function public.nv2_claim(uuid),public.nv2_finish(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.nv2_claim(uuid),public.nv2_finish(uuid,jsonb,text) to service_role;

-- Tickets are not receipts. A receipt acknowledges handoff, never a screen view.
alter table public.device_push_tokens add column disabled boolean not null default false;
create function nv2.reenable_token() returns trigger language plpgsql set search_path='' as $$
begin
  new.disabled:=false;
  return new;
end $$;
create trigger nv2_token_seen before update of last_seen_at on public.device_push_tokens
  for each row execute function nv2.reenable_token();

create function public.nv2_pending_receipts() returns table(notification_id uuid,tickets jsonb)
language sql stable security definer set search_path='' as $$
  select d.notification_id,d.tickets from nv2.delivery d
  where d.accepted_at between now()-interval '24 hours' and now()-interval '15 minutes'
    and d.receipt_status is null order by d.accepted_at limit 250;
$$;
create function public.nv2_receipts(p_rows jsonb) returns void language sql security definer set search_path='' as $$
  update nv2.delivery d set receipt_status=r.status from jsonb_to_recordset(p_rows) r(id uuid,status text)
  where d.notification_id=r.id and d.accepted_at is not null and d.receipt_status is null and r.status in ('ok','error','partial');
$$;
revoke all on function public.nv2_pending_receipts(),public.nv2_receipts(jsonb) from public,anon,authenticated;
grant execute on function public.nv2_pending_receipts(),public.nv2_receipts(jsonb) to service_role;
