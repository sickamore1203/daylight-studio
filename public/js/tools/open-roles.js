// Open role social post, 1080 × 1080. Illustration, headline and paper position are locked per department.
import { BRAND, PAPER, capH, hexOf, loadAll, loadFonts, ls, mk, resetCtx } from '../canvas.js';
import { hint, paper, section, text, tiles } from '../ui.js';
import { slug } from '../store.js';

const W = 1080, H = 1080, A = 'assets/roles/';
// dy: vertical offset of the paper tear; titleW: max width of title line 1 and 2 (kept clear of the illustration); locTop: location cap top
const DEPTS = [
  { id: 'rd', label: 'R&D', color: 'mustard', dy: 0, titleW: [857, 602], locTop: 535 },
  { id: 'security', label: 'Security', color: 'mustard', dy: -37.1, titleW: [951, 951], locTop: 545 },
  { id: 'product', label: 'Product', color: 'pacific', dy: 22.09, titleW: [951, 544], locTop: 545 },
  { id: 'cs', label: 'Customer Success', color: 'camo', dy: 22.09, titleW: [951, 951], locTop: 545 },
  { id: 'sales', label: 'Sales', color: 'pacific', dy: -62.59, titleW: [951, 780], locTop: 545 },
  { id: 'marketing', label: 'Marketing', color: 'camo', dy: -42.06, titleW: [951, 671], locTop: 545 },
  { id: 'ga', label: 'G&A', color: 'pacific', dy: -62.59, titleW: [799, 523], locTop: 545 }
];
const T = { x: 67, headTop: 255, titleTop: 329, titleFs: 75, titleLh: 90, minFs: 48 };
const HEAD = "'Apris',serif", TITLE = "'Onsite Extended',sans-serif", LOC = "'Manrope',sans-serif";
const deptOf = st => DEPTS.find(d => d.id === st.dept) || DEPTS[0];
let IMG = {};

// Role title: uppercase, balanced over up to two lines inside the department's text box, shrinks if it can't fit
function titleLayout(ctx, st) {
  const [m1, m2] = deptOf(st).titleW, txt = (st.role || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!txt) return { fs: T.titleFs, lines: [] };
  const words = txt.split(' '), set = fs => { ctx.font = `700 ${fs}px ${TITLE}`; ls(ctx, 0); }, w = t => ctx.measureText(t).width;
  const splits = () => words.slice(1).map((_, i) => { const a = words.slice(0, i + 1).join(' '), b = words.slice(i + 1).join(' '); return { lines: [a, b], wa: w(a), wb: w(b) }; });
  for (let fs = T.titleFs; fs >= T.minFs; fs--) {
    set(fs); const note = fs === T.titleFs ? '' : 'Long title: the text was made smaller to fit.';
    if (w(txt) <= m1) return { fs, lines: [txt], note };
    let best = null; for (const s of splits()) { const m = Math.max(s.wa, s.wb); if (s.wa <= m1 && s.wb <= m2 && (!best || m < best.m)) best = { m, lines: s.lines }; }
    if (best) return { fs, lines: best.lines, note };
  }
  // still too long at the smallest size: least-bad split, flagged in the panel
  set(T.minFs); let best = { o: Math.max(0, w(txt) - m1), lines: [txt] };
  for (const s of splits()) { const o = Math.max(s.wa - m1, s.wb - m2); if (o < best.o) best = { o, lines: s.lines }; }
  return { fs: T.minFs, lines: best.lines, note: 'This title is too long to fit. Try a shorter one.' };
}
function render(out, S, st, L) {
  const d = deptOf(st), ctx = out.getContext('2d'), reset = () => resetCtx(ctx, S);
  reset(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(IMG.bg, 0, 0, W, H);
  ctx.font = `400 52px ${HEAD}`; ls(ctx, -0.1); ctx.fillStyle = BRAND.parch; ctx.fillText('COME BUILD THE AI-NATIVE COMPANY', T.x, T.headTop + capH(ctx));
  reset(); const tl = titleLayout(ctx, st);
  if (tl.lines.length) { ctx.fillStyle = '#FFFFFF'; const c = capH(ctx), lh = T.titleLh * tl.fs / T.titleFs; tl.lines.forEach((l, i) => ctx.fillText(l, T.x, T.titleTop + c + i * lh)); }
  reset(); const loc = (st.loc || '').trim();
  if (loc) { let fs = 42; const set = f => { ctx.font = `400 ${f}px ${LOC}`; }; set(fs); while (ctx.measureText(loc).width > 950 && fs > 24) set(--fs); ctx.fillStyle = BRAND.parch; ctx.fillText(loc, T.x, d.locTop + capH(ctx)); }
  reset(); ctx.drawImage(L.code, 0, 0, W, H);
  // paper: colour clipped to the tear, then texture + handwriting multiplied on top
  const tmp = mk(W * S, H * S), t = tmp.getContext('2d'); t.fillStyle = hexOf(st.color, d.color); t.fillRect(0, 0, tmp.width, tmp.height);
  t.globalCompositeOperation = 'destination-in'; t.setTransform(S, 0, 0, S, 0, 0); t.drawImage(IMG.mask, 0, d.dy, 1080, 1200);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(tmp, 0, 0); reset();
  ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(IMG.detail, 0, d.dy, 1080, 1200); reset();
  ctx.drawImage(L.art, 0, 0, W, H); ctx.drawImage(L.top, 0, 0, W, H);
  return tl.note;
}
export default {
  id: 'open-roles', name: 'Open role', noun: 'post', W, H,
  defaults: { dept: 'rd', color: 'mustard', role: 'AI Engineer', loc: 'Location' },
  clean(st) { st.dept = deptOf(st).id; if (!PAPER[st.color]) st.color = deptOf(st).color; return st; },
  async boot() { IMG = await loadAll({ bg: A + 'bg.jpg', mask: A + 'paper-mask.png', detail: A + 'paper-detail.png' }); await loadFonts([`400 52px ${HEAD}`, `700 75px ${TITLE}`, `400 42px ${LOC}`]); },
  res: st => loadAll(Object.fromEntries(['code', 'art', 'top'].map(k => [k, `${A}dept/${k}-${deptOf(st).id}.webp`]))),
  render,
  snap: st => ({ ...st }),
  label: st => [(st.role || '').trim(), deptOf(st).label, PAPER[st.color].label, (st.loc || '').trim()].filter(Boolean).join(' · '),
  file: st => `${slug(st.role) || 'role'}-${st.dept}-${slug(st.color)}`,
  left: ctx => [section('Department', tiles(DEPTS.map(d => ({ id: d.id, label: d.label, img: `${A}thumbs/${d.id}.jpg` })), 2, st => st.dept, id => ctx.change(st => { st.dept = id; st.color = deptOf(st).color; })), hint('Each department has its own illustration and default paper colour.'))],
  right: ctx => [
    section('Text', text(ctx, 'role', 'Role title', { max: 60, placeholder: 'e.g. Security Engineer' }), text(ctx, 'loc', 'Location', { max: 40, placeholder: 'e.g. London · Remote' })),
    section('Paper colour', paper(ctx, ['mustard', 'pacific', 'camo', 'coral200'], (st, id) => deptOf(st).color === id ? 'default' : ''))
  ]
};
