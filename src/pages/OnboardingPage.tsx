import { Link } from 'react-router-dom';
import { CatOnHillIllustration, GooodStuffLogo } from '../components/Brand';

export function OnboardingPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-between bg-brand px-6 py-12 text-brand-foreground">
      <GooodStuffLogo color="white" size="lg" showTagline />
      <CatOnHillIllustration className="w-72" />
      <Link
        to="/discover"
        className="gs-btn w-full bg-ink text-ink-foreground"
      >
        Get Started
      </Link>
    </div>
  );
}

export default OnboardingPage;
