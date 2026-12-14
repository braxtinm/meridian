// Meridian — Home dashboard (vanilla JS module). Data lives only on this device (localStorage).

import { store, api, SHEETS, ACTS, SUBMITS, PAGES, CARDS, NORMS, occursOn, medsOn } from './core.js';
import './health.js';
import './calendar.js';
import './money.js';
import './progress.js';
import './extras.js';

const KEY = 'meridian.proto.v1'; // storage key kept from the prototype so existing data carries over
const PREV = 'meridian.prev', RESCUE = 'meridian.rescue', SNAPS = 'meridian.snaps'; // + weekly automatic copies // automatic copy of yesterday / data that failed to open
let loadFailed = false;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayKey = () => new Date().toLocaleDateString('en-CA');
const tomorrowKey = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toLocaleDateString('en-CA'); };
const nowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const fmtTime = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fromHHMM = (s) => { const [h, m] = String(s || '').split(':').map(Number); return Number.isFinite(h) ? h * 60 + (m || 0) : null; };
const clockNow = () => fmtTime(nowMins());
const money = (n) => '$' + (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const uid = () => Math.random().toString(36).slice(2, 9);
const OZ = 29.5735;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

// ---------- icons ----------
const I = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  pill: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M10.6 3.9a5 5 0 0 1 7.1 7.1l-6.7 6.7a5 5 0 0 1-7.1-7.1z"/><path d="M7.3 7.3l7.1 7.1"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/></svg>',
  pulse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l2.5-6 5 12 2.5-6H21"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="14" rx="3"/><path d="M2.5 10h19M16 15h2"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  face: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-8c-2 0-3-1.5-3-5s1.5-5 3-5z"/></svg>',
  quote: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 18c0-5 1.5-8.5 5-11l1 1.5C9 10.3 8.3 12 8.2 13.5H11V18zm8 0c0-5 1.5-8.5 5-11l1 1.5c-2 1.8-2.7 3.5-2.8 5H19V18z"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A9 9 0 0 1 12 6c5.5 0 9.5 6 9.5 6a16 16 0 0 1-2.8 3.3M6.5 6.6C4 8.3 2.5 12 2.5 12s4 6 9.5 6a9 9 0 0 0 4.3-1.1"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3s5.5 4.5 5.5 10a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.5 1.6-4.5s.4 2.2 2.1 2.7C10 8.4 12 3 12 3z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/></svg>',
  half: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5z" fill="currentColor"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  plusSq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  scale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M8.5 9.5a5 5 0 0 1 7 0L12 12.5"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 20h8"/></svg>',
  target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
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

// ---------- daily quote ----------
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
const LABELS = { todo: 'To-do', quit: 'Quit counter', food: 'Food', weather: 'Weather', today: 'Daily goals', next: 'Next up', meds: 'Medications', water: 'Hydration', move: 'Steps & workout', mood: 'Mood & energy', money: 'Spending', habits: 'Habits', quote: 'Daily quote' };
const SUGGESTED = ['Sunscreen', 'Brush & floss AM', 'Brush & floss PM', 'Stretch 10 min', 'Walk 30 min', 'Workout', 'Read 20 pages', '7+ hours sleep', 'Take vitamins', 'Make bed'];
const label = (id) => (id.startsWith('t:') ? (S.trackers.find((t) => 't:' + t.id === id)?.name || 'Tracker') : LABELS[id]);
const TCOLORS = ['teal', 'vio', 'amb', 'sky', 'rose'];
const CATS = { Appointment: 'var(--sky)', Personal: 'var(--vio)', Bill: 'var(--amb)', Birthday: 'var(--rose)', Deadline: 'var(--teal)' };

function blankState() {
  const s = {
    v: 2, day: todayKey(), theme: null, palette: 'midnight', profile: null, trackers: [], units: { water: 'cups', bottleOz: 16.9 }, gallonGoal: true,
    goals: { waterMl: Math.round(128 * OZ), steps: 10000, daily: 45, monthly: 2400 },
    order: ['next', 'meds', 'water', 'move', 'food', 'money', 'habits', 'mood', 'quote'], hidden: {},
    meds: [], habits: [], events: [], workout: { name: '', note: '' },
    today: { waterMl: 0, waterLog: [], steps: 0, workoutDone: false, mood: null, energy: null, counts: {} },
    history: {}, lastBackup: null, tx: [],
  };
  NORMS.forEach((f) => f(s));
  return s;
}
function sampleState() {
  const s = blankState(), d = todayKey(), t = tomorrowKey();
  s.meds = [
    { id: 'm1', name: 'Multivitamin', dose: '1 tablet · with breakfast', at: 480, taken: true, takenAt: '8:04 AM' },
    { id: 'm2', name: 'Vitamin D3', dose: '2,000 IU', at: 750, taken: false },
    { id: 'm3', name: 'Omega-3', dose: '1,000 mg · with lunch', at: 750, taken: false, refill: '6 left — refill soon' },
    { id: 'm4', name: 'Magnesium glycinate', dose: '200 mg', at: 1290, taken: false },
  ];
  s.habits = [['Sunscreen', 1, 23], ['Brush & floss AM', 1, 41], ['Stretch 10 min', 0, 6], ['Walk 30 min', 0, 12], ['Read 20 pages', 0, 3], ['Brush & floss PM', 0, 40], ['7+ hours sleep', 1, 9]]
    .map(([name, done, streak]) => ({ id: uid(), name, done: !!done, streak, best: streak }));
  s.events = [
    { id: uid(), date: d, at: 930, title: 'Dentist — cleaning', note: '45 min', cat: 'Appointment' },
    { id: uid(), date: d, at: 1170, title: 'Dinner with Sam', note: '', cat: 'Personal' },
    { id: uid(), date: t, at: 540, title: 'Phone bill due', note: '$65.00', cat: 'Bill' },
  ];
  s.workout = { name: 'Pull · Back & biceps', note: 'Last pull day: deadlift 275 lb × 5 (PR)' };
  s.today = { waterMl: Math.round(40 * OZ), waterLog: [], steps: 6420, workoutDone: false, mood: null, energy: null, counts: {} };
  s.tx = [{ id: uid(), date: d, type: 'expense', label: 'Coffee', cat: 'Food', amt: 5.4, t: '8:12 AM' }, { id: uid(), date: d, type: 'expense', label: 'Groceries', cat: 'Food', amt: 18, t: '11:40 AM' }];
  return s;
}
function normalize(s) {
  s.trackers ||= []; s.palette ||= 'midnight'; s.today.counts ||= {}; s.hidden ||= {};
  // build 5: spending moved from today/history into one transaction list
  s.tx ||= [];
  if (s.today.tx) { s.today.tx.forEach((t) => s.tx.push({ id: uid(), date: s.day, type: 'expense', ...t })); delete s.today.tx; }
  for (const [d, h] of Object.entries(s.history)) if (h.tx) { h.tx.forEach((t) => s.tx.push({ id: uid(), date: d, type: 'expense', ...t })); h.spent = h.tx.reduce((a, t) => a + t.amt, 0); delete h.tx; }
  if (!s.order.includes('food')) { s.order.splice(s.order.indexOf('move') + 1 || s.order.length, 0, 'food'); }
  NORMS.forEach((f) => f(s));
  if (!s.gallonGoal) { s.units.water = 'cups'; s.units.bottleOz ||= 16.9; s.goals.waterMl = Math.round(128 * OZ); s.gallonGoal = true; } // cups, 1 gallon a day
  return s;
}
// v1 (first prototype) → v2: keeps whatever was logged, asks for setup once.
function migrate(o) {
  if (!o || typeof o !== 'object') return null;
  if (o.v === 2) return normalize(o);
  if (o.v !== 1) return null;
  const s = blankState();
  s.day = o.day || todayKey(); s.theme = o.theme ?? null; s.order = o.order || s.order; s.hidden = o.hidden || {};
  s.meds = (o.meds || []).map((m) => ({ ...m }));
  s.habits = (o.habits || []).map((h) => ({ ...h, best: h.streak || 0 }));
  s.goals.waterMl = Math.round((o.water?.goal || 96) * OZ);
  s.goals.steps = o.steps?.goal || 10000; s.goals.daily = o.money?.daily || 45; s.goals.monthly = o.money?.monthBudget || 2400;
  const base = new Date(); base.setHours(0, 0, 0, 0);
  s.events = (o.events || []).map((e) => { const d = new Date(base); d.setDate(d.getDate() + (e.day || 0)); return { id: uid(), date: d.toLocaleDateString('en-CA'), at: e.at, title: e.title, note: e.meta || '', cat: 'Personal' }; });
  s.workout = { name: o.workout?.name || '', note: o.workout?.last || '' };
  s.today = { waterMl: Math.round((o.water?.oz || 0) * OZ), waterLog: (o.water?.log || []).map((n) => Math.round(n * OZ)), steps: o.steps?.n || 0,
    workoutDone: !!o.workout?.done, mood: o.mood ?? null, energy: o.energy ?? null, tx: o.money?.tx || [] };
  s.sampleMonthSpent = o.money?.monthSpent || 0; // prototype's sample month total, dropped on "Start fresh"
  return normalize(s);
}

let S = load(); store.S = S;
function setS(s) { S = s; store.S = s; }
function spentOn(s, k) { return s.tx.reduce((a, t) => a + (t.date === k && t.type !== 'income' ? t.amt : 0), 0); }
let editing = false, sheetView = null, form = {};
const prevTw = {};

function dayScore(s) {
  const t = s.today, parts = [];
  medsOn(s, s.day).forEach((m) => parts.push(+!!m.taken));
  s.habits.forEach((h) => parts.push(+!!h.done));
  s.trackers.forEach((k) => parts.push(clamp01((t.counts?.[k.id] || 0) / k.goal)));
  parts.push(clamp01(t.waterMl / s.goals.waterMl), clamp01(t.steps / s.goals.steps), +!!t.workoutDone, (t.mood ? 0.5 : 0) + (t.energy ? 0.5 : 0));
  if (!s.off?.money) parts.push(spentOn(s, s.day) <= s.goals.daily ? 1 : 0);
  return avg(parts);
}
// New day: archive yesterday into history (kept forever), then reset the daily fields.
function rollDay(s) {
  const t = s.today;
  s.history[s.day] = {
    waterMl: t.waterMl, steps: t.steps, workout: t.workoutDone ? (s.workout.name || 'Workout') : null, mood: t.mood, energy: t.energy,
    meds: { taken: medsOn(s, s.day).filter((m) => m.taken).map((m) => m.name), total: medsOn(s, s.day).length },
    habits: { done: s.habits.filter((h) => h.done).map((h) => h.name), total: s.habits.length },
    spent: spentOn(s, s.day), counts: Object.fromEntries(s.trackers.map((k) => [k.name, t.counts?.[k.id] || 0])), score: Math.round(dayScore(s) * 100),
  };
  s.meds.forEach((m) => { m.taken = false; delete m.takenAt; });
  s.habits.forEach((h) => { if (!h.done) h.streak = 0; h.done = false; });
  s.today = { waterMl: 0, waterLog: [], steps: 0, workoutDone: false, mood: null, energy: null, counts: {} };
  s.day = todayKey();
}
// Saved data is never overwritten by a failed load: it's copied aside and saving is paused.
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { /* storage unavailable */ }
  if (!raw) return sampleState(); // brand-new install: show the sample until setup is finished
  let s = null;
  try { s = migrate(JSON.parse(raw)); } catch (e) { console.error(e); }
  if (s && s.day !== todayKey()) {
    try { localStorage.setItem(PREV, raw); } catch (e) { /* full */ } // automatic copy of yesterday
    try { rollDay(s); } catch (e) { console.error(e); s.day = todayKey(); } // keep the data even if archiving fails
  }
  if (s) return s;
  try { localStorage.setItem(RESCUE, raw); } catch (e) { /* full */ }
  loadFailed = true;
  return sampleState();
}
const save = () => {
  if (loadFailed) return; // never write over data we couldn't read
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Storage is full — back up your data'); }
};

// ---------- units ----------
// water is stored in ml; shown as cups (8 oz), bottles (your bottle size), oz or ml
const unitMl = (u = S.units.water) => ({ cups: 8 * OZ, bottles: (S.units.bottleOz || 16.9) * OZ, oz: OZ, ml: 1 }[u] || OZ);
const wUnit = () => S.units.water;
const wNum = (ml, u = wUnit()) => { const v = ml / unitMl(u); return u === 'cups' || u === 'bottles' ? Math.round(v * 2) / 2 : u === 'ml' ? Math.round(v / 10) * 10 : Math.round(v); };
const half = (n) => (n === 0.5 ? '½' : String(n).replace('.5', '½'));
const wShow = (ml) => half(wNum(ml));
const wLabel = (n, u = wUnit()) => (u === 'cups' ? (n === 1 ? 'cup' : 'cups') : u === 'bottles' ? (n === 1 ? 'bottle' : 'bottles') : u);
const wToMl = (n) => Math.round(n * unitMl());
const wChips = () => ({ cups: [1, 2, 3], bottles: [0.5, 1, 2], oz: [8, 16, 24], ml: [250, 500, 750] }[wUnit()]);
const wSheetChips = () => ({ cups: [1, 2, 3, 4], bottles: [0.5, 1, 1.5, 2], oz: [8, 12, 16, 20, 24, 32], ml: [200, 250, 330, 500, 750, 1000] }[wUnit()]);

// ---------- scoring ----------
function monthSpent() {
  const ym = todayKey().slice(0, 7);
  return S.tx.reduce((a, t) => a + (t.type !== 'income' && t.date.startsWith(ym) ? t.amt : 0), 0) + (S.sampleMonthSpent || 0);
}
function scores() {
  const t = S.today;
  const water = clamp01(t.waterMl / S.goals.waterMl), steps = clamp01(t.steps / S.goals.steps), workout = +!!t.workoutDone;
  const checkin = (t.mood ? 0.5 : 0) + (t.energy ? 0.5 : 0);
  const spent = spentOn(S, todayKey()), meds = medsOn(S, todayKey());
  const mind = [checkin];
  if (S.habits.length) mind.push(S.habits.filter((h) => h.done).length / S.habits.length);
  if (meds.length) mind.push(meds.filter((m) => m.taken).length / meds.length);
  const items = [...meds.map((m) => +!!m.taken), ...S.habits.map((h) => +!!h.done), ...S.trackers.map((k) => clamp01((t.counts[k.id] || 0) / k.goal)), water, steps, workout, checkin, ...(S.off?.money ? [] : [spent <= S.goals.daily ? 1 : 0])];
  return {
    total: avg(items), done: items.filter((v) => v >= 1).length, count: items.length,
    body: (water + steps + workout) / 3, mind: avg(mind),
    money: clamp01(1 - spent / S.goals.daily), spent, left: Math.max(0, S.goals.daily - spent),
  };
}

// ---------- hero + header ----------
// Color themes: [body, mind, money, links, ambient1, ambient2, ambient3, background] for dark and light
const PALETTES = {
  midnight: { name: 'Midnight', dark: ['#5ED3C4', '#AB9DFF', '#F5B35C', '#7DB8FF', '#12385C', '#33215E', '#4A2E12', '#080A10'], light: ['#0A766C', '#5848D2', '#945705', '#1F5FC4', '#BCD6FF', '#E2D5FF', '#FFE0BE', '#ECEFF5'] },
  graphite: { name: 'Graphite', dark: ['#A7C4D6', '#C8C8D2', '#D9BC8C', '#A9C3FF', '#1C1F25', '#23252B', '#2A2620', '#0B0B0D'], light: ['#35566B', '#4D4D5A', '#7A5418', '#2F5AA8', '#D9DBE0', '#E2E2E7', '#EAE3D6', '#EEEEF0'] },
  ocean: { name: 'Ocean', dark: ['#4FD1C5', '#74A9FF', '#F2C46D', '#7FD8FF', '#0B3B4F', '#0F2A5C', '#1C3A3A', '#06121A'], light: ['#0B7268', '#2A5DC0', '#855600', '#0A6A9C', '#BFE6EE', '#C9DAFF', '#D4F0E8', '#E8F2F5'] },
  forest: { name: 'Forest', dark: ['#7BD389', '#E3C27A', '#E0946A', '#8FC1E3', '#17351F', '#2E2A12', '#3A2015', '#090F0B'], light: ['#2F7A3E', '#7E5C0E', '#A04E1E', '#2B6A96', '#CFE5CF', '#EFE3BF', '#F3D9C7', '#EEF2EC'] },
  rose: { name: 'Rosé', dark: ['#FF9CB5', '#C9A7FF', '#FFC58A', '#8EC5FF', '#4A1630', '#2F1E55', '#4A2A12', '#120A0E'], light: ['#B0365D', '#6A44C4', '#8F5309', '#2860B8', '#F6CFDC', '#E1D4FF', '#FFE0C2', '#F7EEF1'] },
  crimson: { name: 'Crimson', dark: ['#FF5A64', '#FFB0A0', '#FFD166', '#FF8FA3', '#6A0F1C', '#4A0A2C', '#5A1A0A', '#14060A'], light: ['#B3202A', '#9A3A2B', '#855600', '#B0284A', '#FFC4CB', '#F7C2D8', '#FFD6BE', '#FBEEF0'] },
  amethyst: { name: 'Amethyst', dark: ['#C792FF', '#8E7DFF', '#FF9BD2', '#B9A6FF', '#40166E', '#261663', '#521348', '#0E0718'], light: ['#7A2FC9', '#4F3FC2', '#A3246B', '#5B3FC4', '#E2CCFF', '#D3D0FF', '#F7C9E4', '#F4EEFB'] },
  royal: { name: 'Royal blue', dark: ['#6EA8FF', '#8FE3FF', '#FFD36E', '#8CB8FF', '#0F2E75', '#0B4066', '#2A2A66', '#060B1A'], light: ['#1F55C2', '#0B6A8A', '#855600', '#1F55C2', '#C5D8FF', '#C0EAF7', '#D9D5FF', '#EDF2FB'] },
  emerald: { name: 'Emerald', dark: ['#3DDC97', '#7FE0D2', '#E8C76A', '#7CC8FF', '#0B5238', '#0B4140', '#334010', '#05120D'], light: ['#08774A', '#0B6E64', '#7E5C0E', '#1F5FC4', '#C0EED7', '#C0EAE5', '#EEE5BA', '#ECF6F0'] },
  gold: { name: 'Gold', dark: ['#F5C451', '#FF9F5A', '#E8DFC0', '#9CC3FF', '#523B08', '#522408', '#33301C', '#110D05'], light: ['#8A6200', '#A1480F', '#5E5639', '#2860B8', '#FBE5A8', '#FCD4B4', '#E8E2CC', '#FAF5E8'] },
  sunset: { name: 'Sunset', dark: ['#FF8A5B', '#FFC15E', '#F07B9C', '#7FB2FF', '#4A2010', '#4A3410', '#3A1530', '#110B08'], light: ['#B4461A', '#855A00', '#AD2F58', '#2860B8', '#FFD9C4', '#FBE6BE', '#F7D0DD', '#F8F0EA'] },
};
function themeName() { return S.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'); }
function applyTheme() {
  const t = themeName(), root = document.documentElement;
  root.dataset.theme = t;
  const p = (PALETTES[S.palette] || PALETTES.midnight)[t];
  ['--teal', '--vio', '--amb', '--sky', '--b1', '--b2', '--b3', '--bg'].forEach((k, i) => root.style.setProperty(k, p[i]));
  $('#themeColor')?.setAttribute('content', p[7]);
  $('#themeIco').innerHTML = '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.5-1.1-.3-.3-.5-.7-.5-1.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.6-9-7.6z"/><circle cx="7.5" cy="11.5" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="14.5" cy="7.5" r="1"/>';
  $('#themeBtn').setAttribute('aria-label', 'Appearance and color themes');
}
let shownPct = 0;
function renderHero() {
  const sc = scores(), pct = Math.round(sc.total * 100);
  countTo($('#dayPct'), shownPct, pct); shownPct = pct;
  $('#doneCount').textContent = `${sc.done} of ${sc.count}`;
  $('#dayRing').style.strokeDashoffset = (100 - sc.total * 100).toFixed(1);
  $('#hero').hidden = !!S.hidden.today; $('#wxBtn').hidden = !!S.hidden.weather; if (S.hidden.weather) $('#wxHours').hidden = true;
  $('#lgBodyT').textContent = Math.round(sc.body * 100) + '%';
  $('#lgMindT').textContent = Math.round(sc.mind * 100) + '%';
  $('#lgMoney').hidden = !!S.off?.money;
  $('#lgMoneyT').textContent = sc.left > 0 ? `${money(sc.left)} left` : `${money(sc.spent - S.goals.daily)} over`;
}
function countTo(el, from, to) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || from === to) { el.textContent = to + '%'; return; }
  const t0 = performance.now(), d = 700;
  const step = (now) => { const p = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(from + (to - from) * e) + '%'; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function renderHeader() {
  const d = new Date(), h = d.getHours();
  const g = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night';
  $('#greeting').textContent = S.profile?.name ? `${g}, ${S.profile.name}` : g;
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
  const hourStart = new Date(); hourStart.setMinutes(0, 0, 0);
  const idx = Math.max(0, d.hourly.time.findIndex((t) => new Date(t) >= hourStart));
  $('#wxHours').innerHTML = d.hourly.time.slice(idx, idx + 6).map((t, i) => {
    const hh = new Date(t).getHours();
    return `<div><span>${i === 0 ? 'Now' : ((hh + 11) % 12 + 1) + (hh < 12 ? 'a' : 'p')}</span>${wxSvg(wxKind(d.hourly.weather_code[idx + i]), 'wx-mini')}<b class="num">${Math.round(d.hourly.temperature_2m[idx + i])}°</b></div>`;
  }).join('');
  $('#wxHours').querySelectorAll('.wx-mini').forEach((s) => { s.style.width = '18px'; s.style.height = '18px'; });
  $('#wxHours').hidden = !wxOpen;
  btn.setAttribute('aria-expanded', String(wxOpen));
  if (ageMin > 30 && navigator.onLine) fetchWeather(c.lat, c.lon, true);
}
async function fetchWeather(lat, lon, quiet) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=temperature_2m,weather_code&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max&temperature_unit=fahrenheit&timezone=auto&forecast_days=2`;
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    localStorage.setItem(WXKEY, JSON.stringify({ at: Date.now(), lat, lon, data: await r.json() }));
    renderWeather();
  } catch (e) { if (!quiet) toast('Weather is unavailable right now'); }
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
  if (m.taken) return { txt: `Taken ${m.takenAt || ''}`, c: 'var(--teal)' };
  if (n >= m.at + 120) return { txt: `Missed ${fmtTime(m.at)}`, c: 'var(--rose)' };
  if (n >= m.at - 60) return { txt: `Due ${fmtTime(m.at)}`, c: 'var(--amb)' };
  return { txt: fmtTime(m.at), c: 'var(--mut)' };
}
const empty = (txt, act, arg, label) => `<div class="empty"><p class="sub">${txt}</p><button class="btn soft press" data-act="${act}" data-arg="${arg}">${label}</button></div>`;
const W = {
  next() {
    const n = nowMins(), d = todayKey(), t = tomorrowKey();
    const groups = {};
    medsOn(S, d).filter((m) => !m.taken && m.at >= n - 120).forEach((m) => { (groups[m.at] ||= []).push(m.name); });
    const items = [
      ...Object.entries(groups).map(([at, names]) => ({ at: +at, tmr: false, title: names.join(' + '), meta: 'Medication reminder', color: 'var(--teal)' })),
      ...[...S.events.filter((e) => occursOn(e, d) && e.at >= n - 30).map((e) => [e, false]), ...S.events.filter((e) => occursOn(e, t)).map((e) => [e, true])]
        .map(([e, tmr]) => ({ id: e.id, at: e.at, tmr, title: e.title, meta: [e.cat, e.note].filter(Boolean).join(' · '), color: CATS[e.cat] || 'var(--sky)' })),
    ].sort((a, b) => a.tmr - b.tmr || a.at - b.at).slice(0, 4);
    const rows = items.map((e) => { const tag = e.id ? `button class="tl-item press" data-act="evEdit" data-id="${e.id}" aria-label="Edit ${esc(e.title)}"` : 'div class="tl-item"';
      return `<${tag}><div class="tl-time">${fmtTime(e.at)}${e.tmr ? '<small>Tomorrow</small>' : ''}</div>
      <div class="tl-bar" style="background:${e.color}"></div><div class="tl-body"><b>${esc(e.title)}</b><span>${esc(e.meta)}</span></div></${tag.split(' ')[0]}>`; }).join('');
    return head(I.cal, 'var(--sky)', 'Next up', '+ Event', 'sheet:event') +
      (rows ? `<div class="tl">${rows}</div>` : '<p class="sub" style="margin:0">Nothing else scheduled today or tomorrow.</p>');
  },
  meds() {
    if (!S.meds.length) return head(I.pill, 'var(--teal)', 'Medications', '', null) + empty('Add your medications and supplements to track them here.', 'sheet', 'medNew', '+ Add medication');
    const list = medsOn(S, todayKey());
    if (!list.length) return head(I.pill, 'var(--teal)', 'Medications', 'Edit', 'sheet:medList') + '<p class="sub" style="margin:0">Nothing scheduled today.</p>';
    const rows = [...list].sort((a, b) => a.at - b.at).map((m) => { const st = medStatus(m);
      return `<button class="list-row press ${m.taken ? 'on' : ''}" data-act="med" data-id="${m.id}" aria-pressed="${!!m.taken}" aria-label="${m.taken ? 'Undo ' + esc(m.name) : 'Mark ' + esc(m.name) + ' taken'}">
        <span class="chk">${I.check}</span><span class="grow"><b>${esc(m.name)}</b><span class="sub">${esc(m.dose)}${m.refill ? ` · <span style="color:var(--amb)">${esc(m.refill)}</span>` : ''}</span></span>
        <span class="st" style="color:${st.c}">${st.txt}</span></button>`; }).join('');
    const taken = list.filter((m) => m.taken).length;
    return head(I.pill, 'var(--teal)', `Medications <span class="sub" style="font-weight:500">· ${taken}/${list.length}</span>`, 'Edit', 'sheet:medList') + `<div>${rows}</div>`;
  },
  water() {
    const p = clamp01(S.today.waterMl / S.goals.waterMl) * 100, u = wUnit(), left = Math.max(0, S.goals.waterMl - S.today.waterMl);
    const have = wNum(S.today.waterMl), goal = wNum(S.goals.waterMl), gal = Math.abs(S.goals.waterMl - 128 * OZ) < 40 ? ' · 1 gallon' : '';
    const cups = (u === 'cups' || u === 'bottles') && goal <= 24 ? `<div class="cups" aria-hidden="true">${Array.from({ length: Math.ceil(goal) }, (_, i) => `<i class="${i < Math.floor(have) ? 'on' : ''}"></i>`).join('')}</div>` : '';
    return head(I.drop, 'var(--sky)', 'Hydration', 'More', 'sheet:water') + `<div class="water">
      <div class="vessel" aria-hidden="true"><div class="lvl" data-tw="water" data-prop="h" data-to="${p}">
        <svg class="wave" viewBox="0 0 200 12" preserveAspectRatio="none"><path fill="currentColor" d="M0 6 Q12.5 0 25 6 T50 6 T75 6 T100 6 T125 6 T150 6 T175 6 T200 6 V12 H0z"/></svg></div></div>
      <div style="flex:1;min-width:0">
        <div class="big num">${half(have)}<span class="sub" style="font-size:15px;font-family:var(--font)"> / ${half(goal)} ${wLabel(goal)}</span></div>
        <div class="sub" style="margin:4px 0 10px">${left <= 0 ? 'Goal reached — nicely done.' : `${wShow(left)} ${wLabel(wNum(left))} to go${gal}`}</div>
        ${cups}
        <div class="chips">${wChips().map((n, i) => `<button class="chip press" data-act="water" data-arg="${wToMl(n)}">+${half(n)}${i ? '' : ' ' + wLabel(n)}</button>`).join('')}</div>
        ${S.today.waterLog.length ? '<button class="ghost" data-act="waterUndo">Undo last</button>' : ''}
      </div></div>`;
  },
  move() {
    const C = 2 * Math.PI * 30, p = clamp01(S.today.steps / S.goals.steps), w = S.workout;
    return `<div class="row2" style="margin:-16px;gap:0">
      <div style="padding:16px;border-right:1px solid var(--line)">
        <div class="w-title" style="margin-bottom:10px"><span style="color:var(--teal)">${I.pulse}</span>Steps</div>
        <div style="position:relative;width:72px;height:72px;margin-bottom:8px">
          <svg class="ring" viewBox="0 0 72 72" aria-hidden="true"><circle class="rt" cx="36" cy="36" r="30"/><circle class="rf" cx="36" cy="36" r="30" stroke="var(--teal)" stroke-dasharray="${C.toFixed(1)}" data-tw="steps" data-prop="so" data-from="${C.toFixed(1)}" data-to="${(C * (1 - p)).toFixed(1)}"/></svg>
          <span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:15px;font-weight:600">${Math.round(p * 100)}%</span></div>
        <div class="mini-big num">${S.today.steps.toLocaleString()}</div><div class="sub">of ${S.goals.steps.toLocaleString()} steps</div>
        <button class="btn soft press" style="margin-top:10px;width:100%" data-act="sheet" data-arg="steps">Update</button>
      </div>
      <div style="padding:16px;display:flex;flex-direction:column">
        <div class="w-title" style="margin-bottom:10px"><span style="color:var(--teal)">${I.dumbbell}</span>Workout</div>
        <button class="plain" data-act="sheet" data-arg="workoutEdit" aria-label="Edit workout plan">
          <span style="font-size:15px;font-weight:600;line-height:1.3;display:block">${w.name ? esc(w.name) : 'No plan set'}</span>
          <span class="sub" style="display:block;margin-top:4px;font-size:12px">${w.note ? esc(w.note) : 'Tap to set today’s workout'}</span></button>
        <span style="flex:1"></span>
        <button class="btn ${S.today.workoutDone ? 'soft' : 'primary'} press" style="margin-top:10px;width:100%" data-act="workout">${S.today.workoutDone ? I.check + ' Done' : 'Log done'}</button>
      </div></div>`;
  },
  money() {
    const sc = scores(), p = clamp01(sc.spent / S.goals.daily) * 100, ms = monthSpent(), mp = clamp01(ms / S.goals.monthly);
    const mName = new Date().toLocaleDateString('en-US', { month: 'long' });
    const tx = S.tx.filter((t) => t.date === todayKey() && t.type !== 'income').slice(-3).reverse().map((t) => `<div class="tx"><span>${esc(t.label)} <span class="mut" style="font-size:12px">· ${esc(t.t || '')}</span></span><span>${money(t.amt)} <button class="x" data-act="txDel" data-id="${t.id}" aria-label="Delete ${esc(t.label)} expense">×</button></span></div>`).join('');
    return head(I.wallet, 'var(--amb)', 'Spending today', '', null) + `
      <div class="spend"><div><div class="big num">${money(sc.spent)}</div><div class="sub" style="margin-top:4px">of ${money(S.goals.daily)} daily budget</div></div>
      <button class="btn primary press" data-act="sheet" data-arg="expense">+ Expense</button></div>
      <div class="bar"><div class="fill" style="background:${sc.spent > S.goals.daily ? 'var(--rose)' : 'var(--amb)'}" data-tw="spend" data-prop="w" data-to="${p}"></div></div>
      <div class="sub" style="margin-bottom:8px">${mName}: ${money(ms)} of ${money(S.goals.monthly)} · ${Math.round(mp * 100)}% used</div>${tx}`;
  },
  habits() {
    if (!S.habits.length) return head(I.flame, 'var(--vio)', 'Habits', '', null) + empty('Add the daily habits you want to keep.', 'sheet', 'habitList', '+ Add habits');
    const done = S.habits.filter((h) => h.done).length;
    const cells = S.habits.map((h) => `<button class="hab press ${h.done ? 'on' : ''}" data-act="habit" data-id="${h.id}" aria-pressed="${!!h.done}">
      <span class="chk">${I.check}</span><span><b>${esc(h.name)}</b><small>${h.streak ? `${h.streak}-day streak` : 'Start a streak'}</small></span></button>`).join('');
    return head(I.flame, 'var(--vio)', `Habits <span class="sub" style="font-weight:500">· ${done}/${S.habits.length}</span>`, 'Edit', 'sheet:habitList') + `<div class="hab-grid">${cells}</div>`;
  },
  mood() {
    const mouths = ['M8 16.5q4-3.5 8 0', 'M8 16q4-1.8 8 0', 'M8.5 15.5h7', 'M8 15q4 2.2 8 0', 'M7.5 14.5q4.5 4.5 9 0'];
    const names = ['Low', 'Meh', 'Okay', 'Good', 'Great'], t = S.today;
    const faces = names.map((n, i) => `<button class="face press ${t.mood === i + 1 ? 'sel' : ''}" data-act="mood" data-arg="${i + 1}" aria-pressed="${t.mood === i + 1}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9 10h.01M15 10h.01"/><path d="${mouths[i]}"/></svg>${n}</button>`).join('');
    const seg = [1, 2, 3, 4, 5].map((v) => `<button class="press ${t.energy >= v ? 'on' : ''}" data-act="energy" data-arg="${v}" aria-label="Energy ${v} of 5" aria-pressed="${t.energy === v}"></button>`).join('');
    return head(I.face, 'var(--vio)', 'Mood & energy', t.mood && t.energy ? 'Logged' : 'Check in', null) +
      `<div class="faces" role="group" aria-label="Mood">${faces}</div>
       <div class="seg-l"><span>Energy</span><span>${t.energy ? ['Drained', 'Low', 'Steady', 'High', 'Charged'][t.energy - 1] : 'Tap a level'}</span></div>
       <div class="seg" role="group" aria-label="Energy">${seg}</div>`;
  },
  quote() {
    const day = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    const [q, src] = QUOTES[day % QUOTES.length];
    return `<div style="color:var(--amb);width:26px;height:26px;margin-bottom:6px">${I.quote}</div><p class="quote">${q}</p><div class="quote-src">${src}</div>`;
  },
};
function trackerCard(k) {
  const n = S.today.counts[k.id] || 0, p = clamp01(n / k.goal) * 100, c = `var(--${k.color})`;
  return head(`<i class="dot" style="background:${c};width:12px;height:12px;margin:3px"></i>`, c, esc(k.name), 'Edit', 'trackerEdit:' + k.id) + `
    <div class="spend"><div><div class="big num" style="font-size:30px">${n}<span class="sub" style="font-size:15px;font-family:var(--font)"> / ${k.goal}${k.unit ? ' ' + esc(k.unit) : ''}</span></div>
    <div class="sub" style="margin-top:4px">${n >= k.goal ? 'Goal reached' : `${Math.round(p)}% of today’s goal`}</div></div>
    <div class="trk-row"><button class="btn soft press" data-act="trk" data-id="${k.id}" data-arg="-1" aria-label="Remove ${k.step} from ${esc(k.name)}">−</button>
    <button class="btn primary press" data-act="trk" data-id="${k.id}" data-arg="1" aria-label="Add ${k.step} to ${esc(k.name)}">+${k.step}</button></div></div>
    <div class="bar"><div class="fill" style="background:${c}" data-tw="t${k.id}" data-prop="w" data-to="${p}"></div></div>`;
}
function head(icon, color, title, link, act) {
  const [a, ...rest] = act ? act.split(':') : [], arg = rest.join(':');
  const right = act ? (a === 'trackerEdit' ? `<button class="w-link" data-act="trackerEdit" data-id="${arg}">${link}</button>` : `<button class="w-link" data-act="${a}" data-arg="${arg}">${link}</button>`) : (link ? `<span class="sub" style="font-weight:600">${link}</span>` : '');
  return `<div class="w-head"><div class="w-title"><span style="color:${color}">${icon}</span>${title}</div>${right}</div>`;
}
function backupBanner() {
  if (!S.profile) return '';
  const days = S.lastBackup ? Math.floor((Date.now() - S.lastBackup) / 864e5) : null;
  const used = Object.keys(S.history).length;
  if (days === null ? used < 3 : days < 7) return '';
  return `<section class="w g banner"><span style="color:var(--teal);width:22px;height:22px;flex-shrink:0">${I.shield}</span>
    <span class="grow"><b>Back up your data</b><span class="sub">${days === null ? 'You haven’t made a backup yet.' : `Last backup ${days} days ago.`}</span></span>
    <button class="btn soft press" data-act="sheet" data-arg="backup">Back up</button></section>`;
}

let firstPaint = true;
function renderWidgets() {
  // keep order in sync with trackers
  S.trackers.forEach((k) => { if (!S.order.includes('t:' + k.id)) S.order.push('t:' + k.id); });
  S.order = S.order.filter((id) => !id.startsWith('t:') || S.trackers.some((k) => 't:' + k.id === id));
  const ids = S.order.filter((id) => !S.hidden[id] && !(id === 'food' && S.off?.food) && !(id === 'money' && S.off?.money) && (W[id] || CARDS[id] || id.startsWith('t:')));
  const body = (id) => (id.startsWith('t:') ? trackerCard(S.trackers.find((k) => 't:' + k.id === id)) : (W[id] || CARDS[id])());
  $('#widgets').innerHTML = (editing ? '' : backupBanner()) + ids.map((id, i) => {
    const ctl = editing ? `<div class="ctl"><span class="name">${esc(label(id))}</span>
      <button data-act="moveUp" data-id="${id}" aria-label="Move ${esc(label(id))} up">${I.up}</button>
      <button data-act="moveDown" data-id="${id}" aria-label="Move ${esc(label(id))} down">${I.down}</button>
      <button data-act="hide" data-id="${id}" aria-label="Remove ${esc(label(id))} from dashboard" style="color:var(--rose)">${I.trash}</button></div>` : '';
    return `<section class="w g ${firstPaint ? 'rise' : ''}" style="animation-delay:${i * 60}ms" aria-label="${esc(label(id))}">${ctl}<div class="body">${body(id)}</div></section>`;
  }).join('') + (editing ? '<button class="btn soft press" style="width:100%;height:56px" data-act="sheet" data-arg="addCard">+ Add card</button>' : '')
    + (!ids.length && !editing ? '<p class="sub" style="text-align:center">No cards on your dashboard. Tap the sliders icon to add some.</p>' : '');
  firstPaint = false;
  ['weather', 'today'].forEach((k) => { const b = $(k === 'weather' ? '#tgWeather' : '#tgToday'); if (b) { b.classList.toggle('sel', !S.hidden[k]); b.setAttribute('aria-pressed', String(!S.hidden[k])); } });
  tween($('#widgets'));
}
function tween(root) {
  const els = [...root.querySelectorAll('[data-tw]')];
  const set = (el, v) => { const p = el.dataset.prop; if (p === 'w') el.style.width = v + '%'; else if (p === 'h') el.style.height = v + '%'; else el.style.strokeDashoffset = v; };
  els.forEach((el) => set(el, prevTw[el.dataset.tw] ?? (el.dataset.prop === 'so' ? el.dataset.from : 0)));
  requestAnimationFrame(() => requestAnimationFrame(() => els.forEach((el) => { set(el, el.dataset.to); prevTw[el.dataset.tw] = el.dataset.to; })));
}
let tab = 'home';
function renderPage() {
  if (tab === 'money' && S.off?.money) tab = 'home';
  document.querySelector('.tab[data-tab="money"]').hidden = !!S.off?.money;
  const home = tab === 'home';
  $('#home').hidden = !home; $('#page').hidden = home;
  if (!home) $('#page').innerHTML = (PAGES[tab] || (() => ''))();
  document.querySelectorAll('.tab').forEach((t) => (t.dataset.tab === tab ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')));
}
function goTab(t) {
  if (t === tab) { scrollTo({ top: 0, behavior: 'smooth' }); return; }
  tab = t; if (editing) { editing = false; $('#editBar').hidden = true; }
  renderPage(); if (t === 'home') { renderHero(); renderWidgets(); }
  scrollTo(0, 0);
}
function render() { renderHeader(); if (tab === 'home') { renderHero(); renderWidgets(); } renderPage(); save(); }

// ---------- sheet views ----------
const QA = [
  ['water', 'Water', I.drop, 'var(--sky)'], ['expense', 'Expense', I.wallet, 'var(--amb)'], ['meds', 'Medication', I.pill, 'var(--teal)'], ['habits', 'Habit', I.flame, 'var(--vio)'],
  ['event', 'Event', I.cal, 'var(--sky)'], ['steps', 'Steps', I.pulse, 'var(--teal)'], ['woStart', 'Workout', I.dumbbell, 'var(--teal)'], ['foodAdd', 'Food', I.food, 'var(--amb)'],
  ['weightAdd', 'Weight', I.scale, 'var(--sky)'], ['income', 'Income', I.wallet, 'var(--teal)'], ['checkin', 'Check-in', I.face, 'var(--vio)'], ['todos', 'To-do', I.check, 'var(--sky)'], ['addCard', 'Card', I.plusSq, 'var(--vio)'],
];
const back = (to) => `<button class="back press" data-act="sheet" data-arg="${to}">${I.back}Back</button>`;
const title = (t, b) => `${b ? back(b) : ''}<h2 id="sheetTitle">${t}</h2>`;
const actions = (save, cancel = 'closeSheet', extra = '') => `<div class="sheet-actions">${extra}<button type="button" class="btn soft" data-act="${cancel.includes(':') ? 'sheet' : cancel}" ${cancel.includes(':') ? `data-arg="${cancel.split(':')[1]}"` : ''}>Cancel</button><button class="btn primary">${save}</button></div>`;
const UNITS = [['cups', 'Cups'], ['bottles', 'Bottles'], ['oz', 'oz'], ['ml', 'ml']];
const unitToggle = () => `<div class="chips" role="group" aria-label="Water unit">${UNITS.map(([u, n]) => `<button type="button" class="chip press ${form.unit === u ? 'sel' : ''}" data-act="unit" data-arg="${u}" aria-pressed="${form.unit === u}">${n}</button>`).join('')}</div>`;
function goalsFields() {
  const g = S.goals;
  return `<div class="field"><label for="gName">Your first name</label><input id="gName" maxlength="30" autocomplete="given-name" value="${esc(S.profile?.name || '')}" placeholder="Optional"></div>
    <div class="field"><label>Track water in</label>${unitToggle()}</div>
    ${form.unit === 'bottles' ? `<div class="field"><label for="gBottle">Bottle size (oz)</label><input id="gBottle" inputmode="decimal" value="${S.units.bottleOz || 16.9}"></div>` : ''}
    <div class="field"><label for="gWater">Daily water goal (${wLabel(2, form.unit)})</label><div class="trk-row"><input id="gWater" inputmode="decimal" value="${wNum(g.waterMl, form.unit)}" style="flex:1"><button type="button" class="chip press" data-act="gallon">1 gallon</button></div></div>
    <div class="field"><label for="gSteps">Daily step goal</label><input id="gSteps" inputmode="numeric" value="${g.steps}"></div>
    ${S.off?.money ? '' : `<div class="grid2"><div class="field"><label for="gDaily">Daily spending budget ($)</label><input id="gDaily" inputmode="decimal" value="${g.daily}"></div>
    <div class="field"><label for="gMonthly">Monthly budget ($)</label><input id="gMonthly" inputmode="decimal" value="${g.monthly}"></div></div>`}`;
}
function readGoals() {
  const n = (id) => parseFloat(($(id)?.value || '').replace(/[^0-9.]/g, ''));
  const name = $('#gName').value.trim().slice(0, 30);
  S.profile = { ...(S.profile || {}), name };
  const b = n('#gBottle'); if (b >= 4 && b <= 128) S.units.bottleOz = b;
  S.units.water = form.unit;
  const w = n('#gWater'); if (w > 0) S.goals.waterMl = Math.round(w * unitMl(form.unit));
  const st = n('#gSteps'); if (st > 0) S.goals.steps = Math.round(st);
  const d = n('#gDaily'); if (d > 0) S.goals.daily = d;
  const m = n('#gMonthly'); if (m > 0) S.goals.monthly = m;
}

function sheetHTML() {
  const v = sheetView;
  if (SHEETS[v]) return SHEETS[v](form);
  if (v === 'welcome') {
    const sel = form.habits;
    return `<h2 id="sheetTitle">Welcome to Meridian</h2><p class="sub" style="margin:-6px 0 16px">Set a few goals. Everything stays on this phone — change it any time in Profile.</p>
      <form id="f-welcome">${goalsFields()}
      <div class="field"><label>Daily habits to track</label><div class="chips" role="group" aria-label="Habits">${SUGGESTED.map((h) => `<button type="button" class="chip press ${sel.includes(h) ? 'sel' : ''}" data-act="pickHabit" data-arg="${esc(h)}" aria-pressed="${sel.includes(h)}">${esc(h)}</button>`).join('')}</div></div>
      <p class="note">Start fresh clears the sample data (including anything you logged while testing). Your medications, events and workout plan can be added from the Home cards.</p>
      <div class="sheet-actions"><button type="button" class="btn soft" data-act="keepSample">Keep sample</button><button class="btn primary">Start fresh</button></div></form>`;
  }
  if (v === 'menu') return `<h2 id="sheetTitle">Quick add</h2><div class="qa">${QA.filter(([k]) => !((k === 'expense' || k === 'income') && S.off?.money) && !(k === 'foodAdd' && S.off?.food) && !(k === 'weightAdd' && S.off?.body)).map(([k, n, ic, c]) => `<button class="press" data-act="sheet" data-arg="${k}"><span class="ic" style="color:${c};background:var(--gl)">${ic}</span>${n}</button>`).join('')}</div>`;
  if (v === 'water') return `${title('Log water')}<div class="chips" style="margin-bottom:16px">${wSheetChips().map((n) => `<button class="chip press" data-act="water" data-arg="${wToMl(n)}" data-close="1">${half(n)} ${wLabel(n)}</button>`).join('')}</div>
    ${S.today.waterLog.length ? `<div class="field"><label>Today’s entries</label>${S.today.waterLog.map((ml, i) => `<div class="tx"><span>${wShow(ml)} ${wLabel(wNum(ml))}</span><button class="x" data-act="waterDel" data-arg="${i}" aria-label="Remove ${wShow(ml)} ${wLabel(wNum(ml))}">×</button></div>`).join('')}</div>` : ''}
    <form id="f-water"><div class="field"><label for="wAmt">Custom amount (${wLabel(2)})</label><input id="wAmt" inputmode="decimal" placeholder="e.g. ${{ cups: 1.5, bottles: 1, oz: 10, ml: 300 }[wUnit()]}" autocomplete="off"></div>
    ${actions('Add')}</form>`;
  if (v === 'expense') {
    const cats = ['Food', 'Transport', 'Shopping', 'Bills', 'Health', 'Fun', 'Other'];
    return `${title('Add expense')}<form id="f-exp"><div class="field amount"><label for="eAmt" class="sr">Amount</label><input id="eAmt" inputmode="decimal" placeholder="$0.00" autocomplete="off" required></div>
      <div class="chips" style="margin-bottom:14px" role="group" aria-label="Category">${cats.map((c) => `<button type="button" class="chip press ${form.cat === c ? 'sel' : ''}" data-act="cat" data-arg="${c}" aria-pressed="${form.cat === c}">${c}</button>`).join('')}</div>
      <div class="field"><label for="eNote">What was it? (optional)</label><input id="eNote" maxlength="60" placeholder="${form.cat}" autocomplete="off"></div>
      ${actions('Save expense')}</form>`;
  }
  if (v === 'steps') return `${title('Update steps')}<form id="f-steps"><div class="field amount"><label for="sN">Steps so far today</label><input id="sN" inputmode="numeric" value="${S.today.steps || ''}" placeholder="0"></div>
    <p class="note">Type the number from your phone or watch.</p>${actions('Save')}</form>`;
  if (v === 'meds') {
    if (!S.meds.length) return `${title('Medications')}${empty('No medications yet.', 'sheet', 'medNew', '+ Add medication')}`;
    return `${title('Medications')}${[...S.meds].sort((a, b) => a.at - b.at).map((m) => `<button class="list-row press ${m.taken ? 'on' : ''}" data-act="med" data-id="${m.id}" aria-pressed="${!!m.taken}"><span class="chk">${I.check}</span><span class="grow"><b>${esc(m.name)}</b><span class="sub">${esc(m.dose)}</span></span><span class="st" style="color:${medStatus(m).c}">${medStatus(m).txt}</span></button>`).join('')}`;
  }
  if (v === 'habits') {
    if (!S.habits.length) return `${title('Habits')}${empty('No habits yet.', 'sheet', 'habitList', '+ Add habits')}`;
    return `${title('Habits')}<div class="hab-grid">${S.habits.map((h) => `<button class="hab press ${h.done ? 'on' : ''}" data-act="habit" data-id="${h.id}" aria-pressed="${!!h.done}"><span class="chk">${I.check}</span><span><b>${esc(h.name)}</b><small>${h.streak}-day streak</small></span></button>`).join('')}</div>`;
  }
  if (v === 'workoutEdit') return `${title('Workout plan', form.from)}<form id="f-workout"><div class="field"><label for="woName">Workout name</label><input id="woName" maxlength="50" value="${esc(S.workout.name)}" placeholder="e.g. Push · Chest & shoulders"></div>
    <div class="field"><label for="woNote">Note (optional)</label><input id="woNote" maxlength="80" value="${esc(S.workout.note)}" placeholder="e.g. Bench 185 × 5 last time"></div>${actions('Save', form.from ? 'sheet:' + form.from : 'closeSheet')}</form>`;
  if (v === 'event') {
    const cat = form.cat || 'Appointment', ev = S.events.find((e) => e.id === form.id);
    return `${title(ev ? 'Edit event' : 'New event')}<form id="f-event"><div class="field"><label for="evT">Title</label><input id="evT" maxlength="60" required placeholder="e.g. Dentist" value="${esc(ev?.title || '')}"></div>
      <div class="grid2"><div class="field"><label for="evD">Date</label><input id="evD" type="date" value="${ev?.date || form.date || todayKey()}" required></div>
      <div class="field"><label for="evH">Time</label><input id="evH" type="time" value="${toHHMM(ev ? ev.at : Math.min(1380, Math.ceil((nowMins() + 30) / 30) * 30))}" required></div></div>
      <div class="chips" style="margin-bottom:14px" role="group" aria-label="Category">${Object.keys(CATS).map((c) => `<button type="button" class="chip press ${cat === c ? 'sel' : ''}" data-act="evCat" data-arg="${c}" aria-pressed="${cat === c}">${c}</button>`).join('')}</div>
      <div class="field"><label>Repeats</label><div class="chips" role="group" aria-label="Repeats">${[['none', 'Never'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']].map(([k, n]) => `<button type="button" class="chip press ${(form.repeat || 'none') === k ? 'sel' : ''}" data-act="evRep" data-arg="${k}" aria-pressed="${(form.repeat || 'none') === k}">${n}</button>`).join('')}</div></div>
      <div class="field"><label for="evN">Note (optional)</label><input id="evN" maxlength="60" value="${esc(ev?.note || '')}"></div>${ev?.repeat && ev.repeat !== 'none' ? '<p class="sub" style="margin-top:-6px">Changes apply to every repeat.</p>' : ''}${actions('Save event', 'closeSheet', ev ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="evDel" data-id="${ev.id}">Delete</button>` : '')}</form>`;
  }
  if (v === 'addCard') {
    const hidden = S.order.filter((id) => S.hidden[id]);
    return `${title('Add to dashboard')}${hidden.length ? hidden.map((id) => `<button class="set-row press" data-act="unhide" data-id="${id}"><span class="grow"><b>${esc(label(id))}</b><span class="sub">Removed earlier — tap to add back</span></span><span style="color:var(--sky);font-weight:700">Add</span></button>`).join('') : '<p class="sub">Every built-in card is already on your dashboard.</p>'}
      <h2 style="margin-top:22px;font-size:17px">Make your own</h2>
      <p class="sub" style="margin-top:-8px">Track anything with a daily goal — coffee cups, pages, push-ups, cigarettes avoided.</p>
      <div class="sheet-actions"><button class="btn primary" data-act="sheet" data-arg="trackerNew">+ New tracker</button></div>`;
  }
  if (v === 'trackerNew' || v === 'trackerEdit') {
    const k = S.trackers.find((x) => x.id === form.id) || { name: '', unit: '', goal: 8, step: 1, color: form.color || 'teal' };
    const col = form.color || k.color;
    return `${title(v === 'trackerNew' ? 'New tracker' : 'Edit tracker')}<form id="f-tracker">
      <div class="field"><label for="kName">Name</label><input id="kName" maxlength="30" required value="${esc(k.name)}" placeholder="e.g. Push-ups"></div>
      <div class="grid2"><div class="field"><label for="kGoal">Daily goal</label><input id="kGoal" inputmode="numeric" required value="${k.goal}"></div>
      <div class="field"><label for="kUnit">Unit (optional)</label><input id="kUnit" maxlength="12" value="${esc(k.unit)}" placeholder="e.g. reps"></div></div>
      <div class="field"><label for="kStep">Each tap adds</label><input id="kStep" inputmode="numeric" value="${k.step}"></div>
      <div class="field"><label>Color</label><div class="colors">${TCOLORS.map((c) => `<button type="button" class="press ${col === c ? 'sel' : ''}" style="background:var(--${c})" data-act="kColor" data-arg="${c}" aria-label="${c}" aria-pressed="${col === c}"></button>`).join('')}</div></div>
      ${actions('Save', 'closeSheet', v === 'trackerEdit' ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="trackerDel" data-id="${k.id}">Delete</button>` : '')}</form>`;
  }
  if (v === 'appearance') {
    const t = S.theme || 'auto', mode = themeName();
    return `${title('Appearance', form.from)}<div class="field"><label>Mode</label><div class="chips">${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([k, n]) => `<button class="chip press ${t === k ? 'sel' : ''}" data-act="theme" data-arg="${k}" aria-pressed="${t === k}">${n}</button>`).join('')}</div></div>
      <div class="field"><label>Color theme</label></div><div class="swatches">${Object.entries(PALETTES).map(([k, p]) => { const c = p[mode];
        return `<button class="sw press ${S.palette === k ? 'sel' : ''}" data-act="palette" data-arg="${k}" aria-pressed="${S.palette === k}"><span class="sw-bg" style="background:${c[7]}"><i style="background:${c[0]}"></i><i style="background:${c[1]}"></i><i style="background:${c[2]}"></i></span>${p.name}</button>`; }).join('')}</div>`;
  }
  if (v === 'you') {
    const lb = S.lastBackup ? `Last backup ${new Date(S.lastBackup).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'No backup yet';
    const row = (arg, ic, c, t, sub) => `<button class="set-row press" data-act="sheet" data-arg="${arg}"><span class="ic" style="color:${c}">${ic}</span><span class="grow"><b>${t}</b><span class="sub">${sub}</span></span><span class="mut" style="width:18px">${I.chev}</span></button>`;
    return `<h2 id="sheetTitle">Settings</h2>
      ${row('goals', I.user, 'var(--sky)', 'Profile & goals', `Water ${wShow(S.goals.waterMl)} ${wLabel(wNum(S.goals.waterMl))} · ${S.goals.steps.toLocaleString()} steps${S.off?.money ? '' : ` · ${money(S.goals.daily)}/day`}`)}
      ${row('medList', I.pill, 'var(--teal)', 'Medications', `${S.meds.length} saved`)}
      ${row('habitList', I.flame, 'var(--vio)', 'Habits', `${S.habits.length} daily habits`)}
      ${row('workoutEdit', I.dumbbell, 'var(--teal)', 'Workout plan', S.workout.name ? esc(S.workout.name) : 'Not set')}
      ${row('nutGoals', I.food, 'var(--amb)', 'Nutrition goals', `${S.food.goals.cal.toLocaleString()} cal · ${S.food.goals.p} g protein`)}
      ${row('features', I.plusSq, 'var(--vio)', 'Features', 'Turn sections on or off')}
      ${row('backup', I.shield, 'var(--teal)', 'Backup & restore', lb)}
      ${row('appearance', I.half, 'var(--amb)', 'Appearance', `${PALETTES[S.palette]?.name || 'Midnight'} · ${S.theme ? S.theme[0].toUpperCase() + S.theme.slice(1) : 'Auto'}`)}
      <p class="sub" style="margin:18px 2px 6px">${Object.keys(S.history).length} days of history saved on this phone. Nothing is sent anywhere.</p>
      <button class="ghost" style="color:var(--rose)" data-act="eraseAll">Erase all data…</button>`;
  }
  if (v === 'goals') return `${title('Profile & goals', 'you')}<form id="f-goals">${goalsFields()}${actions('Save', 'sheet:you')}</form>`;
  if (v === 'medList') return `${title('Medications', 'you')}${S.meds.length ? [...S.meds].sort((a, b) => a.at - b.at).map((m) => `<button class="set-row press" data-act="medEdit" data-id="${m.id}"><span class="grow"><b>${esc(m.name)}</b><span class="sub">${esc(m.dose)} · ${fmtTime(m.at)}${m.days?.length ? ' · ' + m.days.map((d) => 'SMTWTFS'[d]).join(' ') : ''}</span></span><span class="mut" style="width:18px">${I.chev}</span></button>`).join('') : '<p class="sub">No medications yet.</p>'}
    <div class="sheet-actions" style="margin-top:14px"><button class="btn primary" data-act="sheet" data-arg="medNew">+ Add medication</button></div>`;
  if (v === 'medNew' || v === 'medEdit') {
    const m = S.meds.find((x) => x.id === form.id) || { name: '', dose: '', at: 480, refill: '' };
    return `${title(v === 'medNew' ? 'Add medication' : 'Edit medication', 'medList')}<form id="f-med">
      <div class="field"><label for="mName">Name</label><input id="mName" maxlength="40" required value="${esc(m.name)}" placeholder="e.g. Vitamin D3"></div>
      <div class="grid2"><div class="field"><label for="mDose">Dose</label><input id="mDose" maxlength="40" value="${esc(m.dose)}" placeholder="e.g. 2,000 IU"></div>
      <div class="field"><label for="mAt">Time each day</label><input id="mAt" type="time" required value="${toHHMM(m.at)}"></div></div>
      <div class="field"><label for="mRefill">Refill note (optional)</label><input id="mRefill" maxlength="40" value="${esc(m.refill || '')}" placeholder="e.g. 10 left — refill soon"></div>
      <div class="field"><label>Days (none picked = every day)</label><div class="chips days" role="group" aria-label="Days">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((n, i) => `<button type="button" class="chip press ${form.days?.includes(i) ? 'sel' : ''}" data-act="medDay" data-arg="${i}" aria-pressed="${!!form.days?.includes(i)}">${n[0]}<span class="sr">${n}</span></button>`).join('')}</div></div>
      <p class="sub" style="margin-top:-6px">Taking it twice a day? Add it twice with two times.</p>
      ${actions('Save', 'sheet:medList', v === 'medEdit' ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="medDel" data-id="${m.id}">Delete</button>` : '')}</form>`;
  }
  if (v === 'habitList') return `${title('Habits', S.profile ? 'you' : null)}${S.habits.map((h) => `<div class="set-row"><span class="grow"><b>${esc(h.name)}</b><span class="sub">Current ${h.streak} · best ${h.best || h.streak} days</span></span><button class="icon-btn" data-act="habitDel" data-id="${h.id}" aria-label="Delete ${esc(h.name)}">${I.trash}</button></div>`).join('')}
    <form id="f-habit" style="margin-top:14px"><div class="field"><label for="hName">New habit</label><input id="hName" maxlength="40" required placeholder="e.g. Apply sunscreen"></div>
    <div class="chips" style="margin-bottom:14px">${SUGGESTED.filter((n) => !S.habits.some((h) => h.name === n)).slice(0, 6).map((n) => `<button type="button" class="chip press" data-act="habitAdd" data-arg="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>
    ${actions('Add habit')}</form>`;
  if (v === 'backupDue') {
    const days = S.lastBackup ? Math.floor((Date.now() - S.lastBackup) / 864e5) : null;
    return `<h2 id="sheetTitle">Weekly backup</h2><p class="note">${days === null ? 'You haven’t saved a backup yet.' : `Your last backup was ${days} days ago.`} One tap saves everything to a file — pick <b>Save to Files → iCloud Drive</b> so it’s safe even if something happens to the app.</p>
      <div class="sheet-actions" style="margin-top:14px"><button class="btn soft" data-act="closeSheet">Later</button>${pendingBackup ? '<button class="btn primary" data-act="sharePending">Save backup file</button>' : '<button class="btn primary" data-act="backupNow">Save backup</button>'}</div>
      <p class="sub" style="margin-top:12px;font-size:12px">The app also keeps its own copy each week, but that copy lives in the app — iCloud is the safe place.</p>`;
  }
  if (v === 'backup') {
    const snaps = getSnaps();
    const lb = S.lastBackup ? new Date(S.lastBackup).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'never';
    return `${title('Backup & restore', 'you')}<p class="note">Saves everything in one file. Choose <b>Save to Files</b> and pick iCloud Drive to keep it safe. Last backup: <b>${lb}</b>.</p>
      <div class="field" style="margin-top:14px"><label for="bPass">Password (optional — encrypts the file)</label><input id="bPass" type="password" autocomplete="new-password" placeholder="Leave blank for no password"></div>
      <div class="sheet-actions">${pendingBackup ? '<button class="btn primary" data-act="sharePending">Save backup file</button>' : '<button class="btn primary" data-act="backupNow">Back up now</button>'}</div>
      <h2 style="margin-top:26px;font-size:17px">Restore</h2><p class="sub" style="margin-top:-8px">Replaces what’s on this phone with a backup file.</p>
      <div class="field"><label for="rPass">Backup password (if it has one)</label><input id="rPass" type="password" autocomplete="off"></div>
      ${snaps.length ? `<div class="field"><label>Automatic weekly copies (kept in the app)</label>${snaps.map((x, i) => `<div class="set-row"><span class="grow"><b>${new Date(x.at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</b></span><button class="btn soft press" data-act="restoreSnap" data-arg="${i}">Restore</button></div>`).join('')}</div>` : ''}
      ${localStorage.getItem(PREV) ? '<button class="ghost" style="margin-bottom:8px" data-act="restorePrev">Undo to the automatic copy from the start of today…</button>' : ''}
      <label class="btn soft press" style="width:100%">Choose backup file<input id="rFile" type="file" accept=".json,application/json" class="sr"></label>`;
  }
  return `${title('Not found')}<div class="sheet-actions"><button class="btn soft" data-act="closeSheet">Close</button></div>`;
}
let lastFocus = null;
function openSheet(v, opts = {}) {
  if (!sheetView) lastFocus = document.activeElement;
  sheetView = v; form = { ...form, ...opts };
  if (v === 'expense') form.cat = form.cat || 'Food';
  if (v === 'event' && !CATS[form.cat]) form.cat = 'Appointment';
  if (v === 'medNew' || v === 'trackerNew') form.id = null;
  if (v === 'medNew') form.days = [];
  if (v === 'medEdit') form.days = [...(S.meds.find((m) => m.id === form.id)?.days || [])];
  if (v === 'event' && !opts.id) { form.id = null; form.repeat = opts.repeat || 'none'; form.date = opts.date || null; }
  if (v === 'trackerNew' || v === 'trackerEdit') form.color = opts.color || null;
  if (v === 'goals' || v === 'welcome') form.unit = form.unit || S.units.water;
  $('#sheetBody').innerHTML = sheetHTML();
  $('#sheet').classList.add('open'); $('#scrim').classList.add('open');
  $('#sheet').setAttribute('aria-hidden', 'false'); $('#fab').setAttribute('aria-expanded', 'true');
  $('#sheet').scrollTop = 0;
  if (v !== 'welcome') { const f = $('#sheet input:not([type=hidden]):not(.sr), #sheet button'); setTimeout(() => f?.focus({ preventScroll: true }), 50); }
}
function closeSheet() {
  if (sheetView === 'welcome') return; // setup must be finished first
  sheetView = null; form = {};
  $('#sheet').classList.remove('open'); $('#scrim').classList.remove('open');
  $('#sheet').setAttribute('aria-hidden', 'true'); $('#fab').setAttribute('aria-expanded', 'false');
  lastFocus?.focus?.({ preventScroll: true });
}
// re-render the open sheet without losing what's typed
function refreshSheet() {
  if (!sheetView) return;
  const vals = {}; $('#sheet').querySelectorAll('input[id]:not([type=file])').forEach((i) => { vals[i.id] = i.value; });
  $('#sheetBody').innerHTML = sheetHTML();
  for (const [id, val] of Object.entries(vals)) { const el = document.getElementById(id); if (el && el.type !== 'file') el.value = val; }
}

// ---------- toast ----------
let tt = 0;
function toast(msg, undo) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button id="toastUndo">Undo</button>' : ''}`;
  if (undo) $('#toastUndo').onclick = () => { undo(); el.classList.remove('show'); };
  el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 3200);
}
// two-tap confirm for destructive buttons
function armed(el, label) {
  if (el.dataset.armed) return true;
  const old = el.textContent; el.dataset.armed = '1'; el.textContent = label;
  setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; el.textContent = old; } }, 4000);
  return false;
}

// ---------- backup (optionally AES-GCM encrypted) ----------
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function keyFrom(pass, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function backupNow() {
  const pass = $('#bPass')?.value || '';
  const snapshot = { ...S, lastBackup: Date.now() };
  let out = { app: 'meridian', format: 1, exportedAt: new Date().toISOString(), encrypted: false, data: snapshot };
  if (pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pass, salt), new TextEncoder().encode(JSON.stringify(snapshot)));
    out = { app: 'meridian', format: 1, exportedAt: out.exportedAt, encrypted: true, salt: b64(salt), iv: b64(iv), data: b64(ct) };
  }
  const name = `meridian-backup-${todayKey()}.json`;
  const file = new File([JSON.stringify(out)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Meridian backup' });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    S.lastBackup = Date.now(); save(); if (sheetView === 'backupDue') closeSheet(); else refreshSheet(); renderWidgets(); toast('Backup saved');
  } catch (e) {
    if (e?.name === 'NotAllowedError') { pendingBackup = file; refreshSheet(); toast('Backup ready — tap “Save backup file”'); }
    else if (e?.name !== 'AbortError') toast('Backup could not be saved');
  }
}
let pendingBackup = null;
async function sharePending() {
  try { await navigator.share({ files: [pendingBackup], title: 'Meridian backup' }); pendingBackup = null; S.lastBackup = Date.now(); save(); if (sheetView === 'backupDue') closeSheet(); else refreshSheet(); renderWidgets(); toast('Backup created'); }
  catch (e) { if (e?.name !== 'AbortError') toast('Backup could not be saved'); }
}
async function restoreFrom(file) {
  try {
    const raw = JSON.parse(await file.text());
    if (raw?.app !== 'meridian') throw new Error('This isn’t a Meridian backup');
    let data = raw.data;
    if (raw.encrypted) {
      const pass = $('#rPass')?.value || '';
      if (!pass) throw new Error('This backup has a password — type it first');
      try { data = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(raw.iv) }, await keyFrom(pass, unb64(raw.salt)), unb64(raw.data)))); }
      catch (e) { throw new Error('Wrong password'); }
    }
    const s = migrate(data); if (!s) throw new Error('Backup file is damaged');
    if (s.day !== todayKey()) rollDay(s);
    setS(s); loadFailed = false; save(); sheetView = null; closeSheet(); firstPaint = true; applyTheme(); render(); toast('Backup restored');
  } catch (e) { toast(e.message || 'Restore failed'); }
}

// ---------- actions ----------
const act = {
  med(id) { const m = S.meds.find((x) => x.id === id); if (!m) return; m.taken = !m.taken; m.takenAt = m.taken ? clockNow() : undefined; if (m.taken) toast(`${m.name} marked taken`, () => { m.taken = false; render(); refreshSheet(); }); },
  habit(id) { const h = S.habits.find((x) => x.id === id); if (!h) return; h.done = !h.done; h.streak = Math.max(0, h.streak + (h.done ? 1 : -1)); h.best = Math.max(h.best || 0, h.streak); },
  water(ml, el) { ml = +ml; S.today.waterMl += ml; S.today.waterLog.push(ml); toast(`+${wShow(ml)} ${wLabel(wNum(ml))} of water`); if (el?.dataset.close) closeSheet(); },
  waterUndo() { S.today.waterMl = Math.max(0, S.today.waterMl - (S.today.waterLog.pop() || 0)); },
  workout(_, el) { S.today.workoutDone = !S.today.workoutDone; if (S.today.workoutDone) toast('Workout logged — nice work'); if (el?.dataset.close) closeSheet(); },
  mood(v) { S.today.mood = S.today.mood === +v ? null : +v; },
  energy(v) { S.today.energy = S.today.energy === +v ? null : +v; },
  txDel(id) { const i = S.tx.findIndex((t) => t.id === id); if (i < 0) return; const [t] = S.tx.splice(i, 1); toast(`${t.label} removed`, () => { S.tx.splice(i, 0, t); render(); }); },
  sheet(v) { openSheet(v, v === 'workoutEdit' || v === 'appearance' || v === 'nutGoals' || v === 'features' ? { from: sheetView === 'you' ? 'you' : null } : {}); return 'nr'; },
  tab(v) { goTab(v); return 'nr'; },
  closeSheet() { closeSheet(); return 'nr'; },
  cat(c) { form.cat = c; refreshSheet(); return 'nr'; },
  evCat(c) { form.cat = c; refreshSheet(); return 'nr'; },
  unit(u) {
    const inp = $('#gWater'), v = parseFloat(inp?.value);
    if (inp && v > 0 && u !== form.unit) { const ml = v * unitMl(form.unit); form.unit = u; inp.value = wNum(ml, u); }
    form.unit = u; refreshSheet(); return 'nr';
  },
  gallon() { const inp = $('#gWater'); if (inp) inp.value = wNum(Math.round(128 * OZ), form.unit); return 'nr'; },
  pickHabit(n) { form.habits = form.habits.includes(n) ? form.habits.filter((x) => x !== n) : [...form.habits, n]; refreshSheet(); return 'nr'; },
  keepSample() { readGoals(); sheetView = null; closeSheet(); toast('Sample kept — erase it any time in Profile'); },
  theme(k) { S.theme = k === 'auto' ? null : k; applyTheme(); save(); refreshSheet(); return 'nr'; },
  palette(k) { S.palette = k; applyTheme(); save(); refreshSheet(); return 'nr'; },
  toggleTop(k) { S.hidden[k] = !S.hidden[k]; },
  unhide(id) { delete S.hidden[id]; toast(`${label(id)} added`); },
  trk(id, el) { const k = S.trackers.find((x) => x.id === el.dataset.id); if (!k) return; const n = Math.max(0, (S.today.counts[k.id] || 0) + (+el.dataset.arg) * k.step); S.today.counts[k.id] = n; },
  trackerEdit(id) { openSheet('trackerEdit', { id }); return 'nr'; },
  kColor(c) { form.color = c; refreshSheet(); return 'nr'; },
  trackerDel(id, el) { if (!armed(el, 'Tap to delete')) return 'nr'; const i = S.trackers.findIndex((k) => k.id === id), [k] = S.trackers.splice(i, 1); closeSheet(); toast(`${k.name} deleted`, () => { S.trackers.splice(i, 0, k); render(); }); },
  evEdit(id) { const e = S.events.find((x) => x.id === id); if (!e) return 'nr'; form.cat = e.cat; openSheet('event', { id, repeat: e.repeat || 'none' }); return 'nr'; },
  evRep(r) { form.repeat = r; refreshSheet(); return 'nr'; },
  medDay(d) { d = +d; form.days = form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d].sort(); refreshSheet(); return 'nr'; },
  evDel(id, el) { if (!armed(el, 'Tap to delete')) return 'nr'; const i = S.events.findIndex((e) => e.id === id), [e] = S.events.splice(i, 1); closeSheet(); toast(`${e.title} deleted`, () => { S.events.splice(i, 0, e); render(); }); },
  waterDel(i) { const [ml] = S.today.waterLog.splice(+i, 1); if (ml) S.today.waterMl = Math.max(0, S.today.waterMl - ml); },
  moveUp(id) { const i = S.order.indexOf(id); if (i > 0) [S.order[i - 1], S.order[i]] = [S.order[i], S.order[i - 1]]; },
  moveDown(id) { const i = S.order.indexOf(id); if (i < S.order.length - 1) [S.order[i + 1], S.order[i]] = [S.order[i], S.order[i + 1]]; },
  hide(id) { S.hidden[id] = true; toast(`${label(id)} removed — add it back with + Add card`, () => { delete S.hidden[id]; render(); }); },
  medEdit(id) { openSheet('medEdit', { id }); return 'nr'; },
  medDel(id, el) { if (!armed(el, 'Tap to delete')) return 'nr'; const i = S.meds.findIndex((m) => m.id === id), [m] = S.meds.splice(i, 1); openSheet('medList'); toast(`${m.name} deleted`, () => { S.meds.splice(i, 0, m); render(); refreshSheet(); }); },
  habitDel(id) { const i = S.habits.findIndex((h) => h.id === id), [h] = S.habits.splice(i, 1); toast(`${h.name} deleted`, () => { S.habits.splice(i, 0, h); render(); refreshSheet(); }); },
  habitAdd(n) { if (!S.habits.some((h) => h.name === n)) S.habits.push({ id: uid(), name: n, done: false, streak: 0, best: 0 }); },
  backupNow() { backupNow(); return 'nr'; },
  restoreSnap(i, el) {
    if (!armed(el, 'Tap again')) return 'nr';
    try { const s = migrate(JSON.parse(getSnaps()[+i].data)); if (!s) throw 0; if (s.day !== todayKey()) rollDay(s); setS(s); loadFailed = false; save(); sheetView = null; closeSheet(); firstPaint = true; applyTheme(); render(); toast('Restored'); }
    catch (e) { toast('That copy couldn’t be opened'); }
    return 'nr';
  },
  restorePrev(_, el) {
    if (!armed(el, 'Tap again — replaces today’s changes with the automatic copy')) return 'nr';
    try { const s = migrate(JSON.parse(localStorage.getItem(PREV))); if (!s) throw 0; if (s.day !== todayKey()) rollDay(s); setS(s); loadFailed = false; save(); sheetView = null; closeSheet(); firstPaint = true; applyTheme(); render(); toast('Restored'); }
    catch (e) { toast('That copy couldn’t be opened'); }
    return 'nr';
  },
  sharePending() { sharePending(); return 'nr'; },
  eraseAll(_, el) {
    if (!armed(el, 'Tap again to erase everything on this phone')) return 'nr';
    try { localStorage.removeItem(KEY); localStorage.removeItem(WXKEY); } catch (e) { /* ignore */ }
    setS(blankState()); loadFailed = false; sheetView = null; closeSheet(); firstPaint = true; applyTheme(); render(); startSetup();
    return 'nr';
  },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = act[el.dataset.act] || ACTS[el.dataset.act]; if (!fn) return;
  const r = fn(el.dataset.id ?? el.dataset.arg, el);
  if (r !== 'nr') { render(); refreshSheet(); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'rFile' && e.target.files[0]) restoreFrom(e.target.files[0]); });
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const id = e.target.id, num = (sel) => parseFloat(($(sel).value || '').replace(/[^0-9.]/g, ''));
  let next = null;
  if (SUBMITS[id]) {
    const r = SUBMITS[id](e.target, form);
    if (r === false) return;
    if (typeof r === 'string') { render(); openSheet(r); return; }
    closeSheet(); render(); return;
  }
  if (id === 'f-exp') {
    const amt = num('#eAmt');
    if (!(amt > 0)) { toast('Enter an amount'); $('#eAmt').focus(); return; }
    const label = $('#eNote').value.trim() || form.cat;
    const tx = { id: uid(), date: todayKey(), type: 'expense', label, cat: form.cat, amt: Math.round(amt * 100) / 100, t: clockNow() };
    S.tx.push(tx);
    toast(`${money(amt)} · ${label} added`, () => { S.tx = S.tx.filter((x) => x !== tx); render(); });
  } else if (id === 'f-water') {
    const n = num('#wAmt'); if (n > 0) act.water(wToMl(n));
  } else if (id === 'f-steps') {
    const n = parseInt(($('#sN').value || '').replace(/\D/g, ''), 10); if (n >= 0) S.today.steps = n;
  } else if (id === 'f-workout') {
    S.workout = { name: $('#woName').value.trim(), note: $('#woNote').value.trim() }; next = form.from || null;
  } else if (id === 'f-event') {
    const at = fromHHMM($('#evH').value), date = $('#evD').value, t = $('#evT').value.trim();
    if (!t || at == null || !date) { toast('Add a title, date and time'); return; }
    const data = { date, at, title: t, note: $('#evN').value.trim(), cat: form.cat || 'Appointment', repeat: form.repeat && form.repeat !== 'none' ? form.repeat : undefined }, ev = S.events.find((e) => e.id === form.id);
    if (ev) Object.assign(ev, data); else S.events.push({ id: uid(), ...data });
    S.events = S.events.filter((ev) => ev.repeat || ev.date >= new Date(Date.now() - 400 * 864e5).toLocaleDateString('en-CA'));
    toast('Event saved');
  } else if (id === 'f-med') {
    const name = $('#mName').value.trim(), at = fromHHMM($('#mAt').value);
    if (!name || at == null) { toast('Add a name and time'); return; }
    const data = { name, dose: $('#mDose').value.trim(), at, refill: $('#mRefill').value.trim(), days: form.days?.length && form.days.length < 7 ? [...form.days] : undefined };
    const m = S.meds.find((x) => x.id === form.id);
    if (m) Object.assign(m, data); else S.meds.push({ id: uid(), taken: false, ...data });
    next = 'medList';
  } else if (id === 'f-tracker') {
    const name = $('#kName').value.trim(), goal = parseInt($('#kGoal').value, 10), step = Math.max(1, parseInt($('#kStep').value, 10) || 1);
    if (!name || !(goal > 0)) { toast('Add a name and a daily goal'); return; }
    const data = { name, goal, step, unit: $('#kUnit').value.trim(), color: form.color || S.trackers.find((k) => k.id === form.id)?.color || 'teal' };
    const k = S.trackers.find((x) => x.id === form.id);
    if (k) Object.assign(k, data); else { const nk = { id: uid(), ...data }; S.trackers.push(nk); S.order.push('t:' + nk.id); toast(`${name} added to your dashboard`); }
  } else if (id === 'f-habit') {
    act.habitAdd($('#hName').value.trim()); render(); openSheet('habitList'); return;
  } else if (id === 'f-goals') {
    readGoals(); next = 'you';
  } else if (id === 'f-welcome') {
    readGoals();
    const keepUnits = S.units, keepGoals = S.goals, keepProfile = S.profile, theme = S.theme, palette = S.palette;
    setS(blankState());
    Object.assign(S, { units: keepUnits, goals: keepGoals, profile: keepProfile, theme, palette });
    S.habits = form.habits.map((n) => ({ id: uid(), name: n, done: false, streak: 0, best: 0 }));
    sheetView = null; firstPaint = true;
    closeSheet(); render(); toast(S.profile.name ? `You’re all set, ${S.profile.name}` : 'You’re all set');
    return;
  }
  if (next) { render(); openSheet(next); return; }
  closeSheet(); render();
});
function startSetup() { form = { habits: ['Sunscreen', 'Brush & floss AM', 'Brush & floss PM', 'Walk 30 min', 'Workout', '7+ hours sleep'] }; openSheet('welcome'); }

$('#fab').onclick = () => (sheetView === 'welcome' ? null : sheetView ? closeSheet() : openSheet('menu'));
$('#scrim').onclick = closeSheet;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetView) closeSheet(); });
$('#themeBtn').onclick = () => openSheet('appearance');
$('#editBtn').onclick = () => { editing = !editing; $('#editBar').hidden = !editing; renderWidgets(); };
$('#editDone').onclick = () => { editing = false; $('#editBar').hidden = true; renderWidgets(); save(); };
$('#wxBtn').onclick = onWeatherTap;
document.querySelectorAll('.tab').forEach((t) => { t.onclick = () => goTab(t.dataset.tab); });
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (!S.theme) applyTheme(); });

// minute tick: greeting, due/missed states and the day roll-over stay current while the app is open
const safeRoll = () => { try { localStorage.setItem(PREV, JSON.stringify(S)); } catch (e) { /* full */ } try { rollDay(S); } catch (e) { console.error(e); S.day = todayKey(); } };
setInterval(() => { if (S.day !== todayKey()) { safeRoll(); render(); } else if (!sheetView) { if (tab === 'home') renderWidgets(); else renderPage(); } renderHeader(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (S.day !== todayKey()) safeRoll(); render(); weekly(); renderWeather(); } });

// ---------- automatic weekly copies + weekly backup reminder ----------
const getSnaps = () => { try { return JSON.parse(localStorage.getItem(SNAPS)) || []; } catch (e) { return []; } };
function weeklySnapshot() {
  if (loadFailed || !S.profile) return;
  const snaps = getSnaps();
  if (snaps.length && Date.now() - snaps[0].at < 7 * 864e5) return;
  snaps.unshift({ at: Date.now(), data: JSON.stringify(S) });
  try { localStorage.setItem(SNAPS, JSON.stringify(snaps.slice(0, 4))); } catch (e) { try { localStorage.setItem(SNAPS, JSON.stringify(snaps.slice(0, 1))); } catch (_) { /* full */ } }
}
function backupDue() {
  if (loadFailed || !S.profile || sheetView || S.backupAsk === todayKey()) return;
  const days = S.lastBackup ? (Date.now() - S.lastBackup) / 864e5 : null;
  if (days === null ? Object.keys(S.history).length < 2 : days < 7) return;
  S.backupAsk = todayKey(); save(); openSheet('backupDue');
}
function weekly() { weeklySnapshot(); backupDue(); }

// ---------- shared with section modules ----------
Object.assign(api, {
  render, save, toast, openSheet, closeSheet, refreshSheet, armed, goTab, I, CATS, clockNow, wShow, wLabel, wNum, title, actions, empty,
  setForm(o) { Object.assign(form, o); },
});
// live getters (Object.assign would copy their values once)
Object.defineProperties(api, { form: { get: () => form }, view: { get: () => sheetView }, tab: { get: () => tab } });

// ---------- boot ----------
applyTheme();
render();
renderWeather();
if (loadFailed) toast('Your data couldn’t be opened — it’s kept safe. Don’t start fresh; tell Claude.');
else if (!S.profile) startSetup();
else setTimeout(weekly, 1200);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !sheetView) location.reload(); });
}
