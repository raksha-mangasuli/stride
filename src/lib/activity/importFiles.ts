import type { Activity } from '../../types';
import { parseGpx } from '../geo';
import { listActivities, saveActivities } from '../db';
import { buildActivity, looksSame } from './build';

export interface ImportResult {
  imported: number;
  duplicates: number;
  failed: Array<{ file: string; reason: string }>;
}

function isBackup(value: unknown): value is { activities: Activity[] } {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { activities?: unknown }).activities)
  );
}

function isActivity(a: unknown): a is Activity {
  const x = a as Partial<Activity>;
  return (
    !!x &&
    typeof x.id === 'string' &&
    (x.sport === 'run' || x.sport === 'walk') &&
    typeof x.startedAt === 'number' &&
    Array.isArray(x.points)
  );
}

/** Import GPX files (including Strava bulk export files) and Stride JSON backups. */
export async function importFiles(files: File[]): Promise<ImportResult> {
  const result: ImportResult = { imported: 0, duplicates: 0, failed: [] };
  const existing = await listActivities();
  const toSave: Activity[] = [];

  for (const file of files) {
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.json')) {
        const parsed: unknown = JSON.parse(await file.text());
        if (!isBackup(parsed)) throw new Error('Not a Stride backup file.');
        for (const a of parsed.activities) {
          if (!isActivity(a)) continue;
          if ([...existing, ...toSave].some((e) => e.id === a.id || looksSame(e, a))) {
            result.duplicates++;
            continue;
          }
          toSave.push({ ...a, syncedAt: undefined });
          result.imported++;
        }
      } else if (lower.endsWith('.gpx') || lower.endsWith('.xml')) {
        const gpx = parseGpx(await file.text());
        const activity = buildActivity(gpx);
        if ([...existing, ...toSave].some((e) => looksSame(e, activity))) {
          result.duplicates++;
          continue;
        }
        toSave.push(activity);
        result.imported++;
      } else {
        throw new Error('Only .gpx files and Stride backups (.json) are supported.');
      }
    } catch (err) {
      result.failed.push({ file: file.name, reason: err instanceof Error ? err.message : 'Unknown error' });
    }
  }
  if (toSave.length > 0) await saveActivities(toSave);
  return result;
}

export async function buildBackupBlob(): Promise<Blob> {
  const activities = (await listActivities()).map((a) => ({ ...a, syncedAt: undefined }));
  const body = JSON.stringify({ app: 'stride', version: 1, exportedAt: new Date().toISOString(), activities });
  return new Blob([body], { type: 'application/json' });
}
