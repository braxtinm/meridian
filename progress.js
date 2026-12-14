// Progress: XP & levels, achievements, life goals with milestones, evening review, reports, insights, settings.
import { store, api, SHEETS, ACTS, SUBMITS, PAGES, NORMS, on, esc, uid, clamp01, avg, sum, today, addDays, parseD, fmtD, lastNDays, seg, card, chead, bar, stat, lineChart, barChart, pageHead, chips, money0 } from './core.js';
import { insights } from './health.js';

const st = () => store.S;
NORMS.push((s) => {
  s.glist ||= []; s.reviews ||= {};
  // build 6: trim the app — these start switched off (turn them back on in Settings → Features)
  if (!s.offSet) { s.off = { networth: true, debts: true, xp: true, journal: true, ...(s.off || {}) }; (s.hidden ||= {}).quote = true; s.offSet = 1; }
  s.off ||= {};
  if (!s.moneyOffSet) { s.off.money = true; s.moneyOffSet = 1; } // build 7: Finances switched off (turn back on in Features)
});
const FEATS = [['money', 'Finances', 'Spending, bills and budgets tab'], ['food', 'Food & nutrition', 'Meals, calories, macros'], ['body', 'Body weight', 'Weight log and trend'], ['journal', 'Journal & gratitude', 'Extra fields in the daily check-in'],
  ['review', 'Evening review', 'End-of-day reflection'], ['goals', 'Life goals', 'Goals with milestones'], ['xp', 'Levels & achievements', 'XP, levels and badges'],
  ['savings', 'Savings goals', 'Track saving for something'], ['debts', 'Debts', 'Loans and card balances'], ['networth', 'Accounts & net worth', 'Balances you type in']];
SHEETS.features = (f) => `${api.title('Features', f.from || null)}<p class="sub" style="margin-top:-8px">Turn off what you don’t use. Nothing is deleted — turn it back on any time.</p>
  ${FEATS.map(([k, n, d]) => `<button class="set-row press" data-act="feat" data-arg="${k}" role="switch" aria-checked="${on(k)}"><span class="grow"><b>${n}</b><span class="sub">${d}</span></span><span class="sw-tg ${on(k) ? 'on' : ''}"><i></i></span></button>`).join('')}`;
ACTS.feat = (k) => { const S = st(); S.off[k] = !S.off[k]; if (k === 'food') S.hidden.food = S.off.food; api.render(); api.refreshSheet(); return 'nr'; };

// ---------- XP ----------
export function xpTotal() {
  const S = st();
  let xp = sum(Object.values(S.history).map((h) => h.score || 0));
  xp += sum(Object.values(S.history).map((h) => (h.habits?.done?.length || 0) * 10));
  xp += S.fit.sessions.length * 50 + S.fit.cardio.length * 30;
  xp += Object.values(S.well).filter((w) => w.sleepH != null || w.stress || w.journal).length * 15;
  xp += new Set(S.food.log.map((x) => x.date)).size * 10;
  xp += Object.keys(S.reviews).length * 20;
  xp += sum(S.glist.map((g) => g.ms.filter((m) => m.done).length * 40 + (g.done ? 150 : 0)));
  xp += S.savings.filter((g) => g.saved >= g.target).length * 200;
  return Math.round(xp);
}
// level L needs 100·L·(L−1)/2 XP in total: 0, 100, 300, 600, 1000…
export const levelOf = (xp) => { const L = Math.floor((1 + Math.sqrt(1 + (8 * xp) / 100)) / 2); const lo = (100 * L * (L - 1)) / 2, hi = (100 * (L + 1) * L) / 2; return { L, into: xp - lo, need: hi - lo }; };

// ---------- achievements ----------
const maxStreak = () => Math.max(0, ...st().habits.map((h) => h.best || h.streak || 0));
const gallonDays = () => { const S = st(), g = 128 * 29.5735 - 40; return Object.values(S.history).filter((h) => h.waterMl >= g).length + (S.today.waterMl >= g ? 1 : 0); };
const ACH_ALL = [
  ['first-day', 'Day one', 'Finish your first full day', () => Object.keys(st().history).length >= 1],
  ['week', 'One week in', 'Use Meridian for 7 days', () => Object.keys(st().history).length >= 7],
  ['month', 'Habit of tracking', 'Use Meridian for 30 days', () => Object.keys(st().history).length >= 30],
  ['perfect', 'Perfect day', 'Hit 100% of your daily goals', () => Object.values(st().history).some((h) => h.score >= 100)],
  ['streak7', 'On a roll', 'Keep a habit for 7 days', () => maxStreak() >= 7],
  ['streak30', 'Unbreakable', 'Keep a habit for 30 days', () => maxStreak() >= 30],
  ['gallon', 'Hydrated', 'Drink a gallon in a day', () => gallonDays() >= 1],
  ['gallon7', 'Well watered', 'Drink a gallon on 7 days', () => gallonDays() >= 7],
  ['lift1', 'First lift', 'Log your first workout', () => st().fit.sessions.length + st().fit.cardio.length >= 1],
  ['lift25', 'Regular', 'Log 25 workouts', () => st().fit.sessions.length + st().fit.cardio.length >= 25],
  ['lift100', 'Iron will', 'Log 100 workouts', () => st().fit.sessions.length + st().fit.cardio.length >= 100],
  ['food7', 'Mindful eater', 'Log food on 7 days', () => new Set(st().food.log.map((x) => x.date)).size >= 7],
  ['checkin7', 'Self-aware', 'Do 7 check-ins', () => Object.values(st().well).filter((w) => w.sleepH != null || w.stress).length >= 7],
  ['review7', 'Reflective', 'Do 7 evening reviews', () => Object.keys(st().reviews).length >= 7],
  ['budget', 'Under budget', 'Finish a month under budget', () => { const S = st(), m = new Date(); m.setDate(0); const k = m.toLocaleDateString('en-CA').slice(0, 7); const sp = sum(S.tx.filter((t) => t.type !== 'income' && t.date.startsWith(k)).map((t) => t.amt)); return Object.keys(S.history).some((d) => d.startsWith(k)) && sp > 0 && sp <= S.goals.monthly; }],
  ['saver', 'Saver', 'Reach a savings goal', () => st().savings.some((g) => g.saved >= g.target)],
  ['debtfree', 'Debt slayer', 'Pay off a debt', () => st().debts.some((d) => d.start > 0 && d.bal <= 0)],
  ['goal', 'Goal getter', 'Complete a life goal', () => st().glist.some((g) => g.done)],
  ['backup', 'Safe keeper', 'Make a backup', () => !!st().lastBackup],
];
const ACH_MONEY = { budget: 'money', saver: 'savings', debtfree: 'debts' };
const achList = () => ACH_ALL.filter(([id]) => !ACH_MONEY[id] || (on('money') && on(ACH_MONEY[id])));

// ---------- life goals ----------
const AREAS = ['Health', 'Fitness', 'Money', 'Mind', 'Career', 'Relationships', 'Other'];
SHEETS.lgEdit = (f) => {
  const g = st().glist.find((x) => x.id === f.id) || {}, ms = f.ms || [];
  return `${api.title(g.id ? 'Edit goal' : 'New goal')}<form id="f-lg"><div class="field"><label for="lgT">Goal</label><input id="lgT" maxlength="60" required value="${esc(f.gt ?? g.title ?? '')}" placeholder="e.g. Run a 10K"></div>
    <div class="field"><label>Area</label>${chips('lgArea', AREAS.map((a) => [a, a]), f.area || g.area || 'Health')}</div>
    <div class="field"><label for="lgD">Target date (optional)</label><input id="lgD" type="date" value="${f.gd ?? g.due ?? ''}"></div>
    <div class="field"><label>Milestones</label>${ms.map((m, i) => `<div class="tx"><span>${esc(m.t)}</span><button type="button" class="x" data-act="lgMsDel" data-arg="${i}" aria-label="Remove ${esc(m.t)}">×</button></div>`).join('')}
    <div class="trk-row"><input id="lgM" maxlength="60" placeholder="e.g. Run 5K without stopping" style="flex:1"><button type="button" class="btn soft press" data-act="lgMsAdd">Add</button></div></div>
    ${api.actions('Save goal', 'closeSheet', g.id ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="lgRemove" data-arg="${g.id}">Delete</button>` : '')}</form>`;
};
const keepLg = () => api.setForm({ gt: document.getElementById('lgT')?.value, gd: document.getElementById('lgD')?.value });
ACTS.lgNew = () => { api.openSheet('lgEdit', { id: null, ms: [], area: null, gt: undefined, gd: undefined }); return 'nr'; };
ACTS.lgOpen = (id) => { const g = st().glist.find((x) => x.id === id); api.openSheet('lgEdit', { id, ms: g.ms.map((m) => ({ ...m })), area: g.area, gt: undefined, gd: undefined }); return 'nr'; };
ACTS.lgArea = (a) => { keepLg(); api.setForm({ area: a }); api.refreshSheet(); return 'nr'; };
ACTS.lgMsAdd = () => { const el = document.getElementById('lgM'), t = el?.value.trim(); if (!t) return 'nr'; keepLg(); api.form.ms.push({ id: uid(), t, done: false }); el.value = ''; api.refreshSheet(); document.getElementById('lgM').value = ''; document.getElementById('lgM').focus(); return 'nr'; };
ACTS.lgMsDel = (i) => { keepLg(); api.form.ms.splice(+i, 1); api.refreshSheet(); return 'nr'; };
ACTS.lgRemove = (id, el) => { if (!api.armed(el, 'Tap to delete')) return 'nr'; const S = st(); S.glist = S.glist.filter((g) => g.id !== id); api.closeSheet(); };
SUBMITS['f-lg'] = (_, f) => {
  const title = document.getElementById('lgT').value.trim(); if (!title) return false;
  const pending = document.getElementById('lgM').value.trim(); if (pending) f.ms.push({ id: uid(), t: pending, done: false });
  const S = st(), g = S.glist.find((x) => x.id === f.id), data = { title, area: f.area || g?.area || 'Health', due: document.getElementById('lgD').value || null, ms: f.ms };
  if (g) Object.assign(g, data); else S.glist.push({ id: uid(), done: false, created: today(), ...data });
  api.toast('Goal saved');
};
ACTS.lgMs = (a) => {
  const [gid, mid] = a.split(':'), g = st().glist.find((x) => x.id === gid), m = g?.ms.find((x) => x.id === mid); if (!m) return 'nr';
  m.done = !m.done; if (m.done) api.toast(on('xp') ? '+40 XP · milestone done' : 'Milestone done');
};
ACTS.lgDone = (id) => { const g = st().glist.find((x) => x.id === id); g.done = !g.done; if (g.done) api.toast(`${on('xp') ? '+150 XP · ' : ''}${g.title} complete!`); };

// ---------- evening review ----------
SHEETS.review = () => {
  const r = st().reviews[today()] || {}, f = api.form, rating = f.rating ?? r.rating;
  return `${api.title('Evening review')}<form id="f-review"><div class="field"><label>How was today?</label><div class="scale" role="group" aria-label="Rating">${[1, 2, 3, 4, 5].map((v) => `<button type="button" class="press ${rating === v ? 'sel' : ''}" data-act="rvRate" data-arg="${v}" aria-pressed="${rating === v}" aria-label="${v} of 5">${['😞', '😕', '😐', '🙂', '😄'][v - 1]}</button>`).join('')}</div></div>
    <div class="field"><label for="rvWell">What went well?</label><textarea id="rvWell" rows="3" maxlength="600">${esc(r.well || '')}</textarea></div>
    <div class="field"><label for="rvBetter">What could be better?</label><textarea id="rvBetter" rows="3" maxlength="600">${esc(r.better || '')}</textarea></div>
    <div class="field"><label for="rvTom">Top priority for tomorrow</label><input id="rvTom" maxlength="100" value="${esc(r.tomorrow || '')}"></div>
    ${api.actions('Save review')}</form>`;
};
ACTS.rvRate = (v) => { const a = document.getElementById('rvWell')?.value, b = document.getElementById('rvBetter')?.value; api.setForm({ rating: +v }); api.refreshSheet(); if (a != null) { document.getElementById('rvWell').value = a; document.getElementById('rvBetter').value = b; } return 'nr'; };
SUBMITS['f-review'] = (_, f) => {
  const S = st(), old = S.reviews[today()] || {};
  S.reviews[today()] = { rating: f.rating ?? old.rating ?? null, well: document.getElementById('rvWell').value.trim(), better: document.getElementById('rvBetter').value.trim(), tomorrow: document.getElementById('rvTom').value.trim() };
  api.toast(old.well || old.rating ? 'Review updated' : on('xp') ? 'Review saved · +20 XP' : 'Review saved');
};

// ---------- reports ----------
let rRange = 'week';
function dayRows(n) {
  const S = st();
  return lastNDays(n).map((d) => {
    const h = S.history[d], w = S.well[d] || {};
    const isT = d === today();
    return { d, score: h?.score ?? null, water: isT ? S.today.waterMl : h?.waterMl ?? null, mood: isT ? S.today.mood : h?.mood ?? null, sleep: w.sleepH ?? null,
      habits: h?.habits?.total ? h.habits.done.length / h.habits.total : null,
      spent: sum(S.tx.filter((t) => t.date === d && t.type !== 'income').map((t) => t.amt)),
      wo: S.fit.sessions.filter((s) => s.date === d).length + S.fit.cardio.filter((c) => c.date === d).length + (!isT && h?.workout && !S.fit.sessions.some((s) => s.date === d) && !S.fit.cardio.some((c) => c.date === d) ? 1 : 0) + (isT && S.today.workoutDone && !S.fit.sessions.some((s) => s.date === d) && !S.fit.cardio.some((c) => c.date === d) ? 1 : 0) };
  });
}
const av = (xs) => { const v = xs.filter((x) => x != null); return v.length ? avg(v) : null; };
function report() {
  const S = st(), n = { week: 7, month: 30, year: 365 }[rRange], rows = dayRows(n);
  const sc = av(rows.map((r) => r.score)), mood = av(rows.map((r) => r.mood)), sleep = av(rows.map((r) => r.sleep)), water = av(rows.map((r) => r.water)), hab = av(rows.map((r) => r.habits));
  const wo = sum(rows.map((r) => r.wo)), spent = sum(rows.map((r) => r.spent)), logged = rows.filter((r) => r.score != null).length;
  let chart;
  if (rRange === 'year') {
    const ms = Array.from({ length: 12 }, (_, i) => { const d = parseD(today()); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); return d.toLocaleDateString('en-CA').slice(0, 7); });
    chart = barChart(ms.map((m) => Math.round(av(rows.filter((r) => r.d.startsWith(m)).map((r) => r.score)) || 0)), ms.map((m) => parseD(m + '-01').toLocaleDateString('en-US', { month: 'narrow' })), { color: 'var(--teal)', fmt: (v) => v + '%' });
  } else chart = lineChart(rows.map((r) => r.score), { labels: rows.map((r) => fmtD(r.d)), color: 'var(--teal)', fmt: (v) => v + '%' });
  const wv = (ml) => (ml == null ? '—' : `${api.wShow(ml)} ${api.wLabel(api.wNum(ml))}`);
  return card(`${chead('Report', seg('rRange', [['week', 'Week'], ['month', 'Month'], ['year', 'Year']], rRange))}
    <div class="field" style="margin:0"><label>Daily score</label>${logged ? chart : '<p class="sub chart-empty">Scores appear after your first full day.</p>'}</div>
    <div class="stats3" style="margin-top:12px">${stat(sc != null ? Math.round(sc) + '%' : '—', 'Avg score')}${stat(wo, 'Workouts')}${on('money') ? stat(money0(spent), 'Spent') : stat(rows.filter((r) => S.well[r.d] && (S.well[r.d].sleepH != null || S.well[r.d].stress)).length, 'Check-ins')}</div>
    <div class="stats3" style="margin-top:10px">${stat(hab != null ? Math.round(hab * 100) + '%' : '—', 'Habits done')}${stat(wv(water), 'Water / day')}${stat(sleep != null ? sleep.toFixed(1) + ' h' : '—', 'Sleep')}</div>
    <div class="stats3" style="margin-top:10px">${stat(mood != null ? mood.toFixed(1) + '/5' : '—', 'Mood')}${stat(logged, 'Days tracked')}${stat(Object.keys(S.reviews).filter((d) => d >= addDays(today(), -n + 1)).length, 'Reviews')}</div>`);
}
ACTS.rRange = (r) => { rRange = r; };
function moreInsights() {
  const S = st(), out = [...insights()], rows = dayRows(90).filter((r) => r.score != null);
  if (rows.length >= 14) {
    const by = [0, 1, 2, 3, 4, 5, 6].map((i) => av(rows.filter((r) => parseD(r.d).getDay() === i).map((r) => r.score)));
    const ok = by.map((v, i) => [v, i]).filter(([v]) => v != null).sort((a, b) => b[0] - a[0]);
    const names = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
    if (ok.length >= 5 && ok[0][0] - ok[ok.length - 1][0] >= 8) out.push(`Your best days are ${names[ok[0][1]]} (${Math.round(ok[0][0])}% avg); ${names[ok[ok.length - 1][1]]} are the toughest (${Math.round(ok[ok.length - 1][0])}%).`);
  }
  const m = today().slice(0, 7), by = {}; S.tx.filter((t) => t.type !== 'income' && t.date.startsWith(m)).forEach((t) => { by[t.cat] = (by[t.cat] || 0) + t.amt; });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  if (on('money') && top && top[1] > 0) out.push(`${top[0]} is your biggest spending category this month at ${money0(top[1])}.`);
  const hs = S.habits.filter((h) => h.streak >= 3).sort((a, b) => b.streak - a.streak)[0];
  if (hs) out.push(`Your longest active streak: ${hs.name} — ${hs.streak} days. Keep it going.`);
  return out;
}

// ---------- page ----------
const row = (arg, ic, c, t, sub) => `<button class="set-row press" data-act="sheet" data-arg="${arg}"><span class="ic" style="color:${c}">${ic}</span><span class="grow"><b>${t}</b><span class="sub">${sub}</span></span><span class="mut" style="width:18px">${api.I.chev}</span></button>`;
PAGES.you = () => {
  const S = st(), xp = xpTotal(), lv = levelOf(xp), earned = achList().filter((a) => a[3]());
  const lvl = card(`<div class="lvl"><div class="lvl-badge"><small>Level</small><b class="num">${lv.L}</b></div><div class="grow"><b style="font-size:17px">${S.profile?.name ? esc(S.profile.name) : 'Your progress'}</b>
    <div class="sub">${xp.toLocaleString()} XP · ${lv.need - lv.into} XP to level ${lv.L + 1}</div>${bar(lv.into / lv.need, 'var(--vio)')}</div></div>
    <p class="sub" style="margin:4px 0 0;font-size:12px">Earn XP for daily scores, habits, workouts, check-ins, food logs, reviews and goals.</p>`);
  const evening = new Date().getHours() >= 17, rv = S.reviews[today()];
  const review = card(`${chead(`<span style="color:var(--amb)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg></span>Evening review`, rv ? '<span class="pill ok">Done</span>' : '')}
    <p class="sub" style="margin:0 0 12px">${rv ? (rv.tomorrow ? `Tomorrow’s priority: <b style="color:var(--tx)">${esc(rv.tomorrow)}</b>` : 'Reviewed today.') : evening ? 'Take two minutes to look back on today.' : 'Best done in the evening — what went well, what to improve.'}</p>
    <button class="btn ${rv ? 'soft' : evening ? 'primary' : 'soft'} press" style="width:100%" data-act="sheet" data-arg="review">${rv ? 'Edit review' : 'Start review'}</button>`, evening && !rv ? 'glow' : '');
  const goals = card(`${chead(`<span style="color:var(--teal)">${api.I.target}</span>Goals`, '<button class="w-link" data-act="lgNew">+ New</button>')}${S.glist.slice().sort((a, b) => a.done - b.done).map((g) => { const p = g.ms.length ? g.ms.filter((m) => m.done).length / g.ms.length : g.done ? 1 : 0;
    return `<div class="goalb ${g.done ? 'done' : ''}"><div class="set-row" style="border:0;min-height:0;padding:4px 0"><button class="plain grow press" data-act="lgOpen" data-arg="${g.id}"><b>${esc(g.title)}</b><span class="sub">${g.area}${g.due ? ' · by ' + fmtD(g.due, { month: 'short', day: 'numeric', year: 'numeric' }) : ''} · ${Math.round(p * 100)}%</span></button>
      <button class="btn soft press" data-act="lgDone" data-arg="${g.id}">${g.done ? 'Reopen' : 'Complete'}</button></div>${bar(p, g.done ? 'var(--teal)' : 'var(--sky)', 6)}
      ${g.done ? '' : g.ms.map((m) => `<button class="ms press ${m.done ? 'on' : ''}" data-act="lgMs" data-arg="${g.id}:${m.id}" aria-pressed="${m.done}"><span class="chk">${api.I.check}</span>${esc(m.t)}</button>`).join('')}</div>`; }).join('') || '<p class="sub" style="margin:0">Set a bigger goal and break it into milestones.</p>'}`);
  const ins = moreInsights();
  const insC = card(`${chead(`<span style="color:var(--amb)">${api.I.pulse}</span>Insights`)}${ins.length ? ins.map((x) => `<p class="ins">${esc(x)}</p>`).join('') : '<p class="sub" style="margin:0">Insights appear as you log more days.</p>'}`);
  const ach = card(`${chead(`<span style="color:var(--amb)">${api.I.trophy}</span>Achievements`, `<span class="sub">${earned.length}/${achList().length}</span>`)}<div class="ach">${achList().map((a) => { const on = earned.includes(a); return `<div class="${on ? 'on' : ''}" title="${a[2]}"><span>${on ? api.I.trophy : api.I.target}</span><b>${a[1]}</b><small>${a[2]}</small></div>`; }).join('')}</div>`);
  const lb = S.lastBackup ? `Last backup ${new Date(S.lastBackup).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'No backup yet';
  const set = card(`${chead(`<span style="color:var(--mut)">${api.I.gear}</span>Settings`)}
    ${row('goals', api.I.user, 'var(--sky)', 'Profile & goals', `${S.goals.steps.toLocaleString()} steps · ${on('money') ? money0(S.goals.daily) + '/day' : 'water & more'}`)}
    ${row('medList', api.I.pill, 'var(--teal)', 'Medications', `${S.meds.length} saved`)}
    ${row('habitList', api.I.flame, 'var(--vio)', 'Habits', `${S.habits.length} daily habits`)}
    ${on('food') ? row('nutGoals', api.I.food, 'var(--amb)', 'Nutrition goals', `${S.food.goals.cal.toLocaleString()} cal`) : ''}
    ${!on('money') ? '' : row('budgets', api.I.wallet, 'var(--amb)', 'Budgets', `${money0(S.goals.monthly)} a month`)}
    ${row('features', api.I.plusSq || api.I.gear, 'var(--vio)', 'Features', `${FEATS.filter(([k]) => on(k)).length} of ${FEATS.length} on`)}
    ${row('backup', api.I.shield, 'var(--teal)', 'Backup & restore', lb)}
    ${row('appearance', api.I.half, 'var(--amb)', 'Appearance', 'Light, dark & color themes')}
    ${row('you', api.I.gear, 'var(--mut)', 'All settings', 'Workout plan, erase data')}`);
  return pageHead('Progress', on('xp') ? `Level ${lv.L} · ${earned.length} achievements` : new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))
    + `<div class="pg">${on('xp') ? lvl : ''}${on('review') ? review : ''}${report()}${on('goals') ? goals : ''}${insC}${on('xp') ? ach : ''}${set}</div>`;
};
