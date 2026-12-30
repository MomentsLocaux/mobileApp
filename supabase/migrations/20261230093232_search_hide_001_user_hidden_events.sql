-- SEARCH-HIDE-001 · préférences privées de visibilité des sorties.
create table public.user_hidden_events (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  hidden boolean not null default true,
  primary key (user_id, event_id)
);
create index user_hidden_events_event_idx on public.user_hidden_events (event_id);
alter table public.user_hidden_events enable row level security;
revoke all on public.user_hidden_events from public, anon, authenticated;
grant select, insert (user_id, event_id, hidden), update (hidden) on public.user_hidden_events to authenticated;
grant select on public.user_hidden_events to service_role;

create policy hidden_events_read on public.user_hidden_events for select to authenticated
  using (user_id = (select auth.uid()));
create policy hidden_events_hide on public.user_hidden_events for insert to authenticated
  with check (user_id = (select auth.uid()) and hidden and public.can_view_event(event_id));
create policy hidden_events_change on public.user_hidden_events for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (not hidden or public.can_view_event(event_id)));

create function public.set_events_hidden(p_ids uuid[], p_hidden boolean)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or p_hidden is null then
    raise exception 'Authentication and visibility required';
  end if;
  if p_hidden then
    insert into public.user_hidden_events (event_id, hidden)
    select distinct id, true from unnest(p_ids) as items(id)
    on conflict (user_id,event_id) do update set hidden=true;
  else
    update public.user_hidden_events set hidden=false
    where user_id=auth.uid() and event_id=any(p_ids) and hidden;
  end if;
end;
$$;
revoke all on function public.set_events_hidden(uuid[], boolean) from public, anon;
grant execute on function public.set_events_hidden(uuid[], boolean) to authenticated;
