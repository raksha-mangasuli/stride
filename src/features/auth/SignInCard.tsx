import { useState, type FormEvent } from 'react';
import { useCloud } from './CloudContext';

export function SignInCard() {
  const cloud = useCloud();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  if (!cloud.configured) return null;
  if (!cloud.ready) return <section className="card"><p className="muted">Checking sign in</p></section>;

  if (cloud.session && !cloud.profile) {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      void run(() => cloud.setDisplayName(name));
    };
    return (
      <section className="card stack-sm">
        <h2 className="card-kicker">Choose a display name</h2>
        <p className="muted small">Friends who follow you will see this on your activities.</p>
        <form onSubmit={submit} className="stack-sm">
          <label className="field">
            <span>Display name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required autoComplete="nickname" />
          </label>
          <button className="btn btn-solid" disabled={busy || !name.trim()}>Save name</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    );
  }

  if (cloud.session && cloud.profile) {
    return (
      <section className="card stack-sm">
        <h2 className="card-kicker">Account</h2>
        <p>
          <strong>{cloud.profile.displayName}</strong>
          <br />
          <span className="muted small">{cloud.session.user.email}</span>
        </p>
        <p className="muted small" role="status">
          {cloud.syncing ? 'Syncing' : cloud.syncError ? `Sync problem: ${cloud.syncError}` : 'Everything is backed up to your cloud account.'}
        </p>
        <div className="row">
          <button className="btn btn-quiet" onClick={() => void cloud.syncNow()} disabled={cloud.syncing}>Sync now</button>
          <button className="btn btn-quiet" onClick={() => void cloud.signOut()}>Sign out</button>
        </div>
      </section>
    );
  }

  const sendCode = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await cloud.sendCode(email.trim());
      setStep('code');
    });
  };
  const verify = (e: FormEvent) => {
    e.preventDefault();
    void run(() => cloud.verifyCode(email.trim(), code));
  };

  return (
    <section className="card stack-sm">
      <h2 className="card-kicker">Sign in to share with friends</h2>
      {step === 'email' ? (
        <form onSubmit={sendCode} className="stack-sm">
          <p className="muted small">No password. We email you a code.</p>
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" inputMode="email" />
          </label>
          <button className="btn btn-solid" disabled={busy || !email}>Email me a code</button>
        </form>
      ) : (
        <form onSubmit={verify} className="stack-sm">
          <p className="muted small">Enter the code we sent to {email}.</p>
          <label className="field">
            <span>Code</span>
            <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" required />
          </label>
          <div className="row">
            <button type="button" className="btn btn-quiet" onClick={() => setStep('email')}>Back</button>
            <button className="btn btn-solid" disabled={busy || !code}>Sign in</button>
          </div>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
