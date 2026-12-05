import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  FAVORITE_NEIGHBORHOODS,
  useAppStore,
} from '../store/AppStoreContext';
import type { ActivityCategory, UserRole } from '../types';
import { AccountStep } from '../components/onboarding/AccountStep';
import { RoleStep } from '../components/onboarding/RoleStep';
import { InterestsStep } from '../components/onboarding/InterestsStep';
import { NeighborhoodsStep } from '../components/onboarding/NeighborhoodsStep';
import { CelebrationStep } from '../components/onboarding/CelebrationStep';

type OnboardingStep = 1 | 2 | 3 | 4 | 5;

export function OnboardingPage() {
  const navigate = useNavigate();
  const { completeSignUpOnboarding, clearToast, showToast } = useAppStore();

  const [step, setStep] = useState<OnboardingStep>(1);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [role, setRole] = useState<UserRole>('explorer');
  const [interests, setInterests] = useState<ActivityCategory[]>([]);
  const [savedAreas, setSavedAreas] = useState<string[]>([]);

  const handleBack = () => {
    if (step === 1) {
      navigate('/');
      return;
    }
    if (step > 1 && step <= 4) {
      setStep((prev) => (prev - 1) as OnboardingStep);
    }
  };

  const handleToggleInterest = (category: ActivityCategory) => {
    setInterests((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
  };

  const handleToggleArea = (area: string) => {
    setSavedAreas((prev) =>
      prev.includes(area)
        ? prev.filter((item) => item !== area)
        : [...prev, area]
    );
  };

  const handleToggleAllAreas = () => {
    setSavedAreas((prev) => {
      const allSelected = FAVORITE_NEIGHBORHOODS.every((a) => prev.includes(a));
      return allSelected ? [] : [...FAVORITE_NEIGHBORHOODS];
    });
  };

  const handleFinishSetup = (overrideAreas?: string[]) => {
    const finalAreas = overrideAreas ?? savedAreas;
    if (overrideAreas) {
      setSavedAreas(finalAreas);
    }
    completeSignUpOnboarding({
      name: name.trim(),
      contact: contact.trim(),
      role,
      interests,
      savedAreas: finalAreas,
    });
    clearToast();
    setStep(5);
  };

  const handleSkip = () => {
    if (step === 3) {
      setStep(4);
    } else if (step === 4) {
      handleFinishSetup();
    }
  };

  if (step === 5) {
    const firstName = name.trim().split(/\s+/)[0] || 'Explorer';
    const triggerWelcomeToast = () => {
      showToast(`Welcome to GOOOODSTUFF, ${firstName}!`);
    };

    return (
      <CelebrationStep
        name={name}
        role={role}
        interests={interests}
        savedAreas={savedAreas}
        onPrimaryAction={() => {
          triggerWelcomeToast();
          navigate(role === 'host' ? '/host' : '/discover', { replace: true });
        }}
        onExploreDiscover={() => {
          triggerWelcomeToast();
          navigate('/discover', { replace: true });
        }}
      />
    );
  }

  const progressPercent = step * 25;
  const showSkip = step === 3 || step === 4;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Shared Top Bar (Steps 1–4) */}
      <header className="shrink-0 px-5 pb-3 pt-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label={step === 1 ? 'Back to welcome' : 'Previous step'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary/85 text-foreground transition hover:bg-secondary active:scale-95"
          >
            <ArrowLeft size={19} strokeWidth={2.2} aria-hidden="true" />
          </button>

          <span className="text-[12.5px] font-bold tracking-wide text-muted-foreground">
            Step {step} of 4
          </span>

          {showSkip ? (
            <button
              type="button"
              onClick={handleSkip}
              className="flex h-10 items-center justify-center rounded-full px-3 text-[13px] font-bold text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-95"
            >
              Skip
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" aria-hidden="true" />
          )}
        </div>

        {/* Slim animated progress bar */}
        <div
          role="progressbar"
          aria-label="Sign up progress"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={4}
          className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary"
        >
          <div
            className="h-full rounded-full bg-[var(--brand)] transition-all duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {/* Active Step Body */}
      {step === 1 && (
        <AccountStep
          name={name}
          contact={contact}
          onChangeName={setName}
          onChangeContact={setContact}
          onContinue={() => setStep(2)}
        />
      )}

      {step === 2 && (
        <RoleStep
          role={role}
          onSelectRole={setRole}
          onContinue={() => setStep(3)}
        />
      )}

      {step === 3 && (
        <InterestsStep
          selectedInterests={interests}
          onToggleInterest={handleToggleInterest}
          onContinue={() => setStep(4)}
        />
      )}

      {step === 4 && (
        <NeighborhoodsStep
          selectedAreas={savedAreas}
          onToggleArea={handleToggleArea}
          onToggleAllAreas={handleToggleAllAreas}
          onFinish={() => handleFinishSetup()}
        />
      )}
    </div>
  );
}

export default OnboardingPage;
