import { useState, useEffect } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import Sidebar from './Sidebar';
import Header from './Header';
import ServiceStatusBanner from '@/components/services/ServiceStatusBanner';
import EmailVerifyBanner from '@/components/auth/EmailVerifyBanner';

export default function Layout() {
  const { isAuthenticated } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
      <Sidebar open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <div className="flex-1 min-w-0 md:ml-64">
        <Header onMenuClick={() => setMobileMenuOpen(true)} />
        <ServiceStatusBanner />
        <main className="p-4 md:p-6">
          <EmailVerifyBanner />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
