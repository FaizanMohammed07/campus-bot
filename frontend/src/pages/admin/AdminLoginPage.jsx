import { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, LogIn } from 'lucide-react';
import { useAdminStore } from '../../store/adminStore.js';

export function AdminLoginPage() {
  const { admin, login, loading, error } = useAdminStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (admin) {
    const redirect = location.state?.from?.pathname || '/admin/dashboard';
    return <Navigate to={redirect} replace />;
  }

  const submit = async (e) => {
    e.preventDefault();
    const ok = await login(email.trim(), password);
    if (ok) navigate('/admin/dashboard');
  };

  return (
    <div className="min-h-screen bg-bg aurora flex items-center justify-center p-6">
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-3xl p-8 w-full max-w-md space-y-5"
      >
        <div>
          <div className="text-xs uppercase tracking-widest text-ink-soft mb-1">Smart Campus</div>
          <h1 className="font-display text-3xl font-semibold">Admin sign-in</h1>
        </div>

        <label className="block">
          <span className="text-sm text-ink-soft">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-ink focus:outline-none focus:border-accent"
            placeholder="admin@college.edu"
            autoComplete="email"
          />
        </label>

        <label className="block">
          <span className="text-sm text-ink-soft">Password</span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-ink focus:outline-none focus:border-accent"
            autoComplete="current-password"
          />
        </label>

        {error && (
          <div className="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
            {error.message}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="touch-btn w-full rounded-lg py-3 flex items-center justify-center gap-2 font-medium"
          style={{
            background: 'var(--accent)',
            opacity: loading ? 0.6 : 1,
          }}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
          Sign in
        </button>
      </motion.form>
    </div>
  );
}
