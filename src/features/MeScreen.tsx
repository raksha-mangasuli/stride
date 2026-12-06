import { useMemo } from 'react';
import { useActivities } from '../hooks/useActivities';
import { formatDuration, formatKm } from '../lib/geo';
import { SignInCard } from './auth/SignInCard';
import { FriendsCard } from './friends/FriendsCard';
import { DataCard } from './import/DataCard';

export function MeScreen() {
  const { activities } = useActivities();
  const totals = useMemo(
    () => ({
      count: activities.length,
      distanceM: activities.reduce((s, a) => s + a.distanceM, 0),
      seconds: activities.reduce((s, a) => s + a.durationSec, 0),
    }),
    [activities],
  );

  return (
    <main className="screen">
      <header className="screen-head">
        <h1 className="wordmark">Me</h1>
      </header>
      <dl className="totals">
        <div><dt>Activities</dt><dd>{totals.count}</dd></div>
        <div><dt>Distance</dt><dd>{formatKm(totals.distanceM, 0)} km</dd></div>
        <div><dt>Time</dt><dd>{formatDuration(totals.seconds)}</dd></div>
      </dl>
      <div className="stack">
        <SignInCard />
        <FriendsCard />
        <DataCard />
      </div>
    </main>
  );
}
