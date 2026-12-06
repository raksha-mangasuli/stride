import type { Profile } from '../../types';
import { requireClient } from './client';

export async function loadProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await requireClient()
    .from('profiles')
    .select('id,display_name')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { id: data.id as string, displayName: data.display_name as string } : null;
}

export async function saveDisplayName(userId: string, displayName: string): Promise<void> {
  const { error } = await requireClient()
    .from('profiles')
    .upsert({ id: userId, display_name: displayName.trim() });
  if (error) throw new Error(error.message);
}

export async function getMyFriendCode(): Promise<string> {
  const { data, error } = await requireClient().rpc('my_friend_code');
  if (error) throw new Error(error.message);
  return data as string;
}

export async function regenerateFriendCode(): Promise<string> {
  const { data, error } = await requireClient().rpc('regenerate_friend_code');
  if (error) throw new Error(error.message);
  return data as string;
}

/** Returns the display name of the person now followed. */
export async function followByCode(code: string): Promise<string> {
  const { data, error } = await requireClient().rpc('follow_by_code', { code: code.trim() });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function listFollowing(userId: string): Promise<Profile[]> {
  const client = requireClient();
  const { data: rows, error } = await client.from('follows').select('followee_id').eq('follower_id', userId);
  if (error) throw new Error(error.message);
  const ids = (rows ?? []).map((r) => r.followee_id as string);
  if (ids.length === 0) return [];
  const { data: people, error: e2 } = await client.from('profiles').select('id,display_name').in('id', ids);
  if (e2) throw new Error(e2.message);
  return (people ?? []).map((p) => ({ id: p.id as string, displayName: p.display_name as string }));
}

export async function unfollow(userId: string, followeeId: string): Promise<void> {
  const { error } = await requireClient()
    .from('follows')
    .delete()
    .eq('follower_id', userId)
    .eq('followee_id', followeeId);
  if (error) throw new Error(error.message);
}
