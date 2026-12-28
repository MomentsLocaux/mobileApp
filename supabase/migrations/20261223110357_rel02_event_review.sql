-- REL-02. Existing public objects and legacy clients remain untouched.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-review', 'event-review', false, 10485760, array['image/jpeg']);

create policy review_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'event-review' and public.is_profile_active((select auth.uid()))
  and name ~ ('^' || (select auth.uid())::text || '/(poster|contrib)-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]jpg$')
);

create policy review_preview on storage.objects for select to authenticated
using (
  bucket_id = 'event-review' and public.is_profile_active((select auth.uid()))
  and (split_part(name, '/', 1) = (select auth.uid())::text or (select public.is_moderator()))
);

-- Bind an explicit moderation decision to one immutable storage object.
-- Neither self-declared status on INSERT nor replacing a published cover grants access.
create table public.review_media_grants (
  object_id uuid primary key references storage.objects(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  submission_id uuid references public.event_media_submissions(id) on delete cascade,
  media_url text not null,
  approved_at timestamptz not null default now()
);
alter table public.review_media_grants enable row level security;
revoke all on public.review_media_grants from public, anon, authenticated;

create function public.record_review_media() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  link text;
  owner_prefix text;
  target uuid;
  submission uuid;
  path text;
begin
  if tg_table_name = 'events' then
    link := new.cover_url;
    owner_prefix := new.creator_id::text || '/poster-';
    target := new.id;
  else
    link := new.url;
    owner_prefix := new.author_id::text || '/contrib-';
    target := new.event_id;
    submission := new.id;
  end if;
  if public.is_moderator() is not true or public.is_profile_active(auth.uid()) is not true then
    return new;
  end if;
  path := split_part(link, '/functions/v1/review-media?path=', 2);
  if starts_with(path, owner_prefix) then
    insert into public.review_media_grants(object_id, event_id, submission_id, media_url)
    select id, target, submission, link from storage.objects
    where bucket_id = 'event-review' and name = path
    on conflict (object_id) do update set event_id = excluded.event_id,
      submission_id = excluded.submission_id, media_url = excluded.media_url, approved_at = now();
  end if;
  return new;
end $$;
revoke all on function public.record_review_media() from public, anon, authenticated;

create trigger review_poster after update on public.events for each row
when (new.status = 'published' and new.cover_url like '%/functions/v1/review-media?path=%'
  and (old.status is distinct from new.status or old.cover_url is distinct from new.cover_url))
execute function public.record_review_media();

create trigger review_contribution after update on public.event_media_submissions for each row
when (new.status = 'approved' and old.status is distinct from new.status
  and new.url like '%/functions/v1/review-media?path=%')
execute function public.record_review_media();

create function public.review_media_visible(object_path text, canonical_url text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from storage.objects o
    join public.review_media_grants g on g.object_id = o.id
    join public.events e on e.id = g.event_id
    left join public.event_media_submissions s on s.id = g.submission_id
    where o.bucket_id = 'event-review' and o.name = object_path and g.media_url = canonical_url
      and e.status = 'published' and e.visibility = 'public' and e.cancelled_at is null
      and ((g.submission_id is null and e.cover_url = g.media_url)
        or (s.event_id = e.id and s.status = 'approved' and s.url = g.media_url
          and exists (select 1 from public.event_media m where m.event_id = e.id and m.url = s.url)))
  )
$$;
revoke all on function public.review_media_visible(text,text) from public, anon, authenticated;
grant execute on function public.review_media_visible(text,text) to service_role;
