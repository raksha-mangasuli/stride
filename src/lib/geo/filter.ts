import type { Sport, TrackPoint } from '../../types';
import { haversine } from './distance';

const MAX_ACCURACY_M = 35;
const MAX_SPEED_MS: Record<Sport, number> = { run: 10, walk: 4.5 };

export type FixVerdict = 'ok' | 'inaccurate' | 'jump';

/**
 * Judge a fresh GPS fix. Fixes with poor accuracy are dropped, and so are
 * jumps faster than a person can move.
 */
export function classifyFix(
  prev: TrackPoint | undefined,
  next: TrackPoint,
  accuracyM: number | undefined,
  sport: Sport,
): FixVerdict {
  if (accuracyM !== undefined && accuracyM > MAX_ACCURACY_M) return 'inaccurate';
  if (!prev) return 'ok';
  const dt = (next.t - prev.t) / 1000;
  if (dt <= 0) return 'jump';
  return haversine(prev, next) / dt <= MAX_SPEED_MS[sport] ? 'ok' : 'jump';
}

export function acceptFix(
  prev: TrackPoint | undefined,
  next: TrackPoint,
  accuracyM: number | undefined,
  sport: Sport,
): boolean {
  return classifyFix(prev, next, accuracyM, sport) === 'ok';
}

/** Phones often start with a stale or coarse position. In the first few points, trust the newer fix. */
export const STARTUP_POINTS = 5;
