import { useMemo } from 'react';
import type { Split } from '../../types';
import { formatDuration } from '../../lib/geo';

export function Splits({ splits }: { splits: Split[] }) {
  const rows = useMemo(() => {
    const paces = splits.map((s) => s.seconds / (s.distanceM / 1000));
    const fastest = Math.min(...paces);
    return splits.map((s, i) => ({
      km: s.km,
      partial: s.distanceM < 1000,
      label: formatDuration(paces[i]),
      width: Math.max(28, Math.min(100, (fastest / paces[i]) * 100)),
    }));
  }, [splits]);

  if (rows.length === 0) return null;
  return (
    <section className="card splits" aria-label="Splits">
      <h2 className="card-kicker">Splits (min per km)</h2>
      {rows.map((r) => (
        <div className="split-row" key={r.km}>
          <span className="split-km">{r.partial ? `${r.km}*` : r.km}</span>
          <div className="split-bar" style={{ width: `${r.width}%` }} />
          <span className="split-time">{r.label}</span>
        </div>
      ))}
      {rows.some((r) => r.partial) && <p className="muted tiny">* final partial kilometre, shown as pace per km</p>}
    </section>
  );
}
