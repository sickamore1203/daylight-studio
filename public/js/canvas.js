// Shared canvas helpers and design tokens.
export const PAPER = {
  mustard: { id: 'mustard', label: 'Mustard', hex: '#FFB81C' },
  pacific: { id: 'pacific', label: 'Pacific', hex: '#00AFAA' },
  camo: { id: 'camo', label: 'Camo', hex: '#7C9184' },
  coral200: { id: 'coral200', label: 'Coral 200', hex: '#FF99B1' }
};
export const BRAND = { coral: '#FF3263', vellum: '#FBF6DD', parch: '#FFFEF2', coralDeep: '#C61B48' };
export const hexOf = (id, fallback = 'mustard') => (PAPER[id] || PAPER[fallback]).hex;

export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
export const ls = (ctx, px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; };
export const capH = ctx => ctx.measureText('H').actualBoundingBoxAscent;
export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
export function cssBaseline(ctx, top, lh, sample) {
  const m = ctx.measureText(sample);
  const a = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent, d = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent;
  return top + (lh - (a + d)) / 2 + a;
}
export function resetCtx(ctx, S) { ctx.setTransform(S, 0, 0, S, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ls(ctx, 0); ctx.filter = 'none'; ctx.textBaseline = 'alphabetic'; }

// Pill label (Onest SemiBold 23.143 / 30.857, +8% tracking, uppercase), shared by the blog cover and the threat post
export function pill(ctx, text, x, y, maxW) {
  const t = (text || '').trim().toUpperCase(); if (!t) return;
  let fs = 23.143; const set = s => { ctx.font = `600 ${s}px 'Onest',sans-serif`; ls(ctx, 0.08 * s); };
  const pad = 2 * (23.143 + 1.929);
  set(fs); while (ctx.measureText(t).width + pad > maxW && fs > 12) { fs -= .5; set(fs); }
  const w = ctx.measureText(t).width + pad, h = 54.143;
  rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = BRAND.vellum; ctx.fill();
  rr(ctx, x + .9645, y + .9645, w - 1.929, h - 1.929, (h - 1.929) / 2); ctx.lineWidth = 1.929; ctx.strokeStyle = BRAND.coralDeep; ctx.stroke();
  ctx.fillStyle = BRAND.coralDeep; ctx.fillText(t, x + 1.929 + 23.143, cssBaseline(ctx, y + 1.929 + 9.643, 30.857, t));
}

const cache = {};
export const load = src => cache[src] || (cache[src] = new Promise((res, rej) => {
  const i = new Image(); i.onload = () => res(i); i.onerror = () => { delete cache[src]; rej(new Error(src)); }; i.src = src;
}));
export const loadAll = async map => Object.fromEntries(await Promise.all(Object.entries(map).map(async ([k, src]) => [k, await load(src)])));
export const loadFonts = list => Promise.all(list.map(f => document.fonts.load(f, 'INSIGHTS pipeline CVE-2026 Location').catch(() => {})));

// Visible (non-transparent) bounds of an image, as fractions of its size
export const FULL = { l: 0, t: 0, r: 1, b: 1 };
export function alphaBox(img) {
  try {
    const w = 200, h = Math.max(1, Math.round(200 * (img.naturalHeight || img.height) / (img.naturalWidth || img.width)));
    const x = mk(w, h).getContext('2d'); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data; let l = w, t = h, r = -1, b = -1;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 16) { if (i < l) l = i; if (i > r) r = i; if (y < t) t = y; if (y > b) b = y; }
    return r < 0 ? FULL : { l: l / w, t: t / h, r: (r + 1) / w, b: (b + 1) / h };
  } catch (e) { return FULL; }
}
export const placeOf = (st, k) => { const p = (st.place || {})[k]; return { dx: +(p && p.dx) || 0, dy: +(p && p.dy) || 0, s: +(p && p.s) || 1 }; };
