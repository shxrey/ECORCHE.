import { cacheLife } from 'next/cache';
import { BRAND_FLAME, BRAND_INK_DARK, CREST_FLAME, CREST_H, CREST_INK, CREST_W } from '@/lib/crest';

/**
 * Brand assets for generated images (tab icon, home-screen icon, link
 * preview card). They're drawn with next/og at build time from the crest's
 * paths (src/lib/crest.ts), so there are no image files to keep in sync with
 * the logo.
 */

export const BRAND = {
  bg: '#0A0B08',
  card: '#181A15',
  ink: BRAND_INK_DARK,
  inkMuted: '#969C8C',
  moss: '#369973',
  mossBright: '#6FC9A4',
  flame: BRAND_FLAME,
} as const;

/**
 * Anton, the wordmark's typeface, as a TTF for next/og (the share card). Fetched from Google Fonts
 * once per build; if that fails, the images fall back to the default font
 * instead of failing the deploy.
 */
export async function loadAnton(): Promise<{ name: string; data: ArrayBuffer; weight: 400; style: 'normal' }[]> {
  'use cache'; // fetch once at build time; lets the icons and share card be prerendered
  cacheLife('max');
  try {
    const css = await (await fetch('https://fonts.googleapis.com/css2?family=Anton')).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return [];
    const res = await fetch(url);
    if (!res.ok) return [];
    return [{ name: 'Anton', data: await res.arrayBuffer(), weight: 400, style: 'normal' }];
  } catch {
    return [];
  }
}

/**
 * The crest on an obsidian tile: the tab, iPhone and home-screen icons.
 * `scale` is the crest's width as a share of the tile (the approved app
 * tile's is 0.76); `radius` rounds the tile (0 where the phone rounds it).
 */
export function CrestTile({ size, scale, radius = 0 }: { size: number; scale: number; radius?: number }) {
  const w = size * scale;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: BRAND.bg,
        borderRadius: radius,
      }}
    >
      <svg width={w} height={(w * CREST_H) / CREST_W} viewBox={`0 0 ${CREST_W} ${CREST_H}`}>
        <path d={CREST_INK} fill={BRAND.ink} />
        <path d={CREST_FLAME} fill={BRAND.flame} />
      </svg>
    </div>
  );
}
