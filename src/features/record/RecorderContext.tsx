import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import type { Activity, Sport, TrackPoint } from '../../types';
import { classifyFix, haversine, STARTUP_POINTS } from '../../lib/geo';
import { buildActivity } from '../../lib/activity/build';
import { clearDraft, loadDraft, saveActivity, saveDraft } from '../../lib/db';
import { useWakeLock } from '../../hooks/useWakeLock';

export type RecorderStatus = 'idle' | 'recording' | 'paused';
export type GpsQuality = 'none' | 'weak' | 'good';

interface RecorderValue {
  status: RecorderStatus;
  sport: Sport;
  points: TrackPoint[];
  distanceM: number;
  elapsedSec: number;
  gps: GpsQuality;
  error: string | null;
  /** True when a recording was recovered after the app closed */
  restored: boolean;
  start: (sport: Sport) => void;
  pause: () => void;
  resume: () => void;
  /** Saves and returns the activity, or null when too short to keep */
  finish: (opts?: { force?: boolean }) => Promise<Activity | null>;
  discard: () => Promise<void>;
}

const RecorderContext = createContext<RecorderValue | null>(null);

export function useRecorder(): RecorderValue {
  const ctx = useContext(RecorderContext);
  if (!ctx) throw new Error('useRecorder must be used inside RecorderProvider');
  return ctx;
}

const MIN_DISTANCE_M = 30;
const DRAFT_EVERY_MS = 15000;

interface Live {
  startedAt: number;
  points: TrackPoint[];
  distanceM: number;
  activeMs: number;
  /** Wall clock when the current running stretch began, 0 while paused */
  activeSince: number;
  pausedAt: number;
  pausedTotalMs: number;
  watchId: number | null;
  accuracy: number | undefined;
  lastFixAt: number;
  lastDraftAt: number;
}

const fresh = (): Live => ({
  startedAt: 0,
  points: [],
  distanceM: 0,
  activeMs: 0,
  activeSince: 0,
  pausedAt: 0,
  pausedTotalMs: 0,
  watchId: null,
  accuracy: undefined,
  lastFixAt: 0,
  lastDraftAt: 0,
});

export function RecorderProvider({ children }: { children: ReactNode }) {
  const [status, setStatusState] = useState<RecorderStatus>('idle');
  const [sport, setSport] = useState<Sport>('run');
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  const live = useRef<Live>(fresh());
  const statusRef = useRef<RecorderStatus>('idle');
  const sportRef = useRef<Sport>('run');

  const setStatus = (s: RecorderStatus) => {
    statusRef.current = s;
    setStatusState(s);
  };

  useWakeLock(status === 'recording');

  const elapsedMs = () => {
    const l = live.current;
    return l.activeMs + (l.activeSince ? Date.now() - l.activeSince : 0);
  };

  const persist = useCallback((force = false) => {
    const l = live.current;
    const now = Date.now();
    if (!force && now - l.lastDraftAt < DRAFT_EVERY_MS) return;
    l.lastDraftAt = now;
    void saveDraft({
      sport: sportRef.current,
      startedAt: l.startedAt,
      pausedTotalMs: l.pausedTotalMs,
      activeMs: l.activeMs + (l.activeSince ? now - l.activeSince : 0),
      points: l.points,
    });
  }, []);

  const stopWatch = () => {
    const l = live.current;
    if (l.watchId !== null) {
      navigator.geolocation.clearWatch(l.watchId);
      l.watchId = null;
    }
  };

  const onFix = useCallback(
    (pos: GeolocationPosition) => {
      if (statusRef.current !== 'recording') return;
      const l = live.current;
      l.accuracy = pos.coords.accuracy;
      setError(null);
      l.lastFixAt = Date.now();
      const ele = pos.coords.altitude;
      const point: TrackPoint = {
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        // Shift by paused time so splits and pace only count moving time
        t: pos.timestamp - l.pausedTotalMs,
        ...(ele !== null && Number.isFinite(ele) ? { ele } : {}),
      };
      const prev = l.points[l.points.length - 1];
      const verdict = classifyFix(prev, point, pos.coords.accuracy, sportRef.current);
      if (verdict === 'ok') {
        if (prev) l.distanceM += haversine(prev, point);
        l.points.push(point);
        persist();
      } else if (verdict === 'jump' && l.points.length < STARTUP_POINTS) {
        // The first fix was probably stale. Start the track again from this one.
        l.points = [point];
        l.distanceM = 0;
      }
      rerender();
    },
    [persist],
  );

  const onGeoError = useCallback((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      setError('Location is blocked. Allow location for this site in your browser settings, then try again.');
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setError('No GPS signal yet. Try moving to an open area.');
    }
  }, []);

  const startWatch = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setError('This browser has no location support.');
      return;
    }
    stopWatch();
    live.current.watchId = navigator.geolocation.watchPosition(onFix, onGeoError, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 20000,
    });
  }, [onFix, onGeoError]);

  // Tick once a second so the clock moves between GPS fixes
  useEffect(() => {
    if (status !== 'recording') return;
    const id = window.setInterval(() => {
      persist();
      rerender();
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, persist]);

  // Recover an unfinished recording after a reload or crash
  useEffect(() => {
    let cancelled = false;
    void loadDraft().then((d) => {
      if (!d || cancelled || statusRef.current !== 'idle') return;
      const l = fresh();
      l.startedAt = d.startedAt;
      l.points = d.points;
      l.activeMs = d.activeMs;
      l.pausedTotalMs = d.pausedTotalMs;
      l.pausedAt = Date.now();
      for (let i = 1; i < d.points.length; i++) l.distanceM += haversine(d.points[i - 1], d.points[i]);
      live.current = l;
      sportRef.current = d.sport;
      setSport(d.sport);
      setStatus('paused');
      setRestored(true);
    });
    return () => {
      cancelled = true;
      stopWatch();
    };
  }, []);

  const start = useCallback(
    (s: Sport) => {
      setError(null);
      setRestored(false);
      sportRef.current = s;
      setSport(s);
      const now = Date.now();
      live.current = { ...fresh(), startedAt: now, activeSince: now, lastDraftAt: now };
      setStatus('recording');
      startWatch();
      persist(true);
    },
    [startWatch, persist],
  );

  const pause = useCallback(() => {
    const l = live.current;
    if (statusRef.current !== 'recording') return;
    const now = Date.now();
    l.activeMs += now - l.activeSince;
    l.activeSince = 0;
    l.pausedAt = now;
    stopWatch();
    setStatus('paused');
    persist(true);
  }, [persist]);

  const resume = useCallback(() => {
    const l = live.current;
    if (statusRef.current !== 'paused') return;
    const now = Date.now();
    l.pausedTotalMs += now - l.pausedAt;
    l.activeSince = now;
    setError(null);
    setRestored(false);
    setStatus('recording');
    startWatch();
  }, [startWatch]);

  const reset = useCallback(async () => {
    stopWatch();
    live.current = fresh();
    setStatus('idle');
    setRestored(false);
    setError(null);
    await clearDraft();
  }, []);

  const finish = useCallback(
    async (opts?: { force?: boolean }) => {
      const l = live.current;
      if (statusRef.current === 'idle') return null;
      const durationSec = Math.round(elapsedMs() / 1000);
      if (!opts?.force && (l.points.length < 2 || l.distanceM < MIN_DISTANCE_M)) return null;
      stopWatch();
      const points = l.points.slice();
      const activity = buildActivity({ sport: sportRef.current, points, startedAt: l.startedAt, durationSec });
      await saveActivity(activity);
      await reset();
      return activity;
    },
    [reset],
  );

  const gps: GpsQuality =
    status !== 'recording' || live.current.lastFixAt === 0
      ? 'none'
      : Date.now() - live.current.lastFixAt > 12000 || (live.current.accuracy ?? 0) > 25
        ? 'weak'
        : 'good';

  const value: RecorderValue = {
    status,
    sport,
    points: live.current.points,
    distanceM: live.current.distanceM,
    elapsedSec: Math.round(elapsedMs() / 1000),
    gps,
    error,
    restored,
    start,
    pause,
    resume,
    finish,
    discard: reset,
  };

  return <RecorderContext.Provider value={value}>{children}</RecorderContext.Provider>;
}
