// Finances: transactions & income, category budgets, bills & subscriptions, savings goals, debts, accounts & net worth, reports.
import { store, api, SHEETS, ACTS, SUBMITS, PAGES, NORMS, on, esc, uid, clamp01, sum, num, money, money0, today, addDays, parseD, dkey, fmtD, occursOn, seg, card, chead, bar, stat, barChart, pageHead, chips, weekStart } from './core.js';

const st = () => store.S;
NORMS.push((s) => { s.bills ||= []; s.budgets ||= {}; s.savings ||= []; s.debts ||= []; s.accounts ||= []; s.tx ||= []; });
export const EXP_CATS = ['Food', 'Transport', 'Shopping', 'Bills', 'Health', 'Fun', 'Other'];
const INC_CATS = ['Paycheck', 'Side income', 'Gift', 'Refund', 'Other'];
const CAT_COL = { Food: 'var(--amb)', Transport: 'var(--sky)', Shopping: 'var(--vio)', Bills: 'var(--rose)', Health: 'var(--teal)', Fun: 'var(--vio)', Debt: 'var(--rose)', Savings: 'var(--teal)', Other: 'var(--mut)' };
const ACCT = [['checking', 'Checking'], ['savings', 'Savings'], ['cash', 'Cash'], ['invest', 'Investments'], ['retire', 'Retirement'], ['property', 'Property'], ['other', 'Other']];
const ym = (k = today()) => k.slice(0, 7);
let month = ym(), mSeg = 'overview';
const monthName = (m, o = { month: 'long', year: 'numeric' }) => parseD(m + '-01').toLocaleDateString('en-US', o);
const shiftMonth = (m, n) => { const d = parseD(m + '-01'); return dkey(new Date(d.getFullYear(), d.getMonth() + n, 1)).slice(0, 7); };
const inMonth = (m) => st().tx.filter((t) => t.date.startsWith(m));
const spentIn = (xs) => sum(xs.filter((t) => t.type !== 'income').map((t) => t.amt));
const incomeIn = (xs) => sum(xs.filter((t) => t.type === 'income').map((t) => t.amt));
const perMonth = (b) => ({ weekly: b.amt * 52 / 12, monthly: b.amt, yearly: b.amt / 12 }[b.repeat] ?? 0);
const r2 = (n) => Math.round(n * 100) / 100;

// next unpaid due date of a bill (looks back 31 days for overdue ones)
export function nextDue(b) {
  for (let i = -31; i <= 400; i++) { const k = addDays(today(), i); if (occursOn(b, k) && !b.paid?.includes(k)) return k; }
  return null;
}
const dueTxt = (k) => { const d = Math.round((parseD(k) - parseD(today())) / 864e5); return d < 0 ? `Overdue · ${fmtD(k)}` : d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : `Due ${fmtD(k)} · ${d} days`; };
const dueCol = (k) => { const d = Math.round((parseD(k) - parseD(today())) / 864e5); return d < 0 ? 'var(--rose)' : d <= 3 ? 'var(--amb)' : 'var(--mut)'; };
const netWorth = () => { const S = st(); return sum(S.accounts.map((a) => a.bal)) - sum(S.debts.map((d) => d.bal)); };

// ---------- transactions ----------
const txRow = (t) => `<button class="tx press plain" style="width:100%" data-act="txOpen" data-arg="${t.id}"><span>${esc(t.label)} <span class="mut" style="font-size:12px">· ${esc(t.cat)}</span></span><span style="color:${t.type === 'income' ? 'var(--teal)' : 'inherit'}">${t.type === 'income' ? '+' : ''}${money(t.amt)}</span></button>`;
SHEETS.income = () => txForm({ type: 'income', cat: api.form.cat || 'Paycheck' });
SHEETS.txEdit = (f) => txForm(st().tx.find((t) => t.id === f.id) || {});
function txForm(t) {
  const f = api.form, type = f.type || t.type || 'expense', cats = type === 'income' ? INC_CATS : [...EXP_CATS, 'Debt', 'Savings'];
  const cat = cats.includes(f.cat) ? f.cat : cats.includes(t.cat) ? t.cat : cats[0];
  return `${api.title(t.id ? 'Edit transaction' : type === 'income' ? 'Add income' : 'Add expense')}<form id="f-tx">
    ${t.id ? chips('txType', [['expense', 'Expense'], ['income', 'Income']], type) : ''}
    <div class="field amount" style="margin-top:10px"><label for="txAmt" class="sr">Amount</label><input id="txAmt" inputmode="decimal" placeholder="$0.00" value="${t.amt ?? ''}" required></div>
    ${chips('txCat', cats.map((c) => [c, c]), cat)}
    <div class="field" style="margin-top:14px"><label for="txLabel">Description</label><input id="txLabel" maxlength="60" value="${esc(t.label || '')}" placeholder="${cat}"></div>
    <div class="field"><label for="txDate">Date</label><input id="txDate" type="date" value="${t.date || today()}"></div>
    ${api.actions('Save', 'closeSheet', t.id ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="txRemove" data-arg="${t.id}">Delete</button>` : '')}</form>`;
}
ACTS.txType = (v) => { api.setForm({ type: v, cat: null }); api.refreshSheet(); return 'nr'; };
ACTS.txCat = (c) => { api.setForm({ cat: c }); api.refreshSheet(); return 'nr'; };
ACTS.txOpen = (id) => { api.openSheet('txEdit', { id, type: null, cat: null }); return 'nr'; };
ACTS.txRemove = (id, el) => { if (!api.armed(el, 'Tap to delete')) return 'nr'; const S = st(), i = S.tx.findIndex((t) => t.id === id), [t] = S.tx.splice(i, 1); api.closeSheet(); api.toast(`${t.label} deleted`, () => { S.tx.splice(i, 0, t); api.render(); }); };
SUBMITS['f-tx'] = (_, f) => {
  const amt = num(document.getElementById('txAmt').value); if (!(amt > 0)) { api.toast('Enter an amount'); return false; }
  const S = st(), old = S.tx.find((t) => t.id === f.id), type = f.type || old?.type || (api.view === 'income' ? 'income' : 'expense');
  const cats = type === 'income' ? INC_CATS : [...EXP_CATS, 'Debt', 'Savings'], cat = cats.includes(f.cat) ? f.cat : cats.includes(old?.cat) ? old.cat : cats[0];
  const data = { type, amt: r2(amt), cat, label: document.getElementById('txLabel').value.trim() || cat, date: document.getElementById('txDate').value || today() };
  if (old) Object.assign(old, data); else S.tx.push({ id: uid(), t: api.clockNow(), ...data });
  api.toast(old ? 'Saved' : `${money(amt)} ${type === 'income' ? 'income' : ''} added`);
};

// ---------- budgets ----------
SHEETS.budgets = () => { const b = st().budgets;
  return `${api.title('Monthly budgets')}<form id="f-budgets"><div class="field"><label for="bTotal">Total monthly budget ($)</label><input id="bTotal" inputmode="decimal" value="${st().goals.monthly}"></div>
    <p class="sub" style="margin-top:-6px">Per category (optional, leave blank for none):</p>
    ${EXP_CATS.map((c) => `<div class="field"><label for="bc-${c}">${c}</label><input id="bc-${c}" inputmode="decimal" value="${b[c] || ''}" placeholder="No limit"></div>`).join('')}${api.actions('Save')}</form>`; };
SUBMITS['f-budgets'] = () => {
  const S = st(), t = num(document.getElementById('bTotal').value); if (t > 0) S.goals.monthly = t;
  EXP_CATS.forEach((c) => { const v = num(document.getElementById('bc-' + c).value); if (v > 0) S.budgets[c] = v; else delete S.budgets[c]; });
  api.toast('Budgets saved');
};

// ---------- bills ----------
SHEETS.billEdit = (f) => {
  const b = st().bills.find((x) => x.id === f.id) || {}, rep = f.rep || b.repeat || 'monthly', sub = f.sub ?? !!b.sub;
  return `${api.title(b.id ? 'Edit bill' : 'New bill or subscription', b.id ? 'billInfo' : null)}<form id="f-bill">
    <div class="field"><label for="blName">Name</label><input id="blName" maxlength="40" required value="${esc(b.name || '')}" placeholder="e.g. Rent, Netflix, Phone"></div>
    <div class="grid2"><div class="field"><label for="blAmt">Amount ($)</label><input id="blAmt" inputmode="decimal" required value="${b.amt ?? ''}"></div>
    <div class="field"><label for="blDate">${b.id ? 'First due date' : 'Next due date'}</label><input id="blDate" type="date" required value="${b.date || today()}"></div></div>
    <div class="field"><label>Repeats</label>${chips('blRep', [['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']], rep)}</div>
    ${chips('blSub', [['1', 'This is a subscription']], sub ? '1' : '')}
    ${api.actions('Save', 'closeSheet', b.id ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="billRemove" data-arg="${b.id}">Delete</button>` : '')}</form>`;
};
ACTS.blRep = (r) => { api.setForm({ rep: r }); api.refreshSheet(); return 'nr'; };
ACTS.blSub = () => { const f = api.form, b = st().bills.find((x) => x.id === f.id); api.setForm({ sub: !(f.sub ?? !!b?.sub) }); api.refreshSheet(); return 'nr'; };
ACTS.billNew = () => { api.openSheet('billEdit', { id: null, rep: null, sub: null }); return 'nr'; };
ACTS.billRemove = (id, el) => { if (!api.armed(el, 'Tap to delete')) return 'nr'; const S = st(); S.bills = S.bills.filter((b) => b.id !== id); api.closeSheet(); api.toast('Bill deleted'); };
SUBMITS['f-bill'] = (_, f) => {
  const name = document.getElementById('blName').value.trim(), amt = num(document.getElementById('blAmt').value), date = document.getElementById('blDate').value;
  if (!name || !(amt > 0) || !date) { api.toast('Add a name, amount and due date'); return false; }
  const S = st(), b = S.bills.find((x) => x.id === f.id), data = { name, amt: r2(amt), date, repeat: f.rep || b?.repeat || 'monthly', sub: !!(f.sub ?? b?.sub) };
  if (b) Object.assign(b, data); else S.bills.push({ id: uid(), paid: [], ...data });
  api.toast('Bill saved');
};
SHEETS.billInfo = (f) => {
  const b = st().bills.find((x) => x.id === f.id); if (!b) return '';
  const nd = nextDue(b), paid = (b.paid || []).slice().sort().reverse().slice(0, 5);
  return `${api.title(esc(b.name))}<div class="stats3">${stat(money(b.amt), b.repeat)}${stat(nd ? fmtD(nd) : '—', 'Next due')}${stat(money0(perMonth(b) * 12), 'per year')}</div>
    ${nd ? `<p class="sub" style="margin:12px 0 0;color:${dueCol(nd)}">${dueTxt(nd)}</p>` : ''}
    ${paid.length ? `<div class="field" style="margin-top:14px"><label>Paid</label>${paid.map((k) => `<div class="tx"><span>${fmtD(k, { month: 'short', day: 'numeric', year: 'numeric' })}</span><button class="x" data-act="billUnpay" data-arg="${b.id}:${k}" aria-label="Undo payment">×</button></div>`).join('')}</div>` : ''}
    <div class="sheet-actions"><button class="btn soft" data-act="billEditOpen" data-arg="${b.id}">Edit</button>${nd ? `<button class="btn primary" data-act="billPay" data-arg="${b.id}">Mark paid</button>` : ''}</div>`;
};
ACTS.billOpen = (id) => { api.openSheet('billInfo', { id }); return 'nr'; };
ACTS.billEditOpen = (id) => { api.openSheet('billEdit', { id, rep: null, sub: null }); return 'nr'; };
ACTS.billPay = (id) => {
  const S = st(), b = S.bills.find((x) => x.id === id), k = b && nextDue(b); if (!k) return 'nr';
  (b.paid ||= []).push(k);
  const tx = { id: uid(), date: today(), type: 'expense', label: b.name, cat: 'Bills', amt: b.amt, t: api.clockNow(), bill: b.id };
  S.tx.push(tx); if (api.view === 'billInfo') api.closeSheet();
  api.toast(`${b.name} paid · ${money(b.amt)} added to spending`, () => { b.paid = b.paid.filter((x) => x !== k); S.tx = S.tx.filter((x) => x !== tx); api.render(); });
};
ACTS.billUnpay = (a) => { const [id, k] = a.split(':'), b = st().bills.find((x) => x.id === id); if (b) b.paid = b.paid.filter((x) => x !== k); api.refreshSheet(); };

// ---------- savings goals ----------
SHEETS.sgEdit = (f) => { const g = st().savings.find((x) => x.id === f.id) || {};
  return `${api.title(g.id ? 'Edit savings goal' : 'New savings goal')}<form id="f-sg"><div class="field"><label for="sgName">Goal</label><input id="sgName" maxlength="40" required value="${esc(g.name || '')}" placeholder="e.g. Emergency fund"></div>
    <div class="grid2"><div class="field"><label for="sgT">Target ($)</label><input id="sgT" inputmode="decimal" required value="${g.target ?? ''}"></div><div class="field"><label for="sgS">Saved so far ($)</label><input id="sgS" inputmode="decimal" value="${g.saved ?? 0}"></div></div>
    <div class="field"><label for="sgD">Target date (optional)</label><input id="sgD" type="date" value="${g.due || ''}"></div>
    ${api.actions('Save', 'closeSheet', g.id ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="sgRemove" data-arg="${g.id}">Delete</button>` : '')}</form>`; };
SUBMITS['f-sg'] = (_, f) => {
  const name = document.getElementById('sgName').value.trim(), target = num(document.getElementById('sgT').value);
  if (!name || !(target > 0)) { api.toast('Add a name and target'); return false; }
  const S = st(), g = S.savings.find((x) => x.id === f.id), data = { name, target: r2(target), saved: r2(num(document.getElementById('sgS').value) || 0), due: document.getElementById('sgD').value || null };
  if (g) Object.assign(g, data); else S.savings.push({ id: uid(), ...data });
};
ACTS.sgNew = () => { api.openSheet('sgEdit', { id: null }); return 'nr'; };
ACTS.sgOpen = (id) => { api.openSheet('sgEdit', { id }); return 'nr'; };
ACTS.sgRemove = (id, el) => { if (!api.armed(el, 'Tap to delete')) return 'nr'; const S = st(); S.savings = S.savings.filter((g) => g.id !== id); api.closeSheet(); };
SHEETS.sgAdd = (f) => { const g = st().savings.find((x) => x.id === f.id);
  return `${api.title('Add to ' + esc(g?.name || 'goal'))}<form id="f-sgadd"><div class="field amount"><label for="sgA" class="sr">Amount</label><input id="sgA" inputmode="decimal" placeholder="$0.00" required></div>
    <p class="sub" style="margin-top:-6px">Use a minus sign to take money out.</p>${api.actions('Add')}</form>`; };
ACTS.sgAddOpen = (id) => { api.openSheet('sgAdd', { id }); return 'nr'; };
SUBMITS['f-sgadd'] = (_, f) => {
  const g = st().savings.find((x) => x.id === f.id), v = num(document.getElementById('sgA').value); if (!g || !v) return false;
  const before = g.saved; g.saved = r2(Math.max(0, g.saved + v));
  api.toast(g.saved >= g.target && before < g.target ? `${g.name} reached — congratulations!` : `${money(v)} → ${g.name}`);
};

// ---------- debts ----------
function payoffMonths(d) {
  let bal = d.bal, n = 0; const r = (d.rate || 0) / 1200;
  if (!(d.min > 0)) return null;
  while (bal > 0 && n < 600) { bal = bal * (1 + r) - d.min; n++; if (n === 1 && bal >= d.bal) return Infinity; }
  return n;
}
SHEETS.debtEdit = (f) => { const d = st().debts.find((x) => x.id === f.id) || {};
  return `${api.title(d.id ? 'Edit debt' : 'New debt')}<form id="f-debt"><div class="field"><label for="dbName">Name</label><input id="dbName" maxlength="40" required value="${esc(d.name || '')}" placeholder="e.g. Car loan, Visa"></div>
    <div class="grid2"><div class="field"><label for="dbBal">Balance ($)</label><input id="dbBal" inputmode="decimal" required value="${d.bal ?? ''}"></div><div class="field"><label for="dbRate">Interest (APR %)</label><input id="dbRate" inputmode="decimal" value="${d.rate ?? ''}"></div></div>
    <div class="field"><label for="dbMin">Monthly payment ($)</label><input id="dbMin" inputmode="decimal" value="${d.min ?? ''}"></div>
    ${api.actions('Save', 'closeSheet', d.id ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="debtRemove" data-arg="${d.id}">Delete</button>` : '')}</form>`; };
SUBMITS['f-debt'] = (_, f) => {
  const name = document.getElementById('dbName').value.trim(), bal = num(document.getElementById('dbBal').value);
  if (!name || !(bal >= 0)) { api.toast('Add a name and balance'); return false; }
  const S = st(), d = S.debts.find((x) => x.id === f.id), data = { name, bal: r2(bal), rate: num(document.getElementById('dbRate').value) || 0, min: num(document.getElementById('dbMin').value) || 0 };
  if (d) Object.assign(d, data); else S.debts.push({ id: uid(), start: data.bal, ...data });
};
ACTS.debtNew = () => { api.openSheet('debtEdit', { id: null }); return 'nr'; };
ACTS.debtOpen = (id) => { api.openSheet('debtEdit', { id }); return 'nr'; };
ACTS.debtRemove = (id, el) => { if (!api.armed(el, 'Tap to delete')) return 'nr'; const S = st(); S.debts = S.debts.filter((d) => d.id !== id); api.closeSheet(); };
SHEETS.debtPay = (f) => { const d = st().debts.find((x) => x.id === f.id);
  return `${api.title('Payment · ' + esc(d?.name || ''))}<form id="f-debtpay"><div class="field amount"><label for="dpA" class="sr">Amount</label><input id="dpA" inputmode="decimal" value="${d?.min || ''}" placeholder="$0.00" required></div>
    <p class="sub" style="margin-top:-6px">Lowers the balance and adds the payment to your spending.</p>${api.actions('Record payment')}</form>`; };
ACTS.debtPayOpen = (id) => { api.openSheet('debtPay', { id }); return 'nr'; };
SUBMITS['f-debtpay'] = (_, f) => {
  const S = st(), d = S.debts.find((x) => x.id === f.id), v = num(document.getElementById('dpA').value); if (!d || !(v > 0)) return false;
  d.bal = r2(Math.max(0, d.bal - v)); S.tx.push({ id: uid(), date: today(), type: 'expense', label: d.name + ' payment', cat: 'Debt', amt: r2(v), t: api.clockNow() });
  api.toast(d.bal === 0 ? `${d.name} paid off!` : `${money(v)} paid · ${money(d.bal)} left`);
};

// ---------- accounts ----------
SHEETS.acctEdit = (f) => { const a = st().accounts.find((x) => x.id === f.id) || {}, type = f.atype || a.type || 'checking';
  return `${api.title(a.id ? 'Update account' : 'New account')}<form id="f-acct"><div class="field"><label for="acName">Name</label><input id="acName" maxlength="40" required value="${esc(a.name || '')}" placeholder="e.g. Chase checking"></div>
    <div class="field amount"><label for="acBal">Current balance ($)</label><input id="acBal" inputmode="decimal" required value="${a.bal ?? ''}"></div>
    <div class="field"><label>Type</label>${chips('acType', ACCT, type)}</div>
    <p class="sub">Balances are typed in by you — Meridian never connects to your bank.</p>
    ${api.actions('Save', 'closeSheet', a.id ? `<button type="button" class="btn soft" style="color:var(--rose)" data-act="acctRemove" data-arg="${a.id}">Delete</button>` : '')}</form>`; };
ACTS.acType = (t) => { api.setForm({ atype: t }); api.refreshSheet(); return 'nr'; };
ACTS.acctNew = () => { api.openSheet('acctEdit', { id: null, atype: null }); return 'nr'; };
ACTS.acctOpen = (id) => { api.openSheet('acctEdit', { id, atype: null }); return 'nr'; };
ACTS.acctRemove = (id, el) => { if (!api.armed(el, 'Tap to delete')) return 'nr'; const S = st(); S.accounts = S.accounts.filter((a) => a.id !== id); api.closeSheet(); };
SUBMITS['f-acct'] = (_, f) => {
  const name = document.getElementById('acName').value.trim(), bal = num(document.getElementById('acBal').value);
  if (!name || isNaN(bal)) { api.toast('Add a name and balance'); return false; }
  const S = st(), a = S.accounts.find((x) => x.id === f.id), data = { name, bal: r2(bal), type: f.atype || a?.type || 'checking', at: Date.now() };
  if (a) Object.assign(a, data); else S.accounts.push({ id: uid(), ...data });
};

// ---------- pages ----------
const monthNav = () => `<div class="cal-nav"><button class="icon-btn g press" data-act="mMonth" data-arg="-1" aria-label="Previous month">${api.I.back}</button>
  <button class="plain press" data-act="mMonth" data-arg="0"><b>${monthName(month)}</b><span class="sub">${month === ym() ? 'This month' : 'Go to this month'}</span></button>
  <button class="icon-btn g press" data-act="mMonth" data-arg="1" aria-label="Next month" style="transform:scaleX(-1)" ${month >= ym() ? 'disabled' : ''}>${api.I.back}</button></div>`;
ACTS.mMonth = (n) => { month = +n ? shiftMonth(month, +n) : ym(); if (month > ym()) month = ym(); };
function catBreakdown(xs) {
  const by = {}; xs.filter((t) => t.type !== 'income').forEach((t) => { by[t.cat] = (by[t.cat] || 0) + t.amt; });
  return Object.entries(by).sort((a, b) => b[1] - a[1]);
}
function overview() {
  const S = st(), xs = inMonth(month), sp = spentIn(xs), inc = incomeIn(xs) , g = S.goals.monthly;
  const top = card(`${chead(`<span style="color:var(--amb)">${api.I.wallet}</span>${monthName(month, { month: 'long' })}`, '<button class="w-link" data-act="sheet" data-arg="budgets">Budgets</button>')}
    <div class="stats3">${stat(money0(inc), 'Income', 'var(--teal)')}${stat(money0(sp), 'Spent')}${stat(money0(inc - sp), 'Net', inc - sp < 0 ? 'var(--rose)' : '')}</div>
    ${bar(sp / g, sp > g ? 'var(--rose)' : 'var(--amb)')}<div class="sub">${money0(sp)} of ${money0(g)} budget · ${sp > g ? `${money0(sp - g)} over` : `${money0(g - sp)} left`}</div>
    <div class="sheet-actions" style="margin-top:12px"><button class="btn soft press" data-act="sheet" data-arg="income">+ Income</button><button class="btn primary press" data-act="sheet" data-arg="expense">+ Expense</button></div>`);
  const cats = catBreakdown(xs), budgeted = Object.keys(S.budgets).filter((c) => !cats.some(([k]) => k === c)).map((c) => [c, 0]);
  const catC = card(`${chead('By category')}${[...cats, ...budgeted].map(([c, v]) => { const b = S.budgets[c];
    return `<div class="catrow"><div class="seg-l" style="margin:0"><span style="color:var(--tx);font-weight:600">${esc(c)}</span><span class="num">${money0(v)}${b ? ` / ${money0(b)}` : ''}</span></div>${bar(b ? v / b : v / Math.max(1, sp), b && v > b ? 'var(--rose)' : CAT_COL[c] || 'var(--sky)', 6)}</div>`; }).join('') || '<p class="sub" style="margin:0">No spending this month.</p>'}`);
  const d0 = parseD(month + '-01'), n = month === ym() ? parseD(today()).getDate() : new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  const daily = Array.from({ length: n }, (_, i) => { const k = `${month}-${String(i + 1).padStart(2, '0')}`; return spentIn(xs.filter((t) => t.date === k)); });
  const chart = card(`${chead('Daily spending')}${barChart(daily, daily.map((_, i) => String(i + 1)), { goal: S.goals.daily, fmt: money0 })}`);
  const up = S.bills.map((b) => ({ b, k: nextDue(b) })).filter((x) => x.k && x.k <= addDays(today(), 14)).sort((a, b) => (a.k < b.k ? -1 : 1));
  const bills = card(`${chead('Bills due soon', '<button class="w-link" data-act="mSeg" data-arg="bills">All bills</button>')}${up.map(({ b, k }) => `<div class="set-row"><button class="plain grow press" data-act="billOpen" data-arg="${b.id}"><b>${esc(b.name)} · ${money(b.amt)}</b><span class="sub" style="color:${dueCol(k)}">${dueTxt(k)}</span></button><button class="btn soft press" data-act="billPay" data-arg="${b.id}">Paid</button></div>`).join('') || '<p class="sub" style="margin:0">Nothing due in the next two weeks.</p>'}`);
  const nw = card(`${chead('Net worth', '<button class="w-link" data-act="mSeg" data-arg="plan">Details</button>')}<div class="big num" style="color:${netWorth() < 0 ? 'var(--rose)' : 'inherit'}">${money0(netWorth())}</div><div class="sub" style="margin-top:4px">${money0(sum(S.accounts.map((a) => a.bal)))} in ${S.accounts.length} accounts − ${money0(sum(S.debts.map((d) => d.bal)))} owed</div>`);
  return top + bills + catC + chart + (on('networth') ? nw : '');
}
function activity() {
  const S = st(), xs = inMonth(month).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const by = {}; xs.forEach((t) => (by[t.date] ||= []).push(t));
  const list = Object.entries(by).map(([d, ts]) => `<div class="day-h">${fmtD(d, { weekday: 'short', month: 'short', day: 'numeric' })}<span>${money(spentIn(ts))}</span></div>${ts.map(txRow).join('')}`).join('');
  const weeks = Array.from({ length: 8 }, (_, i) => weekStart(addDays(today(), -7 * (7 - i))));
  const wk = weeks.map((w) => spentIn(S.tx.filter((t) => t.date >= w && t.date < addDays(w, 7))));
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(ym(), i - 5)), mv = months.map((m) => spentIn(inMonth(m)));
  return card(`${chead('Reports')}<div class="field"><label>Weekly spending · 8 weeks</label>${barChart(wk, weeks.map((w) => fmtD(w, { month: 'numeric', day: 'numeric' })), { fmt: money0, color: 'var(--amb)' })}</div>
      <div class="field" style="margin:0"><label>Monthly spending · 6 months</label>${barChart(mv, months.map((m) => monthName(m, { month: 'short' })), { fmt: money0, color: 'var(--sky)', goal: S.goals.monthly })}</div>`)
    + card(`${chead('Bank statement')}<p class="sub" style="margin:0 0 12px">Download your transactions as a CSV file from your bank’s website or app, then import it here. It’s read on this phone only.</p>
      <label class="btn soft press" style="width:100%">Import bank file<input id="csvFile" type="file" accept=".csv,.ofx,.qfx,.txt,text/csv,text/plain,application/x-ofx" class="sr"></label>`)
    + card(`${chead('Transactions', `<span class="sub">${xs.length}</span>`)}<div class="sheet-actions" style="margin:0 0 10px"><button class="btn soft press" data-act="sheet" data-arg="income">+ Income</button><button class="btn primary press" data-act="sheet" data-arg="expense">+ Expense</button></div>${list || '<p class="sub" style="margin:0">No transactions this month.</p>'}`);
}
function billsPage() {
  const S = st(), list = S.bills.map((b) => ({ b, k: nextDue(b) })).sort((a, b) => ((a.k || '9') < (b.k || '9') ? -1 : 1));
  const subs = S.bills.filter((b) => b.sub);
  return card(`${chead('Monthly cost')}<div class="stats3">${stat(money0(sum(S.bills.map(perMonth))), 'All bills')}${stat(money0(sum(subs.map(perMonth))), `${subs.length} subscriptions`)}${stat(money0(sum(subs.map(perMonth)) * 12), 'Subs per year')}</div>`)
    + card(`${chead('Bills & subscriptions', '<button class="w-link" data-act="billNew">+ Add</button>')}${list.map(({ b, k }) => `<div class="set-row"><button class="plain grow press" data-act="billOpen" data-arg="${b.id}"><b>${esc(b.name)}${b.sub ? ' <span class="pill">sub</span>' : ''}</b><span class="sub">${money(b.amt)} ${b.repeat}${k ? ` · <span style="color:${dueCol(k)}">${dueTxt(k)}</span>` : ''}</span></button>${k ? `<button class="btn soft press" data-act="billPay" data-arg="${b.id}">Paid</button>` : ''}</div>`).join('') || '<p class="sub" style="margin:0">Add rent, utilities, phone, insurance and subscriptions. They show on your calendar and you can mark them paid.</p>'}`);
}
function planPage() {
  const S = st();
  const sv = card(`${chead(`<span style="color:var(--teal)">${api.I.target}</span>Savings goals`, '<button class="w-link" data-act="sgNew">+ Add</button>')}${S.savings.map((g) => { const p = clamp01(g.saved / g.target);
    let pace = ''; if (g.due && g.saved < g.target) { const mo = Math.max(1, Math.round((parseD(g.due) - parseD(today())) / (864e5 * 30.4))); pace = ` · ${money0((g.target - g.saved) / mo)}/mo to hit ${fmtD(g.due, { month: 'short', year: 'numeric' })}`; }
    return `<div class="goalb"><div class="set-row" style="border:0;min-height:0;padding:4px 0"><button class="plain grow press" data-act="sgOpen" data-arg="${g.id}"><b>${esc(g.name)}</b><span class="sub">${money0(g.saved)} of ${money0(g.target)} · ${Math.round(p * 100)}%${pace}</span></button><button class="btn soft press" data-act="sgAddOpen" data-arg="${g.id}">+ Add</button></div>${bar(p, 'var(--teal)')}</div>`; }).join('') || '<p class="sub" style="margin:0">Set a goal — emergency fund, trip, new car.</p>'}`);
  const db = card(`${chead(`<span style="color:var(--rose)">${api.I.wallet}</span>Debts`, '<button class="w-link" data-act="debtNew">+ Add</button>')}${S.debts.map((d) => { const m = payoffMonths(d), p = d.start ? clamp01(1 - d.bal / d.start) : 0;
    return `<div class="goalb"><div class="set-row" style="border:0;min-height:0;padding:4px 0"><button class="plain grow press" data-act="debtOpen" data-arg="${d.id}"><b>${esc(d.name)} · ${money0(d.bal)}</b><span class="sub">${d.rate ? d.rate + '% APR · ' : ''}${d.bal <= 0 ? 'Paid off' : m === Infinity ? 'Payment doesn’t cover interest' : m ? `Paid off in ~${m} months at ${money0(d.min)}/mo` : 'Add a monthly payment to see a payoff date'}</span></button>${d.bal > 0 ? `<button class="btn soft press" data-act="debtPayOpen" data-arg="${d.id}">Pay</button>` : ''}</div>${bar(p, 'var(--teal)', 6)}</div>`; }).join('') || '<p class="sub" style="margin:0">No debts added.</p>'}`);
  const ac = card(`${chead('Accounts & net worth', '<button class="w-link" data-act="acctNew">+ Add</button>')}<div class="big num" style="margin-bottom:6px">${money0(netWorth())}</div>
    ${S.accounts.map((a) => `<button class="tx press plain" style="width:100%" data-act="acctOpen" data-arg="${a.id}"><span>${esc(a.name)} <span class="mut" style="font-size:12px">· ${ACCT.find(([k]) => k === a.type)?.[1] || ''}${a.at ? ' · updated ' + new Date(a.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}</span></span><span>${money(a.bal)}</span></button>`).join('')}
    ${S.debts.length ? `<div class="tx"><span>Debts</span><span style="color:var(--rose)">−${money(sum(S.debts.map((d) => d.bal)))}</span></div>` : ''}
    ${!S.accounts.length ? '<p class="sub" style="margin:0">Add accounts and type in their balances to track your net worth.</p>' : ''}`);
  return (on('savings') ? sv : '') + (on('debts') ? db : '') + (on('networth') ? ac : '');
}
ACTS.mSeg = (k) => { mSeg = k; scrollTo(0, 0); };
const planOn = () => on('savings') || on('debts') || on('networth');
PAGES.money = () => pageHead('Finances', 'Private · on this phone only')
  + seg('mSeg', [['overview', 'Overview'], ['activity', 'Activity'], ['bills', 'Bills'], ...(planOn() ? [['plan', 'Goals']] : [])], (mSeg = mSeg === 'plan' && !planOn() ? 'overview' : mSeg))
  + (mSeg === 'overview' || mSeg === 'activity' ? monthNav() : '')
  + `<div class="pg">${{ overview, activity, bills: billsPage, plan: planPage }[mSeg]()}</div>`;

// ---------- bank CSV import (read on the phone, nothing is sent) ----------
let imp = null; // { rows: [{date, label, amt}], flip, name }
function splitCSV(text) {
  const rows = [], d = text.replace(/^﻿/, ''); let row = [], cell = '', q = false;
  for (let i = 0; i < d.length; i++) {
    const c = d[i];
    if (q) { if (c === '"') { if (d[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === ';' && !d.includes(',')) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && d[i + 1] === '\n') i++; row.push(cell); if (row.some((x) => x.trim())) rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x.trim())) rows.push(row);
  return rows.map((r) => r.map((x) => x.trim()));
}
function toDate(v) {
  v = (v || '').trim(); let m;
  if ((m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; }
  const t = Date.parse(v); return isNaN(t) ? null : dkey(new Date(t));
}
const amtOf = (v) => { if (!v) return NaN; const neg = /^\(.*\)$/.test(v.trim()) || /-/.test(v); const n = parseFloat(v.replace(/[^0-9.]/g, '')); return isNaN(n) ? NaN : neg ? -n : n; };
// OFX / QFX (Quicken / Money download)
function parseOFX(text) {
  return [...text.matchAll(/<STMTTRN>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi)].map(([, b]) => {
    const g = (t) => (b.match(new RegExp(`<${t}>([^<\r\n]*)`, 'i')) || [])[1]?.trim();
    const d = g('DTPOSTED') || g('DTUSER') || '';
    return { date: /^\d{8}/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : null, label: (g('NAME') || g('MEMO') || 'Bank transaction').replace(/&amp;/g, '&').slice(0, 60), amt: parseFloat(g('TRNAMT')) };
  }).filter((x) => x.date && !isNaN(x.amt) && x.amt !== 0);
}
// CSV with no header row: find the date, amount and description columns from the values
function guessCols(rows) {
  const n = Math.max(...rows.map((r) => r.length)), body = rows.slice(0, 40), score = (f) => Array.from({ length: n }, (_, i) => body.filter((r) => f(r[i] || '')).length);
  const ds = score((v) => /^\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(v.trim())), di = ds.indexOf(Math.max(...ds));
  if (ds[di] < body.length / 2) return null;
  const as = score((v) => /^[-+(]?\$?[\d,]*\.\d{2}\)?$/.test(v.trim())); as[di] = -1;
  const ai = as.indexOf(Math.max(...as)); if (as[ai] < body.length / 2) return null;
  const ls = score((v) => /[a-z]{3}/i.test(v)).map((c, i) => (i === di || i === ai ? -1 : c + sum(body.map((r) => (r[i] || '').length)) / 1000));
  return { di, ai, li: ls.indexOf(Math.max(...ls)) };
}
export function parseBank(text) {
  if (/<STMTTRN>/i.test(text)) return parseOFX(text);
  const rows = splitCSV(text); if (!rows.length) return [];
  const hi = rows.slice(0, 15).findIndex((r) => r.some((c) => /date/i.test(c)) && r.some((c) => /amount|debit|credit|withdraw|deposit|payment|money|paid/i.test(c)));
  if (hi < 0) {
    const g = guessCols(rows); if (!g) return [];
    return rows.map((r) => ({ date: toDate(r[g.di]), label: (r[g.li] || 'Bank transaction').replace(/\s+/g, ' ').slice(0, 60), amt: amtOf(r[g.ai]) })).filter((x) => x.date && !isNaN(x.amt) && x.amt !== 0);
  }
  const h = rows[hi].map((c) => c.toLowerCase()), col = (re, not) => h.findIndex((c) => re.test(c) && !(not && not.test(c)));
  const di = col(/date/, /post/) >= 0 ? col(/date/, /post/) : col(/date/);
  const li = [col(/desc/), col(/payee|merchant|name/), col(/memo|detail|narrative/)].find((i) => i >= 0);
  const ai = col(/amount|^amt/, /balance/), dr = col(/debit|withdraw|payment|money out|paid out/), cr = col(/credit|deposit|money in|paid in/);
  return rows.slice(hi + 1).map((r) => {
    const date = toDate(r[di]); let amt = NaN;
    if (ai >= 0 && r[ai]) amt = amtOf(r[ai]);
    else { const a = amtOf(r[dr]), b = amtOf(r[cr]); amt = !isNaN(a) && a !== 0 ? -Math.abs(a) : !isNaN(b) ? Math.abs(b) : NaN; }
    return { date, label: (r[li] ?? '').replace(/\s+/g, ' ').slice(0, 60) || 'Bank transaction', amt };
  }).filter((x) => x.date && !isNaN(x.amt) && x.amt !== 0);
}
const GUESS = [[/uber|lyft|shell|chevron|exxon|bp\b|gas|fuel|parking|transit|metro/i, 'Transport'], [/grocery|market|kroger|safeway|walmart|aldi|trader|whole foods|costco|restaurant|cafe|coffee|starbucks|mcdonald|chipotle|doordash|grubhub|pizza|burger/i, 'Food'],
  [/amazon|target|best buy|store|shop|mall/i, 'Shopping'], [/pharmacy|cvs|walgreens|doctor|dental|clinic|hospital|gym|fitness/i, 'Health'], [/netflix|spotify|hulu|disney|movie|cinema|steam|playstation|xbox|ticket/i, 'Fun'],
  [/rent|mortgage|electric|water|utility|internet|comcast|verizon|at&t|t-mobile|insurance|phone/i, 'Bills']];
const guessCat = (l) => (GUESS.find(([re]) => re.test(l)) || [, 'Other'])[1];
const TRANSFER = /\btransfer\b|\bxfer\b|\btfr\b|keep the change/i;
const isDup = (x) => st().tx.some((t) => t.date === x.date && Math.abs(t.amt - Math.abs(x.amt)) < 0.005 && (t.label === x.label || t.bank));
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'csvFile' || !e.target.files[0]) return;
  const f = e.target.files[0];
  try { const rows = parseBank(await f.text()); if (!rows.length) { api.openSheet('bankHelp'); } else { imp = { rows, flip: false, keepTr: false, name: f.name }; api.openSheet('bankImport'); } }
  catch (err) { api.toast('Couldn’t read that file'); }
  e.target.value = '';
});
SHEETS.bankImport = () => {
  if (!imp) return '';
  const all = imp.rows.map((x) => ({ ...x, amt: imp.flip ? -x.amt : x.amt })), rows = all.filter((x) => imp.keepTr || !TRANSFER.test(x.label)), tr = all.length - rows.length, news = rows.filter((x) => !isDup({ ...x, amt: Math.abs(x.amt) }));
  const out = news.filter((x) => x.amt < 0), inn = news.filter((x) => x.amt > 0);
  return `${api.title('Import bank file')}<p class="sub" style="margin-top:-8px">${esc(imp.name)} · ${rows.length} rows${rows.length - news.length ? ` · ${rows.length - news.length} already added` : ''}${tr ? ` · ${tr} transfers skipped` : ''}</p>
    <div class="stats3">${stat(out.length, 'Expenses')}${stat(inn.length, 'Income')}${stat(money0(sum(out.map((x) => -x.amt))), 'Spent')}</div>
    <div class="field" style="margin-top:14px"><label>Preview</label>${news.slice(0, 6).map((x) => `<div class="tx"><span>${fmtD(x.date)} · ${esc(x.label)} <span class="mut" style="font-size:12px">· ${x.amt > 0 ? 'Income' : guessCat(x.label)}</span></span><span style="color:${x.amt > 0 ? 'var(--teal)' : 'inherit'}">${x.amt > 0 ? '+' : ''}${money(Math.abs(x.amt))}</span></div>`).join('') || '<p class="sub">Nothing new in this file.</p>'}</div>
    <p class="sub">Spending showing as income? Tap below to swap them.</p>${chips('bankFlip', [['1', 'Swap expenses and income']], imp.flip ? '1' : '')}
    ${tr || imp.keepTr ? `<p class="sub" style="margin-top:12px">Transfers between your own accounts are skipped so they don’t count as income or spending.</p>${chips('bankTr', [['1', 'Include transfers']], imp.keepTr ? '1' : '')}` : ''}
    <div class="sheet-actions"><button class="btn soft" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="bankDo" ${news.length ? '' : 'disabled'}>Import ${news.length}</button></div>`;
};
ACTS.bankTr = () => { imp.keepTr = !imp.keepTr; api.refreshSheet(); return 'nr'; };
ACTS.bankFlip = () => { imp.flip = !imp.flip; api.refreshSheet(); return 'nr'; };
ACTS.bankDo = () => {
  const S = st(); let n = 0;
  const dup = imp.rows.map((x) => isDup({ date: x.date, label: x.label, amt: Math.abs(x.amt) }));
  imp.rows.forEach((x, i) => {
    const amt = imp.flip ? -x.amt : x.amt; if (dup[i] || (!imp.keepTr && TRANSFER.test(x.label))) return;
    S.tx.push({ id: uid(), date: x.date, type: amt > 0 ? 'income' : 'expense', label: x.label, cat: amt > 0 ? 'Other' : guessCat(x.label), amt: r2(Math.abs(amt)), bank: 1 }); n++;
  });
  imp = null; api.closeSheet(); api.toast(`${n} transactions imported`);
};
SHEETS.bankHelp = () => `${api.title('Couldn’t read that file')}<p class="note">Meridian looks for a date, a description and an amount on each line.</p>
  <ol class="steps"><li>In your bank’s download screen, pick <b>CSV</b> (or <b>OFX / QFX / Quicken</b>).</li><li>Don’t pick PDF or Excel (.xlsx).</li><li>Try again with the new file.</li></ol>
  <div class="sheet-actions"><button class="btn primary" data-act="closeSheet">OK</button></div>`;
