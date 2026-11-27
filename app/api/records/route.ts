import { env } from '../../../lib/pg-runtime';
import { domainWrites } from '../../../lib/domain-storage';
import { records, audit, workspaceMembers, secureFiles, type RecordItem } from '../../../db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { z } from 'zod';
import { context, authorizedRecords, recordsById, checkOrigin, failure, HttpError } from '../../../lib/server-workspace';
import { canRead, canWrite, privileged, validateActionChange } from '../../../lib/policy';
import { kindSchema, validateRecord } from '../../../lib/record-validation';
export async function GET() {
  try { const ctx=await context(); return Response.json((await authorizedRecords(ctx)).visible,{headers:{'Cache-Control':'no-store'}}); } catch(e){return failure(e);}
}
export async function POST(req:Request) {
  try {
    checkOrigin(req); const ctx=await context(); const {db,member,workspace}=ctx;
    const body=await req.text(); if(body.length>150000) throw new HttpError(413,'Record is too large. Upload evidence separately.');
    const json=JSON.parse(body);
    if(json?.operation==='archive') return await archive(ctx,z.object({id:z.string().min(1).max(100),version:z.string()}).parse(json));
    const parsed=z.object({id:z.string().min(1).max(100).optional(),version:z.string().optional(),kind:kindSchema,data:z.unknown()}).parse(json);
    const {kind}=parsed; const data=validateRecord(kind,parsed.data); const id=parsed.id||crypto.randomUUID();
    const existing=parsed.id?(await recordsById(ctx,[parsed.id])).find(r=>r.id===parsed.id):undefined;
    const all=await recordsById(ctx,[id,`${id}:action`,data.customerId,existing?.customerId,data.feedbackId,data.meetingId]);
    const before=all.find(r=>r.id===id);
    if(before?.archived) throw new HttpError(404,'Record not found.');
    if(parsed.id&&!before) throw new HttpError(404,'Record not found.');
    if(before&&before.kind!==kind) throw new HttpError(400,'Record type cannot change.');
    if(before&&parsed.version!==before.version) throw new HttpError(409,'This record changed. Refresh before editing again.');
    const parent=all.find(r=>r.id===data.customerId&&r.kind==='customer');
    if(kind!=='customer'&&!parent) throw new HttpError(400,'Select an authorized customer.');
    const after={...data,id,kind,createdAt:before?.createdAt||new Date().toISOString(),createdBy:before?.createdBy||member.email,updatedBy:member.email} as RecordItem;
    if(before&&!canWrite(member,before,all.find(c=>c.id===before.customerId))) throw new HttpError(403,'You cannot update this record.');
    if(!canWrite(member,after,parent)) throw new HttpError(403,'Your role does not permit this operation.');
    if(!privileged(member)&&before&& (before.ownerEmail!==after.ownerEmail || !!before.sensitive!==!!after.sensitive || JSON.stringify(before.allowedEmails||[])!==JSON.stringify(after.allowedEmails||[]))) throw new HttpError(403,'Only leadership or administrators may change ownership or restricted access.');
    if(data.ownerEmail) {
      const [owner]=await db.select().from(workspaceMembers).where(and(eq(workspaceMembers.email,data.ownerEmail),eq(workspaceMembers.workspace,workspace),eq(workspaceMembers.active,true)));
      if(!owner) throw new HttpError(400,'Owner must be an active workspace member.');
      after.owner=owner.name;
    }
    if(kind==='action') validateActionChange(before,after,member);
    // Record when an action was closed so the brief can tell on-time from late delivery.
    if(kind==='action'){ if(after.status==='Closed') after.closedAt=before?.status==='Closed'&&before.closedAt?before.closedAt:new Date().toISOString(); else delete after.closedAt; }
    for(const [field,sourceKind] of [['feedbackId','feedback'],['meetingId','meeting']] as const) {
      if (!after[field]) continue;
      const source = all.find(r => r.id === after[field] && r.kind === sourceKind && r.customerId === after.customerId);
      // Updating progress preserves the manager's link without granting access to its contents.
      const retainedLink = kind === 'action' && member.role === 'action_owner' &&
        before?.[field] === after[field] && before?.customerId === after.customerId;
      if (!source || (!retainedLink && !canRead(member, source, parent))) {
        throw new HttpError(400,'Source must be an accessible record for the same customer.');
      }
    }
    for(const file of (data.attachments||[])) {
      const [stored]=await db.select().from(secureFiles).where(and(eq(secureFiles.id,file.id),eq(secureFiles.workspace,workspace),eq(secureFiles.recordId,id)));
      if(!stored) throw new HttpError(400,'Evidence must be uploaded to this record first.');
    }
    const now=new Date().toISOString(); const payload=JSON.stringify(after);
    const store=env.DB!;
    const related:RecordItem[]=[];
    const discussionAction=kind==='discussion'&&!!(data.actionOwnerEmail||data.actionOwnerName)&&data.status!=='Open';
    if((kind==='feedback'&&data.requiresAction||discussionAction)&&!all.some(r=>r.kind==='action'&&(r.feedbackId===id||r.discussionId===id||r.id===`${id}:action`))) {
      // A typed owner name is matched to an active member (by name or email); anyone else is tracked by the person recording it.
      const typed=String(data.actionOwnerName||data.actionOwnerEmail||'').trim();
      const active=await db.select().from(workspaceMembers).where(and(eq(workspaceMembers.workspace,workspace),eq(workspaceMembers.active,true)));
      const owner=active.find(m=>m.email.toLowerCase()===typed.toLowerCase()||m.name.trim().toLowerCase()===typed.toLowerCase())||{email:member.email,name:typed};
      if(!typed)throw new HttpError(400,'Enter the action owner.');
      const action:RecordItem={id:`${id}:action`,kind:'action',title:String(discussionAction?(data.actionDescription||data.decision||data.title):data.actionDescription),description:String(discussionAction?[`Discussion point: ${data.title}`,data.customerResponse&&`Customer response: ${data.customerResponse}`,data.decision&&`Decision: ${data.decision}`].filter(Boolean).join('\n'):(data.immediateAction||data.actionDescription)),customerId:after.customerId,...(discussionAction?{discussionId:id}:{feedbackId:id}),meetingId:after.meetingId,ownerEmail:owner.email,owner:owner.name,function:after.function||parent?.function,due:String(data.actionDue),priority:after.priority||(after.sentiment==='Critical'?'Critical':after.sentiment==='Concerned'?'High':'Medium'),status:'Open',createdAt:now,createdBy:member.email,updatedBy:member.email,sensitive:after.sensitive,allowedEmails:after.allowedEmails};
      if(!canWrite(member,action,parent))throw new HttpError(403,'Your role cannot create this action.');
      related.push(action);
    }
    const mutation=before
      ? store.prepare('UPDATE records SET data=?,customer_id=?,updated_at=? WHERE id=? AND workspace=? AND updated_at=? RETURNING id').bind(payload,kind==='customer'?null:String(data.customerId),now,id,workspace,parsed.version!)
      : store.prepare('INSERT INTO records (id,workspace,kind,customer_id,data,created_at,updated_at) VALUES (?,?,?,?,?,?,?) RETURNING id').bind(id,workspace,kind,kind==='customer'?null:String(data.customerId),payload,now,now);
    const result=await store.batch([mutation,store.prepare('INSERT INTO audit (id,workspace,actor,record_id,operation,details,at) SELECT ?,?,?,?,?,?,? WHERE changes()>0').bind(crypto.randomUUID(),workspace,member.email,id,before?'update':'create',JSON.stringify({before:before||null,after}),now),...domainWrites(store,after,workspace,now),...related.flatMap(action=>[
      store.prepare('INSERT INTO records (id,workspace,kind,customer_id,data,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND workspace=? AND updated_at=?) ON CONFLICT(id) DO NOTHING').bind(action.id,workspace,'action',action.customerId!,JSON.stringify(action),now,now,id,workspace,now),
      store.prepare('INSERT INTO audit (id,workspace,actor,record_id,operation,details,at) SELECT ?,?,?,?,?,?,? WHERE changes()>0').bind(crypto.randomUUID(),workspace,member.email,action.id,'create-from-feedback',JSON.stringify(action),now),
      ...domainWrites(store,action,workspace,now)
    ])]);
    if(!result[0].results.length) throw new HttpError(409,'This record changed. Refresh before saving.');
    return Response.json({...after,version:now,relatedRecords:related.map(r=>({...r,version:now}))});
  } catch(e) {
    if(e instanceof z.ZodError) return Response.json({error:e.issues.map(i=>i.path.length?`${i.path.join('.')}: ${i.message}`:i.message).join('; ')},{status:400});
    if(e instanceof SyntaxError) return Response.json({error:'Invalid JSON.'},{status:400});
    if(e instanceof Error && e.name==='ValidationError') return Response.json({error:e.message},{status:400});
    return failure(e);
  }
}

/** Archive (soft delete): hidden from lists, search and reminders; kept for audit. */
async function archive(ctx:Awaited<ReturnType<typeof context>>,input:{id:string;version:string}) {
  const {member,workspace}=ctx;
  const all=await recordsById(ctx,[input.id]);const before=all.find(r=>r.id===input.id);
  if(!before||before.archived) throw new HttpError(404,'Record not found.');
  const customer=all.find(c=>c.id===before.customerId);
  const owns=before.ownerEmail===member.email||before.createdBy===member.email;
  if(!canWrite(member,before,customer)||!(privileged(member)||owns)||member.role==='action_owner') throw new HttpError(403,'Only administrators, leadership or the record owner can archive this record.');
  if(input.version!==before.version) throw new HttpError(409,'This record changed. Refresh before archiving.');
  const now=new Date().toISOString();const {id:_i,kind:_k,version:_v,...data}=before;
  const after={...data,archived:true,archivedAt:now,archivedBy:member.email};
  const store=env.DB!;
  const result=await store.batch([
    store.prepare('UPDATE records SET data=?,updated_at=? WHERE id=? AND workspace=? AND updated_at=? RETURNING id').bind(JSON.stringify(after),now,input.id,workspace,input.version),
    store.prepare('INSERT INTO audit (id,workspace,actor,record_id,operation,details,at) SELECT ?,?,?,?,?,?,? WHERE changes()>0').bind(crypto.randomUUID(),workspace,member.email,input.id,'archive',JSON.stringify({title:before.title,kind:before.kind}),now),
  ]);
  if(!result[0].results.length) throw new HttpError(409,'This record changed. Refresh before archiving.');
  return Response.json({ok:true,id:input.id});
}
