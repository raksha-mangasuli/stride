import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Activity, Sport, TrackPoint } from '../../types';

/** A recording in progress, saved so a reload or crash does not lose it. */
export interface RecorderDraft {
  sport: Sport;
  startedAt: number;
  pausedTotalMs: number;
  activeMs: number;
  points: TrackPoint[];
}

interface StrideDB extends DBSchema {
  activities: {
    key: string;
    value: Activity;
    indexes: { 'by-start': number };
  };
  drafts: {
    key: string;
    value: RecorderDraft;
  };
}

let dbPromise: Promise<IDBPDatabase<StrideDB>> | null = null;

export function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<StrideDB>('stride', 1, {
      upgrade(db) {
        const store = db.createObjectStore('activities', { keyPath: 'id' });
        store.createIndex('by-start', 'startedAt');
        db.createObjectStore('drafts');
      },
    });
  }
  return dbPromise;
}
