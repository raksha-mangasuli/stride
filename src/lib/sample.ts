import type { Activity, TrackPoint } from '../types';
import { buildActivity } from './activity/build';

/** A believable 6 km loop with slight GPS wobble, for trying the app without moving. */
export function makeSampleActivity(now = Date.now()): Activity {
  const centerLat = 49.4521;
  const centerLon = 11.0767;
  const radiusM = 950;
  const mPerDegLat = 111_195;
  const mPerDegLon = 111_195 * Math.cos((centerLat * Math.PI) / 180);
  const speed = 2.95; // metres per second
  const circumference = 2 * Math.PI * radiusM;
  const count = Math.floor(circumference / (speed * 4));
  const start = now - 26 * 3600 * 1000;

  const points: TrackPoint[] = [];
  for (let i = 0; i <= count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const wobble = Math.sin(i * 0.37) * 6 + Math.sin(i * 0.11) * 14;
    const r = radiusM * (1 + 0.12 * Math.sin(angle * 2)) + wobble;
    points.push({
      lat: centerLat + (Math.cos(angle) * r) / mPerDegLat,
      lon: centerLon + (Math.sin(angle) * r) / mPerDegLon,
      t: start + i * 4000,
      ele: 305 + 9 * Math.sin(angle * 2) + 2 * Math.sin(i * 0.3),
    });
  }
  return buildActivity({ sport: 'run', name: 'Sample loop', points, startedAt: start });
}
