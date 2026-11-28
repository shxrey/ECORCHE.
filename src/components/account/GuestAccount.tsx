import { SignInLink } from '@/components/auth/SignInLink';

/**
 * For a visitor training without an account: everything works, it's just
 * kept in this browser. What signing in adds, plainly (each claim holds:
 * src/lib/sync), and the way in, coming back here afterwards.
 */
export function GuestAccount() {
  return (
    <div className="auth-card guest-account">
      <div className="section-eyebrow">Account</div>
      <h2 className="section-title">
        Keep your <span className="accent">Progress</span>
      </h2>
      <p className="section-subtitle">
        You&apos;re training as a guest. Everything works, and all of it is saved in this browser only: clear its data, or switch phones, and it&apos;s
        gone. An account keeps it.
      </p>
      <ul className="guest-perks">
        <li>
          <strong>Backed up as you train.</strong> Every set, weight, PR, note and setting, the moment you log it. It works offline too.
        </li>
        <li>
          <strong>On every device.</strong> Tick sets on your phone at the gym, check the week on your laptop at home.
        </li>
        <li>
          <strong>Nothing starts over.</strong> Everything you&apos;ve logged in this browser comes with you when you sign in.
        </li>
      </ul>
      <SignInLink className="auth-btn auth-btn-link">Sign in or create an account</SignInLink>
      <p className="auth-note">Free. No password: we email you a code.</p>
    </div>
  );
}
