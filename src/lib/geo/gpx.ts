import type { Activity, Sport, TrackPoint } from '../../types';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function writeGpx(a: Pick<Activity, 'name' | 'sport' | 'points'>): string {
  const pts = a.points
    .map((p) => {
      const ele = p.ele !== undefined ? `<ele>${p.ele.toFixed(1)}</ele>` : '';
      return `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}">${ele}<time>${new Date(p.t).toISOString()}</time></trkpt>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Stride" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(a.name)}</name></metadata>
  <trk>
    <name>${esc(a.name)}</name>
    <type>${a.sport === 'run' ? 'running' : 'walking'}</type>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`;
}

export interface ParsedGpx {
  name: string;
  sport: Sport;
  points: TrackPoint[];
}

function sportFromType(raw: string | null | undefined): Sport {
  const v = (raw ?? '').toLowerCase().trim();
  // Strava numeric codes: 9 is a run, 10 and 11 are trail and treadmill style runs
  if (v.includes('run') || v === '9' || v === '10' || v === '11') return 'run';
  return 'walk';
}

/** Parse a GPX 1.0 or 1.1 document, including Strava bulk export files. */
export function parseGpx(xml: string): ParsedGpx {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('This file is not valid GPX.');
  }
  const trk = doc.getElementsByTagName('trk')[0];
  if (!trk) throw new Error('No track found in this GPX file.');

  const text = (parent: Element, tag: string) =>
    Array.from(parent.children).find((c) => c.localName === tag)?.textContent ?? null;

  const name = text(trk, 'name')?.trim() || 'Imported activity';
  const sport = sportFromType(text(trk, 'type'));

  const points: TrackPoint[] = [];
  const nodes = trk.getElementsByTagName('trkpt');
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const lat = parseFloat(n.getAttribute('lat') ?? '');
    const lon = parseFloat(n.getAttribute('lon') ?? '');
    const time = text(n, 'time');
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !time) continue;
    const t = Date.parse(time);
    if (!Number.isFinite(t)) continue;
    const eleRaw = text(n, 'ele');
    const ele = eleRaw !== null ? parseFloat(eleRaw) : NaN;
    points.push({ lat, lon, t, ...(Number.isFinite(ele) ? { ele } : {}) });
  }
  if (points.length < 2) throw new Error('This GPX file has no timed track points.');
  return { name, sport, points };
}
