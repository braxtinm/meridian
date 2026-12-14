// Calendar: month / week / day views, repeating events, bills on the calendar, .ics import and export.
import { store, api, ACTS, PAGES, esc, uid, today, addDays, parseD, dkey, fmtD, fmtTime, occursOn, seg, card, chead, pageHead, money, weekStart } from './core.js';

const st = () => store.S;
let view = 'month', cur = today();

export function itemsOn(k) {
  const S = st();
  const ev = S.events.filter((e) => occursOn(e, k)).map((e) => ({ kind: 'ev', id: e.id, at: e.at, title: e.title, sub: [e.cat, e.note, e.repeat ? 'repeats ' + e.repeat : ''].filter(Boolean).join(' · '), color: api.CATS[e.cat] || 'var(--sky)' }));
  const bills = (S.off?.money ? [] : S.bills || []).filter((b) => occursOn(b, k)).map((b) => ({ kind: 'bill', id: b.id, at: -1, title: b.name, sub: `${money(b.amt)} due${b.paid?.includes(k) ? ' · paid' : ''}`, color: 'var(--amb)', paid: b.paid?.includes(k) }));
  return [...bills, ...ev].sort((a, b) => a.at - b.at);
}
const row = (x) => `<button class="tl-item press" data-act="${x.kind === 'ev' ? 'evEdit' : 'billOpen'}" data-id="${x.id}">
  <div class="tl-time">${x.at < 0 ? 'Bill' : fmtTime(x.at)}</div><div class="tl-bar" style="background:${x.color}"></div>
  <div class="tl-body"><b style="${x.paid ? 'text-decoration:line-through;opacity:.7' : ''}">${esc(x.title)}</b><span>${esc(x.sub)}</span></div></button>`;
const dayList = (k) => { const xs = itemsOn(k); return xs.length ? `<div class="tl">${xs.map(row).join('')}</div>` : '<p class="sub" style="margin:0">Nothing scheduled.</p>'; };

function monthView() {
  const d = parseD(cur), y = d.getFullYear(), m = d.getMonth(), first = new Date(y, m, 1), n = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push('<span></span>');
  for (let i = 1; i <= n; i++) {
    const k = dkey(new Date(y, m, i)), xs = itemsOn(k);
    cells.push(`<button class="cal-d press ${k === cur ? 'sel' : ''} ${k === today() ? 'now' : ''}" data-act="calDay" data-arg="${k}" aria-label="${fmtD(k, { weekday: 'long', month: 'long', day: 'numeric' })}, ${xs.length} items" aria-pressed="${k === cur}">
      <b>${i}</b><span class="cal-dots">${xs.slice(0, 3).map((x) => `<i style="background:${x.color}"></i>`).join('')}</span></button>`);
  }
  return card(`<div class="cal-grid cal-h">${'SMTWTFS'.split('').map((c) => `<span>${c}</span>`).join('')}</div><div class="cal-grid">${cells.join('')}</div>`)
    + card(`${chead(fmtD(cur, { weekday: 'long', month: 'long', day: 'numeric' }), `<button class="w-link" data-act="calNew">+ Event</button>`)}${dayList(cur)}`);
}
function weekView() {
  const ws = weekStart(cur);
  return Array.from({ length: 7 }, (_, i) => addDays(ws, i)).map((k) => card(`${chead(`<span style="${k === today() ? 'color:var(--sky)' : ''}">${fmtD(k, { weekday: 'long', month: 'short', day: 'numeric' })}</span>`, `<button class="w-link" data-act="calNewOn" data-arg="${k}" aria-label="Add event on ${fmtD(k, { weekday: 'long' })}">+</button>`)}${dayList(k)}`)).join('');
}
function dayView() {
  return card(`${chead(fmtD(cur, { weekday: 'long', month: 'long', day: 'numeric' }), `<button class="w-link" data-act="calNew">+ Event</button>`)}${dayList(cur)}`);
}
function navLabel() {
  if (view === 'month') return parseD(cur).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  if (view === 'week') { const ws = weekStart(cur); return `${fmtD(ws)} – ${fmtD(addDays(ws, 6))}`; }
  return fmtD(cur, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}
PAGES.calendar = () => {
  const nav = `<div class="cal-nav"><button class="icon-btn g press" data-act="calNav" data-arg="-1" aria-label="Previous">${api.I.back}</button>
    <button class="plain press" data-act="calToday"><b>${navLabel()}</b><span class="sub">${cur === today() ? 'Today' : 'Go to today'}</span></button>
    <button class="icon-btn g press" data-act="calNav" data-arg="1" aria-label="Next" style="transform:scaleX(-1)">${api.I.back}</button></div>`;
  const tools = card(`${chead('Import & export')}<p class="sub" style="margin:0 0 12px">Bring in events from Google or Apple Calendar (.ics file), or save yours as one.</p>
    <div class="sheet-actions" style="margin:0"><label class="btn soft press">Import .ics<input id="icsFile" type="file" accept=".ics,text/calendar" class="sr"></label><button class="btn soft press" data-act="icsExport">Export .ics</button></div>`);
  const legend = `<div class="legend-row">${Object.entries(api.CATS).map(([n, c]) => `<span><i class="dot" style="background:${c}"></i>${n}</span>`).join('')}</div>`;
  return pageHead('Calendar', new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), `<button class="icon-btn g press" data-act="calNew" aria-label="New event"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`)
    + seg('calView', [['day', 'Day'], ['week', 'Week'], ['month', 'Month']], view) + nav
    + `<div class="pg">${{ month: monthView, week: weekView, day: dayView }[view]()}${legend}${tools}</div>`;
};
ACTS.calView = (v) => { view = v; };
ACTS.calDay = (k) => { cur = k; };
ACTS.calToday = () => { cur = today(); };
ACTS.calNav = (n) => {
  n = +n;
  if (view === 'day') cur = addDays(cur, n);
  else if (view === 'week') cur = addDays(cur, 7 * n);
  else { const d = parseD(cur); cur = dkey(new Date(d.getFullYear(), d.getMonth() + n, 1)); }
};
ACTS.calNew = () => { api.openSheet('event', { date: cur }); return 'nr'; };
ACTS.calNewOn = (k) => { api.openSheet('event', { date: k }); return 'nr'; };

// ---------- .ics ----------
const pad = (n) => String(n).padStart(2, '0');
function parseICSDate(v, params) {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return null;
  if (!m[4] || /VALUE=DATE(?!-)/.test(params)) return { date: `${m[1]}-${m[2]}-${m[3]}`, at: 540 };
  const d = m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
  return { date: dkey(d), at: d.getHours() * 60 + d.getMinutes() };
}
const unesc = (s) => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
export function parseICS(text) {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const out = []; let ev = null;
  for (const ln of lines) {
    if (ln === 'BEGIN:VEVENT') { ev = {}; continue; }
    if (ln === 'END:VEVENT') { if (ev?.date && ev.title) out.push(ev); ev = null; continue; }
    if (!ev) continue;
    const i = ln.indexOf(':'); if (i < 0) continue;
    const [name, ...ps] = ln.slice(0, i).split(';'), val = ln.slice(i + 1), params = ps.join(';');
    if (name === 'DTSTART') Object.assign(ev, parseICSDate(val, params) || {});
    else if (name === 'SUMMARY') ev.title = unesc(val).slice(0, 60);
    else if (name === 'DESCRIPTION' || name === 'LOCATION') ev.note = (ev.note ? ev.note + ' · ' : '') + unesc(val).slice(0, 60);
    else if (name === 'RRULE') {
      const f = (val.match(/FREQ=(\w+)/) || [])[1], u = (val.match(/UNTIL=(\d{8})/) || [])[1];
      const map = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' };
      if (map[f] && !/INTERVAL=[2-9]/.test(val) && !/BYDAY=.*,/.test(val)) ev.repeat = map[f];
      if (u) ev.until = `${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}`;
    }
  }
  return out;
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'icsFile' || !e.target.files[0]) return;
  try {
    const S = st(), list = parseICS(await e.target.files[0].text()), cutoff = addDays(today(), -365);
    let n = 0;
    list.forEach((x) => {
      if (!x.repeat && x.date < cutoff) return;
      if (x.until && x.until < today()) return;
      if (S.events.some((y) => y.title === x.title && y.date === x.date && y.at === x.at)) return;
      S.events.push({ id: uid(), date: x.date, at: x.at, title: x.title, note: x.note || '', cat: 'Personal', repeat: x.repeat, until: x.until }); n++;
    });
    api.render(); api.toast(n ? `${n} event${n > 1 ? 's' : ''} imported` : 'No new events found in that file');
  } catch (err) { api.toast('Couldn’t read that calendar file'); }
  e.target.value = '';
});
const icsEsc = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
export function toICS(events) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const body = events.map((e) => {
    const [y, m, d] = e.date.split('-'), t = `${pad(Math.floor(e.at / 60))}${pad(e.at % 60)}00`;
    const endM = e.at + 60, end = endM >= 1440 ? `${pad(23)}5900` : `${pad(Math.floor(endM / 60))}${pad(endM % 60)}00`;
    const rr = e.repeat ? `\r\nRRULE:FREQ=${e.repeat.toUpperCase()}${e.until ? ';UNTIL=' + e.until.replace(/-/g, '') + 'T235959' : ''}` : '';
    return `BEGIN:VEVENT\r\nUID:${e.id}@meridian\r\nDTSTAMP:${stamp}\r\nDTSTART:${y}${m}${d}T${t}\r\nDTEND:${y}${m}${d}T${end}\r\nSUMMARY:${icsEsc(e.title)}${e.note ? '\r\nDESCRIPTION:' + icsEsc(e.note) : ''}\r\nCATEGORIES:${icsEsc(e.cat)}${rr}\r\nEND:VEVENT`;
  }).join('\r\n');
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Meridian//EN\r\nCALSCALE:GREGORIAN\r\n${body}${body ? '\r\n' : ''}END:VCALENDAR\r\n`;
}
ACTS.icsExport = async () => {
  const S = st(); if (!S.events.length) { api.toast('No events to export'); return 'nr'; }
  const file = new File([toICS(S.events)], `meridian-calendar-${today()}.ics`, { type: 'text/calendar' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Meridian calendar' });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    api.toast('Calendar exported');
  } catch (e) { if (e?.name !== 'AbortError') api.toast('Export didn’t finish — try again'); }
  return 'nr';
};
