import test from 'node:test';
import assert from 'node:assert/strict';
import middleware from '../middleware.js';

const O = 'https://studio.example';
const env = () => Object.assign(process.env, { GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', SESSION_SECRET: 'x'.repeat(40), ALLOWED_DOMAIN: '', ALLOWED_EMAILS: '' });
const get = (path, cookie = '', accept = 'text/html') => middleware(new Request(O + path, { headers: { cookie, accept } }));
const cookies = r => r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
const jwt = c => 'h.' + Buffer.from(JSON.stringify(c)).toString('base64url') + '.s';
// Walk the whole flow with a fake Google that returns the given claims
async function signIn(claims, tamper = {}) {
  const r = await get('/auth/login'), q = new URL(r.headers.get('location')).searchParams;
  globalThis.fetch = async () => Response.json({ id_token: jwt({ iss: 'https://accounts.google.com', aud: 'cid', exp: Date.now() / 1000 + 60, nonce: q.get('nonce'), email_verified: true, ...claims }) });
  return get(`/auth/callback?code=c&state=${tamper.state || q.get('state')}`, tamper.cookie ?? cookies(r));
}
const ok = { email: 'Ana@daylight.ai', hd: 'daylight.ai' };
test.beforeEach(env);

test('locked when settings are missing', async () => { delete process.env.GOOGLE_CLIENT_ID; assert.equal((await get('/')).status, 503); env(); process.env.SESSION_SECRET = 'short'; assert.equal((await get('/')).status, 503); });
test('works without a separate session secret, and a new client secret signs everyone out', async () => {
  delete process.env.SESSION_SECRET; const c = cookies(await signIn(ok)); assert.equal(await get('/', c), undefined);
  process.env.GOOGLE_CLIENT_SECRET = 'rotated'; assert.equal((await get('/', c)).status, 401);
});
test('signed-out visitors get no page and no files', async () => { assert.equal((await get('/')).status, 401); for (const p of ['/app.css', '/js/app.js', '/assets/fonts/apris-regular.otf', '/index.html', '/auth/me']) assert.equal((await get(p, '', '*/*')).status, 401); });
test('a Workspace account gets in, stays in, and can sign out', async () => {
  const r = await signIn(ok); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), '/');
  assert.match(r.headers.getSetCookie()[0], /HttpOnly; Secure; SameSite=Lax/);
  const c = cookies(r); assert.equal(await get('/', c), undefined); assert.equal(await get('/assets/x.png', c, '*/*'), undefined);
  assert.deepEqual(await (await get('/auth/me', c)).json(), { email: 'ana@daylight.ai' });
  assert.match((await get('/auth/logout', c)).headers.getSetCookie()[0], /Max-Age=0/);
});
test('other accounts are refused', async () => {
  for (const c of [{ email: 'a@gmail.com' }, { email: 'a@other.com', hd: 'other.com' }, { email: 'a@daylight.ai' }, { ...ok, email_verified: false }, { email: 'a@notdaylight.ai', hd: 'notdaylight.ai' }, { email: 'a@daylight.ai.evil.com', hd: 'daylight.ai.evil.com' }, { email: 'a@daylight.ai', hd: 'evil.com' }, {}]) {
    const r = await signIn(c); assert.equal(r.status, 403, JSON.stringify(c)); assert.equal(r.headers.getSetCookie().length, 0);
  }
});
test('exceptions list works and can be withdrawn at once', async () => {
  process.env.ALLOWED_EMAILS = 'guest@gmail.com'; const c = cookies(await signIn({ email: 'guest@gmail.com' })); assert.equal(await get('/', c), undefined);
  assert.equal((await signIn({ email: 'other@gmail.com' })).status, 403);
  process.env.ALLOWED_EMAILS = ''; assert.equal((await get('/', c)).status, 401);
});
test('forged or mismatched sign-ins fail', async () => {
  assert.equal((await signIn(ok, { state: 'wrong' })).status, 400); assert.equal((await signIn(ok, { cookie: '' })).status, 400);
  assert.equal((await signIn({ ...ok, aud: 'someone-else' })).status, 502); assert.equal((await signIn({ ...ok, nonce: 'old' })).status, 502); assert.equal((await signIn({ ...ok, exp: 1 })).status, 502); assert.equal((await signIn({ ...ok, iss: 'https://evil' })).status, 502);
});
test('forged, altered and expired sessions fail', async () => {
  const c = cookies(await signIn(ok)), v = c.split('; ')[0].slice('__Host-session='.length), [p, s] = v.split('.');
  const forged = Buffer.from(JSON.stringify({ email: 'x@daylight.ai', hd: 'daylight.ai', use: 'session', exp: 9e9 })).toString('base64url');
  for (const bad of [forged + '.' + s, p, p + '.', 'x.y', '']) assert.equal((await get('/', '__Host-session=' + bad)).status, 401);
  const flow = cookies(await get('/auth/login')).replace('__Host-flow', '__Host-session'); assert.equal((await get('/', flow)).status, 401);
  const real = Date.now; Date.now = () => real() + 864e5 + 5000; try { assert.equal((await get('/', c)).status, 401); } finally { Date.now = real; }
  process.env.SESSION_SECRET = 'y'.repeat(40); assert.equal((await get('/', c)).status, 401);
});
