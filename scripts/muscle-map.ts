/**
 * Writes src/content/muscleMap.ts: the standing figure from the front and
 * the back, on Program's exercise cards and on Week (C9, U3 and U7 in the
 * redesign review), and the outline of every muscle the program names.
 *
 * The body is react-native-body-highlighter's sculpted male figure (MIT,
 * scripts/muscle-map/body-highlighter: path data only). Its parts become
 * our muscles: most as drawn (its four hamstring pieces are the
 * hamstrings), some cut along a line where the program tells apart what it
 * draws as one (upper, mid and lower chest; front and side delts; upper
 * traps and the mid-back below them…). Scaled to the units the app used
 * before (feet at 0, about 180 tall), so the map's strokes and Week's blur
 * keep their sizes. Done once here, so phones never parse or cut paths:
 *
 *   npx tsx scripts/muscle-map.ts
 *
 * The form demos keep their own jointed lifter (src/lib/formDemo).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MUSCLE_TONE, type MuscleId } from '../src/lib/formDemo/muscles';
import { bbox, clip, flatten, parsePath, polyD, simplify, subpaths, toD, transform, type Box, type Pt, type Seg } from './muscle-map/svgPath';

const SRC = join(__dirname, 'muscle-map', 'body-highlighter');
const SCALE = 0.125;

interface Source {
  outline: string;
  parts: { slug: string; path: Partial<Record<'left' | 'right' | 'common', string[]>> }[];
}

/** One drawn piece, in the app's units: x 0 on the body's midline, feet at y 0. */
interface Piece {
  slug: string;
  segs: Seg[];
  pts: Pt[];
  box: Box;
  /** its centre's distance from the midline: the bigger, the further out (toward the hands) */
  out: number;
  /** -1 on the viewer's left, 1 on the right */
  side: number;
  area: number;
  /** its place among the figure's parts (MapView's body), which muscles drawn whole point at */
  index: number;
}

const area = (pts: Pt[]) => Math.abs(pts.reduce((s, p, i) => s + p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1], 0)) / 2;

function load(name: 'front' | 'back') {
  const src = JSON.parse(readFileSync(join(SRC, `${name}.json`), 'utf8')) as Source;
  const raw = parsePath(src.outline);
  const b0 = bbox(flatten(raw));
  const dx = -((b0.x0 + b0.x1) / 2) * SCALE;
  const dy = -b0.y1 * SCALE;
  const place = (segs: Seg[]) => transform(segs, SCALE, dx, dy);
  const outline = place(raw);
  const pieces: Piece[] = [];
  let index = 0;
  for (const part of src.parts)
    for (const ds of Object.values(part.path))
      for (const d of ds ?? [])
        for (const sub of subpaths(place(parsePath(d)))) {
          const pts = flatten(sub);
          const box = bbox(pts);
          const cx = (box.x0 + box.x1) / 2;
          const hair = part.slug === 'hair';
          pieces.push({ slug: part.slug, segs: sub, pts, box, out: Math.abs(cx), side: Math.sign(cx) || 1, area: area(pts), index: hair ? -1 : index++ });
        }
  return { outline, pieces, box: bbox(flatten(outline)) };
}

/** The half of the plane on `inside`'s side of the line through a and b. */
function halfPlane(a: Pt, b: Pt, inside: Pt): [Pt, number] {
  let n: Pt = [b[1] - a[1], a[0] - b[0]];
  let k = n[0] * a[0] + n[1] * a[1];
  if (n[0] * inside[0] + n[1] * inside[1] < k) {
    n = [-n[0], -n[1]];
    k = -k;
  }
  return [n, k];
}

/** A piece as drawn: the body's own part, by its place. */
const whole = (p: Piece) => p.index;

/** The part of a piece on `inside`'s side of the line through a and b (points as shares of its box: [0,0] top inner corner, [1,1] bottom outer). */
function cut(p: Piece, a: Pt, b: Pt, inside: Pt): string {
  const { x0, x1, y0, y1 } = p.box;
  // x share 0 is the inner edge (toward the midline), 1 the outer
  const at = ([u, v]: Pt): Pt => [p.side > 0 ? x0 + u * (x1 - x0) : x1 - u * (x1 - x0), y0 + v * (y1 - y0)];
  const [n, k] = halfPlane(at(a), at(b), at(inside));
  return polyD(simplify(clip(p.pts, n, k), 0.05));
}

const bySlug = (pieces: Piece[], slug: string) => pieces.filter((p) => p.slug === slug);
/** Each side's pieces of a part, top first. */
const perSide = (pieces: Piece[]) => [-1, 1].map((s) => pieces.filter((p) => p.side === s).sort((a, b) => a.box.y0 - b.box.y0));

/** A muscle's pieces: the body's parts (by place) and outlines cut from them. */
type Map = Partial<Record<MuscleId, (number | string)[]>>;
const add = (m: Map, id: MuscleId, d: number | string) => {
  if (d !== '') (m[id] ??= []).push(d);
};

function frontMuscles(pieces: Piece[]): Map {
  const m: Map = {};
  for (const p of bySlug(pieces, 'chest')) {
    add(m, 'chest', whole(p));
    // the clavicular head: the top of the pec, its edge rising toward the shoulder
    add(m, 'upperChest', cut(p, [0, 0.52], [1, 0.36], [0.5, 0]));
    // the lower fibres: the bottom of the pec, along its lower edge
    add(m, 'lowerChest', cut(p, [0, 0.62], [1, 0.7], [0.5, 1]));
  }
  for (const p of bySlug(pieces, 'deltoids')) {
    // the front head toward the chest, the side head on the outside of the shoulder
    add(m, 'frontDelt', cut(p, [0.66, 0], [0.74, 1], [0, 0.5]));
    add(m, 'sideDelt', cut(p, [0.66, 0], [0.74, 1], [1, 0.5]));
  }
  for (const p of bySlug(pieces, 'trapezius')) add(m, 'upperTraps', whole(p));
  for (const p of bySlug(pieces, 'biceps')) {
    add(m, 'biceps', whole(p));
    add(m, 'brachialis', cut(p, [0, 0.66], [1, 0.56], [0.5, 1]));
  }
  for (const p of bySlug(pieces, 'triceps')) {
    // from the front only the long head shows, along the inside of the arm
    add(m, 'triceps', whole(p));
    add(m, 'tricepsLong', whole(p));
  }
  for (const side of perSide(bySlug(pieces, 'forearm'))) {
    // palms forward: the brachioradialis is the outermost, the flexors the rest
    const sorted = [...side].sort((a, b) => b.out - a.out);
    add(m, 'brachioradialis', whole(sorted[0]));
    for (const p of sorted.slice(1)) add(m, 'forearmFlexors', whole(p));
  }
  for (const side of perSide(bySlug(pieces, 'abs'))) {
    for (const p of side) add(m, 'abs', whole(p));
    add(m, 'lowerAbs', whole(side[side.length - 1])); // below the navel
  }
  for (const p of bySlug(pieces, 'obliques')) add(m, 'obliques', whole(p));
  for (const side of perSide(bySlug(pieces, 'adductors'))) {
    for (const p of side) add(m, 'adductors', whole(p));
    // the hip flexors where the thigh meets the trunk, above the adductors
    add(m, 'hipFlexors', cut(side[0], [0, 0.42], [1, 0.42], [0.5, 0]));
  }
  for (const side of perSide(bySlug(pieces, 'quadriceps'))) {
    for (const p of side) add(m, 'quads', whole(p));
    // the big middle piece, down the front of the thigh
    add(m, 'rectusFemoris', whole([...side].sort((a, b) => b.area - a.area)[0]));
  }
  for (const side of perSide(bySlug(pieces, 'calves'))) {
    // from the front: the inner calf is the gastrocnemius, the outer edge the soleus
    const sorted = [...side].sort((a, b) => a.out - b.out);
    add(m, 'gastrocnemius', whole(sorted[0]));
    for (const p of sorted.slice(1)) add(m, 'soleus', whole(p));
  }
  return m;
}

function backMuscles(pieces: Piece[]): Map {
  const m: Map = {};
  for (const p of bySlug(pieces, 'trapezius')) {
    // the upper trap from the neck to the shoulder, the middle and lower traps below it
    add(m, 'upperTraps', cut(p, [0, 0.3], [1, 0.3], [0.5, 0]));
    add(m, 'midBack', cut(p, [0, 0.3], [1, 0.3], [0.5, 1]));
  }
  for (const p of bySlug(pieces, 'deltoids')) {
    add(m, 'rearDelt', cut(p, [0.64, 0], [0.72, 1], [0, 0.5]));
    add(m, 'sideDelt', cut(p, [0.64, 0], [0.72, 1], [1, 0.5]));
  }
  for (const side of perSide(bySlug(pieces, 'upper-back'))) {
    // over the shoulder blade (infraspinatus, teres minor) with the mid-back, then teres major and the lat
    add(m, 'midBack', whole(side[0]));
    for (const p of side.slice(1)) add(m, 'lats', whole(p));
  }
  for (const side of perSide(bySlug(pieces, 'triceps'))) {
    for (const p of side) add(m, 'triceps', whole(p));
    // the lateral head high and on the outside, the long head down the inside
    const [top, ...rest] = side;
    const [outer, inner] = [...rest].sort((a, b) => b.out - a.out);
    add(m, 'tricepsLateral', whole(top));
    add(m, 'tricepsLateral', whole(outer));
    add(m, 'tricepsLong', whole(inner));
  }
  for (const p of bySlug(pieces, 'forearm')) add(m, 'forearmExtensors', whole(p));
  for (const p of bySlug(pieces, 'lower-back')) add(m, 'lowerBack', whole(p));
  for (const p of bySlug(pieces, 'gluteal')) add(m, 'glutes', whole(p));
  for (const p of bySlug(pieces, 'adductors')) add(m, 'adductors', whole(p));
  for (const p of bySlug(pieces, 'hamstring')) add(m, 'hamstrings', whole(p));
  for (const side of perSide(bySlug(pieces, 'calves'))) {
    // the two heads of the gastrocnemius, the soleus and Achilles below them
    const top = Math.min(...side.map((p) => p.box.y0));
    for (const p of side) add(m, p.box.y0 - top < 2 ? 'gastrocnemius' : 'soleus', whole(p));
  }
  return m;
}

const ids = Object.keys(MUSCLE_TONE) as MuscleId[];
const views = { front: frontMuscles, back: backMuscles } as const;
const out: string[] = [];
const drawn = new Set<MuscleId>();
for (const [name, muscles] of Object.entries(views) as [keyof typeof views, (p: Piece[]) => Map][]) {
  const { outline, pieces, box } = load(name);
  const parts = pieces.filter((p) => p.index >= 0).sort((a, b) => a.index - b.index);
  const hair = pieces.filter((p) => p.index < 0);
  const m = muscles(pieces);
  const lines: string[] = [];
  for (const id of ids) {
    if (!m[id]?.length) continue;
    drawn.add(id);
    lines.push(`      ${id}: [${m[id]!.map((r) => (typeof r === 'number' ? r : `'${r}'`)).join(', ')}],`);
  }
  const pad = 1.5;
  const vb = [box.x0 - pad, box.y0 - pad, box.x1 - box.x0 + 2 * pad, box.y1 - box.y0 + 2 * pad].map((v) => Math.round(v * 10) / 10);
  out.push(`  ${name}: {
    box: [${vb.join(', ')}],
    outline: '${toD(outline)}',
    hair: '${hair.map((p) => toD(p.segs)).join('')}',
    parts: [
${parts.map((p) => `      '${toD(p.segs)}', // ${p.index} ${p.slug}`).join('\n')}
    ],
    muscles: {
${lines.join('\n')}
    },
  },`);
}
const missing = ids.filter((id) => !drawn.has(id));
if (missing.length) throw new Error(`Not on the figure: ${missing.join(', ')}`);

const license = readFileSync(join(SRC, 'LICENSE'), 'utf8').trim();
const file = `// Generated by scripts/muscle-map.ts: the standing figure from the front and the back, and each muscle's outline.
// Don't edit by hand; run \`npx tsx scripts/muscle-map.ts\` after changing it.
/*! The figure is adapted from react-native-body-highlighter
    (https://github.com/HichamELBSI/react-native-body-highlighter):

${license.replace(/^/gm, '    ')}
*/
import type { MuscleId } from '@/lib/formDemo/muscles';

export interface MapView {
  box: [number, number, number, number];
  /** the figure (SVG markup, classes from form-demo.css): its outline, its parts, its hair */
  body: string;
  /**
   * The same figure as path data, a layer each, named by its class (mm-sil, mm-b, mm-hair; hair
   * empty if none): for drawing it once a page and reusing it (MuscleMap.tsx's MuscleMapFigures).
   */
  layers: Record<MapLayer, string>;
  /** each muscle's outline (path data) where it faces this way */
  muscles: Partial<Record<MuscleId, string>>;
}

/** The figure's layers, in the order they're drawn: its outline (the grooves), its parts, its hair. */
export const MAP_LAYERS = ['sil', 'b', 'hair'] as const;
export type MapLayer = (typeof MAP_LAYERS)[number];

/** As written here: a muscle drawn whole points at the body's part (its place in \`parts\`) rather than repeating it. */
interface Stored {
  box: [number, number, number, number];
  outline: string;
  hair: string;
  parts: string[];
  muscles: Partial<Record<MuscleId, (number | string)[]>>;
}

function view({ box, outline, hair, parts, muscles }: Stored): MapView {
  const out: MapView['muscles'] = {};
  for (const [id, refs] of Object.entries(muscles) as [MuscleId, (number | string)[]][])
    out[id] = refs.map((r) => (typeof r === 'number' ? parts[r] : r)).join('');
  const layers: Record<MapLayer, string> = { sil: outline, b: parts.join(''), hair };
  const body = MAP_LAYERS.map((k) => (layers[k] ? '<path class="mm-' + k + '" d="' + layers[k] + '"/>' : '')).join('');
  return { box, body, layers, muscles: out };
}

const STORED: { front: Stored; back: Stored } = {
${out.join('\n')}
};

export const MUSCLE_MAP: { front: MapView; back: MapView } = { front: view(STORED.front), back: view(STORED.back) };
`;
writeFileSync(join(__dirname, '..', 'src', 'content', 'muscleMap.ts'), file);
console.log(`Wrote the muscle map (${(file.length / 1024).toFixed(1)} KB).`);
