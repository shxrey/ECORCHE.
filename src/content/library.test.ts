/**
 * The library's tags (npm run test:unit): one entry per exercise, and each
 * tag that can be checked against the cards, the form demos or the set pills
 * agrees with them. docs/custom-routines.md, PR 2.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weekMusclesOf } from '@/lib/training/volume';
import { CATALOG_LIBRARY } from './catalog';
import { DEMO_TABLE } from './formDemos';
import { EQUIPMENT, LIBRARY, PATTERNS, type Equipment } from './library';
import { exercises } from './program';

const demosOf = (key: string) => (DEMO_TABLE[key] ?? []).map((demo) => demo.id).join(' + ');
const facts = (key: string) => {
  const { pattern, equipment, structure } = LIBRARY[key];
  return { pattern, equipment, structure };
};

test('tags every exercise in the program, and nothing else', () => {
  assert.deepEqual(
    Object.keys(LIBRARY).sort(),
    exercises.map((ex) => ex.key).sort(),
  );
});

test('36 lifts: the ten A/B twins share one, and nothing else does', () => {
  const lifts = new Map<string, string[]>();
  for (const ex of exercises) lifts.set(LIBRARY[ex.key].lift, [...(lifts.get(LIBRARY[ex.key].lift) ?? []), ex.key]);
  assert.equal(lifts.size, 36);
  assert.deepEqual(
    [...lifts].filter(([, keys]) => keys.length > 1).map(([lift, keys]) => `${lift}: ${keys.join(' ')}`),
    [
      'cable-incline-press: push-a1 push-b3',
      'bench-press: push-a2 push-b1',
      'incline-db-press: push-a3 push-b2',
      'flexion-row: pull-a3 pull-b2',
      'reverse-cable-crossover: pull-a5 pull-b5',
      'bayesian-curl: pull-a7 pull-b7',
      'back-squat: legs-a2 legs-b2',
      'leg-press: legs-a3 legs-b3',
      'leg-extension: legs-a5 legs-b5',
      'calf-routine: legs-a6 legs-b6',
    ],
  );
});

test('a lift is named after its form demo, and two exercises share a lift when they show the same demos', () => {
  for (const ex of exercises) {
    const demos = DEMO_TABLE[ex.key] ?? [];
    assert.ok(demos.length > 0, ex.key);
    if (demos.length === 1) assert.equal(LIBRARY[ex.key].lift, demos[0].id, ex.key);
    for (const other of exercises)
      assert.equal(LIBRARY[ex.key].lift === LIBRARY[other.key].lift, demosOf(ex.key) === demosOf(other.key), `${ex.key} ${other.key}`);
  }
  // The two with two demos are named after the whole.
  assert.equal(LIBRARY['pull-a1'].lift, 'pulldown-superset');
  assert.equal(demosOf('pull-a1'), 'wide-pulldown + close-grip-pulldown');
  assert.equal(LIBRARY['legs-a6'].lift, 'calf-routine');
  assert.equal(demosOf('legs-a6'), 'standing-calf-raise + seated-calf-raise');
});

test('twins share their pattern, equipment and structure', () => {
  for (const a of exercises)
    for (const b of exercises) if (LIBRARY[a.key].lift === LIBRARY[b.key].lift) assert.deepEqual(facts(a.key), facts(b.key), `${a.key} ${b.key}`);
});

test('only the exercises whose sets pill isn’t a plain number are structured', () => {
  for (const ex of exercises) assert.equal(LIBRARY[ex.key].structure === 'plain', /^\d+$/.test(ex.sets), `${ex.key} ${ex.sets}`);
  assert.deepEqual(
    exercises
      .filter((ex) => LIBRARY[ex.key].structure !== 'plain')
      .map((ex) => `${ex.key} ${LIBRARY[ex.key].structure} ${ex.sets} ${ex.setDots.map((dot) => dot.label).join('')}`),
    ['pull-a1 superset 3+1 1234', 'pull-a4 left-right 1/arm LR', 'legs-a6 two-part 2+2 1234', 'legs-b6 two-part 2+2 1234'],
  );
});

test('equipment agrees with the name wherever the name says', () => {
  const said: [RegExp, Equipment][] = [
    [/\bEZ-Bar\b/, 'ez-bar'],
    [/\bCable\b/, 'cable'],
    [/\bDumbbell\b/, 'dumbbell'],
    [/\bBarbell\b/, 'barbell'],
    [/\bMachine\b|\bPlate-Loaded\b/, 'machine'],
  ];
  let checked = 0;
  for (const ex of exercises) {
    const hit = said.find(([words]) => words.test(ex.name));
    if (!hit) continue;
    checked++;
    assert.equal(LIBRARY[ex.key].equipment, hit[1], ex.name);
  }
  // The other 10 (the rope extensions, leg raises, pulldown superset, hammer
  // curls, leg presses, leg extensions and calf routines) come from their
  // cues and demos.
  assert.equal(checked, 36);
});

test('every pattern and piece of equipment is used, and a pattern’s exercises in the protocol share their main muscle', () => {
  // Since Phase 2 the bigger library (src/content/catalog) shares these words.
  const used = [...exercises.map((ex) => LIBRARY[ex.key]), ...Object.values(CATALOG_LIBRARY)];
  assert.deepEqual(new Set(used.map((facts) => facts.pattern)), new Set(Object.keys(PATTERNS)));
  assert.deepEqual(new Set(used.map((facts) => facts.equipment)), new Set(Object.keys(EQUIPMENT)));
  const mainOf = new Map<string, string>();
  for (const ex of exercises) {
    const main = weekMusclesOf(ex)[0];
    assert.ok(main, `${ex.key} has a main muscle`);
    const pattern = LIBRARY[ex.key].pattern;
    assert.equal(mainOf.get(pattern) ?? main, main, `${ex.key} ${pattern}`);
    mainOf.set(pattern, main);
  }
});
