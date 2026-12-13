// Customer account: quote requests with their status, offers to accept, profile.
import { CATALOGUE } from '/shared/calc.js';
import { t, L, lang, num, money, date, onLang, applyStatic } from './i18n.js';
import { api, toast, esc, initChrome, renderChrome, authForm } from './api.js';

const main = document.getElementById('main');
const STEPS = ['new', 'review', 'offered', 'won'];
let user = null;
let quotes = [];

function signedOut() {
  main.innerHTML = `
    <section class="auth-card">
      <h1>${t('acc.signInTitle')}</h1>
      <p class="lede">${t('acc.signInBody')}</p>
      <div id="authHost"></div>
    </section>`;
  authForm(document.getElementById('authHost'), async (u) => { user = u; await load(); });
}

function progress(status) {
  if (status === 'lost') return `<p class="closed">${t('st.lost')}</p>`;
  const at = STEPS.indexOf(status);
  return `<ol class="steps">${STEPS.map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}">${t(`st.${s}`)}</li>`).join('')}</ol>`;
}

function card(q) {
  const c = CATALOGUE[q.equipment];
  const specRows = c.params.map((p) => {
    const v = q.spec[p.key];
    return `<tr><th>${esc(L(p))}</th><td>${esc(p.kind === 'num' ? `${num(v, 2)} ${p.unit}` : L(p.options[v]))}</td></tr>`;
  }).join('');
  return `<article class="q-card" data-ref="${q.ref}">
    <header>
      <div><p class="q-tag">${c.tag}</p><h3>${esc(L(c))}</h3><p class="meta"><bdi dir="ltr">${q.ref}</bdi><bdi>${date(q.created_at)}</bdi></p></div>
      <span class="status" data-s="${q.status}">${t(`st.${q.status}`)}</span>
    </header>
    ${progress(q.status)}
    <dl class="figs">
      <div><dt>${t('acc.qty')}</dt><dd>${num(q.quantity)}</dd></div>
      <div><dt>${t('acc.estimate')}</dt><dd>${money(q.estimate)}</dd></div>
      <div><dt>${t('acc.offer')}</dt><dd class="${q.offer ? 'offer' : 'muted'}">${q.offer ? money(q.offer) : '–'}</dd></div>
    </dl>
    ${q.owner_note ? `<div class="msg"><p class="msg-h">${t('acc.ownerNote')}</p><p>${esc(q.owner_note)}</p></div>` : ''}
    ${q.status === 'offered' ? `<div class="q-actions"><button class="btn btn-accent" data-act="accept">${t('acc.accept')}</button><button class="btn btn-line" data-act="decline">${t('acc.decline')}</button></div>` : ''}
    <details><summary>${t('q.summary')}</summary><table class="sheet">${specRows}</table></details>
  </article>`;
}

function signedIn() {
  main.innerHTML = `
    <div class="acct">
      <section>
        <h1>${t('acc.requests')}</h1>
        <div class="q-list">${quotes.length ? quotes.map(card).join('') : `<div class="empty"><p>${t('acc.empty')}</p><a class="btn btn-ink" href="/plant">${t('acc.toPlant')}</a></div>`}</div>
      </section>
      <aside class="side">
        <section class="panel">
          <h2>${t('acc.profile')}</h2>
          <form class="form" id="profile">
            <label><span>${t('auth.name')}</span><input name="name" value="${esc(user.name)}" required></label>
            <label><span>${t('auth.company')}</span><input name="company" value="${esc(user.company)}"></label>
            <div class="pair">
              <label><span>${t('auth.phone')}</span><input name="phone" value="${esc(user.phone)}" dir="ltr"></label>
              <label><span>${t('auth.country')}</span><input name="country" value="${esc(user.country)}"></label>
            </div>
            <label><span>${t('auth.email')}</span><input value="${esc(user.email)}" disabled dir="ltr"></label>
            <p class="form-error" role="alert"></p>
            <button class="btn btn-ink">${t('acc.save')}</button>
          </form>
        </section>
        <section class="panel">
          <h2>${t('acc.password')}</h2>
          <form class="form" id="pw">
            <label><span>${t('acc.current')}</span><input name="currentPassword" type="password" autocomplete="current-password" required></label>
            <label><span>${t('acc.new')}</span><input name="newPassword" type="password" autocomplete="new-password" minlength="8" required placeholder="${t('auth.passwordHint')}"></label>
            <p class="form-error" role="alert"></p>
            <button class="btn btn-line">${t('acc.changePw')}</button>
          </form>
        </section>
        <button class="btn-quiet" id="signOut">${t('nav.signout')}</button>
      </aside>
    </div>`;

  main.querySelector('.q-list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const ref = b.closest('[data-ref]').dataset.ref;
    b.disabled = true;
    try {
      const r = await api(`/api/quotes/${ref}/respond`, { method: 'POST', body: { accept: b.dataset.act === 'accept' } });
      toast(t(r.status === 'won' ? 'acc.accepted' : 'acc.declined'));
      await load();
    } catch (ex) { toast(ex.message, 'error'); b.disabled = false; }
  });
  const submit = (id, body, ok) => document.getElementById(id).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, err = f.querySelector('.form-error');
    err.textContent = '';
    try { await api('/api/me', { method: 'PATCH', body: body(f) }); toast(t(ok)); if (id === 'pw') f.reset(); else await load(); }
    catch (ex) { err.textContent = ex.message; }
  });
  submit('profile', (f) => Object.fromEntries(new FormData(f)), 'acc.saved');
  submit('pw', (f) => Object.fromEntries(new FormData(f)), 'acc.pwChanged');
  document.getElementById('signOut').onclick = async () => {
    await api('/api/auth/logout', { method: 'POST', body: {} });
    user = null; renderChrome(null); signedOut();
  };
}

async function load() {
  const me = await api('/api/me');
  user = me.user;
  renderChrome(user);
  if (!user) return signedOut();
  quotes = await api('/api/quotes');
  signedIn();
}

onLang(() => (user ? signedIn() : signedOut()));
applyStatic();
initChrome().then(load);
void lang;
