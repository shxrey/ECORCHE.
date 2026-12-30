import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, mock, test } from 'node:test';
import { handle, Rig, ZOOM } from './rig';

/**
 * The 3D stage's camera at odd sizes, and what a finger or a mouse on the
 * stage may do: turn it, and never keep the page's scroll or a drag that's
 * over. e2e/form-demo-3d.spec.ts tries the scroll with real touches.
 */

const rigAt = (w = 340, h = 367) => {
  const rig = new Rig([[0, 0, 0], [20, 170, 30], [-20, 90, -60]], [], { yaw: 40, pitch: 10, zoom: 1 });
  rig.size(w, h);
  rig.aim();
  return rig;
};

describe('the camera', () => {
  test('stays the right way round in a picture too small for the labels’ margins', () => {
    const at = (w: number, h: number) => rigAt(w, h).camera.position.toArray();
    for (const [w, h] of [[0, 0], [1, 1], [20, 20], [28, 300], [340, 40], [340, 44], [500, 52], [500, 56]]) {
      const rig = rigAt(w, h);
      assert.ok(at(w, h).every(Number.isFinite), `${w}×${h}: ${at(w, h)}`);
      assert.ok(rig.see([0, 90, 0]).every(Number.isFinite), `${w}×${h}`);
      // everything it has to fit is still in front of it and in the picture
      for (const p of [[0, 0, 0], [20, 170, 30], [-20, 90, -60]] as const) {
        const [x, y] = rig.see(p);
        assert.ok(x >= -0.5 && x <= Math.max(1, w) + 0.5 && y >= -0.5 && y <= Math.max(1, h) + 0.5, `${w}×${h}: ${p} shows at ${x}, ${y}`);
      }
    }
  });

  test('puts a point behind it far off the picture, on its own side, and never at infinity', () => {
    const rig = rigAt();
    const c = rig.camera.position;
    const right = [Math.cos((40 * Math.PI) / 180), 0, -Math.sin((40 * Math.PI) / 180)];
    const back = rig.toViewer;
    const behind = (side: number, by: number) => [c.x + back.x * by + right[0] * side, c.y + back.y * by, c.z + back.z * by + right[2] * side] as const;
    for (const by of [0, 1, 50]) {
      assert.ok(rig.see(behind(30, by))[0] > 340, 'to the right');
      assert.ok(rig.see(behind(-30, by))[0] < 0, 'to the left');
      assert.ok(rig.see(behind(30, by)).every(Number.isFinite));
    }
    assert.ok(Number.isFinite(rig.scaleAt([c.x, c.y, c.z])));
  });
});

/** A stand-in for the stage's element and the page round it, enough to send pointers to. */
class Spot extends EventTarget {
  style: Record<string, string> = {};
  clientWidth = 340;
  clientHeight = 367;
  caught: number[] = [];
  constructor(readonly button = false) {
    super();
  }
  setPointerCapture(id: number) {
    this.caught.push(id);
  }
  inside: unknown[] = [];
  contains(x: unknown) {
    return x === this || this.inside.includes(x);
  }
  closest(what: string) {
    return what === 'button' && this.button ? this : null;
  }
}

describe('a hand on the stage', () => {
  let stage: Spot;
  let badge: Spot;
  let win: EventTarget & { setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout };
  let doc: EventTarget;
  let rig: Rig;
  let held: boolean;
  let moved: number;
  let stop: () => void;
  const was = { window: globalThis.window, document: globalThis.document };

  beforeEach(() => {
    mock.timers.enable({ apis: ['setTimeout'] });
    stage = new Spot();
    badge = new Spot(true);
    stage.inside = [badge];
    win = Object.assign(new EventTarget(), { setTimeout: ((...a: Parameters<typeof setTimeout>) => setTimeout(...a)) as typeof setTimeout, clearTimeout: ((t: number) => clearTimeout(t)) as typeof clearTimeout });
    doc = new EventTarget();
    Object.assign(globalThis, { window: win, document: doc });
    rig = rigAt();
    held = false;
    moved = 0;
    stop = handle(stage as unknown as HTMLElement, rig, { moved: () => moved++, held: (on) => (held = on) });
  });
  afterEach(() => {
    stop();
    mock.timers.reset();
    Object.assign(globalThis, was);
  });

  /** Sends one, as the browser would: past the window and the document, then to the stage when it's on it. */
  const send = (type: string, o: { on?: unknown; id?: number; x?: number; y?: number; by?: string; buttons?: number; [k: string]: unknown } = {}) => {
    const { on = stage, id = 1, x = 0, y = 0, by = 'touch', buttons = type === 'pointerup' ? 0 : 1, ...more } = o;
    const all: [string, unknown][] = [['target', on], ['pointerId', id], ['clientX', x], ['clientY', y], ['pointerType', by], ['button', 0], ['buttons', buttons], ...Object.entries(more)];
    const e = (to: EventTarget) => {
      const ev = new Event(type, { cancelable: true });
      for (const [k, value] of all) Object.defineProperty(ev, k, { value });
      to.dispatchEvent(ev);
      return ev;
    };
    e(win);
    if (type === 'blur') return null;
    e(doc);
    return stage.contains(on) ? e(stage) : null;
  };
  /** A drag through these points. */
  const drag = (points: [number, number][], o: Parameters<typeof send>[1] = {}, end: string | null = 'pointerup') => {
    const [[x, y], ...rest] = points;
    send('pointerdown', { ...o, x, y });
    for (const [a, b] of rest) send('pointermove', { ...o, x: a, y: b });
    const last = points[points.length - 1];
    if (end) send(end, { ...o, x: last[0], y: last[1] });
  };
  const free = () => {
    assert.equal(held, false);
    assert.equal(stage.style.touchAction, 'pan-y');
  };

  test('swiping up or down past it leaves the page its scroll, however unsteady the finger', () => {
    const yaw = rig.want.yaw;
    // the browser takes the swipe over after a few moves, and says so
    drag([[100, 300], [102, 296], [103, 288], [101, 276]], {}, 'pointercancel');
    free();
    // at the end of the page's scroll it never does, and the finger just lifts
    drag([[100, 100], [103, 109], [98, 140], [104, 190]]);
    free();
    assert.equal(rig.want.yaw, yaw);
    assert.equal(moved, 0);
  });

  test('a sideways drag turns it and picks it up; it lets go when left alone', () => {
    const { yaw, pitch } = rig.want;
    drag([[100, 100], [106, 102], [140, 104]]);
    assert.ok(rig.want.yaw < yaw - 10);
    assert.ok(held && stage.style.touchAction === 'none');
    // picked up, it takes every direction
    drag([[100, 100], [101, 110], [101, 140]]);
    assert.ok(rig.want.pitch > pitch + 10);
    mock.timers.tick(9001);
    free();
  });

  test('a tap picks it up, but a press on a step’s badge is only a press', () => {
    for (const by of ['touch', 'mouse']) {
      drag([[50, 50]], { on: badge, by });
      free();
    }
    drag([[50, 50], [51, 51]]);
    assert.ok(held);
  });

  test('a drag the browser takes back lets go of the page', () => {
    drag([[100, 100], [110, 102], [120, 104]], {}, null);
    assert.ok(held);
    send('pointercancel', { x: 120, y: 130 });
    free();
  });

  test('a finger whose capture was lost isn’t half of a later pinch', () => {
    drag([[100, 100], [120, 100]], { id: 5 }, null);
    assert.deepEqual(stage.caught, [5]);
    // (capture moving on from what the finger came down on is part of every drag, and ends nothing)
    send('lostpointercapture', { id: 5, on: badge });
    const { yaw, zoom } = rig.want;
    send('pointermove', { id: 5, x: 130, y: 100 });
    assert.ok(rig.want.yaw < yaw);
    send('lostpointercapture', { id: 5 });
    drag([[200, 200], [220, 200], [260, 200]], { id: 6 });
    assert.equal(rig.want.zoom, zoom);
  });

  test('a drag ends when the window loses the pointer: let go outside it, or switched away', () => {
    const over = () => {
      const { yaw } = rig.want;
      const n = moved;
      send('pointermove', { by: 'mouse', x: 300, y: 300, buttons: 0 });
      send('pointermove', { by: 'mouse', x: 340, y: 300, buttons: 0 });
      assert.deepEqual([rig.want.yaw, moved], [yaw, n]);
    };
    // off the stage before it counted as a drag, and let go there
    drag([[2, 2]], { by: 'mouse' }, null);
    send('pointerup', { by: 'mouse', on: doc, x: -40, y: 2 });
    free();
    over();
    // let go where nothing on the page could hear it
    drag([[2, 2]], { by: 'mouse' }, null);
    over();
    free();
    drag([[100, 100], [120, 100]], { id: 8 }, null);
    send('blur');
    const { zoom } = rig.want;
    drag([[200, 200], [240, 200]], { id: 9 });
    assert.equal(rig.want.zoom, zoom);
  });

  test('two fingers zoom it by how far apart they are, even through the same spot', () => {
    send('pointerdown', { id: 1, x: 100, y: 100 });
    send('pointerdown', { id: 2, x: 200, y: 100 });
    send('pointermove', { id: 2, x: 250, y: 100 });
    assert.ok(Math.abs(rig.want.zoom - 1.5) < 1e-9);
    send('pointermove', { id: 2, x: 100, y: 100 });
    assert.ok(rig.want.zoom > ZOOM[0], 'no jump all the way out');
    send('pointermove', { id: 2, x: 150, y: 100 });
    send('pointermove', { id: 2, x: 200, y: 100 });
    assert.ok(Number.isFinite(rig.want.zoom) && rig.want.zoom <= ZOOM[1]);
  });

  test('a wheel that counts in pages zooms as far as one that counts in pixels', () => {
    drag([[50, 50]], { by: 'mouse' });
    send('wheel', { deltaY: 1, deltaMode: 2 });
    const page = rig.want.zoom;
    rig.want.zoom = 1;
    send('wheel', { deltaY: 367, deltaMode: 0 });
    assert.equal(page, rig.want.zoom);
  });

  test('keys turn and zoom it, but the browser’s own shortcuts stay the browser’s', () => {
    assert.ok(send('keydown', { key: 'ArrowLeft' })!.defaultPrevented);
    const before = { ...rig.want };
    for (const more of [{ key: '=', ctrlKey: true }, { key: '-', metaKey: true }, { key: 'ArrowLeft', altKey: true }]) assert.ok(!send('keydown', more)!.defaultPrevented);
    assert.deepEqual(rig.want, before);
  });

  test('taken down while it’s held, it leaves the page its scroll', () => {
    drag([[50, 50]]);
    assert.equal(stage.style.touchAction, 'none');
    stop();
    assert.notEqual(stage.style.touchAction, 'none');
  });
});
