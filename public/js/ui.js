// Спільні елементи інтерфейсу: шапка, футер, форматування, сповіщення, модальні вікна.
import { session, api } from './api.js';

export const money = (n) => `${Number(n || 0).toLocaleString('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} грн`;
export const fmtDate = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString('uk-UA', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(String(d).replace(' ', 'T')).toLocaleString('uk-UA', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const isoDate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00`); d.setDate(d.getDate() + n); return isoDate(d); };
export const todayIso = () => isoDate(new Date());
export const nightsWord = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'ніч' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'ночі' : 'ночей');

export const STATUS = {
  pending: 'Очікує підтвердження', confirmed: 'Підтверджено', checked_in: 'Гість проживає',
  completed: 'Завершено', cancelled: 'Скасовано',
};
export const statusBadge = (s) => `<span class="badge st-${s}">${STATUS[s] || s}</span>`;
export const categoryBadge = (code, name) => `<span class="badge badge-${code}">${esc(name || code)}</span>`;

export function toast(message, type = 'ok') {
  let box = document.querySelector('.toast-box');
  if (!box) { box = document.createElement('div'); box.className = 'toast-box'; document.body.append(box); }
  const t = document.createElement('div');
  t.className = `toast ${type === 'error' ? 'error' : ''}`;
  t.textContent = message;
  box.append(t);
  setTimeout(() => t.remove(), 4200);
}

/** Модальне вікно; повертає {el, close}. */
export function modal(html) {
  const back = document.createElement('div');
  back.className = 'modal-backdrop';
  back.innerHTML = `<div class="modal">${html}</div>`;
  const close = () => back.remove();
  back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) close(); });
  document.body.append(back);
  return { el: back.querySelector('.modal'), close };
}

export function renderHeader(active = '') {
  const u = session.user;
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="container">
      <a class="brand" href="/"><span class="logo">K</span><span>Kashtan<small>hotel · lviv</small></span></a>
      <nav class="nav">
        <a href="/" class="${active === 'catalog' ? 'active' : ''}">Номери</a>
        ${u && !session.isAdmin ? `<a href="/cabinet" class="${active === 'cabinet' ? 'active' : ''}">Особистий кабінет</a>` : ''}
        ${session.isAdmin ? `<a href="/admin" class="${active === 'admin' ? 'active' : ''}">Адмін-панель</a>` : ''}
      </nav>
      <div class="user-box">
        ${u ? `
          ${!session.isAdmin ? `<span class="bonus-pill" title="Бонусний баланс">★ ${u.bonus_balance ?? 0} бонусів</span>` : ''}
          <span class="small" style="color:#d7e2dc">${esc(u.full_name)}</span>
          <button class="btn btn-sm btn-ghost-light" id="logoutBtn">Вийти</button>`
        : `<a class="btn btn-sm btn-ghost-light" href="/login">Увійти</a><a class="btn btn-sm btn-gold" href="/register">Реєстрація</a>`}
      </div>
    </div>`;
  document.body.prepend(header);
  // вхід/вихід в іншій вкладці змінює спільну сесію — перезавантажуємо сторінку, щоб не показувати застарілого користувача
  window.addEventListener('storage', (e) => { if (e.key === 'hotel_token') location.reload(); });
  header.querySelector('#logoutBtn')?.addEventListener('click', () => { session.clear(); location.href = '/'; });
}

export function renderFooter() {
  const f = document.createElement('footer');
  f.className = 'site-footer';
  f.innerHTML = `<div class="container"><span>© 2026 Kashtan Hotel · м. Львів, вул. Каштанова, 1 · +38 (032) 200-00-00</span>
    <span>Курсова робота «Система управління готелем»</span></div>`;
  document.body.append(f);
}

/** Оновити дані користувача з сервера (баланс бонусів у шапці). */
export async function refreshUser() {
  if (!session.token) return null;
  try {
    const me = await api('/auth/me');
    session.updateUser(me);
    return me;
  } catch { return null; }
}

export function requireAuth(role) {
  if (!session.token) { location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`; return false; }
  if (role && session.user?.role !== role) { location.href = '/'; return false; }
  return true;
}
