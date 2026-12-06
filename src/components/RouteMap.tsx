import { useMemo } from 'react';
import type { TrackPoint } from '../types';
import { projectRoute } from '../lib/geo';

interface Props {
  points: TrackPoint[];
  width: number;
  height: number;
  /** "dark" is used on the recording screen */
  tone?: 'light' | 'dark';
  label?: string;
  emptyText?: string;
  className?: string;
}

const COLORS = {
  light: { bg: '#E9E0EE', grid: '#DCCFE4', line: '#F0A38A', start: '#3E2F52', endFill: '#FBF7F2', endStroke: '#3E2F52' },
  dark: { bg: '#4B3B63', grid: '#5A4A74', line: '#F0A38A', start: '#D6C6EA', endFill: '#FBF7F2', endStroke: '#FBF7F2' },
};

/** A route drawn as plain SVG over a soft street grid. No map tiles, no network. */
export function RouteMap({ points, width, height, tone = 'light', label = 'Route', emptyText, className }: Props) {
  const c = COLORS[tone];
  const wide = width >= 300;
  // The live recorder appends to one array, so the length is part of the cache key
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const proj = useMemo(() => projectRoute(points, width, height, wide ? 28 : 14), [points, points.length, width, height, wide]);
  const stroke = wide ? 5 : 4;

  return (
    <svg
      className={className}
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label={label}
      style={{ display: 'block', background: c.bg, aspectRatio: `${width} / ${height}` }}
    >
      <path
        d={`M0 ${height * 0.66} L${width} ${height * 0.44} M0 ${height * 0.22} L${width} ${height * 0.83} M${width * 0.28} 0 L${width * 0.34} ${height} M${width * 0.69} 0 L${width * 0.62} ${height}`}
        stroke={c.grid}
        strokeWidth={wide ? 4 : 3}
        fill="none"
      />
      {proj.d ? (
        <>
          <path d={proj.d} stroke={c.line} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {proj.start && <circle cx={proj.start[0]} cy={proj.start[1]} r={wide ? 8 : 6} fill={c.start} />}
          {proj.end && (
            <circle cx={proj.end[0]} cy={proj.end[1]} r={wide ? 8 : 6} fill={c.endFill} stroke={c.endStroke} strokeWidth={3} />
          )}
        </>
      ) : (
        emptyText && (
          <text x={width / 2} y={height / 2} textAnchor="middle" fontSize="14" fill={tone === 'dark' ? '#D6C6EA' : '#6B5F78'} fontFamily="DM Sans, sans-serif">
            {emptyText}
          </text>
        )
      )}
    </svg>
  );
}
