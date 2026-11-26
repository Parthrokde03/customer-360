import { sql } from './pg-runtime';

/** Records sign-in related events in the audit table under the user's workspace (or "auth" if none). */
export async function auditAuth(email: string, operation: string, details: Record<string, unknown> = {}) {
  try {
    await sql()`insert into audit(id,workspace,actor,record_id,operation,details,at)
      values(${crypto.randomUUID()},coalesce((select workspace from workspace_members where email=${email}),'auth'),${email || 'unknown'},${email || 'unknown'},${operation},${JSON.stringify(details)},${new Date().toISOString()})`;
  } catch (e) {
    console.error('Auth audit failed', e instanceof Error ? e.message : e);
  }
}

/** Ends every web session and device session for an account (password change, reset, disable). */
export async function revokeAllSessions(email: string, keepDigest?: string) {
  if (keepDigest) await sql()`delete from web_sessions where email=${email} and digest<>${keepDigest}`;
  else await sql()`delete from web_sessions where email=${email}`;
  await sql()`update device_sessions set revoked=true where email=${email}`;
}
