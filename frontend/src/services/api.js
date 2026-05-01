import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || '';

export const api = axios.create({
  baseURL: `${BASE_URL}/api`,
  timeout: 30_000,
});

// Attach admin token if present
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Normalize error shape
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const payload = err.response?.data?.error || {
      code: 'NETWORK_ERROR',
      message: err.message || 'Network error',
    };
    return Promise.reject(payload);
  }
);

export const personalityApi = {
  list: () => api.get('/personalities').then((r) => r.data.data),
  get: (slug) => api.get(`/personalities/${slug}`).then((r) => r.data.data),
};

export const conversationApi = {
  start: (payload) => api.post('/conversation/session', payload).then((r) => r.data.data),
  end: (sessionId) => api.delete(`/conversation/session/${sessionId}`),
  history: (sessionId) =>
    api.get(`/conversation/session/${sessionId}/history`).then((r) => r.data.data),
  textTurn: (sessionId, text) =>
    api.post(`/conversation/session/${sessionId}/turn/text`, { text }).then((r) => r.data.data),
};

export const knowledgeApi = {
  byTopic: (topic) => api.get(`/knowledge/topic/${topic}`).then((r) => r.data.data),
  search: (q) => api.get('/knowledge/search', { params: { q } }).then((r) => r.data.data),
};

export const adminApi = {
  login: (email, password) =>
    api.post('/admin/auth/login', { email, password }).then((r) => r.data.data),
  me: () => api.get('/admin/auth/me').then((r) => r.data.data),
  dashboard: () => api.get('/admin/analytics/dashboard').then((r) => r.data.data),
  recentConversations: () =>
    api.get('/admin/analytics/conversations').then((r) => r.data.data),
  getConversation: (id) =>
    api.get(`/admin/analytics/conversations/${id}`).then((r) => r.data.data),

  personalities: {
    list: () => api.get('/personalities/admin/all').then((r) => r.data.data),
    create: (p) => api.post('/personalities/admin', p).then((r) => r.data.data),
    update: (id, p) => api.put(`/personalities/admin/${id}`, p).then((r) => r.data.data),
    remove: (id) => api.delete(`/personalities/admin/${id}`),
  },
  knowledge: {
    list: (params) => api.get('/knowledge/admin', { params }).then((r) => r.data),
    create: (e) => api.post('/knowledge/admin', e).then((r) => r.data.data),
    update: (id, e) => api.put(`/knowledge/admin/${id}`, e).then((r) => r.data.data),
    remove: (id) => api.delete(`/knowledge/admin/${id}`),
  },
};
