type LocalLoginEnvironment = {
  LOCAL_LOGIN_EMAIL?: string;
  LOCAL_LOGIN_PASSWORD_HASH?: string;
  LOCAL_LOGIN_SALT?: string;
  LOCAL_TEST_IDENTITIES?: string;
};

const localCookie = 'customer360-local';
const lifetime = 8 * 60 * 60;
const sessions = new Map<string, number>();
const encoder = new TextEncoder();

function redirect(location: string, cookie?: string) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'private, no-store' });
  if (cookie) headers.set('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

async function passwordMatches(password: string, salt: string, expected: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const digest = await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: encoder.encode(salt), iterations: 100000, hash: 'SHA-256',
  }, key, 256);
  const hash = new Uint8Array(digest);
  let difference = 0;
  for (let i = 0; i < hash.length; i++) {
    difference |= hash[i] ^ Number.parseInt(expected.slice(i * 2, i * 2 + 2), 16);
  }
  return difference === 0;
}

export async function localAuthentication(request: Request, env: LocalLoginEnvironment): Promise<Request | Response> {
  const headers = new Headers(request.headers);
  headers.delete('x-customer360-local-login');
  if (!env.LOCAL_LOGIN_EMAIL) {
    return request.headers.has('x-customer360-local-login') ? new Request(request, { headers }) : request;
  }
  const url = new URL(request.url);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
    return new Response('Local sign-in requires a loopback address.', { status: 403 });
  }
  headers.set('x-customer360-local-login', '1');
  if (env.LOCAL_TEST_IDENTITIES !== '1') {
    for (const name of [...headers.keys()]) {
      if (name.startsWith('oai-authenticated-user-')) headers.delete(name);
    }
  }

  const token = /(?:^|;\s*)customer360-local=([a-f0-9]{64})(?:;|$)/.exec(headers.get('cookie') || '')?.[1];
  const cookieAttributes = '; HttpOnly; SameSite=Strict; Path=/' + (url.protocol === 'https:' ? '; Secure' : '');
  const signIn = url.pathname === '/signin-with-chatgpt';
  if (signIn || url.pathname === '/signout-with-chatgpt') {
    if (signIn && request.method === 'GET') return redirect('/');
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    if (headers.get('origin') !== url.origin || headers.get('sec-fetch-site') === 'cross-site') {
      return new Response('Invalid origin.', { status: 403 });
    }
    if (!signIn) {
      if (token) sessions.delete(token);
      return redirect('/?loggedOut=1', localCookie + '=; Max-Age=0' + cookieAttributes);
    }
    if (!headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded')) {
      return new Response('Use the sign-in form.', { status: 415 });
    }
    const fields = new URLSearchParams(await request.text());
    const password = fields.get('password') || '';
    if (fields.get('email')?.trim().toLowerCase() !== env.LOCAL_LOGIN_EMAIL || !password || password.length > 1024 ||
        !env.LOCAL_LOGIN_SALT || !/^[a-f0-9]{64}$/.test(env.LOCAL_LOGIN_PASSWORD_HASH || '') ||
        !await passwordMatches(password, env.LOCAL_LOGIN_SALT, env.LOCAL_LOGIN_PASSWORD_HASH!)) {
      return redirect('/?login=invalid');
    }
    for (const [key, expiration] of sessions) {
      if (expiration <= Date.now() || key === token) sessions.delete(key);
    }
    const nextToken = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
    sessions.set(nextToken, Date.now() + lifetime * 1000);
    return redirect('/', localCookie + '=' + nextToken + '; Max-Age=' + lifetime + cookieAttributes);
  }
  if (token && (sessions.get(token) || 0) > Date.now() && !headers.has('Authorization')) {
    headers.set('oai-authenticated-user-id', 'local-submission');
    headers.set('oai-authenticated-user-email', env.LOCAL_LOGIN_EMAIL);
    headers.set('oai-authenticated-user-full-name', 'Local%20Reviewer');
    headers.set('oai-authenticated-user-full-name-encoding', 'percent-encoded-utf-8');
  }
  return new Request(request, { headers });
}
