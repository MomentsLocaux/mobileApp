export function tabTransition(reduceMotion: boolean) {
  if (reduceMotion) {
    return { animation: 'none' } as const;
  }
  return {
    animation: 'shift',
    transitionSpec: { animation: 'timing', config: { duration: 180 } },
  } as const;
}
