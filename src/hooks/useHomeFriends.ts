import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { AppState } from 'react-native';
import { supabase } from '@/lib/supabase/client';
import { features } from '@/config/features';
import { parseFriendActivity, type FriendActivity } from '@/utils/home-friends';

const empty = parseFriendActivity(null);

export function useHomeFriends(userId: string | undefined, events: string[], authors: string[]) {
  const [snapshot, setSnapshot] = useState<{ key: string; data: FriendActivity }>();
  const refresh = useRef<() => void>(() => {});
  const key = features.socialPeers && userId && (events.length || authors.length)
    ? JSON.stringify([userId, [...new Set(events)].slice(0, 144).sort(), [...new Set(authors)].slice(0, 12).sort()]) : '';
  useFocusEffect(useCallback(() => {
    if (!key) return;
    const [viewer, p_events, p_authors] = JSON.parse(key);
    let active = true;
    let request = 0;
    async function load() {
      const current = ++request;
      try {
        const { data: session } = await supabase.auth.getSession();
        if (!active || current !== request || session.session?.user.id !== viewer) return;
        const { data, error } = await supabase.rpc('home_friend_activity', { p_events, p_authors });
        if (active && current === request) setSnapshot({ key, data: error ? empty : parseFriendActivity(data) });
      } catch {
        if (active && current === request) setSnapshot(undefined);
      }
    }
    refresh.current = () => void load();
    const timer = setTimeout(() => void load(), 200);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void load();
      else { request++; setSnapshot(undefined); }
    });
    return () => { active = false; refresh.current = () => {}; clearTimeout(timer); listener.remove(); };
  }, [key]));
  return { activity: key && key === snapshot?.key ? snapshot.data : empty, refresh: () => refresh.current() };
}
