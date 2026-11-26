import { cookies } from 'next/headers';
import { z } from 'zod';
import { sql, digest } from '../../../lib/pg-runtime';
import { getChatGPTUser } from '../../chatgpt-auth';
import { checkOrigin, failure, HttpError } from '../../../lib/server-workspace';
import { hashPassword, verifyPassword, validateNewPassword, matchesPreviousPassword } from '../../../lib/password';
import { auditAuth, revokeAllSessions } from '../../../lib/auth-audit';

type Account = { salt: string; hash: string; must_change_password: boolean; temp_password_expires_at: Date | string | null };

/**
 * Change your own password. Signs out every other browser and device.
 * On first sign-in with a temporary password the user has just proven it, so only the new password is needed.
 */
export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const user = await getChatGPTUser();
    if (!user) throw new HttpError(401, 'Sign in required.');
    const body = z.object({ currentPassword: z.string().max(1024).optional(), newPassword: z.string().max(1024) })
      .parse(await req.json().catch(() => { throw new HttpError(400, 'Invalid JSON.'); }));
    const [account] = await sql()`select salt,hash,must_change_password,temp_password_expires_at from web_accounts where email=${user.email}` as unknown as Account[];
    if (!account) throw new HttpError(401, 'Sign in required.');
    const firstLogin = account.must_change_password;
    if (firstLogin) {
      if (account.temp_password_expires_at && new Date(account.temp_password_expires_at) <= new Date()) {
        await revokeAllSessions(user.email);
        throw new HttpError(401, 'Your temporary password has expired. Ask your administrator for a new one.');
      }
    } else {
      const { ok } = await verifyPassword(body.currentPassword ?? '', account);
      if (!ok) { await auditAuth(user.email, 'password-change-failed'); throw new HttpError(400, 'Your current password is incorrect.'); }
    }
    const problem = validateNewPassword(body.newPassword);
    if (problem) throw new HttpError(400, problem);
    // Reject reusing the temporary (or current) password.
    if ((await matchesPreviousPassword(body.newPassword, account)).ok) throw new HttpError(400, 'Choose a password different from your current one.');
    const next = await hashPassword(body.newPassword);
    const changed = await sql()`update web_accounts set salt=${next.salt},hash=${next.hash},must_change_password=false,temp_password_expires_at=null
      where email=${user.email} and salt=${account.salt} and hash=${account.hash}
        and (must_change_password=false or temp_password_expires_at>now()) returning email`;
    if (!changed.length) throw new HttpError(401, 'Your sign-in changed or expired. Sign in again or ask your administrator for a new temporary password.');
    const token = (await cookies()).get('customer360-session')?.value;
    await revokeAllSessions(user.email, token ? digest(token) : undefined);
    await auditAuth(user.email, firstLogin ? 'password-set-first-login' : 'password-changed');
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof z.ZodError) return Response.json({ error: 'Invalid request.' }, { status: 400 });
    return failure(e);
  }
}
