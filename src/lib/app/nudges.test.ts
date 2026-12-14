/** The sign-in reminders' rules and words (npm run test:unit). The card and the dialog: src/components/app/AccountNudge.tsx. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inviteWords, nudgeWords } from '@/content/nudges';
import { AGAIN_AFTER, GAP_MS, INVITE_AFTER_MS, NUDGE_STORAGE_KEY, NUDGE_WEIGHT, NudgeGate, QUIET_MS, SETTLE_MS, type NudgeKind } from './nudges';

/**
 * A visit: its sessionStorage, a clock that only moves when told to, and
 * "random" numbers that are always `random` (0 picks the low end of each
 * range: a card comes back after 10 more things, the dialog after 2 minutes).
 */
function visit(storage = new Map<string, string>(), random = 0) {
  let now = 1_800_000_000_000;
  const store = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v) };
  const gate = new NudgeGate(store, () => now, () => random);
  return {
    gate,
    storage,
    wait: (ms: number) => {
      now += ms;
    },
    /** Time passes with the page in view. */
    look(ms: number) {
      now += ms;
      gate.viewed(ms);
    },
    /** Shows a card, then lets it go by itself. */
    show(kind: NudgeKind) {
      const shown = gate.offer(kind);
      gate.closed();
      return shown;
    },
  };
}

describe('sign-in reminder cards', () => {
  it('an explicit Edit day tap always explains how to unlock the editor', () => {
    const v = visit();
    v.gate.dismissed();
    assert.equal(v.show('routine'), true);
    assert.equal(v.show('routine'), true);
    assert.equal(nudgeWords('routine').cta, 'Sign in to edit');
  });

  it('show a kind once, then again after 10 more things done (with random at its lowest)', () => {
    const v = visit();
    assert.equal(v.show('log'), true);
    v.wait(GAP_MS);
    for (let i = 1; i < AGAIN_AFTER[0]; i++) assert.equal(v.show('log'), false, `thing ${i} since the card`);
    assert.equal(v.show('log'), true, `thing ${AGAIN_AFTER[0]}: the card comes back`);
    assert.equal(v.show('log'), false, 'and starts counting again');
  });

  it('come back after 15 more things with random at its highest, whatever those things are', () => {
    const v = visit(new Map(), 0.999999);
    v.show('log');
    v.wait(GAP_MS);
    assert.equal(v.show('settings'), true, 'a new kind: the count starts again from here');
    v.wait(GAP_MS);
    for (let i = 1; i < AGAIN_AFTER[1]; i++) assert.equal(v.show(i % 2 ? 'log' : 'settings'), false, `thing ${i}`);
    assert.equal(v.show('settings'), true, `thing ${AGAIN_AFTER[1]}`);
  });

  it('give a new kind its card at once (after the gap), whatever the count', () => {
    const v = visit();
    v.show('log');
    v.wait(GAP_MS);
    assert.equal(v.show('note'), true, 'another feature');
  });

  it('give a finished session, workout or week its card every time, but a PR only once per count', () => {
    const v = visit();
    for (const kind of ['session', 'workout', 'week'] as const) {
      assert.equal(v.show(kind), true, `${kind}, first`);
      assert.equal(v.show(kind), true, `${kind}, again`);
    }
    assert.equal(v.show('pr'), true);
    assert.equal(v.show('pr'), false, 'PRs can come often: they wait for the count like the rest');
  });

  it('remember the visit across page loads in the same tab', () => {
    const first = visit();
    first.show('pr');
    for (let i = 1; i < AGAIN_AFTER[0]; i++) first.gate.offer('log');
    first.gate.closed();
    const reloaded = visit(first.storage);
    assert.equal(reloaded.show('pr'), true, 'the count carried over: this is thing 10');
    assert.equal(reloaded.show('session'), true);
  });

  it('start again in a new visit', () => {
    visit().show('log');
    assert.equal(visit().show('log'), true);
  });

  it('wait a while after one card before the next small one, even when the count is up', () => {
    const v = visit();
    v.show('log');
    assert.equal(v.show('settings'), false, 'straight after');
    v.wait(GAP_MS - 1);
    assert.equal(v.show('settings'), false, 'not quite long enough');
    v.wait(1);
    assert.equal(v.show('settings'), true);
    for (let i = 0; i < AGAIN_AFTER[1]; i++) v.show('log');
    assert.equal(v.show('log'), false, 'the count is up, but it is too soon after the last card');
    v.wait(GAP_MS);
    assert.equal(v.show('log'), true);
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
    assert.equal(blocked.offer('log'), false, 'one card at a time, even without storage');
    assert.equal(new NudgeGate(null).offer('log'), true);

    const odd = visit(new Map([[NUDGE_STORAGE_KEY, '{"seen":["log","nonsense",3],"lastAt":"soon","again":99,"actions":-4,"inviteAt":5,"invited":"yes"}']]));
    assert.equal(odd.show('log'), false, 'the real kind it held still counts');
    assert.equal(odd.show('pr'), true);
    odd.look(INVITE_AFTER_MS[0] + SETTLE_MS);
    assert.equal(odd.gate.inviteDue, true, 'nonsense times fall back to a real one');
    assert.equal(visit(new Map([[NUDGE_STORAGE_KEY, 'not json']])).show('log'), true);
  });
});

describe('the invitation dialog', () => {
  it('comes once per visit, after 2 minutes with the page in view (random at its lowest)', () => {
    const v = visit();
    v.look(INVITE_AFTER_MS[0] - 1);
    assert.equal(v.gate.inviteDue, false, 'not quite yet');
    v.wait(60_000); // time with the page out of view doesn't count
    assert.equal(v.gate.inviteDue, false);
    v.look(1);
    assert.equal(v.gate.inviteDue, true);
    v.gate.invite();
    assert.equal(v.gate.inviteDue, false, 'it is up');
    v.gate.inviteClosed();
    v.look(INVITE_AFTER_MS[1]);
    assert.equal(v.gate.inviteDue, false, 'once per visit');
    assert.equal(visit(v.storage).gate.inviteDue, false, 'a reload is the same visit');
  });

  it('comes after 4 minutes with random at its highest, counting time across page loads', () => {
    const first = visit(new Map(), 0.999999);
    first.look(INVITE_AFTER_MS[1] - 1000);
    const reloaded = visit(first.storage, 0);
    assert.equal(reloaded.gate.inviteDue, false, 'the time it was due at carried over');
    reloaded.look(1000);
    assert.equal(reloaded.gate.inviteDue, true);
  });

  it('waits for a quiet moment: no card on screen, nothing done in the last 15 seconds', () => {
    const v = visit();
    v.look(INVITE_AFTER_MS[0]);
    assert.equal(v.gate.offer('log'), true);
    assert.equal(v.gate.inviteDue, false, 'a card is on screen');
    v.gate.closed();
    assert.equal(v.gate.inviteDue, false, 'they just did something');
    v.wait(SETTLE_MS - 1);
    assert.equal(v.gate.inviteDue, false);
    v.wait(1);
    assert.equal(v.gate.inviteDue, true);
  });

  it('keeps the cards away while it is up, and quiets the small ones after "Maybe later"', () => {
    const v = visit();
    v.look(INVITE_AFTER_MS[0]);
    v.gate.invite();
    assert.equal(v.show('week'), false, 'nothing while the dialog is up');
    v.gate.inviteClosed();
    v.wait(GAP_MS);
    assert.equal(v.show('note'), false, 'still quiet');
    assert.equal(v.show('pr'), true, 'a PR still gets its card');
    v.wait(QUIET_MS);
    assert.equal(v.show('settings'), true);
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

  it('count what is at stake once there is more than one set', () => {
    assert.match(nudgeWords('log', { weekSets: 1 }).body, /^Clear this browser's data/);
    assert.match(nudgeWords('log', { weekSets: 14 }).body, /^14 sets this week, all in this browser only\./);
  });

  it('still read well without details, and are short enough to read at a glance', () => {
    for (const kind of Object.keys(NUDGE_WEIGHT) as NudgeKind[]) {
      for (const words of [nudgeWords(kind), nudgeWords(kind, { weekSets: 132 })]) {
        for (const [part, text] of Object.entries(words)) {
          assert.ok(text.length > 0 && !text.includes('undefined'), `${kind}.${part}: ${text}`);
        }
        assert.ok(words.body.length <= 140, `${kind}: ${words.body.length} characters`);
      }
    }
  });

  it('invite with what has been logged, if anything', () => {
    const fresh = inviteWords(0);
    assert.equal(`${fresh.title} ${fresh.accent}`, 'Unlock the full app');
    assert.equal(fresh.body, 'Like what you see? One free account opens all of it:');
    const one = inviteWords(1);
    assert.equal(`${one.title} ${one.accent}`, 'Keep every rep');
    assert.match(one.body, /^You've logged 1 set this week, in this browser only\./);
    assert.match(inviteWords(21).body, /^You've logged 21 sets this week/);
  });
});
