import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './store/AuthContext';
import { AppStoreProvider } from './store/AppStoreContext';
import { MobileShell } from './components/MobileShell';
import { ToastHost } from './components/ToastHost';
import WelcomePage from './pages/WelcomePage';
import OnboardingPage from './pages/OnboardingPage';
import ExplorerOnboardingPage from './pages/ExplorerOnboardingPage';
import HostOnboardingPage from './pages/HostOnboardingPage';
import LoginPage from './pages/LoginPage';
import DiscoverPage from './pages/DiscoverPage';
import ActivityDetailPage from './pages/ActivityDetailPage';
import BookingDatePage from './pages/BookingDatePage';
import BookingReviewPage from './pages/BookingReviewPage';
import BookingPayPage from './pages/BookingPayPage';
import TicketConfirmationPage from './pages/TicketConfirmationPage';
import BookingsPage from './pages/BookingsPage';
import ProfilePage from './pages/ProfilePage';
import HostDashboardPage from './pages/host/HostDashboardPage';
import HostWorkshopFormPage from './pages/host/HostWorkshopFormPage';
import HostGuestsPage from './pages/host/HostGuestsPage';

export default function App() {
  return (
    <AuthProvider>
      <AppStoreProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <MobileShell>
            <Routes>
              <Route path="/" element={<WelcomePage />} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/onboarding/explore" element={<ExplorerOnboardingPage />} />
              <Route path="/onboarding/host" element={<HostOnboardingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/activity/:slug" element={<ActivityDetailPage />} />
              <Route path="/activity/:slug/book" element={<BookingDatePage />} />
              <Route path="/activity/:slug/review" element={<BookingReviewPage />} />
              <Route path="/activity/:slug/pay" element={<BookingPayPage />} />
              <Route path="/booking/:id/ticket" element={<TicketConfirmationPage />} />
              <Route path="/bookings" element={<BookingsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/host" element={<HostDashboardPage />} />
              <Route path="/host/new" element={<HostWorkshopFormPage />} />
              <Route path="/host/:slug/edit" element={<HostWorkshopFormPage />} />
              <Route path="/host/:slug/guests" element={<HostGuestsPage />} />
              <Route path="*" element={<Navigate to="/discover" replace />} />
            </Routes>
            <ToastHost />
          </MobileShell>
        </BrowserRouter>
      </AppStoreProvider>
    </AuthProvider>
  );
}
