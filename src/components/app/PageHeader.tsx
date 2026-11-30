import type { ReactNode } from 'react';

/**
 * How each app page opens: the long page's eyebrow label and big Anton
 * title (with its accent-coloured part), as the page's one h1, and an
 * optional lead paragraph.
 */
export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="app-page-header">
      <div className="section-eyebrow">{eyebrow}</div>
      <h1 className="section-title">{title}</h1>
      {children ? <p className="section-subtitle">{children}</p> : null}
    </header>
  );
}
