import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Sport } from '../../types';
import { RouteMap } from '../../components/RouteMap';
import { formatDuration, formatKm, formatPace } from '../../lib/geo';
import { useRecorder } from './RecorderContext';

const GPS_TEXT = { none: 'Waiting for GPS', weak: 'GPS weak', good: 'GPS strong' } as const;

export function RecordScreen() {
  const rec = useRecorder();
  const navigate = useNavigate();
  const [chosen, setChosen] = useState<Sport>('run');
  const [tooShort, setTooShort] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onFinish(force = false) {
    setBusy(true);
    const saved = await rec.finish({ force });
    setBusy(false);
    if (saved) navigate(`/activity/${saved.id}`, { replace: true });
    else setTooShort(true);
  }

  if (rec.status === 'idle') {
    return (
      <main className="screen screen--dark record-idle">
        <h1 className="eyebrow">New activity</h1>
        <div className="seg" role="radiogroup" aria-label="Sport">
          {(['run', 'walk'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={chosen === s}
              className={`seg-btn${chosen === s ? ' seg-btn--on' : ''}`}
              onClick={() => setChosen(s)}
            >
              {s === 'run' ? 'Run' : 'Walk or hike'}
            </button>
          ))}
        </div>
        <RouteMap points={[]} width={342} height={220} tone="dark" label="Map preview" emptyText="Your route appears here" className="rounded" />
        <p className="hint">
          Keep the screen on while you move. Locking the phone or switching apps pauses GPS tracking, so leave Stride open.
        </p>
        {rec.error && <p className="error error--dark" role="alert">{rec.error}</p>}
        <div className="spacer" />
        <button type="button" className="btn btn-peach btn-xl" onClick={() => rec.start(chosen)}>
          Start {chosen === 'run' ? 'run' : 'walk'}
        </button>
      </main>
    );
  }

  const recording = rec.status === 'recording';
  return (
    <main className="screen screen--dark">
      <header className="record-head">
        <h1 className="eyebrow">{recording ? `Recording ${rec.sport === 'run' ? 'run' : 'walk'}` : 'Paused'}</h1>
        <span className={`gps gps--${rec.gps}`}>{recording ? GPS_TEXT[rec.gps] : 'GPS off'}</span>
      </header>

      <RouteMap points={rec.points} width={342} height={260} tone="dark" label="Route so far" emptyText="Waiting for the first GPS fix" className="rounded" />

      <div className="big-number">
        <span className="big-value">{formatKm(rec.distanceM)}</span>
        <span className="big-unit">kilometres</span>
      </div>
      <div className="live-stats">
        <div>
          <div className="live-value">{formatDuration(rec.elapsedSec)}</div>
          <div className="live-label">Time</div>
        </div>
        <div>
          <div className="live-value">{formatPace(rec.distanceM, rec.elapsedSec)}</div>
          <div className="live-label">Pace /km</div>
        </div>
      </div>

      {rec.restored && (
        <p className="hint" role="status">
          Recovered an unfinished recording. Resume to keep going, or finish to save it.
        </p>
      )}
      {rec.error && <p className="error error--dark" role="alert">{rec.error}</p>}
      {tooShort && (
        <div className="short-panel" role="alert">
          <p>That is very short, so there is not much to save.</p>
          <div className="row">
            <button type="button" className="btn btn-ghost" onClick={() => setTooShort(false)}>Keep going</button>
            <button type="button" className="btn btn-ghost" onClick={() => void rec.discard().then(() => navigate('/'))}>Discard</button>
            <button type="button" className="btn btn-ghost" onClick={() => void onFinish(true)}>Save anyway</button>
          </div>
        </div>
      )}

      <div className="spacer" />
      <div className="row">
        {recording ? (
          <button type="button" className="btn btn-ghost btn-xl" onClick={rec.pause}>Pause</button>
        ) : (
          <button type="button" className="btn btn-ghost btn-xl" onClick={rec.resume}>Resume</button>
        )}
        <button type="button" className="btn btn-peach btn-xl" onClick={() => void onFinish()} disabled={busy}>
          Finish
        </button>
      </div>
    </main>
  );
}
