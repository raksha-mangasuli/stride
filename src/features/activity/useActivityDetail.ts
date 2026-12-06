import { useEffect, useState } from 'react';
import type { Activity } from '../../types';
import { getActivity, onActivitiesChanged } from '../../lib/db';
import { fetchRemoteActivity, isCloudConfigured } from '../../lib/supabase';

export interface Detail {
  activity: Activity;
  mine: boolean;
  authorName?: string;
}

/** Local copy first. Falls back to a friend's activity from Supabase. */
export function useActivityDetail(id: string | undefined) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading');

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const load = async () => {
      const local = await getActivity(id);
      if (cancelled) return;
      if (local) {
        setDetail({ activity: local, mine: true });
        setStatus('ready');
        return;
      }
      if (isCloudConfigured) {
        const remote = await fetchRemoteActivity(id).catch(() => null);
        if (cancelled) return;
        if (remote) {
          setDetail({ activity: remote.activity, mine: false, authorName: remote.authorName });
          setStatus('ready');
          return;
        }
      }
      setDetail(null);
      setStatus('missing');
    };

    void load();
    const off = onActivitiesChanged(() => void load());
    return () => {
      cancelled = true;
      off();
    };
  }, [id]);

  return { detail, status };
}
