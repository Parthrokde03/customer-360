import { getChatGPTUser } from '../app/chatgpt-auth';
import { getDb } from '../db';
import { workspaceMembers, workspaceInvites, records, deviceSessions } from '../db/schema';
import { headers } from 'next/headers';
import { tokenHash } from './device-auth';
import { eq, and, inArray } from 'drizzle-orm';
import { canRead, type Membership } from './policy';
import type { RecordItem } from '../db/schema';
export class HttpError extends Error { constructor(public status:number, message:string) { super(message); } }
export async function context() {
  let user = await getChatGPTUser();
  let deviceWorkspace:string|undefined;
  const authorization=(await headers()).get('authorization');
  if(authorization) {
    const token=authorization.startsWith('Bearer ')?authorization.slice(7):'';
    if(!/^[a-f0-9]{64}$/.test(token)) throw new HttpError(401,'Invalid device session.');
    const [session]=await getDb().select().from(deviceSessions).where(eq(deviceSessions.tokenHash,await tokenHash(token)));
    if(!session||session.revoked||session.expiresAt<=new Date().toISOString()) throw new HttpError(401,'Device session expired or revoked.');
    deviceWorkspace=session.workspace;
    user={userId:session.email,email:session.email,displayName:session.name,fullName:session.name};
  }
  if (!user) throw new HttpError(401,'Sign in required.');
  const db = getDb(); const email = user.email.toLowerCase();
  // No implicit access: an admin must invite the user. A signed-in user with no
  // membership joins the workspace that invited them (oldest invitation first).
  let [row] = await db.select().from(workspaceMembers).where(eq(workspaceMembers.email,email));
  if(!row && !deviceWorkspace) {
    const [invite] = await db.select().from(workspaceInvites).where(eq(workspaceInvites.email,email)).limit(1);
    if(!invite) throw new HttpError(403,'Your account has not been added to a workspace yet. Ask your administrator for an invitation.');
    const data = JSON.parse(invite.data);
    await db.batch([
      db.insert(workspaceMembers).values({email,workspace:invite.workspace,name:data.name||user.displayName,role:data.role,functions:JSON.stringify(data.functions||[]),customers:JSON.stringify(data.customers||[]),active:true}).onConflictDoNothing(),
      db.delete(workspaceInvites).where(eq(workspaceInvites.id,invite.id)),
    ]);
    [row] = await db.select().from(workspaceMembers).where(eq(workspaceMembers.email,email));
  }
  if (!row?.active) throw new HttpError(403,'Workspace membership is disabled.');
  if(deviceWorkspace&&deviceWorkspace!==row.workspace) throw new HttpError(401,'Workspace changed. Connect this device again.');
  const member:Membership = {...row,role:row.role as Membership['role'],functions:JSON.parse(row.functions),customers:JSON.parse(row.customers)};
  return {db,user,member,workspace:row.workspace,isDevice:!!deviceWorkspace};
}
type Ctx=Awaited<ReturnType<typeof context>>;
const toItem=(r:typeof records.$inferSelect):RecordItem=>({...JSON.parse(r.data),createdAt:r.createdAt,id:r.id,kind:r.kind,version:r.updatedAt});
/** Loads only the given records (plus their customers) instead of the whole workspace. */
export async function recordsById(ctx:Ctx,ids:(string|undefined|null)[]) {
  const wanted=[...new Set(ids.filter((v):v is string=>!!v))];
  if(!wanted.length) return [] as RecordItem[];
  const first=(await ctx.db.select().from(records).where(and(eq(records.workspace,ctx.workspace),inArray(records.id,wanted)))).map(toItem);
  const customers=[...new Set(first.map(r=>r.customerId).filter((v):v is string=>!!v&&!wanted.includes(v)))];
  const extra=customers.length?(await ctx.db.select().from(records).where(and(eq(records.workspace,ctx.workspace),inArray(records.id,customers)))).map(toItem):[];
  return [...first,...extra];
}
export async function authorizedRecords(ctx:Ctx) {
  const raw = await ctx.db.select().from(records).where(eq(records.workspace,ctx.workspace));
  const all:RecordItem[] = raw.map(toItem);
  const visible = all.filter(r=>!r.archived&&canRead(ctx.member,r,all.find(c=>c.id===r.customerId)));
  if(ctx.member.role==='action_owner') {
    for(const id of new Set(visible.map(r=>r.customerId))) {
      const c=all.find(r=>r.id===id && r.kind==='customer');
      if(c && !c.sensitive) visible.push({id:c.id,kind:'customer',title:c.title,function:c.function});
    }
  }
  return {all,visible};
}
export function checkOrigin(req:Request) {
  if(req.headers.get('origin') && req.headers.get('origin')!==new URL(req.url).origin) throw new HttpError(403,'Invalid origin.');
}
export function failure(e:unknown) {
  if(e instanceof HttpError) return Response.json({error:e.message},{status:e.status});
  console.error('Workspace request failed',e instanceof Error ? e.name : 'Unknown error');
  return Response.json({error:'Unable to complete request. Please try again.'},{status:500});
}
