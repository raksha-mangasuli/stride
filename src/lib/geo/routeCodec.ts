import type { TrackPoint } from '../../types';

/** Compact JSON form for storage: [lat, lon, seconds since start, ele]. */
export type EncodedRoute = Array<[number, number, number, number?]>;

const round = (n: number, places: number) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

export function encodeRoute(points: TrackPoint[]): EncodedRoute {
  if (points.length === 0) return [];
  const t0 = points[0].t;
  return points.map((p) => {
    const row: [number, number, number, number?] = [
      round(p.lat, 5),
      round(p.lon, 5),
      Math.round((p.t - t0) / 1000),
    ];
    if (p.ele !== undefined) row.push(round(p.ele, 1));
    return row;
  });
}

export function decodeRoute(route: EncodedRoute, startedAtMs: number): TrackPoint[] {
  return route.map(([lat, lon, sec, ele]) => ({
    lat,
    lon,
    t: startedAtMs + sec * 1000,
    ...(ele !== undefined ? { ele } : {}),
  }));
}

/** Keep roughly `max` evenly spaced points, always keeping the last one. */
export function thin(points: TrackPoint[], max = 1500): TrackPoint[] {
  if (points.length <= max) return points;
  const step = points.length / max;
  const out: TrackPoint[] = [];
  for (let i = 0; i < max; i++) out.push(points[Math.floor(i * step)]);
  out.push(points[points.length - 1]);
  return out;
}
