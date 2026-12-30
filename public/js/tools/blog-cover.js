// Blog cover, 1200 × 700
import { BRAND, FULL, PAPER, alphaBox, cssBaseline, hexOf, load, loadAll, loadFonts, ls, mk, pill, placeOf, resetCtx } from '../canvas.js';
import { check, el, esc, hint, paper, placement, section, text, tiles } from '../ui.js';
import { imageStore, newId, read, slug, write } from '../store.js';
import { CODE, ILLUS, LAYOUTS, TYPES } from './blog-cover-data.js';

const W = 1200, H = 700, A = 'assets/blog/';
const NOFLIP = new Set(['radio-conch']); // lettering on the drawing: never mirrored by a layout's default flip
const TYPE_DEFAULT = { explainer: 'winged-books', comparison: 'balance-scale', threat: 'lantern', advisory: 'radio-conch', news: 'trumpet' };
const TITLE = "'Apris','DM Serif Display',serif", MONO = "'Overpass Mono',monospace";
const layoutOf = st => LAYOUTS.find(l => l.id === st.layout) || LAYOUTS[0];
const typeOf = st => TYPES.find(t => t.id === st.type) || TYPES[0];
const key = st => st.layout + ':' + st.illus;

/* ---------- assets ---------- */
const files = { grain: A + 'grain-std.jpg' };
['bubble-s', 'bubble-m', 'key-balloon', 'clouds', 'winged-key', 'fish', 'grid-floor'].forEach(k => files[k] = `${A}extras/${k}.webp`);
LAYOUTS.forEach(l => { files[l.id + '-mask'] = `${A}layouts/${l.id}-mask.png`; files[l.id + '-detail'] = `${A}layouts/${l.id}-detail.png`; });
let IMG = {};
const TRIM = {}, uploads = [], db = imageStore('daylight-blog-uploads');
async function addRecord(rec) {
  const src = URL.createObjectURL(rec.blob), img = await load(src), iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
  const w = iw >= ih ? 1 : iw / ih, h = ih >= iw ? 1 : ih / iw;
  uploads.push({ id: rec.id, label: rec.name || 'Upload', src, img, fit: { x: (1 - w) / 2, y: 1 - h, w, h } });
}

/* ---------- geometry ---------- */
function illusBox(st) {
  const ly = layoutOf(st).layers.find(x => x.t === 'illus'), p = placeOf(st, key(st)), u = uploads.find(u => u.id === st.illus), s = ly.s * p.s;
  return { x: ly.x + (ly.s - s) / 2 + p.dx, y: ly.y + (ly.s - s) / 2 + p.dy, w: s, h: s, fit: u ? u.fit : null, flip: (!!ly.flip && !NOFLIP.has(st.illus)) !== !!st.flip[key(st)] };
}
function visBox(st) {
  const b = illusBox(st); let f = TRIM[st.illus] || FULL;
  if (b.fit) { const q = b.fit; f = { l: q.x + f.l * q.w, t: q.y + f.t * q.h, r: q.x + f.r * q.w, b: q.y + f.b * q.h }; }
  if (b.flip) f = { l: 1 - f.r, r: 1 - f.l, t: f.t, b: f.b };
  return { x: b.x + f.l * b.w, y: b.y + f.t * b.h, w: (f.r - f.l) * b.w, h: (f.b - f.t) * b.h };
}
// Threat name (Apris 90 / 0.92, −1% tracking), 107px below the pill top as in the Figma advisory cover
function titleGeom(ctx, st) {
  const txt = (st.title || '').trim(), x = 102, y = 197, vb = visBox(st);
  const maxW = vb.y < y + 260 ? Math.max(380, Math.min(714, vb.x - 24 - x)) : 714;
  let fs = 90, lines = [];
  const set = s => { ctx.font = `400 ${s}px ${TITLE}`; ls(ctx, -0.01 * s); };
  const wrap = () => { const out = []; for (const para of txt.split(/\n/)) { let cur = ''; for (const w of para.split(/\s+/).filter(Boolean)) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); } return out; };
  if (txt) { set(fs); lines = wrap(); while ((lines.length > 3 || lines.some(l => ctx.measureText(l).width > maxW)) && fs > 52) { fs -= 2; set(fs); lines = wrap(); } }
  const cap = txt ? (ctx.measureText('H').actualBoundingBoxAscent || fs * .66) : 0;
  const bottom = lines.length ? y + cap + (lines.length - 1) * fs * .92 + fs * .18 : 144;
  ls(ctx, 0); return { x, y, fs, cap, lines, bottom };
}

/* ---------- drawing ---------- */
function drawFlipped(ctx, img, x, y, w, h, flip, fit) {
  ctx.save(); ctx.translate(x + (flip ? w : 0), y); if (flip) ctx.scale(-1, 1);
  if (fit) ctx.drawImage(img, fit.x * w, fit.y * h, fit.w * w, fit.h * h); else ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();
}
function render(out, S, st, illus) {
  const L = layoutOf(st), ctx = out.getContext('2d'), tmp = mk(W * S, H * S), reset = () => resetCtx(ctx, S);
  reset(); ctx.fillStyle = BRAND.coral; ctx.fillRect(0, 0, W, H);
  // Daylight advisory: pill top-left, threat name under it, left-column extras pushed below the name
  const adv = st.type === 'advisory', tg = adv ? titleGeom(ctx, st) : null;
  const exDy = tg ? Math.max(0, tg.bottom + 28 - Math.min(...L.layers.filter(l => l.extra).map(l => l.y))) : 0;
  for (const ly0 of L.layers) {
    if (ly0.extra && !st.extra) continue;
    const ly = ly0.t === 'eyebrow' && adv ? { ...ly0, x: 97, y: 90 } : ly0.extra && exDy ? { ...ly0, y: ly0.y + exDy } : ly0;
    reset();
    if (ly.t === 'paper') {
      const t = tmp.getContext('2d'); t.fillStyle = hexOf(st.color); t.fillRect(0, 0, tmp.width, tmp.height);
      t.globalCompositeOperation = 'destination-in'; t.drawImage(IMG[L.id + '-mask'], 0, 0, tmp.width, tmp.height);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(tmp, 0, 0);
      reset(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(IMG[L.id + '-detail'], 0, 0, W, H);
    } else if (ly.t === 'grain') {
      ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .5; ctx.drawImage(IMG.grain, 0, 0, W, H);
    } else if (ly.t === 'img') {
      drawFlipped(ctx, IMG[ly.k], ly.x, ly.y, ly.w, ly.h, ly.flip);
    } else if (ly.t === 'plus') {
      ctx.save(); ctx.beginPath(); ctx.rect(ly.x, ly.y, ly.w, ly.h); ctx.clip(); ctx.globalAlpha = .4; ctx.strokeStyle = '#1d1a1b'; ctx.lineWidth = 1; ctx.beginPath();
      for (let y = ly.y + 4; y < ly.y + ly.h + 5; y += 24.75) for (let x = ly.x + 3.85; x < ly.x + ly.w + 5; x += 24.75) { ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4); }
      ctx.stroke(); ctx.restore();
    } else if (ly.t === 'code') {
      ctx.save(); ctx.beginPath(); ctx.rect(ly.x, ly.y, ly.w, ly.h); ctx.clip(); ctx.globalAlpha = .2;
      ctx.font = `400 ${ly.fs}px ${MONO}`; ls(ctx, -0.01 * ly.fs); ctx.fillStyle = ly.col;
      const bw = ly.w - 1.3, bh = ly.fs * 26.54; ctx.translate(ly.x + bw / 2, ly.y + bh / 2); ctx.rotate(-0.21 * Math.PI / 180); ctx.translate(-bw / 2, -bh / 2);
      const b0 = cssBaseline(ctx, 0, ly.fs, 'Hg'); CODE.forEach((l, i) => { if (l) ctx.fillText(l, 0, b0 + i * ly.fs); });
      ctx.restore();
    } else if (ly.t === 'illus') {
      const b = illusBox(st); drawFlipped(ctx, illus, b.x, b.y, b.w, b.h, b.flip, b.fit);
    } else if (ly.t === 'eyebrow') pill(ctx, st.eyebrow, ly.x, ly.y, 700);
  }
  if (tg && tg.lines.length) {
    reset(); ctx.font = `400 ${tg.fs}px ${TITLE}`; ls(ctx, -0.01 * tg.fs); ctx.fillStyle = '#fff';
    tg.lines.forEach((l, i) => ctx.fillText(l, tg.x, tg.y + tg.cap + i * tg.fs * .92));
  }
  reset();
}

/* ---------- log of exported covers, for the "used recently" reminders ---------- */
const LOGKEY = 'daylight-blog-log'; let LOG = read(LOGKEY, []); if (!Array.isArray(LOG)) LOG = [];
const recent = id => { const i = LOG.findIndex(l => l.illus === id); return i >= 0 && i < 5 ? i : -1; };

/* ---------- controls ---------- */
function setIllus(st, id) { st.illus = id; }
function library(ctx) {
  let all = false, q = '';
  const n = el(`<div class="lib"><div class="tabs"><button type="button" data-tab="sug">Suggested</button><button type="button" data-tab="all">All ${ILLUS.length}</button></div>
    <input type="search" id="f-search" placeholder="Search by topic, e.g. phishing" aria-label="Search illustrations">
    <div class="ills"></div><input type="file" accept="image/png,image/webp,image/jpeg,image/svg+xml" hidden>
    <button type="button" class="btn small wide" data-up>Upload your own image</button><p class="hint">PNG or WebP with a transparent background works best.</p></div>`, st => draw(st));
  const list = n.querySelector('.ills'), file = n.querySelector('input[type=file]'), names = Object.fromEntries(TYPES.map(t => [t.id, t.label]));
  let sig = '';
  function draw(st) {
    const f = q.trim().toLowerCase();
    const items = [...uploads.map(u => ({ ...u, thumb: u.src, use: 'Your uploaded image', types: [], up: true })), ...ILLUS]
      .filter(i => f ? (i.label + ' ' + i.use + ' ' + i.types.map(t => names[t]).join(' ')).toLowerCase().includes(f) : all || i.up || i.types.includes(st.type));
    n.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', !f && (b.dataset.tab === 'all') === all));
    const s = items.map(i => i.id + recent(i.id)).join();
    if (s !== sig) {
      sig = s;
      list.innerHTML = items.length ? items.map(i => `<div class="il"><button type="button" data-id="${esc(i.id)}"><span class="th"><img src="${esc(i.thumb)}" alt="" loading="lazy"></span><span class="tx"><b>${esc(i.label)}</b><span>${esc(i.use)}</span></span>${recent(i.id) >= 0 ? '<em class="flag" title="Used in one of the last five covers">recent</em>' : ''}</button>${i.up ? `<button type="button" class="x" data-del="${esc(i.id)}" aria-label="Remove ${esc(i.label)}">×</button>` : ''}</div>`).join('') : '<p class="hint">Nothing matches. Try a broader word, or browse all illustrations.</p>';
    }
    list.querySelectorAll('[data-id]').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === st.illus));
  }
  n.addEventListener('click', async e => {
    const tab = e.target.closest('[data-tab]'), del = e.target.closest('[data-del]'), pick = e.target.closest('[data-id]');
    if (tab) { all = tab.dataset.tab === 'all'; q = ''; n.querySelector('[type=search]').value = ''; draw(ctx.st); }
    else if (e.target.closest('[data-up]')) file.click();
    else if (del) {
      const id = del.dataset.del, i = uploads.findIndex(u => u.id === id); if (i >= 0) uploads.splice(i, 1);
      try { await db.del(id); } catch (er) {}
      ctx.change(st => { if (st.illus === id) setIllus(st, TYPE_DEFAULT[st.type]); });
    } else if (pick) ctx.change(st => setIllus(st, pick.dataset.id));
  });
  n.querySelector('[type=search]').addEventListener('input', e => { q = e.target.value; draw(ctx.st); });
  file.addEventListener('change', () => { if (file.files[0]) tool.drop(file.files[0], ctx); file.value = ''; });
  return n;
}
function typePicker(ctx) {
  const n = el(`<div><div class="chips">${TYPES.map(t => `<button type="button" data-id="${t.id}">${esc(t.label)}</button>`).join('')}</div><p class="hint"></p></div>`, st => {
    n.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === st.type)); n.querySelector('.hint').textContent = typeOf(st).hint;
  });
  n.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    ctx.change(st => {
      if (st.type === b.dataset.id) return; st.type = b.dataset.id;
      if (!st.eyebrowEdited) st.eyebrow = typeOf(st).eyebrow;
      const it = ILLUS.find(i => i.id === st.illus); if (it && !it.types.includes(st.type)) setIllus(st, TYPE_DEFAULT[st.type]);
    });
  });
  return n;
}
function history() {
  const n = el('<details class="log"><summary>Recent covers</summary><ul></ul><p class="hint">Kept in this browser. Wait five posts before reusing an illustration, avoid the same paper colour or extra twice in a row, and skip covers for customer stories, product announcements, and posts about MDR, Threat Hunting, Data Lake or Managed SIEM.</p></details>', () => {
    n.querySelector('ul').innerHTML = LOG.slice(0, 12).map(l => { const it = ILLUS.find(i => i.id === l.illus); return `<li><i style="background:${hexOf(l.color)}"></i><span>${esc(it ? it.label : 'Upload')} · ${esc(l.post || 'untitled')} · ${esc(new Date(l.t).toLocaleDateString())}</span></li>`; }).join('') || '<li><span>No covers exported yet.</span></li>';
  });
  return n;
}

const tool = {
  id: 'blog-cover', name: 'Blog cover', noun: 'cover', W, H,
  defaults: { type: 'explainer', layout: 'L1', color: 'mustard', illus: 'windup-flower', eyebrow: 'Insights', eyebrowEdited: false, title: 'NemesIIS', post: '', extra: true, place: {}, flip: {} },
  clean(st) {
    if (!PAPER[st.color]) st.color = 'mustard'; if (!LAYOUTS.some(l => l.id === st.layout)) st.layout = 'L1'; if (!TYPES.some(t => t.id === st.type)) st.type = 'explainer';
    for (const k of ['place', 'flip']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
    if (tool.booted && !ILLUS.some(i => i.id === st.illus) && !uploads.some(u => u.id === st.illus)) st.illus = TYPE_DEFAULT[st.type];
    return st;
  },
  async boot() {
    IMG = await loadAll(files);
    try { for (const r of (await db.all() || []).sort((a, b) => a.added - b.added)) await addRecord(r).catch(() => {}); } catch (e) {}
    await loadFonts(["600 23px 'Onest'", `400 13px ${MONO}`, `400 90px ${TITLE}`]);
    tool.booted = true;
  },
  async res(st) {
    const u = uploads.find(u => u.id === st.illus), im = u ? u.img : await load((ILLUS.find(i => i.id === st.illus) || ILLUS[0]).src);
    TRIM[st.illus] ||= alphaBox(im); return im;
  },
  render,
  move: { key, box: illusBox, vis: visBox, lim: { s: [.3, 2], x: 700, y: 500 }, onReset: st => { delete st.flip[key(st)]; } },
  snap(st) { const k = key(st), { place, flip, ...o } = st; return { ...o, place: place[k] ? { [k]: place[k] } : {}, flip: flip[k] != null ? { [k]: flip[k] } : {} }; },
  label(st) { const it = ILLUS.find(i => i.id === st.illus); return [st.post, layoutOf(st).label, PAPER[st.color].label, it ? it.label : 'Upload', st.type === 'advisory' ? (st.title || '').replace(/\n/g, ' ') : ''].filter(Boolean).join(' · '); },
  file: st => `${slug(st.post) || slug(st.illus)}-${st.layout.toLowerCase()}-${slug(st.color)}`,
  exported(st) { LOG.unshift({ t: Date.now(), illus: st.illus, color: st.color, layout: st.layout, extra: st.extra ? layoutOf(st).extra : '', post: st.post || '' }); LOG = LOG.slice(0, 50); write(LOGKEY, LOG); },
  notice(st) {
    const w = [], r = recent(st.illus), last = LOG[0]; if (!last) return '';
    if (r >= 0) w.push(`This illustration was used ${r === 0 ? 'on the last cover' : r + 1 + ' covers ago'}. Try to leave at least five posts in between.`);
    if (last.color === st.color) w.push('Same paper colour as the last cover.');
    if (st.extra && last.extra === layoutOf(st).extra) w.push('Same small extra as the last cover.');
    return w.join(' ');
  },
  async drop(f, ctx) {
    if (!/^image\//.test(f.type)) return ctx.msg('That file is not an image.');
    const rec = { id: newId('u'), name: f.name.replace(/\.[^.]+$/, '').slice(0, 40), blob: f, added: Date.now() };
    try { await addRecord(rec); } catch (e) { return ctx.msg('Could not read that image.'); }
    try { await db.put(rec); } catch (e) { ctx.msg('Image added for this session only: browser storage is unavailable.'); }
    ctx.change(st => setIllus(st, rec.id));
  },
  left: ctx => [
    section('Cover type', typePicker(ctx)),
    section('Layout', tiles(LAYOUTS.map(l => ({ id: l.id, label: l.label, img: `${A}thumbs/${l.id}.jpg` })), 3, st => st.layout, id => ctx.change(st => { st.layout = id; }))),
    section('Illustration', library(ctx))
  ],
  right: ctx => [
    section('Text',
      text(ctx, 'title', 'Threat name', { rows: 2, when: st => st.type === 'advisory', hint: 'Press Enter to break the line.' }),
      text(ctx, 'eyebrow', 'Pill label', { max: 40, after: st => { st.eyebrowEdited = true; } }),
      text(ctx, 'post', 'Post title', { placeholder: 'Optional', hint: 'Names the exported file. It does not appear on the cover.' })),
    section('Paper colour', paper(ctx, ['mustard', 'pacific', 'camo', 'coral200'], (st, id) => LOG[0] && LOG[0].color === id ? 'last' : '')),
    section('Illustration position', placement(ctx, tool.move, check('Flip horizontally', st => !!st.flip[key(st)], (st, v) => { st.flip[key(st)] = v; }, ctx))),
    section('Details', check('Show the small extra', st => st.extra !== false, (st, v) => { st.extra = v; }, ctx), hint('Bubbles, key, cloud or fish, depending on the layout.')),
    section('History', history())
  ]
};
export default tool;
