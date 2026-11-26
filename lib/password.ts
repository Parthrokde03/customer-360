import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// v2 hashes use OWASP-recommended scrypt cost (N=2^17, r=8, p=1) and are stored as "s2$<hex>".
// Older hashes (plain hex, Node defaults N=2^14) still verify and are upgraded on next sign-in.
const V2 = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const LEGACY = { N: 16384, r: 8, p: 1 };

function derive(password: string, salt: string, opts: typeof V2 | typeof LEGACY): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(password, salt, 32, opts, (err, key) => (err ? reject(err) : resolve(key))));
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: 's2$' + (await derive(password, salt, V2)).toString('hex') };
}

/** Constant-work check; pass account=null for unknown users so timing does not reveal which emails exist. */
export async function verifyPassword(password: string, account: { salt: string; hash: string } | null) {
  const salt = account?.salt ?? '0'.repeat(32);
  const stored = account?.hash ?? 's2$' + '0'.repeat(64);
  const v2 = stored.startsWith('s2$');
  const expected = Buffer.from(v2 ? stored.slice(3) : stored, 'hex');
  const actual = await derive(password.slice(0, 1024), salt, v2 ? V2 : LEGACY);
  const ok = !!account && password.length <= 1024 && expected.length === actual.length && timingSafeEqual(actual, expected);
  return { ok, needsRehash: ok && !v2 };
}

export function validateNewPassword(password: string) {
  if (password.length < 12) return 'Use at least 12 characters.';
  if (password.length > 256) return 'Use at most 256 characters.';
  return null;
}

/** Consumed hashes cannot sign in, but must still prevent choosing the temporary password again. */
export function matchesPreviousPassword(password: string, account: { salt: string; hash: string }) {
  return verifyPassword(password, { ...account, hash: account.hash.startsWith('consumed$') ? account.hash.slice('consumed$'.length) : account.hash });
}

export const temporaryPassword = () => randomBytes(12).toString('base64url');

/** How long an administrator-issued temporary password can be used for the first sign-in. */
export const TEMP_PASSWORD_HOURS = 72;
