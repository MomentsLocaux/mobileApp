export const PAGE_SIZE = 20;
export const DAY = 86400000;
export type Publication = { id: string; published_at: string };

// Input is already ordered by publication date and id. Widen only when the area is quiet.
export function publicationQueue(rows: Publication[], views: Record<string, number>, now: number) {
  const valid = rows.filter((row) => {
    const age = now - Date.parse(row.published_at);
    return age >= 0 && age <= 60 * DAY;
  });
  const within = (days: number) => valid.filter((row) => Date.parse(row.published_at) >= now - days * DAY);
  const recent = within(30);
  const catalogue = recent.length < 5 ? valid : recent;
  const days = [7, 15].find((d) => within(d).length >= PAGE_SIZE);
  const first = days ? within(days) : catalogue;
  const unseenFirst = (list: Publication[]) => [
    ...list.filter((row) => !views[row.id]),
    ...list.filter((row) => views[row.id]),
  ];
  const head = unseenFirst(first).slice(0, PAGE_SIZE);
  const used = new Set(head.map((row) => row.id));
  return [...head, ...unseenFirst(catalogue.filter((row) => !used.has(row.id)))];
}

export function publicationSubtitle(
  rows: Publication[],
  views: Record<string, number>,
  since: string | null,
) {
  const unseen = rows.filter((row) => !views[row.id]);
  if (!unseen.length) return 'Tu es à jour dans ton coin !';
  if (!since && unseen.length === rows.length) return 'Découvre les dernières sorties du coin';
  const count = since ? unseen.filter((row) => Date.parse(row.published_at) > Date.parse(since)).length : 0;
  if (count)
    return count === 1
      ? '1 nouveauté depuis ta dernière visite'
      : count + ' nouveautés depuis ta dernière visite';
  return unseen.length === 1
    ? 'Encore une sortie à découvrir'
    : 'Encore ' + unseen.length + ' sorties à découvrir';
}

// Keep the cursor in the original sequence. Hiding the current item advances to
// the next visible item, including the first item of a page still being fetched.
export function publicationPosition<T extends { id: string }>(
  loaded: T[],
  cursor: number,
  hidden: ReadonlySet<string>,
) {
  const events: T[] = [];
  const positions: number[] = [];
  let index = 0;
  loaded.forEach((item, position) => {
    if (hidden.has(item.id)) return;
    if (position < cursor) index++;
    events.push(item);
    positions.push(position);
  });
  return { events, positions, index };
}
