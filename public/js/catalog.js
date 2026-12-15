import { api } from './api.js';
import { renderHeader, renderFooter, money, esc, categoryBadge, toast, addDays, todayIso, refreshUser } from './ui.js';

renderHeader('catalog');
renderFooter();
refreshUser();

const $ = (id) => document.getElementById(id);
const state = { category: '', amenities: new Set() };

function params() {
  const checkIn = $('checkIn').value;
  const checkOut = $('checkOut').value;
  return {
    category: state.category,
    minPrice: $('minPrice').value,
    maxPrice: $('maxPrice').value,
    guests: $('guests').value,
    amenities: [...state.amenities].join(','),
    checkIn: checkIn && checkOut ? checkIn : '',
    checkOut: checkIn && checkOut ? checkOut : '',
    sort: $('sort').value,
  };
}

function roomCard(r, p) {
  const q = p.checkIn ? `&checkIn=${p.checkIn}&checkOut=${p.checkOut}&guests=${p.guests || 1}` : '';
  return `
  <article class="room-card">
    <a href="/room?id=${r.id}${q}"><img src="${esc(r.imageUrl || '/img/rooms/standard-1.svg')}" alt="${esc(r.title)}"></a>
    <div class="body">
      <div class="row">${categoryBadge(r.category, r.categoryName)}<span class="muted small">№ ${esc(r.number)} · ${r.floor} поверх</span></div>
      <h3><a href="/room?id=${r.id}${q}">${esc(r.title)}</a></h3>
      <div class="meta"><span>👤 до ${r.capacity} гостей</span>${r.areaM2 ? `<span>📐 ${r.areaM2} м²</span>` : ''}</div>
      <div class="amen">${r.amenities.slice(0, 5).map((a) => `<span class="chip">${a.icon || ''} ${esc(a.name)}</span>`).join('')}
        ${r.amenities.length > 5 ? `<span class="chip">+${r.amenities.length - 5}</span>` : ''}</div>
      <div class="foot">
        <div class="price">${money(r.pricePerNight)} <small>/ ніч</small></div>
        <a class="btn btn-sm" href="/room?id=${r.id}${q}">Детальніше</a>
      </div>
    </div>
  </article>`;
}

async function load() {
  const p = params();
  try {
    const rooms = await api('/rooms', { query: p });
    $('resultInfo').textContent = p.checkIn
      ? `Вільні на ${p.checkIn} — ${p.checkOut}: знайдено ${rooms.length}`
      : `Знайдено номерів: ${rooms.length}`;
    $('rooms').innerHTML = rooms.length
      ? rooms.map((r) => roomCard(r, p)).join('')
      : '<div class="empty card">За обраними параметрами номерів не знайдено. Спробуйте змінити дати або фільтри.</div>';
  } catch (e) { toast(e.message, 'error'); }
}

async function init() {
  const { categories, amenities } = await api('/catalog/filters');
  $('catFilter').innerHTML = `<label class="check"><input type="radio" name="cat" value="" checked> Усі категорії</label>`
    + categories.map((c) => `<label class="check"><input type="radio" name="cat" value="${c.code}"> ${esc(c.name)}
       <span class="muted small">(від ${money(c.min_price)})</span></label>`).join('');
  $('amenFilter').innerHTML = amenities.map((a) => `<label class="check"><input type="checkbox" value="${a.code}"> ${a.icon || ''} ${esc(a.name)}</label>`).join('');

  const url = new URLSearchParams(location.search);
  if (url.get('category')) {
    state.category = url.get('category');
    document.querySelector(`input[name=cat][value="${state.category}"]`)?.click();
  }

  $('catFilter').addEventListener('change', (e) => { state.category = e.target.value; load(); });
  $('amenFilter').addEventListener('change', (e) => {
    e.target.checked ? state.amenities.add(e.target.value) : state.amenities.delete(e.target.value);
    load();
  });
  ['minPrice', 'maxPrice'].forEach((id) => $(id).addEventListener('change', load));
  $('sort').addEventListener('change', load);
  $('searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('checkIn').value && $('checkOut').value && $('checkOut').value <= $('checkIn').value) {
      return toast('Дата виїзду має бути пізніше дати заїзду', 'error');
    }
    return load();
  });
  $('checkIn').min = todayIso();
  $('checkIn').addEventListener('change', () => {
    $('checkOut').min = addDays($('checkIn').value, 1);
    if (!$('checkOut').value || $('checkOut').value <= $('checkIn').value) $('checkOut').value = addDays($('checkIn').value, 1);
  });
  $('resetFilters').addEventListener('click', () => {
    state.category = ''; state.amenities.clear();
    document.querySelector('input[name=cat][value=""]').checked = true;
    document.querySelectorAll('#amenFilter input').forEach((i) => { i.checked = false; });
    $('minPrice').value = ''; $('maxPrice').value = '';
    load();
  });
  load();
}

init().catch((e) => toast(e.message, 'error'));
