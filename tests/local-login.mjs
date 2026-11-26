import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export const localBase = process.env.TEST_BASE || 'http://127.0.0.1:5175';
const localUrl = new URL(localBase);
assert.ok(localUrl.origin === localBase && ['127.0.0.1', 'localhost', '[::1]'].includes(localUrl.hostname),
  'Local reviewer credentials can only be used with a loopback test server');

export function readCredentials() {
  return JSON.parse(readFileSync('.sites-runtime/local-login.json', 'utf8'));
}

export function postLogin(email, password) {
  return fetch(localBase + '/signin-with-chatgpt', {
    method: 'POST',
    headers: { origin: localBase },
    body: new URLSearchParams({ email, password }),
    redirect: 'manual',
  });
}

export async function signIn() {
  const { email, password } = readCredentials();
  const response = await postLogin(email, password);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), '/');
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie, 'Valid credentials must start a session');
  return cookie;
}
