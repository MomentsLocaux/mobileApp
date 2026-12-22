create or replace function public.track_analytics_events(p_events jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row jsonb;
  v_name text;
  v_props jsonb;
  occurred timestamptz;
  v_client uuid;
  v_session uuid;
  v_inserted integer := 0;
  v_seen integer := 0;
  v_wrote integer := 0;
begin
  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    raise exception 'events array required';
  end if;

  if v_uid is null or exists (
    select 1
    from public.user_preferences up
    where up.user_id = v_uid
      and up.analytics_opt_out is true
  ) then
    return 0;
  end if;

  for v_row in select value from jsonb_array_elements(p_events)
  loop
    v_seen := v_seen + 1;
    exit when v_seen > 50;

    v_name := v_row->>'name';
    if v_name is null or v_name not in (
      'app_opened',
      'home_viewed',
      'home_card_tapped',
      'home_card_dismissed',
      'home_module_impression',
      'home_territory_changed',
      'home_new_discoveries_opened',
      'territory_metric_clicked',
      'local_activity_info_opened',
      'local_activity_index_viewed',
      'daily_gem_revealed',
      'daily_gem_opened',
      'local_memory_opened',
      'local_pulse_opened',
      'event_viewed',
      'event_favorited',
      'search_performed',
      'notification_received',
      'notification_opened',
      'push_permission_result',
      'onboarding_completed',
      'agenda_viewed',
      'ad_loaded',
      'ad_impression',
      'event_share_opened',
      'album_opened',
      'session_end'
    ) then
      continue;
    end if;

    if v_row ? 'props' and (
      (v_row->'props') ?| array['email', 'display_name', 'name', 'token', 'body', 'phone', 'message']
    ) then
      continue;
    end if;

    begin
      v_client := (v_row->>'client_event_id')::uuid;
      v_session := (v_row->>'session_id')::uuid;
    exception
      when invalid_text_representation then
        continue;
    end;

    v_props := coalesce(v_row->'props', '{}'::jsonb);
    if jsonb_typeof(v_props) <> 'object' or octet_length(v_props::text) > 2048 then
      continue;
    end if;

    if v_client is null or v_session is null then continue; end if;
    -- Constrain new payloads to known fields. Never store raw request metadata.
    if v_name in ('ad_loaded','ad_impression') then
      if coalesce(v_props->>'slot','') not in ('home','list','detail') then continue; end if;
      v_props := jsonb_build_object('slot',v_props->>'slot');
    elsif v_name in ('agenda_viewed','event_share_opened','album_opened') then
      v_props := '{}'::jsonb;
    end if;
    begin
      occurred := (v_row->>'created_at')::timestamptz;
    exception when data_exception then occurred := null;
    end;
    if occurred is null or occurred > now() + interval '5 minutes' then occurred := now(); end if;
    if occurred < now() - interval '7 days' then continue; end if;
    insert into analytics.events (client_event_id, user_id, session_id, name, props, created_at)
    values (v_client, v_uid, v_session, v_name, v_props, least(now(),occurred))
    on conflict (client_event_id) do nothing;

    get diagnostics v_wrote = row_count;
    v_inserted := v_inserted + v_wrote;
  end loop;

  return v_inserted;
end;
$$;

revoke all on function public.track_analytics_events(jsonb) from public, anon;
grant execute on function public.track_analytics_events(jsonb) to authenticated;
