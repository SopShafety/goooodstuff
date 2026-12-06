import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { GooodStuffLogo } from '../components/Brand';
import { RoleStep } from '../components/onboarding/RoleStep';
import type { UserRole } from '../types';

export function OnboardingPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState<UserRole>('explorer');

  const handleContinue = () => {
    navigate(role === 'host' ? '/onboarding/host' : '/onboarding/explore');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Clean top bar with back button & mini brand mark */}
      <header className="shrink-0 px-5 pb-2 pt-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Back to welcome"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary/85 text-foreground transition hover:bg-secondary active:scale-95"
          >
            <ArrowLeft size={19} strokeWidth={2.2} aria-hidden="true" />
          </button>

          <div className="flex h-10 items-center justify-center overflow-visible">
            <GooodStuffLogo
              color="brand"
              size="sm"
              className="origin-center scale-[0.68]"
            />
          </div>

          <div className="h-10 w-10 shrink-0" aria-hidden="true" />
        </div>
      </header>

      <RoleStep
        role={role}
        onSelectRole={setRole}
        onContinue={handleContinue}
        showLoginLink
      />
    </div>
  );
}

export default OnboardingPage;
