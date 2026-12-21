-- NOTIF-013. No historical grants inferred from current preferences.
create table nv2.consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  purpose text not null check (purpose in ('marketing','travel','proximity')),
  granted boolean not null,
  recorded_at timestamptz not null default clock_timestamp(),
  source text not null check (source in ('onboarding','settings','unknown')),
  notice_version text,
  app_version text
);
create index consent_events_user_history on nv2.consent_events(user_id,id desc);
alter table nv2.consent_events enable row level security;
revoke all on nv2.consent_events from public,anon,authenticated,service_role;

create function nv2.record_consent() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  metadata text[];
begin
  -- Client declarations are informational only. Only a self-write can supply context.
  if auth.uid() = new.user_id then
    metadata := regexp_match(
      nullif(current_setting('request.headers',true),'')::jsonb->>'x-client-info',
      '^ml-consent/(onboarding|settings)/([0-9]{1,4}[.][0-9]{1,4})/([a-zA-Z0-9.+_-]{1,40})$'
    );
  end if;
  insert into nv2.consent_events(user_id,purpose,granted,source,notice_version,app_version)
    select new.user_id, purpose, coalesce(current_value,false),
      coalesce(metadata[1],'unknown'),metadata[2],nullif(metadata[3],'unknown')
    from (values
      ('marketing',old.notify_marketing,new.notify_marketing),
      ('travel',old.notify_travel,new.notify_travel),
      ('proximity',old.notify_proximity_live,new.notify_proximity_live)
    ) v(purpose,previous_value,current_value)
    where coalesce(previous_value,false) <> coalesce(current_value,false);
  return new;
end $$;
revoke all on function nv2.record_consent() from public,anon,authenticated,service_role;
create trigger nv2_record_consent after insert or update of notify_marketing,notify_travel,notify_proximity_live
  on public.user_preferences for each row execute function nv2.record_consent();

create function public.nv2_consent_history(p_target uuid,p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select from public.profiles where id=auth.uid() and role='admin' and status='active') then
    raise exception 'forbidden' using errcode='42501';
  end if;
  return jsonb_build_object(
    'preferences',(select jsonb_build_object('marketing',notify_marketing,'travel',notify_travel,
      'proximity',notify_proximity_live) from public.user_preferences where user_id=p_target),
    'events',coalesce((select jsonb_agg(row_data order by seq desc) from (
      select id as seq, jsonb_build_object('id',id::text,'purpose',purpose,'granted',granted,
        'recorded_at',recorded_at,'source',source,'notice_version',notice_version,'app_version',app_version) as row_data
      from nv2.consent_events where user_id=p_target and (p_before is null or id<p_before)
      order by id desc limit 51
    ) page),'[]'::jsonb)
  );
end $$;
revoke all on function public.nv2_consent_history(uuid,bigint) from public,anon,service_role;
grant execute on function public.nv2_consent_history(uuid,bigint) to authenticated;
