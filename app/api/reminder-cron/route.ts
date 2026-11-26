import {env} from '../../../lib/pg-runtime';
import {runReminderJob} from '../../../lib/reminder-job';
export async function GET(req:Request){
  if(!process.env.CRON_SECRET || req.headers.get('authorization')!=='Bearer '+process.env.CRON_SECRET)return new Response(null,{status:401});
  return Response.json(await runReminderJob(env.DB,env));
}
