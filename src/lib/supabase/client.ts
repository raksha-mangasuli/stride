import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Null when no keys are set. The app then runs fully local. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      })
    : null;

export const isCloudConfigured = supabase !== null;

export function requireClient(): SupabaseClient {
  if (!supabase) throw new Error('Cloud sync is not configured.');
  return supabase;
}
