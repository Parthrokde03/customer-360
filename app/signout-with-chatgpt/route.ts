import {NextResponse,NextRequest} from 'next/server';
import {sql,digest} from '../../lib/pg-runtime';
export async function POST(req:NextRequest){
  if(req.headers.get('origin')!==req.nextUrl.origin)return new Response(null,{status:403});
  const token=req.cookies.get('customer360-session')?.value;
  if(token)await sql()`delete from web_sessions where digest=${digest(token)}`;
  const response=NextResponse.redirect(new URL('/?loggedOut=1',req.url),303);response.cookies.delete('customer360-session');return response;
}
