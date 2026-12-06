import type { TrackPoint } from '../../types';

export interface Projected {
  d: string;
  start: [number, number] | null;
  end: [number, number] | null;
}

/**
 * Fit a route into a w by h box with equal scaling on both axes, so the
 * shape is not stretched. Longitude is scaled by cos(latitude).
 */
export function projectRoute(points: TrackPoint[], w: number, h: number, pad = 14, maxPoints = 500): Projected {
  if (points.length < 2) return { d: '', start: null, end: null };
  const step = Math.max(1, Math.ceil(points.length / maxPoints));
  const pts = points.filter((_, i) => i % step === 0 || i === points.length - 1);

  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  for (const p of pts) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon);
    maxLon = Math.max(maxLon, p.lon);
  }
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = Math.max((maxLon - minLon) * k, 1e-9);
  const spanY = Math.max(maxLat - minLat, 1e-9);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY);
  const offX = (w - spanX * scale) / 2;
  const offY = (h - spanY * scale) / 2;

  const xy = (p: TrackPoint): [number, number] => [
    offX + (p.lon - minLon) * k * scale,
    offY + (maxLat - p.lat) * scale,
  ];
  const coords = pts.map(xy);
  const d = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return { d, start: coords[0], end: coords[coords.length - 1] };
}
