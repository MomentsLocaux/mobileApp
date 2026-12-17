import { memoryPreview, type TerritoryMemory } from './territory-memory';

export type Friend = { name: string; avatar: string | null };
export type FriendHint = { label: string; people: Friend[]; recent: boolean };
export type FriendActivity = { authors: Set<string>; hints: Record<string, FriendHint> };
export type FriendRow = FriendHint & { eventId: string; title: string; memory?: TerritoryMemory };
type Candidate = { id: string; title: string; starts_at: string };

export function parseFriendActivity(data: unknown): FriendActivity {
  const result: FriendActivity = { authors: new Set(), hints: {} };
  if (!data || typeof data !== 'object') return result;
  const { authors, events } = data as { authors?: unknown; events?: unknown };
  if (Array.isArray(authors)) for (const id of authors) if (typeof id === 'string' && id) result.authors.add(id);
  if (!Array.isArray(events)) return result;
  for (const row of events) {
    if (!row || typeof row.event_id !== 'string') continue;
    const people: Friend[] = Array.isArray(row.people) ? row.people.slice(0, 2).map((person: Friend) => ({
      name: person?.name?.trim() || 'Un ami', avatar: person?.avatar || null,
    })) : [];
    // The heart writes both a like and a save. Never add the two totals.
    const { saves, likes } = row;
    let label = '';
    if (saves > likes) label = saves === 1 ? 'Un ami a enregistré cette sortie' : saves + ' amis ont enregistré cette sortie';
    else if (likes > 2) label = likes + ' amis aiment cette sortie';
    else if (likes === 2) label = people.length === 2 ? people[0].name + ' et ' + people[1].name + ' aiment cette sortie' : '2 amis aiment cette sortie';
    else if (likes === 1) label = (people[0]?.name || 'Un ami') + ' aime cette sortie';
    if (label) result.hints[row.event_id] = { label, people: saves > likes ? [] : people, recent: row.recent === true };
  }
  return result;
}

const week = 7 * 86400000;
export function homeFriendContent(activity: FriendActivity, memories: TerritoryMemory[], pool: Candidate[], featured: string[], now: number) {
  const used = new Set(featured);
  const rows: FriendRow[] = [];
  const friends = memories.filter(m => activity.authors.has(m.authorId));
  // Feature one friend in the carousel. Other recent memories can open directly from the list.
  const first = friends[0] ?? memories[0];
  if (first) used.add(first.eventId);
  const choices: FriendRow[] = [];
  for (const memory of friends) {
    if (memory === first || used.has(memory.eventId) || now - Date.parse(memory.publishedAt) > week) continue;
    const action = memory.kind === 'review' ? ' a donné son avis' : memory.kind === 'photo' ? ' a partagé une photo' : ' a partagé un témoignage';
    choices.push({ eventId: memory.eventId, title: memory.eventTitle, memory, recent: true,
      label: memory.authorName + action, people: [{ name: memory.authorName, avatar: memory.avatarUrl }] });
  }
  const events = pool.filter(event => {
    const until = Date.parse(event.starts_at) - now;
    return !used.has(event.id) && activity.hints[event.id]?.recent && until > 0 && until <= week;
  }).sort((a,b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  for (let i = 0; rows.length < 4 && (i < choices.length || i < events.length); i++) {
    const event = events[i];
    for (const row of [choices[i], event && { eventId: event.id, title: event.title, ...activity.hints[event.id] }]) {
      if (!row || used.has(row.eventId) || rows.length === 4) continue;
      used.add(row.eventId);
      rows.push(row);
    }
  }
  const listed = new Set(rows.map(row => row.eventId));
  const preview = memoryPreview([...friends, ...memories.filter(m => !activity.authors.has(m.authorId))]
    .filter(m => !listed.has(m.eventId)));
  return { preview, rows };
}
