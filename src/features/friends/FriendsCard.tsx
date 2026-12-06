import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Profile } from '../../types';
import { followByCode, getMyFriendCode, listFollowing, regenerateFriendCode, unfollow } from '../../lib/supabase';
import { useCloud } from '../auth/CloudContext';

export function FriendsCard() {
  const { session, profile } = useCloud();
  const userId = session?.user.id;
  const [code, setCode] = useState<string | null>(null);
  const [following, setFollowing] = useState<Profile[]>([]);
  const [input, setInput] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [c, f] = await Promise.all([getMyFriendCode(), listFollowing(userId)]);
      setCode(c);
      setFollowing(f);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load friends');
    }
  }, [userId]);

  useEffect(() => {
    if (profile) void load();
  }, [profile, load]);

  if (!userId || !profile) return null;

  const add = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const name = await followByCode(input);
      setMessage(`You now follow ${name}.`);
      setInput('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not follow');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setMessage('Code copied.');
    } catch {
      setMessage('Copy failed. Select the code and copy it by hand.');
    }
  };

  const rotate = async () => {
    setError(null);
    try {
      setCode(await regenerateFriendCode());
      setMessage('New code created. The old one no longer works.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change code');
    }
  };

  return (
    <section className="card stack-sm">
      <h2 className="card-kicker">Friends</h2>
      <div>
        <span className="muted small">Your friend code. Give it to people you want to see your activities.</span>
        <div className="code-row">
          <code className="code" aria-label="Your friend code">{code ?? '...'}</code>
          <button className="btn btn-quiet" onClick={() => void copy()}>Copy</button>
        </div>
        <button className="link-btn" onClick={() => void rotate()}>Make a new code</button>
      </div>

      <form onSubmit={add} className="stack-sm">
        <label className="field">
          <span>Follow someone with their code</span>
          <input value={input} onChange={(e) => setInput(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </label>
        <button className="btn btn-solid" disabled={busy || !input.trim()}>Follow</button>
      </form>

      {following.length > 0 && (
        <ul className="plain-list">
          {following.map((p) => (
            <li key={p.id}>
              <span>{p.displayName}</span>
              <button className="link-btn link-btn--danger" onClick={() => void unfollow(userId, p.id).then(load)}>Unfollow</button>
            </li>
          ))}
        </ul>
      )}
      {message && <p className="muted small" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
