import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useReduceMotion } from './useReduceMotion';

const MINIMUM_VISIBLE_MS = 3000;
const HOME_GRACE_MS = 2000;

export const HomeStartupContext = createContext<(() => void) | null>(null);

export function useReportHomeReady(ready: boolean) {
  const report = useContext(HomeStartupContext);
  useEffect(() => {
    if (!ready || !report) return;
    const frame = requestAnimationFrame(report);
    return () => cancelAnimationFrame(frame);
  }, [ready, report]);
}

// Runtime memory only: a warm resume or React remount keeps this launch consumed.
// A terminated process / fresh JS runtime creates a new cold start.
let presentationComplete = false;
let visibleUntil: number | null = null;

export function useColdStartPresentation(waitForHome = false) {
  const [homeReady, setHomeReady] = useState(false);
  const reportHomeReady = useCallback(() => setHomeReady(true), []);
  const initialReduceMotion = useReducedMotion();
  const reduceMotion = useReduceMotion(initialReduceMotion);
  const [complete, setComplete] = useState(() => (
    presentationComplete || (visibleUntil !== null && Date.now() >= visibleUntil)
  ));
  const [laidOut, setLaidOut] = useState(() => visibleUntil !== null);

  const finish = useCallback(() => {
    presentationComplete = true;
    setComplete(true);
  }, []);

  const onLayout = useCallback(() => {
    if (presentationComplete) return;
    // Start the minimum from the visible React screen, rather than JS/module startup.
    if (visibleUntil === null) visibleUntil = Date.now() + MINIMUM_VISIBLE_MS;
    setLaidOut(true);
  }, []);

  useEffect(() => {
    if (complete || reduceMotion) {
      finish();
      return;
    }
    if (!laidOut || visibleUntil === null) return;

    // A startup that was interrupted must not become another welcome screen on resume.
    if (AppState.currentState === 'background') {
      finish();
      return;
    }
    // Keep the original deadline even when auth, layout or the first results arrive late.
    const deadline = visibleUntil + (waitForHome && !homeReady ? HOME_GRACE_MS : 0);
    const timer = setTimeout(finish, Math.max(0, deadline - Date.now()));
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') finish();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [complete, finish, homeReady, laidOut, reduceMotion, waitForHome]);

  return { complete, onLayout, reportHomeReady };
}
