// Purely in memory. Uses the same two PGlite versions as the notifications lab.
const { PGlite } = require('@electric-sql/pglite');
const { postgis } = require('@electric-sql/pglite-postgis');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const db = new PGlite({ extensions: { postgis } });
const apply = path => db.exec(fs.readFileSync(path, 'utf8'));
const scalar = async (q, args=[]) => Object.values((await db.query(q,args)).rows[0])[0];
const admin = '00000000-0000-4000-8000-000000000001';
const user = '00000000-0000-4000-8000-000000000002';
const actor = id => scalar("select set_config('app.actor',$1,false)",[id]);
async function test(){
 await apply('audits/notifications-v2/fixture.sql');
 await db.exec(`
   set timezone='Europe/Paris';
   create schema analytics;
   create table analytics.events(client_event_id uuid unique,user_id uuid,session_id uuid,name text,props jsonb,created_at timestamptz);
   create schema nv2;
   create table nv2.testers(user_id uuid,enabled boolean);
   insert into auth.users(id) select id from profiles;
   alter table events add column tags text[], add column cancelled_at timestamptz, add column is_free bool, add column cover_url text;
 `);
 await apply('supabase/migrations/20261216110000_territory_daily_gem.sql');
 for(const file of fs.readdirSync('supabase/review/engagement').filter(f=>f.endsWith('.sql')).sort()){
   console.log(file);
   await apply('supabase/review/engagement/'+file);
 }
 await actor(user);
 const track = "select track_analytics_events(jsonb_build_array(jsonb_build_object('client_event_id',$1::uuid,'session_id',$2::uuid,'name','ad_impression','created_at',now()-interval '1 day','props',jsonb_build_object('slot','home','lat',0))))";
 assert.equal(await scalar(track,[user,user]),1);
 assert.equal(await scalar(track,[user,user]),0);
 assert.deepEqual(await scalar('select props from analytics.events'),{slot:'home'});
 assert.equal(await scalar('select created_at::date=current_date-1 from analytics.events'),true);
 await db.query('update user_preferences set analytics_opt_out=true where user_id=$1',[user]);
 assert.equal(await scalar(track,[admin,user]),0);
 await assert.rejects(scalar('select engagement_pilot()'),/forbidden/);
 await actor(admin);
 assert.equal((await scalar('select engagement_pilot()')).usage,null);
 await db.exec(`
    insert into profiles(id,region,created_at) select gen_random_uuid(),'Pilot',current_date-15 from generate_series(1,20);
    insert into analytics.events
    select gen_random_uuid(),id,id,'app_opened','{"platform":"ios","version":"1"}',created_at from profiles where region='Pilot';
    insert into analytics.events
    select gen_random_uuid(),id,id,'notification_opened','{"source":"push","digest":true}',created_at from profiles where region='Pilot';
    insert into analytics.events
    select gen_random_uuid(),id,id,'event_favorited','{}',created_at+interval '1 second' from profiles where region='Pilot' order by id limit 10;
    insert into analytics.events
    select gen_random_uuid(),id,gen_random_uuid(),'app_opened','{"platform":"ios","version":"1"}',created_at+interval '8 days' from profiles where region='Pilot' order by id limit 10;
 `);
 const report=await scalar("select engagement_pilot('ios','1','pilot')");
 assert.equal(report.usage.mau,20);
 assert.equal(report.usage.recap_sessions,20);
 assert.equal(report.usage.recap_saved,10);
 assert.equal(report.rates.find(r=>r.age===13 && r.segment==='push').hits,10);
 assert.equal(report.usage.days,30);
 assert.equal(report.rates.find(r=>r.age===13 && r.segment==='saved').hits,10);
 assert.equal(report.rates.find(r=>r.age===13 && r.segment==='unsaved').hits,0);
 assert.equal(report.rates.some(r=>r.age===30),false);
 assert.equal((await scalar("select engagement_pilot('android')")).usage,null);
 await actor(user);
 await db.exec(`insert into events(title,location,starts_at,cover_url,is_free)
 select 'event '||i,'POINT(7.76 48.58)',now()+interval '3 days','https://example.org/a.jpg',true from generate_series(1,3) i`);
 const gem="select get_territory_gem(48.58,7.76,20,current_date,current_date::timestamptz,now(),true)";
 const first=await scalar(gem);
 assert.equal(first.status,'revealed');
 assert.deepEqual(await scalar(gem),first);
 await db.query('update events set cancelled_at=now() where id=$1',[first.event_id]);
 const next=await scalar(gem);
 assert.equal(next.replaced,true);
 assert.notEqual(next.event_id,first.event_id);
 const overview=await scalar("select get_territory_overview(48.58,7.76,20,current_date::timestamptz,now(),now()-interval '1 day')");
 assert.equal(overview.since_count,2);
 assert.equal(overview.since_ids.includes(first.event_id),false);
 assert.equal(overview.recent_count,2);
 const later=await scalar("select get_territory_gem(48.58,7.76,20,current_date+1,(current_date+1)::timestamptz,now()+interval '1 day',true)");
 assert.equal(later.status,'revealed');
 assert.notEqual(later.event_id,next.event_id);
 console.log('PASS',await scalar('select version()'));
}
test().catch(error=>{console.error(error.message,error.where,error.stack?.slice(0,350)); process.exitCode=1;}).finally(()=>db.close());
