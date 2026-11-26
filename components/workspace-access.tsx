'use client';
import { useEffect, useState } from 'react';
import type { Membership } from '../lib/policy';
export function WorkspaceAccess({signedIn,onChange}:{signedIn:boolean;onChange:()=>Promise<void>}) {
  const [state,setState]=useState<{member:Membership;members:Membership[];invitations:{id:string;name:string;role:string;workspace:string}[]}|null>(null);
  const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const [temp,setTemp]=useState<{email:string;password:string}|null>(null);
  const load=async()=>{const r=await fetch('/api/workspace');const d=await r.json() as {error?:string;member:Membership;members:Membership[];invitations:{id:string;name:string;role:string;workspace:string}[]};if(!r.ok)throw Error(d.error);setState(d);};
  useEffect(()=>{if(signedIn)load().catch(e=>setMessage(e.message));},[signedIn]);
  const post=async(body:unknown)=>{setBusy(true);try{const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json() as {error?:string};if(!r.ok)throw Error(d.error);await load();await onChange();setMessage('Access settings saved. New members must accept their invitation after signing in.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
  const resetPassword=async(email:string)=>{setBusy(true);setTemp(null);try{const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'reset-password',id:email})});const d:{error?:string;temporaryPassword?:string}=r.headers.get('content-type')?.includes('json')?await r.json():{};if(!r.ok)throw Error(d.error||`Request failed (status ${r.status}).`);setTemp({email,password:d.temporaryPassword||''});setMessage('');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
  if(!signedIn)return <p>Sign in to manage workspace access.</p>;
  return <section className="admin-section"><h3>Workspace members</h3><p role="status">{message}</p>
    {temp&&<div role="status" className="archive-confirm"><p>Temporary password for <strong>{temp.email}</strong>: <code>{temp.password}</code></p><p>Share it privately. It is shown only once; they should change it from Password after signing in. Their existing sessions were signed out.</p><button className="btn-secondary" onClick={()=>setTemp(null)}>Done</button></div>}
    {state?.invitations.map(i=><p key={i.id}>Invitation from workspace administered by <strong>{i.workspace}</strong> as {i.role.replace('_',' ')}. Accepting moves you out of your current workspace. <button className="btn-secondary" disabled={busy} onClick={async()=>{await post({operation:'accept',id:i.id});window.location.reload();}}>Accept invitation</button></p>)}
    <ul>{state?.members.map(m=><li key={m.email}>{m.name} · {m.email} · {m.role}{!m.active?' (disabled)':''}
      {state.member.role==='admin'&&m.email!==state.member.email&&<><button className="btn-secondary" disabled={busy} onClick={()=>post({operation:'member',data:{...m,active:!m.active}})}>{m.active?'Disable':'Enable'}</button> <button className="btn-secondary" disabled={busy} onClick={()=>resetPassword(m.email)}>Set up / reset sign-in</button></>}</li>)}</ul>
    {state?.member.role==='admin'&&<form onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);void post({operation:'member',data:{email:fd.get('email'),name:fd.get('name'),role:fd.get('role'),functions:String(fd.get('functions')).split(',').map(s=>s.trim()).filter(Boolean),customers:String(fd.get('customers')).split(',').map(s=>s.trim()).filter(Boolean),active:true}});}}>
      <p>Invite a colleague or update an existing member. After inviting, use “Set up sign-in” below the form to create their password.</p>
      <label className="form-label">Name<input name="name" required className="form-input" /></label>
      <label className="form-label">Email<input name="email" type="email" required className="form-input" /></label>
      <label className="form-label">Role<select name="role" className="form-select"><option value="relationship_owner">Relationship owner</option><option value="function_head">Function head</option><option value="action_owner">Action owner</option><option value="ceo">GCC leadership</option><option value="admin">Administrator</option></select></label>
      <label className="form-label">Functions (comma separated)<input name="functions" placeholder="IT, Finance" className="form-input" /></label>
      <label className="form-label">Customer IDs (optional; owners also see customers assigned to them)<input name="customers" className="form-input" /></label>
      <button className="btn-primary" disabled={busy}>Save membership</button>
    </form>}
    {state?.member.role==='admin'&&<form onSubmit={e=>{e.preventDefault();const email=String(new FormData(e.currentTarget).get('email')||'');if(email)void resetPassword(email);}}>
      <p>Set up sign-in for an invited colleague who has not signed in yet.</p>
      <label className="form-label">Invited email<input name="email" type="email" required className="form-input" /></label>
      <button className="btn-secondary" disabled={busy}>Set up sign-in</button>
    </form>}
  </section>;
}
