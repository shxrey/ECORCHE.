/**
 * The bigger exercise library's rules (npm run test:unit; ./build.ts says
 * them): IDs safe to file logs under, tags Week can count, words the picker
 * can rank by, prescriptions the routine accepts, and only checked citations.
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DEMO_TABLE } from '@/content/formDemos';
import { muscleOfRow, musclesOf } from '@/content/muscleUse';
import { isExerciseId, isOpenId, isSlotKey, MAX_EXERCISE_ID_LENGTH } from '@/lib/exerciseIds';
import { isReps, isRir, isSets } from '@/lib/routine/overrides';
import { MUSCLE_RULES, weekMusclesOf } from '@/lib/training/volume';
import { EQUIPMENT, LIBRARY, PATTERNS } from '../library';
import { exerciseByKey, exercises } from '../program';
import type { Exercise } from '../types';
import { MVIC_NOTE } from './build';
import { CITES } from './cites';
import { CATALOG_ENTRIES, CATALOG_EXERCISES, CATALOG_LIBRARY } from './index';

const TONES = new Set(Object.values(MUSCLE_RULES).flatMap((rule) => rule.tones));
const mainOf = (ex: Exercise) => weekMusclesOf(ex)[0];

describe('the exercise library beyond the protocol', () => {
  test('a famous lift per muscle: at least 160 entries, and the protocol’s 46 untouched', () => {
    assert.ok(CATALOG_ENTRIES.length >= 160, String(CATALOG_ENTRIES.length));
    assert.equal(exercises.length, 46);
    assert.deepEqual(Object.keys(LIBRARY).length, 46);
  });

  test('IDs are library slugs: unique, never the protocol’s keys or their shape, and need migration 0010', () => {
    const seen = new Set<string>();
    for (const { id } of CATALOG_ENTRIES) {
      assert.ok(!seen.has(id), `${id} twice`);
      seen.add(id);
      assert.ok(isExerciseId(id) && isOpenId(id), id);
      assert.ok(!isSlotKey(id), id);
      assert.ok(id.length <= MAX_EXERCISE_ID_LENGTH, id);
      assert.ok(!(id in exerciseByKey), id);
      assert.ok(!id.startsWith('u-'), id);
    }
  });

  test('names are unique across the protocol and the library', () => {
    const names = new Map<string, string>();
    for (const ex of [...exercises, ...CATALOG_EXERCISES]) {
      const name = ex.name.toLowerCase();
      if (exerciseByKey[ex.key] && names.has(name)) continue; // the protocol's A/B twins share a name
      assert.ok(!names.has(name), `${ex.name}: ${names.get(name)} and ${ex.key}`);
      names.set(name, ex.key);
    }
  });

  test('every tag counts toward exactly one of Week’s muscles, and the first is the main muscle', () => {
    for (const ex of CATALOG_EXERCISES) {
      assert.ok(mainOf(ex), `${ex.key} has a main muscle`);
      assert.ok(ex.tags.length >= 1 && ex.tags.length <= 4, ex.key);
      for (const tag of ex.tags) {
        assert.ok(TONES.has(tag.tone), `${ex.key} ${tag.tone}`);
        assert.equal(weekMusclesOf({ ...ex, tags: [tag] }).length, 1, `${ex.key} ${tag.label}`);
        if (tag.tone === 'delt') assert.match(tag.label, /Front|Side/, ex.key);
      }
    }
  });

  test('activation bars use Week’s colours, light the main muscle, and say they’re illustrative', () => {
    for (const ex of CATALOG_EXERCISES) {
      const rows = ex.blocks.flatMap((b) => b.items).flatMap((item) => (item.kind === 'activation' ? item.rows : []));
      assert.ok(rows.length >= 1, ex.key);
      for (const row of rows) {
        assert.ok(TONES.has(row.tone), `${ex.key} ${row.label}`);
        assert.ok(Number.isInteger(row.pct) && row.pct > 0 && row.pct <= 100, `${ex.key} ${row.label}`);
        assert.equal(row.scale, String(row.pct / 100));
        muscleOfRow(row);
      }
      // The main muscle's colour has a bar: the map lights what the card says.
      assert.ok(rows.some((row) => row.tone === ex.tags[0].tone), `${ex.key} lights ${ex.tags[0].label}`);
      assert.ok(musclesOf(ex).length >= 1, ex.key);
      const notes = ex.blocks.flatMap((b) => b.items).filter((item) => item.kind === 'sourceNote').map((item) => item.html);
      assert.ok(notes.includes(MVIC_NOTE), ex.key);
    }
  });

  test('patterns and equipment come from the library’s words, and every exercise is one plain movement', () => {
    for (const [id, facts] of Object.entries(CATALOG_LIBRARY)) {
      assert.ok(facts.pattern in PATTERNS, `${id} ${facts.pattern}`);
      assert.ok(facts.equipment in EQUIPMENT, `${id} ${facts.equipment}`);
      assert.equal(facts.structure, 'plain', id);
      assert.equal(facts.lift, id);
    }
  });

  test('equipment agrees with the name wherever the name says', () => {
    const said: [RegExp, string][] = [
      [/\bEZ-Bar\b/, 'ez-bar'],
      [/\bSmith\b/, 'smith'],
      [/\bTrap Bar\b/, 'trap-bar'],
      [/\bKettlebell\b/, 'kettlebell'],
      [/\bCable\b/, 'cable'],
      [/\bDumbbell\b/, 'dumbbell'],
      [/\bBarbell\b/, 'barbell'],
      [/\bMachine\b/, 'machine'],
    ];
    for (const ex of CATALOG_EXERCISES) {
      const hit = said.find(([words]) => words.test(ex.name));
      if (hit) assert.equal(CATALOG_LIBRARY[ex.key].equipment, hit[1], ex.name);
    }
  });

  test('prescriptions are ones the day editor accepts', () => {
    for (const ex of CATALOG_EXERCISES) {
      assert.ok(isSets(Number(ex.sets)), `${ex.key} ${ex.sets}`);
      assert.equal(ex.setDots.length, Number(ex.sets), ex.key);
      assert.ok(isReps(ex.reps), `${ex.key} ${ex.reps}`);
      assert.ok(isRir(ex.rir), `${ex.key} ${ex.rir}`);
    }
  });

  test('cues and science are there and plain: no markup, no study named outside the checked list', () => {
    for (const entry of CATALOG_ENTRIES) {
      assert.ok(entry.cues.length >= 60, `${entry.id} cues`);
      assert.ok(entry.science.length >= 30, `${entry.id} science`);
      for (const text of [entry.cues, entry.science, entry.name]) assert.doesNotMatch(text, /[<>]/, entry.id);
      // A year in parentheses means a study: those go through `cite`, from CITES.
      assert.doesNotMatch(entry.science, /\(\d{4}\)|et al|\bdoi\b/i, entry.id);
      for (const id of entry.cite ?? []) assert.ok(id in CITES, `${entry.id} ${id}`);
    }
  });

  test('every citation is a full record with a link, and every one added for the library is used', () => {
    const used = new Set(CATALOG_ENTRIES.flatMap((entry) => entry.cite ?? []));
    for (const [id, cite] of Object.entries(CITES)) {
      assert.match(cite.short, /\(\d{4}\)/, id);
      assert.match(cite.href, /^https:\/\//, id);
      assert.ok(cite.finding.length > 20, id);
    }
    for (const id of ['contreras2015', 'plotkin2023', 'kubo2019', 'gullett2009', 'escamilla2002', 'schoenfeld2015', 'mcallister2014', 'bourne2017', 'youdas2010', 'lehman2005', 'solstad2020', 'wakahara2012', 'escamilla2006', 'ekstrom2003', 'fenwick2009'])
      assert.ok(used.has(id as keyof typeof CITES), id);
  });

  test('enough real choice for every muscle Week counts', () => {
    const count = new Map<string, Set<string>>();
    const all = [...exercises.map((ex) => [ex, LIBRARY[ex.key].lift] as const), ...CATALOG_EXERCISES.map((ex) => [ex, ex.key] as const)];
    for (const [ex, lift] of all) {
      const main = mainOf(ex);
      count.set(main, (count.get(main) ?? new Set()).add(lift));
    }
    const at = (muscle: string) => count.get(muscle)?.size ?? 0;
    for (const muscle of ['chest', 'back', 'biceps', 'triceps', 'quads']) assert.ok(at(muscle) >= 20, `${muscle}: ${at(muscle)}`);
    assert.ok(at('front delts') + at('lateral delts') + at('rear delts') >= 20, 'delts');
    for (const muscle of ['hamstrings', 'glutes']) assert.ok(at(muscle) >= 15, `${muscle}: ${at(muscle)}`);
    for (const muscle of ['upper traps', 'forearms', 'calves', 'abs / core']) assert.ok(at(muscle) >= 5, `${muscle}: ${at(muscle)}`);
  });

  test('a library exercise’s form demo is a published one or a draft of its own', () => {
    for (const ex of CATALOG_EXERCISES)
      for (const demo of DEMO_TABLE[ex.key] ?? []) assert.ok(demo.id === ex.key || demo.checked, `${ex.key} shows ${demo.id}`);
  });
});
