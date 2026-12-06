import { useCallback, useEffect, useState } from 'react';
import type { Activity } from '../types';
import { listActivities, onActivitiesChanged } from '../lib/db';

/** All activities stored on this device, newest first, kept live. */
export function useActivities(): { activities: Activity[]; loading: boolean } {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setActivities(await listActivities());
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    return onActivitiesChanged(() => void load());
  }, [load]);

  return { activities, loading };
}
