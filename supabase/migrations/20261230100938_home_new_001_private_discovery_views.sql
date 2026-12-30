-- HOME-NEW-001: private discovery state, separate from event impression metrics.
create table public.user_event_discovery_views (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  first_viewed_at timestamptz not null default now(),
  last_viewed_at timestamptz not null default now(),
  source text not null check (source in ('carousel','detail','heart','share')),
  view_count bigint not null default 1 check (view_count > 0),
  primary key(user_id,event_id)
);
create index discovery_views_event_idx on public.user_event_discovery_views(event_id);
create index discovery_views_expiry_idx on public.user_event_discovery_views(last_viewed_at);
alter table public.user_event_discovery_views enable row level security;
revoke all on public.user_event_discovery_views from public, anon, authenticated;
grant select,insert(event_id,source),update(last_viewed_at,source,view_count)
  on public.user_event_discovery_views to authenticated;
create policy discovery_read on public.user_event_discovery_views for select to authenticated
  using (user_id = (select auth.uid()));
create policy discovery_add on public.user_event_discovery_views for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_view_event(event_id));
create policy discovery_change on public.user_event_discovery_views for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and last_viewed_at <= now() and public.can_view_event(event_id));
create function public.mark_discovery_view(p_event_id uuid,p_source text)
returns void language sql security invoker set search_path = '' as $$
  insert into public.user_event_discovery_views as v (event_id,source) values (p_event_id,p_source)
  on conflict (user_id,event_id) do update set last_viewed_at=now(),source=excluded.source,view_count=v.view_count+1;
$$;
revoke all on function public.mark_discovery_view(uuid,text) from public,anon;
grant execute on function public.mark_discovery_view(uuid,text) to authenticated;
select cron.schedule('home-new-001-expiry','17 * * * *',
  $$delete from public.user_event_discovery_views where last_viewed_at < now() - interval '60 days'$$);
