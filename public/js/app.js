// The workspace: tool switching, live preview, drag and resize, undo, saved designs, export.
import { mk, placeOf } from './canvas.js';
import { saveFile, toBlob, zip } from './export.js';
import { newId, read, write } from './store.js';
import { esc } from './ui.js';
import blog from './tools/blog-cover.js';
import threat from './tools/emerging-threat.js';
import roles from './tools/open-roles.js';

const TOOLS = [blog, threat, roles], byId = id => TOOLS.find(t => t.id === id);
const $ = id => document.getElementById(id), cv = $('cv'), frame = $('frame');
const KEY = 'daylight-studio', DKEY = KEY + '-designs';
const say = t => { $('msg').textContent = t; };

/* ---------- state ---------- */
const saved = read(KEY, {}), states = {}, undo = {}, redo = {}, boots = {};
for (const t of TOOLS) { states[t.id] = t.clean({ ...structuredClone(t.defaults), ...(saved.states || {})[t.id] }); undo[t.id] = []; redo[t.id] = []; }
let tool = byId(location.hash.slice(1)) || byId(saved.tool) || TOOLS[0], panels = [], active = null, scale = 1;
let designs = read(DKEY, []); if (!Array.isArray(designs)) designs = [];
designs = designs.filter(d => d && byId(d.tool) && d.st);
const persist = () => write(KEY, { tool: tool.id, states });
const boot = t => boots[t.id] || (boots[t.id] = t.boot().catch(e => { delete boots[t.id]; throw e; }));

/* ---------- undo: one step per burst of edits ---------- */
let burst = 0;
function remember() { const u = undo[tool.id]; if (Date.now() - burst > 600) { u.push(JSON.stringify(states[tool.id])); if (u.length > 60) u.shift(); redo[tool.id].length = 0; } burst = Date.now(); }
function travel(from, to) { if (!from[tool.id].length) return; to[tool.id].push(JSON.stringify(states[tool.id])); states[tool.id] = tool.clean(JSON.parse(from[tool.id].pop())); burst = 0; refresh(); }

/* ---------- context handed to each tool's controls ---------- */
const ctx = {
  get st() { return states[tool.id]; }, msg: say,
  change(fn) { remember(); fn(ctx.st); refresh(); },
  focusFrame(v) { ui.focus = v; draw(); }
};
function refresh() {
  panels.forEach(p => p.sync(ctx.st)); $('undo').disabled = !undo[tool.id].length; $('redo').disabled = !redo[tool.id].length;
  persist(); draw();
}

/* ---------- live preview ---------- */
const ui = { over: false, hot: null, focus: false }; let drag = null, raf = 0, turn = 0;
const dpr = () => (devicePixelRatio || 1) > 1.2 ? 2 : 1;
function draw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); }
async function paint() {
  const t = tool, me = ++turn;
  try {
    await boot(t); const res = await t.res(states[t.id]); if (me !== turn || t !== tool) return;
    const S = drag ? 1 : dpr(); if (cv.width !== t.W * S || cv.height !== t.H * S) { cv.width = t.W * S; cv.height = t.H * S; }
    const info = t.render(cv, S, states[t.id], res); $('wait').hidden = true;
    $('note').textContent = info || (t.notice ? t.notice(states[t.id]) : '');
    if (t.move && (ui.over || ui.focus || drag)) outline(S);
  } catch (e) { if (me === turn) { $('wait').hidden = false; $('wait').textContent = 'Could not load the images. Check your connection and reload.'; } }
}

/* ---------- selection frame, drag, resize (never exported) ---------- */
const px = () => tool.W / (cv.getBoundingClientRect().width || tool.W);
const corners = b => [[b.x, b.y, 'nwse'], [b.x + b.w, b.y, 'nesw'], [b.x, b.y + b.h, 'nesw'], [b.x + b.w, b.y + b.h, 'nwse']];
function outline(S) {
  const c = cv.getContext('2d'), k = px(), b = tool.move.vis(ctx.st), strong = !!(drag || ui.hot || ui.focus);
  c.setTransform(S, 0, 0, S, 0, 0);
  c.lineWidth = 3 * k; c.strokeStyle = 'rgba(20,18,19,.45)'; c.setLineDash([]); c.strokeRect(b.x, b.y, b.w, b.h);
  c.lineWidth = 1.5 * k; c.strokeStyle = '#fff'; c.setLineDash(strong ? [] : [6 * k, 4 * k]); c.strokeRect(b.x, b.y, b.w, b.h); c.setLineDash([]);
  if (strong) { const h = 9 * k; for (const [x, y] of corners(b)) { c.fillStyle = '#fff'; c.fillRect(x - h / 2, y - h / 2, h, h); c.strokeStyle = '#1d1a1b'; c.strokeRect(x - h / 2, y - h / 2, h, h); } }
}
const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * tool.W / r.width, y: (e.clientY - r.top) * tool.H / r.height }; };
const inside = p => { const b = tool.move.vis(ctx.st); return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; };
const cornerAt = p => { const r = 14 * px(); return corners(tool.move.vis(ctx.st)).find(([x, y]) => Math.abs(p.x - x) <= r && Math.abs(p.y - y) <= r); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function place(p) { const { move } = tool, { lim } = move, st = ctx.st; st.place[move.key(st)] = { s: Math.round(clamp(p.s, ...lim.s) * 100) / 100, dx: Math.round(clamp(p.dx, -lim.x, lim.x)), dy: Math.round(clamp(p.dy, -lim.y, lim.y)) }; }
const here = () => placeOf(ctx.st, tool.move.key(ctx.st));
cv.addEventListener('pointerdown', e => {
  if (!tool.move) return; const p = at(e), q = here(), c = cornerAt(p);
  if (c) { const b = tool.move.box(ctx.st), cx = b.x + b.w / 2, cy = b.y + b.h / 2; drag = { q, cx, cy, d: Math.hypot(p.x - cx, p.y - cy) || 1 }; }
  else if (inside(p)) drag = { q, p }; else return;
  burst = 0; remember(); cv.setPointerCapture(e.pointerId); cv.style.cursor = c ? c[2] + '-resize' : 'grabbing'; draw();
});
cv.addEventListener('pointermove', e => {
  if (!tool.move) return; const p = at(e);
  if (!drag) { const c = cornerAt(p), h = c ? 'corner' : inside(p) ? 'body' : null; cv.style.cursor = c ? c[2] + '-resize' : h ? 'grab' : ''; if (h !== ui.hot || !ui.over) { ui.hot = h; ui.over = true; draw(); } return; }
  const { q } = drag;
  place(drag.p ? { ...q, dx: q.dx + p.x - drag.p.x, dy: q.dy + p.y - drag.p.y } : { ...q, s: q.s * Math.hypot(p.x - drag.cx, p.y - drag.cy) / drag.d });
  burst = Date.now(); refresh();
});
const drop = () => { if (!drag) return; drag = null; burst = 0; cv.style.cursor = ''; refresh(); };
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
cv.addEventListener('pointerleave', () => { ui.over = false; ui.hot = null; if (!drag) draw(); });
cv.addEventListener('focus', () => ctx.focusFrame(!!tool.move && cv.matches(':focus-visible'))); cv.addEventListener('blur', () => ctx.focusFrame(false));
cv.addEventListener('wheel', e => { if (!tool.move || !inside(at(e))) return; e.preventDefault(); remember(); const q = here(); place({ ...q, s: e.deltaY < 0 ? Math.max(q.s * 1.04, q.s + .01) : Math.min(q.s / 1.04, q.s - .01) }); refresh(); }, { passive: false });
cv.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !tool.move) return;
  e.preventDefault(); const n = e.shiftKey ? 10 : 1; ctx.change(() => { const q = here(); place({ ...q, dx: q.dx + d[0] * n, dy: q.dy + d[1] * n }); });
});
const shade = v => frame.querySelector('.drop').classList.toggle('on', v);
addEventListener('dragover', e => { if (![...e.dataTransfer.items].some(i => i.kind === 'file')) return; e.preventDefault(); shade(!!tool.drop); });
addEventListener('dragleave', e => { if (!e.relatedTarget) shade(false); });
addEventListener('drop', e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); shade(false); if (tool.drop) tool.drop(e.dataTransfer.files[0], ctx); });

/* ---------- switching tools ---------- */
$('nav').innerHTML = TOOLS.map(t => `<button type="button" data-id="${t.id}"><img src="assets/nav/${t.id}.jpg" alt=""><span>${t.name}<small>${t.W} × ${t.H}</small></span></button>`).join('');
$('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { active = null; open(byId(b.dataset.id)); say(''); } });
function open(t) {
  tool = t; burst = 0; ui.hot = null; ui.focus = false; scale = 1;
  $('nav').querySelectorAll('button').forEach(b => b.dataset.id === t.id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('name').textContent = t.name; $('size').textContent = `${t.W} × ${t.H}`; frame.style.setProperty('--r', t.W / t.H);
  cv.setAttribute('aria-label', `Preview of the ${t.name.toLowerCase()} ${t.noun}`); cv.tabIndex = t.move ? 0 : -1; cv.style.cursor = ''; cv.style.touchAction = t.move ? 'none' : 'auto';
  $('tip').textContent = t.move ? 'Drag the illustration to move it. Drag a corner or scroll over it to resize.' : '';
  $('wait').hidden = false; $('wait').textContent = 'Loading…'; $('note').textContent = '';
  const L = t.left(ctx), R = t.right(ctx); panels = [...L, ...R]; $('left').replaceChildren(...L); $('right').replaceChildren(...R); $('left').scrollTop = $('right').scrollTop = 0;
  $('sizes').innerHTML = (t.scales || []).map(s => `<button type="button" data-s="${s}" aria-pressed="${s === scale}">${t.W * s} × ${t.H * s}</button>`).join('');
  if (location.hash.slice(1) !== t.id) history.replaceState(null, '', '#' + t.id);
  refresh(); bar(); strip();
  boot(t).then(() => { if (tool === t) { t.clean(ctx.st); refresh(); } }).catch(() => {});
}
addEventListener('hashchange', () => { const t = byId(location.hash.slice(1)); if (t && t !== tool) { active = null; open(t); } });
$('sizes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; scale = +b.dataset.s; $('sizes').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); });

/* ---------- saved designs ---------- */
async function picture(t, st, S) { await boot(t); const s = t.clean(structuredClone(st)), res = await t.res(s), c = mk(t.W * S, t.H * S); t.render(c, S, s, res); return c; }
const keep = () => { if (!write(DKEY, designs)) say('Browser storage is full. Export and clear some designs.'); };
const fileName = (d, S = 1) => { const t = byId(d.tool); return `${t.id}-${t.file(d.st)}${S > 1 ? `@${S}x` : ''}.png`; };
function bar() {
  const i = designs.findIndex(d => d.id === active); if (i < 0) active = null;
  $('editing').hidden = $('saveNew').hidden = !active; $('editNum').textContent = i + 1;
  $('save').textContent = active ? 'Update' : 'Save design'; $('saveExp').textContent = active ? 'Update and export PNG' : 'Save and export PNG';
}
function strip() {
  $('strip').innerHTML = designs.map((d, i) => { const t = byId(d.tool), l = esc(`${t.name}: ${t.label(d.st)}`); return `<div class="dc${d.id === active ? ' on' : ''}" data-id="${esc(d.id)}"><button type="button" data-act="edit" title="${l}" aria-label="Edit design ${i + 1}, ${l}"><img src="${esc(d.thumb || '')}" alt=""></button><span class="num">${i + 1}</span><span class="acts"><button type="button" data-act="dl" aria-label="Export design ${i + 1}" title="Export this one">↓</button><button type="button" data-act="rm" aria-label="Remove design ${i + 1}" title="Remove">×</button></span></div>`; }).join('');
  const n = designs.length; $('empty').hidden = !!n; $('count').textContent = n || ''; $('clear').hidden = !n; $('exportAll').disabled = !n; $('exportAll').textContent = n > 1 ? `Export all ${n} (ZIP)` : 'Export all'; bar();
}
async function store(asNew) {
  const t = tool, st = t.snap(structuredClone(ctx.st)), thumb = (await picture(t, st, 168 / t.H)).toDataURL('image/jpeg', .75);
  let i = asNew ? -1 : designs.findIndex(d => d.id === active); const old = i >= 0, d = { id: old ? active : newId('d'), tool: t.id, st, thumb };
  if (old) designs[i] = d; else i = designs.push(d) - 1;
  active = null; say(''); keep(); strip(); $('strip').children[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return { d, n: i + 1, old };
}
async function exportOne(d, S = 1) {
  const t = byId(d.tool), blob = await toBlob(await picture(t, d.st, S)), r = await saveFile(fileName(d, S), blob, b => { const g = $('dlg'); g.querySelector('img').src = URL.createObjectURL(b); g.showModal(); });
  if ((r === 'saved' || r === 'shown') && t.exported) { t.exported(d.st); refresh(); } return r;
}
const outcome = (r, ok) => r === 'saved' || r === 'shown' ? ok : r === 'declined' ? 'Export cancelled.' : 'The file could not be saved here.';
// One job at a time, with errors shown instead of lost
let busy = false; const job = fn => async e => { if (busy) return; busy = true; try { await fn(e); } catch (er) { say('That did not work. Check your connection and try again.'); } finally { busy = false; } };
$('save').addEventListener('click', job(async () => { const r = await store(false); if (!$('msg').textContent) say(r.old ? `Design ${r.n} updated.` : `Saved as design ${r.n}.`); }));
$('saveNew').addEventListener('click', job(async () => { const r = await store(true); if (!$('msg').textContent) say(`Saved as design ${r.n}.`); }));
$('saveExp').addEventListener('click', job(async () => { const S = scale, r = await store(false); say(outcome(await exportOne(r.d, S), `Design ${r.n} saved and exported.`)); }));
$('stop').addEventListener('click', () => { active = null; strip(); say(''); });
$('dlg').querySelector('button').addEventListener('click', () => $('dlg').close());
$('strip').addEventListener('click', e => {
  const card = e.target.closest('.dc'), act = e.target.closest('[data-act]'); if (!card || !act) return; const i = designs.findIndex(d => d.id === card.dataset.id), d = designs[i];
  if (act.dataset.act === 'dl') return job(async () => say(outcome(await exportOne(d), `Design ${i + 1} exported.`)))();
  if (act.dataset.act === 'rm') { designs.splice(i, 1); keep(); strip(); return; }
  const t = byId(d.tool), cur = states[t.id], st = structuredClone(d.st); undo[t.id].push(JSON.stringify(cur)); redo[t.id].length = 0;
  for (const k of ['place', 'flip', 'tuck']) if (cur[k]) { const m = { ...cur[k] }; if (t.move) delete m[t.move.key(st)]; st[k] = { ...m, ...st[k] }; } // keep adjustments made to other illustrations
  states[t.id] = t.clean({ ...structuredClone(t.defaults), ...st }); active = d.id;
  if (t === tool) { burst = 0; refresh(); strip(); } else open(t); say('');
});
let armed = 0;
$('clear').addEventListener('click', () => { const b = $('clear'); if (!armed) { b.textContent = 'Click again to clear'; armed = setTimeout(() => { armed = 0; b.textContent = 'Clear all'; }, 3000); return; } clearTimeout(armed); armed = 0; b.textContent = 'Clear all'; designs = []; keep(); strip(); say('Saved designs cleared.'); });
$('exportAll').addEventListener('click', job(async () => {
  if (designs.length === 1) return say(outcome(await exportOne(designs[0]), 'Design 1 exported.'));
  const files = [], list = [...designs], day = new Date(), b = $('exportAll'); b.disabled = true;
  try {
    for (const [i, d] of list.entries()) { b.textContent = `Rendering ${i + 1} of ${list.length}…`; files.push([`${String(i + 1).padStart(2, '0')}-${fileName(d)}`, new Uint8Array(await (await toBlob(await picture(byId(d.tool), d.st, 1))).arrayBuffer())]); }
    const r = await saveFile(`daylight-${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}.zip`, zip(files));
    if (r === 'saved') { list.forEach(d => { const t = byId(d.tool); t.exported && t.exported(d.st); }); refresh(); } say(outcome(r, `Exported ${files.length} designs as a ZIP.`));
  } finally { strip(); }
}));

/* ---------- undo buttons, signed-in user, start ---------- */
$('undo').addEventListener('click', () => travel(undo, redo)); $('redo').addEventListener('click', () => travel(redo, undo));
addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || /^(text|search|textarea)$/.test(e.target.type || '')) return; e.preventDefault(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); });
addEventListener('resize', draw);
if (!window.claude) fetch('/auth/me').then(r => r.ok ? r.json() : null).then(u => { if (u && u.email) { $('email').textContent = u.email; $('who').hidden = false; } }).catch(() => {});
open(tool);
