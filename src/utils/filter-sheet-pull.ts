/** Count only the part of the drag that takes place after the list reaches its top. */
export function filterPullDistance(offset: number, previous: number, delta: number): number {
  'worklet';
  if (offset > 1) return 0;
  return Math.max(0, previous + delta);
}

export function dismissFilterPull(distance: number, velocity: number, height: number): boolean {
  'worklet';
  if (velocity < -150) return false;
  return distance >= Math.min(110, height * 0.16) || (distance >= 32 && velocity > 900);
}
