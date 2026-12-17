// Offsets count Unicode code points, as PostgreSQL does. TextInput uses UTF-16.
export type Mention = { id: string; name: string; start: number };
export type MentionFriend = { id: string; display_name: string; avatar_url: string | null };
export const MAX_MENTIONS = 5;

export function mentionQuery(text: string, caret: number) {
  const match = /(?:^|[^\p{L}\p{N}_@])@([\p{L}\p{M}\p{N}.'’ -]{0,120})$/u.exec(text.slice(0, caret));
  if (!match) return null;
  return { query: match[1], start: caret - match[1].length - 1, end: caret };
}

export function validMentions(text: string, mentions: Mention[]) {
  const chars = Array.from(text);
  let end = 0;
  return mentions.filter(m => {
    const next = m.start + Array.from(m.name).length + 1;
    if (m.start < end || chars.slice(m.start, next).join('') !== '@' + m.name ||
        /[\p{L}\p{N}_@]/u.test(chars[m.start - 1] ?? '') ||
        /[\p{L}\p{N}_]/u.test(chars[next] ?? '')) return false;
    end = next;
    return true;
  });
}

// Preserve only selections untouched by an edit. Typed names alone never notify.
export function editMentions(before: string, after: string, mentions: Mention[]): Mention[] {
  if (!mentions.length) return [];
  const a = Array.from(before);
  const b = Array.from(after);
  let left = 0;
  let right = 0;
  while (left < a.length && a[left] === b[left]) left++;
  while (right < Math.min(a.length, b.length) - left && a[a.length - right - 1] === b[b.length - right - 1]) right++;
  return validMentions(after, mentions.flatMap(m => {
    if (m.start + Array.from(m.name).length + 1 <= left) return [m];
    return m.start >= a.length - right ? [{ ...m, start: m.start + b.length - a.length }] : [];
  }));
}

export function insertMention(text: string, mentions: Mention[], token: NonNullable<ReturnType<typeof mentionQuery>>, friend: MentionFriend) {
  if (mentions.length >= MAX_MENTIONS) return null;
  const before = text.slice(0, token.start);
  const suffix = text.slice(token.end);
  const prefix = before + '@' + friend.display_name + (suffix.startsWith(' ') ? '' : ' ');
  const value = prefix + suffix;
  const selected = { id: friend.id, name: friend.display_name, start: Array.from(before).length };
  const next = [...editMentions(text, value, mentions), selected].sort((a, b) => a.start - b.start);
  return { value, mentions: next, caret: prefix.length };
}

export function mentionPayload(text: string, mentions: Mention[] = []) {
  if (!mentions.length) return {};
  const trimmed = text.trim();
  const shift = Array.from(text).length - Array.from(text.trimStart()).length;
  return { mentions: validMentions(trimmed, mentions.map(m => ({ ...m, start: m.start - shift }))) };
}
