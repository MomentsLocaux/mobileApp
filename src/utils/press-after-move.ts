export const PRESS_MOVE_SLOP_PX = 10;

export type PressPoint = { x: number; y: number };

export function readPressPoint(event: {
  nativeEvent?: {
    pageX?: number;
    pageY?: number;
    locationX?: number;
    locationY?: number;
  };
} | null | undefined): PressPoint | null {
  const native = event?.nativeEvent;
  if (!native) return null;
  const x = Number.isFinite(native.pageX) ? native.pageX : native.locationX;
  const y = Number.isFinite(native.pageY) ? native.pageY : native.locationY;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: x as number, y: y as number };
}

/** A horizontal carousel swipe must not count as a tap that opens the event. */
export function movedBeyondPressSlop(
  start: PressPoint | null | undefined,
  end: PressPoint | null | undefined,
  slopPx = PRESS_MOVE_SLOP_PX
): boolean {
  if (!start || !end) return false;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return dx * dx + dy * dy > slopPx * slopPx;
}

export function shouldIgnorePressAfterMove(options: {
  carouselLocked?: boolean;
  moved?: boolean;
  start?: PressPoint | null;
  end?: PressPoint | null;
}): boolean {
  if (options.carouselLocked || options.moved) return true;
  return movedBeyondPressSlop(options.start, options.end);
}
