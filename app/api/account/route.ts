import { cookies } from 'next/headers';
import { z } from 'zod';
import { sql, digest } from '../../../lib/pg-runtime';
import { getChatGPTUser } from '../../chatgpt-auth';
import { checkOrigin, failure, HttpError } from '../../../lib/server-workspace';
import { hashPassword, verifyPassword, validateNewPassword } from '../../../lib/password';
import { auditAuth, revokeAllSessions } from '../../../lib/auth-audit';

/** Change your own password. Signs out every other browser and device. */
export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const user = await getChatGPTUser();
    if (!user) throw new HttpError(401, 'Sign in required.');
    const body = z.object({ currentPassword: z.string().max(1024), newPassword: z.string().max(1024) })
      .parse(await req.json().catch(() => { throw new HttpError(400, 'Invalid JSON.'); }));
    const [account] = await sql()`select salt,hash from web_accounts where email=${user.email}`;
    const { ok } = await verifyPassword(body.currentPassword, (account as { salt: string; hash: string } | undefined) ?? null);
    if (!ok) { await auditAuth(user.email, 'password-change-failed'); throw new HttpError(400, 'Your current password is incorrect.'); }
    const problem = validateNewPassword(body.newPassword);
    if (problem) throw new HttpError(400, problem);
    if (body.newPassword === body.currentPassword) throw new HttpError(400, 'Choose a password different from your current one.');
    const next = await hashPassword(body.newPassword);
    await sql()`update web_accounts set salt=${next.salt},hash=${next.hash} where email=${user.email}`;
    const token = (await cookies()).get('customer360-session')?.value;
    await revokeAllSessions(user.email, token ? digest(token) : undefined);
    await auditAuth(user.email, 'password-changed');
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof z.ZodError) return Response.json({ error: 'Invalid request.' }, { status: 400 });
    return failure(e);
  }
}
