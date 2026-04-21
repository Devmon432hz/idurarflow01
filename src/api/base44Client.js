/**
 * Local API Client — replaces base44 cloud SDK
 * ────────────────────────────────────────────
 * Exposes the same interface as base44.entities.X and base44.auth
 * so NO page/component code needs to change.
 *
 * Entity methods:
 *   .list(sort?, limit?)         → GET  /api/entities/<Entity>?sort=...&limit=...
 *   .filter(filterObj)           → POST /api/entities/<Entity>/filter
 *   .get(id)                     → GET  /api/entities/<Entity>/:id
 *   .create(data)                → POST /api/entities/<Entity>
 *   .update(id, data)            → PUT  /api/entities/<Entity>/:id
 *   .delete(id)                  → DELETE /api/entities/<Entity>/:id
 *
 * Auth methods:
 *   .me()                        → GET  /api/auth/me
 *   .logout()                    → clears token + redirects
 *   .redirectToLogin()           → navigates to login page
 */

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001';
const TOKEN_KEY = 'iduara_token';

// ── Token helpers ────────────────────────────────────────────────────────────
function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// ── Core fetch wrapper ────────────────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    const err = new Error(body.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = body;
    throw err;
  }

  // 204 No Content
  if (res.status === 204) return null;
  return res.json();
}

// ── Entity factory ────────────────────────────────────────────────────────────
function makeEntity(name) {
  const base = `/api/entities/${name}`;
  return {
    /** List all records. sort e.g. "-created_date" or "name" */
    list(sort = '-created_at', limit = 500) {
      const params = new URLSearchParams();
      if (sort) params.set('sort', sort);
      if (limit) params.set('limit', String(limit));
      return apiFetch(`${base}?${params}`);
    },

    /** Filter by object. e.g. { customer_id: "abc" } */
    filter(filterObj) {
      return apiFetch(`${base}/filter`, {
        method: 'POST',
        body: JSON.stringify(filterObj || {}),
      });
    },

    /** Get single record by id */
    get(id) {
      return apiFetch(`${base}/${id}`);
    },

    /** Create a new record */
    create(data) {
      return apiFetch(base, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    /** Update a record by id */
    update(id, data) {
      return apiFetch(`${base}/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },

    /** Delete a record by id */
    delete(id) {
      return apiFetch(`${base}/${id}`, { method: 'DELETE' });
    },
  };
}

// ── Auth helpers ─────────────────────────────────────────────────────────────
const auth = {
  async me() {
    const token = getToken();
    if (!token) throw Object.assign(new Error('Not authenticated'), { status: 401 });
    return apiFetch('/api/auth/me');
  },

  async login(email, password) {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token) setToken(res.token);
    return res;
  },

  async register(full_name, email, password) {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password }),
    });
    if (res.token) setToken(res.token);
    return res;
  },

  logout(_redirectUrl) {
    clearToken();
    window.location.href = '/login';
  },

  redirectToLogin(_returnUrl) {
    window.location.href = '/login';
  },
};

// ── Main export — drop-in replacement for base44 ──────────────────────────────
export const base44 = {
  entities: {
    Customer: makeEntity('Customer'),
    Product:  makeEntity('Product'),
    Invoice:  makeEntity('Invoice'),
    Quote:    makeEntity('Quote'),
    Payment:  makeEntity('Payment'),
    Expense:  makeEntity('Expense'),
    Person:   makeEntity('Person'),
  },
  auth,
};

// Default export for backwards compatibility
export default base44;
