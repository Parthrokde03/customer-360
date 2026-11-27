'use client';
import { useState } from 'react';

export default function AccountPage() {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const currentPassword = String(fd.get('current') ?? '');
    const newPassword = String(fd.get('next') ?? '');
    if (newPassword !== String(fd.get('confirm') ?? '')) { setMessage({ ok: false, text: 'The new passwords do not match.' }); return; }
    setBusy(true); setMessage(null);
    try {
      const res = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword }) });
      const data: { error?: string } = res.headers.get('content-type')?.includes('json') ? await res.json() : {};
      if (!res.ok) throw new Error(data.error || `Could not change password (status ${res.status}).`);
      form.reset();
      setMessage({ ok: true, text: 'Password changed. Other browsers and devices have been signed out.' });
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message || 'Could not reach the server. Try again.' });
    } finally { setBusy(false); }
  }

  return (
    <main className="login-page single">
      <section className="login-card" aria-labelledby="account-title">
        <div className="login-brand">Welspun GCC</div>
        <h1 id="account-title">Change password</h1>
        <form className="login-form" onSubmit={submit}>
          <label className="form-label">Current password<input className="form-input" type="password" name="current" autoComplete="current-password" placeholder="Your current password" required /></label>
          <label className="form-label">New password (at least 12 characters)<input className="form-input" type="password" name="next" autoComplete="new-password" minLength={12} placeholder="At least 12 characters" required /></label>
          <label className="form-label">Confirm new password<input className="form-input" type="password" name="confirm" autoComplete="new-password" minLength={12} placeholder="Type it again" required /></label>
          {message && <p role={message.ok ? 'status' : 'alert'} className={message.ok ? undefined : 'login-error'}>{message.text}</p>}
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
          <p><a href="/">Back to workspace</a></p>
        </form>
      </section>
    </main>
  );
}
