const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

const AUTH_KEYS = {
  token: 'token',
  role: 'role',
  email: 'email',
  userId: 'user_id',
};

export function getStoredAuth() {
  return {
    token: localStorage.getItem(AUTH_KEYS.token),
    role: localStorage.getItem(AUTH_KEYS.role),
    email: localStorage.getItem(AUTH_KEYS.email),
    userId: localStorage.getItem(AUTH_KEYS.userId),
  };
}

export function setStoredAuth(payload) {
  localStorage.setItem(AUTH_KEYS.token, payload.access_token);
  localStorage.setItem(AUTH_KEYS.role, payload.role);
  localStorage.setItem(AUTH_KEYS.email, payload.email);
  localStorage.setItem(AUTH_KEYS.userId, String(payload.user_id));
}

export function clearStoredAuth() {
  localStorage.removeItem(AUTH_KEYS.token);
  localStorage.removeItem(AUTH_KEYS.role);
  localStorage.removeItem(AUTH_KEYS.email);
  localStorage.removeItem(AUTH_KEYS.userId);
}

async function request(path, options = {}) {
  const { token } = getStoredAuth();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers,
      ...options,
    });
  } catch {
    throw new Error('Unable to connect to backend. Start FastAPI server and try again.');
  }

  if (!res.ok) {
    if (res.status === 401) {
      clearStoredAuth();
    }
    const text = await res.text();
    try {
      const parsed = JSON.parse(text);
      throw new Error(parsed.detail || `Request failed with ${res.status}`);
    } catch {
      throw new Error(text || `Request failed with ${res.status}`);
    }
  }

  return res.json();
}

export const api = {
  login(payload) {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getCurrentUser() {
    return request('/auth/me');
  },
  getUsers(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/users${qs.toString() ? `?${qs.toString()}` : ''}`);
  },
  getRiskSummary() {
    return request('/risk-summary');
  },
  getAnomalies(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/anomalies${qs.toString() ? `?${qs.toString()}` : ''}`);
  },
  getSystemStatus() {
    return request('/system-status');
  },
  getReports(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    return request(`/reports${qs.toString() ? `?${qs.toString()}` : ''}`);
  },
  getUser(userId) {
    return request(`/user/${userId}`);
  },
  simulateAttack(payload = {}) {
    return request('/simulate-attack', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
