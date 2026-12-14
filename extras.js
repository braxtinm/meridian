// Home cards: to-do list (unfinished tasks carry over) and quit counter (days since + money saved).
import { store, api, SHEETS, ACTS, SUBMITS, CARDS, NORMS, esc, uid, num, today, addDays, money0, bar, emptyState } from './core.js';

const st = () => store.S;
NORMS.push((s) => {
  s.todos ||= []; s.quits ||= [];
  for (const [id, after] of [['todo', 'next'], ['quit', 'habits']]) if (!s.order.includes(id)) { const i = s.order.indexOf(after); s.order.splice(i < 0 ? s.order.length : i + 1, 0, id); }
  const cut = addDays(today(), -30); s.todos = s.todos.filter((t) => !t.done || (t.doneOn || '') >= cut); // finished tasks are kept 30 days
});
const ic = {
  todo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5 2.5-2.5"/><circle cx="5" cy="18" r="1.3"/></svg>',
  quit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/></svg>',
};
const head = (icon, color, title, link, act, arg = '') => `<div class="w-head"><div class="w-title"><span style="color:${color}">${icon}</span>${title}</div>${link ? `<button class="w-link" data-act="${act}" data-arg="${arg}">${link}</button>` : ''}</div>`;

// ---------- to-do ----------
const visible = () => st().todos.filter((t) => !t.done || t.doneOn === today());
const row = (t, i, big) => `<div class="todo ${t.done ? 'on' : ''}"><button class="list-row press" data-act="todo" data-id="${t.id}" aria-pressed="${!!t.done}"><span class="chk">${api.I.check}</span>
  <span class="grow"><b>${esc(t.t)}</b>${!t.done && t.added < today() ? `<span class="sub">From ${t.added === addDays(today(), -1) ? 'yesterday' : new Date(t.added + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>` : ''}</span></button>
  ${big ? `<button class="x" data-act="todoUp" data-id="${t.id}" aria-label="Move ${esc(t.t)} up" ${i ? '' : 'disabled style="opacity:.25"'}>↑</button><button class="x" data-act="todoDel" data-id="${t.id}" aria-label="Delete ${esc(t.t)}">×</button>` : ''}</div>`;
CARDS.todo = () => {
  const v = visible(), open = v.filter((t) => !t.done), done = v.filter((t) => t.done);
  if (!v.length) return head(ic.todo, 'var(--sky)', 'To-do', '', '') + emptyState('What are the top things you want to get done today?', 'sheet', 'todos', '+ Add tasks');
  const list = [...open.slice(0, 5), ...done].map((t, i) => row(t, i, false)).join('');
  return head(ic.todo, 'var(--sky)', `To-do <span class="sub" style="font-weight:500">· ${done.length}/${v.length}</span>`, 'Edit', 'sheet', 'todos') + list
    + (open.length > 5 ? `<button class="ghost" data-act="sheet" data-arg="todos">+${open.length - 5} more</button>` : '')
    + `<button class="ghost" data-act="sheet" data-arg="todos">+ Add task</button>`;
};
SHEETS.todos = () => {
  const v = visible(), open = v.filter((t) => !t.done), done = v.filter((t) => t.done);
  return `${api.title('To-do')}<form id="f-todo"><div class="trk-row"><input id="tdT" maxlength="80" placeholder="Add a task" autocomplete="off" style="flex:1;height:52px;border-radius:14px;border:1px solid var(--bd);background:var(--gl2);padding:0 14px;font-size:17px;outline:none"><button class="btn primary press">Add</button></div></form>
    <div style="margin-top:12px">${open.map((t, i) => row(t, i, true)).join('') || '<p class="sub">Nothing left — nice.</p>'}</div>
    ${done.length ? `<div class="field" style="margin-top:14px"><label>Done today</label>${done.map((t, i) => row(t, i + 1, true)).join('')}</div>` : ''}
    <p class="sub" style="margin-top:12px;font-size:12px">Unfinished tasks carry over to tomorrow. Put the most important ones at the top.</p>`;
};
SUBMITS['f-todo'] = () => {
  const el = document.getElementById('tdT'), t = el.value.trim(); if (!t) return false;
  st().todos.push({ id: uid(), t, done: false, added: today() });
  api.save(); api.render(); api.refreshSheet(); const n = document.getElementById('tdT'); n.value = ''; n.focus(); return false;
};
ACTS.todo = (id) => { const t = st().todos.find((x) => x.id === id); if (!t) return; t.done = !t.done; t.doneOn = t.done ? today() : undefined; };
ACTS.todoDel = (id) => { const S = st(), i = S.todos.findIndex((t) => t.id === id), [t] = S.todos.splice(i, 1); api.toast(`${t.t} deleted`, () => { S.todos.splice(i, 0, t); api.render(); api.refreshSheet(); }); };
ACTS.todoUp = (id) => {
  const S = st(), open = S.todos.filter((t) => !t.done), i = open.findIndex((t) => t.id === id); if (i < 1) return;
  const a = S.todos.indexOf(open[i - 1]), b = S.todos.indexOf(open[i]); [S.todos[a], S.todos[b]] = [S.todos[b], S.todos[a]];
};

// ---------- quit counter ----------
const MILES = [1, 3, 7, 14, 30, 60, 90, 180, 365, 730, 1095];
const since = (q) => Math.max(0, Date.now() - q.start);
function span(ms) {
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return d ? `${d} day${d === 1 ? '' : 's'}${d < 30 ? ` ${h} h` : ''}` : h ? `${h} h ${m} min` : `${m} min`;
}
function quitBlock(q) {
  const ms = since(q), days = ms / 864e5, next = MILES.find((x) => x > days) || Math.ceil(days / 365 + 1) * 365, prev = [0, ...MILES].filter((x) => x <= days).pop() || 0;
  const saved = q.cost ? (ms / 864e5) * q.cost : 0, best = Math.max(q.best || 0, ms);
  return `<div class="quit"><button class="plain press" data-act="quitEdit" data-id="${q.id}" aria-label="Edit ${esc(q.name)}"><span class="sub" style="font-weight:600;display:block">${esc(q.name)}</span>
    <span class="big num" style="display:block;font-size:28px">${span(ms)}</span></button>
    <div class="sub" style="margin:2px 0 0">${saved >= 1 ? `<b style="color:var(--teal)">${money0(saved)} saved</b> · ` : ''}Next: ${next} day${next === 1 ? '' : 's'}${best > ms + 864e5 ? ` · Best ${span(best).replace(/ \d+ h$/, '')}` : ''}</div>
    ${bar((days - prev) / (next - prev), 'var(--teal)', 6)}
    <button class="ghost" style="color:var(--rose)" data-act="quitSlip" data-id="${q.id}">I slipped — restart</button></div>`;
}
CARDS.quit = () => {
  const S = st();
  if (!S.quits.length) return head(ic.quit, 'var(--rose)', 'Quit counter', '', '') + emptyState('Quitting something — vaping, soda, junk food? Track the days since and money saved.', 'quitNew', '', '+ Start a counter');
  return head(ic.quit, 'var(--rose)', 'Quit counter', '+ Add', 'quitNew') + S.quits.map(quitBlock).join('');
};
SHEETS.quitEdit = (f) => {
  const q = st().quits.find((x) => x.id === f.id) || {}, d = q.start ? new Date(q.start) : new Date();
  return `${api.title(q.id ? 'Edit counter' : 'Quit counter')}<form id="f-quit"><div class="field"><label for="qN">What are you quitting?</label><input id="qN" maxlength="30" required value="${esc(q.name || '')}" placeholder="e.g. Vaping"></div>
    <div class="grid2"><div class="field"><label for="qD">Quit on</label><input id="qD" type="date" max="${today()}" value="${d.toLocaleDateString('en-CA')}"></div>
    <div class="field"><label for="qT">Time</label><input id="qT" type="time" value="${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}"></div></div>
    <div class="field"><label for="qC">Money it cost you per day ($, optional)</label><input id="qC" inputmode="decimal" value="${q.cost || ''}" placeholder="e.g. 8"></div>
    ${api.actions('Save', 'closeSheet', q.id ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="quitDel" data-arg="${q.id}">Delete</button>` : '')}</form>`;
};
ACTS.quitNew = () => { api.openSheet('quitEdit', { id: null }); return 'nr'; };
ACTS.quitEdit = (id) => { api.openSheet('quitEdit', { id }); return 'nr'; };
ACTS.quitDel = (id, el) => { if (!api.armed(el, 'Tap to delete')) return 'nr'; const S = st(); S.quits = S.quits.filter((q) => q.id !== id); api.closeSheet(); };
ACTS.quitSlip = (id, el) => {
  if (!api.armed(el, 'Tap again to restart the counter')) return 'nr';
  const q = st().quits.find((x) => x.id === id); q.best = Math.max(q.best || 0, since(q)); (q.slips ||= []).push(Date.now()); q.start = Date.now();
  api.toast('Counter restarted — you’ve got this');
};
SUBMITS['f-quit'] = (_, f) => {
  const name = document.getElementById('qN').value.trim(); if (!name) return false;
  const [y, m, d] = (document.getElementById('qD').value || today()).split('-').map(Number), [hh, mm] = (document.getElementById('qT').value || '00:00').split(':').map(Number);
  const start = Math.min(Date.now(), new Date(y, m - 1, d, hh || 0, mm || 0).getTime()), cost = num(document.getElementById('qC').value) || 0;
  const S = st(), q = S.quits.find((x) => x.id === f.id);
  if (q) Object.assign(q, { name, start, cost }); else S.quits.push({ id: uid(), name, start, cost, best: 0 });
};
