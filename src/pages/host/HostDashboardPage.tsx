import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Menu,
  Pause,
  Pencil,
  Play,
  Plus,
  QrCode,
  Sparkles,
  Store,
  Trash2,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { formatPrice } from '../../data/activities';
import { NavDrawer } from '../../components/NavDrawer';
import {
  CategoryIcon,
  getActivityCategoryLabel,
} from '../../components/CategoryIcon';
import { DeleteWorkshopModal } from '../../components/host/DeleteWorkshopModal';
import { createActivityNavState } from '../../utils/navigation';
import type { Activity } from '../../types';

type StatusFilter = 'all' | 'published' | 'paused';

export default function HostDashboardPage() {
  const {
    hostWorkshops,
    getBookingsForActivity,
    toggleHostWorkshopStatus,
    deleteHostWorkshop,
  } = useAppStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [workshopToDelete, setWorkshopToDelete] = useState<Activity | null>(null);

  const counts = useMemo(() => {
    const published = hostWorkshops.filter((w) => w.status !== 'paused').length;
    const paused = hostWorkshops.filter((w) => w.status === 'paused').length;
    return {
      all: hostWorkshops.length,
      published,
      paused,
    };
  }, [hostWorkshops]);

  const filteredWorkshops = useMemo(() => {
    if (filter === 'all') return hostWorkshops;
    if (filter === 'published') {
      return hostWorkshops.filter((w) => w.status !== 'paused');
    }
    return hostWorkshops.filter((w) => w.status === 'paused');
  }, [hostWorkshops, filter]);

  const getGuestMetrics = (slug: string) => {
    const activityBookings = getBookingsForActivity(slug);
    let bookedGuests = 0;
    let checkedInGuests = 0;

    for (const b of activityBookings) {
      if (b.status === 'cancelled') continue;
      const count = b.adults + b.youths;
      bookedGuests += count;
      if (b.checkedIn || b.status === 'completed') {
        checkedInGuests += count;
      }
    }

    return { bookedGuests, checkedInGuests };
  };

  const deleteModalGuestCount = workshopToDelete
    ? getGuestMetrics(workshopToDelete.slug).bookedGuests
    : 0;

  const handleConfirmDelete = (slug: string) => {
    deleteHostWorkshop(slug);
    setWorkshopToDelete(null);
  };

  const filterTabs: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'published', label: 'Published', count: counts.published },
    { id: 'paused', label: 'Paused', count: counts.paused },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Header */}
      <header className="relative flex shrink-0 items-center justify-between px-5 pb-3 pt-5">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-secondary active:scale-95"
        >
          <Menu size={20} />
        </button>

        <h1 className="gs-title text-[26px] text-foreground">Host Studio</h1>

        <Link
          to="/host/new"
          className="inline-flex h-10 items-center gap-1 rounded-full bg-brand px-3.5 text-[12px] font-extrabold uppercase tracking-wider text-brand-foreground shadow-xs transition hover:brightness-95 active:scale-95"
        >
          <Plus size={15} strokeWidth={2.75} />
          <span>New</span>
        </Link>
      </header>

      {/* Main Content */}
      {hostWorkshops.length === 0 ? (
        /* Empty State */
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-5 pb-10 pt-2">
          <div className="w-full rounded-[32px] border border-border bg-secondary/45 px-6 py-9 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/25 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-brand-foreground">
              <Sparkles size={12} />
              HOST CRM
            </span>

            {/* Crisp Icon Illustration */}
            <div className="relative mx-auto mt-6 flex h-20 w-20 items-center justify-center rounded-[26px] bg-ink text-brand shadow-md">
              <Store size={32} strokeWidth={1.8} />
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-brand text-brand-foreground shadow-xs"
              >
                <Plus size={14} strokeWidth={3} />
              </span>
            </div>

            <h2 className="gs-title mt-6 text-[32px] leading-[1.04] text-foreground">
              Host your first workshop
            </h2>
            <p className="mx-auto mt-3 max-w-[285px] text-[14px] leading-relaxed text-muted-foreground">
              Create a Bangkok experience and publish it live to Discover.
              Manage sessions and check in guests right from your phone.
            </p>

            <Link
              to="/host/new"
              className="gs-btn mt-7 w-full bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98]"
            >
              CREATE WORKSHOP
            </Link>

            <Link
              to="/discover"
              className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-foreground/80 transition hover:text-foreground"
            >
              <span>Explore Discover</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      ) : (
        /* Populated State */
        <>
          {/* Compact Status Filter Pills */}
          <div className="shrink-0 px-5 pb-3 pt-1">
            <div
              className="grid grid-cols-3 rounded-full border border-border bg-white p-1"
              role="tablist"
              aria-label="Filter host workshops by status"
            >
              {filterTabs.map(({ id, label, count }) => {
                const active = filter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(id)}
                    className={`flex items-center justify-center gap-1.5 rounded-full border py-2 text-[13px] font-bold transition ${
                      active
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span>{label}</span>
                    <span
                      className={`inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                        active
                          ? 'bg-brand text-brand-foreground'
                          : 'bg-secondary text-foreground'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Workshop List */}
          <div className="flex-1 overflow-y-auto px-5 pb-8 pt-1">
            {filteredWorkshops.length === 0 ? (
              <div className="mt-6 rounded-3xl border border-dashed border-border bg-secondary/40 px-6 py-10 text-center">
                <p className="gs-title text-[24px] text-foreground">
                  No {filter} workshops
                </p>
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  {filter === 'paused'
                    ? 'All your workshops are currently live on Discover.'
                    : 'Unpause a workshop or create a new one to go live.'}
                </p>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="mt-4 inline-flex items-center justify-center rounded-full bg-ink px-4 py-2 text-[12px] font-bold text-ink-foreground transition hover:opacity-90"
                >
                  Show all workshops
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredWorkshops.map((workshop) => {
                  const isPaused = workshop.status === 'paused';
                  const { bookedGuests, checkedInGuests } = getGuestMetrics(
                    workshop.slug
                  );
                  const coverUrl = workshop.images[0]?.url ?? '';

                  return (
                    <article
                      key={workshop.slug}
                      className="rounded-3xl border border-border bg-white p-4 shadow-xs"
                    >
                      {/* Top row */}
                      <div className="flex items-start gap-3.5">
                        <div className="relative h-[78px] w-[78px] shrink-0 overflow-hidden rounded-2xl bg-secondary">
                          {coverUrl ? (
                            <img
                              src={coverUrl}
                              alt={workshop.title}
                              className={`h-full w-full object-cover ${
                                isPaused ? 'opacity-70 grayscale-[25%]' : ''
                              }`}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <CategoryIcon
                                category={workshop.category}
                                size={22}
                              />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold text-foreground">
                              <CategoryIcon
                                category={workshop.category}
                                size={11}
                              />
                              {getActivityCategoryLabel(workshop)}
                            </span>

                            {isPaused ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                Paused
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-brand/20 px-2 py-0.5 text-[11px] font-bold text-brand-foreground">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#19c42e]" />
                                Published
                              </span>
                            )}

                            {Boolean(workshop.promptPayQr?.qrImageUrl) && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#113566]/10 px-2 py-0.5 text-[11px] font-bold text-[#113566]">
                                <QrCode size={10} />
                                PromptPay QR
                              </span>
                            )}
                          </div>

                          <h2 className="gs-title mt-1.5 line-clamp-2 text-[22px] leading-[1.08] text-foreground">
                            {workshop.title}
                          </h2>

                          <p className="mt-1 truncate text-[12px] font-medium text-muted-foreground">
                            {workshop.neighborhood} · {workshop.nextSlotLabel} ·{' '}
                            <span className="font-bold text-foreground">
                              {formatPrice(workshop.price)}
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* Live Guest Metrics Strip */}
                      <div className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl bg-secondary/75 px-3.5 py-2.5 text-[12px]">
                        <span className="flex items-center gap-1.5 font-semibold text-foreground">
                          <Users size={14} className="text-muted-foreground" />
                          <span>
                            {bookedGuests}{' '}
                            {bookedGuests === 1 ? 'guest' : 'guests'} booked
                          </span>
                        </span>
                        <span className="text-border">·</span>
                        <span className="flex items-center gap-1.5 font-semibold text-foreground">
                          <CheckCircle2
                            size={14}
                            className={
                              checkedInGuests > 0
                                ? 'text-[#16a34a]'
                                : 'text-muted-foreground'
                            }
                          />
                          <span>{checkedInGuests} checked in</span>
                        </span>
                      </div>

                      {/* Action Bar */}
                      <div className="mt-3.5 flex items-center gap-2">
                        <Link
                          to={`/host/${workshop.slug}/guests`}
                          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-3.5 text-[12px] font-bold text-ink-foreground transition hover:opacity-90 active:scale-[0.98]"
                        >
                          <Users size={14} />
                          <span>Guest List</span>
                          <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-brand-foreground">
                            {bookedGuests}
                          </span>
                        </Link>

                        <Link
                          to={`/host/${workshop.slug}/edit`}
                          className="inline-flex h-10 items-center justify-center gap-1 rounded-full border border-border bg-card px-3 text-[12px] font-bold text-foreground transition hover:bg-secondary active:scale-95"
                        >
                          <Pencil size={13} />
                          <span>Edit</span>
                        </Link>

                        <button
                          type="button"
                          onClick={() => toggleHostWorkshopStatus(workshop.slug)}
                          aria-label={
                            isPaused
                              ? `Publish ${workshop.title}`
                              : `Pause ${workshop.title}`
                          }
                          className={`inline-flex h-10 items-center justify-center gap-1 rounded-full border px-3 text-[12px] font-bold transition active:scale-95 ${
                            isPaused
                              ? 'border-brand/60 bg-brand/20 text-brand-foreground hover:bg-brand/30'
                              : 'border-border bg-card text-foreground hover:bg-secondary'
                          }`}
                        >
                          {isPaused ? <Play size={12} /> : <Pause size={12} />}
                          <span>{isPaused ? 'Publish' : 'Pause'}</span>
                        </button>
                      </div>

                      {/* Subtle secondary links row for View & Delete */}
                      <div className="mt-2 flex items-center justify-between border-t border-border/70 pt-2">
                        <Link
                          to={`/listings/${workshop.slug}`}
                          state={createActivityNavState('/host')}
                          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[12px] font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                        >
                          <ExternalLink size={13} />
                          <span>View listing</span>
                        </Link>

                        <button
                          type="button"
                          onClick={() => setWorkshopToDelete(workshop)}
                          aria-label={`Delete ${workshop.title}`}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Navigation Drawer */}
      <NavDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Delete Workshop Confirmation Modal */}
      <DeleteWorkshopModal
        workshop={workshopToDelete}
        activeGuestCount={deleteModalGuestCount}
        onClose={() => setWorkshopToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
