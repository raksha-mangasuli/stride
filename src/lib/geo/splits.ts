import type { Split, TrackPoint } from '../../types';
import { haversine } from './distance';

/**
 * Per kilometre split times. A crossing point is interpolated between the
 * two fixes that straddle the boundary, so splits do not drift.
 */
export function computeSplits(points: TrackPoint[], splitM = 1000): Split[] {
  const splits: Split[] = [];
  if (points.length < 2) return splits;

  let covered = 0;
  let splitStartT = points[0].t;
  let nextBoundary = splitM;

  for (let i = 1; i < points.length; i++) {
    const seg = haversine(points[i - 1], points[i]);
    const segStart = covered;
    covered += seg;

    while (seg > 0 && covered >= nextBoundary) {
      const frac = (nextBoundary - segStart) / seg;
      const crossT = points[i - 1].t + frac * (points[i].t - points[i - 1].t);
      splits.push({ km: splits.length + 1, seconds: (crossT - splitStartT) / 1000, distanceM: splitM });
      splitStartT = crossT;
      nextBoundary += splitM;
    }
  }

  const remainder = covered - (nextBoundary - splitM);
  const lastT = points[points.length - 1].t;
  if (remainder >= 100) {
    splits.push({ km: splits.length + 1, seconds: (lastT - splitStartT) / 1000, distanceM: remainder });
  }
  return splits;
}
