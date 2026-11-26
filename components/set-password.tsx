'use client';
import { useState } from 'react';

/** Shown right after signing in with a temporary password. The workspace stays locked until this is done. */
export function SetPassword({ name, email }: { name: string; email: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const newPassword = String(fd.get('next') ?? '');
    if (newPassword !== String(fd.get('confirm') ?? '')) { setError('The passwords do not match.'); return; }
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ newPassword }) });
      const data: { error?: string } = res.headers.get('content-type')?.includes('json') ? await res.json() : {};
      if (res.status === 401) { window.location.href = '/?login=expired'; return; }
      if (!res.ok) throw new Error(data.error || `Could not set password (status ${res.status}).`);
      window.location.href = '/';
    } catch (err) {
      setError((err as Error).message || 'Could not reach the server. Try again.');
      setBusy(false);
    }
  }

  return (
    <main className="login-page single">
      <section className="login-card" aria-labelledby="setpw-title">
        <div className="login-brand">Welspun GCC</div>
        <h1 id="setpw-title">Set your password</h1>
        <p className="login-sub">Welcome{name ? `, ${name}` : ''}. You signed in with a temporary password. Choose your own password to open Customer 360.</p>
        <form className="login-form" onSubmit={submit}>
          <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
          <label className="form-label">New password (at least 12 characters)<input className="form-input" type="password" name="next" autoComplete="new-password" minLength={12} maxLength={256} required autoFocus /></label>
          <label className="form-label">Confirm new password<input className="form-input" type="password" name="confirm" autoComplete="new-password" minLength={12} maxLength={256} required /></label>
          {error && <p role="alert" className="login-error">{error}</p>}
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Set password and continue'}</button>
        </form>
        <form method="post" action="/signout-with-chatgpt"><button className="btn-secondary" type="submit" style={{ width: '100%', marginTop: 8 }}>Sign out</button></form>
      </section>
    </main>
  );
}
