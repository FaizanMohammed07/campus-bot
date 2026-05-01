import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { WelcomePage } from './pages/WelcomePage.jsx';
import { SelectPersonalityPage } from './pages/SelectPersonalityPage.jsx';
import { ConversationPage } from './pages/ConversationPage.jsx';
import { AdminLayout } from './pages/admin/AdminLayout.jsx';
import { AdminLoginPage } from './pages/admin/AdminLoginPage.jsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.jsx';
import { AdminPersonalitiesPage } from './pages/admin/AdminPersonalitiesPage.jsx';
import { AdminKnowledgePage } from './pages/admin/AdminKnowledgePage.jsx';
import { AdminConversationsPage } from './pages/admin/AdminConversationsPage.jsx';
import { useAdminStore } from './store/adminStore.js';

export default function App() {
  const restoreAdmin = useAdminStore((s) => s.restore);

  useEffect(() => {
    // Restore admin session on refresh so panel doesn't bounce to login.
    restoreAdmin();
  }, [restoreAdmin]);

  return (
    <Routes>
      {/* Kiosk experience */}
      <Route path="/" element={<WelcomePage />} />
      <Route path="/personalities" element={<SelectPersonalityPage />} />
      <Route path="/talk/:slug" element={<ConversationPage />} />

      {/* Admin panel */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="personalities" element={<AdminPersonalitiesPage />} />
        <Route path="knowledge" element={<AdminKnowledgePage />} />
        <Route path="conversations" element={<AdminConversationsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
