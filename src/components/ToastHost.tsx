import { useAppStore } from '../store/AppStoreContext';

export function ToastHost() {
  const { toast } = useAppStore();

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 bottom-6 z-50 flex justify-center px-5"
    >
      <div className="rounded-full bg-ink px-5 py-2.5 text-center text-sm font-semibold text-ink-foreground shadow-lg ring-1 ring-white/10">
        {toast}
      </div>
    </div>
  );
}
