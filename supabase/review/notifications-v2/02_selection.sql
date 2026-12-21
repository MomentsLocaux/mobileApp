-- One calculation for simulation, delivery and deferred refresh. Scores are bounded.
create function nv2.select_events(p_user uuid,p_at timestamptz,p_period text,p_refresh uuid default null)
returns jsonb language sql stable set search_path=pg_catalog,extensions as $$
with prefs as (
  select u.*,case when p_period='weekly' then interval '7 days' else interval '24 hours' end as horizon
  from public.user_preferences u join public.profiles p on p.id=u.user_id
  where u.user_id=p_user and u.notify_event_nearby and p.status in ('active','restricted')
    and u.home_location is not null
), zones as (
  select 'home' as zone,home_location as center,notify_radius_km*1000 as radius from prefs
  union all
  select 'travel',s.area,15000 from prefs u join nv2.stays s using(user_id)
  where u.notify_travel and s.confirmed and s.last_seen>p_at-interval '24 hours' and s.first_seen<=p_at
), candidates as (
  select e.id,e.category,e.starts_at,e.published_at,z.zone,
    st_distance(z.center,e.location)/z.radius as dist,
    coalesce(c.slug=any(u.preferred_category_slugs),false) as favorite,
    case when z.zone='home' then
      case when e.published_at>=p_at-u.horizon then 'new' else 'upcoming' end
      when e.starts_at<=p_at then 'live'
      when timezone(u.notification_timezone,e.starts_at)::date=timezone(u.notification_timezone,p_at)::date then 'today'
      when timezone(u.notification_timezone,e.starts_at)::date<=timezone(u.notification_timezone,p_at)::date+2 then 'next'
      else 'week' end as bucket
  from prefs u cross join zones z
  join public.events e on e.location is not null and st_dwithin(z.center,e.location,z.radius)
  left join public.event_category c on c.id=e.category
  where e.status='published' and e.visibility='public' and e.cancelled_at is null and e.creator_id is distinct from p_user
    and coalesce(e.ends_at,e.starts_at+interval '6 hours')>=p_at and coalesce(e.published_at,e.created_at)<=p_at
    and not (e.latitude=0 and e.longitude=0)
    and (case when z.zone='travel' then e.starts_at<p_at+interval '7 days'
      and (coalesce(cardinality(u.preferred_category_slugs),0)=0 or c.slug=any(u.preferred_category_slugs))
      else e.published_at>=p_at-u.horizon or e.starts_at<p_at+u.horizon end)
), ranked as (
  select a.*,
    case when zone='travel' then
      60/(1+greatest(0,extract(epoch from starts_at-p_at))/86400)+40*(1-dist)
    else
      (case when favorite then 35 else 0 end)+25*(1-dist)
      +20/(1+greatest(0,extract(epoch from starts_at-p_at))/86400)
      +least(10,(select count(*) from (select 1 from public.event_likes l where l.event_id=a.id limit 10) likes))
      +coalesce(10/(1+greatest(0,extract(epoch from p_at-published_at))/86400),0)
    end as score
  from candidates a
  where not exists (
    select from nv2.snapshots s where s.user_id=p_user and s.id is distinct from p_refresh
    and s.created_at>p_at-interval '48 hours' and s.created_at<=p_at
    and s.items @> jsonb_build_array(jsonb_build_object('id',a.id,'bucket',a.bucket))
  ) and (a.zone='travel' or not exists(select from candidates t where t.zone='travel' and t.id=a.id))
), varied as (
  select *,row_number() over(partition by zone,category order by score desc,starts_at,id) as category_rank
  from ranked
)
select coalesce(jsonb_agg(jsonb_build_object('id',id,'zone',zone,'bucket',bucket,'score',round(score::numeric,2))
  order by zone desc,score-case when zone='home' then least(15,3*(category_rank-1)) else 0 end desc,starts_at,id),'[]') from varied;
$$;

create function nv2.copy_for(items jsonb) returns jsonb language sql stable set search_path='' as $$
  with counts as (
    select count(*) as n,count(*) filter(where x->>'zone'='home') as home,
      count(*) filter(where x->>'zone'='travel') as travel from jsonb_array_elements(items) x
  )
  select case when n>0 then jsonb_build_object(
    'title',case when n=1 then 'Une idée de sortie' else format('%s moments à découvrir',n) end,
    'body',case when n=1 then (select title from public.events where id=(items->0->>'id')::uuid)
      when home>0 and travel>0 then format('En séjour (%s) et sur ton territoire (%s). Jusqu’à 20 idées par sélection.',travel,home)
      when n>20 then 'Découvre notre sélection de 20 sorties.' else 'Découvre ta sélection.' end
  ) end from counts;
$$;

create function nv2.generate(p_at timestamptz) returns integer language plpgsql set search_path='' as $$
declare
  u record; selection jsonb; sid uuid; n integer; sent integer:=0;
  local_time timestamp:=timezone('Europe/Paris',p_at);
begin
  if extract(hour from local_time)<>18 then return 0; end if;
  for u in select user_id,notify_frequency as period from public.user_preferences
    where notify_event_nearby and (notify_frequency='daily' or (notify_frequency='weekly' and extract(isodow from local_time)=4))
      and nv2.allowed(notify_frequency,user_id)
      and not exists(select from nv2.snapshots s where s.user_id=user_preferences.user_id and s.local_day=local_time::date)
  loop
    selection:=nv2.select_events(u.user_id,p_at,u.period);
    n:=jsonb_array_length(selection);
    if n=0 then continue; end if;
    insert into nv2.snapshots(user_id,period,local_day,items) values(u.user_id,u.period,local_time::date,selection)
      on conflict do nothing returning id into sid;
    if sid is null then continue; end if;
    insert into public.notifications(user_id,type,title,body,data)
    select u.user_id,'event_nearby_new',
      nv2.copy_for(selection)->>'title',nv2.copy_for(selection)->>'body',
      jsonb_strip_nulls(jsonb_build_object('kind',case when n=1 then 'digest_single' else 'digest_v2' end,
        'digestId',sid,'eventId',case when n=1 then selection->0->>'id' end));
    sent:=sent+1;
  end loop;
  return sent;
end $$;
