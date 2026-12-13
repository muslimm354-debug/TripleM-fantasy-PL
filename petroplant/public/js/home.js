// Journey page: smooth scroll drives the 3D story, the chapter copy, the
// lift readout, the chapter rail and the band of units.
import Lenis from 'lenis';
import { Story, CHAPTERS } from './story.js';
import { SERVICES } from './scene.js';
import { CATALOGUE, DEFAULT_PRICING, evaluate, defaults } from '/shared/calc.js';
import { t, L, num, money, onLang, applyStatic } from './i18n.js';
import { api, esc, initChrome } from './api.js';

const $ = (s, r = document) => r.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 720px)').matches;
const TYPES = ['column', 'exchanger', 'reactor', 'separator', 'pump', 'compressor', 'tank'];

let pricing = DEFAULT_PRICING;
const colSpec = defaults('column');
const colRes = evaluate('column', colSpec, pricing);
const row = (k) => colRes.rows.find((r) => r[0] === k)?.[3];

const story = new Story($('#viewport'), { reducedMotion: reduced, columnSpec: colSpec, mass: colRes.mass, shadowSize: small ? 1024 : 2048 });
for (const type of TYPES) if (type !== 'column') story.setUnit(type, defaults(type), evaluate(type, defaults(type), pricing));

// Keep the subject clear of the copy: shift the projection away from the text side.
function frameInsets() {
  const w = innerWidth, h = innerHeight;
  if (w <= 720) return story.setInsets(0, 0, h * 0.42);
  const side = Math.min(w * 0.38, 560);
  document.documentElement.dir === 'rtl' ? story.setInsets(0, side, 0) : story.setInsets(side, 0, 0);
}
addEventListener('resize', frameInsets);
frameInsets();

// ---------------------------------------------------------------- copy
function renderCopy() {
  $('#buildTitle').textContent = t('story.build.title', { trays: num(colSpec.trays) });
  $('#buildBody').textContent = t('story.build.body', { spacing: num(row('spacing'), 2), t: num(row('shellT')), p: num(colSpec.pressure, 1) });
  $('#haulTitle').textContent = t('story.haul.title', { mass: num(colRes.mass / 1000, 1) });
  $('#services').innerHTML = Object.entries(SERVICES).map(([k, c]) =>
    `<li><i style="background:#${c.toString(16).padStart(6, '0')}"></i>${t(`svc.${k}`)}</li>`).join('');
  $('#unitCards').innerHTML = TYPES.map((type) => {
    const c = CATALOGUE[type];
    const cost = evaluate(type, defaults(type), pricing).cost;
    return `<li><a href="/plant?unit=${type}">
      <span class="u-tag">${c.tag}</span>
      <b>${esc(L(c))}</b>
      <span class="u-price">${t('story.from')} ${money(cost, pricing.currency)}</span>
    </a></li>`;
  }).join('');
  $('#railList').innerHTML = CHAPTERS.map(([name]) =>
    `<li><button type="button" data-ch="${name}">${t(`story.ch.${name}`)}</button></li>`).join('');
  lastP = -1;
}

// ---------------------------------------------------------------- scroll
const section = $('#story');
const lenis = reduced ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
const chaps = [...document.querySelectorAll('.chap')];
const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

function progress() {
  const r = section.getBoundingClientRect();
  const span = r.height - innerHeight;
  return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
}

let lastP = -1;
function paint() {
  const p = progress();
  if (Math.abs(p - lastP) < 1e-5) return;
  lastP = p;
  story.update(p);

  for (const el of chaps) {
    const [, a, b] = CHAPTERS.find((c) => c[0] === el.dataset.ch);
    const span = b - a;
    const fadeIn = el.dataset.ch === 'night' ? 1 : seg(p, a + span * 0.04, a + span * 0.2);
    const fadeOut = el.dataset.ch === 'start' ? 1 : 1 - seg(p, b - span * 0.14, b - span * 0.02);
    const o = Math.min(fadeIn, fadeOut);
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translateY(${((1 - fadeIn) * 24 - (1 - fadeOut) * 24).toFixed(1)}px)`;
    el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
    el.classList.toggle('is-live', o > 0.5);
  }
  document.documentElement.style.setProperty('--fill', `${(seg(p, 0, 0.06) * 100).toFixed(1)}%`);

  // Haulage: the outlined line slides behind the trailer; the units band follows.
  const [, h0, h1] = CHAPTERS.find((c) => c[0] === 'haul');
  const h = seg(p, h0, h1);
  const dir = document.documentElement.dir === 'rtl' ? 1 : -1;
  const mq = $('#marquee');
  mq.style.opacity = (Math.min(seg(h, 0.05, 0.2), 1 - seg(h, 0.85, 1)) * 1).toFixed(3);
  mq.style.transform = `translateX(${(dir * (h * 120 - 60)).toFixed(2)}vw)`;
  const band = $('#band');
  const bandO = Math.min(seg(h, 0.15, 0.3), 1 - seg(h, 0.9, 1));
  band.style.opacity = bandO.toFixed(3);
  band.style.visibility = bandO > 0.01 ? 'visible' : 'hidden';
  const list = $('#unitCards');
  const over = Math.max(0, list.scrollWidth - band.clientWidth);
  list.style.transform = `translateX(${(dir * over * seg(h, 0.2, 0.95)).toFixed(1)}px)`;

  // Lift readout.
  const hud = story.hud, W = colRes.mass / 1000;
  $('[data-k="angle"]').textContent = num(hud.angle, 0);
  $('[data-k="main"]').textContent = num(hud.main, 1);
  $('[data-k="tail"]').textContent = num(hud.tail, 1);
  $('[data-bar="angle"]').style.transform = `scaleX(${(hud.angle / 90).toFixed(3)})`;
  $('[data-bar="main"]').style.transform = `scaleX(${(hud.main / W).toFixed(3)})`;
  $('[data-bar="tail"]').style.transform = `scaleX(${(hud.tail / W).toFixed(3)})`;

  // Rail and the light/dark switch at sunrise.
  $('#railFill').style.transform = `scaleY(${p.toFixed(4)})`;
  const cur = CHAPTERS.findIndex(([, , b]) => p < b);
  document.querySelectorAll('#railList button').forEach((b, i) => {
    b.classList.toggle('is-on', i === (cur < 0 ? CHAPTERS.length - 1 : cur));
    b.classList.toggle('is-past', cur < 0 || i < cur);
  });
  document.body.classList.toggle('is-day', p > 0.93);
}

$('#railList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ch]');
  if (!b) return;
  const [, a, end] = CHAPTERS.find((c) => c[0] === b.dataset.ch);
  const target = section.offsetTop + (section.offsetHeight - innerHeight) * (b.dataset.ch === 'night' ? 0 : a + (end - a) * 0.45);
  lenis ? lenis.scrollTo(target, { duration: 2.2 }) : scrollTo({ top: target });
});

function loop(time) {
  lenis?.raf(time);
  paint();
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- boot
onLang(() => { renderCopy(); frameInsets(); paint(); });
renderCopy();
applyStatic();
frameInsets();
initChrome();
requestAnimationFrame(loop);
api('/api/pricing').then((p) => { pricing = p; renderCopy(); }).catch(() => {});
