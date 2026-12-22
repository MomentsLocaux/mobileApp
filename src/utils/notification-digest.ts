export const digestLabels = {
  new: 'Les nouveautés', upcoming: 'À ne pas manquer', live: 'En ce moment',
  today: 'Aujourd’hui', next: 'Demain et après-demain', week: 'Dans les 7 prochains jours',
};

export type DigestEntry = {
  id: string;
  zone: 'home' | 'travel';
  bucket: keyof typeof digestLabels;
};

export type DigestSnapshot = { period: 'daily' | 'weekly'; items: DigestEntry[] };

/** Preserve server rank, remove unavailable events and fill gaps before limiting the deck. */
export function resolveDigest<T extends { id: string; cancelled_at?: string | null }>(entries: DigestEntry[], events: T[]) {
  const available = new Map(events.map((event) => [event.id, event]));
  return entries.flatMap((row) => {
    const event = available.get(row.id);
    if (!event || event.cancelled_at) return [];
    available.delete(row.id);
    return [{ ...row, event }];
  });
}

export function digestDeck<T>(items: { event: T }[]) {
  return items.slice(0, 20).map((item) => item.event);
}
