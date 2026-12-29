import { MUSCLE_TONE, type MuscleUse } from '../muscles';

/**
 * The stage's colours in each theme. The muscles' come from the page itself:
 * the same classes the 2D drawing uses (.fd-t-chest and the rest,
 * form-demo.css), so both follow the site's tokens and its light mode.
 */
export interface Palette {
  light: boolean;
  body: string;
  bodyRough: number;
  rim: string;
  rimPower: number;
  /** how strongly the muscles shine by themselves */
  glow: number;
  /** and light the air round them */
  halo: number;
  /** the soft light on the face */
  face: number;
  ghost: string;
  steel: string;
  iron: string;
  ironEdge: string;
  pad: string;
  stitch: string;
  frame: string;
  floor: string;
  grid: string;
  gridPower: number;
  shadow: number;
  key: number;
  fill: number;
  back: number;
  env: number;
  sky: string;
  ground: string;
  tone: (mu: MuscleUse) => string;
}

const DARK: Omit<Palette, 'tone'> = {
  light: false,
  body: '#141712',
  bodyRough: 0.56,
  rim: '#D3DECE',
  rimPower: 1.25,
  glow: 0.6,
  halo: 1.05,
  face: 0.032,
  ghost: '#E9F0E2',
  steel: '#C4C9C2',
  iron: '#232721',
  ironEdge: '#5C635A',
  pad: '#1C1F1A',
  stitch: '#8B937F',
  frame: '#2A2E27',
  floor: '#0B0D09',
  grid: '#8D967F',
  gridPower: 0.2,
  shadow: 0.62,
  key: 3.1,
  fill: 0.5,
  back: 3,
  env: 0.6,
  sky: '#AEB8AC',
  ground: '#20231C',
};

const LIGHT: Omit<Palette, 'tone'> = {
  light: true,
  body: '#141713',
  bodyRough: 0.54,
  rim: '#F4F6EC',
  rimPower: 0.42,
  glow: 0.6,
  halo: 0.8,
  face: 0.028,
  ghost: '#1C2018',
  steel: '#9DA39B',
  iron: '#2C302A',
  ironEdge: '#7C8478',
  pad: '#34382F',
  stitch: '#C9CEBE',
  frame: '#4A4F45',
  floor: '#ECEBE5',
  grid: '#3A3F33',
  gridPower: 0.16,
  shadow: 0.34,
  key: 3.2,
  fill: 0.9,
  back: 2,
  env: 0.8,
  sky: '#FFFFFF',
  ground: '#B9B7AB',
};

/** The palette for where `host` sits on the page (its theme, its tokens). */
export function readPalette(host: HTMLElement): Palette {
  const light = document.documentElement.dataset.theme === 'light';
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  probe.setAttribute('width', '0');
  probe.setAttribute('height', '0');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.position = 'absolute';
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  probe.append(path);
  host.append(probe);
  const seen = new Map<string, string>();
  const tone = (mu: MuscleUse) => seen.get(mu.tone ?? MUSCLE_TONE[mu.m]) ?? '#E8B23D';
  for (const t of new Set<string>(Object.values(MUSCLE_TONE))) {
    path.setAttribute('class', `fd-t-${t}`);
    seen.set(t, getComputedStyle(path).fill);
  }
  probe.remove();
  return { ...(light ? LIGHT : DARK), tone };
}
