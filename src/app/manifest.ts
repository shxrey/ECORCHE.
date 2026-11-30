import type { MetadataRoute } from 'next';

/**
 * The web app manifest: what a phone needs to install ÉCORCHÉ to its home
 * screen and open it like an app (full screen, the site's colours, its own
 * icon). It opens at "/": a signed-in lifter goes on to Train (src/proxy.ts),
 * anyone else gets the long page. Offline: public/sw.js.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'ÉCORCHÉ: Push / Pull / Legs',
    short_name: 'ÉCORCHÉ',
    description: 'A 6-day Push / Pull / Legs hypertrophy tracker: log every set, offline too.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#0A0B08',
    theme_color: '#0A0B08',
    categories: ['health', 'fitness', 'sports'],
    icons: [
      { src: '/app-icon/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app-icon/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/app-icon/maskable', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Train', short_name: 'Train', url: '/train', description: 'Your next session' },
      { name: 'Week', short_name: 'Week', url: '/week', description: 'Sets this week, by muscle' },
    ],
  };
}
