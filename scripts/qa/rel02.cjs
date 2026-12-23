// Run with @electric-sql/pglite on NODE_PATH. In-memory database only.
const { PGlite } = require('@electric-sql/pglite');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const db = new PGlite();
const owner = crypto.randomUUID(), mod = crypto.randomUUID(), other = crypto.randomUUID();
const poster = owner + '/poster-' + crypto.randomUUID() + '.jpg';
const photo = owner + '/contrib-' + crypto.randomUUID() + '.jpg';
const url = 'https://qa.invalid/functions/v1/review-media?path=';
const run = sql => db.exec(sql);
const login = id => run("set test.uid = '" + id + "'");
async function check(path, expected) {
  const { rows } = await db.query('select public.review_media_visible($1,$2) ok', [path,url+path]);
  assert.equal(rows[0].ok, expected);
}
async function test() {
  await run(`
    create role anon; create role authenticated; create role service_role;
    create schema storage; create schema auth;
    create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
    create function public.is_profile_active(uuid) returns boolean language sql as $$select true$$;
    create function public.is_moderator() returns boolean language sql as $$select auth.uid() = '${mod}'$$;
    create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,unique(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema storage,auth to authenticated,anon;
    grant all on storage.objects to authenticated,anon;
    create table public.event_media(event_id uuid,url text);
    create table public.events(id uuid primary key default gen_random_uuid(),creator_id uuid,cover_url text,status text,visibility text default 'public',cancelled_at timestamptz);
    create table public.event_media_submissions(id uuid primary key default gen_random_uuid(),event_id uuid,author_id uuid,url text,status text);
  `);
  await run(readFileSync('supabase/migrations/20261223110357_rel02_event_review.sql','utf8'));
  await login(owner);
  await run(`set role authenticated; insert into storage.objects(bucket_id,name) values ('event-review','${poster}'),('event-review','${photo}')`);
  async function count(n) {
    assert.equal((await db.query('select * from storage.objects')).rows.length,n);
  }
  await count(2);
  await login(other);
  await count(0);
  await assert.rejects(run(`insert into storage.objects(bucket_id,name) values ('event-review','${owner}/poster-${crypto.randomUUID()}.jpg')`),/row-level security/);
  await assert.rejects(check(photo,true),/permission denied/);
  await login(mod);
  await count(2);
  await run('set role anon');
  await count(0);
  await run('reset role');
  await login(owner);
  await run(`insert into events(creator_id, cover_url, status) values ('${owner}','${url+poster}','pending');
    insert into event_media_submissions(event_id,author_id,url,status) select id,'${owner}','${url+photo}','pending' from events;`);
  await check(photo,false); await check(poster,false);
  await run("update events set status='published'; update event_media_submissions set status='approved'");
  await check(photo,false); await check(poster,false);
  await login(mod);
  await run("update events set status='pending'; update event_media_submissions set status='pending'; update events set status='published'");
  await check(poster,true); await check(photo,false);
  await run("update event_media_submissions set status='approved'");
  await check(photo,false);
  await run("insert into event_media select event_id,url from event_media_submissions");
  await check(photo,true);
  await run("update event_media set url='withdrawn'");
  await check(photo,false);
  await run("update event_media set url=(select url from event_media_submissions)");
  await check(photo,true);
  await run("update events set cancelled_at=now()");
  await check(photo,false); await check(poster,false);
  await run("update events set cancelled_at=null,visibility='private'");
  await check(photo,false); await check(poster,false);
  await run("update events set visibility='public',cover_url=null; update event_media_submissions set status='rejected'");
  await check(photo,false); await check(poster,false);
  console.log('REL-02 SQL OK');
}
test().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(()=>db.close());
