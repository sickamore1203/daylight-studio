// Runs on Vercel before every request, static files included. Nothing is served without a valid session.
// Sign-in is Google OpenID Connect, limited to the company's Google Workspace domain.
//
// Environment variables:
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET   from the Google Cloud OAuth client
//   SESSION_SECRET                           optional, 32+ random characters that sign the session cookie; defaults to a key based on the client secret
//   ALLOWED_DOMAIN                           optional, default daylight.ai
//   ALLOWED_EMAILS                           optional, comma-separated exceptions (e.g. an outside designer)
const enc = new TextEncoder(), DAY = 86400;
const SESSION = '__Host-session', FLOW = '__Host-flow';

const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const random = () => b64(crypto.getRandomValues(new Uint8Array(24)));
const hmac = secret => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const now = () => Math.floor(Date.now() / 1000);

// Signed value: payload.signature. `use` keeps a sign-in cookie from ever passing as a session cookie.
async function seal(secret, use, data, ttl) { const p = b64(enc.encode(JSON.stringify({ ...data, use, exp: now() + ttl }))); return p + '.' + b64(await crypto.subtle.sign('HMAC', await hmac(secret), enc.encode(p))); }
async function unseal(secret, use, value) {
  try {
    const [p, sig] = value.split('.');
    if (!await crypto.subtle.verify('HMAC', await hmac(secret), unb64(sig), enc.encode(p))) return null;
    const d = JSON.parse(new TextDecoder().decode(unb64(p))); return d.use === use && d.exp > now() ? d : null;
  } catch (e) { return null; }
}
const cookieOf = (req, name) => (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1) || '';
const setCookie = (name, v, age) => `${name}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const go = (to, cookies = []) => { const h = new Headers({ location: to, 'cache-control': 'no-store' }); cookies.forEach(c => h.append('set-cookie', c)); return new Response(null, { status: 302, headers: h }); };

export function allowed(claims, domain, extra) {
  const email = String(claims.email || '').toLowerCase();
  if (claims.email_verified !== true) return false;
  // `hd` is set only for accounts the Workspace itself manages, so a personal Google account registered with a company address does not pass.
  if (String(claims.hd || '').toLowerCase() === domain && email.endsWith('@' + domain)) return true;
  return extra.includes(email) && (!!claims.hd || email.endsWith('@gmail.com'));
}

export default async function middleware(req) {
  const url = new URL(req.url), env = process.env;
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret } = env, key = env.SESSION_SECRET || 'daylight-studio-session:' + secret;
  const domain = (env.ALLOWED_DOMAIN || 'daylight.ai').trim().toLowerCase();
  const extra = (env.ALLOWED_EMAILS || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!id || !secret || (env.SESSION_SECRET && env.SESSION_SECRET.length < 32)) return page(503, 'Sign-in is not set up yet', 'The site stays locked until its Google sign-in settings are added.', false);
  const callback = url.origin + '/auth/callback';

  if (url.pathname === '/auth/login') {
    const state = random(), nonce = random();
    const to = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    to.search = new URLSearchParams({ client_id: id, redirect_uri: callback, response_type: 'code', scope: 'openid email', state, nonce, prompt: 'select_account', ...(extra.length ? {} : { hd: domain }) });
    return go(to.href, [setCookie(FLOW, await seal(key, 'flow', { state, nonce }, 600), 600)]);
  }
  if (url.pathname === '/auth/callback') {
    const flow = await unseal(key, 'flow', cookieOf(req, FLOW)), code = url.searchParams.get('code');
    if (!flow || !code || url.searchParams.get('state') !== flow.state) return page(400, 'Sign-in did not finish', 'The sign-in expired or was cancelled. Please try again.');
    let claims;
    try {
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: callback, grant_type: 'authorization_code' }) });
      if (!r.ok) throw new Error('token exchange ' + r.status);
      // The ID token comes straight from Google over TLS, so its claims can be read without checking the signature (OIDC Core 3.1.3.7).
      claims = JSON.parse(new TextDecoder().decode(unb64((await r.json()).id_token.split('.')[1])));
      if (!['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss) || claims.aud !== id || !(claims.exp > now()) || claims.nonce !== flow.nonce) throw new Error('bad token');
    } catch (e) { console.error('sign-in failed:', e.message); return page(502, 'Sign-in did not finish', 'Google did not confirm the sign-in. Please try again.'); }
    if (!allowed(claims, domain, extra)) return page(403, 'This account does not have access', `Daylight Studio is only open to @${domain} accounts. Try again with your work account.`);
    return go('/', [setCookie(SESSION, await seal(key, 'session', { email: claims.email.toLowerCase(), hd: claims.hd || '' }, DAY), DAY), setCookie(FLOW, '', 0)]);
  }
  if (url.pathname === '/auth/logout') return go('/', [setCookie(SESSION, '', 0)]);

  const s = await unseal(key, 'session', cookieOf(req, SESSION));
  // Checked again on every request, so removing an address or changing the domain takes effect at once
  if (s && allowed({ ...s, email_verified: true }, domain, extra)) {
    if (url.pathname === '/auth/me') return Response.json({ email: s.email }, { headers: { 'cache-control': 'no-store' } });
    return; // signed in: continue to the site
  }
  if ((req.headers.get('accept') || '').includes('text/html')) return page(401, 'Daylight Studio', `Sign in with your @${domain} Google account to make covers and posts.`);
  return new Response('Sign in required', { status: 401, headers: { 'cache-control': 'no-store' } });
}

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function page(status, title, text, button = true) {
  return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Daylight Studio</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#ff3263;color:#1d1a1b;font:16px/1.5 system-ui,sans-serif}
main{background:#fbf6dd;padding:40px;border-radius:16px;width:min(100%,420px)}h1{font-size:28px;line-height:1.15;margin:0 0 10px}p{margin:0}a{display:block;margin-top:28px;background:#1d1a1b;color:#fffefa;text-align:center;text-decoration:none;font-weight:600;padding:14px;border-radius:10px}a:focus-visible{outline:3px solid #c61b48;outline-offset:3px}
</style></head><body><main><h1>${esc(title)}</h1><p>${esc(text)}</p>${button ? '<a href="/auth/login">Continue with Google</a>' : ''}</main></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' } });
}
