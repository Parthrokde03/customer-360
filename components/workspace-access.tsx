'use client';
import { useEffect, useState } from 'react';
import { FieldLabel } from './req';
import { KeyRound, Mail, ShieldCheck, UserPlus, UserX, UserCheck, Copy, Check, X, Pencil } from 'lucide-react';
import type { Membership } from '../lib/policy';
import { businessFunctions } from '../lib/data';

type SignIn = 'none' | 'awaiting' | 'expired' | 'ready';
type Member = Membership & { signIn?: SignIn };
type Invite = { id: string; name: string; email: string; role: string; workspace: string; functions?: string[]; customers?: string[]; signIn?: SignIn };
type State = { member: Membership; members: Member[]; invitations: Invite[]; pending?: Invite[] };
type CustomerOption = { id: string; title?: string; function?: string };
type Draft = { email: string; name: string; role: string; functions: string[]; customers: string[]; active: boolean; existing: boolean };

// Matches client requirement 5H (Access Control).
const ROLES: [string, string, string][] = [
  ['relationship_owner', 'Relationship owner', 'Sees the customers they own or are assigned'],
  ['function_head', 'Function head', 'Sees customers in their functions'],
  ['action_owner', 'Action owner', 'Sees only actions assigned to them'],
  ['ceo', 'GCC leadership', 'Sees everything'],
  ['admin', 'Administrator', 'Everything, plus members and master data'],
];
const roleName = (r: string) => ROLES.find(([v]) => v === r)?.[1] ?? r;
const initials = (s: string) => s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('');
const blank: Draft = { email: '', name: '', role: 'relationship_owner', functions: [], customers: [], active: true, existing: false };

const PREVIEW: State = {
  member: { email: 'you@welspun.com', name: 'You', role: 'admin', functions: [], customers: [], active: true },
  members: [
    { email: 'you@welspun.com', name: 'You', role: 'admin', functions: [], customers: [], active: true, signIn: 'ready' },
    { email: 'priya.sharma@welspun.com', name: 'Priya Sharma', role: 'relationship_owner', functions: [], customers: [], active: true, signIn: 'ready' },
    { email: 'ananya.rao@welspun.com', name: 'Ananya Rao', role: 'function_head', functions: ['IT'], customers: [], active: true, signIn: 'awaiting' },
    { email: 'vikram.mehta@welspun.com', name: 'Vikram Mehta', role: 'action_owner', functions: [], customers: [], active: false, signIn: 'ready' },
  ],
  invitations: [],
  pending: [{ id: 'p1', name: 'Rahul Desai', email: 'rahul.desai@welspun.com', role: 'ceo', workspace: '', signIn: 'awaiting' }],
};

async function readJson(r: Response): Promise<Record<string, unknown>> {
  return r.headers.get('content-type')?.includes('json') ? await r.json() : {};
}

function statusLabel(active: boolean, signIn: SignIn | undefined, invited: boolean): [string, string] {
  if (!active) return ['Disabled', 'off'];
  if (signIn === 'expired') return ['Temporary password expired', 'pending'];
  if (signIn === 'awaiting') return ['Awaiting first sign-in', 'pending'];
  if (signIn === 'none') return [invited ? 'Invited — no sign-in yet' : 'No sign-in', 'pending'];
  return [invited ? 'Invited' : 'Active', invited ? 'pending' : 'on'];
}

export function WorkspaceAccess({ signedIn, onChange, customers = [] }: { signedIn: boolean; onChange: () => Promise<void>; customers?: CustomerOption[] }) {
  const [state, setState] = useState<State | null>(signedIn ? null : PREVIEW);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [temp, setTemp] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [customerFilter, setCustomerFilter] = useState('');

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

  /** Issues a single-use temporary password. Emailed when email is configured; otherwise shown once to the admin. */
  const issueSignIn = async (email: string) => {
    const d = await call({ operation: 'reset-password', id: email });
    const hours = Number(d.expiresInHours) || 72;
    if (d.emailed) { setTemp(null); return `Sign-in details emailed to ${email}. The temporary password works once and expires in ${hours} hours.`; }
    setTemp({ email, password: String(d.temporaryPassword || '') }); setCopied(false);
    return `Email isn’t configured, so share the temporary password below privately. It expires in ${hours} hours.`;
  };

  const setupSignIn = (email: string) => run(async () => {
    const text = await issueSignIn(email);
    await load();
    setNotice({ ok: true, text });
  });

  const toggleActive = (m: Member) => run(async () => {
    await call({ operation: 'member', data: { email: m.email, name: m.name, role: m.role, functions: m.functions, customers: m.customers, active: !m.active } });
    await load(); await onChange();
    setNotice({ ok: true, text: `${m.name} ${m.active ? 'disabled and signed out everywhere' : 'enabled'}.` });
  });

  const save = (form: HTMLFormElement) => run(async () => {
    if (!draft) return;
    const fd = new FormData(form);
    const email = (draft.existing ? draft.email : String(fd.get('email'))).trim().toLowerCase();
    const role = String(fd.get('role'));
    // Only keep the scope that applies to the chosen role.
    const functions = role === 'function_head' ? draft.functions : [];
    const scoped = role === 'function_head' || role === 'relationship_owner';
    await call({ operation: 'member', data: { email, name: String(fd.get('name')).trim(), role, functions, customers: scoped ? draft.customers : [], active: draft.active } });
    let text = draft.existing ? `Access updated for ${email}.` : `${email} invited.`;
    if (!draft.existing) text += ' ' + await issueSignIn(email);
    setDraft(null);
    await load(); await onChange();
    setNotice({ ok: true, text });
  });

  if (!state) return <section className="admin-section team-panel"><p className="team-muted">Loading members…</p></section>;
  const isAdmin = state.member.role === 'admin';
  const toggle = (key: 'functions' | 'customers', value: string) => setDraft(d => d && ({ ...d, [key]: d[key].includes(value) ? d[key].filter(v => v !== value) : [...d[key], value] }));
  const customerName = (id: string) => customers.find(c => c.id === id)?.title || id;
  const scopeText = (m: { role: string; functions?: string[]; customers?: string[] }) => {
    const parts = [...(m.role === 'function_head' ? m.functions ?? [] : []), ...((m.role === 'function_head' || m.role === 'relationship_owner') ? (m.customers ?? []).map(customerName) : [])];
    return parts.length ? parts.join(', ') : m.role === 'relationship_owner' ? 'Customers where they are the owner' : '';
  };
  const visibleCustomers = customers.filter(c => !customerFilter || (c.title || '').toLowerCase().includes(customerFilter.toLowerCase()));
  const activeCount = state.members.filter(m => m.active).length;

  return (
    <section className="admin-section team-panel" aria-labelledby="team-title">
      <header className="team-head">
        <div>
          <h3 id="team-title">Members</h3>
          <p className="team-muted">{activeCount} active member{activeCount === 1 ? '' : 's'}{state.pending?.length ? ` · ${state.pending.length} pending invitation${state.pending.length === 1 ? '' : 's'}` : ''}</p>
        </div>
        {isAdmin && !draft && <button className="btn-primary" onClick={() => { setDraft(blank); setCustomerFilter(''); }}><UserPlus size={16} /> Invite member</button>}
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
            <p>Shown only once. It works for the first sign-in only — they’ll be asked to set their own password straight away.</p>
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

      {isAdmin && draft && (
        <form className="team-invite-form" onSubmit={e => { e.preventDefault(); void save(e.currentTarget); }}>
          <div className="team-form-title">{draft.existing ? <><Pencil size={16} /> Edit access for {draft.name}</> : <><UserPlus size={16} /> Invite a colleague</>}</div>
          <div className="team-form-grid">
            <label className="form-label"><FieldLabel>Full name</FieldLabel><input name="name" required className="form-input" defaultValue={draft.name} placeholder="Priya Sharma" /></label>
            <label className="form-label"><FieldLabel>Work email</FieldLabel><input name="email" type="email" required className="form-input" defaultValue={draft.email} disabled={draft.existing} placeholder="name@welspun.com" /></label>
            <label className="form-label team-span">Role
              <select name="role" className="form-select" value={draft.role} onChange={e => setDraft({ ...draft, role: e.target.value })}>
                {ROLES.map(([v, label, hint]) => <option key={v} value={v}>{label} — {hint}</option>)}
              </select>
            </label>
          </div>

          {draft.role === 'function_head' && (
            <fieldset className="form-label team-span">
              <legend>Functions they head <span className="team-optional">required</span></legend>
              <div className="team-chips">
                {businessFunctions.map(f => <label key={f} className="team-check"><input type="checkbox" checked={draft.functions.includes(f)} onChange={() => toggle('functions', f)} /> {f}</label>)}
              </div>
            </fieldset>
          )}

          {(draft.role === 'function_head' || draft.role === 'relationship_owner') && (
            <fieldset className="form-label team-span">
              <legend>{draft.role === 'relationship_owner' ? 'Customers they manage' : 'Extra customers outside their functions'} <span className="team-optional">optional</span></legend>
              {draft.role === 'relationship_owner' && <p className="team-muted">They always see customers where they’re set as relationship owner. Add any others here.</p>}
              {customers.length > 8 && <input className="form-input" placeholder="Filter customers" value={customerFilter} onChange={e => setCustomerFilter(e.target.value)} />}
              <div className="team-chips" style={{ maxHeight: 180, overflowY: 'auto' }}>
                {visibleCustomers.length ? visibleCustomers.map(c => <label key={c.id} className="team-check"><input type="checkbox" checked={draft.customers.includes(c.id)} onChange={() => toggle('customers', c.id)} /> {c.title || c.id}</label>) : <span className="team-muted">No customers yet.</span>}
              </div>
            </fieldset>
          )}

          {!draft.existing && <p className="team-muted">They’ll get a single-use temporary password (valid 72 hours) and must set their own password on first sign-in.</p>}
          <div className="team-form-actions">
            <button type="button" className="btn-secondary" onClick={() => setDraft(null)}>Cancel</button>
            <button className="btn-primary" disabled={busy || (draft.role === 'function_head' && !draft.functions.length)}>{busy ? 'Saving…' : draft.existing ? 'Save access' : 'Send invitation'}</button>
          </div>
        </form>
      )}

      <ul className="team-list">
        {state.members.map(m => {
          const [label, tone] = statusLabel(m.active, m.signIn, false);
          const scope = scopeText(m);
          return (
            <li key={m.email} className={m.active ? '' : 'inactive'}>
              <span className="team-avatar" aria-hidden="true">{initials(m.name || m.email)}</span>
              <span className="team-who">
                <strong>{m.name}{m.email === state.member.email && <em className="team-you">You</em>}</strong>
                <small>{m.email}{scope && <> · {scope}</>}</small>
              </span>
              <span className={`team-role role-${m.role}`}>{roleName(m.role)}</span>
              <span className={`team-status ${tone}`}>{label}</span>
              <span className="team-actions">
                {isAdmin && m.email !== state.member.email && <>
                  <button className="chip-btn" disabled={busy} onClick={() => { setDraft({ email: m.email, name: m.name, role: m.role, functions: m.functions, customers: m.customers, active: m.active, existing: true }); setCustomerFilter(''); }}><Pencil size={14} /> Edit access</button>
                  <button className="chip-btn" disabled={busy} onClick={() => setupSignIn(m.email)} title="Issue a new single-use temporary password"><KeyRound size={14} /> {m.signIn === 'none' ? 'Set up sign-in' : 'Reset password'}</button>
                  <button className={`chip-btn ${m.active ? 'danger' : ''}`} disabled={busy} onClick={() => toggleActive(m)}>{m.active ? <><UserX size={14} /> Disable</> : <><UserCheck size={14} /> Enable</>}</button>
                </>}
              </span>
            </li>
          );
        })}
        {(state.pending || []).map(p => {
          const [label, tone] = statusLabel(true, p.signIn, true);
          const scope = scopeText(p);
          return (
            <li key={p.id} className="pending">
              <span className="team-avatar pending" aria-hidden="true">{initials(p.name || p.email)}</span>
              <span className="team-who"><strong>{p.name}</strong><small>{p.email}{scope && <> · {scope}</>}</small></span>
              <span className={`team-role role-${p.role}`}>{roleName(p.role)}</span>
              <span className={`team-status ${tone}`}>{label}</span>
              <span className="team-actions">
                {isAdmin && <button className="chip-btn" disabled={busy} onClick={() => setupSignIn(p.email)}><KeyRound size={14} /> {p.signIn === 'none' ? 'Set up sign-in' : 'Resend invite'}</button>}
              </span>
            </li>
          );
        })}
      </ul>
      {isAdmin && <p className="team-foot"><ShieldCheck size={14} /> Disabling a member or resetting their password signs them out of every browser and device immediately.</p>}
    </section>
  );
}
