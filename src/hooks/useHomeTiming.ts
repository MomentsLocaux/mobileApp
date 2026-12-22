import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

// Opt in on a QA build. Never log locations, image URLs or identifiers.
const enabled = __DEV__ || process.env.EXPO_PUBLIC_HOME_TIMING === 'true';
type Kind = 'mount' | 'resume' | 'refresh';

function probe(kind: Kind) {
  let previous = performance.now();
  const start = previous;
  let slowFrames = 0;
  let worst = 0;
  let frame = 0;
  const sample = (time: number) => {
    const gap = time - previous;
    previous = time;
    worst = Math.max(worst, gap);
    if (gap > 32) slowFrames++;
    if (time - start < 15000) frame = requestAnimationFrame(sample);
  };
  frame = requestAnimationFrame(sample);
  return (report: boolean) => {
    cancelAnimationFrame(frame);
    if (!report) return;
    let resources: PerformanceEntry[] = [];
    try { resources = performance.getEntriesByType?.('resource') ?? []; }
    catch { /* Resource Timing is optional on native. */ }
    const images = resources.filter(r => r.startTime >= start && 'initiatorType' in r &&
      (r.initiatorType === 'img' || r.initiatorType === 'image'));
    const bytes = images.map(r => 'transferSize' in r ? Number(r.transferSize) : NaN);
    console.info('[home-timing]', { kind, usefulMs: Math.round(performance.now()-start),
      slowFrames, worstJsGapMs: Math.round(worst),
      imageBytes: bytes.length && bytes.every(Number.isFinite) ? bytes.reduce((a,b) => a+b,0) : null });
  };
}

export function useHomeTiming(ready: boolean) {
  const focused = useIsFocused();
  const readyRef = useRef(ready);
  readyRef.current = ready;
  const current = useRef<ReturnType<typeof probe> | null>(null);
  const start = useCallback((kind: Kind) => {
    if (!enabled) return;
    current.current?.(false);
    current.current = probe(kind);
  }, []);
  useEffect(() => {
    if (!enabled || !focused) return;
    start('mount');
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') {
        start('resume');
        const pending = current.current;
        requestAnimationFrame(() => {
          if (readyRef.current && pending && current.current === pending) {
            pending(true);
            current.current = null;
          }
        });
      } else {
        current.current?.(false);
        current.current = null;
      }
    });
    return () => { listener.remove(); current.current?.(false); current.current = null; };
  }, [focused,start]);
  useEffect(() => {
    if (!ready || !current.current) return;
    const frame = requestAnimationFrame(() => { current.current?.(true); current.current = null; });
    return () => cancelAnimationFrame(frame);
  });
  return start;
}
