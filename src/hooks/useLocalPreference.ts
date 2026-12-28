import { useCallback, useEffect, useRef, useState } from 'react';
import { persistStorage } from '@/store/persistStorage';

/** Scope the in-memory value too, including while a new account is loading. */
export function useLocalPreference<T>(key: string, fallback: T, parse: (raw: unknown) => T) {
  const [entry, setEntry] = useState<{ key: string; value: T }>();
  const writes = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    const load = async () => {
      let value = fallback;
      try {
        const raw = await persistStorage.getItem(key);
        if (raw) value = parse(JSON.parse(raw));
      } catch {
        /* Missing or outdated preference. */
      }
      if (active) setEntry((previous) => (previous?.key === key ? previous : { key, value }));
    };
    void load();
    return () => {
      active = false;
    };
  }, [key, fallback, parse]);
  const save = useCallback(
    (value: T) => {
      setEntry({ key, value });
      writes.current = writes.current
        .then(() => persistStorage.setItem(key, JSON.stringify(value)))
        .catch(() => {
          console.warn('Préférence locale non enregistrée');
        });
    },
    [key],
  );
  return [entry?.key === key ? entry.value : fallback, save, entry?.key === key] as const;
}
