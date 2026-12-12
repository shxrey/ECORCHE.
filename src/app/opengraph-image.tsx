import { ImageResponse } from 'next/og';
import { BRAND, loadAnton } from '@/lib/brand';
import { ACUTE, CREST_FLAME, CREST_H, CREST_INK, CREST_W } from '@/lib/crest';

// The preview card shown when ecorche.app is shared (WhatsApp, Instagram, X, Discord, iMessage…).
export const alt = 'ÉCORCHÉ: a science-backed 6-day Push / Pull / Legs hypertrophy protocol';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const WORD = 176; // the wordmark's font size, px

export default async function OpenGraphImage() {
  const crestW = WORD * 1.47; // as in the site's logo (overrides.css .brand-crest)
  const shard = ACUTE.polygon.map(([x, y]) => `${x * ACUTE.width * WORD},${y * ACUTE.height * WORD}`).join(' ');
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          padding: '80px 88px 64px',
          background: `radial-gradient(ellipse 70% 60% at 15% 0%, rgba(228,82,40,0.2), transparent 70%), ${BRAND.bg}`,
          color: BRAND.ink,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 26, letterSpacing: 6, color: BRAND.flame }}>
          <div style={{ width: 56, height: 2, background: BRAND.flame }} />
          SCIENCE-BACKED PROTOCOL
        </div>
        {/* The logo: crest, then ÉCORCHÉ with the last accent in Flame (src/components/brand/Brand.tsx). */}
        <div style={{ display: 'flex', alignItems: 'center', marginTop: 34 }}>
          <svg width={crestW} height={(crestW * CREST_H) / CREST_W} viewBox={`0 0 ${CREST_W} ${CREST_H}`}>
            <path d={CREST_INK} fill={BRAND.ink} />
            <path d={CREST_FLAME} fill={BRAND.flame} />
          </svg>
          <div style={{ display: 'flex', fontFamily: 'Anton', fontSize: WORD, letterSpacing: WORD * 0.01, marginLeft: WORD * 0.3 }}>
            ÉCORCH
            <div style={{ display: 'flex', position: 'relative' }}>
              E
              <svg
                width={ACUTE.width * WORD}
                height={ACUTE.height * WORD}
                style={{ position: 'absolute', left: ACUTE.left * WORD, top: ACUTE.top * WORD }}
              >
                <polygon points={shard} fill={BRAND.flame} />
              </svg>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: 38, color: BRAND.inkMuted, marginTop: 18 }}>
          6-day Push / Pull / Legs · 46 exercises · 132 weekly sets
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: BRAND.ink, marginTop: 44 }}>
          Track every set, PR and note. Synced across your devices.
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: BRAND.inkMuted, marginTop: 40 }}>ecorche.app</div>
      </div>
    ),
    { ...size, fonts: await loadAnton() },
  );
}
