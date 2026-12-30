// Runs on Vercel before every request, static files included. Nothing is served until the shared password is entered.
//
// Environment variable:
//   SITE_PASSWORD   the shared password, at least 8 characters. Changing it signs everyone out.
const enc = new TextEncoder(), TTL = 30 * 86400, MIN = 8;
const SESSION = '__Host-session';

const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const hmac = secret => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const now = () => Math.floor(Date.now() / 1000);

// The session cookie is an expiry time signed with a key made from the password
const keyOf = password => hmac('daylight-studio-session:' + password);
async function seal(password) { const p = String(now() + TTL); return p + '.' + b64(await crypto.subtle.sign('HMAC', await keyOf(password), enc.encode(p))); }
async function valid(password, value) {
  try { const [p, sig] = value.split('.'); return await crypto.subtle.verify('HMAC', await keyOf(password), unb64(sig), enc.encode(p)) && +p > now(); } catch (e) { return false; }
}
// Compares signatures, not the text, so timing reveals nothing about the password
async function same(a, b) { const k = await hmac('compare'); return crypto.subtle.verify('HMAC', k, await crypto.subtle.sign('HMAC', k, enc.encode(a)), enc.encode(b)); }

const cookieOf = (req, name) => (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1) || '';
const go = (value, age) => new Response(null, { status: 303, headers: { location: '/', 'cache-control': 'no-store', 'set-cookie': `${SESSION}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}` } });

export default async function middleware(req) {
  const { pathname } = new URL(req.url), password = (process.env.SITE_PASSWORD || '').trim();
  if (password.length < MIN) return page(503, { title: 'Not set up yet', text: password ? `SITE_PASSWORD is too short. Use at least ${MIN} characters, then redeploy.` : 'SITE_PASSWORD is missing from this deployment. Add it, then redeploy.' });

  if (pathname === '/auth/login' && req.method === 'POST') {
    let typed = ''; try { typed = String((await req.formData()).get('password') || '').trim(); } catch (e) {}
    if (await same(password, typed)) return go(await seal(password), TTL);
    await new Promise(r => setTimeout(r, 800)); // slows down guessing
    return page(401, { form: true, error: 'That password is not right. Please try again.' });
  }
  if (pathname === '/auth/logout') return go('', 0);

  if (await valid(password, cookieOf(req, SESSION))) {
    if (pathname === '/auth/login') return go(await seal(password), TTL);
    if (pathname === '/auth/me') return Response.json({ signedIn: true }, { headers: { 'cache-control': 'no-store' } });
    return; // password entered: continue to the site
  }
  if ((req.headers.get('accept') || '').includes('text/html')) return page(401, { form: true });
  return new Response('Password required', { status: 401, headers: { 'cache-control': 'no-store' } });
}

function page(status, { title = 'Daylight Studio', text = 'Enter the team password to make covers and posts.', form, error }) {
  return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Daylight Studio</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#ff3263;color:#1d1a1b;font:16px/1.5 system-ui,sans-serif}
main{background:#fbf6dd;padding:40px;border-radius:16px;width:min(100%,420px)}h1{font-size:28px;line-height:1.15;margin:0 0 10px}p{margin:0}form{margin-top:28px}label{display:block;font-weight:600;margin-bottom:6px}
input,button{width:100%;font:inherit;border-radius:10px;padding:13px 14px}input{border:1px solid #8c8374;background:#fffefa;color:inherit}button{margin-top:12px;border:0;background:#1d1a1b;color:#fffefa;font-weight:600;cursor:pointer}
:focus-visible{outline:3px solid #c61b48;outline-offset:2px}.err{color:#a8133a;margin-top:8px}
.field{position:relative}.field input{padding-right:76px}.field button{position:absolute;top:4px;right:4px;bottom:4px;width:64px;margin:0;padding:0;border-radius:7px;background:none;color:#1d1a1b;font-size:14px}.field button:hover{background:#f1ead0}input::-ms-reveal{display:none}[hidden]{display:none}
</style></head><body><main><h1>${title}</h1><p>${text}</p>${form ? `<form method="post" action="/auth/login"><label for="password">Password</label><div class="field"><input id="password" name="password" type="password" autocomplete="current-password" required autofocus${error ? ' aria-invalid="true" aria-describedby="err"' : ''}><button type="button" id="reveal" aria-controls="password" aria-label="Show password" hidden>Show</button></div>${error ? `<p class="err" id="err" role="alert">${error}</p>` : ''}<button>Enter</button></form><script>
const box = document.getElementById('password'), reveal = document.getElementById('reveal');
const show = on => { box.type = on ? 'text' : 'password'; reveal.textContent = on ? 'Hide' : 'Show'; reveal.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); };
reveal.hidden = false;
reveal.onclick = () => { const at = box.selectionStart; show(box.type === 'password'); box.focus(); box.setSelectionRange(at, at); };
box.form.onsubmit = () => show(false); // so the browser treats it as a password, not as text to remember
</script>` : ''}</main></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' } });
}
