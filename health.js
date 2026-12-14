// Health & Fitness: workouts (live logger, routines, PRs, cardio), food, body weight, wellness check-ins.
import { store, api, SHEETS, ACTS, SUBMITS, PAGES, CARDS, NORMS, on, esc, uid, clamp01, avg, sum, num, today, addDays, fmtD, lastNDays, dayLetter, seg, card, chead, emptyState, bar, stat, lineChart, barChart, pageHead, chips, medsOn, weekStart } from './core.js';

const st = () => store.S;
const r1 = (n) => Math.round((+n || 0) * 10) / 10;
NORMS.push((s) => {
  s.fit ||= { routines: [], custom: [], sessions: [], cardio: [], rest: 90 };
  s.fit.rest ||= 90;
  s.food ||= { log: [], saved: [], goals: { cal: 2200, p: 150, c: 220, f: 70, fib: 30 } };
  s.body ||= { weights: [], goal: null };
  s.well ||= {};
  if (s.live === undefined) s.live = null;
});

// ---------- exercise library ----------
const LIB = {
  Chest: ['Bench press', 'Incline bench press', 'Dumbbell bench press', 'Incline dumbbell press', 'Chest fly', 'Push-up', 'Dip'],
  Back: ['Deadlift', 'Pull-up', 'Chin-up', 'Lat pulldown', 'Barbell row', 'Dumbbell row', 'Seated cable row', 'Face pull'],
  Legs: ['Back squat', 'Front squat', 'Leg press', 'Romanian deadlift', 'Lunge', 'Bulgarian split squat', 'Leg extension', 'Leg curl', 'Hip thrust', 'Calf raise'],
  Shoulders: ['Overhead press', 'Dumbbell shoulder press', 'Lateral raise', 'Rear delt fly', 'Shrug'],
  Arms: ['Barbell curl', 'Dumbbell curl', 'Hammer curl', 'Triceps pushdown', 'Skull crusher', 'Overhead triceps extension'],
  Core: ['Plank', 'Hanging leg raise', 'Cable crunch', 'Ab wheel', 'Russian twist'],
};
const GROUPS = Object.keys(LIB);
const allEx = () => GROUPS.map((g) => [g, [...LIB[g], ...st().fit.custom.filter((c) => c.group === g).map((c) => c.name)]]);
const e1rm = (w, r) => (w > 0 && r > 0 ? w * (1 + r / 30) : 0);
function lastSets(ex) {
  const ss = st().fit.sessions;
  for (let i = ss.length - 1; i >= 0; i--) { const sets = ss[i].sets.filter((x) => x.ex === ex); if (sets.length) return sets; }
  return [];
}
function prOf(ex, sessions = st().fit.sessions) {
  let w = 0, e = 0, r = 0;
  sessions.forEach((s) => s.sets.forEach((x) => { if (x.ex !== ex) return; if (x.w > w) w = x.w; if (!x.w && x.r > r) r = x.r; e = Math.max(e, e1rm(x.w, x.r)); }));
  return { w, e: Math.round(e), r };
}
const setTxt = (x) => (x.w ? `${x.w}×${x.r}` : `${x.r} reps`);

// ---------- live workout ----------
let restEnd = 0;
setInterval(() => {
  const el = document.getElementById('restT'); if (!el) return;
  const left = Math.ceil((restEnd - Date.now()) / 1000);
  el.textContent = left > 0 ? `Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : restEnd ? 'Rest over — next set' : 'Rest timer starts when you check a set';
  el.classList.toggle('on', left > 0);
}, 500);
document.addEventListener('input', (e) => {
  const el = e.target; if (!el.dataset?.set) return;
  const x = st().live?.sets.find((s) => s.id === el.dataset.set); if (!x) return;
  x[el.dataset.k] = num(el.value) || 0; api.save();
});
function newSets(ex) {
  const last = lastSets(ex);
  return (last.length ? last : [{ w: 0, r: 0 }]).map((x) => ({ id: uid(), ex, w: x.w || 0, r: x.r || 0, done: false }));
}
const liveEx = (l) => [...new Set(l.sets.map((x) => x.ex))];

SHEETS.woStart = () => {
  const S = st(), l = S.live;
  if (l) return `${api.title('Workout in progress')}<p class="note"><b>${esc(l.name)}</b> · started ${Math.round((Date.now() - l.start) / 60000)} min ago · ${l.sets.filter((x) => x.done).length} sets done</p>
    <div class="sheet-actions"><button class="btn primary" data-act="sheet" data-arg="woLive">Resume</button></div>`;
  const rts = S.fit.routines.map((r) => `<button class="set-row press" data-act="woBegin" data-arg="${r.id}"><span class="grow"><b>${esc(r.name)}</b><span class="sub">${r.ex.length} exercises · ${esc(r.ex.slice(0, 3).join(', '))}${r.ex.length > 3 ? '…' : ''}</span></span><span style="color:var(--teal);font-weight:700">Start</span></button>`).join('');
  return `${api.title('Start a workout')}${rts || '<p class="sub">No routines yet — start an empty workout or make a routine on the Health tab.</p>'}
    <div class="sheet-actions" style="margin-top:14px"><button class="btn soft" data-act="sheet" data-arg="cardioAdd">Log cardio</button><button class="btn primary" data-act="woBegin" data-arg="">Empty workout</button></div>
    <button class="ghost" style="margin-top:12px" data-act="workout" data-close="1">${S.today.workoutDone ? 'Mark today not done' : 'Just mark today’s workout done'}</button>`;
};
ACTS.woBegin = (rid) => {
  const S = st(), r = S.fit.routines.find((x) => x.id === rid);
  S.live = { name: r?.name || S.workout.name || 'Workout', start: Date.now(), sets: r ? r.ex.flatMap(newSets) : [] };
  restEnd = 0; api.save(); api.openSheet(r ? 'woLive' : 'woPick', { pickFor: 'live' }); return 'nr';
};
SHEETS.woLive = () => {
  const l = st().live; if (!l) return SHEETS.woStart();
  const blocks = liveEx(l).map((ex) => {
    const last = lastSets(ex), pr = prOf(ex);
    const rows = l.sets.filter((x) => x.ex === ex).map((x, i) => `<div class="lset ${x.done ? 'on' : ''}"><span class="n">${i + 1}</span>
      <input id="w-${x.id}" data-set="${x.id}" data-k="w" inputmode="decimal" value="${x.w || ''}" placeholder="lb" aria-label="${esc(ex)} set ${i + 1} weight in pounds"><span class="mut">×</span>
      <input id="r-${x.id}" data-set="${x.id}" data-k="r" inputmode="numeric" value="${x.r || ''}" placeholder="reps" aria-label="${esc(ex)} set ${i + 1} reps">
      <button class="chk-b press" data-act="woSet" data-id="${x.id}" aria-pressed="${x.done}" aria-label="Set ${i + 1} done"><span class="chk">${api.I.check}</span></button>
      <button class="x" data-act="woDelSet" data-id="${x.id}" aria-label="Delete set ${i + 1}">×</button></div>`).join('');
    return `<div class="exb"><div class="exb-h"><b>${esc(ex)}</b><span class="sub">${last.length ? 'Last ' + last.map(setTxt).join(', ') : 'First time'}${pr.w ? ` · PR ${pr.w} lb` : ''}</span></div>${rows}
      <button class="ghost" data-act="woAddSet" data-arg="${esc(ex)}">+ Set</button></div>`;
  }).join('');
  const rest = st().fit.rest;
  return `<h2 id="sheetTitle">${esc(l.name)}</h2><p class="sub" style="margin:-8px 0 10px">Started ${new Date(l.start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · weights in lb</p>
    <div class="rest" id="restT" aria-live="polite">Rest timer starts when you check a set</div>
    <div class="chips" style="margin:8px 0 14px" role="group" aria-label="Rest length">${[60, 90, 120, 180].map((n) => `<button class="chip press ${rest === n ? 'sel' : ''}" data-act="woRest" data-arg="${n}" aria-pressed="${rest === n}">${n < 120 ? n + 's' : n / 60 + ' min'}</button>`).join('')}</div>
    ${blocks || '<p class="sub">No exercises yet.</p>'}
    <button class="btn soft press" style="width:100%;margin-top:8px" data-act="woToPick">+ Add exercise</button>
    <div class="sheet-actions"><button class="btn soft" style="color:var(--rose)" data-act="woDiscard">Discard</button><button class="btn primary" data-act="woFinish">Finish</button></div>`;
};
ACTS.woRest = (n) => { st().fit.rest = +n; api.save(); api.refreshSheet(); return 'nr'; };
ACTS.woToPick = () => { api.openSheet('woPick', { pickFor: 'live' }); return 'nr'; };
ACTS.woSet = (id) => {
  const l = st().live, x = l?.sets.find((s) => s.id === id); if (!x) return 'nr';
  x.w = num(document.getElementById('w-' + id)?.value) || 0; x.r = num(document.getElementById('r-' + id)?.value) || 0;
  if (!x.done && !x.r) { api.toast('Enter reps first'); return 'nr'; }
  x.done = !x.done; if (x.done) restEnd = Date.now() + st().fit.rest * 1000;
  api.save(); api.refreshSheet(); return 'nr';
};
ACTS.woAddSet = (ex) => {
  const l = st().live, mine = l.sets.filter((x) => x.ex === ex), last = mine[mine.length - 1] || { w: 0, r: 0 };
  const at = l.sets.lastIndexOf(last); l.sets.splice(at + 1, 0, { id: uid(), ex, w: last.w, r: last.r, done: false });
  api.save(); api.refreshSheet(); return 'nr';
};
ACTS.woDelSet = (id) => { const l = st().live; l.sets = l.sets.filter((x) => x.id !== id); api.save(); api.refreshSheet(); return 'nr'; };
ACTS.woDiscard = (_, el) => { if (!api.armed(el, 'Tap to discard')) return 'nr'; st().live = null; restEnd = 0; api.closeSheet(); api.toast('Workout discarded'); };
ACTS.woFinish = () => {
  const S = st(), l = S.live, done = l.sets.filter((x) => x.done && x.r > 0);
  if (!done.length) { api.toast('Check off at least one set first'); return 'nr'; }
  const before = {}; liveEx(l).forEach((ex) => { before[ex] = prOf(ex); });
  const sess = { id: uid(), date: today(), name: l.name, min: Math.max(1, Math.round((Date.now() - l.start) / 60000)), sets: done.map(({ ex, w, r }) => ({ ex, w, r })) };
  S.fit.sessions.push(sess);
  const prs = Object.keys(before).filter((ex) => { const a = before[ex], b = prOf(ex); return (a.w || a.r || a.e) && (b.w > a.w || b.e > a.e || b.r > a.r); });
  S.today.workoutDone = true; S.live = null; restEnd = 0;
  api.openSheet('woSummary', { sess: sess.id, prs }); api.render(); return 'nr';
};
SHEETS.woSummary = (f) => {
  const s = st().fit.sessions.find((x) => x.id === f.sess); if (!s) return '';
  const vol = sum(s.sets.map((x) => x.w * x.r));
  return `${api.title('Workout complete')}<div class="stats3">${stat(s.min + ' min', 'Duration')}${stat(s.sets.length, 'Sets')}${stat(Math.round(vol).toLocaleString(), 'lb lifted')}</div>
    ${f.prs?.length ? `<p class="note" style="margin-top:12px"><b style="color:var(--amb)">New personal record${f.prs.length > 1 ? 's' : ''}:</b> ${esc(f.prs.join(', '))}</p>` : ''}
    <p class="sub" style="margin-top:12px">Today’s workout is marked done.</p>
    <div class="sheet-actions"><button class="btn primary" data-act="closeSheet">Done</button></div>`;
};
SHEETS.woPick = (f) => {
  const pickedR = f.pickFor === 'routine' ? f.rex || [] : liveEx(st().live || { sets: [] });
  return `${api.title('Add exercise', f.pickFor === 'routine' ? 'routineEdit' : st().live ? 'woLive' : null)}
    ${allEx().map(([g, list]) => `<div class="field"><label>${g}</label><div class="chips">${list.map((n) => `<button class="chip press ${pickedR.includes(n) ? 'sel' : ''}" data-act="woPickEx" data-arg="${esc(n)}">${esc(n)}</button>`).join('')}</div></div>`).join('')}
    <form id="f-exnew"><div class="field"><label for="xName">Not listed? Add your own</label><input id="xName" maxlength="40" placeholder="e.g. Cable lateral raise" required></div>
    ${chips('xGroup', GROUPS.map((g) => [g, g]), f.xg || 'Chest')}<div class="sheet-actions"><button class="btn primary">Add exercise</button></div></form>`;
};
ACTS.xGroup = (g) => { api.setForm({ xg: g }); api.refreshSheet(); return 'nr'; };
function pickEx(name) {
  const f = api.form;
  if (f.pickFor === 'routine') { f.rex = [...(f.rex || [])]; if (!f.rex.includes(name)) f.rex.push(name); api.openSheet('routineEdit', { keep: 1 }); return; }
  const l = st().live; if (!l) return;
  if (!l.sets.some((x) => x.ex === name)) l.sets.push(...newSets(name));
  api.save(); api.openSheet('woLive');
}
ACTS.woPickEx = (n) => { pickEx(n); return 'nr'; };
SUBMITS['f-exnew'] = () => {
  const name = document.getElementById('xName').value.trim(); if (!name) return false;
  const S = st(); if (!allEx().some(([, l]) => l.includes(name))) S.fit.custom.push({ name, group: api.form.xg || 'Chest' });
  pickEx(name); api.save(); return false;
};

// routines
SHEETS.routineEdit = (f) => {
  const r = st().fit.routines.find((x) => x.id === f.rid);
  const ex = f.rex || [];
  return `${api.title(r ? 'Edit routine' : 'New routine')}<form id="f-routine"><div class="field"><label for="rtName">Name</label><input id="rtName" maxlength="40" required value="${esc(f.rname ?? r?.name ?? '')}" placeholder="e.g. Push day"></div>
    <div class="field"><label>Exercises</label>${ex.map((n, i) => `<div class="tx"><span>${i + 1}. ${esc(n)}</span><span><button type="button" class="x" data-act="rtUp" data-arg="${i}" aria-label="Move ${esc(n)} up">↑</button><button type="button" class="x" data-act="rtDel" data-arg="${i}" aria-label="Remove ${esc(n)}">×</button></span></div>`).join('') || '<p class="sub">None yet.</p>'}
    <button type="button" class="btn soft press" style="width:100%;margin-top:6px" data-act="rtPick">+ Add exercise</button></div>
    ${api.actions('Save routine', 'closeSheet', r ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="rtRemove" data-arg="${r.id}">Delete</button>` : '')}</form>`;
};
const keepName = () => { const v = document.getElementById('rtName')?.value; if (v != null) api.setForm({ rname: v }); };
ACTS.rtNew = () => { api.openSheet('routineEdit', { rid: null, rex: [], rname: '' }); return 'nr'; };
ACTS.rtEdit = (id) => { const r = st().fit.routines.find((x) => x.id === id); api.openSheet('routineEdit', { rid: id, rex: [...r.ex], rname: r.name }); return 'nr'; };
ACTS.rtPick = () => { keepName(); api.openSheet('woPick', { pickFor: 'routine' }); return 'nr'; };
ACTS.rtDel = (i) => { keepName(); api.form.rex.splice(+i, 1); api.refreshSheet(); return 'nr'; };
ACTS.rtUp = (i) => { keepName(); i = +i; const a = api.form.rex; if (i > 0) [a[i - 1], a[i]] = [a[i], a[i - 1]]; api.refreshSheet(); return 'nr'; };
ACTS.rtRemove = (id, el) => { if (!api.armed(el, 'Tap to delete')) return 'nr'; const S = st(); S.fit.routines = S.fit.routines.filter((r) => r.id !== id); api.closeSheet(); api.toast('Routine deleted'); };
SUBMITS['f-routine'] = (_, f) => {
  const name = document.getElementById('rtName').value.trim();
  if (!name || !f.rex?.length) { api.toast('Add a name and at least one exercise'); return false; }
  const S = st(), r = S.fit.routines.find((x) => x.id === f.rid);
  if (r) Object.assign(r, { name, ex: [...f.rex] }); else S.fit.routines.push({ id: uid(), name, ex: [...f.rex] });
  api.toast('Routine saved');
};

// cardio
const CARDIO = ['Run', 'Walk', 'Bike', 'Swim', 'Row', 'Elliptical', 'Hike', 'Other'];
SHEETS.cardioAdd = (f) => `${api.title('Log cardio')}<form id="f-cardio">${chips('cdKind', CARDIO.map((c) => [c, c]), f.kind || 'Run')}
  <div class="grid2" style="margin-top:14px"><div class="field"><label for="cdMin">Minutes</label><input id="cdMin" inputmode="numeric" required></div>
  <div class="field"><label for="cdDist">Distance (mi, optional)</label><input id="cdDist" inputmode="decimal"></div></div>${api.actions('Save')}</form>`;
ACTS.cdKind = (k) => { api.setForm({ kind: k }); api.refreshSheet(); return 'nr'; };
SUBMITS['f-cardio'] = (_, f) => {
  const min = num(document.getElementById('cdMin').value); if (!(min > 0)) { api.toast('Enter minutes'); return false; }
  const S = st(); S.fit.cardio.push({ id: uid(), date: today(), kind: f.kind || 'Run', min, dist: num(document.getElementById('cdDist').value) || 0 });
  S.today.workoutDone = true; api.toast(`${f.kind || 'Run'} logged`);
};

SHEETS.exInfo = (f) => {
  const ex = f.ex, S = st(), pr = prOf(ex);
  const hist = S.fit.sessions.filter((s) => s.sets.some((x) => x.ex === ex)).slice(-16);
  const best = hist.map((s) => Math.max(...s.sets.filter((x) => x.ex === ex).map((x) => x.w || x.r)));
  return `${api.title(esc(ex), f.back || null)}<div class="stats3">${stat(pr.w ? pr.w + ' lb' : '—', 'Heaviest')}${stat(pr.e ? pr.e + ' lb' : '—', 'Est. 1-rep max')}${stat(hist.length, 'Sessions')}</div>
    <div class="field" style="margin-top:14px"><label>Best set each session</label>${lineChart(best, { labels: hist.map((s) => fmtD(s.date)), color: 'var(--teal)', fmt: (v) => v })}</div>
    ${hist.slice().reverse().slice(0, 6).map((s) => `<div class="tx"><span>${fmtD(s.date)}</span><span>${s.sets.filter((x) => x.ex === ex).map(setTxt).join(', ')}</span></div>`).join('') || '<p class="sub">No sets logged yet.</p>'}`;
};
ACTS.exInfo = (ex, el) => { api.openSheet('exInfo', { ex, back: el.dataset.back || null }); return 'nr'; };
SHEETS.exLib = () => `${api.title('Exercise library')}${allEx().map(([g, list]) => `<div class="field"><label>${g}</label>${list.map((n) => { const p = prOf(n);
  return `<button class="set-row press" data-act="exInfo" data-arg="${esc(n)}" data-back="exLib"><span class="grow"><b>${esc(n)}</b><span class="sub">${p.w ? `PR ${p.w} lb · est. max ${p.e} lb` : p.r ? `Best ${p.r} reps` : 'Not logged yet'}</span></span><span class="mut" style="width:18px">${api.I.chev}</span></button>`; }).join('')}</div>`).join('')}`;
SHEETS.sessInfo = (f) => {
  const s = st().fit.sessions.find((x) => x.id === f.id); if (!s) return '';
  const by = {}; s.sets.forEach((x) => (by[x.ex] ||= []).push(x));
  return `${api.title(esc(s.name))}<p class="sub" style="margin-top:-8px">${fmtD(s.date, { weekday: 'long', month: 'short', day: 'numeric' })} · ${s.min} min · ${Math.round(sum(s.sets.map((x) => x.w * x.r))).toLocaleString()} lb</p>
    ${Object.entries(by).map(([ex, xs]) => `<div class="tx"><span>${esc(ex)}</span><span>${xs.map(setTxt).join(', ')}</span></div>`).join('')}
    <div class="sheet-actions"><button class="btn soft" style="color:var(--rose)" data-act="sessDel" data-arg="${s.id}">Delete</button><button class="btn primary" data-act="closeSheet">Close</button></div>`;
};
ACTS.sessDel = (id, el) => { if (!api.armed(el, 'Tap to delete')) return 'nr'; const S = st(); S.fit.sessions = S.fit.sessions.filter((s) => s.id !== id); api.closeSheet(); api.toast('Workout deleted'); };
ACTS.cardioDel = (id) => { const S = st(), i = S.fit.cardio.findIndex((c) => c.id === id), [c] = S.fit.cardio.splice(i, 1); api.toast(`${c.kind} removed`, () => { S.fit.cardio.splice(i, 0, c); api.render(); }); };

function workoutsPage() {
  const S = st(), l = S.live, ws = weekStart();
  const wkSess = S.fit.sessions.filter((s) => s.date >= ws), wkCardio = S.fit.cardio.filter((c) => c.date >= ws);
  const now = l ? card(`${chead(`<span style="color:var(--teal)">${api.I.dumbbell}</span>Workout in progress`)}<p class="sub" style="margin:0 0 12px">${esc(l.name)} · ${l.sets.filter((x) => x.done).length} of ${l.sets.length} sets done</p><button class="btn primary press" style="width:100%" data-act="sheet" data-arg="woLive">Resume workout</button>`)
    : card(`${chead(`<span style="color:var(--teal)">${api.I.dumbbell}</span>Today`, S.today.workoutDone ? '<span class="pill ok">Done</span>' : '')}<p class="sub" style="margin:0 0 12px">${S.workout.name ? 'Plan: ' + esc(S.workout.name) : 'Pick a routine or start an empty workout.'}</p>
      <div class="sheet-actions" style="margin:0"><button class="btn soft press" data-act="sheet" data-arg="cardioAdd">Log cardio</button><button class="btn primary press" data-act="sheet" data-arg="woStart">Start workout</button></div>`);
  const week = card(`${chead('This week')}<div class="stats3">${stat(wkSess.length + wkCardio.length, 'Workouts')}${stat(Math.round(sum(wkSess.flatMap((s) => s.sets.map((x) => x.w * x.r)))).toLocaleString(), 'lb lifted')}${stat(sum(wkCardio.map((c) => c.min)), 'Cardio min')}</div>
    <div class="wkdots">${lastNDays(7).map((d) => { const on = S.fit.sessions.some((s) => s.date === d) || S.fit.cardio.some((c) => c.date === d) || (d === today() && S.today.workoutDone) || !!S.history[d]?.workout; return `<span class="${on ? 'on' : ''}"><i></i>${dayLetter(d)}</span>`; }).join('')}</div>`);
  const rts = card(`${chead('Routines', '<button class="w-link" data-act="rtNew">+ New</button>')}${S.fit.routines.map((r) => `<div class="set-row"><button class="plain grow press" data-act="rtEdit" data-arg="${r.id}"><b>${esc(r.name)}</b><span class="sub">${esc(r.ex.join(', '))}</span></button><button class="btn soft press" data-act="woBegin" data-arg="${r.id}">Start</button></div>`).join('') || '<p class="sub" style="margin:0">Save your usual workouts (e.g. Push, Pull, Legs) to start them in one tap. The logger fills in your weights from last time.</p>'}`);
  const exs = [...new Set(S.fit.sessions.slice().reverse().flatMap((s) => s.sets.map((x) => x.ex)))].slice(0, 6);
  const prs = card(`${chead(`<span style="color:var(--amb)">${api.I.trophy}</span>Personal records`, '<button class="w-link" data-act="sheet" data-arg="exLib">Library</button>')}${exs.map((ex) => { const p = prOf(ex); return `<button class="tx press plain" style="width:100%" data-act="exInfo" data-arg="${esc(ex)}"><span>${esc(ex)}</span><span>${p.w ? `${p.w} lb · max ~${p.e}` : `${p.r} reps`}</span></button>`; }).join('') || '<p class="sub" style="margin:0">Finish a workout to see PRs and progress charts here.</p>'}`);
  const recent = [...S.fit.sessions.map((s) => ({ d: s.date, t: s.name, sub: `${s.sets.length} sets · ${s.min} min`, act: 'sheetSess', id: s.id })), ...S.fit.cardio.map((c) => ({ d: c.date, t: c.kind, sub: `${c.min} min${c.dist ? ` · ${c.dist} mi` : ''}`, act: 'cardioDel', id: c.id, cardio: 1 }))]
    .sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 6);
  const rec = card(`${chead('Recent')}${recent.map((r) => r.cardio ? `<div class="tx"><span>${fmtD(r.d)} · ${esc(r.t)} <span class="mut" style="font-size:12px">${r.sub}</span></span><button class="x" data-act="cardioDel" data-id="${r.id}" aria-label="Delete ${esc(r.t)}">×</button></div>`
    : `<button class="tx press plain" style="width:100%" data-act="sheetSess" data-arg="${r.id}"><span>${fmtD(r.d)} · ${esc(r.t)}</span><span class="mut" style="font-size:12px">${r.sub}</span></button>`).join('') || '<p class="sub" style="margin:0">No workouts logged yet.</p>'}`);
  return now + week + rts + prs + rec;
}
ACTS.sheetSess = (id) => { api.openSheet('sessInfo', { id }); return 'nr'; };

// ---------- food ----------
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const dayFood = (k = today()) => st().food.log.filter((x) => x.date === k);
const tot = (xs) => ({ cal: sum(xs.map((x) => x.cal)), p: sum(xs.map((x) => x.p)), c: sum(xs.map((x) => x.c)), f: sum(xs.map((x) => x.f)), fib: sum(xs.map((x) => x.fib)) });
const MAC = [['p', 'Protein', 'var(--teal)'], ['c', 'Carbs', 'var(--sky)'], ['f', 'Fat', 'var(--amb)'], ['fib', 'Fiber', 'var(--vio)']];
function macroBars(t, g) {
  return `<div class="macros">${MAC.map(([k, n, c]) => `<div><div class="seg-l" style="margin:0"><span>${n}</span><span class="num">${Math.round(t[k])}/${g[k]} g</span></div>${bar(t[k] / g[k], c, 6)}</div>`).join('')}</div>`;
}
CARDS.food = () => {
  const S = st(), t = tot(dayFood()), g = S.food.goals;
  return `<div class="w-head"><div class="w-title"><span style="color:var(--amb)">${api.I.food}</span>Food</div><button class="w-link" data-act="tab" data-arg="health" data-hseg="food">Details</button></div>
    <div class="spend"><div><div class="big num">${Math.round(t.cal).toLocaleString()}<span class="sub" style="font-size:15px;font-family:var(--font)"> / ${g.cal.toLocaleString()} cal</span></div>
    <div class="sub" style="margin-top:4px">${t.cal > g.cal ? `${Math.round(t.cal - g.cal)} over` : `${Math.round(g.cal - t.cal).toLocaleString()} left`}</div></div>
    <button class="btn primary press" data-act="sheet" data-arg="foodAdd">+ Food</button></div>${bar(t.cal / g.cal, t.cal > g.cal ? 'var(--rose)' : 'var(--amb)')}${macroBars(t, g)}`;
};
function foodPage() {
  const S = st(), t = tot(dayFood()), g = S.food.goals;
  const top = card(`${chead(`<span style="color:var(--amb)">${api.I.food}</span>Today`, '<button class="w-link" data-act="sheet" data-arg="nutGoals">Goals</button>')}
    <div class="spend"><div><div class="big num">${Math.round(t.cal).toLocaleString()}<span class="sub" style="font-size:15px;font-family:var(--font)"> / ${g.cal.toLocaleString()} cal</span></div></div></div>${bar(t.cal / g.cal, t.cal > g.cal ? 'var(--rose)' : 'var(--amb)')}${macroBars(t, g)}`);
  const meals = MEALS.map((m) => { const xs = dayFood().filter((x) => x.meal === m);
    return card(`${chead(`${m} <span class="sub" style="font-weight:500">· ${Math.round(sum(xs.map((x) => x.cal)))} cal</span>`, `<button class="w-link" data-act="foodAddMeal" data-arg="${m}">+ Add</button>`)}
      ${xs.map((x) => `<div class="tx"><span>${esc(x.name)} <span class="mut" style="font-size:12px">· ${Math.round(x.p)}p ${Math.round(x.c)}c ${Math.round(x.f)}f</span></span><span>${Math.round(x.cal)} <button class="x" data-act="foodDel" data-id="${x.id}" aria-label="Delete ${esc(x.name)}">×</button></span></div>`).join('') || '<p class="sub" style="margin:0">Nothing logged.</p>'}`); }).join('');
  const days = lastNDays(7), cals = days.map((d) => Math.round(sum(dayFood(d).map((x) => x.cal))));
  const wk = card(`${chead('Last 7 days')}${barChart(cals, days.map(dayLetter), { goal: g.cal, color: 'var(--amb)', fmt: (v) => v + ' cal' })}
    <p class="sub" style="margin:6px 0 0">Average ${Math.round(avg(cals.filter((v) => v > 0))) || 0} cal on logged days · protein avg ${Math.round(avg(days.map((d) => tot(dayFood(d)).p).filter((v) => v > 0))) || 0} g</p>`);
  return top + meals + wk;
}
ACTS.foodAddMeal = (m) => { api.openSheet('foodAdd', { meal: m }); return 'nr'; };
ACTS.foodDel = (id) => { const S = st(), i = S.food.log.findIndex((x) => x.id === id); if (i < 0) return; const [x] = S.food.log.splice(i, 1); api.toast(`${x.name} removed`, () => { S.food.log.splice(i, 0, x); api.render(); }); };
const guessMeal = () => { const h = new Date().getHours(); return h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 21 ? 'Dinner' : 'Snacks'; };
let off = { status: '', results: [] };
SHEETS.foodAdd = (f) => {
  const S = st(), meal = f.meal || guessMeal(), p = f.pre || {};
  const recent = []; S.food.log.slice().reverse().forEach((x) => { if (!recent.some((r) => r.name === x.name) && recent.length < 8) recent.push(x); });
  const quick = [...S.food.saved.map((x) => ({ ...x, saved: 1 })), ...recent.filter((r) => !S.food.saved.some((x) => x.name === r.name))];
  return `${api.title('Log food')}${chips('foodMeal', MEALS.map((m) => [m, m]), meal)}
    ${quick.length ? `<div class="field" style="margin-top:14px"><label>${S.food.saved.length ? 'My foods & recent' : 'Recent'} — tap to log</label><div class="chips">${quick.slice(0, 12).map((x, i) => `<button class="chip press" data-act="foodQuick" data-arg="${i}">${x.saved ? '★ ' : ''}${esc(x.name)} · ${Math.round(x.cal)}</button>`).join('')}</div></div>` : ''}
    <div class="field" style="margin-top:14px"><label for="offQ">Search food database</label><div class="trk-row"><input id="offQ" placeholder="e.g. greek yogurt or 0123456789012" autocomplete="off" style="flex:1"><button type="button" class="btn soft press" data-act="foodSearch">Search</button></div></div>
    ${off.status ? `<p class="sub" style="margin-top:-6px">${esc(off.status)}</p>` : ''}
    ${off.results.map((r, i) => `<button class="set-row press" data-act="foodPick" data-arg="${i}"><span class="grow"><b>${esc(r.name)}</b><span class="sub">${r.cal} cal · ${r.p}p ${r.c}c ${r.f}f · per ${esc(r.per)}</span></span><span style="color:var(--sky);font-weight:700">Use</span></button>`).join('')}
    <form id="f-food" style="margin-top:14px"><div class="field"><label for="fdName">Food</label><input id="fdName" maxlength="60" required value="${esc(p.name || '')}" placeholder="e.g. Chicken & rice bowl"></div>
    <div class="grid2"><div class="field"><label for="fdCal">Calories</label><input id="fdCal" inputmode="decimal" value="${p.cal ?? ''}" required></div><div class="field"><label for="fdServ">Servings</label><input id="fdServ" inputmode="decimal" value="1"></div></div>
    <div class="grid2"><div class="field"><label for="fdP">Protein (g)</label><input id="fdP" inputmode="decimal" value="${p.p ?? ''}"></div><div class="field"><label for="fdC">Carbs (g)</label><input id="fdC" inputmode="decimal" value="${p.c ?? ''}"></div></div>
    <div class="grid2"><div class="field"><label for="fdF">Fat (g)</label><input id="fdF" inputmode="decimal" value="${p.f ?? ''}"></div><div class="field"><label for="fdFib">Fiber (g)</label><input id="fdFib" inputmode="decimal" value="${p.fib ?? ''}"></div></div>
    ${chips('foodSaveIt', [['1', '★ Save to my foods']], f.saveIt ? '1' : '')}
    ${api.actions('Log food')}</form>`;
};
ACTS.foodMeal = (m) => { api.setForm({ meal: m }); api.refreshSheet(); return 'nr'; };
ACTS.foodSaveIt = () => { api.setForm({ saveIt: !api.form.saveIt }); api.refreshSheet(); return 'nr'; };
ACTS.foodQuick = (i) => {
  const S = st(), recent = []; S.food.log.slice().reverse().forEach((x) => { if (!recent.some((r) => r.name === x.name) && recent.length < 8) recent.push(x); });
  const quick = [...S.food.saved, ...recent.filter((r) => !S.food.saved.some((x) => x.name === r.name))], x = quick[+i]; if (!x) return 'nr';
  const meal = api.form.meal || guessMeal();
  S.food.log.push({ id: uid(), date: today(), meal, name: x.name, cal: x.cal, p: x.p, c: x.c, f: x.f, fib: x.fib });
  api.closeSheet(); api.toast(`${x.name} added to ${meal.toLowerCase()}`);
};
const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ''; };
ACTS.foodPick = (i) => {
  const r = off.results[+i]; if (!r) return 'nr';
  api.setForm({ pre: r }); api.refreshSheet();
  setVal('fdName', r.name); setVal('fdCal', r.cal); setVal('fdP', r.p); setVal('fdC', r.c); setVal('fdF', r.f); setVal('fdFib', r.fib); setVal('fdServ', 1);
  document.getElementById('fdServ')?.focus(); return 'nr';
};
const offItem = (p) => {
  const n = p.nutriments || {}, per = n['energy-kcal_serving'] != null ? 'serving' : '100g', g = (k) => +(n[`${k}_${per}`] ?? 0);
  return { name: [p.product_name, (p.brands || '').split(',')[0]].filter(Boolean).join(' · ').slice(0, 60) || 'Unnamed product', cal: Math.round(g('energy-kcal')), p: r1(g('proteins')), c: r1(g('carbohydrates')), f: r1(g('fat')), fib: r1(g('fiber')), per: per === 'serving' ? p.serving_size || '1 serving' : '100 g' };
};
ACTS.foodSearch = async () => {
  const q = (document.getElementById('offQ')?.value || '').trim(); if (!q) { api.toast('Type a food or barcode number'); return 'nr'; }
  if (!navigator.onLine) { off = { status: 'You’re offline — enter it by hand below.', results: [] }; api.refreshSheet(); return 'nr'; }
  off = { status: 'Searching…', results: [] }; api.refreshSheet();
  const F = 'product_name,brands,nutriments,serving_size';
  try {
    if (/^\d{8,14}$/.test(q)) {
      const r = await (await fetch(`https://world.openfoodfacts.org/api/v2/product/${q}.json?fields=${F}`)).json();
      off = r.product ? { status: 'Found by barcode:', results: [offItem(r.product)] } : { status: 'No product with that barcode.', results: [] };
    } else {
      const r = await (await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=10&fields=${F}`)).json();
      const res = (r.products || []).filter((p) => p.product_name && p.nutriments?.['energy-kcal_100g'] != null).map(offItem);
      off = { status: res.length ? 'Tap a result to fill in the form (from Open Food Facts — check the numbers).' : 'No matches — enter it by hand below.', results: res };
    }
  } catch (e) { off = { status: 'The food database didn’t answer — enter it by hand below.', results: [] }; }
  if (api.view === 'foodAdd') api.refreshSheet(); return 'nr';
};
SUBMITS['f-food'] = (_, f) => {
  const g = (id) => num(document.getElementById(id).value) || 0, name = document.getElementById('fdName').value.trim(), sv = g('fdServ') || 1;
  if (!name || !(g('fdCal') >= 0)) { api.toast('Add a name and calories'); return false; }
  const base = { name, cal: g('fdCal'), p: g('fdP'), c: g('fdC'), f: g('fdF'), fib: g('fdFib') }, S = st(), meal = f.meal || guessMeal();
  S.food.log.push({ id: uid(), date: today(), meal, name: sv !== 1 ? `${name} ×${sv}` : name, cal: r1(base.cal * sv), p: r1(base.p * sv), c: r1(base.c * sv), f: r1(base.f * sv), fib: r1(base.fib * sv) });
  if (f.saveIt && !S.food.saved.some((x) => x.name === name)) S.food.saved.push(base);
  off = { status: '', results: [] }; api.toast(`${name} added to ${meal.toLowerCase()}`);
};
SHEETS.nutGoals = (f) => { const g = st().food.goals;
  return `${api.title('Nutrition goals', f.from || null)}<form id="f-nut"><div class="field"><label for="ngCal">Calories per day</label><input id="ngCal" inputmode="numeric" value="${g.cal}"></div>
    <div class="grid2"><div class="field"><label for="ngP">Protein (g)</label><input id="ngP" inputmode="numeric" value="${g.p}"></div><div class="field"><label for="ngC">Carbs (g)</label><input id="ngC" inputmode="numeric" value="${g.c}"></div></div>
    <div class="grid2"><div class="field"><label for="ngF">Fat (g)</label><input id="ngF" inputmode="numeric" value="${g.f}"></div><div class="field"><label for="ngFib">Fiber (g)</label><input id="ngFib" inputmode="numeric" value="${g.fib}"></div></div>
    <p class="sub" style="margin-top:-6px">Not sure? A dietitian or your doctor can help you pick numbers.</p>${api.actions('Save')}</form>`; };
SUBMITS['f-nut'] = () => { const g = st().food.goals; [['cal', 'ngCal'], ['p', 'ngP'], ['c', 'ngC'], ['f', 'ngF'], ['fib', 'ngFib']].forEach(([k, id]) => { const v = num(document.getElementById(id).value); if (v > 0) g[k] = Math.round(v); }); api.toast('Nutrition goals saved'); return api.form.from || undefined; };

// ---------- body ----------
let bodyRange = 90;
const weights = () => st().body.weights.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
SHEETS.weightAdd = () => { const w = weights(), last = w[w.length - 1];
  return `${api.title('Log weight')}<form id="f-weight"><div class="field amount"><label for="bwN">Weight (lb)</label><input id="bwN" inputmode="decimal" required placeholder="${last ? last.lb : '0'}"></div>
    <div class="field"><label for="bwD">Date</label><input id="bwD" type="date" value="${today()}" max="${today()}"></div>${api.actions('Save')}</form>`; };
SUBMITS['f-weight'] = () => {
  const lb = num(document.getElementById('bwN').value), date = document.getElementById('bwD').value || today();
  if (!(lb > 40 && lb < 1000)) { api.toast('Enter your weight in pounds'); return false; }
  const b = st().body; b.weights = b.weights.filter((x) => x.date !== date); b.weights.push({ date, lb: r1(lb) }); api.toast(`${r1(lb)} lb saved`);
};
SHEETS.bodyGoal = () => `${api.title('Goal weight')}<form id="f-bgoal"><div class="field amount"><label for="bgN">Goal (lb)</label><input id="bgN" inputmode="decimal" value="${st().body.goal || ''}" placeholder="Leave blank for none"></div>${api.actions('Save')}</form>`;
SUBMITS['f-bgoal'] = () => { const v = num(document.getElementById('bgN').value); st().body.goal = v > 40 ? r1(v) : null; };
ACTS.bodyRange = (n) => { bodyRange = +n; };
ACTS.weightDel = (d) => { const b = st().body, i = b.weights.findIndex((x) => x.date === d), [x] = b.weights.splice(i, 1); api.toast('Entry removed', () => { b.weights.push(x); api.render(); }); };
function bodyPage() {
  const S = st(), w = weights(), last = w[w.length - 1], from = addDays(today(), -bodyRange), inR = w.filter((x) => x.date >= from);
  const first = inR[0], ch = last && first ? r1(last.lb - first.lb) : 0;
  const top = card(`${chead(`<span style="color:var(--sky)">${api.I.scale}</span>Body weight`, '<button class="w-link" data-act="sheet" data-arg="bodyGoal">Goal</button>')}
    ${last ? `<div class="stats3">${stat(last.lb, 'lb now')}${stat((ch > 0 ? '+' : '') + ch, `lb in ${bodyRange} days`)}${stat(S.body.goal ? r1(Math.abs(last.lb - S.body.goal)) : '—', S.body.goal ? `lb to ${S.body.goal}` : 'No goal set')}</div>` : '<p class="sub" style="margin:0 0 12px">Log your weight to see your trend.</p>'}
    <button class="btn primary press" style="width:100%;margin-top:12px" data-act="sheet" data-arg="weightAdd">+ Log weight</button>`);
  const chart = card(`${chead('Trend', seg('bodyRange', [['30', '30d'], ['90', '90d'], ['365', '1y']], String(bodyRange)))}${lineChart(inR.map((x) => x.lb), { labels: inR.map((x) => fmtD(x.date)), color: 'var(--sky)', goal: S.body.goal, fmt: (v) => v + ' lb' })}`);
  const list = card(`${chead('Entries')}${w.slice().reverse().slice(0, 8).map((x) => `<div class="tx"><span>${fmtD(x.date, { weekday: 'short', month: 'short', day: 'numeric' })}</span><span>${x.lb} lb <button class="x" data-act="weightDel" data-arg="${x.date}" aria-label="Delete entry">×</button></span></div>`).join('') || '<p class="sub" style="margin:0">No entries yet.</p>'}`);
  return top + chart + list;
}

// ---------- wellness ----------
const SC = (k, label, val, words) => `<div class="field"><label>${label}${val ? ` · <span style="color:var(--tx)">${words[val - 1]}</span>` : ''}</label><div class="scale" role="group" aria-label="${label}">${[1, 2, 3, 4, 5].map((v) => `<button type="button" class="press ${val === v ? 'sel' : ''}" data-act="ciSet" data-arg="${k}:${v}" aria-pressed="${val === v}" aria-label="${label} ${v} of 5">${v}</button>`).join('')}</div></div>`;
const W5 = { mood: ['Low', 'Meh', 'Okay', 'Good', 'Great'], energy: ['Drained', 'Low', 'Steady', 'High', 'Charged'], stress: ['Calm', 'Mild', 'Some', 'High', 'Very high'], motivation: ['None', 'Low', 'Some', 'Good', 'Fired up'], sleepQ: ['Awful', 'Poor', 'Okay', 'Good', 'Great'] };
const wd = (k = today()) => (st().well[k] ||= {});
function syncCheckin() {
  const w = wd(), v = (id) => document.getElementById(id)?.value;
  if (v('ciSleep') != null) { const h = num(v('ciSleep')); w.sleepH = h >= 0 && h <= 24 ? h : undefined; }
  if (v('ciJ') != null) w.journal = v('ciJ').slice(0, 2000);
  [1, 2, 3].forEach((i) => { if (v('ciG' + i) != null) (w.grat ||= [])[i - 1] = v('ciG' + i).slice(0, 120); });
}
SHEETS.checkin = () => {
  const S = st(), w = wd();
  return `${api.title('Daily check-in')}<form id="f-checkin">${SC('mood', 'Mood', S.today.mood, W5.mood)}${SC('energy', 'Energy', S.today.energy, W5.energy)}${SC('stress', 'Stress', w.stress, W5.stress)}${SC('motivation', 'Motivation', w.motivation, W5.motivation)}
    <div class="grid2"><div class="field"><label for="ciSleep">Hours slept</label><input id="ciSleep" inputmode="decimal" value="${w.sleepH ?? ''}" placeholder="e.g. 7.5"></div><div></div></div>
    ${SC('sleepQ', 'Sleep quality', w.sleepQ, W5.sleepQ)}
    ${on('journal') ? `<div class="field"><label for="ciJ">Journal (optional)</label><textarea id="ciJ" rows="4" maxlength="2000" placeholder="How did today go?">${esc(w.journal || '')}</textarea></div>
    <div class="field"><label>Three things you’re grateful for</label>${[1, 2, 3].map((i) => `<input id="ciG${i}" maxlength="120" value="${esc(w.grat?.[i - 1] || '')}" placeholder="${i}.">`).join('')}</div>` : ''}
    ${api.actions('Save check-in')}</form>`;
};
ACTS.ciSet = (a) => {
  syncCheckin(); const [k, v] = a.split(':'), S = st();
  if (k === 'mood' || k === 'energy') S.today[k] = S.today[k] === +v ? null : +v; else { const w = wd(); w[k] = w[k] === +v ? undefined : +v; }
  api.save(); const j = document.getElementById('ciJ')?.value; api.refreshSheet(); if (j != null) document.getElementById('ciJ').value = j; return 'nr';
};
SUBMITS['f-checkin'] = () => { syncCheckin(); api.toast('Check-in saved'); };

function dayData(d) {
  const S = st(), h = d === today() ? { ...S.today, workout: S.today.workoutDone } : S.history[d] || {}, w = S.well[d] || {};
  return { mood: h.mood ?? null, energy: h.energy ?? null, water: h.waterMl, workout: !!h.workout || S.fit.sessions.some((s) => s.date === d) || S.fit.cardio.some((c) => c.date === d), sleep: w.sleepH ?? null, stress: w.stress ?? null };
}
export function insights() {
  const S = st(), days = lastNDays(60).map((d) => ({ d, ...dayData(d) })), out = [];
  const cmp = (filterA, filterB, key) => { const a = days.filter((x) => filterA(x) && x[key] != null), b = days.filter((x) => filterB(x) && x[key] != null); return a.length >= 3 && b.length >= 3 ? [avg(a.map((x) => x[key])), avg(b.map((x) => x[key]))] : null; };
  let r = cmp((x) => x.sleep >= 7, (x) => x.sleep != null && x.sleep < 7, 'mood');
  if (r && Math.abs(r[0] - r[1]) >= 0.3) out.push(`Your mood averaged ${r[0].toFixed(1)}/5 after 7+ hours of sleep, vs ${r[1].toFixed(1)} after less.`);
  r = cmp((x) => x.workout, (x) => !x.workout, 'mood');
  if (r && Math.abs(r[0] - r[1]) >= 0.3) out.push(`On workout days your mood averaged ${r[0].toFixed(1)}/5, vs ${r[1].toFixed(1)} on rest days.`);
  r = cmp((x) => x.water >= S.goals.waterMl, (x) => x.water != null && x.water < S.goals.waterMl, 'energy');
  if (r && Math.abs(r[0] - r[1]) >= 0.3) out.push(`Energy averaged ${r[0].toFixed(1)}/5 on days you hit your water goal, vs ${r[1].toFixed(1)} when you didn’t.`);
  r = cmp((x) => x.stress >= 4, (x) => x.stress != null && x.stress < 4, 'sleep');
  if (r && Math.abs(r[0] - r[1]) >= 0.4) out.push(`You slept ${r[0].toFixed(1)} h on average after high-stress days, vs ${r[1].toFixed(1)} h otherwise.`);
  return out;
}
function wellPage() {
  const S = st(), w = wd(), days = lastNDays(14), dd = days.map(dayData);
  const t = S.today, done = t.mood && t.energy && w.sleepH != null;
  const ci = card(`${chead(`<span style="color:var(--vio)">${api.I.face}</span>Today’s check-in`, done ? '<span class="pill ok">Done</span>' : '')}
    <div class="stats3">${stat(t.mood ? W5.mood[t.mood - 1] : '—', 'Mood')}${stat(w.stress ? W5.stress[w.stress - 1] : '—', 'Stress')}${stat(w.sleepH != null ? w.sleepH + ' h' : '—', 'Sleep')}</div>
    <button class="btn ${done ? 'soft' : 'primary'} press" style="width:100%;margin-top:12px" data-act="sheet" data-arg="checkin">${done ? 'Edit check-in' : 'Check in'}</button>`);
  const sl = dd.map((x) => x.sleep);
  const sleep = card(`${chead('Sleep · 14 days')}${barChart(sl.map((v) => v || 0), days.map(dayLetter), { goal: 8, color: 'var(--vio)', fmt: (v) => v + ' h' })}<p class="sub" style="margin:6px 0 0">Average ${avg(sl.filter((v) => v != null)).toFixed(1)} h on ${sl.filter((v) => v != null).length} logged nights</p>`);
  const mood = card(`${chead('Mood & stress · 14 days')}${lineChart(dd.map((x) => x.mood), { labels: days.map((d) => fmtD(d)), color: 'var(--vio)', fmt: (v) => 'Mood ' + v })}${dd.some((x) => x.stress) ? lineChart(dd.map((x) => x.stress), { h: 80, labels: [], color: 'var(--rose)', fmt: (v) => 'Stress ' + v }) : ''}`);
  const ins = insights();
  const insC = card(`${chead(`<span style="color:var(--amb)">${api.I.pulse}</span>Patterns`)}${ins.length ? ins.map((x) => `<p class="ins">${esc(x)}</p>`).join('') : '<p class="sub" style="margin:0">Keep checking in — patterns show up after a week or two of entries.</p>'}<p class="sub" style="margin:8px 0 0;font-size:11px">Patterns from your own entries, not medical advice.</p>`);
  const mlist = medsOn(S, today()), hist = days.slice(0, -1).map((d) => S.history[d]?.meds).filter((m) => m && m.total);
  const adh = hist.length ? Math.round((sum(hist.map((m) => m.taken.length)) / sum(hist.map((m) => m.total))) * 100) : null;
  const meds = card(`${chead(`<span style="color:var(--teal)">${api.I.pill}</span>Medications`, '<button class="w-link" data-act="sheet" data-arg="medList">Manage</button>')}
    ${S.meds.length ? `<div class="stats3">${stat(`${mlist.filter((m) => m.taken).length}/${mlist.length}`, 'Taken today')}${stat(adh != null ? adh + '%' : '—', 'Last 2 weeks')}${stat(S.meds.length, 'Saved')}</div>` : '<p class="sub" style="margin:0">No medications saved.</p>'}`);
  const j = Object.entries(S.well).filter(([, x]) => x.journal || x.grat?.some(Boolean)).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 4);
  const jr = j.length ? card(`${chead('Journal')}${j.map(([d, x]) => `<div class="jr"><b>${fmtD(d, { weekday: 'short', month: 'short', day: 'numeric' })}</b>${x.journal ? `<p>${esc(x.journal)}</p>` : ''}${x.grat?.some(Boolean) ? `<p class="sub">Grateful for: ${esc(x.grat.filter(Boolean).join(' · '))}</p>` : ''}</div>`).join('')}`) : '';
  return ci + sleep + mood + insC + meds + (on('journal') ? jr : '');
}

// ---------- page ----------
let hSeg = 'workouts';
ACTS.hSeg = (k) => { hSeg = k; scrollTo(0, 0); };
document.addEventListener('click', (e) => { const el = e.target.closest('[data-hseg]'); if (el) hSeg = el.dataset.hseg; }, true);
PAGES.health = () => pageHead('Health & Fitness', new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))
  + seg('hSeg', [['workouts', 'Workouts'], ['food', 'Food'], ['body', 'Body'], ['well', 'Wellness']].filter(([k]) => on(k) || k === 'workouts' || k === 'well'), (hSeg = on(hSeg) || hSeg === 'workouts' || hSeg === 'well' ? hSeg : 'workouts'))
  + `<div class="pg">${{ workouts: workoutsPage, food: foodPage, body: bodyPage, well: wellPage }[hSeg]()}</div>`;
