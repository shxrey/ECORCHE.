import type { Metadata } from 'next';
import { DocumentLink } from '@/components/DocumentLink';
import { LegalLinks } from '@/components/legal/LegalLinks';
import '@/styles/auth.css';
import { LoginForm } from './LoginForm';
import { BrandLockup } from '@/components/brand/Brand';

export const metadata: Metadata = {
  title: 'Sign in — ÉCORCHÉ',
  description: 'Sign in for full access: the ÉCORCHÉ app, with your workouts, PRs and notes backed up on every device. Free, no password.',
  alternates: { canonical: '/login' },
};

export default function LoginPage() {
  return (
    <main className="auth-page">
      <div className="auth-top">
        <DocumentLink href="/" className="nav-logo brand-lockup">
          <BrandLockup />
        </DocumentLink>
        <DocumentLink href="/" className="auth-back">
          ← Back to protocol
        </DocumentLink>
      </div>
      <LoginForm />
      <LegalLinks />
    </main>
  );
}
