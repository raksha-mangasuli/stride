import type { TrackPoint } from '../../types';

const EARTH_RADIUS_M = 6371008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great circle distance between two points in metres. */
export function haversine(a: Pick<TrackPoint, 'lat' | 'lon'>, b: Pick<TrackPoint, 'lat' | 'lon'>): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function totalDistance(points: TrackPoint[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += haversine(points[i - 1], points[i]);
  return sum;
}

/** Sum of climbs, ignoring wobble smaller than `threshold` metres. */
export function elevationGain(points: TrackPoint[], threshold = 3): number {
  let gain = 0;
  let ref: number | undefined;
  for (const p of points) {
    if (p.ele === undefined) continue;
    if (ref === undefined) {
      ref = p.ele;
      continue;
    }
    const diff = p.ele - ref;
    if (diff >= threshold) {
      gain += diff;
      ref = p.ele;
    } else if (diff <= -threshold) {
      ref = p.ele;
    }
  }
  return Math.round(gain);
}
