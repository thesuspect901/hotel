import { api, download } from './api.js';
import {
  renderHeader, money, esc, fmtDate, statusBadge, categoryBadge, toast, modal, requireAuth, todayIso, STATUS,
} from './ui.js';
import { renderChart } from './charts.js';

const $ = (sel, root = document) => root.querySelector(sel);
const view = () => document.getElementById('view');

const ACTIONS = {
  pending: [['confirm', 'Підтвердити', ''], ['cancel', 'Скасувати', 'btn-danger']],
  confirmed: [['checkIn', 'Заселити', ''], ['cancel', 'Скасувати', 'btn-danger']],
  checked_in: [['complete', 'Виселити', 'btn-gold']],
};
const PRICING = { per_stay: 'за перебування', per_night: 'за ніч', per_person_night: 'за особу/ніч', per_person: 'за особу' };
const KINDS = { meal: 'Харчування', transfer: 'Трансфер', spa: 'SPA', other: 'Інше' };


function go(name) {
  document.querySelectorAll('#side button').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
  history.replaceState(null, '', `#${name}`);
  view().innerHTML = '<div class="empty">Завантаження...</div>';
  (VIEWS[name] || VIEWS.dashboard)().catch((e) => { view().innerHTML = `<div class="alert alert-error">${esc(e.message)}</div>`; });
}

const kpi = (label, value, extra = '', gold = false) =>
  `<div class="stat ${gold ? 'gold' : ''}"><div class="label">${label}</div><div class="value">${value}</div><div class="small muted">${extra}</div></div>`;

function bookingRow(b, compact = false) {
  const actions = (ACTIONS[b.status] || []).map(([a, label, cls]) =>
    `<button class="btn btn-sm ${cls}" data-action="${a}" data-id="${b.id}">${label}</button>`).join(' ');
  return `<tr>
    <td>#${b.id}</td>
    <td><b>${esc(b.client_name)}</b><div class="muted small">${esc(b.client_email)}</div></td>
    <td>№${esc(b.room_number)} ${categoryBadge(b.category_code, b.category_name)}</td>
    <td class="nowrap">${fmtDate(b.check_in)} — ${fmtDate(b.check_out)}</td>
    ${compact ? '' : `<td class="num">${b.guests}</td><td class="small">${b.services.map((s) => esc(s.name)).join(', ') || '—'}</td>`}
    <td class="num"><b>${money(b.total_price)}</b></td>
    <td>${statusBadge(b.status)}</td>
    <td style="white-space:nowrap">${actions}</td></tr>`;
}

function bindActions(root, reload) {
  root.querySelectorAll('[data-action]').forEach((btn) => btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const b = await api(`/admin/bookings/${btn.dataset.id}/${btn.dataset.action}`, { method: 'POST' });
      toast(`Бронювання #${b.id}: ${STATUS[b.status]}`);
      reload();
    } catch (e) { toast(e.message, 'error'); btn.disabled = false; }
  }));
}

const VIEWS = {
  async dashboard() {
    const [s, revenue, occupancy, pending] = await Promise.all([
      api('/admin/dashboard'),
      api('/admin/reports/revenue'),
      api('/admin/reports/occupancy'),
      api('/admin/bookings', { query: { status: 'pending' } }),
    ]);
    const occToday = s.rooms ? Math.round((s.occupiedToday / s.rooms) * 100) : 0;
    view().innerHTML = `
      <h1>Огляд роботи готелю</h1>
      <p class="muted">Станом на ${fmtDate(todayIso())}</p>
      <div class="kpis">
        ${kpi('Завантаженість сьогодні', `${occToday}%`, `${s.occupiedToday} з ${s.rooms} номерів зайнято`, true)}
        ${kpi('Дохід за місяць', money(s.revenueMonth), 'за датою заїзду')}
        ${kpi('Очікують підтвердження', s.pending, `заїздів сьогодні: ${s.arrivalsToday}, виїздів: ${s.departuresToday}`)}
        ${kpi('Клієнтів у базі', s.clients, `завантаженість за місяць: ${occupancy.summary.overallOccupancy}%`)}
      </div>
      <div class="card chart-card"><div class="row"><h3>Дохід по місяцях, ${revenue.params.year}</h3><span class="spacer"></span>
        <span class="muted">Усього: <b>${money(revenue.summary.totalRevenue)}</b></span></div>${renderChart(revenue.chart)}</div>
      <h2 style="margin-top:24px">Нові бронювання на підтвердження</h2>
      <div class="table-wrap"><table class="data" id="pendingTable">
        <thead><tr><th>№</th><th>Клієнт</th><th>Номер</th><th>Дати</th><th class="num">Сума</th><th>Статус</th><th>Дії</th></tr></thead>
        <tbody>${[...pending].sort((x, y) => x.check_in.localeCompare(y.check_in)).slice(0, 8).map((b) => bookingRow(b, true)).join('') || '<tr><td colspan="7" class="muted">Немає</td></tr>'}</tbody>
      </table></div>`;
    bindActions(view(), () => go('dashboard'));
  },

  async bookings() {
    view().innerHTML = `
      <h1>Бронювання</h1>
      <form class="card row" id="bf" style="margin-bottom:16px;align-items:end">
        <div style="flex:2"><label>Пошук</label><input name="search" placeholder="Клієнт, e-mail, номер кімнати або № бронювання"></div>
        <div><label>Статус</label><select name="status"><option value="">Усі</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
        <div><label>З дати</label><input type="date" name="from"></div>
        <div><label>По дату</label><input type="date" name="to"></div>
        <button class="btn">Застосувати</button>
      </form>
      <div class="table-wrap"><table class="data"><thead><tr><th>№</th><th>Клієнт</th><th>Номер</th><th>Дати</th><th class="num">Гостей</th><th>Послуги</th>
        <th class="num">Сума</th><th>Статус</th><th>Дії</th></tr></thead><tbody id="bt"></tbody></table></div>
      <p class="muted small" id="bcount"></p>`;
    const load = async () => {
      const query = Object.fromEntries(new FormData($('#bf')));
      const list = await api('/admin/bookings', { query });
      $('#bt').innerHTML = list.map((b) => bookingRow(b)).join('') || '<tr><td colspan="9" class="muted">Нічого не знайдено</td></tr>';
      $('#bcount').textContent = `Показано: ${list.length}`;
      bindActions($('#bt'), load);
    };
    $('#bf').addEventListener('submit', (e) => { e.preventDefault(); load(); });
    await load();
  },

  async rooms() {
    const [rooms, categories, amenities] = await Promise.all([api('/admin/rooms'), api('/admin/categories'), api('/admin/amenities')]);
    view().innerHTML = `
      <div class="row"><h1>Номери</h1><span class="spacer"></span><button class="btn btn-gold" id="addRoom">+ Додати номер</button></div>
      <div class="table-wrap"><table class="data"><thead><tr><th></th><th>Номер</th><th>Назва</th><th>Категорія</th><th class="num">Ціна/ніч</th>
        <th class="num">Місць</th><th>Зручності</th><th>Статус</th><th></th></tr></thead><tbody>
        ${rooms.map((r) => `<tr>
          <td><img src="${esc(r.imageUrl)}" style="width:64px;height:44px;object-fit:cover;border-radius:6px"></td>
          <td><b>${esc(r.number)}</b></td><td>${esc(r.title)}</td><td>${categoryBadge(r.category, r.categoryName)}</td>
          <td class="num">${money(r.pricePerNight)}</td><td class="num">${r.capacity}</td>
          <td class="small">${r.amenities.map((a) => a.icon || a.name).join(' ')}</td>
          <td>${r.isActive ? '<span class="badge st-checked_in">Активний</span>' : '<span class="badge st-completed">Неактивний</span>'}</td>
          <td style="white-space:nowrap"><button class="btn btn-sm btn-outline" data-edit="${r.id}">Редагувати</button>
            <button class="btn btn-sm btn-danger" data-del="${r.id}">✕</button></td></tr>`).join('')}
      </tbody></table></div>`;
    $('#addRoom').addEventListener('click', () => roomForm(null, categories, amenities));
    view().querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () =>
      roomForm(rooms.find((r) => r.id === Number(b.dataset.edit)), categories, amenities)));
    view().querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      try {
        const r = await api(`/admin/rooms/${b.dataset.del}`, { method: 'DELETE' });
        toast(r.deactivated ? 'Номер має історію бронювань — його деактивовано' : 'Номер видалено');
        go('rooms');
      } catch (e) { toast(e.message, 'error'); }
    }));
  },

  async services() {
    const list = await api('/admin/services');
    view().innerHTML = `
      <div class="row"><h1>Додаткові послуги</h1><span class="spacer"></span><button class="btn btn-gold" id="addSvc">+ Додати послугу</button></div>
      <div class="table-wrap"><table class="data"><thead><tr><th>Код</th><th>Назва</th><th>Вид</th><th class="num">Ціна</th><th>Тарифікація</th><th>Статус</th><th></th></tr></thead><tbody>
      ${list.map((s) => `<tr><td><code>${esc(s.code)}</code></td><td><b>${esc(s.name)}</b><div class="muted small">${esc(s.description)}</div></td>
        <td>${KINDS[s.kind]}</td><td class="num">${money(s.price)}</td><td>${PRICING[s.pricing_type]}</td>
        <td>${s.is_active ? '<span class="badge st-checked_in">Активна</span>' : '<span class="badge st-completed">Вимкнена</span>'}</td>
        <td><button class="btn btn-sm btn-outline" data-edit="${s.id}">Редагувати</button></td></tr>`).join('')}
      </tbody></table></div>`;
    $('#addSvc').addEventListener('click', () => serviceForm(null));
    view().querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => serviceForm(list.find((s) => s.id === Number(b.dataset.edit)))));
  },

  async dictionaries() {
    const [categories, amenities] = await Promise.all([api('/admin/categories'), api('/admin/amenities')]);
    view().innerHTML = `
      <h1>Категорії номерів</h1>
      <div class="grid-3">${categories.map((c) => `
        <form class="card" data-cat="${c.id}">
          <div class="row">${categoryBadge(c.code, c.name)}<span class="muted small">${c.rooms} номерів</span></div>
          <div class="field" style="margin-top:10px"><label>Назва</label><input name="name" value="${esc(c.name)}"></div>
          <div class="field"><label>Опис</label><textarea name="description" rows="4">${esc(c.description)}</textarea></div>
          <button class="btn btn-sm">Зберегти</button></form>`).join('')}</div>
      <h1 style="margin-top:28px">Зручності</h1>
      <div class="card">
        <div class="row" style="margin-bottom:14px">${amenities.map((a) => `<span class="chip" style="font-size:.9rem">${a.icon || ''} ${esc(a.name)}
          <a href="#" data-del="${a.id}" title="Видалити" style="color:var(--danger)">✕</a></span>`).join('')}</div>
        <form class="row" id="amenForm" style="align-items:end">
          <div><label>Код</label><input name="code" placeholder="parking" required></div>
          <div><label>Назва</label><input name="name" placeholder="Паркінг" required></div>
          <div style="width:90px"><label>Іконка</label><input name="icon" placeholder="🅿️"></div>
          <button class="btn">Додати</button></form>
      </div>`;
    view().querySelectorAll('[data-cat]').forEach((f) => f.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api(`/admin/categories/${f.dataset.cat}`, { method: 'PUT', body: Object.fromEntries(new FormData(f)) }); toast('Категорію збережено'); } catch (err) { toast(err.message, 'error'); }
    }));
    view().querySelectorAll('[data-del]').forEach((a) => a.addEventListener('click', async (e) => {
      e.preventDefault();
      await api(`/admin/amenities/${a.dataset.del}`, { method: 'DELETE' });
      go('dictionaries');
    }));
    $('#amenForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api('/admin/amenities', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); go('dictionaries'); } catch (err) { toast(err.message, 'error'); }
    });
  },

  async clients() {
    const list = await api('/admin/clients');
    view().innerHTML = `
      <h1>Клієнти</h1>
      <div class="table-wrap"><table class="data"><thead><tr><th>Клієнт</th><th>Телефон</th><th class="num">Бронювань</th><th class="num">Завершено</th>
        <th class="num">Сплачено</th><th class="num">Бонуси</th><th>Зареєстрований</th></tr></thead><tbody>
      ${list.map((c) => `<tr><td><b>${esc(c.full_name)}</b><div class="muted small">${esc(c.email)}</div></td><td>${esc(c.phone || '')}</td>
        <td class="num">${c.bookings}</td><td class="num">${c.completed || 0} ${Number(c.completed) >= 3 ? '🏅' : ''}</td><td class="num">${money(c.total_spent)}</td>
        <td class="num">★ ${c.bonus_balance}</td><td>${fmtDate(c.created_at)}</td></tr>`).join('')}
      </tbody></table></div><p class="muted small">🏅 — постійний клієнт (від 3 завершених бронювань)</p>`;
  },

  async reports() {
    const types = await api('/admin/reports');
    const year = new Date().getFullYear();
    view().innerHTML = `
      <h1>Звіти для адміністрації</h1>
      <div class="report-tabs" id="rtabs">${types.map((t, i) => `<button data-type="${t.type}" class="${i ? '' : 'active'}">${esc(t.title)}</button>`).join('')}</div>
      <form class="card row" id="rparams" style="align-items:end"></form>
      <div id="rout"></div>`;
    let current = types[0].type;
    const paramsHtml = {
      occupancy: `<div><label>З дати</label><input type="date" name="from" value="${year}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01"></div>
                  <div><label>По дату</label><input type="date" name="to" value="${todayIso()}"></div>`,
      revenue: `<div><label>Рік</label><select name="year">${[year - 1, year, year + 1].map((y) => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select></div>`,
      categories: `<div><label>З дати</label><input type="date" name="from" value="${year}-01-01"></div><div><label>По дату</label><input type="date" name="to" value="${year}-12-31"></div>`,
      'regular-clients': `<div><label>Мінімум завершених бронювань</label><input type="number" name="minBookings" value="3" min="1" style="width:120px"></div>`,
    };
    const SUMMARY_LABELS = {
      rooms: 'Номерів', bookedNights: 'Зайнято ночей', overallOccupancy: 'Середня завантаженість, %',
      totalRevenue: 'Загальний дохід', servicesRevenue: 'Дохід від послуг', bookings: 'Бронювань', averageCheck: 'Середній чек', bestMonth: 'Найкращий місяць',
      mostPopular: 'Найпопулярніша категорія', totalBookings: 'Бронювань',
      regularClients: 'Постійних клієнтів', totalSpent: 'Сплатили разом', averageSpent: 'В середньому на клієнта',
    };
    const MONEY_KEYS = ['totalRevenue', 'servicesRevenue', 'averageCheck', 'totalSpent', 'averageSpent'];
    const run = async () => {
      const query = Object.fromEntries(new FormData($('#rparams')));
      const r = await api(`/admin/reports/${current}`, { query });
      const summary = Object.entries(r.summary).filter(([, v]) => typeof v !== 'object').map(([k, v]) =>
        kpi(SUMMARY_LABELS[k] || k, MONEY_KEYS.includes(k) ? money(v) : esc(v))).join('');
      const byCat = r.summary.byCategory ? `<div class="row" style="margin-bottom:10px">${Object.entries(r.summary.byCategory).map(([k, v]) => `<span class="chip" style="font-size:.9rem">${esc(k)}: <b>${v}%</b></span>`).join('')}</div>` : '';
      const isMoney = (key) => /revenue|Revenue|Check|Spent|totalSpent/.test(key);
      $('#rout').innerHTML = `
        <div class="summary-grid">${summary}</div>${byCat}
        <div class="card chart-card"><h3>${esc(r.title)}</h3>${renderChart(r.chart)}</div>
        <div class="table-wrap"><table class="data"><thead><tr>${r.columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead>
          <tbody>${r.rows.map((row) => `<tr>${r.columns.map((c) => `<td>${isMoney(c.key) ? money(row[c.key]) : c.key === 'lastStay' ? fmtDate(row[c.key]) : esc(row[c.key] ?? '—')}</td>`).join('')}</tr>`).join('')
          || `<tr><td colspan="${r.columns.length}" class="muted">Немає даних</td></tr>`}</tbody></table></div>
        <p class="muted small">Сформовано: ${new Date(r.generatedAt).toLocaleString('uk-UA')}</p>`;
    };
    const setType = (t) => {
      current = t;
      document.querySelectorAll('#rtabs button').forEach((b) => b.classList.toggle('active', b.dataset.type === t));
      $('#rparams').innerHTML = `${paramsHtml[t] || ''}<button class="btn">Сформувати</button>
        <button class="btn btn-outline" type="button" id="csv">⬇ Експорт CSV</button>`;
      $('#csv').addEventListener('click', () => download(`/admin/reports/${current}`,
        { ...Object.fromEntries(new FormData($('#rparams'))), format: 'csv' }, `report-${current}.csv`));
      run().catch((e) => toast(e.message, 'error'));
    };
    document.querySelectorAll('#rtabs button').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));
    $('#rparams').addEventListener('submit', (e) => { e.preventDefault(); run().catch((err) => toast(err.message, 'error')); });
    const initial = new URLSearchParams(location.search).get('report');
    setType(types.some((t) => t.type === initial) ? initial : current);
  },
};

function roomForm(room, categories, amenities) {
  const r = room || { number: '', title: '', description: '', pricePerNight: '', capacity: 2, floor: 1, areaM2: '', imageUrl: '/img/rooms/standard-1.svg', isActive: true, amenities: [], categoryId: categories[0].id };
  const has = new Set(r.amenities.map((a) => a.id));
  const m = modal(`
    <h2>${room ? `Редагування номера ${esc(r.number)}` : 'Новий номер'}</h2>
    <form id="rf">
      <div class="grid-3">
        <div class="field"><label>Номер</label><input name="number" value="${esc(r.number)}" required></div>
        <div class="field"><label>Категорія</label><select name="categoryId">${categories.map((c) => `<option value="${c.id}" ${c.id === r.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Поверх</label><input type="number" name="floor" value="${r.floor}" min="1"></div>
      </div>
      <div class="field"><label>Назва</label><input name="title" value="${esc(r.title)}" required></div>
      <div class="field"><label>Опис</label><textarea name="description" rows="3">${esc(r.description)}</textarea></div>
      <div class="grid-3">
        <div class="field"><label>Ціна за ніч, грн</label><input type="number" name="pricePerNight" value="${r.pricePerNight}" min="1" required></div>
        <div class="field"><label>Місць</label><input type="number" name="capacity" value="${r.capacity}" min="1" max="10" required></div>
        <div class="field"><label>Площа, м²</label><input type="number" name="areaM2" value="${r.areaM2 ?? ''}"></div>
      </div>
      <div class="field"><label>Фото (URL)</label><input name="imageUrl" value="${esc(r.imageUrl || '')}"></div>
      <div class="field"><label>Зручності</label><div class="grid-3">${amenities.map((a) => `<label class="check"><input type="checkbox" name="amenityIds" value="${a.id}" ${has.has(a.id) ? 'checked' : ''}> ${a.icon || ''} ${esc(a.name)}</label>`).join('')}</div></div>
      <label class="check"><input type="checkbox" name="isActive" ${r.isActive ? 'checked' : ''}> Доступний для бронювання</label>
      <div id="rfmsg"></div>
      <div class="actions"><button type="button" class="btn btn-outline" data-close>Відміна</button><button class="btn">Зберегти</button></div>
    </form>`);
  $('#rf', m.el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = Object.fromEntries(fd);
    body.amenityIds = fd.getAll('amenityIds').map(Number);
    body.isActive = fd.get('isActive') === 'on';
    try {
      await api(room ? `/admin/rooms/${room.id}` : '/admin/rooms', { method: room ? 'PUT' : 'POST', body });
      m.close(); toast('Номер збережено'); go('rooms');
    } catch (err) { $('#rfmsg', m.el).innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
  });
}

function serviceForm(s) {
  const d = s || { code: '', kind: 'other', name: '', description: '', price: '', pricing_type: 'per_stay', is_active: 1 };
  const m = modal(`
    <h2>${s ? 'Редагування послуги' : 'Нова послуга'}</h2>
    <form id="sf">
      <div class="grid-2">
        <div class="field"><label>Код</label><input name="code" value="${esc(d.code)}" required></div>
        <div class="field"><label>Вид</label><select name="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${k === d.kind ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>Назва</label><input name="name" value="${esc(d.name)}" required></div>
      <div class="field"><label>Опис</label><textarea name="description" rows="2">${esc(d.description)}</textarea></div>
      <div class="grid-2">
        <div class="field"><label>Ціна, грн</label><input type="number" name="price" value="${d.price}" min="0" required></div>
        <div class="field"><label>Тарифікація</label><select name="pricingType">${Object.entries(PRICING).map(([k, v]) => `<option value="${k}" ${k === d.pricing_type ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      </div>
      <label class="check"><input type="checkbox" name="isActive" ${d.is_active ? 'checked' : ''}> Активна</label>
      <div id="sfmsg"></div>
      <div class="actions"><button type="button" class="btn btn-outline" data-close>Відміна</button><button class="btn">Зберегти</button></div>
    </form>`);
  $('#sf', m.el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    body.isActive = body.isActive === 'on';
    try {
      await api(s ? `/admin/services/${s.id}` : '/admin/services', { method: s ? 'PUT' : 'POST', body });
      m.close(); toast('Послугу збережено'); go('services');
    } catch (err) { $('#sfmsg', m.el).innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`; }
  });
}

// ---------- ініціалізація (після оголошення всіх розділів) ----------
if (requireAuth('admin')) {
  renderHeader('admin');
  document.querySelectorAll('#side button').forEach((b) => b.addEventListener('click', () => go(b.dataset.view)));
  window.addEventListener('hashchange', () => {
    const name = location.hash.slice(1);
    if (VIEWS[name] && !document.querySelector(`#side button[data-view="${name}"].active`)) go(name);
  });
  go(location.hash.slice(1) || 'dashboard');
}
