import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { RouteMap } from '../../components/RouteMap';
import { computeSplits, formatDuration, formatKm, formatPace, formatWhen, writeGpx } from '../../lib/geo';
import { saveActivity } from '../../lib/db';
import { removeActivity } from '../../lib/supabase';
import { downloadBlob, safeFilename } from '../../lib/download';
import { useActivityDetail } from './useActivityDetail';
import { Splits } from './Splits';

export function ActivityScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { detail, status } = useActivityDetail(id);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const splits = useMemo(() => (detail ? computeSplits(detail.activity.points) : []), [detail]);

  if (status === 'loading') return <main className="screen"><p className="muted">Loading</p></main>;
  if (!detail) {
    return (
      <main className="screen">
        <h1 className="wordmark">Not found</h1>
        <p className="muted">This activity is not on this device and could not be loaded.</p>
        <button type="button" className="btn btn-quiet" onClick={() => navigate('/')}>Back to feed</button>
      </main>
    );
  }

  const { activity: a, mine, authorName } = detail;
  const sportLabel = a.sport === 'run' ? 'Run' : 'Walk';

  const startEdit = () => {
    setName(a.name);
    setNote(a.note ?? '');
    setEditing(true);
  };
  const saveEdit = async () => {
    await saveActivity({ ...a, name: name.trim() || a.name, note: note.trim() || undefined, syncedAt: undefined });
    setEditing(false);
  };

  const exportGpx = () =>
    downloadBlob(new Blob([writeGpx(a)], { type: 'application/gpx+xml' }), safeFilename(a.name, 'gpx'));

  const share = async () => {
    const text = `${a.name}: ${formatKm(a.distanceM)} km in ${formatDuration(a.durationSec)} (${formatPace(a.distanceM, a.durationSec)} /km)`;
    try {
      if (navigator.share) await navigator.share({ title: a.name, text });
      else {
        await navigator.clipboard.writeText(text);
        setMessage('Summary copied.');
      }
    } catch {
      // The share sheet was dismissed
    }
  };

  const remove = async () => {
    await removeActivity(a.id, Boolean(a.syncedAt)).catch((e: Error) => setMessage(e.message));
    navigate('/', { replace: true });
  };

  return (
    <main className="screen screen--flush">
      <div className="map-hero">
        <RouteMap points={a.points} width={390} height={300} label={`Route of ${a.name}`} emptyText="No route recorded" />
        <button type="button" className="back-btn" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>Back</button>
      </div>

      <div className="detail-body">
        <header>
          {editing ? (
            <div className="stack-sm">
              <label className="field">
                <span>Name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
              </label>
              <label className="field">
                <span>Note</span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} />
              </label>
              <div className="row">
                <button type="button" className="btn btn-quiet" onClick={() => setEditing(false)}>Cancel</button>
                <button type="button" className="btn btn-solid" onClick={() => void saveEdit()}>Save</button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="detail-title">{a.name}</h1>
              <p className="muted small">
                {authorName ? `${authorName}, ` : ''}
                {formatWhen(a.startedAt)}. {sportLabel}
              </p>
              {a.note && <p className="note">{a.note}</p>}
            </>
          )}
        </header>

        <dl className="stat-grid">
          <div className="card"><dt>Distance</dt><dd>{formatKm(a.distanceM)} km</dd></div>
          <div className="card"><dt>Time</dt><dd>{formatDuration(a.durationSec)}</dd></div>
          <div className="card"><dt>Avg pace</dt><dd>{formatPace(a.distanceM, a.durationSec)} /km</dd></div>
          <div className="card"><dt>Climb</dt><dd>{a.elevationGainM} m</dd></div>
        </dl>

        <Splits splits={splits} />

        {message && <p className="muted small" role="status">{message}</p>}

        <div className="row actions">
          <button type="button" className="btn btn-quiet" onClick={exportGpx}>Export GPX</button>
          <button type="button" className="btn btn-solid" onClick={() => void share()}>Share</button>
        </div>

        {mine && !editing && (
          <div className="row actions-sub">
            <button type="button" className="link-btn" onClick={startEdit}>Rename or add a note</button>
            {confirmDelete ? (
              <span className="row">
                <button type="button" className="link-btn link-btn--danger" onClick={() => void remove()}>Delete for good</button>
                <button type="button" className="link-btn" onClick={() => setConfirmDelete(false)}>Keep</button>
              </span>
            ) : (
              <button type="button" className="link-btn link-btn--danger" onClick={() => setConfirmDelete(true)}>Delete</button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
