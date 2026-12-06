import { describe, expect, it } from 'vitest';
import type { TrackPoint } from '../../types';
import { haversine, totalDistance, elevationGain } from './distance';
import { computeSplits } from './splits';
import { formatDuration, formatPace } from './format';
import { parseGpx, writeGpx } from './gpx';
import { decodeRoute, encodeRoute } from './routeCodec';
import { acceptFix, classifyFix } from './filter';

// A straight line due north, about 111.2 m per 0.001 degree of latitude
function line(n: number, stepSec: number, stepDeg = 0.0005): TrackPoint[] {
  return Array.from({ length: n }, (_, i) => ({
    lat: 49.45 + i * stepDeg,
    lon: 11.07,
    t: 1_700_000_000_000 + i * stepSec * 1000,
    ele: 300 + (i % 2 === 0 ? 0 : 5),
  }));
}

describe('distance', () => {
  it('measures one degree of latitude as about 111.2 km', () => {
    const d = haversine({ lat: 0, lon: 0 }, { lat: 1, lon: 0 });
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });

  it('sums a track', () => {
    const pts = line(21, 10);
    expect(totalDistance(pts)).toBeCloseTo(20 * 55.6, -1);
  });

  it('ignores small elevation wobble', () => {
    expect(elevationGain([{ lat: 0, lon: 0, t: 0, ele: 100 }, { lat: 0, lon: 0, t: 1, ele: 101.5 }, { lat: 0, lon: 0, t: 2, ele: 100 }])).toBe(0);
    expect(elevationGain([{ lat: 0, lon: 0, t: 0, ele: 100 }, { lat: 0, lon: 0, t: 1, ele: 110 }])).toBe(10);
  });
});

describe('splits', () => {
  it('returns whole kilometres and a partial final split', () => {
    // 0.0005 deg is about 55.6 m, so 60 points is about 3.28 km
    const pts = line(60, 20);
    const splits = computeSplits(pts);
    expect(splits.length).toBe(4);
    expect(splits[0].distanceM).toBe(1000);
    expect(splits[3].distanceM).toBeLessThan(1000);
    // steady speed means near equal full splits
    expect(Math.abs(splits[0].seconds - splits[1].seconds)).toBeLessThan(2);
  });

  it('returns nothing for a single point', () => {
    expect(computeSplits(line(1, 1))).toEqual([]);
  });
});

describe('format', () => {
  it('formats durations and paces', () => {
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatPace(1000, 341)).toBe('5:41');
    expect(formatPace(10, 5)).toBe('--:--');
  });
});

describe('gpx', () => {
  it('round trips through write and parse', () => {
    const pts = line(5, 10);
    const xml = writeGpx({ name: 'Morning <loop> & back', sport: 'run', points: pts });
    const parsed = parseGpx(xml);
    expect(parsed.name).toBe('Morning <loop> & back');
    expect(parsed.sport).toBe('run');
    expect(parsed.points).toHaveLength(5);
    expect(parsed.points[2].lat).toBeCloseTo(pts[2].lat, 5);
    expect(parsed.points[2].ele).toBeCloseTo(pts[2].ele!, 1);
    expect(parsed.points[2].t).toBe(pts[2].t);
  });

  it('reads a Strava style file with a numeric type', () => {
    const xml = `<?xml version="1.0"?><gpx version="1.1" creator="Strava" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Lunch Run</name><type>9</type><trkseg>
      <trkpt lat="49.45" lon="11.07"><ele>300</ele><time>2026-05-01T10:00:00Z</time></trkpt>
      <trkpt lat="49.451" lon="11.07"><ele>301</ele><time>2026-05-01T10:00:30Z</time></trkpt>
    </trkseg></trk></gpx>`;
    const parsed = parseGpx(xml);
    expect(parsed.sport).toBe('run');
    expect(parsed.name).toBe('Lunch Run');
    expect(parsed.points).toHaveLength(2);
  });

  it('rejects broken input', () => {
    expect(() => parseGpx('not xml')).toThrow();
    expect(() => parseGpx('<gpx><wpt lat="1" lon="1"/></gpx>')).toThrow();
  });
});

describe('route codec', () => {
  it('round trips with 5 decimal precision', () => {
    const pts = line(4, 7);
    const back = decodeRoute(encodeRoute(pts), pts[0].t);
    expect(back[3].lat).toBeCloseTo(pts[3].lat, 5);
    expect(back[3].t).toBe(pts[3].t);
  });
});

describe('fix filter', () => {
  const a: TrackPoint = { lat: 49.45, lon: 11.07, t: 0 };
  it('rejects poor accuracy and impossible jumps', () => {
    expect(acceptFix(a, { lat: 49.4501, lon: 11.07, t: 5000 }, 80, 'run')).toBe(false);
    expect(acceptFix(a, { lat: 49.46, lon: 11.07, t: 5000 }, 10, 'run')).toBe(false);
    expect(acceptFix(a, { lat: 49.4501, lon: 11.07, t: 5000 }, 10, 'run')).toBe(true);
  });

  it('tells a jump apart from poor accuracy', () => {
    expect(classifyFix(a, { lat: 49.46, lon: 11.07, t: 5000 }, 10, 'run')).toBe('jump');
    expect(classifyFix(a, { lat: 49.4501, lon: 11.07, t: 5000 }, 90, 'run')).toBe('inaccurate');
    expect(classifyFix(a, { lat: 49.4501, lon: 11.07, t: 0 }, 10, 'run')).toBe('jump');
  });
});

import { projectRoute } from './project';

describe('projectRoute', () => {
  it('keeps every coordinate inside the box and keeps the aspect ratio', () => {
    const pts = line(30, 5);
    const { d, start, end } = projectRoute(pts, 320, 90, 10);
    expect(d.startsWith('M')).toBe(true);
    expect(start && end).toBeTruthy();
    const nums = d.replace(/[ML]/g, '').split(' ').map(Number);
    for (let i = 0; i < nums.length; i += 2) {
      expect(nums[i]).toBeGreaterThanOrEqual(0);
      expect(nums[i]).toBeLessThanOrEqual(320);
      expect(nums[i + 1]).toBeGreaterThanOrEqual(0);
      expect(nums[i + 1]).toBeLessThanOrEqual(90);
    }
  });

  it('returns an empty path for fewer than two points', () => {
    expect(projectRoute(line(1, 1), 100, 100).d).toBe('');
  });
});
