'use client';
import { useEffect, useState } from 'react';
import { Smartphone, Copy, Check } from 'lucide-react';
type Device = { id: string; name: string; expiresAt: string; revoked: boolean };
export function DeviceAccess() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const load = async () => { const r = await fetch('/api/devices'); if (r.ok) setDevices(await r.json() as Device[]); };
  useEffect(() => { void load(); }, []);
  const post = async (data: unknown) => {
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/devices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const d = r.headers.get('content-type')?.includes('json') ? await r.json() as { token?: string; error?: string } : {};
      if (!r.ok) throw Error(d.error || `Request failed (status ${r.status}).`);
      setToken(d.token || ''); setCopied(false); await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const active = devices.filter(d => !d.revoked);
  return (
    <details className="settings-card settings-advanced">
      <summary><Smartphone size={16} /> Mobile device keys <span className="settings-optional">Advanced · optional</span></summary>
      <p className="settings-sub">The mobile app normally signs in with email and password. Use a device key only for shared or managed phones. Keys last 30 days and can be revoked any time.</p>
      <form className="device-form" onSubmit={e => { e.preventDefault(); void post({ name: new FormData(e.currentTarget).get('name') }); e.currentTarget.reset(); }}>
        <input name="name" required maxLength={80} placeholder="Device name, e.g. Priya's work phone" className="form-input" aria-label="Device name" />
        <button className="btn-secondary" disabled={busy}>Create key</button>
      </form>
      {token && (
        <div className="team-secret" role="status">
          <div className="team-secret-body">
            <strong>Copy this key into the mobile app now — it is shown only once.</strong>
            <div className="team-secret-value"><code>{token}</code>
              <button className="chip-btn" onClick={async () => { try { await navigator.clipboard.writeText(token); setCopied(true); } catch { /* blocked */ } }}>{copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}</button>
              <button className="chip-btn" onClick={() => setToken('')}>Done</button>
            </div>
          </div>
        </div>
      )}
      {error && <p className="settings-warn" role="alert">{error}</p>}
      {active.length > 0 && (
        <ul className="device-list">
          {active.map(d => (
            <li key={d.id}><span><strong>{d.name}</strong><small>Expires {new Date(d.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span>
              <button className="chip-btn danger" disabled={busy} onClick={() => void post({ revoke: d.id })}>Revoke</button></li>
          ))}
        </ul>
      )}
    </details>
  );
}
