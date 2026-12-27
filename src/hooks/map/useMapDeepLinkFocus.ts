import { useEffect, useRef } from 'react';
import { normalizeMapFocusParam } from '@/utils/map-discovery-contract';

/** Deep-link focus: treat each event id once even if the screen mount is reused. */
export function useMapDeepLinkFocus(
  focus: string | string[] | undefined,
  onFocusEvent: (eventId: string) => void,
  options?: { suppress?: boolean }
) {
  const lastHandledFocusIdRef = useRef<string | null>(null);
  const suppress = options?.suppress === true;

  useEffect(() => {
    const focusId = normalizeMapFocusParam(focus);
    if (!focusId) return;
    if (suppress) {
      lastHandledFocusIdRef.current = focusId;
      return;
    }
    if (lastHandledFocusIdRef.current === focusId) return;
    lastHandledFocusIdRef.current = focusId;
    onFocusEvent(focusId);
  }, [focus, onFocusEvent, suppress]);
}
