/** Keep the source list intact so restoring also restores its original sort order. */
export function visibleEvents<T extends { id: string }>(events: T[], hidden: ReadonlySet<string>): T[] {
  return hidden.size ? events.filter((event) => !hidden.has(event.id)) : events;
}

export function visibleEventIds(ids: string[], hidden: ReadonlySet<string>): string[] {
  return hidden.size ? ids.filter((id) => !hidden.has(id)) : ids;
}
