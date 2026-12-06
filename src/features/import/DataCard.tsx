import { useRef, useState } from 'react';
import { buildBackupBlob, importFiles, type ImportResult } from '../../lib/activity/importFiles';
import { saveActivity } from '../../lib/db';
import { downloadBlob } from '../../lib/download';
import { makeSampleActivity } from '../../lib/sample';

export function DataCard() {
  const input = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setResult(await importFiles(Array.from(files)));
    setBusy(false);
    if (input.current) input.current.value = '';
  };

  const backup = async () => {
    const day = new Date().toISOString().slice(0, 10);
    downloadBlob(await buildBackupBlob(), `stride-backup-${day}.json`);
  };

  return (
    <section className="card stack-sm">
      <h2 className="card-kicker">Your data</h2>
      <p className="muted small">
        Everything lives on this device first. Bring in old activities from GPX files, including the ones in a Strava
        bulk export (open its activities folder and pick the .gpx files). Strava .fit.gz files are not supported yet.
      </p>
      <input
        ref={input}
        id="import-input"
        className="visually-hidden"
        type="file"
        multiple
        accept=".gpx,.xml,.json,application/gpx+xml,application/json,text/xml"
        onChange={(e) => void onFiles(e.target.files)}
      />
      <div className="row wrap">
        <label htmlFor="import-input" className="btn btn-solid" aria-disabled={busy}>
          {busy ? 'Importing' : 'Import GPX or backup'}
        </label>
        <button className="btn btn-quiet" onClick={() => void backup()}>Download backup</button>
      </div>
      <button className="link-btn" onClick={() => void saveActivity(makeSampleActivity())}>Add a sample activity to try the app</button>

      {result && (
        <div role="status" className="muted small">
          <p>
            Imported {result.imported}. Skipped {result.duplicates} already here.
            {result.failed.length > 0 ? ` ${result.failed.length} failed.` : ''}
          </p>
          {result.failed.map((f) => (
            <p key={f.file} className="error">{f.file}: {f.reason}</p>
          ))}
        </div>
      )}
    </section>
  );
}
