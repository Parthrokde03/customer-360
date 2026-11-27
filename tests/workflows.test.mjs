import test from 'node:test';
import assert from 'node:assert/strict';
import {recentInteractions,leaderConnections,actionAgeing,feedbackThemes,acknowledgementPoints} from '../lib/relationship-insights.ts';
import {reminders} from '../lib/reminders.ts';
import {hashPassword,verifyPassword,matchesPreviousPassword} from '../lib/password.ts';

test('consumed temporary passwords cannot sign in and cannot become the permanent password',async()=>{
 const temporary='Temporary-example-72h';
 const original=await hashPassword(temporary);
 assert.equal((await verifyPassword(temporary,original)).ok,true);
 const consumed={...original,hash:'consumed$'+original.hash};
 assert.equal((await verifyPassword(temporary,consumed)).ok,false);
 assert.equal((await matchesPreviousPassword(temporary,consumed)).ok,true);
 assert.equal((await matchesPreviousPassword('Different-permanent-password',consumed)).ok,false);
});

test('briefs include meetings, connects count participants once, and action age uses creation',()=>{
 const rows=[{id:'m',kind:'meeting',title:'Review',customerId:'c',date:'2026-10-01',status:'Completed',owner:'Leader A',participants:['Leader A','Leader B']},{id:'f',kind:'feedback',title:'Feedback',customerId:'c',meetingId:'m',date:'2026-10-01',owner:'Leader A',concernTheme:'Speed',expectations:'Faster replies'},{id:'m2',kind:'meeting',title:'Visit',customerId:'c',date:'2026-10-02',status:'Completed',owner:'Leader A'},{id:'f2',kind:'feedback',title:'Again',customerId:'c',date:'2026-10-03',owner:'Leader B',concernTheme:' speed '},{id:'a',kind:'action',title:'Follow up',customerId:'c',status:'Open',createdAt:'2026-10-01T00:00:00Z',due:'2027-01-01'}];
 assert.equal(recentInteractions(rows,'c').length,3);assert.ok(recentInteractions(rows,'c').some(r=>r.id==='m2'));
 assert.equal(leaderConnections(rows).find(r=>r.leader==='Leader A').interactions,2);assert.equal(leaderConnections(rows).find(r=>r.leader==='Leader B').interactions,2);
 assert.equal(actionAgeing(rows,new Date('2026-11-02T00:00:00Z')).find(r=>r.range==='31+ days').count,1);
 assert.equal(feedbackThemes(rows,'concernTheme')[0].count,2);assert.ok(acknowledgementPoints(rows,'c').some(p=>p.includes('Faster replies')));
});
test('past scheduled meetings generate missing-feedback reminders; linked feedback clears them',()=>{
 const m={id:'m',kind:'meeting',title:'Review',customerId:'c',date:'2026-10-01',status:'Scheduled'};
 assert.ok(reminders([m],'2026-11-02').some(n=>n.id==='n-missing-m'));
 assert.equal(reminders([m,{id:'f',kind:'feedback',title:'Notes',meetingId:'m'}],'2026-11-02').length,0);
 assert.equal(reminders([{...m,status:'Cancelled'}],'2026-11-02').length,0);
});
import { canRead, canWrite, validateActionChange } from '../lib/policy.ts';
import { validateRecord, date } from '../lib/record-validation.ts';
import { getMonthlyFeedbackStats, getCustomerRiskMetrics, getActionsByStatus, getFeedbackByFunction, overdue } from '../lib/data.ts';
const admin={email:'admin@example.test',name:'Admin',role:'admin',active:true,functions:[],customers:[]};
const customer={id:'c1',kind:'customer',title:'Customer',function:'IT',ownerEmail:'relationship@example.test'};
const action={id:'a1',kind:'action',title:'Restore service',customerId:'c1',ownerEmail:'owner@example.test',owner:'Owner',due:'2026-10-01',status:'Open',confirmationRequired:true};
test('role scopes isolate functions, relationships and assigned actions',()=>{
  const head={...admin,role:'function_head',functions:['Finance']};assert.equal(canRead(head,customer),false);
  assert.equal(canRead({...head,functions:['IT']},action,customer),true);
  assert.equal(canRead({...admin,role:'relationship_owner',email:'relationship@example.test'},customer),true);
  const owner={...admin,role:'action_owner',email:'owner@example.test'};
  assert.equal(canRead(owner,action,customer),true);assert.equal(canRead(owner,{...action,ownerEmail:'someone@example.test'},customer),false);
  assert.equal(canWrite(owner,{id:'f',kind:'feedback',title:'Restricted',customerId:'c1'},customer),false);
  assert.equal(canRead({...admin,active:false},customer),false);
});
test('sensitive feedback needs an explicit grant even for leadership',()=>{
  const feedback={id:'f1',kind:'feedback',title:'Sensitive',sensitive:true,createdBy:'other@example.test'};
  assert.equal(canRead(admin,feedback,customer),false);
  assert.equal(canRead(admin,{...feedback,allowedEmails:[admin.email]},customer),true);
});
test('closure cannot bypass existing confirmation or assigned ownership',()=>{
  assert.throws(()=>validateActionChange(action,{...action,status:'Closed',confirmationRequired:false,closure:'Done'},admin));
  assert.throws(()=>validateActionChange(action,{...action,status:'Closed',closure:'Done'},admin));
  assert.doesNotThrow(()=>validateActionChange(action,{...action,status:'Closed',closure:'Customer verified',confirmed:true},admin));
  assert.throws(()=>validateActionChange(action,{...action,ownerEmail:'other@example.test'},{...admin,role:'action_owner'}));
});
test('server rejects invalid dates and statuses; accepts escalation',()=>{
  assert.equal(date.safeParse('2026-02-30').success,false);
  assert.equal(date.safeParse('2028-02-29').success,true);
  assert.equal(validateRecord('action',{...action,due:''}).due,undefined);
  assert.equal(validateRecord('action',{...action,due:undefined}).due,undefined);
  assert.throws(()=>validateRecord('action',{...action,due:'2026-02-30'}));
  assert.throws(()=>validateRecord('action',{...action,status:'Anything'}));
  assert.throws(()=>validateRecord('action',{...action,ownerEmail:undefined}));
  assert.equal(validateRecord('escalation',{title:'Incident',customerId:'c1',date:'2026-11-01',status:'Open'}).status,'Open');
  const record=validateRecord('customer',{title:'Customer',id:'forged',workspace:'other',kind:'action',createdBy:'forged'});
  assert.equal(record.id,undefined);assert.equal(record.workspace,undefined);assert.equal(record.createdBy,undefined);
});
test('analytics follow supplied saved records and never import demo totals',()=>{
  assert.equal(getMonthlyFeedbackStats([],new Date('2026-11-01')).reduce((n,m)=>n+m.total,0),0);
  const feedback=[{id:'f',kind:'feedback',title:'Good',date:'2026-11-01',sentiment:'Positive',customerId:'c1'}];
  assert.equal(getMonthlyFeedbackStats(feedback,new Date('2026-11-02')).at(-1).Positive,1);
  assert.equal(getFeedbackByFunction(feedback,[customer])[0].count,1);
  assert.equal(getActionsByStatus([{...action,status:'Closed'}]).find(s=>s.status==='Closed').count,1);
  assert.equal(getCustomerRiskMetrics([customer],[action])[0].overdueActions,1);
  assert.equal(overdue({...action,status:'Closed'}),false);
});

test('undated open commitments alert; closed ones do not',()=>{
 const ids=reminders([{id:'a1',kind:'action',title:'No date',status:'Open'},{id:'a2',kind:'action',title:'Done',status:'Closed'}],'2026-11-27').map(n=>n.id);
 assert.deepEqual(ids,['n-undated-a1']);
});

test('analytics group feedback by customer and prefer the feedback function',async()=>{
 const {getFeedbackByCustomer,getFeedbackByFunction}=await import('../lib/data.ts');
 const customers=[{id:'c1',kind:'customer',title:'Textiles',function:'Finance'},{id:'c2',kind:'customer',title:'Steel',function:'HR'}];
 const feedback=[{id:'f1',kind:'feedback',title:'x',customerId:'c1',sentiment:'Critical',function:'IT'},{id:'f2',kind:'feedback',title:'y',customerId:'c1'},{id:'f3',kind:'feedback',title:'z',customerId:'c2'}];
 assert.deepEqual(getFeedbackByCustomer(feedback,customers).map(c=>[c.id,c.count,c.concerned]),[['c1',2,1],['c2',1,0]]);
 assert.deepEqual(Object.fromEntries(getFeedbackByFunction(feedback,customers).map(f=>[f.function,f.count])),{IT:1,Finance:1,HR:1});
 assert.deepEqual(getFeedbackByFunction([],customers),[]);
});

test('action owners can only change progress, closure, confirmation and evidence',async()=>{
 const {validateActionChange}=await import('../lib/policy.ts');
 const ao={email:'ao@example.test',name:'AO',role:'action_owner',functions:[],customers:[],active:true};
 const before={id:'a',kind:'action',title:'Send report',description:'Weekly',customerId:'c',ownerEmail:'ao@example.test',owner:'AO',due:'2026-12-05',priority:'Medium',status:'Open',sensitive:false,allowedEmails:[]};
 for(const change of [{title:'Renamed'},{description:'Changed'},{function:'HR'},{due:'2027-01-01'},{priority:'Critical'}])
  assert.throws(()=>validateActionChange(before,{...before,...change},ao),/progress, evidence and closure/);
 // Form round-trips send empty values for untouched fields; those are not changes.
 validateActionChange(before,{...before,status:'In Progress',progressNotes:'Drafted',function:'',requiresAction:false,stakeholderLeaders:[]},ao);
 validateActionChange(before,{...before,status:'Closed',closure:'Done',attachments:[{id:'f'}]},ao);
});

test('discussion points need an outcome before closing and a closure date for follow-ups; briefs and reminders surface them',async()=>{
 const {validateRecord}=await import('../lib/record-validation.ts');
 const base={title:'Raise invoice SLA',customerId:'c',date:'2026-11-20',status:'Open'};
 assert.equal(validateRecord('discussion',base).status,'Open');
 assert.throws(()=>validateRecord('discussion',{...base,status:'Discussed'}),/customer response or decision/);
 assert.throws(()=>validateRecord('discussion',{...base,status:'Pending'}));
 assert.throws(()=>validateRecord('discussion',{...base,status:'Discussed',decision:'Weekly review',actionOwnerEmail:'a@x.com'}),/closure date/);
 assert.equal(validateRecord('discussion',{...base,status:'Closed',customerResponse:'Agreed',actionOwnerEmail:'a@x.com',actionDue:'2026-12-01'}).status,'Closed');
 const rows=[{id:'m',kind:'meeting',title:'QBR',customerId:'c',date:'2026-11-29',status:'Scheduled'},{id:'d1',kind:'discussion',title:'Open point',customerId:'c',date:'2026-11-20',status:'Open'},{id:'d2',kind:'discussion',title:'Done point',customerId:'c',date:'2026-11-21',status:'Closed',decision:'ok'}];
 assert.match(reminders(rows,'2026-11-28').find(a=>a.record.id==='m').title,/1 point to raise/);
 assert.deepEqual(recentInteractions(rows,'c').map(r=>r.id),['d2']);
});

test('brief colours deadlines and moves discussion stages consistently with status',async()=>{
 const {deadlineState,discussionStage,stageToStatus,automaticSummary,briefFacts}=await import('../lib/brief.ts');
 const {validateRecord}=await import('../lib/record-validation.ts');
 const today='2026-11-28';
 assert.equal(deadlineState({status:'Closed',due:'2026-11-30',closedAt:'2026-11-25T10:00:00Z'},today),'met');
 assert.equal(deadlineState({status:'Closed',due:'2026-11-20',closedAt:'2026-11-25T10:00:00Z'},today),'missed');
 assert.equal(deadlineState({status:'Open',due:'2026-11-27'},today),'missed');
 assert.equal(deadlineState({status:'Delayed',due:'2026-12-27'},today),'missed');
 assert.equal(deadlineState({status:'In Progress',due:'2026-12-01'},today),'pending');
 assert.equal(stageToStatus('Raised in Meeting'),'Open');assert.equal(stageToStatus('Action Required'),'Discussed');assert.equal(stageToStatus('Completed'),'Closed');
 assert.equal(discussionStage({status:'Discussed'},true),'Action Required');
 assert.equal(discussionStage({status:'Open',stage:'Raised in Meeting'}),'Raised in Meeting');
 const base={title:'Point',customerId:'c',date:today};
 assert.equal(validateRecord('discussion',{...base,status:'Open',stage:'Completed',decision:'Agreed'}).status,'Closed');
 assert.throws(()=>validateRecord('discussion',{...base,status:'Open',stage:'Completed'}),/customer response or decision/);
 assert.throws(()=>validateRecord('discussion',{...base,status:'Open',stage:'Somewhere'}));
 const rows=[{id:'c',kind:'customer',title:'Acme'},{id:'a',kind:'action',customerId:'c',title:'Fix SLA',status:'Open',due:'2026-11-01'},{id:'s',kind:'feedback',customerId:'c',title:'Secret',sentiment:'Critical',sensitive:true,date:'2026-11-27'},{id:'d',kind:'discussion',customerId:'c',title:'Pricing',status:'Open'}];
 const facts=briefFacts(rows,'c',today);
 assert.deepEqual(facts.criticalOpen,[]);assert.equal(facts.missed.length,1);
 assert.match(automaticSummary(facts),/1 overdue commitment[\s\S]*Pricing/);
});
