import {NextResponse} from 'next/server';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {sql,digest} from '../../lib/pg-runtime';
export function GET(req:Request){return NextResponse.redirect(new URL('/',req.url),303);}
export async function POST(req:Request){
  if(req.headers.get('origin')!==new URL(req.url).origin)return new Response(null,{status:403});
  const form=await req.formData();const email=String(form.get('email')).trim().toLowerCase();
  const password=String(form.get('password'));
  const [a]=await sql()`select salt,hash from web_accounts where email=${email}`;
  if(!a||password.length>1024||!timingSafeEqual(scryptSync(password,a.salt,32),Buffer.from(a.hash,'hex')))return NextResponse.redirect(new URL('/?login=invalid',req.url),303);
  const token=randomBytes(32).toString('hex');
  await sql()`insert into web_sessions(digest,email,expires_at) values(${digest(token)},${email},now()+interval '8 hours')`;
  const response=NextResponse.redirect(new URL('/',req.url),303);
  response.cookies.set('customer360-session',token,{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/',maxAge:28800});
  return response;
}
