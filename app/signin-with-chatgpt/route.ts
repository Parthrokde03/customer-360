import {NextResponse} from 'next/server';
import {randomBytes} from 'node:crypto';
import {sql,digest} from '../../lib/pg-runtime';
import {verifyPassword,hashPassword} from '../../lib/password';
import {auditAuth} from '../../lib/auth-audit';
// Failed attempts allowed per 15 minutes before sign-in is temporarily blocked.
const MAX_PER_EMAIL=5, MAX_PER_IP=20;
export function GET(req:Request){return NextResponse.redirect(new URL('/',req.url),303);}
export async function POST(req:Request){
  if(req.headers.get('origin')!==new URL(req.url).origin)return new Response(null,{status:403});
  const redirect=(query:string)=>NextResponse.redirect(new URL('/'+query,req.url),303);
  const form=await req.formData();const email=String(form.get('email')??'').trim().toLowerCase().slice(0,320);
  const password=String(form.get('password')??'');
  const ip=(req.headers.get('x-forwarded-for')??'').split(',')[0].trim()||'unknown';
  const [counts]=await sql()`select
    count(*) filter (where email=${email})::int as by_email,
    count(*) filter (where ip=${ip})::int as by_ip
    from login_attempts where at>now()-interval '15 minutes' and (email=${email} or ip=${ip})`;
  if(counts.by_email>=MAX_PER_EMAIL||counts.by_ip>=MAX_PER_IP){await auditAuth(email,'sign-in-blocked',{ip});return redirect('?login=locked');}
  const [account]=await sql()`select salt,hash from web_accounts where email=${email}`;
  const {ok,needsRehash}=await verifyPassword(password,(account as {salt:string;hash:string}|undefined)??null);
  if(!ok){
    await sql()`insert into login_attempts(email,ip) values(${email},${ip})`;
    await sql()`delete from login_attempts where at<now()-interval '1 day'`;
    await auditAuth(email,'sign-in-failed',{ip});
    return redirect('?login=invalid');
  }
  if(needsRehash){const next=await hashPassword(password);await sql()`update web_accounts set salt=${next.salt},hash=${next.hash} where email=${email}`;}
  await sql()`delete from login_attempts where email=${email}`;
  await sql()`delete from web_sessions where expires_at<now()`;
  const token=randomBytes(32).toString('hex');
  await sql()`insert into web_sessions(digest,email,expires_at) values(${digest(token)},${email},now()+interval '8 hours')`;
  await auditAuth(email,'sign-in',{ip});
  const response=NextResponse.redirect(new URL('/',req.url),303);
  response.cookies.set('customer360-session',token,{httpOnly:true,secure:process.env.NODE_ENV==='production'||new URL(req.url).protocol==='https:',sameSite:'strict',path:'/',maxAge:28800});
  return response;
}
