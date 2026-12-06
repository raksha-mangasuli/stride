import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Profile } from '../../types';
import { isCloudConfigured, supabase, loadProfile, saveDisplayName, pushPending } from '../../lib/supabase';
import { onActivitiesChanged } from '../../lib/db';

interface CloudValue {
  configured: boolean;
  /** False until the stored session has been checked */
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  syncing: boolean;
  syncError: string | null;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  setDisplayName: (name: string) => Promise<void>;
  syncNow: () => Promise<void>;
}

const CloudContext = createContext<CloudValue | null>(null);

export function useCloud(): CloudValue {
  const ctx = useContext(CloudContext);
  if (!ctx) throw new Error('useCloud must be used inside CloudProvider');
  return ctx;
}

export function CloudProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isCloudConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncingRef = useRef(false);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    loadProfile(userId)
      .then((p) => !cancelled && setProfile(p))
      .catch((e: Error) => !cancelled && setSyncError(e.message));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const syncNow = useCallback(async () => {
    if (!userId || !profile || syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      await pushPending(userId);
      setSyncError(null);
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : 'Sync failed');
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [userId, profile]);

  // Sync when we become able to, when local data changes, and when the network returns
  useEffect(() => {
    if (!userId || !profile) return;
    void syncNow();
    const off = onActivitiesChanged(() => void syncNow());
    const onOnline = () => void syncNow();
    window.addEventListener('online', onOnline);
    return () => {
      off();
      window.removeEventListener('online', onOnline);
    };
  }, [userId, profile, syncNow]);

  const value = useMemo<CloudValue>(
    () => ({
      configured: isCloudConfigured,
      ready,
      session,
      profile,
      syncing,
      syncError,
      sendCode: async (email) => {
        if (!supabase) return;
        const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
        if (error) throw new Error(error.message);
      },
      verifyCode: async (email, code) => {
        if (!supabase) return;
        const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
        if (error) throw new Error(error.message);
      },
      signOut: async () => {
        await supabase?.auth.signOut();
      },
      setDisplayName: async (name) => {
        if (!userId) return;
        await saveDisplayName(userId, name);
        setProfile({ id: userId, displayName: name.trim() });
      },
      syncNow,
    }),
    [ready, session, profile, syncing, syncError, userId, syncNow],
  );

  return <CloudContext.Provider value={value}>{children}</CloudContext.Provider>;
}
