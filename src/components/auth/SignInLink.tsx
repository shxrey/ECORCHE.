'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { DocumentLink } from '@/components/DocumentLink';
import { loginUrl } from '@/lib/app/routes';

/**
 * "Sign in", coming back to exactly this page afterwards, with its address's
 * day ("/train#pushB") too: the address is read when it's clicked, since the
 * shown day can change after this renders. A full page load (sign-in is
 * outside the app frame).
 */
export function SignInLink({ className, children }: { className?: string; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <DocumentLink
      href={loginUrl(pathname)}
      className={className}
      onClick={(e) => {
        e.currentTarget.href = loginUrl(window.location.pathname + window.location.search + window.location.hash);
      }}
    >
      {children}
    </DocumentLink>
  );
}
