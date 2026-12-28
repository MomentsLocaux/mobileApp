import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { buildPlan, distanceKm, FONTOY, IMAGES, SEED_ID, seedUuid } from './plan.mjs';

dotenv.config({ quiet: true });

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const CREDENTIALS = path.join(ROOT, '.credentials.json');
const PROD_REF = 'prymkgkafaovhzopslea';
const mode = process.argv[2] || 'preview';

function summarize(plan) {
  const buckets = { '0-5': 0, '5-20': 0, '20-40': 0, '40-80': 0, '80+': 0 };
  const times = {};
  plan.publicEvents.forEach((event) => {
    const km = event.km;
    const bucket = km <= 5 ? '0-5' : km <= 20 ? '5-20' : km <= 40 ? '20-40' : km <= 80 ? '40-80' : '80+';
    buckets[bucket] += 1;
    times[event.kind] = (times[event.kind] || 0) + 1;
  });
  return { buckets, times, counts: plan.counts, boundaries: plan.publicEvents.filter((event) => event.boundary).length };
}

function client() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (url !== `https://${PROD_REF}.supabase.co` && url !== `https://${PROD_REF}.supabase.co/`) {
    throw new Error(`Cible refusée. Le script n’écrit que sur le projet ${PROD_REF}.`);
  }
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY est absente.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function credentials() {
  try {
    return JSON.parse(await readFile(CREDENTIALS, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const password = randomBytes(18).toString('base64url');
    const value = { password, createdAt: new Date().toISOString() };
    await mkdir(ROOT, { recursive: true });
    await writeFile(CREDENTIALS, JSON.stringify(value, null, 2), { mode: 0o600, flag: 'wx' });
    return value;
  }
}

async function batches(rows, size, write) {
  for (let index = 0; index < rows.length; index += size) {
    const { error } = await write(rows.slice(index, index + size));
    if (error) throw new Error(error.message);
  }
}

function coverFor(event, index) {
  const pool = IMAGES[event.image] || IMAGES.heritage;
  return pool[index % pool.length];
}

async function checkImages() {
  const urls = [...new Set(Object.values(IMAGES).flat())];
  const failures = [];
  for (const url of urls) {
    const response = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-32' } });
    if (!response.ok && response.status !== 206) failures.push(`${response.status} ${url}`);
  }
  if (failures.length) throw new Error(`Images injoignables:\n${failures.join('\n')}`);
}

async function categoryMap(supabase) {
  const { data, error } = await supabase.from('event_category').select('id, slug');
  if (error) throw new Error(error.message);
  const rows = data || [];
  const find = (hint) => rows.find((row) => (row.slug || '').includes(hint)) || rows[0];
  return { rows, find };
}

async function columnExists(supabase, table, column) {
  const { error } = await supabase.from(table).select(column).limit(1);
  return !error;
}

async function seedUsers(supabase, plan, password) {
  for (const user of plan.users) {
    const { error } = await supabase.auth.admin.createUser({
      id: user.id,
      email: user.email,
      password,
      email_confirm: true,
      user_metadata: { display_name: user.name },
    });
    if (error && !/already|registered|exists/i.test(error.message)) throw new Error(`${user.email}: ${error.message}`);
    const existing = await supabase.auth.admin.getUserById(user.id);
    if (!existing.data?.user) throw new Error(`${user.email}: compte non créé (${error?.message || 'absent'})`);
    const profile = {
      display_name: user.name,
      city: user.city,
      bio: user.bio,
      avatar_url: `https://api.dicebear.com/9.x/notionists/png?seed=${encodeURIComponent(user.slug)}`,
      onboarding_completed: true,
      status: 'active',
    };
    const { data: row } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle();
    const { error: profileError } = row
      ? await supabase.from('profiles').update(profile).eq('id', user.id)
      : await supabase.from('profiles').insert({ id: user.id, ...profile });
    if (profileError) throw new Error(profileError.message);
  }
}

function categoryId(categories, event, index) {
  if (event.hint === 'insolite') {
    const rare = categories.rows.find((row) => /insolite|ephemere|atypique/i.test(row.slug || ''));
    if (rare) return rare.id;
  }
  return categories.rows[index % Math.max(categories.rows.length, 1)]?.id || null;
}

async function seedEvents(supabase, plan, categories) {
  const rows = plan.events.map((event, index) => ({
    id: event.id,
    creator_id: plan.users[event.creator].id,
    title: event.title,
    description: event.description,
    category: categoryId(categories, event, index),
    tags: event.tags,
    starts_at: event.starts,
    ends_at: event.ends,
    address: event.address,
    city: event.city,
    postal_code: event.postal,
    venue_name: event.venue,
    visibility: event.visibility,
    is_free: event.free,
    price: event.price,
    cover_url: coverFor(event, index),
    status: event.status,
    published_at: event.publishedAt,
    submission_source: 'community_suggest',
    latitude: event.status === 'published' ? 0 : event.lat,
    longitude: event.status === 'published' ? 0 : event.lon,
  }));
  await batches(rows, 40, (part) => supabase.from('events').upsert(part, { onConflict: 'id' }));
  const located = plan.events.filter((event) => event.status === 'published').map((event) => ({
    id: event.id,
    latitude: event.lat,
    longitude: event.lon,
  }));
  for (const row of located) {
    const { error } = await supabase.from('events').update({
      latitude: row.latitude,
      longitude: row.longitude,
    }).eq('id', row.id);
    if (error) throw new Error(error.message);
  }
}

async function seedSocial(supabase, plan, hasMemory) {
  await batches(plan.follows.map((row) => ({
    follower: plan.users[row.follower].id,
    following: plan.users[row.following].id,
  })), 50, (part) => supabase.from('follows').upsert(part, { onConflict: 'follower,following' }));
  const { error: blockError } = await supabase.from('user_blocks').upsert({
    blocker_id: plan.users[plan.block.blocker].id,
    blocked_id: plan.users[plan.block.blocked].id,
  }, { onConflict: 'blocker_id,blocked_id' });
  if (blockError) throw new Error(blockError.message);

  await batches(plan.likes.map((row) => ({
    user_id: plan.users[row.user].id,
    event_id: row.eventId,
  })), 80, (part) => supabase.from('event_likes').upsert(part, { onConflict: 'user_id,event_id' }));
  await batches(plan.interests.map((row) => ({
    user_id: plan.users[row.user].id,
    event_id: row.eventId,
  })), 40, (part) => supabase.from('event_interests').upsert(part, { onConflict: 'user_id,event_id' }));
  await batches(plan.agenda.map((event) => ({
    profile_id: plan.users[0].id,
    event_id: event.id,
  })), 20, (part) => supabase.from('favorites').upsert(part, { onConflict: 'profile_id,event_id' }));

  const posts = plan.photos.map((photo) => ({
    id: photo.id,
    event_id: photo.eventId,
    author_id: plan.users[photo.author].id,
    source: 'community',
    caption: photo.caption || null,
    status: 'draft',
    published_at: photo.publishedAt,
  }));
  await batches(posts, 40, (part) => supabase.from('event_album_posts').upsert(part, { onConflict: 'id' }));
  const submissions = plan.photos.map((photo, index) => ({
    id: seedUuid(`submission:${index}`),
    event_id: photo.eventId,
    author_id: plan.users[photo.author].id,
    album_post_id: photo.id,
    url: coverFor({ image: photo.image }, index + 1),
    status: 'approved',
    sort_order: 0,
  }));
  await batches(submissions, 40, (part) => supabase.from('event_media_submissions').upsert(part, { onConflict: 'id' }));

  const comments = [];
  if (hasMemory) {
    plan.stories.forEach((story) => comments.push({
      id: story.id,
      event_id: story.eventId,
      author_id: plan.users[story.author].id,
      message: story.message,
      is_memory: true,
      rating: null,
      parent_comment_id: null,
      created_at: story.createdAt,
    }));
  }
  plan.reviews.forEach((review) => comments.push({
    id: review.id,
    event_id: review.eventId,
    author_id: plan.users[review.author].id,
    message: review.message,
    rating: review.rating,
    parent_comment_id: null,
    created_at: review.createdAt,
    ...(hasMemory ? { is_memory: false } : {}),
  }));
  plan.chatter.forEach((comment) => comments.push({
    id: comment.id,
    event_id: comment.eventId,
    author_id: plan.users[comment.author].id,
    message: comment.message,
    rating: null,
    parent_comment_id: null,
    created_at: comment.createdAt,
    ...(hasMemory ? { is_memory: false } : {}),
  }));
  const storyIds = new Set(plan.stories.map((story) => story.id));
  const replies = hasMemory ? plan.replies : plan.replies.filter((reply) => !storyIds.has(reply.parentId));
  replies.forEach((reply) => comments.push({
    id: reply.id,
    event_id: reply.eventId,
    author_id: plan.users[reply.author].id,
    message: reply.message,
    rating: null,
    parent_comment_id: reply.parentId,
    created_at: reply.createdAt,
    ...(hasMemory ? { is_memory: false } : {}),
  }));
  await batches(comments, 80, (part) => supabase.from('event_comments').upsert(part, { onConflict: 'id' }));

  const reactions = plan.reactions.map((reaction) => ({
    post_id: reaction.postId,
    user_id: plan.users[reaction.user].id,
    reaction: reaction.reaction,
  }));
  await batches(reactions, 80, (part) => supabase.from('event_album_post_reactions').upsert(part, { onConflict: 'post_id,user_id' }));
  const totals = new Map();
  reactions.forEach((reaction) => {
    const current = totals.get(reaction.post_id) || { love: 0, applause: 0, fire: 0 };
    current[reaction.reaction] += 1;
    totals.set(reaction.post_id, current);
  });
  for (const [postId, count] of totals) {
    const { error } = await supabase.from('event_album_posts').update({
      reaction_love_count: count.love,
      reaction_applause_count: count.applause,
      reaction_fire_count: count.fire,
    }).eq('id', postId);
    if (error) throw new Error(error.message);
  }
}

async function preferences(supabase, plan, categories) {
  const slugs = categories.rows.map((row) => row.slug).filter(Boolean).slice(0, 2);
  for (const user of plan.users) {
    const { error } = await supabase.from('user_preferences').upsert({
      user_id: user.id,
      notify_social: false,
      notify_event_nearby: false,
      notify_followed_creator: false,
      preferred_category_slugs: user.primary ? slugs : [],
    }, { onConflict: 'user_id' });
    if (error) throw new Error(error.message);
  }
}

async function mention(plan) {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const password = (await credentials()).password;
  const user = plan.users[0];
  const session = createClient(url, anon, { auth: { persistSession: false } });
  const { error } = await session.auth.signInWithPassword({ email: user.email, password });
  if (error) throw new Error(error.message);
  const { error: insertError } = await session.from('event_comments').upsert(plan.mentionComments.map((comment) => ({
    id: comment.id,
    event_id: comment.eventId,
    author_id: user.id,
    message: comment.message,
    mentions: comment.mentions,
    rating: null,
    parent_comment_id: null,
  })), { onConflict: 'id' });
  if (insertError) throw new Error(insertError.message);
}

async function leakedNotifications(supabase, plan) {
  const ids = plan.events.map((event) => event.id);
  const seedUsers = new Set(plan.users.map((user) => user.id));
  let leaked = 0;
  for (let index = 0; index < ids.length; index += 40) {
    const part = ids.slice(index, index + 40);
    const { data, error } = await supabase.from('notifications').select('id, user_id, data').in('data->>eventId', part);
    if (error) return { checked: false, leaked: 0, reason: error.message };
    leaked += (data || []).filter((row) => !seedUsers.has(row.user_id)).length;
  }
  return { checked: true, leaked };
}

async function verify(supabase, plan) {
  const ids = plan.publicEvents.map((event) => event.id);
  const { data, error } = await supabase.from('events').select('id, latitude, longitude, status, visibility').in('id', ids);
  if (error) throw new Error(error.message);
  const buckets = { '0-5': 0, '5-20': 0, '20-40': 0, '40-80': 0, '80+': 0 };
  (data || []).forEach((event) => {
    const km = distanceKm(FONTOY, { lat: event.latitude, lon: event.longitude });
    buckets[km <= 5 ? '0-5' : km <= 20 ? '5-20' : km <= 40 ? '20-40' : km <= 80 ? '40-80' : '80+'] += 1;
  });
  const { count: users } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).like('id', '00000000-0000-0000-0000-000000000000');
  return { stored: data?.length || 0, buckets, profileProbe: users };
}

async function cleanup(supabase, plan, apply) {
  const userIds = plan.users.map((user) => user.id);
  const eventIds = plan.events.map((event) => event.id);
  const postIds = plan.photos.map((photo) => photo.id);
  const commentIds = [
    ...plan.stories, ...plan.reviews, ...plan.chatter, ...plan.replies, ...plan.mentionComments,
  ].map((row) => row.id);
  const report = { users: userIds.length, events: eventIds.length, posts: postIds.length, comments: commentIds.length, apply };
  if (!apply) return report;
  const drop = async (table, column, values) => {
    for (let index = 0; index < values.length; index += 80) {
      const { error } = await supabase.from(table).delete().in(column, values.slice(index, index + 80));
      if (error && !/does not exist|schema cache/i.test(error.message)) throw new Error(`${table}: ${error.message}`);
    }
  };
  await drop('event_album_post_reactions', 'post_id', postIds);
  await drop('event_comments', 'id', commentIds);
  await drop('event_media_submissions', 'album_post_id', postIds);
  await drop('event_album_posts', 'id', postIds);
  await drop('favorites', 'event_id', eventIds);
  await drop('event_likes', 'event_id', eventIds);
  await drop('event_interests', 'event_id', eventIds);
  await drop('follows', 'follower', userIds);
  await drop('user_blocks', 'blocker_id', userIds);
  await drop('notifications', 'user_id', userIds);
  await drop('user_preferences', 'user_id', userIds);
  await drop('territory_daily_gems', 'user_id', userIds);
  await drop('events', 'id', eventIds);
  for (const id of userIds) {
    const { error } = await supabase.auth.admin.deleteUser(id);
    if (error && !/not found/i.test(error.message)) throw new Error(error.message);
  }
  return report;
}

async function main() {
  const plan = buildPlan(new Date());
  if (mode === 'preview') {
    console.log(JSON.stringify({
      target: `https://${PROD_REF}.supabase.co`,
      environment: 'production',
      marker: SEED_ID,
      writes: false,
      ...summarize(plan),
    }, null, 2));
    return;
  }
  const args = process.argv.slice(3);
  const apply = args.length === 2 && args[0] === '--yes' && args[1] === SEED_ID;
  if (mode === 'seed' && !apply) {
    throw new Error('Écriture en production bloquée. Vérifier la prévisualisation et confirmer le lot avec --yes ' + SEED_ID);
  }
  const supabase = client();
  if (mode === 'cleanup') {
    const report = await cleanup(supabase, plan, apply);
    console.log(JSON.stringify(report, null, 2));
    if (!apply) console.log('Simulation seulement. Pour effacer : node scripts/seed-home/run.mjs cleanup --yes home-seed-fontoy');
    return;
  }
  if (mode === 'verify') {
    console.log(JSON.stringify(await verify(supabase, plan), null, 2));
    return;
  }
  if (mode !== 'seed') throw new Error(`Mode inconnu : ${mode}`);

  await checkImages();
  const password = (await credentials()).password;
  const categories = await categoryMap(supabase);
  const hasMemory = await columnExists(supabase, 'event_comments', 'is_memory');
  const hasMentions = await columnExists(supabase, 'event_comments', 'mentions');
  await seedUsers(supabase, plan, password);
  await preferences(supabase, plan, categories);
  await seedEvents(supabase, plan, categories);
  await seedSocial(supabase, plan, hasMemory);
  if (hasMentions) await mention(plan);
  const leak = await leakedNotifications(supabase, plan);
  const primary = plan.users[0];
  console.log(JSON.stringify({
    marker: SEED_ID,
    target: PROD_REF,
    primary: primary.email,
    passwordFile: CREDENTIALS,
    hasMemory,
    hasMentions,
    leak,
    ...summarize(plan),
  }, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
