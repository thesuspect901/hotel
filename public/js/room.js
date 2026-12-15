import { api, session } from './api.js';
import {
  renderHeader, renderFooter, money, esc, categoryBadge, toast, fmtDate, addDays, todayIso, nightsWord, refreshUser,
} from './ui.js';

renderHeader('catalog');
renderFooter();

const $ = (id) => document.getElementById(id);
const url = new URLSearchParams(location.search);
const roomId = Number(url.get('id'));
let room;

const PRICING = { per_stay: 'за перебування', per_night: 'за ніч', per_person_night: 'за особу / ніч', per_person: 'за особу' };

function renderRoom() {
  document.title = `${room.title} — Kashtan Hotel`;
  const included = { meal: 'Харчування (сніданки)', transfer: 'Трансфер' };
  $('roomInfo').innerHTML = `
    <a href="/" class="small">← До каталогу</a>
    <div class="row" style="margin:10px 0">${categoryBadge(room.category, room.categoryName)}<span class="muted">Номер ${esc(room.number)} · ${room.floor} поверх</span></div>
    <h1>${esc(room.title)}</h1>
    <div class="room-hero"><img src="${esc(room.imageUrl)}" alt="${esc(room.title)}"></div>
    <div class="row" style="margin:18px 0 6px;gap:26px">
      <div class="price">${money(room.pricePerNight)} <small>/ ніч (базовий тариф)</small></div>
      <span>👤 до ${room.capacity} гостей</span>${room.areaM2 ? `<span>📐 ${room.areaM2} м²</span>` : ''}
    </div>
    <p style="font-size:1.05rem">${esc(room.description)}</p>
    <h3>Зручності</h3>
    <div class="amen-list">${room.amenities.map((a) => `<div>${a.icon || '✔'} ${esc(a.name)}</div>`).join('')}</div>
    <div class="card" style="margin-bottom:18px">
      <h3>Умови категорії «${esc(room.categoryName)}»</h3>
      <ul style="margin:0;padding-left:20px">
        <li>Нарахування бонусів: <b>${Math.round(room.bonusRate * 100)}%</b> від вартості після виїзду</li>
        <li>Безкоштовне скасування: не пізніше ніж за <b>${room.freeCancellationDays} дн.</b> до заїзду</li>
        ${room.includedServices.length ? `<li>Включено у вартість: <b>${room.includedServices.map((k) => included[k]).join(', ')}</b></li>` : ''}
        <li>Високий сезон (червень–серпень, 24.12–07.01): +20%, ночі пт/сб: +10%</li>
        <li>Від 7 ночей — знижка 10%, від 14 ночей — 15%; постійним клієнтам — 5%</li>
      </ul>
    </div>
    <h3>Зайняті дати</h3>
    <div class="busy-list">${room.busy.length ? room.busy.map((b) => `<span>${fmtDate(b.check_in)} — ${fmtDate(b.check_out)}</span>`).join('') : '<span class="muted" style="background:none">Номер вільний на найближчі дати</span>'}</div>`;
}

function formInput() {
  return {
    roomId,
    checkIn: $('checkIn').value,
    checkOut: $('checkOut').value,
    guests: Number($('guests').value),
    serviceIds: [...document.querySelectorAll('#services input:checked')].map((i) => Number(i.value)),
    bonusToUse: Number($('bonusToUse')?.value || 0),
    comment: $('comment').value,
  };
}

function renderQuote(q) {
  const services = q.services.map((s) => `<div class="line"><span>${esc(s.name)}${s.note ? ` <span class="muted small">(${esc(s.note)})</span>` : ''}</span><span>${money(s.price)}</span></div>`).join('');
  $('quote').innerHTML = `
    <div class="line"><span>Проживання: ${q.nights} ${nightsWord(q.nights)}</span><span>${money(q.roomCost)}</span></div>
    <div class="muted small">Тариф: ${esc(q.pricingLabel)}</div>
    ${q.discount ? `<div class="line discount"><span>Знижка</span><span>−${money(q.discount)}</span></div>` : ''}
    ${services}
    ${q.bonusUsed ? `<div class="line discount"><span>Оплата бонусами</span><span>−${money(q.bonusUsed)}</span></div>` : ''}
    <div class="line total"><span>До сплати</span><span>${money(q.totalPrice)}</span></div>
    <div class="muted small">Буде нараховано ≈ ${q.expectedBonus} бонусів після виїзду</div>
    ${q.available ? '' : '<div class="alert alert-error">Номер зайнятий на обрані дати</div>'}`;
  $('bookBtn').disabled = !q.available;
  const bonusInput = $('bonusToUse');
  if (bonusInput) bonusInput.max = q.maxBonusAllowed;
}

let timer;
function requestQuote() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const input = formInput();
    if (!input.checkIn || !input.checkOut) return;
    try {
      renderQuote(await api('/bookings/quote', { method: 'POST', body: input }));
      $('formMsg').innerHTML = '';
    } catch (e) {
      $('quote').innerHTML = `<div class="alert alert-error">${esc(e.message)}</div>`;
      $('bookBtn').disabled = true;
    }
  }, 250);
}

async function init() {
  [room] = await Promise.all([api(`/rooms/${roomId}`), refreshUser()]);
  const { services } = await api('/catalog/filters');
  renderRoom();

  $('guests').innerHTML = Array.from({ length: room.capacity }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
  $('guests').value = Math.min(Number(url.get('guests')) || 1, room.capacity);
  $('services').innerHTML = services.map((s) => `
    <div class="service-option" title="${esc(s.description)}">
      <label class="check"><input type="checkbox" value="${s.id}"> ${esc(s.name)}</label>
      <span class="small muted">${money(s.price)} ${PRICING[s.pricing_type]}</span>
    </div>`).join('');

  const user = session.user;
  if (user && !session.isAdmin && user.bonus_balance > 0) {
    $('bonusField').innerHTML = `<label for="bonusToUse">Оплатити бонусами (доступно ${user.bonus_balance}, макс. 30% вартості)</label>
      <input type="number" id="bonusToUse" min="0" value="0">`;
  }

  const start = url.get('checkIn') || addDays(todayIso(), 1);
  $('checkIn').min = todayIso();
  $('checkIn').value = start;
  $('checkOut').value = url.get('checkOut') || addDays(start, 2);
  $('checkOut').min = addDays(start, 1);

  $('checkIn').addEventListener('change', () => {
    $('checkOut').min = addDays($('checkIn').value, 1);
    if ($('checkOut').value <= $('checkIn').value) $('checkOut').value = addDays($('checkIn').value, 1);
  });
  $('bookingForm').addEventListener('input', requestQuote);
  $('bookingForm').addEventListener('change', requestQuote);
  $('bookingForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!session.token) {
      location.href = `/login?next=${encodeURIComponent(`/room?id=${roomId}&checkIn=${$('checkIn').value}&checkOut=${$('checkOut').value}`)}`;
      return;
    }
    if (session.isAdmin) return toast('Адміністратор не може бронювати від свого імені', 'error');
    $('bookBtn').disabled = true;
    try {
      const booking = await api('/bookings', { method: 'POST', body: formInput() });
      toast(`Бронювання №${booking.id} створено!`);
      setTimeout(() => { location.href = '/cabinet?created=' + booking.id; }, 900);
    } catch (err) {
      $('formMsg').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
      $('bookBtn').disabled = false;
    }
    return null;
  });
  requestQuote();
}

init().catch((e) => { $('roomInfo').innerHTML = `<div class="alert alert-error">${esc(e.message)}</div>`; });
