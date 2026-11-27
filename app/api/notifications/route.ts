import { context, authorizedRecords, failure } from '../../../lib/server-workspace';
import { notifications, userPreferences } from '../../../db/schema';
import { eq, and } from 'drizzle-orm';
import { reminders } from '../../../lib/reminders';
export async function GET() {
  try {
    const ctx=await context();const {visible}=await authorizedRecords(ctx);
    const [prefsRow]=await ctx.db.select().from(userPreferences).where(eq(userPreferences.id,`${ctx.workspace}:${ctx.member.email}`));
    const prefs=prefsRow?JSON.parse(prefsRow.data).prefs??{}:{};
    const alerts=reminders(visible,new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})).filter(n=>prefs[n.category]!==false);
    const now=new Date().toISOString();
    // Only store alerts not already recorded; this endpoint is polled, so rewriting every alert each time was wasted work.
    const known=new Set((await ctx.db.select({id:notifications.id}).from(notifications).where(and(eq(notifications.workspace,ctx.workspace),eq(notifications.userId,ctx.member.email)))).map(r=>r.id));
    const fresh=alerts.filter(n=>!known.has(`${ctx.workspace}:${ctx.member.email}:${n.id}`));
    // Stable event IDs make automatic reconciliation repeatable without duplicate alerts.
    for(let start=0;start<fresh.length;start+=50) {
      const slice=fresh.slice(start,start+50);const [first,...rest]=slice;
      const query=(n:typeof first)=>ctx.db.insert(notifications).values({id:`${ctx.workspace}:${ctx.member.email}:${n.id}`,workspace:ctx.workspace,userId:ctx.member.email,type:n.category,title:n.title,message:n.message,priority:n.priority,entityId:n.record.id,entityType:n.kind,createdAt:now}).onConflictDoNothing();
      if(first)await ctx.db.batch([query(first),...rest.map(query)]);
    }
    return Response.json(alerts,{headers:{'Cache-Control':'no-store'}});
  }catch(e){return failure(e);}
}
