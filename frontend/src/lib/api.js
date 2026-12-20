const ROOT = `${(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')}/api/v1`;
let access = '';
let accountId = null;
let csrf = '';
let refreshInFlight;
let sessionGeneration = 0;

export class ApiError extends Error {
  constructor(status, message, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function setAccess(value, userId = null) {
  sessionGeneration += 1;
  access = value;
  accountId = userId;
}

async function request(path, { method = 'GET', body, signal, useAccess = true, csrfToken } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (useAccess && access) headers.Authorization = `Bearer ${access}`;
  if (csrfToken) headers['X-CSRFToken'] = csrfToken;
  const timeout = AbortSignal.timeout(16000);
  const response = await fetch(`${ROOT}${path}`, {
    method, signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    credentials: path.startsWith('/session/') ? 'include' : 'same-origin',
    headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const field = Object.values(data.fields || {}).flat().find(value => typeof value === 'string');
    const hint = response.status === 429 ? 'Too many requests. Please wait a moment and try again.' :
      (field || data.detail || 'The request could not be completed.');
    throw new ApiError(response.status, hint, data);
  }
  return data;
}

async function withCsrf(path, body) {
  if (!csrf) csrf = (await request('/session/csrf/', { useAccess: false })).csrf_token;
  return request(path, { method: 'POST', body, csrfToken: csrf, useAccess: false });
}

export function refreshSession() {
  if (!refreshInFlight) {
    const generation = sessionGeneration;
    const rotate = () => withCsrf('/session/refresh/');
    const refresh = navigator.locks ? navigator.locks.request('cinesense-refresh', rotate) : rotate();
    refreshInFlight = refresh.then(data => {
      if (sessionGeneration !== generation || (accountId && accountId !== data.user_id)) {
        throw new ApiError(401, 'Session changed. Please sign in again.');
      }
      accountId = data.user_id;
      access = data.access;
      return data;
    }).finally(() => { refreshInFlight = undefined; });
  }
  return refreshInFlight;
}

export async function api(path, options) {
  const token = access;
  const generation = sessionGeneration;
  try {
    return await request(path, options);
  } catch (error) {
    if (error.status !== 401 || !token || options?.useAccess === false || generation !== sessionGeneration) throw error;
    if (access === token) {
      try {
        await refreshSession();
      } catch (refreshError) {
        if (generation === sessionGeneration && [401, 403].includes(refreshError.status)) {
          setAccess('');
          window.dispatchEvent(new Event('cinesense-session-ended'));
        }
        throw refreshError;
      }
    }
    return request(path, options);
  }
}

export const signIn = (kind, values) => withCsrf(`/session/${kind}/`, values);
export const signOut = async () => {
  await refreshInFlight?.catch(() => {});
  return withCsrf('/session/logout/');
};
