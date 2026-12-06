import type { Activity } from '../../types';
import { getDb } from './idb';

type Listener = () => void;
const listeners = new Set<Listener>();

/** Subscribe to any change in the local activity store. Returns an unsubscribe. */
export function onActivitiesChanged(cb: Listener): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const notify = () => listeners.forEach((cb) => cb());

export async function listActivities(): Promise<Activity[]> {
  const db = await getDb();
  const all = await db.getAllFromIndex('activities', 'by-start');
  return all.reverse();
}

export async function getActivity(id: string): Promise<Activity | undefined> {
  return (await getDb()).get('activities', id);
}

export async function saveActivity(activity: Activity): Promise<void> {
  await (await getDb()).put('activities', activity);
  notify();
}

export async function saveActivities(activities: Activity[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('activities', 'readwrite');
  await Promise.all([...activities.map((a) => tx.store.put(a)), tx.done]);
  notify();
}

export async function deleteActivity(id: string): Promise<void> {
  await (await getDb()).delete('activities', id);
  notify();
}

export async function markSynced(id: string, at = Date.now()): Promise<void> {
  const db = await getDb();
  const a = await db.get('activities', id);
  if (!a) return;
  await db.put('activities', { ...a, syncedAt: at });
  notify();
}
