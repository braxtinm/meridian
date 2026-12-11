// Meridian — Home dashboard prototype (vanilla JS module; ported to components in Phase 1)
import { createOrb } from './orb.js';

const KEY = 'meridian.proto.v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayKey = () => new Date().toLocaleDateString('en-CA');
const nowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const fmtTime = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const clockNow = () => fmtTime(nowMins());
const money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clamp01 = (n) => Math.max(0, Math.min(1, n));

// ---------- icons ----------
const I = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  pill: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M10.6 3.9a5 5 0 0 1 7.1 7.1l-6.7 6.7a5 5 0 0 1-7.1-7.1z"/><path d="M7.3 7.3l7.1 7.1"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/></svg>',
  pulse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l2.5-6 5 12 2.5-6H21"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="14" rx="3"/><path d="M2.5 10h19M16 15h2"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 6.3L20.5 12l-6.3 2.2L12 20.5l-2.2-6.3L3.5 12l6.3-2.7z"/></svg>',
  face: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-8c-2 0-3-1.5-3-5s1.5-5 3-5z"/></svg>',
  quote: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 18c0-5 1.5-8.5 5-11l1 1.5C9 10.3 8.3 12 8.2 13.5H11V18zm8 0c0-5 1.5-8.5 5-11l1 1.5c-2 1.8-2.7 3.5-2.8 5H19V18z"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A9 9 0 0 1 12 6c5.5 0 9.5 6 9.5 6a16 16 0 0 1-2.8 3.3M6.5 6.6C4 8.3 2.5 12 2.5 12s4 6 9.5 6a9 9 0 0 0 4.3-1.1"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3s5.5 4.5 5.5 10a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.5 1.6-4.5s.4 2.2 2.1 2.7C10 8.4 12 3 12 3z"/></svg>',
  sun: '<path d="M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
};
const WX = {
  clear: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
  partly: '<path d="M8 3.5v1.3M3.5 8H2.2M4.8 4.8l.9.9M11.2 4.8l-.9.9"/><path d="M5.3 10.6A3.2 3.2 0 1 1 10.9 7"/><path d="M8.5 20h9a4 4 0 0 0 .3-8 5.5 5.5 0 0 0-10.4 1.7A3.2 3.2 0 0 0 8.5 20z"/>',
  cloud: '<path d="M7.5 19h10a4.5 4.5 0 0 0 .4-9 6 6 0 0 0-11.5 2A3.5 3.5 0 0 0 7.5 19z"/>',
  rain: '<path d="M7.5 15h10a4.5 4.5 0 0 0 .4-9 6 6 0 0 0-11.5 2A3.5 3.5 0 0 0 7.5 15z"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5"/>',
  snow: '<path d="M7.5 15h10a4.5 4.5 0 0 0 .4-9 6 6 0 0 0-11.5 2A3.5 3.5 0 0 0 7.5 15z"/><path d="M8 19h.01M12 20h.01M16 19h.01"/>',
  storm: '<path d="M7.5 15h10a4.5 4.5 0 0 0 .4-9 6 6 0 0 0-11.5 2A3.5 3.5 0 0 0 7.5 15z"/><path d="M12.5 15.5l-2 3.5h3l-2 3.5"/>',
  fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
};
const wxSvg = (k, cls = 'wx-ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WX[k] || WX.cloud}</svg>`;

// ---------- daily quote (public-domain or properly attributed) ----------
const QUOTES = [
  ['Such as are thy habitual thoughts, such also will be the character of thy mind; for the soul is dyed by the thoughts.', 'Marcus Aurelius, Meditations V.16 (trans. George Long)'],
  ['Nothing, Lucilius, is ours, except time.', 'Seneca, Letters to Lucilius, I (trans. R. M. Gummere)'],
  ['Some things are in our control and others not.', 'Epictetus, Enchiridion 1'],
  ['Beware of little expenses; a small leak will sink a great ship.', 'Benjamin Franklin, The Way to Wealth (1758)'],
  ['Our life is frittered away by detail. … Simplify, simplify.', 'Henry David Thoreau, Walden (1854)'],
  ['Nothing can bring you peace but yourself.', 'Ralph Waldo Emerson, “Self-Reliance” (1841)'],
  ['Early to bed and early to rise, makes a man healthy, wealthy, and wise.', 'Benjamin Franklin, Poor Richard’s Almanack (1735)'],
];

// ---------- state ----------
const LABELS = { next: 'Next up', meds: 'Medications', water: 'Hydration', move: 'Steps & workout', mood: 'Mood & energy', money: 'Spending', habits: 'Habits', quote: 'Daily quote' };

function seed() {
  return {
    v: 1, day: todayKey(), theme: null,
    order: ['next', 'meds', 'water', 'move', 'money', 'habits', 'mood', 'quote'], hidden: {},
    meds: [
      { id: 'm1', name: 'Multivitamin', dose: '1 tablet · with breakfast', at: 480, taken: true, takenAt: '8:04 AM' },
      { id: 'm2', name: 'Vitamin D3', dose: '2,000 IU', at: 750, taken: false },
      { id: 'm3', name: 'Omega-3', dose: '1,000 mg · with lunch', at: 750, taken: false, refill: '6 left — refill soon' },
      { id: 'm4', name: 'Magnesium glycinate', dose: '200 mg', at: 1290, taken: false },
    ],
    water: { oz: 40, goal: 96, log: [] },
    steps: { n: 6420, goal: 10000 },
    workout: { name: 'Pull · Back & biceps', exercises: 6, est: 55, done: false, last: 'Last pull day: deadlift 275 lb × 5 (PR)' },
    habits: [
      { id: 'h1', name: 'Sunscreen', done: true, streak: 23 },
      { id: 'h2', name: 'Brush & floss AM', done: true, streak: 41 },
      { id: 'h3', name: 'Stretch 10 min', done: false, streak: 6 },
      { id: 'h4', name: 'Walk 30 min', done: false, streak: 12 },
      { id: 'h5', name: 'Read 20 pages', done: false, streak: 3 },
      { id: 'h6', name: 'Brush & floss PM', done: false, streak: 40 },
      { id: 'h7', name: '7+ hours sleep', done: true, streak: 9 },
    ],
    mood: null, energy: null,
    money: { daily: 45, monthSpent: 1188.6, monthBudget: 2400, tx: [
      { label: 'Coffee', cat: 'Food', amt: 5.4, t: '8:12 AM' },
      { label: 'Groceries', cat: 'Food', amt: 18, t: '11:40 AM' },
    ] },
    events: [
      { at: 930, day: 0, title: 'Dentist — cleaning', meta: 'Appointment · 45 min', color: 'var(--sky)' },
      { at: 1080, day: 0, title: 'Pull day', meta: 'Workout · ~55 min', color: 'var(--teal)' },
      { at: 1170, day: 0, title: 'Dinner with Sam', meta: 'Personal', color: 'var(--vio)' },
      { at: 540, day: 1, title: 'Phone bill due', meta: 'Bill · $65.00 · autopay off', color: 'var(--amb)' },
    ],
  };
}

let S = load();
let editing = false, sheetView = null, form = {};
const prevTw = {};
const midnightRoll = (s) => {
  // New day: keep history-style values, reset daily ones. Missing a day resets only that habit's streak.
  s.money.monthSpent += s.money.tx.reduce((a, t) => a + t.amt, 0);
  s.money.tx = [];
  s.meds.forEach((m) => { m.taken = false; delete m.takenAt; });
  s.habits.forEach((h) => { if (!h.done) h.streak = 0; h.done = false; });
  s.water.oz = 0; s.water.log = []; s.steps.n = 0; s.workout.done = false; s.mood = null; s.energy = null;
  s.events = s.events.filter((e) => e.day > 0).map((e) => ({ ...e, day: e.day - 1 }));
  s.day = todayKey();
};
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) { if (s.day !== todayKey()) midnightRoll(s); return s; }
  } catch (e) { /* fall through */ }
  return seed();
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Storage is full — export a backup'); } };

// ---------- scoring ----------
function scores() {
  const medsF = S.meds.filter((m) => m.taken).length;
  const habF = S.habits.filter((h) => h.done).length;
  const water = clamp01(S.water.oz / S.water.goal);
  const steps = clamp01(S.steps.n / S.steps.goal);
  const workout = S.workout.done ? 1 : 0;
  const checkin = (S.mood ? 0.5 : 0) + (S.energy ? 0.5 : 0);
  const spent = S.money.tx.reduce((a, t) => a + t.amt, 0);
  const inBudget = spent <= S.money.daily ? 1 : 0;
  const items = [...S.meds.map((m) => +m.taken), ...S.habits.map((h) => +h.done), water, steps, workout, checkin, inBudget];
  const total = items.reduce((a, b) => a + b, 0) / items.length;
  return {
    total, done: items.filter((v) => v >= 1).length, count: items.length,
    body: (water + steps + workout) / 3,
    mind: (habF / S.habits.length + medsF / S.meds.length + checkin) / 3,
    money: clamp01(1 - spent / S.money.daily), spent, left: Math.max(0, S.money.daily - spent),
  };
}

// ---------- hero ----------
let orb = null;
function themeName() { return S.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'); }
function applyTheme() {
  const t = themeName();
  document.documentElement.dataset.theme = t;
  $('#themeIco').innerHTML = t === 'dark' ? I.sun : I.moon;
  $('#themeBtn').setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  orb?.setTheme(t);
}
let shownPct = 0;
function renderHero() {
  const sc = scores();
  const pct = Math.round(sc.total * 100);
  countTo($('#dayPct'), shownPct, pct); shownPct = pct;
  $('#doneCount').textContent = `${sc.done} of ${sc.count}`;
  $('#lgBody').style.width = Math.round(sc.body * 100) + '%';
  $('#lgBodyT').textContent = Math.round(sc.body * 100) + '%';
  $('#lgMind').style.width = Math.round(sc.mind * 100) + '%';
  $('#lgMindT').textContent = Math.round(sc.mind * 100) + '%';
  $('#lgMoney').style.width = Math.round(sc.money * 100) + '%';
  $('#lgMoneyT').textContent = sc.left > 0 ? `${money(sc.left)} left` : `${money(sc.spent - S.money.daily)} over`;
  orb?.setValues({ body: sc.body, mind: sc.mind, money: sc.money, total: sc.total });
}
function countTo(el, from, to) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || from === to) { el.textContent = to + '%'; return; }
  const t0 = performance.now(), d = 700;
  const step = (now) => { const p = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(from + (to - from) * e) + '%'; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function renderHeader() {
  const d = new Date(), h = d.getHours();
  $('#greeting').textContent = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night';
  $('#dateLine').textContent = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

// ---------- weather (Open-Meteo: free, no key) ----------
const WXKEY = 'meridian.wx';
function wxKind(c) { return c === 0 ? 'clear' : c <= 2 ? 'partly' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : c <= 67 || (c >= 80 && c <= 82) ? 'rain' : c <= 77 || c === 85 || c === 86 ? 'snow' : 'storm'; }
const WXTXT = { clear: 'Clear', partly: 'Partly cloudy', cloud: 'Cloudy', fog: 'Fog', rain: 'Rain', snow: 'Snow', storm: 'Thunderstorms' };
const uvLabel = (u) => (u < 3 ? 'Low' : u < 6 ? 'Moderate' : u < 8 ? 'High' : u < 11 ? 'Very high' : 'Extreme');
let wxOpen = false;
function renderWeather() {
  const btn = $('#wxBtn');
  let c; try { c = JSON.parse(localStorage.getItem(WXKEY)); } catch (e) { c = null; }
  if (!c) {
    btn.innerHTML = `${wxSvg('partly')}<div class="wx-meta"><b>Local weather</b><br>Tap to show forecast and UV index for where you are.</div>`;
    btn.setAttribute('aria-label', 'Enable local weather');
    $('#wxHours').hidden = true;
    return;
  }
  const d = c.data, k = wxKind(d.current.weather_code), uv = d.daily.uv_index_max[0];
  const ageMin = Math.round((Date.now() - c.at) / 60000);
  btn.innerHTML = `${wxSvg(k)}<span class="wx-temp num">${Math.round(d.current.temperature_2m)}°</span>
    <div class="wx-meta"><b>${WXTXT[k]}</b> · H ${Math.round(d.daily.temperature_2m_max[0])}° L ${Math.round(d.daily.temperature_2m_min[0])}°<br>
    ${d.daily.precipitation_probability_max[0]}% chance of rain${ageMin > 90 ? ` · updated ${Math.round(ageMin / 60)}h ago` : ''}</div>
    <span class="uv" style="color:${uv >= 6 ? 'var(--rose)' : uv >= 3 ? 'var(--amb)' : 'var(--teal)'}">UV ${Math.round(uv)} · ${uvLabel(uv)}</span>`;
  btn.setAttribute('aria-label', `Weather: ${WXTXT[k]}, ${Math.round(d.current.temperature_2m)} degrees, UV index ${Math.round(uv)}. Show hourly forecast`);
  const nowISO = new Date(); nowISO.setMinutes(0, 0, 0);
  const idx = Math.max(0, d.hourly.time.findIndex((t) => new Date(t) >= nowISO));
  const hours = d.hourly.time.slice(idx, idx + 6).map((t, i) => {
    const hh = new Date(t).getHours();
    return `<div><span>${i === 0 ? 'Now' : ((hh + 11) % 12 + 1) + (hh < 12 ? 'a' : 'p')}</span>${wxSvg(wxKind(d.hourly.weather_code[idx + i]), 'wx-mini')}<b class="num">${Math.round(d.hourly.temperature_2m[idx + i])}°</b></div>`;
  }).join('');
  $('#wxHours').innerHTML = hours;
  $('#wxHours').querySelectorAll('.wx-mini').forEach((s) => { s.style.width = '18px'; s.style.height = '18px'; });
  $('#wxHours').hidden = !wxOpen;
  btn.setAttribute('aria-expanded', String(wxOpen));
  if (ageMin > 30 && navigator.onLine) fetchWeather(c.lat, c.lon);
}
async function fetchWeather(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=temperature_2m,weather_code&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max&temperature_unit=fahrenheit&timezone=auto&forecast_days=2`;
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    localStorage.setItem(WXKEY, JSON.stringify({ at: Date.now(), lat, lon, data: await r.json() }));
    renderWeather();
  } catch (e) { toast('Weather is unavailable offline — showing your last forecast'); }
}
function onWeatherTap() {
  if (localStorage.getItem(WXKEY)) { wxOpen = !wxOpen; renderWeather(); return; }
  if (!navigator.geolocation) { toast('Location is not available on this device'); return; }
  toast('Getting your local forecast…');
  navigator.geolocation.getCurrentPosition(
    (p) => fetchWeather(p.coords.latitude, p.coords.longitude),
    () => toast('Location permission was declined — weather stays off'),
    { maximumAge: 3600000, timeout: 10000 });
}

// ---------- widgets ----------
function medStatus(m) {
  const n = nowMins();
  if (m.taken) return { txt: `Taken ${m.takenAt}`, c: 'var(--teal)' };
  if (n >= m.at + 120) return { txt: `Missed ${fmtTime(m.at)}`, c: 'var(--rose)' };
  if (n >= m.at - 60) return { txt: `Due ${fmtTime(m.at)}`, c: 'var(--amb)' };
  return { txt: fmtTime(m.at), c: 'var(--mut)' };
}
const W = {
  next() {
    const n = nowMins();
    const medGroups = {};
    S.meds.filter((m) => !m.taken && m.at >= n - 120).forEach((m) => { (medGroups[m.at] ||= []).push(m.name); });
    const items = [
      ...Object.entries(medGroups).map(([at, names]) => ({ at: +at, day: 0, title: names.join(' + '), meta: 'Medication reminder', color: 'var(--teal)' })),
      ...S.events.filter((e) => e.day > 0 || e.at >= n - 30),
    ].sort((a, b) => a.day * 1440 + a.at - (b.day * 1440 + b.at)).slice(0, 4);
    const rows = items.map((e) => `<div class="tl-item"><div class="tl-time">${fmtTime(e.at)}${e.day ? '<small>Tomorrow</small>' : ''}</div>
      <div class="tl-bar" style="background:${e.color}"></div><div class="tl-body"><b>${esc(e.title)}</b><span>${esc(e.meta)}</span></div></div>`).join('');
    return head(I.cal, 'var(--sky)', 'Next up', 'Calendar', 'tab:calendar') +
      `<div class="tl">${rows || '<p class="sub" style="margin:0">Nothing else scheduled today.</p>'}</div>`;
  },
  meds() {
    const rows = S.meds.map((m) => { const st = medStatus(m);
      return `<button class="list-row press ${m.taken ? 'on' : ''}" data-act="med" data-id="${m.id}" aria-pressed="${m.taken}" aria-label="${m.taken ? 'Undo ' + esc(m.name) : 'Mark ' + esc(m.name) + ' taken'}">
        <span class="chk">${I.check}</span><span class="grow"><b>${esc(m.name)}</b><span class="sub">${esc(m.dose)}${m.refill ? ` · <span style="color:var(--amb)">${esc(m.refill)}</span>` : ''}</span></span>
        <span class="st" style="color:${st.c}">${st.txt}</span></button>`; }).join('');
    const taken = S.meds.filter((m) => m.taken).length;
    return head(I.pill, 'var(--teal)', 'Medications', `${taken}/${S.meds.length} taken`, null) + `<div>${rows}</div>`;
  },
  water() {
    const p = clamp01(S.water.oz / S.water.goal) * 100;
    return head(I.drop, 'var(--sky)', 'Hydration', 'Custom', 'sheet:water') + `<div class="water">
      <div class="vessel" aria-hidden="true"><div class="lvl" data-tw="water" data-prop="h" data-to="${p}">
        <svg class="wave" viewBox="0 0 200 12" preserveAspectRatio="none"><path fill="currentColor" d="M0 6 Q12.5 0 25 6 T50 6 T75 6 T100 6 T125 6 T150 6 T175 6 T200 6 V12 H0z"/></svg></div></div>
      <div style="flex:1;min-width:0">
        <div class="big num">${S.water.oz}<span class="sub" style="font-size:15px;font-family:var(--font)"> / ${S.water.goal} oz</span></div>
        <div class="sub" style="margin:4px 0 12px">${S.water.oz >= S.water.goal ? 'Goal reached — nicely done.' : `${S.water.goal - S.water.oz} oz to go · ${Math.round(p)}%`}</div>
        <div class="chips"><button class="chip press" data-act="water" data-arg="8">+8 oz</button><button class="chip press" data-act="water" data-arg="16">+16</button><button class="chip press" data-act="water" data-arg="24">+24</button></div>
        ${S.water.log.length ? '<button class="ghost" data-act="waterUndo">Undo last</button>' : ''}
      </div></div>`;
  },
  move() {
    const C = 2 * Math.PI * 30, p = clamp01(S.steps.n / S.steps.goal);
    return `<div class="row2" style="margin:-16px;gap:0">
      <div style="padding:16px;border-right:1px solid var(--line)">
        <div class="w-title" style="margin-bottom:10px"><span style="color:var(--teal)">${I.pulse}</span>Steps</div>
        <div style="position:relative;width:72px;height:72px;margin-bottom:8px">
          <svg class="ring" viewBox="0 0 72 72" aria-hidden="true"><circle class="rt" cx="36" cy="36" r="30"/><circle class="rf" cx="36" cy="36" r="30" stroke="var(--teal)" stroke-dasharray="${C.toFixed(1)}" data-tw="steps" data-prop="so" data-from="${C.toFixed(1)}" data-to="${(C * (1 - p)).toFixed(1)}"/></svg>
          <span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:15px;font-weight:600">${Math.round(p * 100)}%</span></div>
        <div class="mini-big num">${S.steps.n.toLocaleString()}</div><div class="sub">of ${S.steps.goal.toLocaleString()} steps</div>
        <button class="btn soft press" style="margin-top:10px;width:100%" data-act="sheet" data-arg="steps">Update</button>
      </div>
      <div style="padding:16px;display:flex;flex-direction:column">
        <div class="w-title" style="margin-bottom:10px"><span style="color:var(--teal)">${I.dumbbell}</span>Workout</div>
        <div style="font-size:15px;font-weight:600;line-height:1.3">${esc(S.workout.name)}</div>
        <div class="sub" style="margin:4px 0 8px">${S.workout.exercises} exercises · ~${S.workout.est} min</div>
        <div class="sub mut" style="font-size:12px;flex:1">${esc(S.workout.last)}</div>
        <button class="btn ${S.workout.done ? 'soft' : 'primary'} press" style="margin-top:10px;width:100%" data-act="workout">${S.workout.done ? I.check + ' Done' : 'Start'}</button>
      </div></div>`;
  },
  money() {
    const sc = scores(), p = clamp01(sc.spent / S.money.daily) * 100, mp = clamp01(S.money.monthSpent / S.money.monthBudget);
    const tx = S.money.tx.slice(-3).reverse().map((t) => `<div class="tx"><span>${esc(t.label)} <span class="mut" style="font-size:12px">· ${t.t}</span></span><span>${money(t.amt)}</span></div>`).join('');
    return head(I.wallet, 'var(--amb)', 'Spending today', 'Finances', 'tab:money') + `
      <div class="spend"><div><div class="big num">${money(sc.spent)}</div><div class="sub" style="margin-top:4px">of ${money(S.money.daily)} daily budget</div></div>
      <button class="btn primary press" data-act="sheet" data-arg="expense">+ Expense</button></div>
      <div class="bar"><div class="fill" style="background:${sc.spent > S.money.daily ? 'var(--rose)' : 'var(--amb)'}" data-tw="spend" data-prop="w" data-to="${p}"></div></div>
      <div class="sub" style="margin-bottom:8px">December: ${money(S.money.monthSpent + sc.spent)} of ${money(S.money.monthBudget)} · ${Math.round(mp * 100)}% used</div>${tx}`;
  },
  habits() {
    const done = S.habits.filter((h) => h.done).length;
    const cells = S.habits.map((h) => `<button class="hab press ${h.done ? 'on' : ''}" data-act="habit" data-id="${h.id}" aria-pressed="${h.done}">
      <span class="chk">${I.check}</span><span><b>${esc(h.name)}</b><small>${h.streak ? `${h.streak}-day streak` : 'Start a streak'}</small></span></button>`).join('');
    return head(I.flame, 'var(--vio)', 'Habits', `${done}/${S.habits.length} today`, null) + `<div class="hab-grid">${cells}</div>`;
  },
  mood() {
    const mouths = ['M8 16.5q4-3.5 8 0', 'M8 16q4-1.8 8 0', 'M8.5 15.5h7', 'M8 15q4 2.2 8 0', 'M7.5 14.5q4.5 4.5 9 0'];
    const names = ['Low', 'Meh', 'Okay', 'Good', 'Great'];
    const faces = names.map((n, i) => `<button class="face press ${S.mood === i + 1 ? 'sel' : ''}" data-act="mood" data-arg="${i + 1}" aria-pressed="${S.mood === i + 1}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9 10h.01M15 10h.01"/><path d="${mouths[i]}"/></svg>${n}</button>`).join('');
    const seg = [1, 2, 3, 4, 5].map((v) => `<button class="press ${S.energy >= v ? 'on' : ''}" data-act="energy" data-arg="${v}" aria-label="Energy ${v} of 5" aria-pressed="${S.energy === v}"></button>`).join('');
    return head(I.face, 'var(--vio)', 'Mood & energy', S.mood && S.energy ? 'Logged' : 'Check in', null) +
      `<div class="faces" role="group" aria-label="Mood">${faces}</div>
       <div class="seg-l"><span>Energy</span><span>${S.energy ? ['Drained', 'Low', 'Steady', 'High', 'Charged'][S.energy - 1] : 'Tap a level'}</span></div>
       <div class="seg" role="group" aria-label="Energy">${seg}</div>`;
  },
  quote() {
    const day = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    const [q, src] = QUOTES[day % QUOTES.length];
    return `<div style="color:var(--amb);width:26px;height:26px;margin-bottom:6px">${I.quote}</div><p class="quote">${q}</p><div class="quote-src">${src}</div>`;
  },
};
function head(icon, color, title, link, act) {
  const right = act ? `<button class="w-link" data-act="${act.split(':')[0]}" data-arg="${act.split(':')[1]}">${link}</button>` : `<span class="sub" style="font-weight:600">${link}</span>`;
  return `<div class="w-head"><div class="w-title"><span style="color:${color}">${icon}</span>${title}</div>${right}</div>`;
}

let firstPaint = true;
function renderWidgets() {
  const ids = S.order.filter((id) => editing || !S.hidden[id]);
  $('#widgets').innerHTML = ids.map((id, i) => {
    const hidden = !!S.hidden[id];
    const ctl = editing ? `<div class="ctl"><span class="name">${LABELS[id]}</span>
      <button data-act="moveUp" data-id="${id}" aria-label="Move ${LABELS[id]} up">${I.up}</button>
      <button data-act="moveDown" data-id="${id}" aria-label="Move ${LABELS[id]} down">${I.down}</button>
      <button data-act="hide" data-id="${id}" aria-label="${hidden ? 'Show' : 'Hide'} ${LABELS[id]}">${hidden ? I.eyeOff : I.eye}</button></div>` : '';
    return `<section class="w g ${firstPaint ? 'rise' : ''} ${hidden ? 'is-hidden' : ''}" style="animation-delay:${i * 60}ms" aria-label="${LABELS[id]}">${ctl}<div class="body">${W[id]()}</div></section>`;
  }).join('');
  firstPaint = false;
  tween($('#widgets'));
}
// Keeps progress animations smooth across re-renders: start each bar where it was last time.
function tween(root) {
  const els = [...root.querySelectorAll('[data-tw]')];
  const set = (el, v) => { const p = el.dataset.prop; if (p === 'w') el.style.width = v + '%'; else if (p === 'h') el.style.height = v + '%'; else el.style.strokeDashoffset = v; };
  els.forEach((el) => set(el, prevTw[el.dataset.tw] ?? (el.dataset.prop === 'so' ? el.dataset.from : 0)));
  requestAnimationFrame(() => requestAnimationFrame(() => els.forEach((el) => { set(el, el.dataset.to); prevTw[el.dataset.tw] = el.dataset.to; })));
}

function render() { renderHero(); renderWidgets(); save(); }

// ---------- sheet ----------
const QA = [
  ['water', 'Water', I.drop, 'var(--sky)'], ['food', 'Food', I.food, 'var(--amb)'], ['expense', 'Expense', I.wallet, 'var(--amb)'], ['meds', 'Medication', I.pill, 'var(--teal)'],
  ['workout', 'Workout', I.dumbbell, 'var(--teal)'], ['habits', 'Habit', I.flame, 'var(--vio)'], ['event', 'Event', I.cal, 'var(--sky)'], ['steps', 'Steps', I.pulse, 'var(--teal)'],
];
const PHASE = {
  food: ['Food', 'The nutrition logger — saved meals, macros, a free food database and barcode scanning — is built in Phase 3. This prototype covers the Home screen.'],
  workout: ['Workout session', 'The live workout logger — sets, reps and weight with your previous numbers shown, rest timers, PRs and a session summary — is built in Phase 2. Tapping Start on the dashboard marks today’s workout done for now.'],
  event: ['New event', 'The calendar — day, week and month views, recurring events, categories and .ics import from Apple Calendar — is built in Phase 4.'],
  health: ['Health & Fitness', 'Workouts, exercise library, PRs, body weight, nutrition, hydration (with the 3D water glass), sleep, and mood all live here. Built in Phases 2–3.'],
  calendar: ['Calendar', 'Day, week and month views with color-coded categories, recurring events, birthdays, deadlines and reminders. Built in Phase 4.'],
  money: ['Finances', 'Income, expenses, budgets, bills, subscriptions, debts, savings goals, balances and net worth — all entered manually. Built in Phase 4.'],
  you: ['Profile & Progress', 'Goals and milestones, levels and achievements, daily review, weekly–yearly reports, insights, settings and backups. Built in Phase 5.'],
};
function sheetHTML() {
  const v = sheetView;
  if (v === 'menu') return `<h2 id="sheetTitle">Quick add</h2><div class="qa">${QA.map(([k, n, ic, c]) => `<button class="press" data-act="sheet" data-arg="${k}"><span class="ic" style="color:${c};background:var(--gl)">${ic}</span>${n}</button>`).join('')}</div>`;
  if (v === 'water') return `<h2 id="sheetTitle">Log water</h2><div class="chips" style="margin-bottom:16px">${[8, 12, 16, 20, 24, 32].map((n) => `<button class="chip press" data-act="water" data-arg="${n}" data-close="1">${n} oz</button>`).join('')}</div>
    <form id="f-water"><div class="field"><label for="wOz">Custom amount (oz)</label><input id="wOz" inputmode="decimal" pattern="[0-9]*" placeholder="e.g. 10" autocomplete="off"></div>
    <div class="field"><label for="wGoal">Daily goal (oz)</label><input id="wGoal" inputmode="numeric" value="${S.water.goal}"></div>
    <div class="sheet-actions"><button type="button" class="btn soft" data-act="closeSheet">Cancel</button><button class="btn primary">Save</button></div></form>`;
  if (v === 'expense') {
    const cats = ['Food', 'Transport', 'Shopping', 'Bills', 'Health', 'Fun', 'Other'];
    return `<h2 id="sheetTitle">Add expense</h2><form id="f-exp"><div class="field amount"><label for="eAmt" class="sr">Amount</label><input id="eAmt" inputmode="decimal" placeholder="$0.00" autocomplete="off" required></div>
      <div class="chips" style="margin-bottom:14px" role="group" aria-label="Category">${cats.map((c) => `<button type="button" class="chip press ${form.cat === c ? 'sel' : ''}" data-act="cat" data-arg="${c}" aria-pressed="${form.cat === c}">${c}</button>`).join('')}</div>
      <div class="field"><label for="eNote">What was it? (optional)</label><input id="eNote" maxlength="60" placeholder="${form.cat}" autocomplete="off"></div>
      <div class="sheet-actions"><button type="button" class="btn soft" data-act="closeSheet">Cancel</button><button class="btn primary">Save expense</button></div></form>`;
  }
  if (v === 'steps') return `<h2 id="sheetTitle">Update steps</h2><form id="f-steps"><div class="field amount"><label for="sN">Steps so far today</label><input id="sN" inputmode="numeric" value="${S.steps.n}"></div>
    <p class="note">Enter the number from your phone or watch. Meridian stores it on this device only.</p>
    <div class="sheet-actions"><button type="button" class="btn soft" data-act="closeSheet">Cancel</button><button class="btn primary">Save</button></div></form>`;
  if (v === 'meds') return `<h2 id="sheetTitle">Medications</h2>${S.meds.map((m) => `<button class="list-row press ${m.taken ? 'on' : ''}" data-act="med" data-id="${m.id}" aria-pressed="${m.taken}"><span class="chk">${I.check}</span><span class="grow"><b>${esc(m.name)}</b><span class="sub">${esc(m.dose)}</span></span><span class="st" style="color:${medStatus(m).c}">${medStatus(m).txt}</span></button>`).join('')}`;
  if (v === 'habits') return `<h2 id="sheetTitle">Habits</h2><div class="hab-grid">${S.habits.map((h) => `<button class="hab press ${h.done ? 'on' : ''}" data-act="habit" data-id="${h.id}" aria-pressed="${h.done}"><span class="chk">${I.check}</span><span><b>${esc(h.name)}</b><small>${h.streak}-day streak</small></span></button>`).join('')}</div>`;
  const [t, txt] = PHASE[v] || ['', ''];
  return `<h2 id="sheetTitle">${t}</h2><p class="note">${txt}</p><div class="sheet-actions" style="margin-top:14px"><button class="btn soft" data-act="closeSheet">Close</button></div>`;
}
let lastFocus = null;
function openSheet(v) {
  if (!sheetView) lastFocus = document.activeElement;
  sheetView = v; if (v === 'expense') form = { cat: form.cat || 'Food' };
  $('#sheetBody').innerHTML = sheetHTML();
  $('#sheet').classList.add('open'); $('#scrim').classList.add('open');
  $('#sheet').setAttribute('aria-hidden', 'false'); $('#fab').setAttribute('aria-expanded', 'true');
  const f = $('#sheet input, #sheet button'); setTimeout(() => f?.focus({ preventScroll: true }), 50);
}
function closeSheet() {
  sheetView = null;
  $('#sheet').classList.remove('open'); $('#scrim').classList.remove('open');
  $('#sheet').setAttribute('aria-hidden', 'true'); $('#fab').setAttribute('aria-expanded', 'false');
  lastFocus?.focus?.({ preventScroll: true });
}
const refreshSheet = () => { if (sheetView) $('#sheetBody').innerHTML = sheetHTML(); };

// ---------- toast ----------
let tt = 0;
function toast(msg, undo) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button id="toastUndo">Undo</button>' : ''}`;
  if (undo) $('#toastUndo').onclick = () => { undo(); el.classList.remove('show'); };
  el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 3200);
}

// ---------- actions ----------
const act = {
  med(id) { const m = S.meds.find((x) => x.id === id); m.taken = !m.taken; m.takenAt = m.taken ? clockNow() : undefined; if (m.taken) toast(`${m.name} marked taken`, () => { m.taken = false; render(); refreshSheet(); }); },
  habit(id) { const h = S.habits.find((x) => x.id === id); h.done = !h.done; h.streak = Math.max(0, h.streak + (h.done ? 1 : -1)); },
  water(n, el) { n = +n; S.water.oz += n; S.water.log.push(n); toast(`+${n} oz water`); if (el?.dataset.close) closeSheet(); },
  waterUndo() { S.water.oz = Math.max(0, S.water.oz - (S.water.log.pop() || 0)); },
  workout() { S.workout.done = !S.workout.done; if (S.workout.done) toast('Workout logged — nice work'); },
  mood(v) { S.mood = S.mood === +v ? null : +v; },
  energy(v) { S.energy = S.energy === +v ? null : +v; },
  sheet(v) { openSheet(v); return 'nr'; },
  tab(v) { openSheet(v); return 'nr'; },
  closeSheet() { closeSheet(); return 'nr'; },
  cat(c) { form.cat = c; const note = $('#eNote')?.value, amt = $('#eAmt')?.value; refreshSheet(); $('#eNote').value = note || ''; $('#eAmt').value = amt || ''; return 'nr'; },
  moveUp(id) { const i = S.order.indexOf(id); if (i > 0) [S.order[i - 1], S.order[i]] = [S.order[i], S.order[i - 1]]; },
  moveDown(id) { const i = S.order.indexOf(id); if (i < S.order.length - 1) [S.order[i + 1], S.order[i]] = [S.order[i], S.order[i + 1]]; },
  hide(id) { S.hidden[id] = !S.hidden[id]; },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = act[el.dataset.act]; if (!fn) return;
  const r = fn(el.dataset.id ?? el.dataset.arg, el);
  if (r !== 'nr') { render(); refreshSheet(); }
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const id = e.target.id;
  if (id === 'f-exp') {
    const amt = parseFloat(($('#eAmt').value || '').replace(/[^0-9.]/g, ''));
    if (!(amt > 0)) { toast('Enter an amount'); $('#eAmt').focus(); return; }
    const label = $('#eNote').value.trim() || form.cat;
    S.money.tx.push({ label, cat: form.cat, amt: Math.round(amt * 100) / 100, t: clockNow() });
    toast(`${money(amt)} · ${label} added`, () => { S.money.tx.pop(); render(); });
  } else if (id === 'f-water') {
    const oz = parseFloat($('#wOz').value), goal = parseInt($('#wGoal').value, 10);
    if (goal >= 16 && goal <= 300) S.water.goal = goal;
    if (oz > 0) { S.water.oz += oz; S.water.log.push(oz); toast(`+${oz} oz water`); }
  } else if (id === 'f-steps') {
    const n = parseInt(($('#sN').value || '').replace(/\D/g, ''), 10);
    if (n >= 0) S.steps.n = n;
  }
  closeSheet(); render();
});
$('#fab').onclick = () => (sheetView ? closeSheet() : openSheet('menu'));
$('#scrim').onclick = closeSheet;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetView) closeSheet(); });
$('#themeBtn').onclick = () => { S.theme = themeName() === 'dark' ? 'light' : 'dark'; applyTheme(); save(); };
$('#editBtn').onclick = () => { editing = !editing; $('#editBar').hidden = !editing; renderWidgets(); };
$('#editDone').onclick = () => { editing = false; $('#editBar').hidden = true; renderWidgets(); save(); };
$('#wxBtn').onclick = onWeatherTap;
let resetArmed = 0;
$('#resetBtn').onclick = (e) => {
  const b = e.currentTarget;
  if (!resetArmed) { b.textContent = 'Tap again to reset everything'; resetArmed = setTimeout(() => { resetArmed = 0; b.textContent = 'Reset prototype data'; }, 4000); return; }
  clearTimeout(resetArmed); resetArmed = 0; b.textContent = 'Reset prototype data';
  S = seed(); firstPaint = true; applyTheme(); render(); toast('Prototype reset to sample data');
};
document.querySelectorAll('.tab').forEach((t) => { t.onclick = () => { if (t.dataset.tab !== 'home') openSheet(t.dataset.tab); }; });
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (!S.theme) applyTheme(); });

// minute tick: greeting, due/missed states and the day roll-over stay current while the app is open
setInterval(() => { if (S.day !== todayKey()) { midnightRoll(S); render(); } else if (!sheetView) renderWidgets(); renderHeader(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (S.day !== todayKey()) midnightRoll(S); renderHeader(); render(); renderWeather(); } });

// ---------- boot ----------
renderHeader();
applyTheme();
try { orb = createOrb($('#orb'), themeName()); } catch (e) { orb = null; }
render();
renderWeather();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
