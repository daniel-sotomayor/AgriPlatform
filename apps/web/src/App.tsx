import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from '@/stores/authStore';
import Layout from '@/components/layout/Layout';
import LandingPage from '@/pages/LandingPage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import DashboardPage from '@/pages/DashboardPage';
import ParcelsPage from '@/pages/ParcelsPage';
import ParcelDetailPage from '@/pages/ParcelDetailPage';
import IrrigationPage from '@/pages/IrrigationPage';
import WeatherPage from '@/pages/WeatherPage';
import AlertsPage from '@/pages/AlertsPage';
import SettingsPage from '@/pages/SettingsPage';
import ProfilePage from '@/pages/ProfilePage';
import CropHealthPage from '@/pages/CropHealthPage';
import AnalyticsPage from '@/pages/AnalyticsPage';
import NewsPage from '@/pages/NewsPage';
import HelpPage from '@/pages/HelpPage';
import PrivacyPage from '@/pages/PrivacyPage';
import TerritorialPlanningPage from '@/pages/TerritorialPlanningPage';
import LayersPage from '@/pages/LayersPage';
import SoilConservationPage from '@/pages/SoilConservationPage';
import CheckoutPage from '@/pages/CheckoutPage';
import VerifyEmailPage from '@/pages/VerifyEmailPage';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/ResetPasswordPage';
import CookieBanner from '@/components/legal/CookieBanner';
import PrivacyModal from '@/components/legal/PrivacyModal';
import { useEffect } from 'react';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  const { loadUser } = useAuthStore();

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <CookieBanner />
      <PrivacyModal />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/parcels" element={<ParcelsPage />} />
          <Route path="/parcels/:id" element={<ParcelDetailPage />} />
          <Route path="/irrigation" element={<IrrigationPage />} />
          <Route path="/soil-conservation" element={<SoilConservationPage />} />
          <Route path="/weather" element={<WeatherPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/crop-health" element={<CropHealthPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/territorial" element={<TerritorialPlanningPage />} />
          <Route path="/layers" element={<LayersPage />} />
          <Route path="/checkout/:id" element={<CheckoutPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
