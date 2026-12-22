-- Read-only. Replace these public reference cells for each pilot.
-- Windows use Paris local time. No user coordinates.
with cells(label,lat,lon) as (values
 ('Strasbourg',48.58,7.76),('Bitche',49.06,7.42),('Témoin mer',46.00,-6.00)
), clock as (
 select now() ts, (now() at time zone 'Europe/Paris')::date d
), areas as (
 select label,km,extensions.st_setsrid(extensions.st_makepoint(lon,lat),4326)::extensions.geography origin,
 ts,d,d+case when extract(isodow from d)=7 then -1 else 6-extract(isodow from d)::int end saturday
 from cells cross join (values(5),(20),(40),(80)) r(km) cross join clock
), raw as (
 select a.*,e.id, e.starts_at at time zone 'Europe/Paris' starts,
 coalesce(e.ends_at at time zone 'Europe/Paris', (e.starts_at at time zone 'Europe/Paris')::date+time '23:59:59.999') ends,
 e.published_at, row_number() over (partition by label,km,lower(trim(e.title)),e.starts_at,
 lower(trim(e.city)),lower(trim(e.venue_name)),lower(trim(e.address)) order by e.published_at,e.id) duplicate_no
 from areas a join public.events e on e.status='published' and e.visibility='public' and e.cancelled_at is null
 and extensions.st_dwithin(e.location,a.origin,km*1000)
 and (e.ends_at>=ts or (e.ends_at is null and e.starts_at >= (d::timestamp at time zone 'Europe/Paris')))
 and e.starts_at < ts+interval '14 days'
), counts as (
 select a.label,a.km,count(r.id) catalog,
 count(r.id) filter(where starts<a.d+1 and ends>=a.d) today,
 count(r.id) filter(where starts<a.d+1 and ends>=a.d+time '17:00') tonight,
 count(r.id) filter(where starts<a.d+2 and ends>=a.d+1) tomorrow,
 count(r.id) filter(where starts<a.saturday+2 and ends>=greatest(a.saturday,a.d)) weekend,
 count(r.id) filter(where r.published_at between a.ts-interval '24 hours' and a.ts) new_24h
 from areas a left join raw r on r.label=a.label and r.km=a.km and r.duplicate_no=1
 group by a.label,a.km
)
select counts.*, case when not exists(select from public.events where status='published' and published_at between now()-interval '24 hours' and now())
 then 'Contrôler le dernier import global' when catalog=0 then 'Vérifier la source locale' when new_24h=0 then 'Peu de renouvellement'
 else 'Nouveautés disponibles' end diagnostic from counts order by catalog,new_24h;
