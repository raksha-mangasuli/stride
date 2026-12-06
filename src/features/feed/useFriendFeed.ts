import { useCallback, useEffect, useState } from 'react';
import type { FeedItem } from '../../types';
import { fetchFriendFeed, setKudos } from '../../lib/supabase';
import { useCloud } from '../auth/CloudContext';

export function useFriendFeed() {
  const { session, profile } = useCloud();
  const userId = session?.user.id;
  const enabled = Boolean(userId && profile);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId || !profile) return;
    setLoading(true);
    try {
      setItems(await fetchFriendFeed(userId));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load friends');
    } finally {
      setLoading(false);
    }
  }, [userId, profile]);

  useEffect(() => {
    if (!enabled) {
      setItems([]);
      return;
    }
    void refresh();
    const onVisible = () => document.visibilityState === 'visible' && void refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [enabled, refresh]);

  const toggleKudos = useCallback(
    async (item: FeedItem) => {
      if (!userId) return;
      const give = !item.iGaveKudos;
      setBusyId(item.activity.id);
      setItems((prev) =>
        prev.map((x) =>
          x.activity.id === item.activity.id
            ? { ...x, iGaveKudos: give, kudosCount: x.kudosCount + (give ? 1 : -1) }
            : x,
        ),
      );
      try {
        await setKudos(item.activity.id, userId, give);
      } catch {
        void refresh();
      } finally {
        setBusyId(null);
      }
    },
    [userId, refresh],
  );

  return { items, loading, error, enabled, refresh, toggleKudos, busyId };
}
