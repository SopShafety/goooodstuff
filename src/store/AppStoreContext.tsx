import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  Booking,
  CreateBookingInput,
  UserProfile,
} from '../types';

const STORAGE_KEY = 'goooodstuff_poc_v1';

interface PersistedState {
  bookings: Booking[];
  savedSlugs: string[];
  profile: UserProfile;
}

const DEFAULT_PROFILE: UserProfile = {
  name: 'Panisara',
  tagline: 'Bangkok · Curious explorer',
  email: 'panisara@example.com',
  phone: '+66 81 234 5678',
  interests: ['Craft', 'Food', 'Wellness'],
  savedAreas: ['Ari', 'Phrom Phong', 'Thonglor'],
  onboardingCompleted: false,
};

const DEFAULT_STATE: PersistedState = {
  bookings: [],
  savedSlugs: [],
  profile: DEFAULT_PROFILE,
};

function loadInitialState(): PersistedState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      savedSlugs: Array.isArray(parsed.savedSlugs) ? parsed.savedSlugs : [],
      profile: {
        ...DEFAULT_PROFILE,
        ...(parsed.profile && typeof parsed.profile === 'object'
          ? parsed.profile
          : {}),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function generateTicketCode(): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `GS-${num}`;
}

function generateBookingId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface AppStoreContextValue {
  bookings: Booking[];
  savedSlugs: string[];
  profile: UserProfile;
  toast: string | null;
  toggleSave: (slug: string) => boolean;
  isSaved: (slug: string) => boolean;
  createBooking: (data: CreateBookingInput) => Booking;
  cancelBooking: (id: string) => void;
  checkInBooking: (id: string) => void;
  getBookingById: (id: string | undefined) => Booking | undefined;
  updateProfile: (patch: Partial<UserProfile>) => void;
  showToast: (msg: string) => void;
  clearToast: () => void;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota or private-mode errors cleanly
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const clearToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  const toggleSave = useCallback((slug: string): boolean => {
    let added = false;
    setState((prev) => {
      const exists = prev.savedSlugs.includes(slug);
      added = !exists;
      const savedSlugs = exists
        ? prev.savedSlugs.filter((s) => s !== slug)
        : [...prev.savedSlugs, slug];
      return { ...prev, savedSlugs };
    });
    return added;
  }, []);

  const isSaved = useCallback(
    (slug: string): boolean => state.savedSlugs.includes(slug),
    [state.savedSlugs]
  );

  const createBooking = useCallback((data: CreateBookingInput): Booking => {
    const newBooking: Booking = {
      ...data,
      id: generateBookingId(),
      ticketCode: generateTicketCode(),
      status: data.status ?? 'upcoming',
      checkedIn: false,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      bookings: [newBooking, ...prev.bookings],
    }));
    return newBooking;
  }, []);

  const cancelBooking = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === id ? { ...b, status: 'cancelled' } : b
      ),
    }));
  }, []);

  const checkInBooking = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === id
          ? {
              ...b,
              status: 'completed',
              checkedIn: true,
              checkedInAt: new Date().toISOString(),
            }
          : b
      ),
    }));
  }, []);

  const getBookingById = useCallback(
    (id: string | undefined): Booking | undefined => {
      if (!id) return undefined;
      return state.bookings.find((b) => b.id === id);
    },
    [state.bookings]
  );

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...patch,
      },
    }));
  }, []);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      bookings: state.bookings,
      savedSlugs: state.savedSlugs,
      profile: state.profile,
      toast,
      toggleSave,
      isSaved,
      createBooking,
      cancelBooking,
      checkInBooking,
      getBookingById,
      updateProfile,
      showToast,
      clearToast,
    }),
    [
      state.bookings,
      state.savedSlugs,
      state.profile,
      toast,
      toggleSave,
      isSaved,
      createBooking,
      cancelBooking,
      checkInBooking,
      getBookingById,
      updateProfile,
      showToast,
      clearToast,
    ]
  );

  return (
    <AppStoreContext.Provider value={value}>
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used within an AppStoreProvider');
  }
  return ctx;
}
