/**
 * The logo mark: the "V-wing" crest (Concept 4, approved Dec 2026). Seven flat
 * shards on a 100 × 88 grid, traced from the approved art and made exactly
 * symmetric: two wings with a notch, two small feathers, two blades meeting
 * in a point, the gaps between them forming a "Y". On the right the wing's
 * inner prong is cut loose as the Flame blade.
 *
 * Plain polygons and no masks, so the same paths draw in the page (Brand.tsx),
 * in next/og at build time (icons, share card) and in the static
 * src/app/icon2.svg, the vector tab icon (crest.test.ts keeps that file in step with these).
 */
export const CREST_W = 100;
export const CREST_H = 88;

/** Every shard in the ink colour (chalk on dark, obsidian on light). */
export const CREST_INK =
  'M0 0L8.09 23.56L47.7 56.5L39.96 27.43L21.71 13.39L35.23 35.54Z' +
  'M100 0L91.91 23.56L52.3 56.5L64.77 35.54Z' +
  'M11.08 31.98L16.98 48.75L32.37 61.44L26.21 44.51Z' +
  'M88.92 31.98L83.02 48.75L67.63 61.44L73.79 44.51Z' +
  'M33.1 50.81L47.7 87.88L47.7 62.92Z' +
  'M66.9 50.81L52.3 87.88L52.3 62.92Z';

/** The inner-right blade, always Flame. */
export const CREST_FLAME = 'M75.02 15.9L60.04 27.43L53.69 51.3Z';

/** Brand colours, the same in both themes except the ink. */
export const BRAND_FLAME = '#E45228';
export const BRAND_INK_DARK = '#F4F5F0';
export const BRAND_INK_LIGHT = '#0A0B08';

/**
 * Anton's acute accent, measured from the font (at 1000 px, in Chromium and
 * WebKit): a four-sided shard 0.232em wide whose top-left corner is 0.1em
 * right of the E's pen position and 0.0754em below the top of Anton's
 * inline box (1.176em above the baseline). The Flame accent over the last E
 * of the wordmark is drawn with exactly these numbers (overrides.css,
 * .brand-e::after), so it sits where Anton's own accent would.
 */
export const ACUTE = {
  left: 0.1,
  top: 0.0754,
  width: 0.232,
  height: 0.2146,
  /** Corners as fractions of that box: top-right, bottom-right, bottom-left, top-left. */
  polygon: [
    [1, 0],
    [1, 0.786],
    [0, 1],
    [0, 0.494],
  ],
} as const;
