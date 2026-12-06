import { Link } from 'react-router-dom';
import type { TrackPoint, Sport } from '../types';
import { formatDuration, formatKm, formatPace, formatWhen } from '../lib/geo';
import { Avatar } from './Avatar';
import { RouteMap } from './RouteMap';

interface Props {
  id: string;
  authorName: string;
  name: string;
  sport: Sport;
  startedAt: number;
  distanceM: number;
  durationSec: number;
  points: TrackPoint[];
  kudos?: { count: number; given: boolean; onToggle: () => void; busy?: boolean };
  /** Small note under the author line, for example "On this phone only" */
  status?: string;
}

export function ActivityCard(p: Props) {
  return (
    <article className="card activity-card">
      <header className="card-head">
        <Avatar name={p.authorName} />
        <div className="card-head-text">
          <span className="card-author">{p.authorName}</span>
          <span className="card-sub">
            {formatWhen(p.startedAt)}
            {p.status ? `, ${p.status}` : ''}
          </span>
        </div>
      </header>
      <Link to={`/activity/${p.id}`} className="card-link">
        <h2 className="card-title">{p.name}</h2>
        <dl className="stat-row">
          <div>
            <dt>Distance</dt>
            <dd>{formatKm(p.distanceM, 1)} km</dd>
          </div>
          <div>
            <dt>Pace</dt>
            <dd>{formatPace(p.distanceM, p.durationSec)} /km</dd>
          </div>
          <div>
            <dt>Time</dt>
            <dd>{formatDuration(p.durationSec)}</dd>
          </div>
        </dl>
        <RouteMap points={p.points} width={320} height={90} className="card-map" label={`Route of ${p.name}`} emptyText="No route" />
      </Link>
      {p.kudos && (
        <div className="card-actions">
          <button
            type="button"
            className={`chip${p.kudos.given ? ' chip--on' : ''}`}
            onClick={p.kudos.onToggle}
            disabled={p.kudos.busy}
            aria-pressed={p.kudos.given}
          >
            Kudos {p.kudos.count}
          </button>
        </div>
      )}
    </article>
  );
}
