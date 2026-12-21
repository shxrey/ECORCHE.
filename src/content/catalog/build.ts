/**
 * How the exercise library beyond the protocol is written (Phase 2,
 * docs/custom-routines.md): each muscle's file lists its exercises as
 * CatalogEntry objects, and catalogExercise turns one into the same Exercise
 * shape program.ts's cards have, so every part of the app draws it alike.
 *
 * Rules for an entry (checked by catalog.test.ts):
 * - its ID is a library slug (src/lib/exerciseIds.ts), never one of the
 *   protocol's keys or their shape, and never reused: logs are filed under it;
 * - its first tag is the muscle it's mainly for, and every tag counts toward
 *   one of Week's muscles (MUSCLE_RULES), so the picker can group it and Week
 *   can count it;
 * - its activation bars are illustrative % of MVIC, like the protocol's, and
 *   the card says so;
 * - a citation is only one of CITES (./cites.ts): studies checked against
 *   their journal's record. No study means no citation, never a guess.
 */
import type { Equipment, LibraryEntry, Pattern } from '../library';
import type { ActivationRow, BlockItem, Exercise, SetDot } from '../types';
import { CITES, type CiteId } from './cites';

/** One of Week's muscle colours (src/lib/training/volume.ts). */
export type Tone =
  | 'chest'
  | 'delt'
  | 'reardelt'
  | 'lat'
  | 'midback'
  | 'bicep'
  | 'tri'
  | 'trap'
  | 'forearm'
  | 'quad'
  | 'ham'
  | 'glute'
  | 'calf'
  | 'core';

export interface CatalogEntry {
  /** Its exercise ID: logs, notes and history are filed under it. Never rename. */
  id: string;
  name: string;
  /** The grey words after the name, e.g. "(or Bodyweight)". */
  suffix?: string;
  /** [colour, label]; the first is the muscle it's mainly for. A delt's label says Front or Side. */
  tags: readonly (readonly [Tone, string])[];
  pattern: Pattern;
  equipment: Equipment;
  /** [sets, reps, RIR] it starts with in a day; the lifter can change them. Default 3 × 8-12 at 1-2 RIR. */
  rx?: readonly [number, string, string];
  /** How to do it: a few plain sentences. */
  cues: string;
  /** Activation bars: [label, colour, % of MVIC]. Illustrative, like the protocol's. */
  act: readonly (readonly [string, Tone, number])[];
  /** Why it works or what it's for. */
  science: string;
  cite?: readonly CiteId[];
}

const DEFAULT_RX = [3, '8-12', '1-2'] as const;

const dots = (n: number): SetDot[] => Array.from({ length: n }, (_, i) => ({ idx: String(i + 1), label: String(i + 1) }));

/** The intensity line under the cues, in the protocol's words. */
function intensity(rir: string): BlockItem {
  if (rir === 'FAILURE') return { kind: 'intensity', level: 'failure', html: 'Intensity: Absolute Failure — 0 RIR' };
  const level = rir.startsWith('0') ? 'rir1' : 'rir2';
  return { kind: 'intensity', level, html: `Intensity: ${rir} RIR` };
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** "0.82" for 82%, as the protocol writes its bars. */
const scale = (pct: number) => String(pct / 100);

/** Second and third bars of one colour get the protocol's hue shifts, so they read apart. */
function bars(act: CatalogEntry['act']): ActivationRow[] {
  const seen = new Map<string, number>();
  return act.map(([label, tone, pct]) => {
    const n = seen.get(tone) ?? 0;
    seen.set(tone, n + 1);
    return { label, tone, pct, scale: scale(pct), filter: n === 0 ? null : `hue-rotate(${n === 1 ? -15 : 15}deg)` };
  });
}

export const MVIC_NOTE =
  'Illustrative % of MVIC: estimates directionally consistent with EMG work on this movement pattern, not measurements of this exact variation.';

/** The card for one library exercise, as program.ts writes the protocol's. */
export function catalogExercise(entry: CatalogEntry): Exercise {
  const [sets, reps, rir] = entry.rx ?? DEFAULT_RX;
  const cite = entry.cite?.length ? [{ kind: 'cite' as const, html: escape(entry.cite.map((id) => CITES[id].short).join('; ')) }] : [];
  return {
    key: entry.id,
    number: 1,
    name: entry.name,
    nameSuffix: entry.suffix ? { text: entry.suffix, tone: 'muted' } : null,
    tags: entry.tags.map(([tone, label]) => ({ tone, label })),
    sets: String(sets),
    reps,
    rir,
    pillVariant: rir === 'FAILURE' ? 'danger' : null,
    setDots: dots(sets),
    blocks: [
      { heading: 'Execution Cues', items: [{ kind: 'text', html: escape(entry.cues) }, intensity(rir)] },
      {
        heading: 'Muscle Activation',
        items: [
          { kind: 'activation', rows: bars(entry.act) },
          { kind: 'sourceNote', html: escape(entry.science) },
          { kind: 'sourceNote', html: MVIC_NOTE },
          ...cite,
        ],
      },
    ],
  };
}

/** Its library facts: one plain movement, its own lift. */
export const catalogFacts = (entry: CatalogEntry): LibraryEntry => ({
  lift: entry.id,
  pattern: entry.pattern,
  equipment: entry.equipment,
  structure: 'plain',
});
