// Plant page: wires the 3D scene to the equipment list, the inspector
// (take apart, specification, datasheet, estimate) and the quote request.
import { Plant, SERVICES } from './scene.js';
import { CATALOGUE, DEFAULT_PRICING, evaluate, defaults, sanitize } from '/shared/calc.js';
import { t, L, lang, num, money, onLang, applyStatic } from './i18n.js';
import { api, toast, esc, initChrome, authForm } from './api.js';

const TYPES = ['column', 'exchanger', 'reactor', 'separator', 'pump', 'compressor', 'tank'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);

let user = null;
let pricing = DEFAULT_PRICING;
const specs = {};
const results = {};
let current = null;
let tour = null;

for (const type of TYPES) {
  const saved = JSON.parse(localStorage.getItem(`atlas.spec.${type}`) || 'null');
  specs[type] = saved ? sanitize(type, saved) : defaults(type);
}

const plant = new Plant($('#plant'), { reducedMotion: reduced });
const compute = (type) => (results[type] = evaluate(type, specs[type], pricing));
for (const type of TYPES) plant.setUnit(type, specs[type], compute(type));
plant.intro();

// ---------------------------------------------------------------- equipment list
function renderIndex() {
  $('#unitList').innerHTML = TYPES.map((type) => {
    const c = CATALOGUE[type];
    return `<li><button type="button" class="unit-row${type === current ? ' is-on' : ''}" data-type="${type}">
      <span class="u-tag">${c.tag}</span>
      <span class="u-name">${esc(L(c))}</span>
      <span class="u-price">${t('index.from')} ${money(results[type].cost, pricing.currency)}</span>
    </button></li>`;
  }).join('');
  $('#legendList').innerHTML = Object.entries(SERVICES).map(([k, c]) =>
    `<li><i style="background:#${c.toString(16).padStart(6, '0')}"></i>${t(`svc.${k}`)}</li>`).join('');
  for (const type of TYPES) {
    const el = plant.units[type].label.element;
    el.innerHTML = `<b>${CATALOGUE[type].tag}</b><span>${esc(L(CATALOGUE[type]))}</span>`;
  }
}
$('#unitList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-type]');
  if (b) { stopTour(); open(b.dataset.type); }
});
$('#unitList').addEventListener('pointerover', (e) => plant.setHover(e.target.closest('[data-type]')?.dataset.type || null));
$('#unitList').addEventListener('pointerleave', () => plant.setHover(null));

// ---------------------------------------------------------------- inspector
const insp = $('#inspector');

function open(type, { fly = true } = {}) {
  hideHero();
  if (plant.mode === 'walk') setMode('orbit');
  current = type;
  renderInspector();
  renderIndex();
  insp.hidden = false;
  document.body.classList.add('has-inspector');
  syncInsets();                       // before framing, so the camera knows what the panels cover
  plant.select(type, { fly });
}
function close() {
  current = null;
  plant.select(null);
  insp.hidden = true;
  document.body.classList.remove('has-inspector');
  syncInsets();
  renderIndex();
}
// Tell the scene which strips of the canvas are covered by panels.
function syncInsets() {
  const wide = innerWidth > 760;
  const ix = $('#index').getBoundingClientRect(), pr = $('#plant').getBoundingClientRect();
  const listW = wide ? ix.width + 16 : 0, inspW = wide && !insp.hidden ? insp.getBoundingClientRect().width : 0;
  const rtl = document.documentElement.dir === 'rtl';
  const sheetH = !wide && !insp.hidden ? pr.bottom - insp.getBoundingClientRect().top : 0;
  plant.setInsets(rtl ? inspW : listW, rtl ? listW : inspW, sheetH);
}
addEventListener('resize', syncInsets);
plant.on('select', (type) => { stopTour(); open(type); });
plant.on('deselect', () => close());

function field(p, v) {
  const label = `<span class="f-label">${esc(L(p))}${p.unit ? ` <em>${p.unit}</em>` : ''}</span>`;
  if (p.kind === 'num') {
    return `<div class="f-num">${label}
      <div class="f-row"><input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${v}" data-key="${p.key}" aria-label="${esc(L(p))}">
      <input type="number" min="${p.min}" max="${p.max}" step="${p.step}" value="${v}" data-key="${p.key}" inputmode="decimal" dir="ltr"></div></div>`;
  }
  const opts = Object.entries(p.options);
  if (opts.length <= 3) {
    return `<fieldset class="f-choice">${label.replace('span', 'legend').replace('</span>', '</legend>')}
      <div class="seg">${opts.map(([k, o]) => `<button type="button" data-key="${p.key}" data-val="${k}" class="${String(v) === k ? 'is-on' : ''}" aria-pressed="${String(v) === k}">${esc(L(o))}</button>`).join('')}</div></fieldset>`;
  }
  return `<label class="f-select">${label}<select data-key="${p.key}">${opts.map(([k, o]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${esc(L(o))}</option>`).join('')}</select></label>`;
}

function renderInspector() {
  if (!current) return;
  const c = CATALOGUE[current], s = specs[current];
  const e = plant.units[current].explodeValue;
  insp.innerHTML = `
    <header class="i-head">
      <div><p class="i-tag">${c.tag}</p><h2>${esc(L(c))}</h2><p class="i-price" id="iPrice"></p></div>
      <button type="button" class="icon-btn" id="iClose" aria-label="${t('insp.close')}">✕</button>
    </header>
    <p class="i-blurb">${esc(L(c.blurb))}</p>

    <section class="i-block i-apart">
      <h3>${t('insp.apart')}</h3>
      <div class="apart-row">
        <input type="range" id="explode" min="0" max="1" step="0.01" value="${e}" aria-label="${t('insp.apart')}">
        <button type="button" class="btn btn-line btn-sm" id="playApart">${e > 0.5 ? t('insp.assemble') : t('insp.play')}</button>
      </div>
      <div class="toggles">
        <label class="tog"><input type="checkbox" id="cutTog" ${plant.cut ? 'checked' : ''}><span>${t('insp.cut')}</span></label>
        <label class="tog"><input type="checkbox" id="ghostTog" ${plant.ghost ? 'checked' : ''}><span>${t('insp.isolate')}</span></label>
      </div>
    </section>

    <section class="i-block">
      <div class="i-h"><h3>${t('insp.spec')}</h3><button type="button" class="btn-quiet btn-sm" id="resetSpec">${t('insp.reset')}</button></div>
      <form class="spec" id="specForm">${c.params.map((p) => field(p, s[p.key])).join('')}</form>
    </section>

    <section class="i-block">
      <h3>${t('insp.sheet')}</h3>
      <table class="sheet" id="sheet"></table>
      <h3 class="sub">${t('insp.checks')}</h3>
      <ul class="checks" id="checks"></ul>
    </section>

    <section class="i-estimate" id="estimate"></section>`;
  renderResults();

  $('#iClose').onclick = close;
  const ex = $('#explode');
  ex.oninput = () => { plant.setExplode(current, +ex.value); $('#playApart').textContent = +ex.value > 0.5 ? t('insp.assemble') : t('insp.play'); };
  $('#playApart').onclick = () => animateExplode(current, plant.units[current].explodeValue > 0.5 ? 0 : 1);
  $('#cutTog').onchange = (ev) => plant.setCut(ev.target.checked);
  $('#ghostTog').onchange = (ev) => plant.setGhost(ev.target.checked);
  $('#resetSpec').onclick = () => { specs[current] = defaults(current); update(true); renderInspector(); };

  const form = $('#specForm');
  form.addEventListener('input', (ev) => {
    const k = ev.target.dataset.key;
    if (!k) return;
    const v = ev.target.type === 'number' || ev.target.type === 'range' ? +ev.target.value : ev.target.value;
    if (ev.target.type === 'number' && (ev.target.value === '' || !Number.isFinite(v))) return;
    form.querySelectorAll(`input[data-key="${k}"]`).forEach((x) => { if (x !== ev.target) x.value = v; });
    specs[current][k] = v;
    update();
  });
  form.addEventListener('change', (ev) => {                 // clamp typed numbers once the field is left
    if (ev.target.type !== 'number') return;
    specs[current] = sanitize(current, specs[current]);
    const k = ev.target.dataset.key;
    form.querySelectorAll(`input[data-key="${k}"]`).forEach((x) => { x.value = specs[current][k]; });
    update();
  });
  form.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-val]');
    if (!b) return;
    specs[current][b.dataset.key] = b.dataset.val;
    b.parentElement.querySelectorAll('button').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
    update();
  });
  $('#estimate').addEventListener('click', (ev) => { if (ev.target.closest('#requestBtn')) openQuote(); });
}

function renderResults() {
  const r = results[current];
  $('#sheet').innerHTML = r.rows.map(([, ar, en, v, unit]) =>
    `<tr><th>${esc(lang === 'ar' ? ar : en)}</th><td><b>${num(v, 2)}</b>${unit ? ` <span>${unit}</span>` : ''}</td></tr>`).join('');
  $('#checks').innerHTML = r.warnings.length
    ? r.warnings.map((w) => `<li class="warn">${esc(L(w))}</li>`).join('')
    : `<li class="ok">${t('insp.noChecks')}</li>`;
  $('#iPrice').innerHTML = `${money(r.cost, pricing.currency)} <span>${num(r.lead)} ${t('insp.weeks')}</span>`;
  $('#estimate').innerHTML = `
    <div class="est-row">
      <div><p class="est-label">${t('insp.estimate')}</p><p class="est-price">${money(r.cost, pricing.currency)}</p></div>
      <div><p class="est-label">${t('insp.lead')}</p><p class="est-lead">${num(r.lead)} ${t('insp.weeks')}</p></div>
    </div>
    <p class="est-note">${t('insp.note')}</p>
    <button type="button" class="btn btn-accent" id="requestBtn">${t('insp.request')}</button>`;
}

let rebuildTimer;
function update(immediate = false) {
  const type = current;
  localStorage.setItem(`atlas.spec.${type}`, JSON.stringify(specs[type]));
  compute(type);
  renderResults();
  renderIndex();
  clearTimeout(rebuildTimer);
  const go = () => { plant.setUnit(type, sanitize(type, specs[type]), results[type]); };
  if (immediate) go(); else rebuildTimer = setTimeout(go, 90);
}

let explodeAnim;
function animateExplode(type, to, dur = 1.6) {
  cancelAnimationFrame(explodeAnim);
  const from = plant.units[type].explodeValue;
  if (reduced) dur = 0.001;
  const t0 = performance.now();
  return new Promise((done) => {
    const step = (now) => {
      const k = Math.min(1, (now - t0) / (dur * 1000));
      const v = from + (to - from) * k;
      plant.setExplode(type, v);
      if (type === current) {
        const ex = $('#explode');
        if (ex) ex.value = v;
        const pb = $('#playApart');
        if (pb) pb.textContent = v > 0.5 ? t('insp.assemble') : t('insp.play');
      }
      if (k < 1) explodeAnim = requestAnimationFrame(step); else done();
    };
    explodeAnim = requestAnimationFrame(step);
  });
}

// ---------------------------------------------------------------- modes + tour
const modeBtns = document.querySelectorAll('[data-mode]');
function setMode(mode) {
  if (mode === 'tour') { startTour(); return; }
  stopTour();
  if (mode === 'walk' && current) close();
  plant.setMode(mode);
  modeBtns.forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === mode));
  document.body.classList.toggle('is-walking', mode === 'walk');
  $('#walkHint').hidden = mode !== 'walk';
  $('#crosshair').hidden = mode !== 'walk';
  if (mode === 'walk') hideHero();
}
modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
plant.on('walklock', (on) => {
  document.body.classList.toggle('walk-locked', on);
  if (!on && plant.mode === 'walk' && !current) $('#walkHint').hidden = false;
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function startTour() {
  if (tour) return;
  hideHero();
  if (plant.mode === 'walk') setMode('orbit');
  const me = (tour = { alive: true });
  modeBtns.forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === 'tour'));
  document.querySelector('[data-mode="tour"]').textContent = t('mode.stopTour');
  let i = current ? TYPES.indexOf(current) : 0;
  while (me.alive) {
    const type = TYPES[i % TYPES.length];
    open(type);
    plant.autoOrbit = reduced ? 0 : 0.07;
    await sleep(1700); if (!me.alive) break;
    await animateExplode(type, 1, 2.4); if (!me.alive) break;
    await sleep(3600); if (!me.alive) break;
    await animateExplode(type, 0, 1.2); if (!me.alive) break;
    await sleep(400);
    i++;
  }
}
function stopTour() {
  if (!tour) return;
  tour.alive = false;
  tour = null;
  plant.autoOrbit = 0;
  cancelAnimationFrame(explodeAnim);
  const tb = document.querySelector('[data-mode="tour"]');
  tb.textContent = t('mode.tour');
  modeBtns.forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === plant.mode));
}
plant.on('interact', () => stopTour());
document.querySelector('[data-mode="tour"]').addEventListener('click', (e) => {
  if (tour && e.isTrusted) { e.stopImmediatePropagation(); stopTour(); }
}, { capture: true });
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && current && !$('#quoteDialog').open) close();
});

// ---------------------------------------------------------------- hero
function hideHero() { $('#hero').classList.add('is-gone'); }
$('#heroTour').onclick = () => startTour();
$('#heroExplore').onclick = () => hideHero();

// ---------------------------------------------------------------- quote request
const dlg = $('#quoteDialog');
function openQuote() {
  const type = current;
  const c = CATALOGUE[type], s = specs[type], r = results[type];
  const body = $('#quoteBody');
  const specRows = c.params.map((p) => {
    const v = p.kind === 'num' ? `${num(s[p.key], 2)} ${p.unit}` : L(p.options[s[p.key]]);
    return `<tr><th>${esc(L(p))}</th><td>${esc(v)}</td></tr>`;
  }).join('');
  body.innerHTML = `
    <header class="d-head"><div><p class="i-tag">${c.tag}</p><h2 id="qTitle">${t('q.title')}: ${esc(L(c))}</h2></div>
      <button type="button" class="icon-btn" data-close aria-label="${t('insp.close')}">✕</button></header>
    <details class="q-summary"><summary>${t('q.summary')}</summary><table class="sheet">${specRows}</table></details>
    <div id="qStage"></div>`;
  body.querySelector('[data-close]').onclick = () => dlg.close();
  const stage = $('#qStage');
  const showForm = () => {
    stage.innerHTML = `
      <form class="form" id="qForm">
        <div class="pair">
          <label><span>${t('q.qty')}</span><input name="quantity" type="number" min="1" max="50" value="1" dir="ltr"></label>
          <label><span>${t('q.needed')}</span><input name="neededBy" type="date" dir="ltr"></label>
        </div>
        <label><span>${t('q.site')}</span><input name="site" placeholder="${t('q.sitePh')}"></label>
        <label><span>${t('q.note')}</span><textarea name="note" rows="3" placeholder="${t('q.notePh')}"></textarea></label>
        <div class="q-total"><span>${t('q.total')}</span><b id="qTotal">${money(r.cost, pricing.currency)}</b></div>
        <p class="form-error" role="alert"></p>
        <div class="d-actions"><button type="button" class="btn btn-line" data-close>${t('q.cancel')}</button><button class="btn btn-accent">${t('q.send')}</button></div>
      </form>`;
    const f = $('#qForm');
    f.quantity.oninput = () => { $('#qTotal').textContent = money(r.cost * Math.max(1, Math.min(50, +f.quantity.value || 1)), pricing.currency); };
    f.querySelector('[data-close]').onclick = () => dlg.close();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = f.querySelector('.btn-accent');
      btn.disabled = true;
      try {
        const fd = Object.fromEntries(new FormData(f));
        const res = await api('/api/quotes', { method: 'POST', body: { equipment: type, spec: s, ...fd } });
        dlg.close();
        toast(t('q.sent', { ref: res.ref }));
      } catch (ex) {
        if (ex.status === 401) { user = null; showAuth(); return; }
        f.querySelector('.form-error').textContent = ex.message;
      } finally { btn.disabled = false; }
    };
  };
  const showAuth = () => {
    stage.innerHTML = `<p class="q-need">${t('q.needAccount')}</p><div id="qAuth"></div>`;
    authForm($('#qAuth'), (u) => { user = u; toast(t('auth.welcome', { name: u.name })); showForm(); });
  };
  user ? showForm() : showAuth();
  dlg.showModal();
}
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

// ---------------------------------------------------------------- boot
onLang(() => { renderIndex(); if (current) renderInspector(); syncInsets(); });
renderIndex();
applyStatic();
syncInsets();
initChrome().then((u) => { user = u; });
api('/api/pricing').then((p) => {
  pricing = p;
  for (const type of TYPES) compute(type);
  renderIndex();
  if (current) renderResults();
}).catch(() => {});

// Deep link from the journey page: /plant?unit=column opens that unit.
const wanted = new URLSearchParams(location.search).get('unit');
if (TYPES.includes(wanted)) setTimeout(() => open(wanted), reduced ? 0 : 900);
