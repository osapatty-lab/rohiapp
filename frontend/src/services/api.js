import axios from 'axios';

const baseURL = process.env.API_BASE_URL
  ? `${process.env.API_BASE_URL.replace(/\/$/, '')}/api`
  : '/api';

const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
});

let csrfTokenCache = null;

async function ensureCsrfToken() {
  if (csrfTokenCache) return csrfTokenCache;
  try {
    const res = await axios.get(`${baseURL}/csrf-token`, { withCredentials: true });
    csrfTokenCache = res.data.csrfToken;
    return csrfTokenCache;
  } catch {
    return null;
  }
}

api.interceptors.request.use(async (config) => {
  const token =
    localStorage.getItem('faithflow_token') || sessionStorage.getItem('faithflow_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Let the browser set the proper multipart boundary automatically for FormData uploads
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }

  const method = (config.method || 'get').toLowerCase();
  if (!['get', 'head', 'options'].includes(method)) {
    const csrf = await ensureCsrfToken();
    if (csrf) {
      config.headers['X-CSRF-Token'] = csrf;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 403 && error.response?.data?.error === 'Invalid CSRF token') {
      csrfTokenCache = null;
    }
    return Promise.reject(error);
  }
);

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('/uploads/')) {
    const origin = (process.env.API_BASE_URL || '').replace(/\/$/, '');
    return `${origin}${url}`;
  }
  return url;
}

const KNOWN_INTERNAL_PREFIXES = [
  '/events',
  '/worship',
  '/community',
  '/bible',
  '/notes',
  '/give',
  '/about',
  '/history',
  '/devotions',
  '/profile',
  '/admin'
];

export function normalizeHref(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (s === '/service' || s === '/services' || s.startsWith('/service/') || s.startsWith('/services/')) {
    return '/events';
  }
  if (s.startsWith('/')) return s;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s)) return s;
  return `https://${s}`;
}

export function isInternalRoute(url) {
  const norm = normalizeHref(url);
  if (!norm.startsWith('/')) return false;
  return KNOWN_INTERNAL_PREFIXES.some((prefix) => norm === prefix || norm.startsWith(`${prefix}/`) || norm.startsWith(`${prefix}?`));
}

export function getYouTubeEmbedUrl(url) {
  const s = String(url || '').trim();
  if (!s) return null;
  const match = s.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

export default api;
