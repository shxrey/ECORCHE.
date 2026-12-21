import { ImageResponse } from 'next/og';
import { CrestTile } from '@/lib/brand';

/**
 * The home-screen icons the web app manifest lists (src/app/manifest.ts),
 * drawn from the crest at build time like the tab and iPhone icons:
 * 192 and 512 px, and a "maskable" 512 px one whose crest keeps inside the
 * middle 80%, so Android can crop it to a circle or a squircle.
 */
const VARIANTS = {
  '192': { size: 192, maskable: false },
  '512': { size: 512, maskable: false },
  maskable: { size: 512, maskable: true },
} as const;

type Variant = keyof typeof VARIANTS;

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((variant) => ({ variant }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ variant: string }> }) {
  const { variant } = await params;
  if (!(variant in VARIANTS)) return new Response('Not found', { status: 404 });
  const { size, maskable } = VARIANTS[variant as Variant];
  // A maskable icon may be cut to a circle of 80% of its width: at 0.56 even
  // the crest's top wing tips stay inside it.
  return new ImageResponse(<CrestTile size={size} scale={maskable ? 0.56 : 0.72} />, { width: size, height: size });
}
