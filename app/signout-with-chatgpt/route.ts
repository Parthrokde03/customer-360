import {NextResponse,NextRequest} from 'next/server';
import {sql,digest} from '../../lib/pg-runtime';
import {auditAuth} from '../../lib/auth-audit';
export async function POST(req:NextRequest){
  if(req.headers.get('origin')!==req.nextUrl.origin)return new Response(null,{status:403});
  const token=req.cookies.get('customer360-session')?.value;
  if(token){
    const [session]=await sql()`delete from web_sessions where digest=${digest(token)} returning email`;
    if(session)await auditAuth(session.email,'sign-out');
  }
  const response=NextResponse.redirect(new URL('/?loggedOut=1',req.url),303);
  response.cookies.set('customer360-session','',{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:0});
  return response;
}
