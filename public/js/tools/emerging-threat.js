// Emerging threat social post, 1080 × 1080
import { BRAND, FULL, PAPER, alphaBox, capH, cssBaseline, hexOf, loadAll, loadFonts, ls, mk, pill, placeOf, resetCtx, rr } from '../canvas.js';
import { check, el, esc, paper, placement, section, text } from '../ui.js';
import { slug } from '../store.js';

const N = 1080, A = 'assets/threat/';
// Built-in illustrations. Box = default placement; anything below TUCK_Y is clipped by the paper tear.
const SUBJECTS = [{ id: 'cicada', label: 'Cicada', x: 496, y: 406, w: 552, h: 642 }];
const TUCK_Y = 930;
const NAME = "'Apris','DM Serif Display',serif", CVE = "'Onsite Extended','Archivo',sans-serif", BADGE = "'JetBrains Mono',monospace";
// Torn-paper mask: 1018.4 × 541.1 box, centred at (909.6, 727.7), rotated −16.08°
const MASK = { cx: 909.613, cy: 727.702, w: 1018.396, h: 541.086, rot: -16.08 };
const LAYER = {
  colour: { cx: 1077.334, cy: 704.427, w: 1752.139, h: 1393.37, rot: -18.53 },
  texture: { cx: 1380.16, cy: 539.57, w: 2052.894, h: 880.758, rot: -16.08, flipY: true },
  hand: { cx: 831.03, cy: 942.13, w: 616.121, h: 491.504, rot: -30.68 }
};
const TRIM = {}; let IMG = {};
const subjOf = st => SUBJECTS.find(s => s.id === st.subject) || SUBJECTS[0];
const key = st => subjOf(st).id;
const tucked = st => st.tuck[key(st)] !== false;
function box(st) { const s = subjOf(st), p = placeOf(st, s.id), w = s.w * p.s, h = s.h * p.s; return { x: s.x + p.dx + (s.w - w) / 2, y: s.y + p.dy + (s.h - h) / 2, w, h }; }
function vis(st) { const b = box(st), f = TRIM[key(st)] || FULL; return { x: b.x + f.l * b.w, y: b.y + f.t * b.h, w: (f.r - f.l) * b.w, h: (f.b - f.t) * b.h }; }

const spin = (c, L, S) => { c.setTransform(S, 0, 0, S, 0, 0); c.translate(L.cx, L.cy); c.rotate(L.rot * Math.PI / 180); if (L.flipY) c.scale(1, -1); };
const maskCache = {};
function maskAt(S) { if (!maskCache[S]) { const c = maskCache[S] = mk(N * S, N * S), m = c.getContext('2d'); spin(m, MASK, S); m.drawImage(IMG.mask, -MASK.w / 2, -MASK.h / 2, MASK.w, MASK.h); } return maskCache[S]; }

function render(out, S, st) {
  const ctx = out.getContext('2d'), reset = () => resetCtx(ctx, S), mask = maskAt(S), tmp = mk(N * S, N * S), c = tmp.getContext('2d');
  // Draw something clipped to the torn paper, then place it with the given blend
  const onPaper = (draw, blend = 'source-over', alpha = 1) => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, tmp.width, tmp.height); draw(c);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-in'; c.drawImage(mask, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = blend; ctx.globalAlpha = alpha; ctx.drawImage(tmp, 0, 0); reset();
  };
  const layer = (L, im) => c => { spin(c, L, S); im ? c.drawImage(im, -L.w / 2, -L.h / 2, L.w, L.h) : c.fillRect(-L.w / 2, -L.h / 2, L.w, L.h); };
  reset(); ctx.fillStyle = BRAND.coral; ctx.fillRect(0, 0, N, N);

  // "+" grid, bottom-left
  ctx.save(); ctx.beginPath(); ctx.rect(-9, 787, 349, 293); ctx.clip(); ctx.globalAlpha = .4; ctx.strokeStyle = '#1d1a1b'; ctx.lineWidth = 1; ctx.beginPath();
  for (let y = 791; y < 1090; y += 24.75) for (let x = 19.6 - 24.75; x < 350; x += 24.75) { ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4); }
  ctx.stroke(); ctx.restore(); reset();
  ctx.drawImage(IMG.word, 74.177, 80.29, 298.168, 54.532); ctx.drawImage(IMG.mark, 391.687, 80.278, 76.197, 54.438);

  // threat name: Apris 120 / 0.92, −1% tracking, uppercase, fitted to 828px
  const name = (st.name || '').trim().toUpperCase(); let size = 120, lines = [name];
  const setName = s => { ctx.font = `400 ${s}px ${NAME}`; ls(ctx, -0.01 * s); }, wide = t => ctx.measureText(t).width > 828;
  setName(size); while (wide(name) && size > 64) { size -= 2; setName(size); }
  if (wide(name)) { lines = []; let cur = ''; for (const w of name.split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (wide(t) && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); }
  const lh = size * .92, base = 331 + (capH(ctx) || size * .66); ctx.fillStyle = '#fff';
  lines.forEach((l, i) => ctx.fillText(l, 74, base + i * lh));

  // CVEs: Onsite Extended Bold 40 / 1.1, −1% tracking, one per line
  const cves = st.cves.map(s => String(s).trim()).filter(Boolean);
  if (cves.length) {
    const top = base + (lines.length - 1) * lh + 65.3; let cs = 40; const set = s => { ctx.font = `700 ${s}px ${CVE}`; ls(ctx, -0.01 * s); }; set(cs);
    const ratio = (capH(ctx) || 28.4) / 40, fits = () => top + ratio * cs + (cves.length - 1) * 1.1 * cs <= 770 && cves.every(t => ctx.measureText(t).width <= 460);
    while (!fits() && cs > 20) { cs -= 1; set(cs); }
    ctx.fillStyle = BRAND.parch; cves.forEach((t, i) => ctx.fillText(t, 74, top + ratio * cs + i * 1.1 * cs));
  }
  reset();
  // severity badge
  ctx.font = `700 20.87px ${BADGE}`; ls(ctx, 1.2522); const bt = 'CRITICAL';
  rr(ctx, 74, 956, ctx.measureText(bt).width + 2 * (16.696 + 2.087), 47.696, 8.348); ctx.fillStyle = '#8E0F2E'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(bt, 74 + 2.087 + 16.696, cssBaseline(ctx, 956 + 2.087 + 6.261, 30.261, bt)); reset();

  // paper, texture, handwriting, illustration
  c.fillStyle = hexOf(st.color, 'camo');
  onPaper(layer(LAYER.colour)); onPaper(layer(LAYER.texture, IMG.tex), 'multiply', .5); onPaper(layer(LAYER.hand, IMG.hand), 'source-over', .1);
  const im = IMG[key(st)], b = box(st);
  if (tucked(st)) { onPaper(c => { c.setTransform(S, 0, 0, S, 0, 0); c.drawImage(im, b.x, b.y, b.w, b.h); }); ctx.save(); ctx.beginPath(); ctx.rect(-10, -10, 1100, TUCK_Y + 10); ctx.clip(); }
  else ctx.save();
  ctx.drawImage(im, b.x, b.y, b.w, b.h); ctx.restore(); reset();
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .5; ctx.drawImage(IMG.grain, 0, 0, N, N); reset();
  pill(ctx, st.eyebrow, 74, 220, 932); reset();
}

function cveList(ctx) {
  const n = el('<div class="field"><span class="lab">CVE codes</span><div class="cves"></div><button type="button" class="btn small" data-add>Add CVE</button><p class="hint">Enter adds a line. Paste several codes and they split onto separate lines.</p></div>', st => {
    const rows = st.cves.length ? st.cves : ['']; const inputs = list.querySelectorAll('input');
    if (inputs.length !== rows.length) list.innerHTML = rows.map((_, i) => `<div class="cve"><input type="text" id="f-cve-${i}" data-i="${i}" placeholder="CVE-2026-00000" autocomplete="off" spellcheck="false" aria-label="CVE ${i + 1}"><button type="button" class="x" data-i="${i}" aria-label="Remove CVE ${i + 1}">×</button></div>`).join('');
    list.querySelectorAll('input').forEach((x, i) => { if (x.value !== rows[i]) x.value = rows[i]; });
  });
  const list = n.querySelector('.cves'), focus = i => { const x = list.querySelector(`input[data-i="${i}"]`); if (x) x.focus(); };
  list.addEventListener('input', e => ctx.change(st => { st.cves[+e.target.dataset.i] = e.target.value; }));
  list.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return; e.preventDefault(); const i = +e.target.dataset.i; ctx.change(st => st.cves.splice(i + 1, 0, '')); focus(i + 1); });
  list.addEventListener('paste', e => { const p = e.clipboardData.getData('text').split(/[\s,;]+/).filter(Boolean); if (e.target.tagName !== 'INPUT' || p.length < 2) return; e.preventDefault(); const i = +e.target.dataset.i; ctx.change(st => st.cves.splice(i, 1, ...p)); focus(i + p.length - 1); });
  n.addEventListener('click', e => { const x = e.target.closest('.x'); if (x) ctx.change(st => st.cves.splice(+x.dataset.i, 1)); else if (e.target.closest('[data-add]')) { ctx.change(st => st.cves.push('')); focus(ctx.st.cves.length - 1); } });
  return n;
}
const picker = ctx => { const n = el(`<div class="ills">${SUBJECTS.map(s => `<div class="il"><button type="button" data-id="${s.id}"><span class="th"><img src="${A}${s.id}.webp" alt=""></span><span class="tx"><b>${esc(s.label)}</b><span>Emerging threat posts</span></span></button></div>`).join('')}</div>`, st => n.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === st.subject))); n.addEventListener('click', e => { const b = e.target.closest('button'); if (b) ctx.change(st => { st.subject = b.dataset.id; }); }); return n; };

const tool = {
  id: 'emerging-threat', name: 'Emerging threat', noun: 'post', W: N, H: N, scales: [1, 2],
  defaults: { color: 'camo', subject: 'cicada', name: 'NemesIIS', eyebrow: 'Emerging threat', cves: ['CVE-2026-142748'], place: {}, tuck: {} },
  clean(st) {
    if (!PAPER[st.color]) st.color = 'camo'; if (!Array.isArray(st.cves)) st.cves = ['']; st.subject = subjOf(st).id;
    for (const k of ['place', 'tuck']) if (!st[k] || typeof st[k] !== 'object') st[k] = {}; return st;
  },
  async boot() {
    IMG = await loadAll({ mask: A + 'tear-mask.webp', tex: A + 'paper-texture.png', hand: A + 'handwriting.png', grain: A + 'grain.jpg', word: A + 'logo-wordmark.svg', mark: A + 'logo-mark.svg', ...Object.fromEntries(SUBJECTS.map(s => [s.id, `${A}${s.id}.webp`])) });
    SUBJECTS.forEach(s => { TRIM[s.id] = alphaBox(IMG[s.id]); });
    await loadFonts([`400 120px ${NAME}`, `700 40px ${CVE}`, "600 23px 'Onest'", `700 21px ${BADGE}`]);
  },
  res: async () => null, render,
  move: { key, box, vis, lim: { s: [.2, 2.5], x: 700, y: 700 } },
  snap: st => structuredClone(st),
  label: st => [st.name.trim(), st.cves.filter(Boolean).join(', '), PAPER[st.color].label].filter(Boolean).join(' · '),
  file: st => `${slug(st.name) || 'threat'}-${slug(st.color)}`,
  left: ctx => [section('Illustration', picker(ctx))],
  right: ctx => [
    section('Text', text(ctx, 'name', 'Threat name'), cveList(ctx), text(ctx, 'eyebrow', 'Pill label', { max: 40 })),
    section('Paper colour', paper(ctx, ['camo', 'mustard', 'pacific', 'coral200'])),
    section('Illustration position', placement(ctx, tool.move, check('Tuck the bottom into the paper tear', tucked, (st, v) => { st.tuck[key(st)] = v; }, ctx)))
  ]
};
export default tool;
