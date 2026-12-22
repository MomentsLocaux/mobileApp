-- ENG-004/005. Completed Paris days only. No raw identifiers in the response.
create function public.engagement_pilot(p_platform text default null, p_version text default null,
  p_region text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date := (now() at time zone 'Europe/Paris')::date;
begin
  if not exists(select from public.profiles where id=auth.uid() and role='admin' and status='active')
    then raise exception 'forbidden' using errcode='42501'; end if;
  return (
    with eligible as (
      select p.id, (p.created_at at time zone 'Europe/Paris')::date joined
      from public.profiles p left join public.user_preferences u on u.user_id=p.id
      where p.role not in ('admin','moderateur','invite') and not coalesce(u.analytics_opt_out,false)
        and not exists(select from nv2.testers t where t.user_id=p.id and t.enabled)
        and (p_region is null or lower(p.region)=lower(p_region))
    ), sessions as materialized (
      select e.user_id,e.session_id,p.joined,min(e.created_at) filter(where e.name='app_opened') opened,
        bool_or(e.name='app_opened' and (p_platform is null or e.props->>'platform'=p_platform)
          and (p_version is null or e.props->>'version'=p_version)) matches,
        bool_or(e.name='event_favorited') saved, bool_or(e.name='ad_impression') exposed,
        bool_or(e.name='event_viewed') viewed,
        bool_or(e.name='notification_opened' and e.props->>'source'='push') pushed,
        min(e.created_at) filter(where e.name='notification_opened' and e.props @> '{"source":"push","digest":true}') recap,
        max(e.created_at) filter(where e.name='event_favorited') last_save,
        count(*) filter(where e.name='ad_loaded') loads, count(*) filter(where e.name='ad_impression') impressions
      from analytics.events e join eligible p on p.id=e.user_id
      where e.created_at >= ((today-84)::timestamp at time zone 'Europe/Paris')
        and e.created_at < (today::timestamp at time zone 'Europe/Paris')
        and e.name in ('app_opened','event_favorited','event_viewed','notification_opened','ad_impression','ad_loaded')
      group by 1,2,3 having bool_or(e.name='app_opened')
    ), visits as (
      select *, (opened at time zone 'Europe/Paris')::date d,
        row_number() over(partition by user_id order by opened,session_id) rn from sessions
    ), usage as (
      select count(distinct user_id) mau,count(distinct (user_id,d)) days,
        count(distinct (user_id,d)) filter(where extract(isodow from d)<6) weekdays,
        case when count(distinct user_id) filter(where recap is not null)>=10
          then count(*) filter(where recap is not null) end recap_sessions,
        case when count(distinct user_id) filter(where recap is not null)>=10
          then count(*) filter(where last_save>recap) end recap_saved,
        sum(loads) loads,sum(impressions) impressions
      from visits where d>=today-30 and matches
    ), cohorts as (
      select f.user_id,f.saved,f.exposed,f.viewed,f.joined,f.pushed,
        bool_or(v.d=f.joined+1) d1,bool_or(v.d=f.joined+7) d7,
        bool_or(v.d=f.joined+30) d30,bool_or(v.d between f.joined+7 and f.joined+13) w2
      from visits f join visits v on v.user_id=f.user_id
      where f.rn=1 and f.matches and f.d=f.joined and f.joined>=today-83
      group by 1,2,3,4,5,6
    ), groups as (
      select segment,age,count(*) n,count(*) filter(where success) hits from cohorts
      cross join lateral (values ('all'),(case when saved then 'saved' else 'unsaved' end),
        (case when exposed then 'ad' else 'no_ad' end),
        (case when pushed then 'push' else 'no_push' end)) s(segment)
      cross join lateral (values (1,d1),(7,d7),(30,d30),(13,w2),(0,saved),(-1,not viewed and not saved)) a(age,success)
      where joined+greatest(age,0)<today
      group by 1,2 having count(*)>=10
    )
    select jsonb_build_object('start',today-30,'end',today-1,
      'usage',case when mau>=10 then to_jsonb(u) end,
      'weekday_count',(select count(*) from generate_series(1,30) i where extract(isodow from today-i)<6),
      'rates',coalesce((select jsonb_agg(to_jsonb(g)) from groups g),'[]'::jsonb)) from usage u
  );
end $$;
revoke all on function public.engagement_pilot(text,text,text) from public,anon;
grant execute on function public.engagement_pilot(text,text,text) to authenticated;
