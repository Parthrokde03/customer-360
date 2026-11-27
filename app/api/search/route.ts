import { env } from '../../../lib/pg-runtime';
import { context, failure } from '../../../lib/server-workspace';
export async function GET(req:Request) {
  try {
    const {member,workspace}=await context();const params=new URL(req.url).searchParams;
    const page=Math.max(1,Math.min(100000,Number(params.get('page'))||1));const limit=25;
    const args:unknown[]=[workspace];const where=['r.workspace = ?',"json_extract(r.data,'$.archived') IS NULL"];
    // Same role scopes as the record API, applied before search pagination/counts.
    if(member.role==='function_head'){where.push("(COALESCE(json_extract(c.data,'$.function'),json_extract(r.data,'$.function')) IN (SELECT value FROM json_each(?)) OR COALESCE(c.id,r.id) IN (SELECT value FROM json_each(?)))");args.push(JSON.stringify(member.functions),JSON.stringify(member.customers));}
    if(member.role==='relationship_owner'){where.push("(COALESCE(json_extract(c.data,'$.ownerEmail'),json_extract(r.data,'$.ownerEmail'))=? OR COALESCE(c.id,r.id) IN (SELECT value FROM json_each(?)))");args.push(member.email,JSON.stringify(member.customers));}
    if(member.role==='action_owner'){where.push("r.kind='action' AND json_extract(r.data,'$.ownerEmail')=?");args.push(member.email);}
    where.push("(COALESCE(json_extract(r.data,'$.sensitive'),'false')='false' OR json_extract(r.data,'$.createdBy')=? OR ? IN (SELECT value FROM json_each(r.data,'$.allowedEmails')))");args.push(member.email,member.email);
    where.push("(c.id IS NULL OR COALESCE(json_extract(c.data,'$.sensitive'),'false')='false' OR json_extract(c.data,'$.createdBy')=? OR ? IN (SELECT value FROM json_each(c.data,'$.allowedEmails')))");args.push(member.email,member.email);
    const q=(params.get('q')||'').slice(0,200).toLowerCase();
    if(params.get('customerId')&&params.get('customerId')!=='All'){where.push('(r.customer_id=? OR r.id=?)');args.push(params.get('customerId'),params.get('customerId'));}
    if(params.get('stakeholder')){// A record that names its customer representative matches on that person only; others fall back to the customer's stakeholders.
      const who=params.get('stakeholder')!.toLowerCase();
      where.push("(CASE WHEN COALESCE(json_extract(r.data,'$.customerRepresentative'),'')<>'' THEN strpos(lower(json_extract(r.data,'$.customerRepresentative')),?)>0 WHEN COALESCE(json_extract(r.data,'$.customerParticipants'),'')<>'' THEN strpos(lower(json_extract(r.data,'$.customerParticipants')),?)>0 ELSE (strpos(lower(COALESCE(json_extract(COALESCE(c.data,r.data),'$.stakeholder'),'')),?)>0 OR EXISTS(SELECT 1 FROM json_each(COALESCE(c.data,r.data),'$.additionalStakeholders') s WHERE strpos(lower(json_extract(s.value,'$.name')),?)>0)) END)");args.push(who,who,who,who);}
    const leader=params.get('leader');
    if(leader&&leader!=='All'){
      const person=await env.DB!.prepare('SELECT name FROM workspace_members WHERE email=? AND workspace=?').bind(leader,workspace).first<{name:string}>();
      where.push("(json_extract(r.data,'$.ownerEmail')=? OR json_extract(r.data,'$.owner')=? OR ? IN (SELECT value FROM json_each(r.data,'$.participants')) OR EXISTS(SELECT 1 FROM records m WHERE m.id=json_extract(r.data,'$.meetingId') AND m.workspace=r.workspace AND (COALESCE(json_extract(m.data,'$.sensitive'),'false')='false' OR json_extract(m.data,'$.createdBy')=? OR ? IN (SELECT value FROM json_each(m.data,'$.allowedEmails'))) AND ? IN (SELECT value FROM json_each(m.data,'$.participants'))))");args.push(leader,person?.name||leader,person?.name||leader,member.email,member.email,person?.name||leader);
    }
    // Match user-visible text only, never JSON keys or hidden customer fields.
    const text=(alias:string,fields:string[])=>fields.map(f=>`COALESCE(json_extract(${alias}.data,'$.${f}'),'')`).join(" || ' ' || ");
    if(q){where.push(`(strpos(lower(${text('r',['title','description','concerns','appreciation','suggestions','expectations','immediateAction','closure','progressNotes','summary','stakeholder','customerRepresentative','owner','category','theme','location','customerParticipants','customerResponse','decision','raisedBy'])}),?)>0 OR strpos(lower(COALESCE(json_extract(c.data,'$.title'),'')),?)>0)`);args.push(q,q);}
    for(const key of ['sentiment','status','priority','category','ownerEmail']) {const value=params.get(key);if(value&&value!=='All'){where.push(`json_extract(r.data,'$.${key}')=?`);args.push(value);}}
    if(params.get('function')&&params.get('function')!=='All'){where.push("COALESCE(json_extract(r.data,'$.function'),json_extract(c.data,'$.function'))=?");args.push(params.get('function'));}
    for(const [key,op] of [['from','>='],['to','<=']]) {const value=params.get(key);if(value){where.push(`COALESCE(json_extract(r.data,'$.date'),json_extract(r.data,'$.due')) ${op} ?`);args.push(value);}}
    const from=`FROM records r LEFT JOIN records c ON c.id=r.customer_id AND c.workspace=r.workspace WHERE ${where.join(' AND ')}`;
    const [rows,count]=await env.DB!.batch([env.DB!.prepare(`SELECT r.* ${from} ORDER BY COALESCE(json_extract(r.data,'$.date'),json_extract(r.data,'$.due'),'') DESC,r.updated_at DESC,r.id LIMIT ? OFFSET ?`).bind(...args,limit,(page-1)*limit),env.DB!.prepare(`SELECT count(*) total ${from}`).bind(...args)]);
    return Response.json({rows:(rows.results as {data:string;created_at:string;id:string;kind:string;updated_at:string}[]).map(r=>({...JSON.parse(r.data),createdAt:r.created_at,id:r.id,kind:r.kind,version:r.updated_at})),total:Number((count.results[0] as {total:number}).total),page,pageSize:limit},{headers:{'Cache-Control':'no-store'}});
  }catch(e){return failure(e);}
}
