// Small control kit used by every tool's side panels. Each control is an element with a sync(st) method.
import { PAPER, placeOf } from './canvas.js';
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function el(html, sync) { const t = document.createElement('template'); t.innerHTML = html.trim(); const n = t.content.firstElementChild; n.sync = sync || (() => {}); return n; }

export function section(title, ...kids) {
  const s = el(`<section class="sec"><h2>${esc(title)}</h2></section>`, st => kids.forEach(k => k.sync(st)));
  s.append(...kids); return s;
}
export const hint = text => el(`<p class="hint">${esc(text)}</p>`);

export function text(ctx, key, label, o = {}) {
  const id = 'f-' + key, tag = o.rows ? 'textarea' : 'input';
  const n = el(`<div class="field"><label for="${id}">${esc(label)}</label><${tag} id="${id}" ${o.rows ? `rows="${o.rows}"` : 'type="text"'} ${o.max ? `maxlength="${o.max}"` : ''} placeholder="${esc(o.placeholder || '')}" autocomplete="off" spellcheck="false">${o.rows ? '</textarea>' : ''}${o.hint ? `<p class="hint">${esc(o.hint)}</p>` : ''}</div>`,
    st => { if (i.value !== (st[key] || '')) i.value = st[key] || ''; if (o.when) n.hidden = !o.when(st); });
  const i = n.querySelector(tag);
  i.addEventListener('input', () => ctx.change(st => { st[key] = i.value; o.after && o.after(st); }));
  return n;
}
export function check(label, get, set, ctx) {
  const n = el(`<label class="chk"><input type="checkbox"><span>${esc(label)}</span></label>`, st => { i.checked = get(st); });
  const i = n.querySelector('input'); i.addEventListener('change', () => ctx.change(st => set(st, i.checked)));
  return n;
}
// items: [{id,label,img}] as a grid of picture buttons
export function tiles(items, cols, get, pick) {
  const n = el(`<div class="tiles" style="--cols:${cols}">${items.map(i => `<button type="button" data-id="${esc(i.id)}"><img src="${esc(i.img)}" alt=""><span>${esc(i.label)}</span></button>`).join('')}</div>`,
    st => n.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === get(st))));
  n.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.id); });
  return n;
}
export function paper(ctx, order, flag) {
  const n = el(`<div class="swatches">${order.map(id => PAPER[id]).map(c => `<button type="button" data-id="${c.id}"><i style="background:${c.hex}"></i><span>${c.label}</span><b class="flag" hidden></b></button>`).join('')}</div>`,
    st => n.querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.id === st.color); const f = flag && flag(st, b.dataset.id), t = b.querySelector('.flag'); t.hidden = !f; t.textContent = f || ''; }));
  n.addEventListener('click', e => { const b = e.target.closest('button'); if (b) ctx.change(st => { st.color = b.dataset.id; }); });
  return n;
}
// Size / X / Y sliders for the movable illustration
export function placement(ctx, move, ...extra) {
  const { lim } = move;
  const row = (k, l, a, b) => `<label for="p-${k}">${l}</label><input type="range" id="p-${k}" data-k="${k}" min="${a}" max="${b}" step="1"><output for="p-${k}"></output>`;
  const n = el(`<div class="place-wrap"><div class="place">${row('s', 'Size', lim.s[0] * 100, lim.s[1] * 100)}${row('dx', 'Left / right', -lim.x, lim.x)}${row('dy', 'Up / down', -lim.y, lim.y)}</div></div>`, st => {
    const p = placeOf(st, move.key(st));
    n.querySelectorAll('input[type=range]').forEach(i => { const v = Math.round(i.dataset.k === 's' ? p.s * 100 : p[i.dataset.k]); i.value = v; i.nextElementSibling.textContent = v + (i.dataset.k === 's' ? '%' : ''); });
    extra.forEach(x => x.sync(st));
  });
  n.querySelector('.place').addEventListener('input', e => ctx.change(st => { const k = move.key(st), f = e.target.dataset.k; st.place[k] = { ...placeOf(st, k), [f]: f === 's' ? e.target.value / 100 : +e.target.value }; }));
  n.addEventListener('focusin', () => ctx.focusFrame(true)); n.addEventListener('focusout', () => ctx.focusFrame(false));
  const r = el('<button type="button" class="btn small">Reset position</button>');
  r.addEventListener('click', () => ctx.change(st => { delete st.place[move.key(st)]; move.onReset && move.onReset(st); }));
  n.append(...extra, r); return n;
}
