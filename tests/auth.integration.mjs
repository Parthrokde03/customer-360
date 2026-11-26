import assert from 'node:assert/strict';
import { localBase, postLogin, readCredentials, signIn } from './local-login.mjs';

const get = (path, headers) => fetch(localBase + path, { headers, redirect: 'manual' });
const { email, password } = readCredentials();
const guest = await get('/');
assert.equal(guest.status, 200);
const guestPage = await guest.text();
assert.match(guestPage, /<input\b[^>]*type="password"/i);
assert.doesNotMatch(guestPage, />Relationship Pulse</i, 'Signed-out users stay on the sign-in screen');
assert.equal((await get('/api/workspace')).status, 401);

const forged = { 'oai-authenticated-user-id': 'local-submission', 'oai-authenticated-user-email': email };
assert.equal((await get('/api/workspace', forged)).status, 401, 'Client headers cannot impersonate the reviewer');
const direct = await get('/signin-with-chatgpt');
assert.equal(direct.status, 303);
assert.equal(direct.headers.get('set-cookie'), null, 'Visiting the login route must not create a session');
for (const [loginEmail, loginPassword] of [[email, password + '-wrong'], ['unknown@example.test', password]]) {
  const rejected = await postLogin(loginEmail, loginPassword);
  assert.equal(rejected.headers.get('set-cookie'), null);
  assert.equal(rejected.status, 303);
  assert.equal(rejected.headers.get('location'), '/?login=invalid');
}
const errorPage = await get('/?login=invalid');
assert.match(await errorPage.text(), /role="alert"[^>]*>[^<]*password/i, 'Invalid credentials produce a visible error');

const cookie = await signIn();
const otherSession = await signIn();
assert.notEqual(cookie, otherSession, 'Browser sessions are independent');
const workspace = await get('/api/workspace', { cookie });
assert.equal(workspace.status, 200);
assert.equal((await workspace.json()).member.email, email);
const logout = await fetch(localBase + '/signout-with-chatgpt', {
  method: 'POST', headers: { cookie, origin: localBase }, redirect: 'manual',
});
assert.equal(logout.status, 303);
assert.match(logout.headers.get('set-cookie') || '', /Max-Age=0/i);
assert.equal((await get('/api/workspace', { cookie })).status, 401, 'The old session cookie cannot be replayed');
assert.match(await (await get('/', { cookie })).text(), /<input\b[^>]*type="password"/i);
assert.equal((await get('/api/workspace', { cookie: otherSession })).status, 200);
await fetch(localBase + '/signout-with-chatgpt', {
  method: 'POST', headers: { cookie: otherSession, origin: localBase }, redirect: 'manual',
});
console.log('PASS: signed-out form, credential checks, identity spoofing denial, independent sessions and logout revocation.');
