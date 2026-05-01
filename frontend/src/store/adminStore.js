import { create } from 'zustand';
import { adminApi } from '../services/api.js';

export const useAdminStore = create((set, get) => ({
  admin: null,
  loading: false,
  error: null,

  async login(email, password) {
    set({ loading: true, error: null });
    try {
      const { token, admin } = await adminApi.login(email, password);
      localStorage.setItem('admin_token', token);
      set({ admin, loading: false });
      return true;
    } catch (err) {
      set({ error: err, loading: false });
      return false;
    }
  },

  async restore() {
    const token = localStorage.getItem('admin_token');
    if (!token) return;
    try {
      const admin = await adminApi.me();
      set({ admin });
    } catch {
      localStorage.removeItem('admin_token');
    }
  },

  logout() {
    localStorage.removeItem('admin_token');
    set({ admin: null });
  },
}));
