-- NV2-MOB · Supabase Security Architect · REVIEW ONLY. No scheduler here.
create schema nv2;
revoke all on schema nv2 from public, anon, authenticated;
alter default privileges in schema nv2 revoke execute on functions from public;

alter table public.events add column cancelled_at timestamptz;
alter table public.marketing_campaigns add column expires_at timestamptz;
alter table public.user_preferences
  add column notify_travel boolean not null default false,
  add column notify_marketing boolean not null default false,
  add column notification_timezone text not null default 'Europe/Paris',
  alter column notify_frequency set default 'weekly',
  alter column quiet_hours_start set default '22:00',
  alter column quiet_hours_end set default '08:00';

-- Preserve explicit off switches, quiet hours and home coordinates.
update public.user_preferences set notify_frequency='weekly' where notify_frequency='instant';
create table nv2.controls (
  feature text primary key,
  release_approved boolean not null default false,
  mode text not null default 'paused' check (mode in ('paused','test','live'))
);
insert into nv2.controls(feature) values ('daily'),('weekly'),('proximity'),('marketing'),('changes');
create table nv2.testers (user_id uuid primary key references public.profiles(id) on delete cascade, enabled boolean not null);
create table nv2.audit (
  at_time timestamptz not null default now(), actor uuid references public.profiles(id) on delete set null,
  action text not null, feature text, value text, target uuid references public.profiles(id) on delete set null
);
create table nv2.stays (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  area extensions.geography(point,4326), first_seen timestamptz, last_seen timestamptz,
  confirmed boolean not null default false
);
create table nv2.snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  period text not null, local_day date not null, items jsonb not null,
  created_at timestamptz not null default now(),
  unique(user_id,period,local_day)
);
create table nv2.delivery (
  notification_id uuid primary key references public.notifications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null, reason text, created_at timestamptz not null default now(),
  due_at timestamptz, claimed_at timestamptz, accepted_at timestamptz, opened_at timestamptz,
  tickets jsonb not null default '[]', receipt_status text,
  charged boolean not null default true
);
create index on nv2.delivery(user_id,accepted_at);
create index on nv2.delivery(due_at) where status='deferred';
create index on nv2.delivery(created_at desc);
create index on nv2.snapshots(user_id,created_at desc);
create table nv2.nearby (
  user_id uuid references public.profiles(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  observed_at timestamptz not null, primary key(user_id,event_id)
);
do $$
declare t text;
begin
  foreach t in array array['controls','testers','audit','stays','snapshots','delivery','nearby'] loop
    execute format('alter table nv2.%I enable row level security',t);
  end loop;
end $$;
revoke all on all tables in schema nv2 from public,anon,authenticated;

create function nv2.allowed(p_feature text,p_user uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select from nv2.controls where feature=p_feature and
    ((mode='live' and release_approved) or (mode='test' and exists(select from nv2.testers where user_id=p_user and enabled))));
$$;

-- Until general release, non-pilot accounts keep their existing opt-in service.
create function nv2.legacy_proximity(p_user uuid) returns boolean language sql stable set search_path='' as $$
  select exists(select from nv2.controls where feature='proximity' and not release_approved
    and (mode='paused' or not exists(select from nv2.testers where user_id=p_user and enabled)));
$$;

create function nv2.forget(p_user uuid) returns void language plpgsql set search_path='' as $$
begin
  update nv2.stays set area=null,first_seen=null,last_seen=null,confirmed=false where user_id=p_user and area is not null;
  update nv2.snapshots s set items=coalesce((
    select jsonb_agg(x order by pos) from jsonb_array_elements(s.items) with ordinality as i(x,pos)
    where x->>'zone'<>'travel'
  ),'[]') where user_id=p_user and items @> '[{"zone":"travel"}]';
end $$;

create function nv2.preferences_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.notify_frequency='instant' then new.notify_frequency:='weekly'; end if;
  if not exists(select from pg_timezone_names where name=new.notification_timezone) then
    raise exception 'invalid timezone';
  end if;
  if tg_op='UPDATE' and (not new.notify_travel or not new.notify_event_nearby
      or new.home_location is distinct from old.home_location) then
    perform nv2.forget(new.user_id);
  end if;
  return new;
end $$;
create trigger nv2_preferences before insert or update of notify_travel,notify_event_nearby,home_location,notify_frequency,notification_timezone
on public.user_preferences for each row execute function nv2.preferences_changed();

create function public.nv2_observe(p_user uuid,p_lat float8,p_lon float8)
returns void language plpgsql security definer set search_path=pg_catalog,extensions as $$
declare
  home geography;
  point geography;
  prior nv2.stays%rowtype;
begin
  if p_user is null or p_user is distinct from auth.uid() then raise exception 'forbidden'; end if;
  if p_lat is null or p_lon is null or abs(p_lat)>90 or abs(p_lon)>180 then return; end if;
  select home_location into home from public.user_preferences
    where user_id=p_user and notify_event_nearby and notify_travel for update;
  if home is null then return; end if;
  point:=st_setsrid(st_makepoint(round(p_lon::numeric,2),round(p_lat::numeric,2)),4326)::geography;
  if st_dwithin(home,point,50000) then perform nv2.forget(p_user); return; end if;
  select * into prior from nv2.stays where user_id=p_user;
  if prior.area is null or prior.last_seen<=now()-interval '24 hours' or not st_dwithin(prior.area,point,15000) then
    perform nv2.forget(p_user);
    insert into nv2.stays(user_id,area,first_seen,last_seen) values(p_user,point,now(),now())
      on conflict(user_id) do update set area=excluded.area,first_seen=now(),last_seen=now(),confirmed=false;
  else
    update nv2.stays set last_seen=now(),confirmed=(first_seen<=now()-interval '2 hours') where user_id=p_user;
  end if;
end $$;
revoke all on function public.nv2_observe(uuid,float8,float8) from public,anon;
grant execute on function public.nv2_observe(uuid,float8,float8) to authenticated;

create function public.nv2_digest(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('period',s.period,'items',coalesce((
    select jsonb_agg(x order by pos) from jsonb_array_elements(s.items) with ordinality as r(x,pos)
    where (x->>'zone' <> 'travel' or exists(select from nv2.stays where user_id=s.user_id and confirmed and last_seen>now()-interval '24 hours'))
      and exists(select from public.events e where e.id=(x->>'id')::uuid and e.status='published' and e.visibility='public' and e.cancelled_at is null and coalesce(e.ends_at,e.starts_at+interval '6 hours')>=now())
  ),'[]')) from nv2.snapshots s where s.id=p_id and s.user_id=auth.uid();
$$;
create function public.nv2_open(p_id uuid) returns void language sql security definer set search_path='' as $$
  update nv2.delivery d set opened_at=now() where d.notification_id=p_id and d.user_id=auth.uid() and d.opened_at is null
    and exists(select from public.user_preferences u where u.user_id=d.user_id and not coalesce(u.analytics_opt_out,false));
$$;
revoke all on function public.nv2_digest(uuid),public.nv2_open(uuid) from public,anon;
grant execute on function public.nv2_digest(uuid),public.nv2_open(uuid) to authenticated;
