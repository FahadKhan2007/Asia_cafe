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

const API = axios.create({
  baseURL: resolveApiBaseUrl(),
  withCredentials: true,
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

export default API;
