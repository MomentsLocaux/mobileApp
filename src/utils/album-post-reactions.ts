export type AlbumReactionType = 'love' | 'applause' | 'fire';

export type AlbumReactionCounts = Record<AlbumReactionType, number>;

export type AlbumPostReactionState = {
  counts: AlbumReactionCounts;
  selected: AlbumReactionType | null;
};

export function emptyAlbumReactionCounts(): AlbumReactionCounts {
  return { love: 0, applause: 0, fire: 0 };
}

export function createAlbumPostReactionState(
  counts?: Partial<AlbumReactionCounts> | null,
  selected: AlbumReactionType | null = null,
): AlbumPostReactionState {
  return {
    counts: {
      ...emptyAlbumReactionCounts(),
      ...(counts || {}),
    },
    selected,
  };
}

/**
 * Toggle semantics for album post reactions:
 * - same type again → remove
 * - different type → replace
 */
export function toggleAlbumPostReaction(
  current: AlbumPostReactionState,
  nextType: AlbumReactionType,
): AlbumPostReactionState {
  const counts = { ...current.counts };
  if (current.selected === nextType) {
    counts[nextType] = Math.max(0, (counts[nextType] || 0) - 1);
    return { counts, selected: null };
  }
  if (current.selected) {
    counts[current.selected] = Math.max(0, (counts[current.selected] || 0) - 1);
  }
  counts[nextType] = (counts[nextType] || 0) + 1;
  return { counts, selected: nextType };
}
