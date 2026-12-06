import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router-dom';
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
import AdminVerificationPage from './pages/AdminVerificationPage';

function LegacyActivityRedirect() {
  const { slug, sub } = useParams<{ slug: string; sub?: string }>();
  const location = useLocation();

  if (!slug) {
    return <Navigate to="/discover" replace />;
  }

  const encodedSlug = encodeURIComponent(slug);
  const targetPath = sub
    ? `/listings/${encodedSlug}/${encodeURIComponent(sub)}`
    : `/listings/${encodedSlug}`;

  return (
    <Navigate
      to={`${targetPath}${location.search}${location.hash}`}
      state={location.state}
      replace
    />
  );
}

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
              {/* Canonical Listing routes */}
              <Route path="/listings/:slug" element={<ActivityDetailPage />} />
              <Route path="/listings/:slug/book" element={<BookingDatePage />} />
              <Route path="/listings/:slug/review" element={<BookingReviewPage />} />
              <Route path="/listings/:slug/pay" element={<BookingPayPage />} />
              {/* Legacy /activity/* redirects preserving query string & state */}
              <Route path="/activity/:slug" element={<LegacyActivityRedirect />} />
              <Route path="/activity/:slug/:sub" element={<LegacyActivityRedirect />} />
              <Route path="/booking/:id/ticket" element={<TicketConfirmationPage />} />
              <Route path="/bookings" element={<BookingsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/host" element={<HostDashboardPage />} />
              <Route path="/host/new" element={<HostWorkshopFormPage />} />
              <Route path="/host/:slug/edit" element={<HostWorkshopFormPage />} />
              <Route path="/host/:slug/guests" element={<HostGuestsPage />} />
              <Route path="/admin" element={<AdminVerificationPage />} />
              <Route path="*" element={<Navigate to="/discover" replace />} />
            </Routes>
            <ToastHost />
          </MobileShell>
        </BrowserRouter>
      </AppStoreProvider>
    </AuthProvider>
  );
}
