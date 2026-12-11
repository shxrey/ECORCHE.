import type { ReactNode } from 'react';
import '@/styles/auth.css';

/** The sign-in pages' styles. Here rather than in page.tsx, so the unit tests can render the page. */
export default function ConfirmLayout({ children }: { children: ReactNode }) {
  return children;
}
