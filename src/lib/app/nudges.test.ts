/** The sign-in reminders' rules and words (npm run test:unit). The card itself: src/components/app/AccountNudge.tsx. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { nudgeWords } from '@/content/nudges';
import { GAP_MS, NUDGE_STORAGE_KEY, NUDGE_WEIGHT, NudgeGate, QUIET_MS, type NudgeKind } from './nudges';

/** A visit: its sessionStorage and a clock that only moves when told to. */
function visit(storage = new Map<string, string>()) {
  let now = 1_800_000_000_000;
  const store = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v) };
  const gate = new NudgeGate(store, () => now);
  return {
    gate,
    storage,
    wait: (ms: number) => {
      now += ms;
    },
    /** Shows a card, then lets it go by itself. */
    show(kind: NudgeKind) {
      const shown = gate.offer(kind);
      gate.closed();
      return shown;
    },
  };
}

describe('sign-in reminders', () => {
  it('show each kind once per visit', () => {
    const v = visit();
    assert.equal(v.show('log'), true);
    v.wait(GAP_MS);
    assert.equal(v.show('log'), false, 'the same reminder again');
    assert.equal(v.show('note'), true, 'another feature');
  });

  it('remember the visit across page loads in the same tab', () => {
    const first = visit();
    first.show('pr');
    const reloaded = visit(first.storage);
    assert.equal(reloaded.show('pr'), false);
    assert.equal(reloaded.show('session'), true);
  });

  it('start again in a new visit', () => {
    visit().show('log');
    assert.equal(visit().show('log'), true);
  });

  it('wait a while after one card before the next small one', () => {
    const v = visit();
    v.show('log');
    assert.equal(v.show('settings'), false, 'straight after');
    v.wait(GAP_MS - 1);
    assert.equal(v.show('settings'), false, 'not quite long enough');
    v.wait(1);
    assert.equal(v.show('settings'), true);
  });

  it('let the big moments through at once', () => {
    const v = visit();
    v.show('log');
    for (const big of ['pr', 'session', 'workout', 'week'] as const) assert.equal(v.show(big), true, big);
  });

  it('show one card at a time: a bigger moment replaces a smaller one, never the reverse', () => {
    const v = visit();
    assert.equal(v.gate.offer('log'), true);
    assert.equal(v.gate.offer('backup'), false, 'small, and too soon');
    assert.equal(v.gate.offer('pr'), true, 'a PR replaces the set');
    assert.equal(v.gate.showing, 'pr');
    assert.equal(v.gate.offer('session'), false, 'no bigger than the PR on screen: not now (it can still come later)');
    assert.equal(v.gate.offer('week'), true, 'the week is bigger');
    v.gate.closed();
    assert.equal(v.gate.showing, null);
  });

  it('keep the small ones quiet for longer after "Not now", but not the big moments', () => {
    const v = visit();
    v.gate.offer('log');
    v.gate.dismissed();
    v.wait(GAP_MS);
    assert.equal(v.show('note'), false, 'still quiet');
    assert.equal(v.show('pr'), true, 'a PR still gets its card');
    v.wait(QUIET_MS);
    assert.equal(v.show('note'), true);
  });

  it('cope with storage that is blocked, full or holds something else', () => {
    const blocked = new NudgeGate(
      {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('full');
        },
      },
      () => 1,
    );
    assert.equal(blocked.offer('log'), true);
    assert.equal(blocked.offer('log'), false, 'still once per page');
    assert.equal(new NudgeGate(null).offer('log'), true);

    const odd = visit(new Map([[NUDGE_STORAGE_KEY, '{"seen":["log","nonsense",3],"lastAt":"soon"}']]));
    assert.equal(odd.show('log'), false, 'the real kind it held still counts');
    assert.equal(odd.show('pr'), true);
    assert.equal(visit(new Map([[NUDGE_STORAGE_KEY, 'not json']])).show('log'), true);
  });
});

describe("the reminders' words", () => {
  it('name the moment when they can', () => {
    assert.equal(nudgeWords('log', { exercise: 'Back Squat', set: 2 }).title, 'Back Squat, set 2: logged.');
    assert.equal(nudgeWords('pr', { exercise: 'Back Squat', value: '100 kg × 8' }).title, 'Back Squat: 100 kg × 8.');
    assert.equal(nudgeWords('session', { day: 'Push Day A', sets: 21 }).title, 'Push Day A done: 21 sets.');
    assert.equal(nudgeWords('workout', { sets: 1 }).title, '1 set this workout.');
    assert.equal(nudgeWords('week', { sets: 132 }).title, 'All 132 sets. A full week.');
    assert.equal(nudgeWords('backup', { file: 'csv' }).eyebrow, 'CSV downloaded');
  });

  it('still read well without details', () => {
    for (const kind of Object.keys(NUDGE_WEIGHT) as NudgeKind[]) {
      const words = nudgeWords(kind);
      for (const [part, text] of Object.entries(words)) {
        assert.ok(text.length > 0 && !text.includes('undefined'), `${kind}.${part}: ${text}`);
      }
      assert.ok(words.body.length <= 140, `${kind}: short enough to read at a glance (${words.body.length})`);
    }
  });
});
