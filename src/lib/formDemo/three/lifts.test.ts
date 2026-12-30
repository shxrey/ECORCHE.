import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { ALL_DEMOS } from '@/content/formDemos/all';
import { IN_3D } from '@/content/formDemos/three';
import { SIDES, type Pose } from '../body';
import { phaseAt, progressOf, repLength, tempoOf, type Demo } from '../demo';
import { across, angleAt, angleBetween, cross, dist, dot, madd, neg, norm, rot, sub, type V3 } from '../math';
import { Hud } from './hud';
import { arcAngle, type Lift3D } from './lift';
import { loadLift } from './lifts';
import { loadFigure } from './mannequin';
import { overlayOf, presetsOf, rigOf } from './plan';
import { inTheRound } from './settle';
import { openHands } from './skeleton';
import { Workshop } from './touch';
import { TRIALS } from '../../../../scripts/form-demo-3d/groundwork';

/**
 * What has to hold for every lift in 3D, checked on all of them without
 * drawing anything: hands are round what they hold, nothing goes through the
 * body, arms and legs don't spin, and the overlay's badges don't bunch up. A
 * new lift gets all of it by being on the list (src/content/formDemos/three.ts).
 */

const lifts: { demo: Demo; lift: Lift3D }[] = [];
before(async () => {
  for (const id of IN_3D) {
    const lift = await loadLift(id);
    lifts.push({ demo: inTheRound(ALL_DEMOS.find((d) => d.id === id)!, lift), lift });
  }
});

/* ---------- hands, body and equipment ---------- */

/** Moments through the rep, in the right form and in each mistake. */
const moments = (d: Demo, n: number): { mode: string; at: string; P: Pose }[] =>
  ['right', ...d.mistakes.map((m) => m.id)].flatMap((mode) =>
    Array.from({ length: n }, (_, i) => {
      const t = tempoOf(d, mode);
      const ph = phaseAt((i / n) * repLength(t), t);
      return { mode, at: `${d.id}, ${mode}, ${Math.round((i / n) * 100)}% through`, P: d.pose(progressOf(ph), mode, ph.k) };
    }),
  );

/**
 * How deep a thing may go into the body, cm. Hard things press the skin in a
 * little; a pad gives under it, and more in a mistake that throws the lifter
 * about. (The mannequin's own skin never dents.)
 */
const hard = 2;
const soft = { right: 4, wrong: 7 };
/** where it may be deeper: flesh gives way round a bar in the crook of the elbows */
const DEEPER: Record<string, number> = { 'zercher-squat': 3.4 };
/** how far anything may be under the floor, cm (toes press in a little) */
const sunk = 1;

describe('every 3D lift’s hands, body and equipment', () => {
  // the review page's test set-ups too: they're what the later lifts are built from
  const all = () => [...lifts.map((l) => ({ ...l, trial: false })), ...TRIALS.map(({ demo, lift }) => ({ demo: inTheRound(demo, lift), lift, trial: true }))];

  test('meet as they should: hands round what they hold or flat on what they’re on, nothing through the body', async () => {
    for (const { demo, lift, trial } of all()) {
      const shop = new Workshop(demo, lift, await loadFigure(openHands(lift.grip)));
      for (const { mode, at, P } of moments(demo, 6)) {
        const { empty, under, fists, deep, floor } = shop.meet(P);
        for (const e of empty) assert.fail(`${at}: the ${e.side} hand is closed round nothing (the nearest bar is ${e.off.toFixed(1)} cm away, turned ${e.turned.toFixed(0)}°)`);
        for (const u of under) assert.ok(Math.abs(u.gap) < 0.8, `${at}: the ${u.side} palm is ${u.gap.toFixed(1)} cm off what it's on`);
        for (const f of fists) assert.ok(f.by < hard, `${at}: the ${f.side} fist is ${f.by.toFixed(1)} cm into the ${Workshop.near(P, f.at)}`);
        for (const [what, d] of Object.entries(deep)) {
          const most = what === 'pad' ? soft[mode === 'right' ? 'right' : 'wrong'] : (DEEPER[`${demo.id}, ${mode}`] ?? DEEPER[demo.id] ?? (trial ? hard + 1.2 : hard));
          assert.ok(d.by < most, `${at}: ${what} goes ${d.by.toFixed(1)} cm into the ${Workshop.near(P, d.at)}`);
        }
        // (a test set-up only borrows a movement: the lift it's for settles its feet and knees)
        if (trial) continue;
        assert.ok(floor.body < sunk, `${at}: the body is ${floor.body.toFixed(1)} cm under the floor`);
        assert.ok(floor.gear < sunk, `${at}: the equipment is ${floor.gear.toFixed(1)} cm under the floor`);
      }
      shop.dispose();
    }
  });

  test('leave what stands on the floor where it is, all through the rep', async () => {
    let compared = 0;
    for (const { demo, lift } of lifts) {
      const shop = new Workshop(demo, lift, await loadFigure(openHands(lift.grip)));
      for (const mode of ['right', ...demo.mistakes.map((m) => m.id)]) {
        const at = moments(demo, 12).filter((m) => m.mode === mode).map(({ P }) => shop.grounded(P));
        at[0].forEach((first, i) => {
          if (!first || at.some((pieces) => !pieces[i])) return;
          compared++;
          // (a wheel or a ball goes along it: the next test sees that it rolls)
          const by = Math.max(...at.map((pieces) => dist(pieces[i]!, lift.rolls ? [pieces[i]![0], first[1], first[2]] : first)));
          assert.ok(by < 0.2, `${demo.id}, ${mode}: what's on the floor at ${first.map((v) => v.toFixed(0))} slides ${by.toFixed(1)} cm`);
        });
      }
      shop.dispose();
    }
    assert.ok(compared > 2000, `only ${compared} compared`);
  });

  test('roll what rolls along the floor: it turns as far as it goes, never sliding', async () => {
    const rolling = lifts.filter(({ lift }) => lift.rolls);
    assert.ok(rolling.length >= 2);
    for (const { demo, lift } of rolling) {
      const shop = new Workshop(demo, lift, await loadFigure(openHands(lift.grip)));
      for (const mode of ['right', ...demo.mistakes.map((m) => m.id)]) {
        const at = moments(demo, 12).filter((m) => m.mode === mode).map(({ P }) => shop.turning(P));
        assert.ok(at[0].length > 0, demo.id);
        at[0].forEach((first, i) => {
          assert.ok(Math.max(...at.map((all) => Math.abs(all[i].x - first.x))) > 10, `${demo.id}, ${mode}: it stays where it is`);
          for (const all of at) {
            const { x, y, turn } = all[i];
            assert.ok(Math.abs(y - first.y) < 0.01 && Math.abs(x - first.x + y * (turn - first.turn)) < 0.1, `${demo.id}, ${mode}: it slides at ${x.toFixed(0)} cm`);
          }
        });
      }
      shop.dispose();
    }
  });

  test('face both palms the same way when the arms do the same thing', () => {
    const mirror = ([x, y, z]: V3): V3 => [x, y, -z];
    let compared = 0;
    for (const { demo } of lifts)
      for (const { at, P } of moments(demo, 6)) {
        const { R, L } = P.arms;
        if ((['s', 'e', 'w', 'h'] as const).some((j) => dist(R[j], mirror(L[j])) > 0.5)) continue;
        compared++;
        const off = angleBetween(R.palm, mirror(L.palm));
        assert.ok(off < 5, `${at}: the left palm is turned ${off.toFixed(0)}° from the right one`);
      }
    assert.ok(compared > 1000, `only ${compared} compared`);
  });

  test('bend their knees as much as the flat drawing, whatever moved to suit the 3D body', () => {
    /** the drawing drops the hips back in one frame after the kick, and the knees with them: here they settle on the way down */
    const SETTLES: Record<string, number> = { 'leg-extension swing': 12 };
    for (const { demo } of lifts) {
      const flat = ALL_DEMOS.find((d) => d.id === demo.id)!;
      const knees = (d: Demo) => moments(d, 12).map(({ mode, at, P }) => ({ mode, at, bend: SIDES.map((s) => angleAt(P.legs[s].hip, P.legs[s].knee, P.legs[s].ankle)) }));
      const was = knees(flat);
      knees(demo).forEach(({ mode, at, bend }, i) => {
        for (const k of [0, 1]) assert.ok(Math.abs(bend[k] - was[i].bend[k]) < (SETTLES[`${demo.id} ${mode}`] ?? 1), `${demo.id} ${mode} ${at}: knee at ${bend[k].toFixed(1)}°, ${was[i].bend[k].toFixed(1)}° in the drawing`);
      });
    }
  });

  test('move without a jump: however fast a pull, every joint speeds up into it', () => {
    for (const { demo } of lifts)
      for (const mode of ['right', ...demo.mistakes.map((m) => m.id)]) {
        const t = tempoOf(demo, mode);
        const frames = Math.round(repLength(t) * 60);
        const joints = (i: number): Record<string, V3> => {
          const ph = phaseAt(((i + frames) / 60) % repLength(t), t);
          const { hip, neck, head, arms: A, legs: L } = demo.pose(progressOf(ph), mode, ph.k);
          return { hips: hip, neck, head, 'right elbow': A.R.e, 'left elbow': A.L.e, 'right hand': A.R.h, 'left hand': A.L.h, 'right knee': L.R.knee, 'left knee': L.L.knee };
        };
        // (on into the next rep, which starts where this one ends)
        let [before, was] = [joints(0), joints(1)];
        for (let i = 2; i <= frames + 2; i++) {
          const now = joints(i);
          for (const [what, p] of Object.entries(now)) {
            const by = dist(sub(p, was[what]), sub(was[what], before[what]));
            assert.ok(by < 6, `${demo.id}, ${mode}: the ${what} jumps ${by.toFixed(1)} cm at ${(i / 60).toFixed(2)} s`);
          }
          [before, was] = [was, now];
        }
      }
  });

  test('have their feet on the right way up, and arms and legs that don’t spin as they straighten', () => {
    for (const { demo } of all())
      for (const mode of ['right', ...demo.mistakes.map((m) => m.id)]) {
        const t = tempoOf(demo, mode);
        const frames = Math.round(repLength(t) * 60);
        let was: Pose | null = null;
        for (let i = 0; i < frames; i++) {
          const ph = phaseAt(i / 60, t);
          const P = demo.pose(progressOf(ph), mode, ph.k);
          for (const s of SIDES) {
            const [A, L] = [P.arms[s], P.legs[s]];
            const thigh = norm(sub(L.hip, L.knee));
            const back = dot(cross(L.dir, L.up), norm(cross(L.ant, thigh)));
            assert.ok(back > -0.3, `${demo.id}, ${mode}: the ${s} foot is on upside down`);
            if (was) {
              const [B, K] = [was.arms[s], was.legs[s]];
              const arm = rolled(norm(sub(B.e, B.s)), B.ant, norm(sub(A.e, A.s)), A.ant);
              const leg = rolled(norm(sub(K.knee, K.hip)), K.ant, neg(thigh), L.ant);
              assert.ok(arm < 10 && leg < 10, `${demo.id}, ${mode}: the ${s} ${arm < 10 ? 'leg' : 'arm'} spins ${Math.max(arm, leg).toFixed(0)}° between two frames`);
            }
          }
          was = P;
        }
      }
  });
});

/** How far a limb rolls about its own length between two moments, degrees. */
function rolled(from: V3, face: V3, to: V3, now: V3): number {
  const k = cross(from, to);
  const kept = Math.hypot(...k) < 1e-6 ? face : rot(face, norm(k), angleBetween(from, to));
  return angleBetween(across(kept, to), across(now, to));
}

/* ---------- the overlay ---------- */

/** As much of a page element as the overlay uses, with sizes worked out from its words (checked against the real page). */
class Fake {
  readonly style: Record<string, unknown> = { setProperty: (k: string, v: string) => (this.style[k] = v) };
  readonly dataset: Record<string, string> = {};
  readonly children: Fake[] = [];
  readonly classes = new Set<string>();
  readonly attributes = new Map<string, string>();
  readonly classList = {
    toggle: (c: string, on = !this.classes.has(c)) => (on ? this.classes.add(c) : this.classes.delete(c)),
  };
  parentElement: Fake | null = null;
  textContent = '';
  set className(v: string) {
    v.split(' ').forEach((c) => this.classes.add(c));
  }
  append(...all: Fake[]) {
    for (const c of all) {
      c.parentElement = this;
      this.children.push(c);
    }
  }
  setAttribute(k: string, v: string) {
    if (k === 'class') this.className = v;
    this.attributes.set(k, v);
  }
  getAttribute = (k: string) => this.attributes.get(k) ?? null;
  hasAttribute = (k: string) => this.attributes.has(k);
  removeAttribute = (k: string) => this.attributes.delete(k);
  addEventListener() {}
  remove() {}
  get small(): boolean {
    return this.dataset.small === 'true' || !!this.parentElement?.small;
  }
  get offsetWidth(): number {
    if (this.classes.has('fd3-badge')) return this.classes.has('on') ? Math.round(34 + this.children[1].textContent.length * 6.4) : 24;
    if (this.classes.has('fd3-callout')) return Math.round(28 + this.children[0].textContent.length * 7);
    // (an angle's label: its name and value, over its range)
    const [now, range] = this.children;
    const [name, over] = [now.children[0].textContent.length, range.textContent.length];
    return Math.round(this.small ? Math.max(43.8 + 5.6 * name, 14 + 5 * over) : Math.max(58.6 + 7 * name, 18 + 6 * over));
  }
  get offsetHeight(): number {
    if (this.classes.has('fd3-badge')) return 24;
    return this.small ? 32 : 43;
  }
}

before(() => {
  const make = () => new Fake();
  Object.assign(globalThis, { document: { createElement: make, createElementNS: make } });
});

/** A phone, a small phone and the dialog on a computer: the stage's size in each, px. */
const SCREENS = { phone: [350, 378], 'small phone': [320, 346], desktop: [846, 558] } as const;

interface Spot {
  n: number;
  x: number;
  y: number;
  w: number;
  h: number;
  touch: number[];
  dot: boolean;
}
/**
 * Every badge where the overlay puts it, for each screen, set angle and step.
 * A badge that looks for room stays where it was unless somewhere else is
 * clearly better, so it depends on what was showing before: each state is
 * reached fresh, then with the steps and angles gone through both ways.
 */
function* badges(): Generator<{ where: string; screen: string; spots: Spot[] }> {
  for (const { demo, lift } of lifts)
    for (const [screen, [w, h]] of Object.entries(SCREENS)) {
      const rig = rigOf(demo, lift);
      rig.size(w, h);
      const overlay = () => {
        const host = new Fake();
        const hud = new Hud(host as unknown as HTMLElement, lift, overlayOf(demo, lift), () => {});
        hud.size(w, h);
        return { host, hud };
      };
      const views = presetsOf(demo, lift);
      const steps = [...demo.steps.entries()];
      const states = views.flatMap((view) => steps.map(([lit, step]) => ({ view, lit, step })));
      const across = steps.flatMap(([lit, step]) => views.map((view) => ({ view, lit, step })));
      const orders = { fresh: states, 'step by step': states, back: states.toReversed(), 'angle by angle': across, 'and back': across.toReversed() };
      for (const [order, list] of Object.entries(orders)) {
        let { host, hud } = overlay();
        for (const { view, lit, step } of list) {
          if (order === 'fresh') ({ host, hud } = overlay());
          rig.go({ yaw: view.yaw, pitch: view.pitch, zoom: 1 }, true);
          rig.aim();
          const ph = phaseAt(step.at, tempoOf(demo, 'right'));
          const pose = demo.pose(progressOf(ph), 'right', ph.k);
          for (let i = 0; i < 3; i++) hud.draw(rig, { pose, right: pose, mode: 'right', lit, wrong: '' }, 1);
          const root = host.children[0];
          const spots = root.children
            .flatMap((box) => box.children)
            .filter((el) => el.classes.has('fd3-badge'))
            .map((el, i): Spot => {
              const [x, y] = [...String(el.parentElement!.style.transform).matchAll(/-?[\d.]+(?=px)/g)].map(Number);
              return { n: i + 1, x, y, w: el.offsetWidth, h: el.offsetHeight, touch: String(el.style['--touch']).split(' ').map((v) => -parseFloat(v)), dot: el.classes.has('dot') };
            });
          yield { where: `${demo.id}, ${view.label}, step ${lit + 1}, ${screen} (${order})`, screen, spots };
        }
      }
    }
}
let worked: ReturnType<typeof listed> | null = null;
const listed = () => [...badges()];
/** (worked out once, for both tests) */
const placed = () => (worked ??= listed());
/** The clear space between two boxes, along each axis. */
const between = (a: Spot, b: Spot, grown = false) => {
  const box = ({ x, y, w, h, touch: [t, r, btm, l] }: Spot) => (grown ? [x - l, y - t, x + w + r, y + h + btm] : [x, y, x + w, y + h]);
  const [p, q] = [box(a), box(b)];
  return [Math.max(p[0], q[0]) - Math.min(p[2], q[2]), Math.max(p[1], q[1]) - Math.min(p[3], q[3])];
};

/** How the numbers under the picture call a joint's own angle. */
const SAME = ['', ' angle', ' bend', ' vs torso', ' curl', ' from straight', ' out to the side'].map((end) => (label: string) => label + end);

describe('every 3D lift’s picture', () => {
  test('keeps the lifter’s head and hands in it (a close-up, the hands), in the right form and in every mistake', () => {
    for (const { demo, lift } of lifts)
      for (const [screen, [w, h]] of Object.entries(SCREENS)) {
        const rig = rigOf(demo, lift);
        rig.size(w, h);
        for (const { mode, at, P } of moments(demo, 8)) {
          rig.go({ ...lift.open, ...lift.faults[mode]?.view }, true);
          rig.aim();
          for (const [what, p] of Object.entries({ ...(!lift.fit && { head: madd(P.head, P.headF.u, 11) }), 'right hand': P.arms.R.h, 'left hand': P.arms.L.h })) {
            const [x, y] = rig.see(p);
            assert.ok(x > 0 && y > 0 && x < w && y < h, `${at}, ${screen}: the ${what} is off the picture (${x.toFixed(0)}, ${y.toFixed(0)} of ${w}×${h})`);
          }
        }
      }
  });

  test('draws a weight’s path where it goes, past the middle of the body too', () => {
    for (const { demo, lift } of lifts) {
      if (!lift.across) for (const { at, P } of moments(demo, 24)) assert.ok(lift.travel(P, 'R')[2] > -0.5, `${at}: the path crosses the middle, so the lift needs \`across\``);
      // seen from the left, the line runs through what the left hand holds, or the one thing both hands do
      const { path, left } = overlayOf(demo, lift);
      assert.equal(!!left, !!lift.across && !lift.one, demo.id);
      if (!left) continue;
      const ends = [demo.pose(1, 'right', 'top'), demo.pose(0, 'right', 'pause')];
      for (const [s, lines] of [['R', path], ['L', left.path]] as const)
        ends.forEach((P, i) => assert.ok(dist(i ? lines[0][lines[0].length - 1] : lines[0][0], lift.travel(P, s)) < 0.5, `${demo.id}: the ${s} line misses the ${i ? 'low' : 'high'} end`));
    }
  });

  test('measures a joint as the number under it does, in the right form and in every mistake', () => {
    let compared = 0;
    for (const { demo, lift } of lifts)
      for (const arc of lift.arcs) {
        // (not every number is a joint's own angle: the RDL's “Hip hinge” is how far the trunk leans, the rows' “Elbows” are in cm)
        const under = demo.readouts?.find((r) => !r.show && SAME.some((as) => r.label === as(arc.label)));
        if (!under) continue;
        compared++;
        for (const { at, P } of moments(demo, 12)) {
          const [drawn, said] = [arcAngle(arc, P, 'R'), under.value(P)];
          assert.ok(Math.abs(drawn - said) < 1, `${at}: ${arc.label} is ${drawn.toFixed(0)}° on the picture and ${said.toFixed(0)}° under it`);
        }
      }
    assert.ok(compared >= 90, `only ${compared} compared`);
  });

  test('rings what goes wrong in every mistake, from the angle it turns to: never all of it behind the lifter', () => {
    const [w, h] = SCREENS.phone;
    for (const { demo, lift } of lifts) {
      const rig = rigOf(demo, lift);
      rig.size(w, h);
      for (const m of demo.mistakes) {
        const fault = lift.faults[m.id];
        rig.go({ ...lift.open, ...fault.view, zoom: 1 }, true);
        rig.aim();
        const host = new Fake();
        const hud = new Hud(host as unknown as HTMLElement, lift, overlayOf(demo, lift), () => {});
        hud.size(w, h);
        const t = tempoOf(demo, m.id);
        // the moment it's furthest off the right form
        const worst = Array.from({ length: 24 }, (_, i) => {
          const ph = phaseAt((i / 24) * repLength(t), t);
          const [P, right] = [m.id, 'right'].map((mode) => demo.pose(progressOf(ph), mode, ph.k));
          return { P, right, by: Math.max(...fault.at(P, 'R').map((p, k) => dist(p, fault.at(right, 'R')[k]))) };
        }).reduce((a, b) => (b.by > a.by ? b : a));
        for (let i = 0; i < 3; i++) hud.draw(rig, { pose: worst.P, right: worst.right, mode: m.id, lit: -1, wrong: '' }, 1);
        const rings: Fake[] = [];
        const walk = (el: Fake) => (el.classes.has('fd3-ring') && rings.push(el), el.children.forEach(walk));
        walk(host);
        assert.equal(rings.length, 2, demo.id);
        assert.ok(rings.some((r) => r.style.display !== 'none'), `${demo.id}, ${m.id}: nothing is ringed`);
      }
    }
  });

  test('shows the front squat’s face from the front, between the elbows or over them', () => {
    const { demo } = lifts.find((l) => l.demo.id === 'front-squat')!;
    for (const { mode, at, P } of moments(demo, 12))
      if (mode === 'right')
        for (const s of SIDES) {
          const e = P.arms[s].e;
          assert.ok(Math.abs(e[2]) > 14 || e[1] + 5 < P.head[1] - 10, `${at}: the ${s} elbow is at ${e.map((v) => v.toFixed(0))}, over the face`);
        }
  });
});

describe('every 3D lift’s badges, at every set angle and step', () => {
  test('stay in the picture, clear of each other, and never three to a spot', () => {
    let seen = 0;
    for (const { where, screen, spots } of placed()) {
      const [w, h] = SCREENS[screen as keyof typeof SCREENS];
      seen++;
      for (const s of spots) assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= w && s.y + s.h <= h, `${where}: badge ${s.n} is off the picture`);
      const near = new Map(spots.map((s) => [s.n, new Set([s.n])]));
      spots.forEach((a, i) =>
        spots.slice(i + 1).forEach((b) => {
          const [x, y] = between(a, b);
          assert.ok(Math.max(x, y) >= 4, `${where}: badges ${a.n} and ${b.n} touch`);
          if (Math.hypot(Math.max(0, x), Math.max(0, y)) >= 14) return;
          const both = new Set([...near.get(a.n)!, ...near.get(b.n)!]);
          for (const n of both) near.set(n, both);
        }),
      );
      for (const s of near.values()) assert.ok(s.size < 3, `${where}: badges ${[...s].join(', ')} bunch up`);
    }
    assert.ok(seen >= IN_3D.size * 3 * 3 * 3);
  });

  test('have touch areas that never overlap, each at least 24 px across', () => {
    for (const { where, spots } of placed())
      spots.forEach((a, i) => {
        assert.ok(a.touch.length === 4 && a.touch.every((v) => v >= 0 && v <= 9), `${where}: badge ${a.n}`);
        for (const b of spots.slice(i + 1)) assert.ok(Math.max(...between(a, b, true)) >= 0, `${where}: a tap between ${a.n} and ${b.n} could mean either`);
      });
  });
});
