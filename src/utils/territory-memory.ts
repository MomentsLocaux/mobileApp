const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTTP_URL = /^https?:\/\/\S+$/i;

export type TerritoryMemory = {
  kind: 'photo' | 'story' | 'review';
  eventTitle: string;
  body: string;
  authorName: string;
  authorId: string;
  avatarUrl: string;
  city: string;
  rating: number | null;
  selected: 'love' | 'applause' | 'fire' | null;
  legacy: boolean;
  postId: string;
  eventId: string;
  viewKey: string;
  title: string;
  imageUrl: string;
  loveCount: number;
  applauseCount: number;
  fireCount: number;
  commentCount: number;
  publishedAt: string;
};

export const asCount = (value: unknown) => {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
};

export const asText = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export const asUuid = (value: unknown) => {
  const text = asText(value);
  return UUID.test(text) ? text : '';
};

export const asViewKey = (value: unknown) => {
  const text = asText(value);
  const [prefix, id] = text.split(':');
  if ((prefix === 'submission' || prefix === 'official') && id && UUID.test(id)) return text;
  return '';
};

export const parseMemory = (value: unknown): TerritoryMemory | null => {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const postId = asUuid(row.post_id);
  const eventId = asUuid(row.event_id);
  if (row.kind != null && !['story', 'photo', 'review'].includes(String(row.kind))) return null;
  const kind = row.kind === 'story' || row.kind === 'review' ? row.kind : 'photo';
  const viewKey = kind === 'photo' ? asViewKey(row.view_key) : 'comment:' + postId;
  if (kind !== 'photo' && !asText(row.body)) return null;
  if (kind === 'review' && (!Number.isInteger(row.rating) || Number(row.rating) < 1 || Number(row.rating) > 5)) return null;
  const title = asText(row.title);
  const imageUrl = asText(row.image_url);
  const publishedAt = asText(row.published_at);
  if (!postId || !eventId || !viewKey || !title || (kind === 'photo' && !HTTP_URL.test(imageUrl)) || !Number.isFinite(Date.parse(publishedAt))) return null;
  return {
    kind, legacy: !row.kind,
    eventTitle: asText(row.event_title) || title,
    body: asText(row.body),
    rating: kind === 'review' ? asCount(row.rating) : null,
    authorId: asUuid(row.author_id),
    authorName: asText(row.author_name) || 'Membre',
    avatarUrl: asText(row.avatar_url),
    city: asText(row.city),
    selected: row.selected === 'love' || row.selected === 'fire' || row.selected === 'applause' ? row.selected : null,
    postId,
    eventId,
    viewKey,
    title,
    imageUrl,
    loveCount: asCount(row.love_count),
    applauseCount: asCount(row.applause_count),
    fireCount: asCount(row.fire_count),
    commentCount: asCount(row.comment_count),
    publishedAt,
  };
};


export const MEMORY_PAGE_SIZE = 12;

// Keep the discovery carousel varied without discarding rows from the full reader.
export function memoryPreview(items: TerritoryMemory[]) {
  const events = new Map<string, number>();
  const authors = new Map<string, number>();
  return items.filter(item => {
    const eventCount = events.get(item.eventId) ?? 0;
    const authorCount = authors.get(item.authorId) ?? 0;
    if (eventCount >= 2 || authorCount >= 2) return false;
    events.set(item.eventId, eventCount + 1);
    if (item.authorId) authors.set(item.authorId, authorCount + 1);
    return true;
  });
}

export function mergeMemoryPage(items: TerritoryMemory[], page: TerritoryMemory[]) {
  const seen = new Set(items.map(item => item.postId));
  const next = [...items];
  for (const item of page) {
    if (seen.has(item.postId)) continue;
    seen.add(item.postId);
    next.push(item);
  }
  return next;
}

// Only rotate the preview. Keep the full feed in server order for cursor pagination.
export function rotatePreview<T>(rows: T[], visits: number) {
  if (rows.length < 2) return rows;
  const offset = visits % rows.length;
  return [...rows.slice(offset), ...rows.slice(0, offset)];
}
