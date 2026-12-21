import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DocumentLink } from '@/components/DocumentLink';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { safeNext } from '@/lib/app/routes';
import { ConfirmForm } from './ConfirmForm';
import { BrandLockup } from '@/components/brand/Brand';

export const metadata: Metadata = {
  title: 'Sign in — ÉCORCHÉ',
  robots: { index: false, follow: false },
};

// Rendered whole on the server for each visit (it's made from the link's
// address), so the button is in the HTML and a link without its token gets a
// real redirect. Reached only from an email, never by a link in the app.
export const instant = false;

type SearchParams = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === 'string' && value ? value : null);

/**
 * Where the "Sign in" link in the login email lands. Opening it only shows
 * this page: nothing is checked and nothing is used up. University and
 * Microsoft mail open every link in an email to scan it, and if opening
 * the link signed in, the scanner would spend the one-time link (and the
 * code in the same email) before the lifter got to it. The token is
 * checked only when the button is pressed (verify/route.ts), which
 * scanners don't do.
 */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const tokenHash = one(params.token_hash);
  const type = one(params.type);
  const code = one(params.code);
  if (!(tokenHash && type) && !code) redirect('/login?error=link');
  const fields = { token_hash: tokenHash, type, code, next: safeNext(one(params.next)) };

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
      <div className="auth-card">
        <div className="section-eyebrow">One more tap</div>
        <h1 className="section-title">
          Sign <span className="accent">In</span>
        </h1>
        <p className="section-subtitle">Tap the button to finish signing in on this device.</p>
        <ConfirmForm fields={fields} />
        <p className="auth-note">
          Didn&apos;t ask to sign in? Just close this page: nothing happens until the button is pressed.
        </p>
      </div>
      <LegalLinks />
    </main>
  );
}
