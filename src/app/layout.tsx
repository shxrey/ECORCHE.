import type { Metadata, Viewport } from 'next';
import { Anton, Inter, JetBrains_Mono } from 'next/font/google';
import { FeedbackLinks } from '@/components/FeedbackLinks';
import { ErrorReporter } from '@/components/shell/ErrorReporter';
import { ServiceWorker } from '@/components/shell/ServiceWorker';
import { SiteAnalytics } from '@/components/shell/SiteAnalytics';
import '@/styles/protocol.css';
import '@/styles/overrides.css';
import '@/styles/light.css';
import { SITE_URL } from '@/lib/site';
import { THEME_COLORS, THEME_SCRIPT } from '@/lib/theme';

// Self-hosted at build time (no Google Fonts request, no layout shift).
// src/styles/protocol/tokens.css reads these through --font-display / --font-body / --font-mono.
const anton = Anton({ weight: '400', subsets: ['latin'], variable: '--nf-anton', display: 'swap' });
const inter = Inter({
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  subsets: ['latin'],
  variable: '--nf-inter',
  display: 'swap',
});
const jetbrains = JetBrains_Mono({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  variable: '--nf-jetbrains',
  display: 'swap',
});

const title = 'ÉCORCHÉ — Push / Pull / Legs Hypertrophy Protocol';
const description =
  'An evidence-based 6-day Push / Pull / Legs A-B split: 46 exercises, 132 weekly working sets, built on the hypertrophy research of Schoenfeld, Helms, Maeo and Nippard.';

export const metadata: Metadata = {
  // Absolute URLs for share cards and canonical links always use the real domain.
  metadataBase: new URL(SITE_URL),
  title,
  applicationName: 'ÉCORCHÉ',
  description,
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'ÉCORCHÉ' },
  // The share image comes from src/app/opengraph-image.tsx.
  openGraph: { type: 'website', siteName: 'ÉCORCHÉ', title, description, url: '/' },
  twitter: { card: 'summary_large_image', title, description },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // The browser bar follows the theme (the head script below matches it to the lifter's choice).
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLORS.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLORS.dark },
  ],
  colorScheme: 'dark light',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${anton.variable} ${inter.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <head>
        {/* Light or dark before anything is drawn (src/lib/theme.ts): sets <html data-theme>, so no dark flash on a light phone. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* The legacy runtime mutates body classes/attributes after hydration. */}
      <body data-group="legs" suppressHydrationWarning>
        {children}
        <FeedbackLinks />
        {/* Pages already opened open again without a signal (public/sw.js). */}
        <ServiceWorker />
        {/* A short report when a page hits an error in our code; described on /privacy. */}
        <ErrorReporter />
        {/* Anonymous, cookie-free visit counts (Vercel Web Analytics); described on /privacy. Not on sign-in links. */}
        <SiteAnalytics />
      </body>
    </html>
  );
}
