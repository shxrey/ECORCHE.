import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Group, Mesh, type BufferGeometry } from 'three';
import { ALL_DEMOS } from '@/content/formDemos/all';
import { GROUP_3D, IN_3D } from '@/content/formDemos/three';
import { Kit } from './gear';
import { loadLift } from './lifts';
import { inTheRound } from './settle';
import { Sharpness } from './sharpness';
import { Stage } from './stage';

/** What the 3D stage takes, keeps and gives back, as far as it goes without a graphics card (e2e/form-demo-3d.spec.ts has the rest). */

describe('opening a stage', () => {
  const on = { onStep() {}, onView() {}, onHeld() {}, onLost() {} };
  const open = (id: string, wanted: () => boolean) => Stage.open({} as HTMLElement, { ...ALL_DEMOS[0], id }, on, wanted);

  test('loads nothing more once it isn’t wanted', async () => {
    // (loading this lift would fail: there's none by that name)
    await assert.rejects(open('no-such-lift', () => true), /no 3D set/);
    assert.equal(await open('no-such-lift', () => false), null);
    // closed while its lift was on the way: it isn't asked again after the mannequin, which it never got to
    let asked = 0;
    assert.equal(await open('back-squat', () => ++asked < 2), null);
    assert.equal(asked, 2);
  });
});

describe('how sharp it’s drawn', () => {
  /** This many frames, this far apart, with this much of each the processor's; true if any made it coarser. */
  const run = (s: Sharpness, frames: number, ms: number, work = 2) =>
    Array.from({ length: frames }, () => {
      s.worked(work);
      return s.frame(ms);
    }).some(Boolean);

  test('is as the screen is, up to twice the page’s pixels', () => {
    const s = new Sharpness();
    assert.deepEqual([3, 1, 1.5, 2, 0].map((d) => s.fit(d)), [2, 1, 1.5, 2, 1]);
    assert.equal(run(s, 200, 16), false);
  });

  test('goes down a step at a time on a chip that can’t keep up, and stays down when the stage is resized', () => {
    const s = new Sharpness();
    s.fit(3);
    const steps: number[] = [];
    for (let i = 0; i < 8; i++) if (run(s, 45, 30)) steps.push(s.now);
    assert.deepEqual(steps.map((x) => Math.round(x * 100) / 100), [1.6, 1.28, 1.02, 1]);
    // the phone is turned on its side
    assert.equal(s.fit(3), 1);
  });

  test('stays when it’s the processor that’s behind, which one long pause doesn’t count as', () => {
    const behind = new Sharpness();
    behind.fit(2);
    assert.equal(run(behind, 200, 30, 20), false);

    const paused = new Sharpness();
    paused.fit(2);
    run(paused, 20, 30);
    run(paused, 1, 3000, 2900);
    assert.equal(run(paused, 25, 30), true);
  });
});

describe('the equipment’s shapes', () => {
  const shapes = (kit: Kit) => kit['shapes'] as Set<BufferGeometry>;
  const drawn = (set: Group) => {
    const all = new Set<BufferGeometry>();
    set.traverse((o) => o instanceof Mesh && all.add(o.geometry));
    return all;
  };

  test('are kept for as long as they’re drawn, and only those, in a lift of every group', async () => {
    const groups = new Map(ALL_DEMOS.filter((d) => IN_3D.has(d.id)).map((d) => [GROUP_3D.get(d.id), d]));
    for (const flat of groups.values()) {
      const lift = await loadLift(flat.id);
      const [kit, set] = [new Kit(), new Group()];
      const low = inTheRound(flat, lift).pose(0, 'right', 'pause');
      lift.build(kit, set, low).update(low);
      const [kept, seen] = [shapes(kit), drawn(set)];
      assert.deepEqual([[...seen].filter((g) => !kept.has(g)).length, [...kept].filter((g) => !seen.has(g)).length], [0, 0], flat.id);
      kit.dispose();
    }
  });

  test('are all thrown away at the end, a pad’s stitches too', () => {
    const [kit, set] = [new Kit(), new Group()];
    kit.padAt([0, 40, 0], 60, 30, 6, set);
    const left = drawn(set);
    for (const g of [...left]) g.addEventListener('dispose', () => left.delete(g));
    kit.dispose();
    assert.equal(left.size, 0);
  });
});
