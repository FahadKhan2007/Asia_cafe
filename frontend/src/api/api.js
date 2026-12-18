import axios from 'axios';

const getCookie = (name) => {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : '';
};

export const resolveApiBaseUrl = (rawUrl = import.meta.env.VITE_API_URL) => {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '/api';
  if (/\/api$/i.test(trimmed)) return trimmed;
  return `${trimmed}/api`;
};

export const isProductionApiConfigured = () => {
  if (!import.meta.env.PROD) return true;
  const val = String(import.meta.env.VITE_API_URL || '').trim();
  return Boolean(val && !/localhost|127\.0\.0\.1/i.test(val));
};

const API = axios.create({
  baseURL: resolveApiBaseUrl(),
  withCredentials: true,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Attach Bearer token + CSRF header for cookie-authenticated mutations
API.interceptors.request.use(
  (config) => {
    try {
      const userData = JSON.parse(localStorage.getItem('asia_cafe_user'));
      if (userData && userData.token) {
        config.headers.Authorization = `Bearer ${userData.token}`;
      }
    } catch {
      // ignore parse errors
    }

    const method = (config.method || 'get').toLowerCase();
    if (['post', 'put', 'patch', 'delete'].includes(method)) {
      const csrfToken = getCookie('asia_cafe_csrf');
      if (csrfToken) {
        config.headers['X-CSRF-Token'] = csrfToken;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Automatically retry idempotent GET requests during transient 502/503/504 or host cold-starts
API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config;
    const method = (config?.method || '').toLowerCase();
    const status = error?.response?.status;
    const isTransient = !error?.response || status === 502 || status === 503 || status === 504;

    if (config && method === 'get' && isTransient && (config._retryCount || 0) < 2) {
      config._retryCount = (config._retryCount || 0) + 1;
      await new Promise((r) => setTimeout(r, config._retryCount * 2000));
      return API(config);
    }

    return Promise.reject(error);
  }
);

export default API;
