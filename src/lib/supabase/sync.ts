import type { Activity } from '../../types';
import { decodeRoute, encodeRoute, thin } from '../geo';
import { deleteActivity as deleteLocal, listActivities, markSynced } from '../db';
import { requireClient } from './client';

const PREVIEW_POINTS = 120;

function toRow(a: Activity, userId: string) {
  const route = thin(a.points);
  return {
    id: a.id,
    user_id: userId,
    sport: a.sport,
    name: a.name,
    note: a.note ?? null,
    started_at: new Date(a.startedAt).toISOString(),
    duration_sec: a.durationSec,
    distance_m: a.distanceM,
    elevation_gain_m: a.elevationGainM,
    route: encodeRoute(route),
    preview: encodeRoute(thin(a.points, PREVIEW_POINTS)).map(([lat, lon]) => [lat, lon]),
  };
}

/** Upload every activity that has not reached Supabase yet. Returns how many were pushed. */
export async function pushPending(userId: string): Promise<number> {
  const client = requireClient();
  const pending = (await listActivities()).filter((a) => !a.syncedAt);
  let pushed = 0;
  for (const a of pending) {
    const { error } = await client.from('activities').upsert(toRow(a, userId));
    if (error) throw new Error(error.message);
    await markSynced(a.id);
    pushed++;
  }
  return pushed;
}

/** Push one changed activity (for example after a rename). */
export async function pushOne(a: Activity, userId: string): Promise<void> {
  const { error } = await requireClient().from('activities').upsert(toRow(a, userId));
  if (error) throw new Error(error.message);
  await markSynced(a.id);
}

export async function removeActivity(id: string, wasSynced: boolean): Promise<void> {
  if (wasSynced) {
    const { error } = await requireClient().from('activities').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
  await deleteLocal(id);
}

export interface RemoteRow {
  id: string;
  user_id: string;
  sport: 'run' | 'walk';
  name: string;
  note: string | null;
  started_at: string;
  duration_sec: number;
  distance_m: number;
  elevation_gain_m: number | null;
  route: Array<[number, number, number, number?]>;
}

export async function fetchRemoteActivity(
  id: string,
): Promise<{ activity: Activity; authorId: string; authorName: string } | null> {
  const { data, error } = await requireClient()
    .from('activities')
    .select('*, profiles(display_name)')
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as RemoteRow & { profiles: { display_name: string } | null };
  const startedAt = Date.parse(row.started_at);
  return {
    authorId: row.user_id,
    authorName: row.profiles?.display_name ?? 'Friend',
    activity: {
      id: row.id,
      sport: row.sport,
      name: row.name,
      note: row.note ?? undefined,
      startedAt,
      durationSec: row.duration_sec,
      distanceM: row.distance_m,
      elevationGainM: row.elevation_gain_m ?? 0,
      points: decodeRoute(row.route, startedAt),
      syncedAt: Date.now(),
    },
  };
}
