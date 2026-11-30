import { ImageResponse } from 'next/og';
import { BRAND, loadAnton, Mark } from '@/lib/brand';

/**
 * The home-screen icons the web app manifest lists (src/app/manifest.ts),
 * drawn from the logo mark at build time like the tab and iPhone icons:
 * 192 and 512 px, and a "maskable" 512 px one whose mark keeps inside the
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
  const mark = maskable ? Math.round(size * 0.62) : size;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: BRAND.bg }}>
        <div style={{ width: mark, height: mark, display: 'flex' }}>
          <Mark size={mark} rounded={false} />
        </div>
      </div>
    ),
    { width: size, height: size, fonts: await loadAnton() },
  );
}
