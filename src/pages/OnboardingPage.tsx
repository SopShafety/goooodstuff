import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CatOnHillIllustration, GooodStuffLogo } from '../components/Brand';
import { useAppStore } from '../store/AppStoreContext';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { updateProfile } = useAppStore();

  const handleGetStarted = () => {
    updateProfile({ onboardingCompleted: true });
    navigate('/discover');
  };

  return (
    <main className="flex flex-1 flex-col items-center justify-between bg-[var(--brand)] px-6 pb-8 pt-10 text-[var(--brand-foreground)]">
      <div className="mt-2 flex flex-col items-center">
        <GooodStuffLogo color="white" size="lg" showTagline />
      </div>

      <div className="my-auto flex items-center justify-center py-2">
        <CatOnHillIllustration className="h-auto w-[272px] max-w-full" />
      </div>

      <div className="flex w-full flex-col items-center gap-5">
        <p className="text-center text-[15px] font-bold leading-[1.45] tracking-[-0.01em] text-[var(--brand-foreground)]">
          Follow your curiosity.
          <br />
          See where it takes you.
        </p>

        <button
          type="button"
          onClick={handleGetStarted}
          className="gs-btn w-full bg-[var(--ink)] text-[var(--ink-foreground)] shadow-lg hover:opacity-95"
        >
          <span>Get Started</span>
          <ArrowRight size={17} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}

export default OnboardingPage;
