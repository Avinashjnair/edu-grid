/**
 * Edu-Grid fetch wrapper (LLD §6.1).
 *  - Every call checks for 401 → redirects to /login.html (multi-tab logout safety).
 *  - Sends the CSRF token on state-changing requests (cookie sessions).
 *  - Unwraps the { success, data } envelope; throws ApiError otherwise.
 */
export class ApiError extends Error {
  constructor(status, code, message, details = {}) {
    super(message || 'Request failed');
    this.status = status;
    this.code = code;
    this.details = details || {};
  }
}

let csrfToken = null;
export const setCsrf = (t) => { csrfToken = t || null; };

let redirecting = false;
export function goToLogin() {
  if (redirecting) return;
  redirecting = true;
  window.location.replace('/login.html');
}

/**
 * @param {string} path  '/api/...' or 'admin/users' (→ /api/admin/users.php)
 * @param {{method?:string, body?:object, form?:FormData, query?:object, redirectOn401?:boolean}} opts
 */
export async function api(path, { method = 'GET', body, form, query, redirectOn401 = true, _retried = false } = {}) {
  let url = path.startsWith('/') ? path : `/api/${path}.php`;
  if (query) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    const s = qs.toString();
    if (s) url += (url.includes('?') ? '&' : '?') + s;
  }
  const headers = { Accept: 'application/json' };
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  let res;
  try {
    res = await fetch(url, { method, headers, body: payload, credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Network error — please check your connection and try again.');
  }

  let json = null;
  try { json = await res.json(); } catch { /* non-JSON (should not happen on /api) */ }

  if (res.status === 401 && redirectOn401) {
    goToLogin();
    throw new ApiError(401, 'UNAUTHORIZED', 'Your session has ended. Redirecting to login…');
  }
  // Stale CSRF token (e.g. session regenerated in another tab): refresh once and retry.
  if (res.status === 403 && json?.error?.code === 'CSRF_INVALID' && !_retried) {
    const me = await api('/api/auth/me.php');
    setCsrf(me.csrf_token);
    return api(path, { method, body, form, query, redirectOn401, _retried: true });
  }
  if (!res.ok || !json || json.success !== true) {
    const err = json?.error || {};
    throw new ApiError(res.status, err.code || 'ERROR', err.message || `Request failed (${res.status})`, err.details);
  }
  return json.data;
}

export const get = (path, query) => api(path, { query });
export const post = (path, body) => api(path, { method: 'POST', body });
export const patch = (path, body) => api(path, { method: 'PATCH', body });
export const del = (path, query) => api(path, { method: 'DELETE', query });
export const upload = (path, form) => api(path, { method: 'POST', form });
