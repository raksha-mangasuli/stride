import type { FeedItem, TrackPoint } from '../../types';
import { requireClient } from './client';

interface FeedRow {
  id: string;
  user_id: string;
  sport: 'run' | 'walk';
  name: string;
  started_at: string;
  duration_sec: number;
  distance_m: number;
  preview: Array<[number, number]>;
  profiles: { display_name: string } | null;
  kudos: Array<{ user_id: string }>;
}

function previewToPoints(preview: Array<[number, number]>, startedAt: number): TrackPoint[] {
  return preview.map(([lat, lon], i) => ({ lat, lon, t: startedAt + i * 1000 }));
}

/** Friends' recent activities. Row level security limits this to people I follow. */
export async function fetchFriendFeed(myId: string): Promise<FeedItem[]> {
  const { data, error } = await requireClient()
    .from('activities')
    .select('id,user_id,sport,name,started_at,duration_sec,distance_m,preview,profiles(display_name),kudos(user_id)')
    .neq('user_id', myId)
    .order('started_at', { ascending: false })
    .limit(40);
  if (error) throw new Error(error.message);
  return (data as unknown as FeedRow[]).map((r) => {
    const startedAt = Date.parse(r.started_at);
    return {
      authorId: r.user_id,
      authorName: r.profiles?.display_name ?? 'Friend',
      kudosCount: r.kudos.length,
      iGaveKudos: r.kudos.some((k) => k.user_id === myId),
      activity: {
        id: r.id,
        sport: r.sport,
        name: r.name,
        startedAt,
        durationSec: r.duration_sec,
        distanceM: r.distance_m,
        points: previewToPoints(r.preview ?? [], startedAt),
      },
    };
  });
}

export async function setKudos(activityId: string, myId: string, give: boolean): Promise<void> {
  const client = requireClient();
  const { error } = give
    ? await client.from('kudos').upsert({ activity_id: activityId, user_id: myId }, { ignoreDuplicates: true })
    : await client.from('kudos').delete().eq('activity_id', activityId).eq('user_id', myId);
  if (error) throw new Error(error.message);
}
