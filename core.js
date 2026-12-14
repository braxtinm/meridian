// Shared state handle, registries and helpers used by every section module.
export const store = { S: null };          // live app state (app.js keeps it in sync)
export const api = {};                      // render, save, toast, openSheet, closeSheet, refreshSheet, armed, form, I …
export const SHEETS = {};                   // sheet views by name → () => html
export const ACTS = {};                     // click actions by name → (arg, el) => 'nr' | undefined
export const SUBMITS = {};                  // form submit handlers by form id → (form) => next sheet | undefined
export const PAGES = {};                    // tab pages by name → () => html
export const CARDS = {};                    // extra Home cards by id → () => html
export const NORMS = [];                    // state fixers run on load/new state: (s) => void (must be idempotent)

export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Math.random().toString(36).slice(2, 9);
export const clamp01 = (n) => Math.max(0, Math.min(1, n || 0));
export const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export const sum = (a) => a.reduce((x, y) => x + (+y || 0), 0);
export const money = (n) => (n < 0 ? '−' : '') + '$' + Math.abs(+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money0 = (n) => (n < 0 ? '−' : '') + '$' + Math.round(Math.abs(+n || 0)).toLocaleString('en-US');
export const num = (v) => parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, ''));

// dates are local "YYYY-MM-DD" strings
export const dkey = (d = new Date()) => d.toLocaleDateString('en-CA');
export const parseD = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = parseD(k); d.setDate(d.getDate() + n); return dkey(d); };
export const today = () => dkey();
export const fmtD = (k, o = { month: 'short', day: 'numeric' }) => parseD(k).toLocaleDateString('en-US', o);
export const fmtTime = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fromHHMM = (s) => { const [h, m] = String(s || '').split(':').map(Number); return Number.isFinite(h) ? h * 60 + (m || 0) : null; };
export const nowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const lastNDays = (n, end = today()) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
export const weekStart = (k = today()) => addDays(k, -parseD(k).getDay());

// recurring events: none | daily | weekly | monthly | yearly
export function occursOn(e, k) {
  if (!e.date || k < e.date) return false;
  if (e.until && k > e.until) return false;
  const a = parseD(e.date), b = parseD(k);
  switch (e.repeat) {
    case 'daily': return true;
    case 'weekly': return a.getDay() === b.getDay();
    case 'monthly': return a.getDate() === b.getDate();
    case 'yearly': return a.getDate() === b.getDate() && a.getMonth() === b.getMonth();
    default: return e.date === k;
  }
}

// ---------- small UI builders ----------
export const seg = (act, items, sel) => `<div class="segc" role="tablist">${items.map(([k, n]) => `<button class="press ${sel === k ? 'sel' : ''}" role="tab" aria-selected="${sel === k}" data-act="${act}" data-arg="${k}">${n}</button>`).join('')}</div>`;
export const card = (inner, cls = '') => `<section class="w g ${cls}">${inner}</section>`;
export const chead = (title, right = '') => `<div class="w-head"><div class="w-title">${title}</div>${right}</div>`;
export const linkBtn = (label, act, arg = '', id = '') => `<button class="w-link" data-act="${act}" data-arg="${esc(arg)}"${id ? ` data-id="${esc(id)}"` : ''}>${label}</button>`;
export const emptyState = (txt, act, arg, label) => `<div class="empty"><p class="sub">${txt}</p>${act ? `<button class="btn soft press" data-act="${act}" data-arg="${esc(arg)}">${label}</button>` : ''}</div>`;
export const bar = (p, color, h = 8) => `<div class="bar" style="height:${h}px"><div class="fill" style="width:${Math.round(clamp01(p) * 100)}%;background:${color}"></div></div>`;
export const stat = (big, small, color = '') => `<div class="stat"><b class="num"${color ? ` style="color:${color}"` : ''}>${big}</b><span>${small}</span></div>`;
export const field = (id, label, attrs = '', val = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" ${attrs} value="${esc(val)}"></div>`;
export const chips = (act, items, sel, multi = false) => `<div class="chips" role="group">${items.map(([k, n]) => { const on = multi ? sel.includes(k) : sel === k; return `<button type="button" class="chip press ${on ? 'sel' : ''}" data-act="${act}" data-arg="${esc(k)}" aria-pressed="${on}">${n}</button>`; }).join('')}</div>`;
export const pageHead = (title, sub, right = '') => `<header class="top pg-top"><div class="hello"><div class="eyebrow">${sub}</div><h1>${title}</h1></div>${right}</header>`;

// ---------- charts (SVG, theme-aware) ----------
export function lineChart(vals, { h = 120, color = 'var(--teal)', labels = [], fmt = (v) => v, goal = null } = {}) {
  const pts = vals.map((v, i) => [i, v]).filter(([, v]) => v != null && !isNaN(v));
  if (pts.length < 2) return `<p class="sub chart-empty">Log at least two days to see a trend.</p>`;
  const W = 320, H = h, pad = 18;
  const ys = pts.map(([, v]) => v).concat(goal != null ? [goal] : []);
  let lo = Math.min(...ys), hi = Math.max(...ys); if (hi === lo) { hi += 1; lo -= 1; }
  const x = (i) => pad + (i / Math.max(1, vals.length - 1)) * (W - pad * 2), y = (v) => H - pad - ((v - lo) / (hi - lo)) * (H - pad * 2);
  const d = pts.map(([i, v], j) => `${j ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return `<svg class="chart" viewBox="0 0 ${W} ${H + 14}" role="img" aria-label="Trend chart">
    ${goal != null ? `<line x1="${pad}" x2="${W - pad}" y1="${y(goal)}" y2="${y(goal)}" stroke="var(--mut)" stroke-dasharray="4 4" stroke-width="1"/>` : ''}
    <path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${pts.map(([i, v]) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.6" fill="${color}"/>`).join('')}
    <text x="${x(last[0]).toFixed(1)}" y="${(y(last[1]) - 8).toFixed(1)}" text-anchor="end" class="ch-t">${fmt(last[1])}</text>
    ${labels.length ? `<text x="${pad}" y="${H + 10}" class="ch-l">${labels[0]}</text><text x="${W - pad}" y="${H + 10}" text-anchor="end" class="ch-l">${labels[labels.length - 1]}</text>` : ''}
  </svg>`;
}
export function barChart(vals, labels, { h = 110, color = 'var(--amb)', fmt = (v) => v, goal = null } = {}) {
  const W = 320, H = h, n = vals.length, gap = n > 14 ? 2 : 6, bw = (W - gap * (n - 1)) / n;
  const hi = Math.max(1, ...vals.map((v) => v || 0), goal || 0);
  const bars = vals.map((v, i) => { const bh = ((v || 0) / hi) * (H - 18); return `<rect x="${(i * (bw + gap)).toFixed(1)}" y="${(H - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(bh, v ? 2 : 0).toFixed(1)}" rx="${Math.min(5, bw / 2).toFixed(1)}" fill="${color}" opacity="${v ? 1 : 0.25}"><title>${labels[i]}: ${fmt(v || 0)}</title></rect>`; }).join('');
  const every = n > 14 ? Math.ceil(n / 6) : 1;
  const lab = labels.map((l, i) => (i % every ? '' : `<text x="${(i * (bw + gap) + bw / 2).toFixed(1)}" y="${H + 13}" text-anchor="middle" class="ch-l">${l}</text>`)).join('');
  const gl = goal ? `<line x1="0" x2="${W}" y1="${(H - (goal / hi) * (H - 18)).toFixed(1)}" y2="${(H - (goal / hi) * (H - 18)).toFixed(1)}" stroke="var(--mut)" stroke-dasharray="4 4"/>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H + 16}" role="img" aria-label="Bar chart">${gl}${bars}${lab}</svg>`;
}
// medications scheduled on a date (no days set = every day)
export const medsOn = (s, k) => s.meds.filter((m) => !m.days?.length || m.days.includes(parseD(k).getDay()));
// optional features the user can switch off in Settings → Features
export const on = (k) => !store.S?.off?.[k];
export const dayLetter = (k) => 'SMTWTFS'[parseD(k).getDay()];
