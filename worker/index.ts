import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { runReminderJob } from '../lib/reminder-job';

import { localAuthentication } from '../lib/local-auth';

const worker = {
  async scheduled(_event:ScheduledController,env:Cloudflare.Env,ctx:ExecutionContext) {
    if(!env.DB)throw new Error('DB is required for reminders.');
    ctx.waitUntil(runReminderJob(env.DB,env));
  },
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const authenticated = await localAuthentication(request, env as Cloudflare.Env & Parameters<typeof localAuthentication>[1]);
    if (authenticated instanceof Response) return authenticated;
    request = authenticated;
    if(new URL(request.url).pathname==='/__local-reminders') {
      const token=(env as Cloudflare.Env & {LOCAL_REMINDER_TOKEN?:string}).LOCAL_REMINDER_TOKEN;
      if(!token||request.method!=='POST'||request.headers.get('Authorization')!==`Bearer ${token}`)return new Response('Not found',{status:404});
      return runReminderJob(env.DB!,env).then(result=>Response.json(result));
    }
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },
};

export default worker;
