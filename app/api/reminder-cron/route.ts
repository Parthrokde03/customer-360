import {env} from '../../../lib/pg-runtime';
import {runReminderJob} from '../../../lib/reminder-job';
export const maxDuration=300;
export async function GET(req:Request){
  if(!process.env.CRON_SECRET || req.headers.get('authorization')!=='Bearer '+process.env.CRON_SECRET)return new Response(null,{status:401});
  try{
    const result=await runReminderJob(env.DB,env);
    return Response.json(result,{status:result.failed?500:200});
  }catch(e){console.error('Reminder job failed',e instanceof Error?e.message:e);return Response.json({error:'Reminder job failed'},{status:500});}
}
