// Клієнт REST API: додає JWT-токен до запитів та уніфікує обробку помилок.
const TOKEN_KEY = 'hotel_token';
const USER_KEY = 'hotel_user';

export const session = {
  get token() { return localStorage.getItem(TOKEN_KEY); },
  get user() { try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; } },
  save(token, user) { localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(USER_KEY, JSON.stringify(user)); },
  updateUser(user) { localStorage.setItem(USER_KEY, JSON.stringify({ ...this.user, ...user })); },
  clear() { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); },
  get isAdmin() { return this.user?.role === 'admin'; },
};

export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

export async function api(path, { method = 'GET', body, query } = {}) {
  const url = new URL(`/api${path}`, location.origin);
  if (query) Object.entries(query).forEach(([k, v]) => v !== undefined && v !== '' && v !== null && url.searchParams.set(k, v));
  const headers = { 'Content-Type': 'application/json' };
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && session.token) session.clear();
    const details = data.details ? ' — ' + Object.entries(data.details).map(([k, v]) => `${k}: ${v}`).join('; ') : '';
    throw new ApiError(res.status, (data.error || 'Помилка запиту') + details, data.details);
  }
  return data;
}

/** Завантаження файлу (CSV-звіт) з авторизацією. */
export async function download(path, query, filename) {
  const url = new URL(`/api${path}`, location.origin);
  Object.entries(query || {}).forEach(([k, v]) => v && url.searchParams.set(k, v));
  const res = await fetch(url, { headers: { Authorization: `Bearer ${session.token}` } });
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
