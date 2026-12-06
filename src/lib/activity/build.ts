import type { Activity, Sport, TrackPoint } from '../../types';
import { elevationGain, totalDistance } from '../geo';

export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  // Fallback for very old browsers
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function defaultName(sport: Sport, startedAt: number): string {
  const hour = new Date(startedAt).getHours();
  const part = hour < 11 ? 'Morning' : hour < 17 ? 'Afternoon' : hour < 21 ? 'Evening' : 'Night';
  return `${part} ${sport === 'run' ? 'run' : 'walk'}`;
}

interface BuildInput {
  sport: Sport;
  name?: string;
  points: TrackPoint[];
  startedAt?: number;
  /** Moving time in seconds. Defaults to first-to-last point time. */
  durationSec?: number;
}

export function buildActivity(input: BuildInput): Activity {
  const { points, sport } = input;
  const startedAt = input.startedAt ?? points[0]?.t ?? Date.now();
  const spanSec = points.length > 1 ? (points[points.length - 1].t - points[0].t) / 1000 : 0;
  return {
    id: uuid(),
    sport,
    name: input.name?.trim() || defaultName(sport, startedAt),
    startedAt,
    durationSec: Math.round(input.durationSec ?? spanSec),
    distanceM: Math.round(totalDistance(points)),
    elevationGainM: elevationGain(points),
    points,
  };
}

/** True when two activities look like the same effort, used to skip duplicate imports. */
export function looksSame(a: Activity, b: Activity): boolean {
  if (Math.abs(a.startedAt - b.startedAt) > 5000) return false;
  const bigger = Math.max(a.distanceM, b.distanceM, 1);
  return Math.abs(a.distanceM - b.distanceM) / bigger < 0.02;
}
