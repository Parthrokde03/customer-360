'use client';
import { useEffect, useState } from 'react';
import { KeyRound, Mail, ShieldCheck, UserPlus, UserX, UserCheck, Copy, Check, X } from 'lucide-react';
import type { Membership } from '../lib/policy';

type Invite = { id: string; name: string; email: string; role: string; workspace: string };
type State = { member: Membership; members: Membership[]; invitations: Invite[]; pending?: Invite[] };

const ROLES: [string, string, string][] = [
  ['relationship_owner', 'Relationship owner', 'Sees customers they own'],
  ['function_head', 'Function head', 'Sees customers in their functions'],
  ['action_owner', 'Action owner', 'Sees only actions assigned to them'],
  ['ceo', 'GCC leadership', 'Sees everything, read and write'],
  ['admin', 'Administrator', 'Full access plus member management'],
];
const roleName = (r: string) => ROLES.find(([v]) => v === r)?.[1] ?? r;
const initials = (s: string) => s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('');

const PREVIEW: State = {
  member: { email: 'you@welspun.com', name: 'You', role: 'admin', functions: [], customers: [], active: true },
  members: [
    { email: 'you@welspun.com', name: 'You', role: 'admin', functions: [], customers: [], active: true },
    { email: 'priya.sharma@welspun.com', name: 'Priya Sharma', role: 'relationship_owner', functions: ['Operations'], customers: [], active: true },
    { email: 'ananya.rao@welspun.com', name: 'Ananya Rao', role: 'function_head', functions: ['IT'], customers: [], active: true },
    { email: 'vikram.mehta@welspun.com', name: 'Vikram Mehta', role: 'action_owner', functions: [], customers: [], active: false },
  ],
  invitations: [],
  pending: [{ id: 'p1', name: 'Rahul Desai', email: 'rahul.desai@welspun.com', role: 'ceo', workspace: '' }],
};

async function readJson(r: Response): Promise<Record<string, unknown>> {
  return r.headers.get('content-type')?.includes('json') ? await r.json() : {};
}

export function WorkspaceAccess({ signedIn, onChange }: { signedIn: boolean; onChange: () => Promise<void> }) {
  const [state, setState] = useState<State | null>(signedIn ? null : PREVIEW);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [temp, setTemp] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  const load = async () => {
    const r = await fetch('/api/workspace');
    const d = await readJson(r) as unknown as State & { error?: string };
    if (!r.ok) throw Error(d.error || `Could not load members (status ${r.status}).`);
    setState(d);
  };
  useEffect(() => { if (signedIn) load().catch(e => setNotice({ ok: false, text: e.message })); }, [signedIn]);

  const call = async (body: unknown) => {
    const r = await fetch('/api/workspace', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await readJson(r);
    if (!r.ok) throw Error(String(d.error || `Request failed (status ${r.status}).`));
    return d;
  };

  const run = async (fn: () => Promise<void>) => {
    if (!signedIn) { setNotice({ ok: true, text: 'Preview only — sign in to manage real members.' }); return; }
    setBusy(true); setNotice(null);
    try { await fn(); } catch (e) { setNotice({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  };

  const setupSignIn = (email: string) => run(async () => {
    const d = await call({ operation: 'reset-password', id: email });
    setTemp({ email, password: String(d.temporaryPassword || '') }); setCopied(false);
  });

  const toggleActive = (m: Membership) => run(async () => {
    await call({ operation: 'member', data: { ...m, active: !m.active } });
    await load(); await onChange();
    setNotice({ ok: true, text: `${m.name} ${m.active ? 'disabled and signed out everywhere' : 'enabled'}.` });
  });

  const invite = (form: HTMLFormElement) => run(async () => {
    const fd = new FormData(form);
    const email = String(fd.get('email')).trim().toLowerCase();
    const list = (k: string) => String(fd.get(k) || '').split(',').map(s => s.trim()).filter(Boolean);
    await call({ operation: 'member', data: { email, name: fd.get('name'), role: fd.get('role'), functions: list('functions'), customers: list('customers'), active: true } });
    if (fd.get('createLogin')) {
      const d = await call({ operation: 'reset-password', id: email });
      setTemp({ email, password: String(d.temporaryPassword || '') }); setCopied(false);
    }
    form.reset(); setInviteOpen(false);
    await load(); await onChange();
    setNotice({ ok: true, text: `Invitation saved for ${email}. They join this workspace automatically the first time they sign in.` });
  });

  if (!state) return <section className="admin-section team-panel"><p className="team-muted">Loading members…</p></section>;
  const isAdmin = state.member.role === 'admin';

  return (
    <section className="admin-section team-panel" aria-labelledby="team-title">
      <header className="team-head">
        <div>
          <h3 id="team-title">Team &amp; access</h3>
          <p className="team-muted">{state.members.filter(m => m.active).length} active member{state.members.filter(m => m.active).length === 1 ? '' : 's'}{state.pending?.length ? ` · ${state.pending.length} pending invitation${state.pending.length === 1 ? '' : 's'}` : ''}</p>
        </div>
        {isAdmin && !inviteOpen && <button className="btn-primary" onClick={() => setInviteOpen(true)}><UserPlus size={16} /> Invite member</button>}
      </header>

      {notice && <div role={notice.ok ? 'status' : 'alert'} className={`team-notice ${notice.ok ? 'ok' : 'error'}`}>{notice.text}<button aria-label="Dismiss" onClick={() => setNotice(null)}><X size={14} /></button></div>}

      {temp && (
        <div role="status" className="team-secret">
          <div className="team-secret-icon"><KeyRound size={18} /></div>
          <div className="team-secret-body">
            <strong>Temporary password for {temp.email}</strong>
            <div className="team-secret-value">
              <code>{temp.password}</code>
              <button className="chip-btn" onClick={async () => { try { await navigator.clipboard.writeText(temp.password); setCopied(true); } catch { /* clipboard blocked */ } }}>
                {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
              </button>
            </div>
            <p>Shown only once. Share it privately — they should change it from the account menu after signing in.</p>
          </div>
          <button className="team-secret-close" aria-label="Close" onClick={() => setTemp(null)}><X size={16} /></button>
        </div>
      )}

      {state.invitations.map(i => (
        <div key={i.id} className="team-invite-banner">
          <Mail size={18} />
          <span>You’ve been invited by <strong>{i.workspace}</strong> as <strong>{roleName(i.role)}</strong>. Accepting moves you out of your current workspace.</span>
          <button className="btn-secondary" disabled={busy} onClick={() => run(async () => { await call({ operation: 'accept', id: i.id }); window.location.reload(); })}>Accept</button>
        </div>
      ))}

      {isAdmin && inviteOpen && (
        <form className="team-invite-form" onSubmit={e => { e.preventDefault(); void invite(e.currentTarget); }}>
          <div className="team-form-title"><UserPlus size={16} /> Invite a colleague</div>
          <div className="team-form-grid">
            <label className="form-label">Full name<input name="name" required className="form-input" placeholder="Priya Sharma" /></label>
            <label className="form-label">Work email<input name="email" type="email" required className="form-input" placeholder="name@welspun.com" /></label>
            <label className="form-label">Role
              <select name="role" className="form-select" defaultValue="relationship_owner">
                {ROLES.map(([v, label, hint]) => <option key={v} value={v}>{label} — {hint}</option>)}
              </select>
            </label>
            <label className="form-label"><span>Functions <span className="team-optional">optional</span></span><input name="functions" placeholder="IT, Finance" className="form-input" /></label>
            <label className="form-label team-span"><span>Customer IDs <span className="team-optional">optional</span></span><input name="customers" className="form-input" placeholder="Leave blank unless they need specific customers" /></label>
          </div>
          <label className="team-check"><input type="checkbox" name="createLogin" defaultChecked /> Create their sign-in now and show me a temporary password</label>
          <div className="team-form-actions">
            <button type="button" className="btn-secondary" onClick={() => setInviteOpen(false)}>Cancel</button>
            <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Send invitation'}</button>
          </div>
        </form>
      )}

      <ul className="team-list">
        {state.members.map(m => (
          <li key={m.email} className={m.active ? '' : 'inactive'}>
            <span className="team-avatar" aria-hidden="true">{initials(m.name || m.email)}</span>
            <span className="team-who">
              <strong>{m.name}{m.email === state.member.email && <em className="team-you">You</em>}</strong>
              <small>{m.email}</small>
            </span>
            <span className={`team-role role-${m.role}`}>{roleName(m.role)}</span>
            <span className={`team-status ${m.active ? 'on' : 'off'}`}>{m.active ? 'Active' : 'Disabled'}</span>
            <span className="team-actions">
              {isAdmin && m.email !== state.member.email && <>
                <button className="chip-btn" disabled={busy} onClick={() => setupSignIn(m.email)} title="Create or reset this person's password"><KeyRound size={14} /> Reset sign-in</button>
                <button className={`chip-btn ${m.active ? 'danger' : ''}`} disabled={busy} onClick={() => toggleActive(m)}>{m.active ? <><UserX size={14} /> Disable</> : <><UserCheck size={14} /> Enable</>}</button>
              </>}
            </span>
          </li>
        ))}
        {(state.pending || []).map(p => (
          <li key={p.id} className="pending">
            <span className="team-avatar pending" aria-hidden="true">{initials(p.name || p.email)}</span>
            <span className="team-who"><strong>{p.name}</strong><small>{p.email}</small></span>
            <span className={`team-role role-${p.role}`}>{roleName(p.role)}</span>
            <span className="team-status pending">Invited</span>
            <span className="team-actions">
              {isAdmin && <button className="chip-btn" disabled={busy} onClick={() => setupSignIn(p.email)}><KeyRound size={14} /> Set up sign-in</button>}
            </span>
          </li>
        ))}
      </ul>
      <p className="team-foot"><ShieldCheck size={14} /> Disabling a member signs them out of every browser and device immediately.</p>
    </section>
  );
}
