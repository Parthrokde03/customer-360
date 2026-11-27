import type {RecordItem} from '../db/schema';
export function recentInteractions(rows:RecordItem[],customerId:string){
 const records=rows.filter(r=>r.customerId===customerId);
 const linked=new Set(records.filter(r=>r.kind==='feedback').map(r=>r.meetingId));
 const today=new Date().toLocaleDateString('en-CA');
 return records.filter(r=>r.kind==='feedback'||r.kind==='discussion'&&!!r.status&&r.status!=='Open'||r.kind==='meeting'&&r.status!=='Cancelled'&&String(r.date||'')<=today&&!linked.has(r.id)).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.createdAt||'').localeCompare(String(a.createdAt||''))).slice(0,5);
}
export function leaderConnections(rows:RecordItem[]){
 const leaders=new Map<string,{customers:Set<string>;interactions:number;openActions:number}>();
 const get=(name:string)=>{if(!leaders.has(name))leaders.set(name,{customers:new Set(),interactions:0,openActions:0});return leaders.get(name)!;};
 const meetingIds=new Set(rows.filter(r=>r.kind==='meeting').map(r=>r.id));
 for(const r of rows){
  if(r.kind==='meeting'&&r.status==='Completed'||r.kind==='feedback'&&!meetingIds.has(String(r.meetingId))){
   const names=new Set([r.owner,...(Array.isArray(r.participants)?r.participants:[])].filter(Boolean).map(String));
   for(const name of names){const entry=get(name);entry.interactions++;if(r.customerId)entry.customers.add(r.customerId);}
  }
  if(r.kind==='action'&&!['Closed','Cancelled'].includes(r.status||'')&&r.owner)get(r.owner).openActions++;
 }
 return [...leaders].map(([leader,value])=>({leader,...value,customers:value.customers.size})).sort((a,b)=>b.interactions-a.interactions);
}
export function actionAgeing(rows:RecordItem[],today=new Date()){
 const ranges=[{range:'0-7 days',min:0,max:7,severity:'green'},{range:'8-14 days',min:8,max:14,severity:'amber'},{range:'15-30 days',min:15,max:30,severity:'amber'},{range:'31+ days',min:31,max:Infinity,severity:'red'}];
 const open=rows.filter(r=>r.kind==='action'&&!['Closed','Cancelled'].includes(r.status||''));
 const ages=open.map(r=>r.createdAt?Math.max(0,Math.floor((today.getTime()-Date.parse(String(r.createdAt)))/86400000)):NaN);
 return [...ranges.map(r=>({...r,count:ages.filter(days=>days>=r.min&&days<=r.max).length})),{range:'Unknown creation date',min:0,max:0,severity:'amber',count:ages.filter(Number.isNaN).length}];
}
export function feedbackThemes(rows:RecordItem[],field:'concernTheme'|'improvementTheme'|'appreciationTheme'){
 // Explicit theme tags win; untagged feedback that clearly belongs to the theme is grouped by function.
 const counts=new Map<string,{count:number;tagged:boolean}>();
 const customers=new Map(rows.filter(r=>r.kind==='customer').map(r=>[r.id,r]));
 for(const r of rows.filter(r=>r.kind==='feedback')){
  const tag=String(r[field]||'').trim();
  const fn=String(r.function||customers.get(r.customerId||'')?.function||'General');
  const fits=field==='concernTheme'?(!!r.concerns||r.sentiment==='Concerned'||r.sentiment==='Critical')
   :field==='improvementTheme'?(!!r.suggestions||!!r.expectations||['Suggestion','New Requirement'].includes(String(r.category||'')))
   :(!!r.appreciation||r.sentiment==='Positive'||r.category==='Appreciation');
  if(!tag&&!fits)continue;
  // Untagged: group by the issue category when it is specific, otherwise by function.
  const category=String(r.category||'').trim();
  const key=tag?tag.charAt(0).toUpperCase()+tag.slice(1):category&&!['General Feedback','Appreciation'].includes(category)?category:fn;
  const prev=counts.get(key);counts.set(key,{count:(prev?.count||0)+1,tagged:!!tag||!!prev?.tagged});
 }
 return [...counts].map(([theme,v])=>({theme,count:v.count,tagged:v.tagged})).sort((a,b)=>b.count-a.count);
}
export function acknowledgementPoints(rows:RecordItem[],customerId:string){
 const relevant=rows.filter(r=>r.customerId===customerId);
 return [
 ...relevant.filter(r=>r.kind==='action'&&!['Closed','Cancelled'].includes(r.status||'')).map(r=>`Confirm progress: ${r.title} — ${r.owner||'unassigned'}, due ${r.due?new Date(r.due+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'not set'}`),
 ...relevant.filter(r=>r.kind==='feedback').sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt||'').localeCompare(String(a.createdAt||''))).flatMap(r=>[r.concerns&&`Acknowledge concern: ${r.concerns}`,r.expectations&&`Confirm expectation: ${r.expectations}`,r.appreciation&&`Thank the customer: ${r.appreciation}`].filter(Boolean).map(String))
 ].slice(0,8);
}
