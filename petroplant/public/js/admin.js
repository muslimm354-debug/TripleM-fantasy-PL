// Owner dashboard: pipeline overview, request handling, customers, pricing.
import { CATALOGUE, MATERIALS, evaluate, defaults } from '/shared/calc.js';
import { t, L, lang, num, money, date, onLang, applyStatic } from './i18n.js';
import { api, toast, esc, initChrome, authForm } from './api.js';

const main = document.getElementById('main');
const drawer = document.getElementById('drawer');
const T = (ar, en) => (lang === 'ar' ? ar : en);
const OPEN = ['new', 'review', 'offered'];
let data = null;
let tab = 'overview';
let filter = 'all';
let query = '';

const value = (q) => q.offer ?? q.estimate;

// ---------------------------------------------------------------- shell
function render() {
  if (!data) return;
  const open = data.quotes.filter((q) => OPEN.includes(q.status)).length;
  main.innerHTML = `
    <div class="owner-head"><h1>${t('nav.admin')}</h1></div>
    <div class="tabs" role="tablist">
      ${[['overview', T('نظرة عامة', 'Overview')], ['requests', T('طلبات الأسعار', 'Quote requests'), open], ['customers', T('العملاء', 'Customers'), data.customers.length], ['pricing', T('التسعير', 'Pricing')]]
        .map(([k, label, n]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${label}${n != null ? `<span class="count">${num(n)}</span>` : ''}</button>`).join('')}
    </div>
    <section id="pane"></section>`;
  main.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; closeDrawer(); render(); }));
  ({ overview, requests, customers, pricing })[tab]();
}
const pane = () => document.getElementById('pane');

// ---------------------------------------------------------------- overview
function overview() {
  const qs = data.quotes;
  const open = qs.filter((q) => OPEN.includes(q.status));
  const won = qs.filter((q) => q.status === 'won');
  const decided = qs.filter((q) => q.status === 'won' || q.status === 'lost').length;
  const pipeline = open.reduce((a, q) => a + value(q), 0);
  const wonVal = won.reduce((a, q) => a + value(q), 0);
  const fresh = qs.filter((q) => q.status === 'new').length;

  pane().innerHTML = `
    <dl class="kpis">
      <div class="kpi"><dt>${T('طلبات مفتوحة', 'Open requests')}</dt><dd>${num(open.length)}<span class="sub">${T(`${num(fresh)} بانتظار المراجعة`, `${num(fresh)} waiting for review`)}</span></dd></div>
      <div class="kpi"><dt>${T('قيمة الطلبات المفتوحة', 'Open pipeline value')}</dt><dd>${money(pipeline)}</dd></div>
      <div class="kpi"><dt>${T('قيمة العروض المقبولة', 'Accepted value')}</dt><dd>${money(wonVal)}<span class="sub">${T(`${num(won.length)} طلب`, `${num(won.length)} requests`)}</span></dd></div>
      <div class="kpi"><dt>${T('نسبة القبول', 'Win rate')}</dt><dd>${decided ? `${num((won.length / decided) * 100)}%` : '–'}<span class="sub">${T(`من ${num(decided)} طلبات محسومة`, `of ${num(decided)} decided`)}</span></dd></div>
      <div class="kpi"><dt>${T('العملاء', 'Customers')}</dt><dd>${num(data.customers.length)}</dd></div>
    </dl>
    <div class="charts">
      <figure class="chart" id="chWeeks"><h2>${T('الطلبات أسبوعيًا', 'Requests per week')}</h2><p class="cap">${T('آخر 12 أسبوعًا', 'Last 12 weeks')}</p></figure>
      <figure class="chart" id="chUnits"><h2>${T('قيمة الطلبات المفتوحة حسب المعدة', 'Open pipeline by unit')}</h2><p class="cap">${T('العرض النهائي إن وُجد، وإلا التقدير', 'Final offer where set, otherwise the estimate')}</p></figure>
    </div>`;

  // Requests per week (columns).
  const weeks = [];
  const now = new Date();
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  for (let i = 11; i >= 0; i--) weeks.push({ start: new Date(monday - i * 7 * 864e5), n: 0 });
  for (const q of qs) {
    const d = new Date(q.created_at.replace(' ', 'T') + 'Z');
    const w = weeks.findLast((x) => d >= x.start);
    if (w) w.n++;
  }
  const fmtW = (d) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' }).format(d);
  columns(document.getElementById('chWeeks'), weeks.map((w) => ({ label: fmtW(w.start), v: w.n, tip: `${T('أسبوع', 'Week of')} ${fmtW(w.start)}: ${num(w.n)} ${T('طلب', w.n === 1 ? 'request' : 'requests')}` })));

  // Pipeline by unit (horizontal bars).
  const byUnit = Object.keys(CATALOGUE).map((k) => {
    const list = open.filter((q) => q.equipment === k);
    return { label: CATALOGUE[k].tag, name: L(CATALOGUE[k]), v: list.reduce((a, q) => a + value(q), 0), n: list.length };
  }).sort((a, b) => b.v - a.v);
  bars(document.getElementById('chUnits'), byUnit);
}

function tipFor(fig) {
  let tip = fig.querySelector('.tip');
  if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; fig.append(tip); }
  return tip;
}
const niceMax = (m) => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)); return Math.ceil(m / p) * p; };
const compact = (n) => new Intl.NumberFormat(lang === 'ar' ? 'ar-u-nu-latn' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

function columns(fig, rows) {
  const W = 520, H = 220, pl = 32, pb = 26, pt = 18;
  const max = niceMax(Math.max(...rows.map((r) => r.v), 4));
  const step = (W - pl) / rows.length, bw = Math.min(24, step * 0.6);
  const y = (v) => H - pb - ((H - pb - pt) * v) / max;
  const ticks = [0, max / 2, max];
  const rtl = lang === 'ar';
  const x = (i) => (rtl ? W - pl - (i + 0.5) * step : pl + (i + 0.5) * step);
  const peak = rows.reduce((a, r, i) => (r.v > rows[a].v ? i : a), 0);
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(fig.querySelector('h2').textContent)}">
    <g class="grid">${ticks.map((v) => `<line x1="${rtl ? 0 : pl}" x2="${rtl ? W - pl : W}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
    <g class="axis">${ticks.map((v) => `<text x="${rtl ? W - pl + 8 : pl - 8}" y="${y(v) + 4}" text-anchor="${rtl ? 'start' : 'end'}">${num(v)}</text>`).join('')}
      ${rows.map((r, i) => (i % 2 === (rows.length - 1) % 2 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(r.label)}</text>` : '')).join('')}</g>
    ${rows.map((r, i) => {
      const h = Math.max(0, y(0) - y(r.v)), bx = x(i) - bw / 2, rad = Math.min(4, h);
      const path = h ? `M${bx},${y(0)} V${y(r.v) + rad} Q${bx},${y(r.v)} ${bx + rad},${y(r.v)} H${bx + bw - rad} Q${bx + bw},${y(r.v)} ${bx + bw},${y(r.v) + rad} V${y(0)} Z` : '';
      return `<g data-i="${i}"><rect class="hit" x="${x(i) - step / 2}" y="${pt}" width="${step}" height="${H - pb - pt}"/>${path ? `<path class="bar" d="${path}"/>` : ''}${i === peak && r.v ? `<text class="val" x="${x(i)}" y="${y(r.v) - 6}" text-anchor="middle">${num(r.v)}</text>` : ''}</g>`;
    }).join('')}
  </svg>`;
  fig.insertAdjacentHTML('beforeend', svg);
  hover(fig, rows, (i) => [x(i) / W, y(rows[i].v) / H]);
}

function bars(fig, rows) {
  if (!rows.some((r) => r.v)) { fig.insertAdjacentHTML('beforeend', `<p class="chart-empty">${T('لا طلبات مفتوحة الآن.', 'No open requests right now.')}</p>`); return; }
  const W = 520, rowH = 30, pl = 70, pr = 86, H = rows.length * rowH + 8;
  const max = Math.max(...rows.map((r) => r.v));
  const rtl = lang === 'ar';
  const len = (v) => ((W - pl - pr) * v) / max;
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(fig.querySelector('h2').textContent)}">
    ${rows.map((r, i) => {
      const cy = i * rowH + rowH / 2, l = len(r.v), bh = 18, rad = Math.min(4, l);
      const x0 = rtl ? W - pl : pl, x1 = rtl ? x0 - l : x0 + l, s = rtl ? -1 : 1;
      const path = l ? `M${x0},${cy - bh / 2} H${x1 - s * rad} Q${x1},${cy - bh / 2} ${x1},${cy - bh / 2 + rad} V${cy + bh / 2 - rad} Q${x1},${cy + bh / 2} ${x1 - s * rad},${cy + bh / 2} H${x0} Z` : '';
      return `<g data-i="${i}"><rect class="hit" x="0" y="${i * rowH}" width="${W}" height="${rowH}"/>${path ? `<path class="bar" d="${path}"/>` : ''}
        <text class="lbl" x="${rtl ? W - 4 : 4}" y="${cy + 4}" text-anchor="start" style="font-weight:600">${esc(r.label)}</text>
        ${r.v ? `<text class="val" x="${x1 + s * 8}" y="${cy + 4}" text-anchor="${rtl ? 'end' : 'start'}">${compact(r.v)}</text>` : ''}</g>`;
    }).join('')}
    <line x1="${rtl ? W - pl : pl}" x2="${rtl ? W - pl : pl}" y1="0" y2="${H - 8}" stroke="#c3c9cc"/>
  </svg>`;
  rows.forEach((r) => { r.tip = `${r.label} ${r.name}: ${money(r.v)} (${num(r.n)} ${T('طلب', r.n === 1 ? 'request' : 'requests')})`; });
  fig.insertAdjacentHTML('beforeend', svg);
  hover(fig, rows, (i) => [rtl ? (W - pl - len(rows[i].v)) / W : (pl + len(rows[i].v)) / W, (i * rowH + 4) / H]);
}

function hover(fig, rows, at) {
  const svg = fig.querySelector('svg'), tip = tipFor(fig);
  svg.addEventListener('pointermove', (e) => {
    const g = e.target.closest('[data-i]');
    svg.querySelectorAll('.bar.on').forEach((b) => b.classList.remove('on'));
    if (!g) { tip.classList.remove('on'); return; }
    const i = +g.dataset.i;
    g.querySelector('.bar')?.classList.add('on');
    const [fx, fy] = at(i), r = svg.getBoundingClientRect(), fr = fig.getBoundingClientRect();
    tip.textContent = rows[i].tip;
    tip.style.left = `${r.left - fr.left + fx * r.width}px`;
    tip.style.top = `${r.top - fr.top + fy * r.height}px`;
    tip.classList.add('on');
  });
  svg.addEventListener('pointerleave', () => { tip.classList.remove('on'); svg.querySelectorAll('.bar.on').forEach((b) => b.classList.remove('on')); });
}

// ---------------------------------------------------------------- requests
function requests() {
  const opts = ['all', ...data.statuses];
  const list = data.quotes.filter((q) => (filter === 'all' || q.status === filter) &&
    (!query || `${q.ref} ${q.customer} ${q.company} ${q.email} ${CATALOGUE[q.equipment].tag} ${L(CATALOGUE[q.equipment])}`.toLowerCase().includes(query.toLowerCase())));
  pane().innerHTML = `
    <div class="toolbar">
      <div class="seg">${opts.map((s) => `<button type="button" data-f="${s}" class="${filter === s ? 'is-on' : ''}">${s === 'all' ? T('الكل', 'All') : t(`st.${s}`)} <small>${num(s === 'all' ? data.quotes.length : data.quotes.filter((q) => q.status === s).length)}</small></button>`).join('')}</div>
      <input type="search" id="q" placeholder="${T('ابحث بالرقم أو العميل أو المعدة', 'Search by reference, customer or unit')}" value="${esc(query)}">
    </div>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>${T('المرجع', 'Reference')}</th><th>${T('التاريخ', 'Date')}</th><th>${T('العميل', 'Customer')}</th><th>${T('المعدة', 'Unit')}</th><th class="num">${T('الكمية', 'Qty')}</th><th class="num">${T('التقدير', 'Estimate')}</th><th class="num">${T('العرض', 'Offer')}</th><th>${T('الحالة', 'Status')}</th></tr></thead>
      <tbody>${list.length ? list.map((q) => `<tr data-id="${q.id}">
        <td dir="ltr">${q.ref}</td><td>${date(q.created_at)}</td>
        <td class="who">${esc(q.customer)}<small>${esc(q.company || q.email)}</small></td>
        <td><span class="tagc">${CATALOGUE[q.equipment].tag}</span> ${esc(L(CATALOGUE[q.equipment]))}</td>
        <td class="num">${num(q.quantity)}</td><td class="num">${money(q.estimate)}</td><td class="num">${q.offer ? money(q.offer) : '–'}</td>
        <td><span class="status" data-s="${q.status}">${t(`st.${q.status}`)}</span></td></tr>`).join('')
        : `<tr><td colspan="8" class="chart-empty">${data.quotes.length ? T('لا طلبات تطابق هذا البحث.', 'No requests match this search.') : T('لم تصل طلبات بعد. ستظهر هنا فور إرسال أي عميل طلبًا من المصنع.', 'No requests yet. They appear here as soon as a customer sends one from the plant.')}</td></tr>`}</tbody>
    </table></div>`;
  pane().querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.f; requests(); }));
  const q = document.getElementById('q');
  q.addEventListener('input', () => { query = q.value; const pos = q.selectionStart; requests(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(pos, pos); });
  pane().querySelector('tbody').addEventListener('click', (e) => { const tr = e.target.closest('[data-id]'); if (tr) openDrawer(+tr.dataset.id); });
}

function openDrawer(id) {
  const q = data.quotes.find((x) => x.id === id);
  const c = CATALOGUE[q.equipment];
  const spec = c.params.map((p) => `<tr><th>${esc(L(p))}</th><td>${esc(p.kind === 'num' ? `${num(q.spec[p.key], 2)} ${p.unit}` : L(p.options[q.spec[p.key]]))}</td></tr>`).join('');
  const res = q.results.rows.map(([, ar, en, v, u]) => `<tr><th>${esc(T(ar, en))}</th><td><b>${num(v, 2)}</b> <span>${u}</span></td></tr>`).join('');
  drawer.innerHTML = `
    <div class="d-head"><div><p class="i-tag" style="font:700 30px/1 var(--display)">${c.tag}</p><h2 style="font-size:18px;margin-top:6px">${esc(L(c))}</h2><p class="meta"><bdi dir="ltr">${q.ref}</bdi><bdi>${date(q.created_at)}</bdi></p></div>
      <button class="icon-btn" id="dClose" aria-label="${t('insp.close')}">✕</button></div>
    <h3>${T('العميل', 'Customer')}</h3>
    <div class="contact"><b>${esc(q.customer)}</b>${q.company ? `<br>${esc(q.company)}` : ''}<br>
      <a href="mailto:${esc(q.email)}" dir="ltr">${esc(q.email)}</a>${q.phone ? `<br><span dir="ltr">${esc(q.phone)}</span>` : ''}${q.country ? `<br>${esc(q.country)}` : ''}</div>
    <h3>${T('المشروع', 'Project')}</h3>
    <table class="sheet">
      <tr><th>${t('q.qty')}</th><td>${num(q.quantity)}</td></tr>
      <tr><th>${t('q.site')}</th><td>${esc(q.site) || '–'}</td></tr>
      <tr><th>${t('q.needed')}</th><td>${q.needed_by ? date(q.needed_by) : '–'}</td></tr>
      <tr><th>${T('مدة التصنيع المقدّرة', 'Estimated lead time')}</th><td>${num(q.results.lead)} ${t('insp.weeks')}</td></tr>
    </table>
    ${q.customer_note ? `<h3>${T('ملاحظة العميل', 'Customer note')}</h3><p class="note">${esc(q.customer_note)}</p>` : ''}
    <h3>${t('insp.spec')}</h3><table class="sheet">${spec}</table>
    <h3>${t('insp.sheet')}</h3><table class="sheet">${res}</table>
    ${q.results.warnings.length ? `<h3>${t('insp.checks')}</h3><ul class="checks">${q.results.warnings.map((w) => `<li>${esc(L(w))}</li>`).join('')}</ul>` : ''}
    <h3>${T('الرد على العميل', 'Respond to the customer')}</h3>
    <form class="form" id="dForm" style="margin-top:0">
      <div class="pair">
        <label><span>${T('الحالة', 'Status')}</span><select name="status">${data.statuses.map((s) => `<option value="${s}" ${s === q.status ? 'selected' : ''}>${t(`st.${s}`)}</option>`).join('')}</select></label>
        <label><span>${T('قيمة العرض النهائي (دولار)', 'Final offer (USD)')}</span><input name="offer" type="number" min="0" step="100" dir="ltr" value="${q.offer ?? ''}" placeholder="${Math.round(q.estimate)}"></label>
      </div>
      <label><span>${T('رسالة يراها العميل في حسابه', 'Message the customer sees in their account')}</span><textarea name="owner_note" rows="3">${esc(q.owner_note)}</textarea></label>
      <p class="form-error" role="alert"></p>
      <button class="btn btn-ink">${T('احفظ الرد', 'Save response')}</button>
    </form>`;
  drawer.hidden = false;
  document.getElementById('dClose').onclick = closeDrawer;
  document.getElementById('dForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, err = f.querySelector('.form-error');
    err.textContent = '';
    try {
      await api(`/api/admin/quotes/${id}`, { method: 'PATCH', body: Object.fromEntries(new FormData(f)) });
      toast(T(`حُفظ الرد على ${q.ref}.`, `Response to ${q.ref} saved.`));
      await load();
      openDrawer(id);
    } catch (ex) { err.textContent = ex.message; }
  };
}
function closeDrawer() { drawer.hidden = true; drawer.innerHTML = ''; }
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

// ---------------------------------------------------------------- customers
function customers() {
  pane().innerHTML = `<div class="table-wrap"><table class="data">
    <thead><tr><th>${T('العميل', 'Customer')}</th><th>${t('auth.email')}</th><th>${t('auth.phone')}</th><th>${t('auth.country')}</th><th>${T('تاريخ التسجيل', 'Joined')}</th><th class="num">${T('الطلبات', 'Requests')}</th><th class="num">${T('قيمة المقبول', 'Accepted value')}</th></tr></thead>
    <tbody>${data.customers.length ? data.customers.map((c) => `<tr>
      <td class="who">${esc(c.name)}<small>${esc(c.company)}</small></td><td dir="ltr"><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></td>
      <td dir="ltr">${esc(c.phone) || '–'}</td><td>${esc(c.country) || '–'}</td><td>${date(c.created_at)}</td>
      <td class="num">${num(c.quotes)}</td><td class="num">${c.won_value ? money(c.won_value) : '–'}</td></tr>`).join('')
      : `<tr><td colspan="7" class="chart-empty">${T('لا عملاء مسجّلون بعد.', 'No customers have signed up yet.')}</td></tr>`}</tbody></table></div>`;
}

// ---------------------------------------------------------------- pricing
function pricing() {
  const p = structuredClone(data.pricing);
  pane().innerHTML = `
    <div class="pricing">
      <section class="panel">
        <h2>${T('معاملات التسعير', 'Pricing factors')}</h2>
        <form class="form" id="pForm">
          <div class="pair">
            <label><span>${T('هامش الربح %', 'Margin %')}</span><input name="margin" type="number" min="0" max="100" step="0.5" dir="ltr" value="${+(p.margin * 100).toFixed(2)}"></label>
            <label><span>${T('مؤشر السوق (1 = الأساس)', 'Market index (1 = base)')}</span><input name="marketFactor" type="number" min="0.3" max="3" step="0.01" dir="ltr" value="${p.marketFactor}"></label>
          </div>
          <table class="sheet rates"><thead><tr><th>${T('المادة', 'Material')}</th><td style="color:var(--steel);font-size:12.5px">${T('دولار / كغ مصنّع', 'USD per fabricated kg')}</td></tr></thead>
            <tbody>${Object.entries(MATERIALS).map(([k, m]) => `<tr><th>${esc(L(m))}</th><td><input name="rate_${k}" type="number" min="0.5" max="500" step="0.1" dir="ltr" value="${p.rates[k]}"></td></tr>`).join('')}</tbody></table>
          <p class="form-error" role="alert"></p>
          <button class="btn btn-ink">${T('احفظ الأسعار', 'Save pricing')}</button>
        </form>
      </section>
      <section class="panel">
        <h2>${T('معاينة على المواصفات الافتراضية', 'Preview on default specs')}</h2>
        <p class="cap" style="font-size:13px;color:var(--steel);margin:4px 0 8px">${T('ما يراه العملاء في المصنع بعد الحفظ.', 'What customers see in the plant once you save.')}</p>
        <table class="sheet preview" id="preview"></table>
      </section>
    </div>`;
  const form = document.getElementById('pForm');
  const read = () => ({
    margin: (+form.margin.value || 0) / 100,
    marketFactor: +form.marketFactor.value || 1,
    currency: p.currency,
    rates: Object.fromEntries(Object.keys(MATERIALS).map((k) => [k, +form[`rate_${k}`].value || p.rates[k]]))
  });
  const preview = () => {
    const np = read();
    document.getElementById('preview').innerHTML = Object.keys(CATALOGUE).map((k) => {
      const before = evaluate(k, defaults(k), data.pricing).cost, after = evaluate(k, defaults(k), np).cost;
      const d = before ? (after - before) / before : 0;
      return `<tr><th><b class="tagc">${CATALOGUE[k].tag}</b> ${esc(L(CATALOGUE[k]))}</th><td><b>${money(after)}</b></td><td class="num delta ${d > 0.0005 ? 'up' : d < -0.0005 ? 'down' : ''}">${Math.abs(d) > 0.0005 ? `${d > 0 ? '+' : '−'}${num(Math.abs(d) * 100, 1)}%` : ''}</td></tr>`;
    }).join('');
  };
  form.addEventListener('input', preview);
  preview();
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      data.pricing = await api('/api/admin/pricing', { method: 'PUT', body: read() });
      toast(T('حُفظت الأسعار وطُبّقت على المصنع.', 'Pricing saved and applied to the plant.'));
      pricing();
    } catch (ex) { form.querySelector('.form-error').textContent = ex.message; }
  };
}

// ---------------------------------------------------------------- boot
async function load() {
  data = await api('/api/admin/summary');
  render();
}
async function boot() {
  const user = await initChrome();
  if (!user) {
    const { needed } = await api('/api/setup').catch(() => ({ needed: false }));
    if (needed) return setupOwner();
    main.innerHTML = `<section class="auth-card"><h1>${t('nav.admin')}</h1><p class="lede">${T('سجّل الدخول بحساب المالك.', 'Sign in with the owner account.')}</p><div id="authHost"></div></section>`;
    authForm(document.getElementById('authHost'), () => boot());
    return;
  }
  if (user.role !== 'admin' && (await api('/api/setup').catch(() => ({}))).needed) return setupOwner(user);
  if (user.role !== 'admin') {
    main.innerHTML = `<div class="denied"><h1>${T('هذه الصفحة للمالك فقط', 'This page is for the owner only')}</h1><p class="lede">${T('حسابك حساب عميل. تابِع طلباتك من صفحة حسابي.', 'Your account is a customer account. Track your requests in My account.')}</p><a class="btn btn-ink" href="/account">${t('nav.account')}</a></div>`;
    return;
  }
  await load();
}
// First run: the owner creates their own account here; no password lives in the code.
function setupOwner(current) {
  main.innerHTML = `<section class="auth-card">
    <h1>${T('أنشئ حساب المالك', 'Create the owner account')}</h1>
    <p class="lede">${T('هذه أول مرة تُشغَّل فيها المنصة. الحساب الذي تنشئه الآن هو الوحيد الذي يدخل لوحة المالك.', 'This is the first time the platform has run. The account you create now is the only one that can open the owner dashboard.')}</p>
    ${current ? `<p class="lede" style="margin-top:10px">${T('أنت داخل بحساب عميل. لتجعله حساب المالك اكتب بريده وكلمة مروره نفسها، أو اكتب بريدًا جديدًا لحساب مالك منفصل.', 'You are signed in with a customer account. To make it the owner account, enter its email and password; or enter a new email for a separate owner account.')}</p>` : ''}
    <form class="form" id="setup">
      <label><span>${t('auth.name')}</span><input name="name" autocomplete="name" required value="${esc(current?.name || '')}"></label>
      <label><span>${t('auth.email')}</span><input name="email" type="email" autocomplete="email" required dir="ltr" value="${esc(current?.email || '')}"></label>
      <label><span>${t('auth.password')}</span><input name="password" type="password" autocomplete="new-password" minlength="${current ? 8 : 10}" required placeholder="${T('10 أحرف على الأقل', 'At least 10 characters')}"></label>
      <p class="form-error" role="alert"></p>
      <button class="btn btn-ink">${T('أنشئ الحساب وادخل', 'Create account and open dashboard')}</button>
    </form></section>`;
  document.getElementById('setup').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try { await api('/api/setup', { method: 'POST', body: Object.fromEntries(new FormData(f)) }); location.reload(); }
    catch (ex) { f.querySelector('.form-error').textContent = ex.message; }
  };
}

onLang(() => { if (data) { render(); } else boot(); });
applyStatic();
boot();
