import { Outlet, Link, useLocation, Navigate, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, BookOpen, MessagesSquare, LogOut } from 'lucide-react';
import { useAdminStore } from '../../store/adminStore.js';
import { cn } from '../../lib/utils.js';

/**
 * AdminLayout
 *
 * Side-nav shell for the admin panel. Guards all nested admin routes via
 * the admin store — if not authenticated, bounces to /admin/login.
 */

const NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/personalities', label: 'Personalities', icon: Users },
  { to: '/admin/knowledge', label: 'Knowledge Base', icon: BookOpen },
  { to: '/admin/conversations', label: 'Conversations', icon: MessagesSquare },
];

export function AdminLayout() {
  const { admin, logout } = useAdminStore();
  const location = useLocation();
  const navigate = useNavigate();

  if (!admin) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return (
    <div className="min-h-screen bg-bg text-ink flex">
      <aside className="w-64 border-r border-white/5 bg-bg-elevated/50 p-6 flex flex-col">
        <div className="mb-10">
          <div className="text-xs uppercase tracking-widest text-ink-soft">Smart Campus</div>
          <div className="text-lg font-display font-semibold">Admin</div>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {NAV.map(({ to, label, icon: Icon }) => {
            const active = location.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
                  active
                    ? 'bg-white/10 text-ink'
                    : 'text-ink-soft hover:text-ink hover:bg-white/5'
                )}
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 pt-6 border-t border-white/5">
          <div className="text-sm font-medium">{admin.name}</div>
          <div className="text-xs text-ink-soft">{admin.email}</div>
          <div className="text-xs text-ink-dim mt-1 uppercase tracking-wider">{admin.role}</div>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/admin/login');
            }}
            className="mt-4 flex items-center gap-2 text-sm text-ink-soft hover:text-ink"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto nice-scroll">
        <div className="max-w-6xl mx-auto p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
