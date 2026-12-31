// Both scenes must switch immediately. A shift also fades the outgoing screen,
// which can expose the navigator background as the native map detaches.
export function tabTransition(route: string, reduceMotion: boolean) {
  if (reduceMotion || route === 'index' || route === 'map') {
    return { animation: 'none' } as const;
  }
  return {
    animation: 'shift',
    transitionSpec: { animation: 'timing', config: { duration: 180 } },
  } as const;
}
