import assert from 'node:assert/strict';
import { localBase as base, signIn } from './local-login.mjs';
const cookie=await signIn();
async function call(path,body,status=200){const r=await fetch(base+path,{method:body?'POST':'GET',headers:{cookie,origin:base,connection:'close','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data;}
const {member}=await call('/api/workspace');const owner={owner:member.name,ownerEmail:member.email};
const c=await call('/api/records',{kind:'customer',data:{title:'Submission acceptance '+Date.now(),function:'IT',stakeholder:'Acceptance stakeholder',stakeholderTitle:'Director',stakeholderFunction:'Finance',stakeholderLocation:'Mumbai',stakeholderCriticality:'high',stakeholderLeaders:[member.name],additionalStakeholders:[{name:'Additional contact',title:'Head',function:'IT',location:'Pune',criticality:'executive',leaders:[member.name]}],...owner}});
const m=await call('/api/records',{kind:'meeting',data:{title:'Past scheduled review',date:'2026-10-01',customerId:c.id,status:'Scheduled',participants:[member.name],...owner}});
let alerts=await call('/api/notifications');assert.ok(alerts.some(n=>n.record.id===m.id&&n.id.includes('missing')));
const payload={title:'Acceptance structured feedback',customerId:c.id,meetingId:m.id,date:'2026-10-01',sentiment:'Concerned',category:'Service Quality',appreciation:'Responsive support',concerns:'Slow closure',suggestions:'Weekly updates',expectations:'Two-day response',immediateAction:'Assign an accountable owner',concernTheme:'Response delays',improvementTheme:'Service speed',appreciationTheme:'Responsiveness',requiresAction:true,actionDescription:'Implement response plan',actionOwnerEmail:member.email,actionDue:'2026-11-15',...owner};
await call('/api/records',{kind:'feedback',data:{...payload,actionOwnerEmail:'absent@example.test'}},400);
assert.equal((await call('/api/records')).filter(r=>r.customerId===c.id&&r.kind==='feedback').length,0,'Invalid owner rolls back feedback');
const f=await call('/api/records',{kind:'feedback',data:payload});assert.equal(f.relatedRecords.length,1);assert.equal(f.relatedRecords[0].feedbackId,f.id);
await call('/api/records',{id:f.id,version:f.version,kind:'feedback',data:{...f,suggestions:'Weekly written updates'}});
const rows=await call('/api/records');assert.equal(rows.filter(r=>r.kind==='action'&&r.feedbackId===f.id).length,1,'Editing does not duplicate action');assert.ok(rows.find(r=>r.id===f.relatedRecords[0].id).createdAt);
alerts=await call('/api/notifications');assert.ok(!alerts.some(n=>n.record.id===m.id&&n.id.includes('missing')));
for(const params of [`customerId=${c.id}&status=Open`,`customerId=${c.id}&category=Service%20Quality`,`customerId=${c.id}&stakeholder=Acceptance`,`customerId=${c.id}&leader=${encodeURIComponent(member.email)}`])assert.ok((await call('/api/search?'+params)).total>0,params);
assert.equal((await call('/api/search?customerId='+c.id+'&stakeholder=Nobody')).total,0);
console.log('PASS: structured stakeholders/feedback, atomic automatic action, edit idempotency, past-scheduled reminders, linked-feedback reconciliation and advanced search.');

