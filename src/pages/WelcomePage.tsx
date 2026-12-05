import { Link } from 'react-router-dom';
import { CatRunningIllustration, GooodStuffLogo } from '../components/Brand';

export function WelcomePage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-between px-6 py-12">
      <GooodStuffLogo color="brand" size="lg" showTagline />
      <CatRunningIllustration className="w-64" />
      <div className="flex w-full flex-col gap-3">
        <Link
          to="/onboarding"
          className="gs-btn w-full bg-brand text-brand-foreground"
        >
          Sign Up
        </Link>
        <Link
          to="/discover"
          className="gs-btn w-full border-2 border-brand bg-background text-brand"
        >
          Log In
        </Link>
      </div>
    </div>
  );
}

export default WelcomePage;
