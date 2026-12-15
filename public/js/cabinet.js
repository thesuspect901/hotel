import { api, session } from './api.js';
import {
  renderHeader, renderFooter, money, esc, fmtDate, fmtDateTime, statusBadge, categoryBadge, toast, modal,
  addDays, nightsWord, requireAuth,
} from './ui.js';

if (requireAuth('client')) start();

const $ = (id) => document.getElementById(id);
const BONUS_TYPES = { earn: 'Нарахування', spend: 'Списання', refund: 'Повернення', revert: 'Коригування' };

async function start() {
  renderHeader('cabinet');
  renderFooter();
  const params = new URLSearchParams(location.search);
  if (params.get('created')) toast(`Бронювання №${params.get('created')} успішно створено. Очікуйте підтвердження.`);

  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('main > section').forEach((s) => s.classList.toggle('hidden', s.id !== `tab-${b.dataset.tab}`));
    if (b.dataset.tab === 'notifications') api('/profile/notifications/read', { method: 'POST' }).then(() => { $('unread').textContent = ''; });
  }));
  await reloadAll();
}

async function reloadAll() {
  const [profile, bookings, bonuses, notifications] = await Promise.all([
    api('/profile'), api('/bookings/my'), api('/profile/bonuses'), api('/profile/notifications'),
  ]);
  session.updateUser(profile);
  document.querySelector('.bonus-pill') && (document.querySelector('.bonus-pill').textContent = `★ ${profile.bonus_balance} бонусів`);
  renderStats(profile, bookings);
  renderBookings(bookings);
  renderBonuses(bonuses, profile);
  renderNotifications(notifications);
  renderProfile(profile);
}

function renderStats(p, bookings) {
  $('hello').textContent = `Вітаємо, ${p.full_name.split(' ')[0]}!`;
  const active = bookings.filter((b) => ['pending', 'confirmed', 'checked_in'].includes(b.status)).length;
  const spent = bookings.filter((b) => b.status === 'completed').reduce((s, b) => s + Number(b.total_price), 0);
  $('stats').innerHTML = `
    <div class="stat gold"><div class="label">Бонусний рахунок</div><div class="value">★ ${p.bonus_balance}</div>
      <div class="small">${p.isRegularClient ? '🏅 Постійний клієнт — знижка 5% на проживання' : `Ще ${p.bookingsToRegular} завершених бронювань до статусу «Постійний клієнт»`}</div></div>
    <div class="stat"><div class="label">Активні бронювання</div><div class="value">${active}</div></div>
    <div class="stat"><div class="label">Завершені поїздки</div><div class="value">${p.completedBookings}</div></div>
    <div class="stat"><div class="label">Сплачено за весь час</div><div class="value" style="font-size:1.4rem">${money(spent)}</div></div>`;
}

function bookingItem(b) {
  const services = b.services.length ? b.services.map((s) => esc(s.name)).join(', ') : 'без додаткових послуг';
  const canCancel = ['pending', 'confirmed'].includes(b.status);
  const nights = Math.round((new Date(b.check_out) - new Date(b.check_in)) / 864e5);
  return `
  <div class="booking-item">
    <img src="${esc(b.room_image)}" alt="">
    <div>
      <div class="row">${statusBadge(b.status)} ${categoryBadge(b.category_code, b.category_name)} <span class="muted small">Бронювання №${b.id}</span></div>
      <h3 style="margin:6px 0 2px">${esc(b.room_title)} · №${esc(b.room_number)}</h3>
      <div>${fmtDate(b.check_in)} — ${fmtDate(b.check_out)} · ${nights} ${nightsWord(nights)} · гостей: ${b.guests}</div>
      <div class="muted small">Послуги: ${services}${b.bonus_used ? ` · оплачено бонусами: ${b.bonus_used}` : ''}${b.bonus_earned ? ` · нараховано бонусів: ${b.bonus_earned}` : ''}</div>
    </div>
    <div class="actions">
      <div class="price">${money(b.total_price)}</div>
      ${b.canExtend ? `<button class="btn btn-sm btn-outline" data-extend="${b.id}" data-out="${b.check_out}">Продовжити</button>` : ''}
      ${canCancel ? `<button class="btn btn-sm btn-danger" data-cancel="${b.id}">Скасувати</button>` : ''}
    </div>
  </div>`;
}

function renderBookings(bookings) {
  const active = bookings.filter((b) => ['pending', 'confirmed', 'checked_in'].includes(b.status));
  const history = bookings.filter((b) => !active.includes(b));
  $('tab-bookings').innerHTML = `
    <div class="row" style="justify-content:space-between"><h2>Поточні та майбутні</h2><a class="btn btn-gold btn-sm" href="/">+ Нове бронювання</a></div>
    ${active.length ? active.sort((a, b) => a.check_in.localeCompare(b.check_in)).map(bookingItem).join('') : '<div class="empty card">Немає активних бронювань</div>'}
    <h2 style="margin-top:26px">Історія бронювань</h2>
    ${history.length ? history.map(bookingItem).join('') : '<div class="empty card">Історія порожня</div>'}`;

  $('tab-bookings').querySelectorAll('[data-cancel]').forEach((btn) => btn.addEventListener('click', async () => {
    const ok = await confirmModal(`Скасувати бронювання №${btn.dataset.cancel}? Списані бонуси буде повернено.`);
    if (!ok) return;
    try {
      await api(`/bookings/${btn.dataset.cancel}/cancel`, { method: 'POST' });
      toast('Бронювання скасовано');
      reloadAll();
    } catch (e) { toast(e.message, 'error'); }
  }));
  $('tab-bookings').querySelectorAll('[data-extend]').forEach((btn) => btn.addEventListener('click', () => extendDialog(btn.dataset.extend, btn.dataset.out)));
}

function confirmModal(text) {
  return new Promise((resolve) => {
    const m = modal(`<h3>Підтвердження</h3><p>${esc(text)}</p>
      <div class="actions"><button class="btn btn-outline" data-close>Ні</button><button class="btn btn-danger" id="yes">Так, скасувати</button></div>`);
    m.el.querySelector('[data-close]').addEventListener('click', () => resolve(false));
    m.el.querySelector('#yes').addEventListener('click', () => { m.close(); resolve(true); });
  });
}

function extendDialog(id, currentOut) {
  const m = modal(`
    <h3>Продовження бронювання №${id}</h3>
    <p class="muted">Поточна дата виїзду: <b>${fmtDate(currentOut)}</b>. Вартість буде перераховано з урахуванням тарифу та обраних послуг.</p>
    <div class="field"><label for="newOut">Нова дата виїзду</label><input type="date" id="newOut" min="${addDays(currentOut, 1)}" value="${addDays(currentOut, 1)}"></div>
    <div id="extMsg"></div>
    <div class="actions"><button class="btn btn-outline" data-close>Відміна</button><button class="btn" id="doExtend">Продовжити</button></div>`);
  m.el.querySelector('#doExtend').addEventListener('click', async () => {
    try {
      const b = await api(`/bookings/${id}/extend`, { method: 'POST', body: { checkOut: m.el.querySelector('#newOut').value } });
      m.close();
      toast(`Перебування продовжено. Нова вартість: ${money(b.total_price)}`);
      reloadAll();
    } catch (e) { m.el.querySelector('#extMsg').innerHTML = `<div class="alert alert-error">${esc(e.message)}</div>`; }
  });
}

function renderBonuses(list, p) {
  $('tab-bonuses').innerHTML = `
    <div class="card" style="margin-bottom:16px">
      <h3>Як працює бонусна програма</h3>
      <p style="margin:0">Після завершення проживання нараховується 3% (Економ), 5% (Стандарт) або 7% (Люкс) від сплаченої суми.
      1 бонус = 1 грн; бонусами можна оплатити до 30% вартості нового бронювання. Поточний баланс: <b>★ ${p.bonus_balance}</b>.</p>
    </div>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Дата</th><th>Операція</th><th>Опис</th><th class="num">Бонуси</th></tr></thead>
      <tbody>${list.map((t) => `<tr><td>${fmtDateTime(t.created_at)}</td><td>${BONUS_TYPES[t.type]}</td><td>${esc(t.description)}</td>
        <td class="num" style="color:${t.amount > 0 ? 'var(--ok)' : 'var(--danger)'};font-weight:600">${t.amount > 0 ? '+' : ''}${t.amount}</td></tr>`).join('')
        || '<tr><td colspan="4" class="muted">Операцій ще не було</td></tr>'}</tbody>
    </table></div>`;
}

function renderNotifications(list) {
  const unread = list.filter((n) => !n.is_read).length;
  $('unread').innerHTML = unread ? `<span class="badge st-pending">${unread}</span>` : '';
  $('tab-notifications').innerHTML = `<div class="card" style="padding:0">${list.map((n) => `
    <div class="notif ${n.is_read ? '' : 'unread'}"><span>🔔</span><div><div>${esc(n.message)}</div><div class="muted small">${fmtDateTime(n.created_at)}</div></div></div>`).join('')
    || '<div class="empty">Сповіщень немає</div>'}</div>`;
}

function renderProfile(p) {
  $('tab-profile').innerHTML = `
    <form class="card" id="profileForm" style="max-width:520px">
      <div class="field"><label>E-mail</label><input value="${esc(p.email)}" disabled></div>
      <div class="field"><label for="pName">ПІБ</label><input id="pName" value="${esc(p.full_name)}" required></div>
      <div class="field"><label for="pPhone">Телефон</label><input id="pPhone" value="${esc(p.phone || '')}"></div>
      <p class="muted small">Клієнт з ${fmtDate(p.created_at)}</p>
      <button class="btn">Зберегти</button>
    </form>`;
  $('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const u = await api('/profile', { method: 'PUT', body: { fullName: $('pName').value, phone: $('pPhone').value } });
      session.updateUser(u);
      toast('Профіль збережено');
    } catch (err) { toast(err.message, 'error'); }
  });
}
