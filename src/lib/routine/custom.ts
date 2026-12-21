/**
 * Exercises a lifter makes themselves (docs/custom-routines.md, "Phase 2:
 * Your own exercises"). Each has a name, the Week muscles it trains (its
 * first is its main muscle, as a card's first tag is), its equipment and
 * optional cues. Its ID is "u-" and 8 letters or digits (src/lib/exerciseIds.ts),
 * so its logs, notes and history are filed under it like any exercise's.
 *
 * They're never deleted, only archived: an archived one keeps its history
 * and stays in any day that holds it, but the picker leaves it out.
 *
 * Saved in localStorage (hb_custom_exercises_v1), in backups and in the
 * account (custom_exercises, migration 0010) as
 * {"v": 1, "items": {"u-7k2m9x4q": {"v": 1, "name": …}}}. Reading it is
 * strict, as with the routine:
 * - a definition this version understands is used;
 * - one saved by a newer version (a higher `v`) is kept exactly as it was,
 *   and neither shown nor editable here;
 * - anything else (no name, an unknown muscle, cues too long) is dropped.
 */
import { EQUIPMENT } from '@/content/library';
import type { Exercise, MuscleTag, SetDot } from '@/content/types';
import { isOwnId } from '@/lib/exerciseIds';

/** Equipment an own exercise can say it uses: the library's, or something else. */
export const CUSTOM_EQUIPMENT = { ...EQUIPMENT, other: 'Other' } as const;
export type CustomEquipment = keyof typeof CUSTOM_EQUIPMENT;

/**
 * Week's 14 muscles (MUSCLE_RULES in lib/training/volume.ts), each as the tag
 * a card shows for it. Week counts an exercise toward a muscle by its tags,
 * so these are written to be counted exactly once: "Front Delt" toward front
 * delts, "Side Delt" toward lateral delts.
 */
export const MUSCLE_TAGS = {
  chest: { tone: 'chest', label: 'Chest' },
  'front delts': { tone: 'delt', label: 'Front Delt' },
  'lateral delts': { tone: 'delt', label: 'Side Delt' },
  'rear delts': { tone: 'reardelt', label: 'Rear Delt' },
  back: { tone: 'lat', label: 'Back' },
  biceps: { tone: 'bicep', label: 'Biceps' },
  triceps: { tone: 'tri', label: 'Triceps' },
  'upper traps': { tone: 'trap', label: 'Upper Traps' },
  forearms: { tone: 'forearm', label: 'Forearms' },
  quads: { tone: 'quad', label: 'Quads' },
  hamstrings: { tone: 'ham', label: 'Hamstrings' },
  glutes: { tone: 'glute', label: 'Glutes' },
  calves: { tone: 'calf', label: 'Calves' },
  'abs / core': { tone: 'core', label: 'Abs / Core' },
} as const satisfies Record<string, MuscleTag>;
export type WeekMuscle = keyof typeof MUSCLE_TAGS;
export const WEEK_MUSCLE_IDS = Object.keys(MUSCLE_TAGS) as WeekMuscle[];

export const NAME_MAX = 60;
export const CUES_MAX = 500;
export const MUSCLES_MAX = 4;

/** One exercise the lifter made. */
export interface CustomExerciseDef {
  v: 1;
  name: string;
  /** 1–4 of Week's muscles, the main one first. */
  muscles: WeekMuscle[];
  equipment: CustomEquipment;
  /** How the lifter does it, in their own words (plain text). */
  cues?: string;
  /** Left out of the picker; its history and any day holding it stay. */
  archived?: true;
}

/** Every exercise the lifter made, by ID. */
export interface CustomExercises {
  v: 1;
  items: Readonly<Record<string, CustomExerciseDef>>;
  /** Saved by a newer version of the app, exactly as saved: never shown, edited or overwritten here. */
  newer?: Readonly<Record<string, unknown>>;
}

/** Nobody has made one. */
export const NO_CUSTOM: CustomExercises = Object.freeze({ v: 1, items: Object.freeze({}) }) as CustomExercises;

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const FIELDS = new Set(['v', 'name', 'muscles', 'equipment', 'cues', 'archived']);

/** Spaces tidied: no runs of spaces, nothing at either end. */
export const tidyName = (name: string) => name.replace(/\s+/g, ' ').trim();

export type DefCheck = { kind: 'def'; def: CustomExerciseDef } | { kind: 'newer' } | { kind: 'bad' };

/** Reads one saved definition. */
export function checkDef(raw: unknown): DefCheck {
  if (!isRecord(raw)) return { kind: 'bad' };
  if (typeof raw.v === 'number' && Number.isInteger(raw.v) && raw.v > 1) return { kind: 'newer' };
  if (raw.v !== 1 || Object.keys(raw).some((k) => !FIELDS.has(k))) return { kind: 'bad' };
  const { name, muscles, equipment, cues, archived } = raw;
  if (typeof name !== 'string' || name !== tidyName(name) || !name || name.length > NAME_MAX) return { kind: 'bad' };
  if (!Array.isArray(muscles) || muscles.length < 1 || muscles.length > MUSCLES_MAX) return { kind: 'bad' };
  if (!muscles.every((m) => typeof m === 'string' && has(MUSCLE_TAGS, m)) || new Set(muscles).size !== muscles.length) return { kind: 'bad' };
  if (typeof equipment !== 'string' || !has(CUSTOM_EQUIPMENT, equipment)) return { kind: 'bad' };
  if (cues !== undefined && (typeof cues !== 'string' || !cues.trim() || cues.length > CUES_MAX)) return { kind: 'bad' };
  if (archived !== undefined && archived !== true) return { kind: 'bad' };
  const def: CustomExerciseDef = { v: 1, name, muscles: muscles as WeekMuscle[], equipment: equipment as CustomEquipment };
  if (cues !== undefined) def.cues = cues;
  if (archived) def.archived = true;
  return { kind: 'def', def };
}

/**
 * Reads saved own exercises (hb_custom_exercises_v1, or a backup's
 * `customExercises`). null when it isn't that at all; `dropped` lists the IDs
 * left out as malformed (and keys that aren't own IDs).
 */
export function readCustom(raw: unknown): { custom: CustomExercises; dropped: string[] } | null {
  if (!isRecord(raw) || raw.v !== 1 || !isRecord(raw.items)) return null;
  const items: Record<string, CustomExerciseDef> = {};
  const newer: Record<string, unknown> = {};
  const dropped: string[] = [];
  for (const [id, value] of Object.entries(raw.items)) {
    const check = isOwnId(id) ? checkDef(value) : { kind: 'bad' as const };
    if (check.kind === 'def') items[id] = check.def;
    else if (check.kind === 'newer') newer[id] = value;
    else dropped.push(id);
  }
  return { custom: Object.keys(newer).length ? { v: 1, items, newer } : { v: 1, items }, dropped };
}

/** As it's saved: newer versions' definitions exactly as they came. */
export function savedCustom(custom: CustomExercises): { v: 1; items: Record<string, unknown> } {
  return { v: 1, items: { ...custom.newer, ...custom.items } };
}

/** The own exercises in a state sync hands back, checked again. Anything else, or none (another account's blank start), is none. */
export function customFromState(value: unknown): CustomExercises {
  if (!isRecord(value) || value.v !== 1 || !isRecord(value.items)) return NO_CUSTOM;
  return readCustom(savedCustom(value as unknown as CustomExercises))?.custom ?? NO_CUSTOM;
}

/** Both sets of own exercises, `b` winning where they share an ID (a backup's import: nothing is ever taken away). */
export function mergeCustom(a: CustomExercises, b: CustomExercises): CustomExercises {
  const items = { ...a.items, ...b.items };
  const newer: Record<string, unknown> = { ...a.newer, ...b.newer };
  for (const id of Object.keys(b.items)) delete newer[id];
  for (const id of Object.keys(b.newer ?? {})) delete items[id];
  return Object.keys(newer).length ? { v: 1, items, newer } : { v: 1, items };
}

// ---------- the form ----------

export interface CustomExerciseInput {
  name: string;
  muscles: readonly string[];
  equipment: string;
  cues?: string;
}

/** What's wrong with a form's answers, in words for the form; or the definition they make. */
export function defFromInput(input: CustomExerciseInput, archived = false): { ok: true; def: CustomExerciseDef } | { ok: false; problem: string } {
  const name = tidyName(input.name);
  if (!name) return { ok: false, problem: 'Give it a name.' };
  if (name.length > NAME_MAX) return { ok: false, problem: `Keep the name to ${NAME_MAX} characters.` };
  if (!input.muscles.length) return { ok: false, problem: 'Pick at least one muscle it trains.' };
  if (input.muscles.length > MUSCLES_MAX) return { ok: false, problem: `Pick at most ${MUSCLES_MAX} muscles.` };
  const cues = (input.cues ?? '').trim();
  if (cues.length > CUES_MAX) return { ok: false, problem: `Keep the cues to ${CUES_MAX} characters.` };
  const raw = { v: 1, name, muscles: [...input.muscles], equipment: input.equipment, ...(cues && { cues }), ...(archived && { archived: true }) };
  const check = checkDef(raw);
  return check.kind === 'def' ? { ok: true, def: check.def } : { ok: false, problem: 'Pick the muscles and equipment from the lists.' };
}

// ---------- as an exercise ----------

/** Text the lifter typed, made safe to show as HTML (the cards draw their words as HTML). */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** An own exercise starts at 3 × 8-12, 1-2 RIR: inside every rule the routine checks (overrides.ts). */
export const OWN_PRESCRIPTION = { sets: 3, reps: '8-12', rir: '1-2' } as const;

const dots = (n: number): SetDot[] => Array.from({ length: n }, (_, i) => ({ idx: String(i + 1), label: String(i + 1) }));

const listOf = (labels: string[]) => (labels.length < 2 ? labels.join('') : `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}`);

/**
 * An own exercise as the cards draw it: the lifter's name and muscles, its
 * starting prescription and its cues. It has no measured activation, so its
 * Form & science shows its muscles on the figure instead (FormDemoOrMap).
 */
export function customExercise(id: string, def: CustomExerciseDef): Exercise {
  const tags = def.muscles.map((m) => ({ ...MUSCLE_TAGS[m] }));
  const cues = def.cues
    ? escapeHtml(def.cues).replace(/\r?\n/g, '<br>')
    : 'No cues yet. Add your own on You, under Your exercises.';
  return {
    key: id,
    number: 1,
    name: def.name,
    nameSuffix: null,
    tags,
    sets: String(OWN_PRESCRIPTION.sets),
    reps: OWN_PRESCRIPTION.reps,
    rir: OWN_PRESCRIPTION.rir,
    pillVariant: null,
    setDots: dots(OWN_PRESCRIPTION.sets),
    blocks: [
      { heading: 'Your Cues', items: [{ kind: 'text', html: cues }] },
      {
        heading: 'Muscles',
        items: [
          {
            kind: 'sourceNote',
            html: `Your own exercise, so there are no measured activation numbers. Week counts its sets toward ${escapeHtml(listOf(tags.map((t) => t.label)))}.`,
          },
        ],
      },
    ],
  };
}
