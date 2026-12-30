import test from 'node:test';
import assert from 'node:assert/strict';
import middleware from '../middleware.js';

const O = 'https://studio.example', PW = 'mây-hồng-lantern-42';
const get = (path, cookie = '', accept = 'text/html') => middleware(new Request(O + path, { headers: { cookie, accept } }));
const enter = password => middleware(new Request(O + '/auth/login', { method: 'POST', body: new URLSearchParams({ password }) }));
const cookieOf = r => (r.headers.get('set-cookie') || '').split(';')[0];
test.beforeEach(() => { process.env.SITE_PASSWORD = PW; });

test('locked when the password is missing or short', async () => {
  for (const v of ['', 'short', '           ']) { process.env.SITE_PASSWORD = v; assert.equal((await get('/')).status, 503); assert.equal((await enter(v)).status, 503); }
});
test('no page and no files without the password', async () => {
  const r = await get('/'); assert.equal(r.status, 401); assert.match(await r.text(), /type="password"/);
  for (const p of ['/app.css', '/js/app.js', '/assets/fonts/apris-regular.otf', '/index.html', '/auth/me']) assert.equal((await get(p, '', '*/*')).status, 401);
});
test('the right password opens the site; signing out clears it', async () => {
  const r = await enter(PW); assert.equal(r.status, 303); assert.match(r.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/);
  const c = cookieOf(r); assert.ok(!c.includes(PW)); assert.equal(await get('/', c), undefined); assert.equal(await get('/assets/x.png', c, '*/*'), undefined);
  assert.equal((await get('/auth/me', c)).status, 200); assert.match((await get('/auth/logout', c)).headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await enter(` ${PW} `)).status, 303);
});
test('wrong passwords are refused', async () => { for (const r of await Promise.all(['', 'x', PW + '1', PW.toUpperCase()].map(enter))) { assert.equal(r.status, 401); assert.equal(r.headers.get('set-cookie'), null); } });
test('forged, altered, expired and old-password sessions fail', async () => {
  const c = cookieOf(await enter(PW)), [p, s] = c.slice('__Host-session='.length).split('.');
  for (const bad of [`${+p + 999}.${s}`, p, p + '.', 'x.y', '']) assert.equal((await get('/', '__Host-session=' + bad)).status, 401);
  const real = Date.now; Date.now = () => real() + 31 * 864e5; try { assert.equal((await get('/', c)).status, 401); } finally { Date.now = real; }
  process.env.SITE_PASSWORD = 'a-new-password-1'; assert.equal((await get('/', c)).status, 401);
});
