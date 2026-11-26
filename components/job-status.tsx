'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, RefreshCw } from 'lucide-react';
type JobState = { runs: { lastRunAt?: string; lastError?: string }[]; delivery: { id: string; channel: string; status: string; lastError?: string }[]; configured: { email: boolean; push: boolean }; error?: string };
export function JobStatus() {
  const [data, setData] = useState<JobState | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => { const r = await fetch('/api/jobs'); if (r.ok) setData(await r.json() as JobState); };
  useEffect(() => { void load(); }, []);
  const run = async () => {
    setBusy(true); setMessage('');
    try {
      const r = await fetch('/api/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const d: { error?: string; events?: number; accepted?: number } = r.headers.get('content-type')?.includes('json') ? await r.json() : {};
      if (!r.ok) throw Error(d.error || `Request failed (status ${r.status}).`);
      setMessage(`Done — ${d.events ?? 0} alert${d.events === 1 ? '' : 's'} checked, ${d.accepted ?? 0} email${d.accepted === 1 ? '' : 's'} sent.`);
      await load();
    } catch (e) { setMessage((e as Error).message); } finally { setBusy(false); }
  };
  const last = data?.runs[0]?.lastRunAt;
  const failed = data?.delivery.filter(d => ['failed', 'review_required'].includes(d.status)) ?? [];
  const Status = ({ ok, label }: { ok: boolean; label: string }) => (
    <span className={`status-pill ${ok ? 'ok' : 'off'}`}>{ok ? <CheckCircle2 size={14} /> : <CircleAlert size={14} />}{label}</span>
  );
  return (
    <section className="settings-card">
      <div className="settings-head">
        <div>
          <h3>Reminder service</h3>
          <p className="settings-sub">Checks for overdue commitments and meetings every morning and sends any emails.</p>
        </div>
        <button className="btn-secondary" disabled={busy} onClick={run}><RefreshCw size={15} className={busy ? 'spin' : ''} /> {busy ? 'Running…' : 'Run now'}</button>
      </div>
      <dl className="settings-facts">
        <div><dt>Last run</dt><dd>{last ? new Date(last).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not run yet'}</dd></div>
        <div><dt>Email</dt><dd>{data ? <Status ok={data.configured.email} label={data.configured.email ? 'Connected' : 'Not set up'} /> : '…'}</dd></div>
        <div><dt>Phone push</dt><dd>{data ? <Status ok={data.configured.push} label={data.configured.push ? 'Connected' : 'Not set up'} /> : '…'}</dd></div>
      </dl>
      {message && <p className="settings-note" role="status">{message}</p>}
      {failed.length > 0 && <p className="settings-warn">{failed.length} message{failed.length === 1 ? '' : 's'} could not be delivered. {failed[0].lastError}</p>}
    </section>
  );
}
