import { t, applyStatic, setLang, lang } from './i18n.js';

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error(t('err.network'));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const key = `err.${data.error}`;
    const msg = t(key);
    throw Object.assign(new Error(msg === key ? t('err.generic') : msg), { code: data.error, status: res.status });
  }
  return data;
}

let toastTimer;
export function toast(msg, kind = 'ok') {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.dataset.kind = kind;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 4200);
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Shared header: language switch, account link, owner link.
export async function initChrome() {
  applyStatic();
  document.getElementById('langBtn')?.addEventListener('click', () => setLang(lang === 'ar' ? 'en' : 'ar'));
  const { user } = await api('/api/me').catch(() => ({ user: null }));
  if (user?.role !== 'admin') {
    const { needed } = await api('/api/setup').catch(() => ({ needed: false }));
    setupNeeded = needed;
  }
  renderChrome(user);
  return user;
}
let setupNeeded = false;
export function renderChrome(user) {
  const acct = document.getElementById('acctLink');
  const admin = document.getElementById('adminLink');
  if (acct) {
    acct.dataset.i18n = user ? 'nav.account' : 'nav.signin';
    acct.textContent = t(acct.dataset.i18n);
  }
  if (admin) {
    // Until an owner exists, the link stays visible and leads to the setup form.
    const setup = setupNeeded && user?.role !== 'admin';
    admin.hidden = user?.role !== 'admin' && !setup;
    admin.dataset.i18n = setup ? 'nav.setupOwner' : 'nav.admin';
    admin.textContent = t(admin.dataset.i18n);
    admin.classList.toggle('nav-setup', setup);
  }
}

// Sign-in / create-account form used by the quote dialog and the account page.
export function authForm(host, onDone) {
  host.innerHTML = `
    <div class="seg" role="tablist">
      <button type="button" role="tab" class="is-on" data-tab="in" data-i18n="auth.signin"></button>
      <button type="button" role="tab" data-tab="up" data-i18n="auth.create"></button>
    </div>
    <form class="form" data-form="in" novalidate>
      <label><span data-i18n="auth.email"></span><input name="email" type="email" autocomplete="email" required></label>
      <label><span data-i18n="auth.password"></span><input name="password" type="password" autocomplete="current-password" required></label>
      <p class="form-error" role="alert"></p>
      <button class="btn btn-ink" data-i18n="auth.signinBtn"></button>
    </form>
    <form class="form" data-form="up" hidden novalidate>
      <label><span data-i18n="auth.name"></span><input name="name" autocomplete="name" required></label>
      <div class="pair">
        <label><span data-i18n="auth.company"></span><input name="company" autocomplete="organization"></label>
        <label><span data-i18n="auth.country"></span><input name="country" autocomplete="country-name"></label>
      </div>
      <div class="pair">
        <label><span data-i18n="auth.email"></span><input name="email" type="email" autocomplete="email" required></label>
        <label><span data-i18n="auth.phone"></span><input name="phone" type="tel" autocomplete="tel" dir="ltr"></label>
      </div>
      <label><span data-i18n="auth.password"></span><input name="password" type="password" autocomplete="new-password" minlength="8" required data-i18n-ph="auth.passwordHint"></label>
      <p class="form-error" role="alert"></p>
      <button class="btn btn-ink" data-i18n="auth.createBtn"></button>
    </form>`;
  applyStatic(host);
  host.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    host.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('is-on', x === b));
    host.querySelectorAll('[data-form]').forEach((f) => { f.hidden = f.dataset.form !== b.dataset.tab; });
    host.querySelector(`[data-form="${b.dataset.tab}"] input`).focus();
  }));
  host.querySelectorAll('form').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = f.querySelector('.form-error');
    const btn = f.querySelector('button');
    err.textContent = '';
    btn.disabled = true;
    try {
      await api(f.dataset.form === 'in' ? '/api/auth/login' : '/api/auth/register', { method: 'POST', body: Object.fromEntries(new FormData(f)) });
      const { user } = await api('/api/me');
      renderChrome(user);
      onDone(user);
    } catch (ex) {
      err.textContent = ex.message;
    } finally {
      btn.disabled = false;
    }
  }));
}
