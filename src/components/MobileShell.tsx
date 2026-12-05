import type { ReactNode } from 'react';

interface MobileShellProps {
  children: ReactNode;
}

export function MobileShell({ children }: MobileShellProps) {
  return (
    <div className="min-h-[100dvh] w-full bg-neutral-100/90 sm:flex sm:items-center sm:justify-center">
      <div className="relative mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-background text-foreground sm:border-x sm:border-border sm:shadow-[0_24px_64px_-24px_rgba(15,23,42,0.18)]">
        {children}
      </div>
    </div>
  );
}
