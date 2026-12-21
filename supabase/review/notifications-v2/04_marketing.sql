-- Adapt the console's current campaign dispatch. The final gate is nv2_claim.

CREATE OR REPLACE FUNCTION public.marketing_dispatch_campaign(p_campaign_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_campaign public.marketing_campaigns%rowtype;
  rec record;
  v_sent integer := 0;
  v_notification uuid;
  v_open integer;
begin
  if not (
    public.is_moderator() is true
    or session_user in ('postgres', 'supabase_admin')
    or coalesce(auth.role(), '') = 'service_role'
  ) then
    raise exception 'not allowed';
  end if;

  select * into v_campaign
  from public.marketing_campaigns
  where id = p_campaign_id
  for update;

  if not found or v_campaign.status = 'cancelled' or v_campaign.channel <> 'push' then
    return 0;
  end if;

  -- A pause must not mark scheduled campaigns sent or consume the audience.
  if not exists(select from nv2.controls where feature='marketing' and
    ((mode='live' and release_approved) or (mode='test' and v_campaign.bypass_fatigue))) then return 0; end if;
  if v_campaign.status not in ('sending','scheduled') or v_campaign.scheduled_at>now() then
    return 0;
  end if;

  if not exists (
    select 1 from public.marketing_campaign_recipients where campaign_id = p_campaign_id
  ) then
    insert into public.marketing_campaign_recipients (campaign_id, user_id, status)
    select p_campaign_id, p.id, 'pending'
    from public.profiles p
    left join public.user_preferences up on up.user_id = p.id
    left join public.profile_demographics d on d.user_id = p.id
    left join auth.users u on u.id = p.id
    join public.marketing_segments s on s.id = v_campaign.segment_id
    where public.marketing_person_in_segment(
      p.city, p.region, p.role::text, p.pro_subtype, p.status::text, p.created_at,
      coalesce(up.push_enabled, true), coalesce(up.email_enabled, true),
      coalesce(up.preferred_category_slugs, '{}'::text[]), up.notify_radius_km,
      d.age_band, d.household, d.life_situation, s.definition,
      p.id, u.email::text
    );
  end if;

  for rec in
    select
      r.user_id,
      coalesce(up.push_enabled,false) and coalesce(up.notify_marketing,false) as consent
    from public.marketing_campaign_recipients r
    left join public.user_preferences up on up.user_id = r.user_id
    where r.campaign_id = p_campaign_id
      and (
        r.status = 'pending'
        or (r.status = 'deferred' and r.notify_at <= now())
      )
  loop
    if not rec.consent or not nv2.allowed('marketing',rec.user_id)
      or (v_campaign.bypass_fatigue and not exists(select from nv2.testers where user_id=rec.user_id and enabled))
      or v_campaign.expires_at<=now() then
      update public.marketing_campaign_recipients set status='excluded',reason='push_disabled',notify_at=null,updated_at=now()
      where campaign_id=p_campaign_id and user_id=rec.user_id;
    else
      insert into public.notifications (user_id, type, title, body, data)
      values (
        rec.user_id,
        'system',
        v_campaign.title,
        v_campaign.body,
        jsonb_strip_nulls(jsonb_build_object(
          'kind', 'marketing_campaign',
          'campaignId', p_campaign_id,
          'bypassFatigue', case when v_campaign.bypass_fatigue then true else null end
        ))
      )
      returning id into v_notification;

      update public.marketing_campaign_recipients
      set status = 'sent', reason = null, notify_at = null, notification_id = v_notification, updated_at = now()
      where campaign_id = p_campaign_id and user_id = rec.user_id;

      v_sent := v_sent + 1;
    end if;
  end loop;

  select count(*) into v_open
  from public.marketing_campaign_recipients
  where campaign_id = p_campaign_id and status in ('pending', 'deferred');

  if v_open = 0 then
    update public.marketing_campaigns
    set status = 'sent', sent_at = coalesce(sent_at, now()), updated_at = now()
    where id = p_campaign_id;
  else
    update public.marketing_campaigns
    set status = 'sending', updated_at = now()
    where id = p_campaign_id;
  end if;

  return v_sent;
end;
$function$;
CREATE OR REPLACE FUNCTION public.marketing_preview_audience(p_definition jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_segment integer := 0;
  v_now integer := 0;
  v_quiet integer := 0;
  v_push integer := 0;
  v_budget integer := 0;
  v_sample jsonb := '[]'::jsonb;
  rec record;
  v_max integer;
  v_today integer;
  v_quiet_until timestamptz;
  v_bucket text;
begin
  if public.is_moderator() is not true then
    raise exception 'not allowed';
  end if;

  for rec in
    select
      p.id,
      p.display_name, up.notify_marketing,up.notification_timezone,
      p.city,
      p.region,
      p.role::text as role,
      p.pro_subtype,
      p.status::text as status,
      p.created_at,
      u.email::text as account_email,
      coalesce(up.push_enabled, true) as push_enabled,
      coalesce(up.email_enabled, true) as email_enabled,
      coalesce(up.preferred_category_slugs, '{}'::text[]) as categories,
      up.notify_radius_km,
      up.quiet_hours_start,
      up.quiet_hours_end,
      coalesce(up.max_push_per_day, 3) as max_push_per_day,
      d.age_band,
      d.household,
      d.life_situation
    from public.profiles p
    left join public.user_preferences up on up.user_id = p.id
    left join public.profile_demographics d on d.user_id = p.id
    left join auth.users u on u.id = p.id
  loop
    if not public.marketing_person_in_segment(
      rec.city, rec.region, rec.role, rec.pro_subtype, rec.status, rec.created_at,
      rec.push_enabled, rec.email_enabled, rec.categories, rec.notify_radius_km,
      rec.age_band, rec.household, rec.life_situation, p_definition,
      rec.id, rec.account_email
    ) then
      continue;
    end if;

    v_segment := v_segment + 1;
    v_max := rec.max_push_per_day;
    v_today := nv2.used(rec.id,rec.notification_timezone);
    v_quiet_until := nv2.quiet_until(rec.notification_timezone,rec.quiet_hours_start,rec.quiet_hours_end,now());

    if not rec.push_enabled or rec.notify_marketing is not true or not nv2.allowed('marketing',rec.id) then
      v_bucket := 'push';
      v_push := v_push + 1;
    elsif rec.quiet_hours_start is not null
      and rec.quiet_hours_end is not null
      and rec.quiet_hours_start = rec.quiet_hours_end then
      v_bucket := 'quiet';
      v_quiet := v_quiet + 1;
    elsif v_quiet_until is not null then
      v_bucket := 'quiet';
      v_quiet := v_quiet + 1;
    elsif v_max > 0 and v_today >= v_max then
      v_bucket := 'budget';
      v_budget := v_budget + 1;
    else
      v_bucket := 'now';
      v_now := v_now + 1;
    end if;

    if jsonb_array_length(v_sample) < 8 then
      v_sample := v_sample || jsonb_build_array(jsonb_build_object(
        'displayName', rec.display_name,
        'city', rec.city,
        'bucket', v_bucket
      ));
    end if;
  end loop;

  return jsonb_build_object(
    'segmentCount', v_segment,
    'eligibleNow', v_now,
    'deferredQuiet', v_quiet,
    'excludedPush', v_push,
    'excludedBudget', v_budget,
    'sample', v_sample
  );
end;
$function$;

revoke all on function public.marketing_preview_audience(jsonb),public.marketing_dispatch_campaign(uuid) from public,anon;
grant execute on function public.marketing_preview_audience(jsonb),public.marketing_dispatch_campaign(uuid) to authenticated,service_role;
