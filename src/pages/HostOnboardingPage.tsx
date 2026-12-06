import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Store } from 'lucide-react';
import {
  parseCustomCategories,
  useAppStore,
} from '../store/AppStoreContext';
import type { ActivityCategory } from '../types';
import { AccountStep } from '../components/onboarding/AccountStep';
import { HostStudioStep } from '../components/onboarding/HostStudioStep';
import { HostCategoriesStep } from '../components/onboarding/HostCategoriesStep';
import { CelebrationStep } from '../components/onboarding/CelebrationStep';

type HostStep = 1 | 2 | 3 | 4;

export function HostOnboardingPage() {
  const navigate = useNavigate();
  const { completeHostOnboarding, clearToast, showToast } = useAppStore();

  const [step, setStep] = useState<HostStep>(1);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [studioName, setStudioName] = useState('');
  const [primaryArea, setPrimaryArea] = useState('Ari');
  const [hostBio, setHostBio] = useState('');
  const [teachingCategories, setTeachingCategories] = useState<
    ActivityCategory[]
  >([]);
  const [otherCategorySelected, setOtherCategorySelected] = useState(false);
  const [customCategoryText, setCustomCategoryText] = useState('');

  const handleBack = () => {
    if (step === 1) {
      navigate('/onboarding');
      return;
    }
    if (step > 1 && step <= 3) {
      setStep((prev) => (prev - 1) as HostStep);
    }
  };

  const handleToggleCategory = (category: ActivityCategory) => {
    setTeachingCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
  };

  const handleToggleOtherCategory = () => {
    setOtherCategorySelected((prev) => !prev);
  };

  const cleanPrimaryArea = primaryArea.trim() || 'Ari';
  const parsedCustomCategories = otherCategorySelected
    ? parseCustomCategories(customCategoryText)
    : [];

  const handleFinishHostSetup = (skipCustom = false) => {
    const customCategories = skipCustom ? [] : parsedCustomCategories;
    if (skipCustom) {
      setOtherCategorySelected(false);
      setCustomCategoryText('');
    }
    completeHostOnboarding({
      name: name.trim(),
      contact: contact.trim(),
      studioName: studioName.trim(),
      hostBio: hostBio.trim() || undefined,
      primaryArea: cleanPrimaryArea,
      teachingCategories,
      customCategories,
    });
    clearToast();
    setStep(4);
  };

  if (step === 4) {
    const cleanStudio =
      studioName.trim() || name.trim().split(/\s+/)[0] || 'Host';
    const triggerWelcomeToast = () => {
      showToast(`Welcome to Host Studio, ${cleanStudio}!`);
    };

    return (
      <CelebrationStep
        name={name}
        role="host"
        studioName={studioName}
        interests={teachingCategories}
        customCategories={parsedCustomCategories}
        savedAreas={[cleanPrimaryArea]}
        onPrimaryAction={() => {
          triggerWelcomeToast();
          navigate('/host/new', { replace: true });
        }}
        onSecondaryAction={() => {
          triggerWelcomeToast();
          navigate('/host', { replace: true });
        }}
      />
    );
  }

  const progressPercent = step === 1 ? 33 : step === 2 ? 66 : 100;
  const showSkip = step === 3;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Host Flow Top Bar (Steps 1–3) */}
      <header className="shrink-0 px-5 pb-3 pt-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label={step === 1 ? 'Back to role chooser' : 'Previous step'}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary/85 text-foreground transition hover:bg-secondary active:scale-95"
          >
            <ArrowLeft size={19} strokeWidth={2.2} aria-hidden="true" />
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[12px] font-bold tracking-wide text-foreground">
            <Store
              size={13}
              strokeWidth={2.3}
              className="text-[#18a832]"
              aria-hidden="true"
            />
            <span>Host · Step {step} of 3</span>
          </span>

          {showSkip ? (
            <button
              type="button"
              onClick={() => handleFinishHostSetup(true)}
              className="flex h-10 items-center justify-center rounded-full px-3 text-[13px] font-bold text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-95"
            >
              Skip
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" aria-hidden="true" />
          )}
        </div>

        {/* Slim animated neon-green progress bar */}
        <div
          role="progressbar"
          aria-label="Host sign up progress"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={3}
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
          variant="host"
          name={name}
          contact={contact}
          onChangeName={setName}
          onChangeContact={setContact}
          onContinue={() => setStep(2)}
        />
      )}

      {step === 2 && (
        <HostStudioStep
          studioName={studioName}
          primaryArea={primaryArea}
          hostBio={hostBio}
          onChangeStudioName={setStudioName}
          onChangePrimaryArea={setPrimaryArea}
          onChangeHostBio={setHostBio}
          onContinue={() => setStep(3)}
        />
      )}

      {step === 3 && (
        <HostCategoriesStep
          selectedCategories={teachingCategories}
          otherSelected={otherCategorySelected}
          customCategoryText={customCategoryText}
          onToggleCategory={handleToggleCategory}
          onToggleOther={handleToggleOtherCategory}
          onChangeCustomCategoryText={setCustomCategoryText}
          onFinish={() => handleFinishHostSetup(false)}
        />
      )}
    </div>
  );
}

export default HostOnboardingPage;
