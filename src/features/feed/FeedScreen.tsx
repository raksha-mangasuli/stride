import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useActivities } from '../../hooks/useActivities';
import { useCloud } from '../auth/CloudContext';
import { ActivityCard } from '../../components/ActivityCard';
import { formatKm } from '../../lib/geo';
import { useFriendFeed } from './useFriendFeed';

const WEEK_MS = 7 * 24 * 3600 * 1000;

export function FeedScreen() {
  const { activities, loading } = useActivities();
  const cloud = useCloud();
  const friends = useFriendFeed();

  const weekM = useMemo(
    () => activities.filter((a) => Date.now() - a.startedAt < WEEK_MS).reduce((s, a) => s + a.distanceM, 0),
    [activities],
  );

  const merged = useMemo(() => {
    const mine = activities.map((a) => ({
      key: `me-${a.id}`,
      at: a.startedAt,
      mine: a,
      friend: null as null | (typeof friends.items)[number],
    }));
    const theirs = friends.items.map((f) => ({ key: `fr-${f.activity.id}`, at: f.activity.startedAt, mine: null, friend: f }));
    return [...mine, ...theirs].sort((x, y) => y.at - x.at);
  }, [activities, friends.items]);

  const myName = cloud.profile?.displayName ?? 'You';

  return (
    <main className="screen">
      <header className="screen-head">
        <h1 className="wordmark">Stride</h1>
        <span className="muted small">This week: {formatKm(weekM, 1)} km</span>
      </header>

      {cloud.configured && cloud.ready && !cloud.session && (
        <section className="notice">
          <p>Sign in to see what your friends and family are up to.</p>
          <Link className="btn btn-quiet" to="/me">
            Sign in
          </Link>
        </section>
      )}
      {cloud.session && !cloud.profile && (
        <section className="notice">
          <p>Pick a display name so friends know who you are.</p>
          <Link className="btn btn-quiet" to="/me">
            Set name
          </Link>
        </section>
      )}
      {!cloud.configured && (
        <section className="notice">
          <p>Local mode. Your activities stay on this phone. Add Supabase keys to share with friends.</p>
        </section>
      )}
      {friends.error && <p className="error" role="alert">{friends.error}</p>}

      {!loading && merged.length === 0 && (
        <section className="empty">
          <h2>No activities yet</h2>
          <p>Tap the record button to start a run or walk. Got old data? Import GPX files under Me.</p>
        </section>
      )}

      <div className="stack">
        {merged.map((row) =>
          row.mine ? (
            <ActivityCard
              key={row.key}
              id={row.mine.id}
              authorName={myName}
              name={row.mine.name}
              sport={row.mine.sport}
              startedAt={row.mine.startedAt}
              distanceM={row.mine.distanceM}
              durationSec={row.mine.durationSec}
              points={row.mine.points}
              status={cloud.session && !row.mine.syncedAt ? 'waiting to sync' : undefined}
            />
          ) : (
            row.friend && (
              <ActivityCard
                key={row.key}
                id={row.friend.activity.id}
                authorName={row.friend.authorName}
                name={row.friend.activity.name}
                sport={row.friend.activity.sport}
                startedAt={row.friend.activity.startedAt}
                distanceM={row.friend.activity.distanceM}
                durationSec={row.friend.activity.durationSec}
                points={row.friend.activity.points}
                kudos={{
                  count: row.friend.kudosCount,
                  given: row.friend.iGaveKudos,
                  onToggle: () => void friends.toggleKudos(row.friend!),
                  busy: friends.busyId === row.friend.activity.id,
                }}
              />
            )
          ),
        )}
      </div>
    </main>
  );
}
