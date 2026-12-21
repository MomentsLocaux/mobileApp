-- Only activate this replacement with compatible clients. Never reactivate per-import pushes.
alter table public.events disable trigger trg_events_notify_fanout;

-- Retain the previous implementation privately for the duration of the pilot.
alter function public.report_proximity_live_alerts(float8,float8,float8,integer) set schema nv2;
revoke all on function nv2.report_proximity_live_alerts(float8,float8,float8,integer)
  from public,anon,authenticated,service_role;

create function public.report_proximity_live_alerts(
  p_lat double precision,p_lon double precision,p_radius_m double precision default 500,p_soon_hours integer default 3
) returns integer language plpgsql security definer set search_path=pg_catalog,extensions as $$
declare
  uid uuid:=auth.uid(); here geography; ids uuid[]; amount integer; prefs public.user_preferences%rowtype;
begin
  if uid is null then return 0; end if;
  if p_lat is null or p_lon is null or abs(p_lat)>90 or abs(p_lon)>180 then return 0; end if;
  select * into prefs from public.user_preferences where user_id=uid and notify_proximity_live for update;
  if not found then return 0; end if;
  if nv2.legacy_proximity(uid) then
    return nv2.report_proximity_live_alerts(p_lat,p_lon,p_radius_m,p_soon_hours);
  end if;
  if not nv2.allowed('proximity',uid) then return 0; end if;
  if exists(select from public.notifications where user_id=uid and type='event_nearby_live' and created_at>now()-interval '3 hours')
     or (select count(*) from public.notifications where user_id=uid and type='event_nearby_live'
         and created_at>=date_trunc('day',now(),prefs.notification_timezone))>=2 then return 0; end if;
  here:=st_setsrid(st_makepoint(p_lon,p_lat),4326)::geography;
  select array_agg(id order by started desc,distance,id) into ids from (
    select e.id,e.starts_at<=now() as started,st_distance(here,e.location) as distance
    from public.events e left join public.event_category c on c.id=e.category
    where e.status='published' and e.visibility='public' and e.cancelled_at is null and st_dwithin(here,e.location,500)
      and e.starts_at<=now()+interval '2 hours' and coalesce(e.ends_at,e.starts_at+interval '6 hours')>=now()
      and (coalesce(cardinality(prefs.preferred_category_slugs),0)=0 or c.slug=any(prefs.preferred_category_slugs))
      and not exists(select from public.notifications n where n.user_id=uid and n.type='event_nearby_live'
        and n.data->>'eventId'=e.id::text and n.created_at>now()-interval '24 hours')
      and not exists(select from nv2.nearby r where r.user_id=uid and r.event_id=e.id and r.observed_at>now()-interval '24 hours')
    order by started desc,distance,e.id limit 20
  ) candidates;
  amount:=coalesce(cardinality(ids),0);
  if amount=0 then return 0; end if;
  insert into nv2.nearby select uid,id,now() from unnest(ids) id
    on conflict(user_id,event_id) do update set observed_at=now();
  insert into public.notifications(user_id,type,title,body,data)
    values(uid,'event_nearby_live',case when amount=1 then 'Un moment près de toi' else format('%s moments près de toi',amount) end,
      case when amount=1 then (select title from public.events where id=ids[1]) else 'En cours ou dans les deux prochaines heures.' end,
      jsonb_strip_nulls(jsonb_build_object('kind','event_nearby_digest','eventIds',ids,'eventId',case when amount=1 then ids[1] end)));
  return amount;
end $$;
revoke all on function public.report_proximity_live_alerts(float8,float8,float8,integer) from public,anon;
grant execute on function public.report_proximity_live_alerts(float8,float8,float8,integer) to authenticated;

-- An archive is not proof of cancellation. Only an explicit cancellation is urgent.
create function nv2.event_changed() returns trigger language plpgsql security definer set search_path='' as $$
declare cancelled boolean:=new.cancelled_at is not null and old.cancelled_at is null;
begin
  if old.cancelled_at is not null or old.status<>'published' or old.starts_at<now() or (not cancelled and
    (new.status<>'published' or (old.starts_at,old.address,old.venue_name,old.city) is not distinct from
      (new.starts_at,new.address,new.venue_name,new.city))) then return new; end if;
  insert into public.notifications(user_id,type,title,body,data)
  select f.profile_id,'system',case when cancelled then 'Événement annulé' else 'Horaire ou lieu modifié' end,new.title,
    jsonb_build_object('kind',case when cancelled then 'event_cancelled' else 'event_changed' end,
      'eventId',case when not cancelled then new.id end,'route','agenda','urgent',least(new.starts_at,old.starts_at)<=now()+interval '24 hours')
  from public.favorites f join public.user_preferences u on u.user_id=f.profile_id
    where f.event_id=new.id and u.notify_event_reminders and nv2.allowed('changes',f.profile_id);
  return new;
end $$;
create trigger nv2_event_changes after update of cancelled_at,starts_at,address,venue_name,city on public.events
  for each row execute function nv2.event_changed();

create function nv2.tick() returns void language plpgsql security definer set search_path='' as $$
declare r record;
begin
  if not pg_try_advisory_xact_lock(2270042) then return; end if;
  for r in select user_id from nv2.stays where last_seen<=now()-interval '24 hours' for update loop
    perform nv2.forget(r.user_id);
  end loop;
  update nv2.delivery set receipt_status='unavailable' where receipt_status is null and accepted_at<now()-interval '24 hours';
  if exists(select from public.nv2_pending_receipts()) then
    perform net.http_post(url:=public.resolve_push_dispatch_url(),
      headers:=jsonb_build_object('Content-Type','application/json','x-signature',public.current_push_dispatch_secret()),
      body:=jsonb_build_object('action','receipts'));
  end if;
  perform nv2.generate(now());
  -- Do not resend a request whose network outcome is unknown.
  update nv2.delivery set status='failed',reason='unknown_transport_state'
    where status in ('sending','retry') and claimed_at<now()-interval '10 minutes';
  for r in
    select distinct on (d.user_id) d.notification_id,d.user_id
      from nv2.delivery d where d.status='deferred' and d.due_at<=now()
      order by d.user_id,d.due_at limit 100
  loop
    update nv2.delivery set status='retry',claimed_at=now() where notification_id=r.notification_id and status='deferred';
    if found then
      perform net.http_post(url:=public.resolve_push_dispatch_url(),
        headers:=jsonb_build_object('Content-Type','application/json','x-signature',public.current_push_dispatch_secret()),
        body:=jsonb_build_object('id',r.notification_id));
    end if;
  end loop;
end $$;
