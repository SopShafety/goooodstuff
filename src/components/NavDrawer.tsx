import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Compass, LogOut, Store, Ticket, User, X } from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import { GooodStuffLogo } from './Brand';

interface NavDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function NavDrawer({ open, onClose }: NavDrawerProps) {
  const { pathname } = useLocation();
  const { bookings, hostWorkshops, profile, signOut } = useAppStore();

  const upcomingCount = bookings.filter((b) => b.status === 'upcoming').length;
  const hostWorkshopCount = hostWorkshops.length;
  const isHostActive = pathname === '/host' || pathname.startsWith('/host/');
  const roleShortLabel = profile.role === 'host' ? 'Host' : 'Explorer';

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const navItems = [
    {
      to: '/discover',
      label: 'Discover',
      icon: Compass,
      badge: null as number | null,
    },
    {
      to: '/bookings',
      label: 'My Bookings',
      icon: Ticket,
      badge: upcomingCount > 0 ? upcomingCount : null,
    },
    {
      to: '/profile',
      label: 'My Profile',
      icon: User,
      badge: null as number | null,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation menu"
    >
      <div className="relative flex h-full w-full max-w-md overflow-hidden">
        {/* Scrim */}
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={onClose}
          className="absolute inset-0 bg-ink/45 backdrop-blur-[2px] transition-opacity"
        />

        {/* Slide-over panel */}
        <aside className="relative z-10 flex h-full w-[78%] max-w-[310px] flex-col justify-between bg-background px-6 pb-8 pt-6 shadow-2xl">
          <div>
            {/* Top bar */}
            <div className="flex items-start justify-between">
              <Link
                to="/discover"
                onClick={onClose}
                className="focus:outline-none"
              >
                <GooodStuffLogo color="brand" size="sm" />
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95"
              >
                <X size={20} />
              </button>
            </div>

            {/* Compact signed-in user badge */}
            <Link
              to="/profile"
              onClick={onClose}
              className="mt-5 flex items-center gap-2.5 rounded-2xl border border-border bg-secondary/50 px-3 py-2.5 transition hover:bg-secondary active:scale-[0.99]"
            >
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-ink-foreground">
                {(profile.name.trim()[0] || 'P').toUpperCase()}
                {profile.isAuthenticated && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-brand"
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-foreground">
                  {profile.name}{' '}
                  <span className="font-medium text-muted-foreground">
                    · {roleShortLabel}
                  </span>
                </p>
              </div>
            </Link>

            {/* Links */}
            <nav className="mt-5 flex flex-col gap-2" aria-label="Main">
              {navItems.map(({ to, label, icon: Icon, badge }) => {
                const isActive =
                  pathname === to ||
                  (to === '/discover' && pathname.startsWith('/activity/'));

                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={onClose}
                    className={`flex items-center justify-between rounded-2xl px-4 py-3.5 text-[15px] font-semibold transition active:scale-[0.98] ${
                      isActive
                        ? 'bg-ink text-ink-foreground'
                        : 'text-foreground hover:bg-secondary'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon size={19} strokeWidth={2} />
                      <span>{label}</span>
                    </span>
                    {badge !== null && (
                      <span
                        className={`inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold ${
                          isActive
                            ? 'bg-brand text-brand-foreground'
                            : 'bg-brand/25 text-brand-foreground'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* For Hosts section */}
            <div className="mt-6 border-t border-border pt-5">
              <p className="px-4 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                For Hosts
              </p>
              <nav className="mt-2.5 flex flex-col gap-1.5" aria-label="Host Studio">
                <Link
                  to="/host"
                  onClick={onClose}
                  className={`flex items-center justify-between rounded-2xl px-4 py-3.5 text-[15px] font-semibold transition active:scale-[0.98] ${
                    isHostActive
                      ? 'bg-ink text-ink-foreground'
                      : 'text-foreground hover:bg-secondary'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Store size={19} strokeWidth={2} />
                    <span>Host Studio</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {hostWorkshopCount > 0 && (
                      <span
                        className={`inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold ${
                          isHostActive
                            ? 'bg-brand text-brand-foreground'
                            : 'bg-brand/25 text-brand-foreground'
                        }`}
                      >
                        {hostWorkshopCount}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        isHostActive
                          ? 'bg-white/15 text-white'
                          : 'bg-secondary text-muted-foreground'
                      }`}
                    >
                      CRM
                    </span>
                  </span>
                </Link>
              </nav>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-border pt-4">
            <Link
              to="/"
              onClick={() => {
                if (profile.isAuthenticated) {
                  signOut();
                }
                onClose();
              }}
              className="mb-3.5 inline-flex items-center gap-1.5 rounded-full bg-secondary/70 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-95"
            >
              <LogOut size={13} strokeWidth={2.1} aria-hidden="true" />
              <span>Welcome / Sign Out</span>
            </Link>
            <p className="gs-title text-2xl text-foreground">
              Go out. Find out.
            </p>
            <p className="mt-1 text-xs font-medium text-muted-foreground">
              Curated local experiences in Bangkok
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
