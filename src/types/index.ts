export type Sport = 'run' | 'walk';

export interface TrackPoint {
  lat: number;
  lon: number;
  /** Unix time in milliseconds */
  t: number;
  /** Elevation in metres, when the device reports it */
  ele?: number;
}

export interface Activity {
  /** UUID, identical on the device and in Supabase */
  id: string;
  sport: Sport;
  name: string;
  note?: string;
  startedAt: number;
  durationSec: number;
  distanceM: number;
  elevationGainM: number;
  points: TrackPoint[];
  /** Set once the row exists remotely */
  syncedAt?: number;
}

export interface Split {
  /** 1 based kilometre index */
  km: number;
  seconds: number;
  /** Less than 1000 for the final partial split */
  distanceM: number;
}

export interface Profile {
  id: string;
  displayName: string;
}

export interface FeedItem {
  activity: Pick<Activity, 'id' | 'sport' | 'name' | 'startedAt' | 'durationSec' | 'distanceM'> & {
    points: TrackPoint[];
  };
  authorId: string;
  authorName: string;
  kudosCount: number;
  iGaveKudos: boolean;
}
