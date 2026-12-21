// npm run test:unit — the sync model and engine, with simulated devices
// talking to an in-memory server that follows the same last-write-wins
// rules as supabase/migrations/0002_sync.sql (and 0007_sync_server_time.sql,
// 0009_routine_days.sql).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  nextClockEstimate, SyncEngine, SyncError,
  type ClockEstimate, type SyncBridge, type SyncMeta, type SyncRemote, type SyncStatus, type SyncStore,
} from './engine';
import {
  applyChanges, emptyState, flatten, fromPullResult, needsOpenIds, normalizeLog, normalizePrefs, ROUTINE_DAY_MAX_BYTES, sameValue, toPushPayload,
  type LegacyPrefs, type LegacyState, type PullResult, type PushPayload, type RoutineDayValue,
} from './model';
import { setRunningSync } from './active';
import { localSyncStore, storageSyncStore, trainingStoreBridge, withSyncLock, type SyncStorage } from './adapters';
import { forgetDeviceProgress, uploadBeforeSignOut } from './device';
import { forgetOldAccountCopy, OLD_ACCOUNT_COPY_KEY } from './leftovers';
import { dateKey } from '../training/dates';
import { protocolPlan } from '../routine/overrides';
import { PROTOCOL, routineDay } from '../routine/routine';
import { isTrainingKey, TrainingStore } from '../training/store';

const protocolDay = (id: string) => routineDay(PROTOCOL, id)!;

// ---------- fakes ----------

type Table = 'checks' | 'logs' | 'notes' | 'days' | 'timers' | 'routine_days' | 'custom_exercises';
const TABLES: Table[] = ['checks', 'logs', 'notes', 'days', 'timers', 'routine_days', 'custom_exercises'];
const rowKey: Record<Table, (r: Record<string, unknown>) => string> = {
  checks: r => `${r.exercise_key}|${r.set_idx}`,
  logs: r => `${r.exercise_key}|${r.log_date}|${r.set_idx}`,
  notes: r => `${r.exercise_key}|${r.note_date}`,
  days: r => `${r.day}`,
  timers: r => `${r.day_id}`,
  routine_days: r => `${r.day_id}`,
  custom_exercises: r => `${r.exercise_id}`,
};
/** The protocol's key shape: all a database before 0010 accepts in logs and notes. */
const V1_KEY = /^(push|pull|legs)-[ab][1-9][0-9]?$/;

/** As 0007_sync_server_time.sql: no change can claim a later time than the server's clock. */
const upTo = <T extends { ts: string }>(serverTime: number, row: T): T =>
  Date.parse(row.ts) > serverTime ? { ...row, ts: new Date(serverTime).toISOString() } : row;

/**
 * One lifter's account on the server. Its clock is the true time: each
 * request says when it reaches the server (a device's clock, less that
 * clock's error), or else it comes at the last time the server saw.
 */
class FakeServer {
  clock = Date.now();
  rows = new Map<string, { table: Table; row: Record<string, unknown>; updated: number }>();
  settings: { row: NonNullable<PushPayload['settings']>; updated: number } = {
    row: {
      auto_rest: true, voice_announcements: true, high_contrast: false, mesocycle_week: 1, weight_unit: 'kg',
      ts: new Date(0).toISOString(),
    },
    updated: 0,
  };
  reject: (row: Record<string, unknown>) => boolean = () => false;
  /** false: a database that hasn't had 0009 yet. It ignores routine_days in a push and never returns it. */
  hasRoutineDays = true;
  /**
   * false: a database that hasn't had 0010 yet. It ignores custom_exercises,
   * never returns it, and refuses a log or note under anything but the
   * protocol's key shape (its exercise_key check).
   */
  hasOpenIds = true;

  private get tables() {
    return TABLES.filter(t => (t !== 'routine_days' || this.hasRoutineDays) && (t !== 'custom_exercises' || this.hasOpenIds));
  }

  push(p: PushPayload, at = this.clock) {
    this.clock = at;
    for (const table of this.tables) {
      for (const row of (p[table] ?? []) as Record<string, unknown>[]) {
        if (this.reject(row)) throw new SyncError('check constraint', 'data');
        if (!this.hasOpenIds && (table === 'logs' || table === 'notes') && !V1_KEY.test(String(row.exercise_key))) {
          throw new SyncError('value for domain exercise_key violates check constraint', 'data');
        }
      }
    }
    for (const table of this.tables) {
      for (const sent of (p[table] ?? []) as { ts: string }[]) {
        const row: Record<string, unknown> = upTo(at, sent);
        const key = `${table}|${rowKey[table](row)}`;
        const existing = this.rows.get(key);
        if (!existing || Date.parse(existing.row.ts as string) <= Date.parse(row.ts as string)) {
          this.rows.set(key, { table, row, updated: at });
        }
      }
    }
    const settings = p.settings && upTo(at, p.settings);
    if (settings && Date.parse(this.settings.row.ts) <= Date.parse(settings.ts)) {
      this.settings = { row: settings, updated: at };
    }
  }

  pull(since: string | null, at = this.clock): PullResult {
    this.clock = at;
    const after = since ? Date.parse(since) : -Infinity;
    const result: PullResult = {
      server_time: new Date(at).toISOString(), checks: [], logs: [], notes: [], days: [], timers: [],
      settings: this.settings.updated > after ? this.settings.row : null,
      ...(this.hasRoutineDays && { routine_days: [] }),
      ...(this.hasOpenIds && { custom_exercises: [] }),
    };
    for (const { table, row, updated } of this.rows.values()) {
      if (updated > after && result[table]) (result[table] as unknown[]).push(row);
    }
    return result;
  }

  get(key: string) {
    return this.rows.get(key)?.row;
  }
}

class Device {
  state: LegacyState = emptyState();
  busy = false;
  online = true;
  /** This device's clock: what its app and its sync read. */
  time = Date.parse('2026-11-23T08:00:00Z');
  /** How far that clock is ahead of the true time (behind, if negative). */
  clockError = 0;
  stored: SyncMeta | null = null;

  bridge: SyncBridge = {
    readState: () => JSON.parse(JSON.stringify(this.state)),
    applyState: s => { this.state = JSON.parse(JSON.stringify(s)); },
    isBusy: () => this.busy,
  };
  store: SyncStore = {
    load: () => (this.stored ? JSON.parse(JSON.stringify(this.stored)) : null),
    save: m => { this.stored = JSON.parse(JSON.stringify(m)); },
    exists: () => this.stored !== null,
  };

  remoteFor(server: FakeServer): SyncRemote {
    // A request reaches the server at the true time.
    const at = () => this.time - this.clockError;
    return {
      push: async p => {
        if (!this.online) throw new SyncError('offline', 'network');
        server.push(p, at());
      },
      pull: async since => {
        if (!this.online) throw new SyncError('offline', 'network');
        return server.pull(since, at());
      },
    };
  }

  connect(userId: string, server: FakeServer) {
    return new SyncEngine(userId, this.bridge, this.remoteFor(server), this.store, () => {}, () => this.time);
  }

  /** Simulates the lifter doing something in the app (time moves forward). */
  edit(fn: (s: LegacyState) => void, minutes = 1) {
    this.time += minutes * 60_000;
    fn(this.state);
  }
}

const tick = (s: LegacyState, ex: string, set: number) => { s.doneMap[`${ex}-set${set}`] = true; };
const log = (s: LegacyState, ex: string, date: string, set: number, w: string, r: string, rir = '') => {
  ((s.logMap[ex] ??= {})[date] ??= {})[set] = { w, r, rir };
};

// ---------- model ----------

describe('model', () => {
  it('round-trips a full state through records', () => {
    const s = emptyState({ autoRest: false, audio: true, highContrast: true, mesocycleWeek: 4, unit: 'lb' });
    tick(s, 'push-a1', 1);
    tick(s, 'legs-b7', 3);
    log(s, 'push-a1', '2026-11-20', 1, '62.5', '8', '1');
    s.logMap['push-a1']['2026-11-20'][1].pr = true;
    s.notesMap['pull-a2'] = { '2026-11-19': 'drop 2.5kg next time' };
    s.sessionsMap['2026-11-20'] = 9;

    const records = flatten(s);
    const rebuilt = applyChanges(emptyState(), Object.entries(records).map(([key, value]) => ({ key, value })));
    assert.deepEqual(flatten(rebuilt), records);
  });

  it('treats "60" and "60.0" as the same weight, and rejects what the database cannot hold', () => {
    assert.deepEqual(normalizeLog({ w: '60.0', r: '8', rir: '' }), { w: 60, r: 8, rir: null, pr: false });
    assert.equal(normalizeLog({ w: '', r: '', rir: '' }), null);
    assert.equal(normalizeLog({ w: '60', r: '8.5' }), undefined, 'fractional reps');
    assert.equal(normalizeLog({ w: '2500', r: '1' }), undefined, 'over 2000 kg');
    assert.equal(normalizeLog({ w: 'abc', r: '1' }), undefined);
  });

  it('carries the weight unit to the database and back; everyone starts on kg', () => {
    const prefs: LegacyPrefs = { autoRest: true, audio: false, highContrast: false, mesocycleWeek: 2, unit: 'lb' };
    const payload = toPushPayload([{ key: 's', value: prefs, ts: 5 }]);
    assert.equal(payload.settings?.weight_unit, 'lb');
    const [back] = fromPullResult({ server_time: '', checks: [], logs: [], notes: [], days: [], settings: payload.settings! });
    assert.deepEqual(back.value, prefs);
    assert.equal(normalizePrefs({}).unit, 'kg');
    assert.equal(normalizePrefs({ unit: 'stone' as never }).unit, 'kg', 'anything unexpected falls back to kg');
  });

  it('carries workout timers, and resets, to the database and back', () => {
    const start = Date.parse('2026-11-24T10:00:00.123Z');
    const s = emptyState();
    s.timers = { legsA: start, armsA: 5, pushB: Number.NaN };
    const records = flatten(s);
    assert.deepEqual(Object.keys(records).filter(k => k.startsWith('t|')), ['t|legsA'], 'only real days and real times');
    const payload = toPushPayload([
      { key: 't|legsA', value: start, ts: 7 },
      { key: 't|pullB', value: null, ts: 8 },
    ]);
    assert.deepEqual(payload.timers.map(t => [t.day_id, t.started_at]), [['legsA', '2026-11-24T10:00:00.123Z'], ['pullB', null]]);
    const back = fromPullResult({ server_time: '', checks: [], logs: [], notes: [], days: [], timers: payload.timers, settings: null });
    assert.deepEqual(back.map(c => [c.key, c.value]), [['t|legsA', start], ['t|pullB', null]]);
  });

  it('skips records with unknown exercises or set labels instead of failing', () => {
    const s = emptyState();
    s.doneMap['unknown-set1'] = true;
    s.doneMap['push-a1-setL'] = true;
    tick(s, 'push-a1', 2);
    assert.deepEqual(Object.keys(flatten(s)).filter(k => k.startsWith('c|')), ['c|push-a1|2']);
  });
});

// ---------- engine ----------

describe('engine', () => {
  const USER = 'user-1';

  it('a set ticked on the phone shows up on the laptop', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    await p.sync();
    await l.sync();

    phone.edit(s => { tick(s, 'push-a1', 1); log(s, 'push-a1', '2026-11-23', 1, '80', '8', '1'); });
    await p.sync();
    await l.sync();
    assert.equal(laptop.state.doneMap['push-a1-set1'], true);
    assert.equal(laptop.state.logMap['push-a1']['2026-11-23'][1].w, '80');
    assert.equal(p.pendingCount, 0);
  });

  it('an untick (removal) syncs too', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    phone.edit(s => tick(s, 'pull-a1', 2));
    await p.sync();
    await l.sync();
    assert.equal(laptop.state.doneMap['pull-a1-set2'], true);

    laptop.edit(s => { delete s.doneMap['pull-a1-set2']; });
    await l.sync();
    await p.sync();
    assert.equal(phone.state.doneMap['pull-a1-set2'], undefined);
  });

  it('offline edits queue up and upload when back online', async () => {
    const server = new FakeServer();
    const phone = new Device();
    const p = phone.connect(USER, server);
    await p.sync();

    phone.online = false;
    phone.edit(s => log(s, 'legs-a1', '2026-11-23', 1, '140', '6', '2'));
    await p.sync();
    assert.equal(p.pendingCount, 1);
    assert.equal(server.get('logs|legs-a1|2026-11-23|1'), undefined);

    phone.online = true;
    await p.sync();
    assert.equal(p.pendingCount, 0);
    assert.equal(server.get('logs|legs-a1|2026-11-23|1')?.weight, 140);
  });

  it('newest edit wins, no matter which device reconnects last', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    await p.sync();
    await l.sync();

    // Laptop edits first, offline; phone edits the same set later, online.
    laptop.online = false;
    laptop.edit(s => log(s, 'push-b1', '2026-11-23', 1, '50', '10'), 1);
    await l.sync();
    phone.edit(s => log(s, 'push-b1', '2026-11-23', 1, '55', '10'), 5);
    await p.sync();

    // The stale laptop edit reaches the server last, but must not win.
    laptop.online = true;
    await l.sync();
    await p.sync();
    assert.equal(server.get('logs|push-b1|2026-11-23|1')?.weight, 55);
    assert.equal(laptop.state.logMap['push-b1']['2026-11-23'][1].w, '55');
    assert.equal(phone.state.logMap['push-b1']['2026-11-23'][1].w, '55');
  });

  it("first sign-in uploads this device's progress but never overrides the account's", async () => {
    const server = new FakeServer();
    const phone = new Device();
    phone.edit(s => log(s, 'push-a1', '2026-11-20', 1, '70', '8'));
    const p = phone.connect(USER, server);
    await p.sync();

    // An old laptop with older local-only data signs in for the first time.
    const laptop = new Device();
    laptop.state = emptyState();
    log(laptop.state, 'push-a1', '2026-11-20', 1, '60', '8'); // conflicts with the account
    log(laptop.state, 'pull-b2', '2026-11-01', 1, '30', '12'); // only on this laptop
    const l = laptop.connect(USER, server);
    await l.sync();

    assert.equal(laptop.state.logMap['push-a1']['2026-11-20'][1].w, '70', 'account wins the conflict');
    assert.equal(server.get('logs|pull-b2|2026-11-01|1')?.weight, 30, "laptop's unique history is uploaded");
    assert.equal(server.get('logs|push-a1|2026-11-20|1')?.weight, 70);
  });

  it("a different account on the same device gets its own data; the previous lifter's is neither shown nor uploaded", async () => {
    const serverA = new FakeServer(), serverB = new FakeServer();
    const shared = new Device();
    shared.edit(s => tick(s, 'legs-a3', 1));
    await shared.connect('A', serverA).sync();

    const b = shared.connect('B', serverB);
    await b.sync();
    assert.equal(shared.state.doneMap['legs-a3-set1'], undefined, "B doesn't see A's ticks");
    assert.equal(serverB.get('checks|legs-a3|1'), undefined, "A's data never reaches B's account");
    assert.equal(serverA.get('checks|legs-a3|1')?.checked, true, "A's data is still safe in A's account");
  });

  it('never applies a pull while the lifter is typing, but still uploads', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    await p.sync();
    await l.sync();

    phone.edit(s => tick(s, 'push-a2', 1));
    await p.sync();
    laptop.busy = true;
    laptop.edit(s => tick(s, 'push-a3', 1));
    await l.sync();
    assert.equal(laptop.state.doneMap['push-a2-set1'], undefined, 'pull deferred');
    assert.ok(server.get('checks|push-a3|1'), 'push still happened');

    laptop.busy = false;
    await l.sync();
    assert.equal(laptop.state.doneMap['push-a2-set1'], true);
  });

  it('one record the server rejects does not block the rest', async () => {
    const server = new FakeServer();
    server.reject = row => row.exercise_key === 'pull-a4';
    const phone = new Device();
    const p = phone.connect(USER, server);
    phone.edit(s => { tick(s, 'pull-a4', 1); tick(s, 'pull-a5', 1); });
    await p.sync();
    assert.ok(server.get('checks|pull-a5|1'));
    assert.equal(p.pendingCount, 0, 'outbox is not stuck retrying the bad record');
  });

  it('syncs preferences, newest wins', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    await p.sync();
    await l.sync();
    phone.edit(s => { s.prefs = { ...s.prefs, mesocycleWeek: 3, highContrast: true, unit: 'lb' }; });
    await p.sync();
    await l.sync();
    assert.equal(laptop.state.prefs.mesocycleWeek, 3);
    assert.equal(laptop.state.prefs.highContrast, true);
    assert.equal(laptop.state.prefs.unit, 'lb');
  });

  it("a device last synced before the unit setting existed doesn't overwrite newer settings", async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    await phone.connect(USER, server).sync();
    const l = laptop.connect(USER, server);
    await l.sync();
    // The phone's saved snapshot comes from the app before the update: it has no unit.
    const old: Partial<LegacyPrefs> = { ...(phone.stored!.shadow!.s as LegacyPrefs) };
    delete old.unit;
    phone.stored!.shadow!.s = old as LegacyPrefs;
    // The laptop changes the training week; later the phone opens the updated app.
    laptop.edit(s => { s.prefs = { ...s.prefs, mesocycleWeek: 3 }; });
    await l.sync();
    phone.time = laptop.time + 60 * 60_000;
    await phone.connect(USER, server).sync();
    assert.equal(server.settings.row.mesocycle_week, 3, "the phone's stale settings weren't pushed");
    assert.equal(phone.state.prefs.mesocycleWeek, 3, "the phone took the laptop's change");
  });

  it('a workout timer started on the phone shows on the laptop; resetting the day clears it on both', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    phone.edit(s => { s.timers.legsA = phone.time; });
    await p.sync();
    await l.sync();
    assert.equal(laptop.state.timers.legsA, phone.time);
    laptop.edit(s => { delete s.timers.legsA; }, 5);
    await l.sync();
    await p.sync();
    assert.equal(phone.state.timers.legsA, undefined);
  });

  it("an old timer expiring on one device never cancels a session just started on another", async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    // Last week's leg day: the laptop saw that session's timer.
    phone.edit(s => { s.timers.legsA = phone.time; });
    await phone.connect(USER, server).sync();
    await laptop.connect(USER, server).sync();
    assert.ok(laptop.state.timers.legsA);
    // A week later the phone starts leg day again...
    phone.time += 7 * 24 * 60 * 60_000;
    phone.edit(s => { s.timers.legsA = phone.time; });
    await phone.connect(USER, server).sync();
    const today = phone.time;
    // ...and 20 minutes in, the laptop opens the app, which drops last week's timer as it loads.
    laptop.time = today + 20 * 60_000;
    delete laptop.state.timers.legsA;
    await laptop.connect(USER, server).sync();
    assert.equal(server.get('timers|legsA')?.started_at, new Date(today).toISOString(), "today's session wasn't cancelled");
    assert.equal(laptop.state.timers.legsA, today, "the laptop shows today's session");
  });

  it("a timer running from before the update can't beat a session started later elsewhere", async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    await phone.connect(USER, server).sync();
    const l = laptop.connect(USER, server);
    await l.sync();
    // The phone's timer started 30 minutes ago, under the version that didn't sync timers.
    const old = phone.time - 30 * 60_000;
    phone.state.timers.pushA = old;
    // Meanwhile the laptop starts Push A (10 minutes from now) and syncs it.
    laptop.time = phone.time;
    laptop.edit(s => { s.timers.pushA = laptop.time; }, 10);
    await l.sync();
    const later = laptop.time;
    // Then the phone opens the updated app.
    phone.time = later + 5 * 60_000;
    await phone.connect(USER, server).sync();
    assert.equal(server.get('timers|pushA')?.started_at, new Date(later).toISOString());
    assert.equal(phone.state.timers.pushA, later);
  });
});

// ---------- clocks that are wrong ----------

const DAY = 24 * 60 * 60_000;

describe("measuring a device's clock", () => {
  /** A pull asked at 0 on the device's clock and answered `roundTrip` ms later by a server `gap` ms ahead. */
  const pull = (clock: ClockEstimate | undefined, gap: number, roundTrip = 300) =>
    nextClockEstimate(clock, gap + roundTrip / 2, 0, roundTrip);

  it('corrects a clock that is off from the first answer, and leaves one that is right alone', () => {
    assert.equal(pull(undefined, -DAY)?.offset, -DAY);
    assert.equal(pull(undefined, 2 * 60_000)?.offset, 2 * 60_000);
    assert.equal(pull(undefined, 1500)?.offset, 0, 'a second and a half off: as good as right');
  });

  it('ignores a slow answer, and one odd answer among quick ones', () => {
    let clock = pull(undefined, -DAY);
    clock = pull(clock, 0, 9000);
    assert.deepEqual(clock, { offset: -DAY, samples: [-DAY] }, 'a 9-second round trip says nothing');
    clock = pull(clock, 0);
    assert.equal(clock?.offset, -DAY, 'one quick answer that disagrees');
    clock = pull(clock, -DAY + 400);
    assert.equal(clock?.offset, -DAY, "a small wobble doesn't move it either");
  });

  it('follows the clock once it has really changed (the lifter set it right)', () => {
    let clock: ClockEstimate | undefined;
    for (let i = 0; i < 5; i++) clock = pull(clock, -DAY);
    clock = pull(clock, 0);
    clock = pull(clock, 0);
    assert.equal(clock?.offset, -DAY, 'two answers could still be odd ones');
    clock = pull(clock, 0);
    assert.equal(clock?.offset, 0, 'three of the last five agree');
  });
});

describe('a phone whose clock is wrong, and a laptop whose clock is right', () => {
  const USER = 'user-1';
  const DATE = '2026-11-23';

  /**
   * Both signed in and synced once, so the phone has measured its clock.
   * at(minutes) moves the true time to that many minutes in, on both.
   */
  async function laptopAndPhone(error: number) {
    const server = new FakeServer();
    const laptop = new Device(), phone = new Device();
    const start = laptop.time;
    phone.clockError = error;
    const at = (minutes: number) => {
      laptop.time = start + minutes * 60_000;
      phone.time = laptop.time + error;
    };
    at(0);
    const l = laptop.connect(USER, server);
    await l.sync();
    await phone.connect(USER, server).sync();
    return { server, laptop, phone, l, at, start };
  }

  for (const [clock, error] of [['a day ahead', DAY], ['a day behind', -DAY]] as const) {
    describe(`the phone's clock ${clock}`, () => {
      it("the phone's edit loses to a newer one made on the laptop", async () => {
        const { server, laptop, phone, l, at } = await laptopAndPhone(error);
        // The phone's next visit is offline: its edit is stamped from the gap it measured last time.
        phone.online = false;
        const p = phone.connect(USER, server);
        at(1);
        log(phone.state, 'push-b1', DATE, 1, '50', '10');
        await p.sync();
        at(5);
        log(laptop.state, 'push-b1', DATE, 1, '55', '10');
        await l.sync();

        at(10);
        phone.online = true;
        await p.sync();
        await l.sync();
        assert.equal(server.get(`logs|push-b1|${DATE}|1`)?.weight, 55, "the laptop's newer edit is the account's");
        assert.equal(phone.state.logMap['push-b1'][DATE][1].w, '55');
        assert.equal(laptop.state.logMap['push-b1'][DATE][1].w, '55');
      });

      it("the phone's edit beats an older one made on the laptop", async () => {
        const { server, laptop, phone, l, at } = await laptopAndPhone(error);
        const p = phone.connect(USER, server);
        at(1);
        log(laptop.state, 'push-b1', DATE, 1, '50', '10');
        await l.sync();
        at(5);
        log(phone.state, 'push-b1', DATE, 1, '55', '10');
        await p.sync();

        at(10);
        await l.sync();
        assert.equal(server.get(`logs|push-b1|${DATE}|1`)?.weight, 55, "the phone's newer edit is the account's");
        assert.equal(phone.state.logMap['push-b1'][DATE][1].w, '55');
        assert.equal(laptop.state.logMap['push-b1'][DATE][1].w, '55');
      });

      it("a workout the phone starts reaches the laptop with its true start, and an older reset can't cancel it", async () => {
        const { server, laptop, phone, l, at, start } = await laptopAndPhone(error);
        const p = phone.connect(USER, server);
        // On the laptop, leg day was started by mistake and reset.
        at(1);
        laptop.state.timers.legsA = laptop.time;
        await l.sync();
        at(2);
        delete laptop.state.timers.legsA;
        await l.sync();
        // Later the lifter starts it on the phone.
        at(5);
        phone.state.timers.legsA = phone.time;
        await p.sync();

        at(6);
        await l.sync();
        await p.sync();
        const started = start + 5 * 60_000;
        assert.equal(server.get('timers|legsA')?.started_at, new Date(started).toISOString(), 'the account has the true start');
        assert.equal(laptop.state.timers.legsA, started, 'the laptop times the session from it');
        assert.equal(phone.state.timers.legsA, started + error, 'the phone still times it on its own clock');
      });
    });
  }
});

// ---------- a device emptied behind sync's back ----------

describe('empty device, full snapshot', () => {
  const USER = 'user-1';

  it('starts over as a fresh device: nothing is deleted from the account, and it all comes back', async () => {
    const server = new FakeServer();
    const phone = new Device();
    phone.edit(s => {
      tick(s, 'push-a1', 1);
      log(s, 'push-a1', '2026-11-23', 1, '80', '8', '1');
      s.notesMap['push-a1'] = { '2026-11-23': 'elbows in' };
    });
    await phone.connect(USER, server).sync();

    // Signing out emptied the device, but a sync step still under way saved
    // its bookkeeping back afterwards: the full snapshot, plus the removals it
    // had just "noticed" in the emptied device, and one edit never uploaded.
    const leftover = phone.stored!;
    leftover.pending['c|push-a1|1'] = { value: null, ts: phone.time + 60_000 };
    leftover.pending['l|push-a1|2026-11-23|1'] = { value: null, ts: phone.time + 60_000 };
    leftover.pending['l|pull-a2|2026-11-22|1'] = { value: normalizeLog({ w: '30', r: '12' })!, ts: phone.time };
    phone.state = emptyState();

    // The lifter signs back in on this device.
    phone.time += 60 * 60_000;
    const p = phone.connect(USER, server);
    await p.sync();
    assert.equal(server.get('checks|push-a1|1')?.checked, true, 'the tick is still in the account');
    assert.equal(server.get('logs|push-a1|2026-11-23|1')?.weight, 80, 'so is the log');
    assert.equal(server.get('notes|push-a1|2026-11-23')?.body, 'elbows in', 'and the note');
    assert.equal(phone.state.doneMap['push-a1-set1'], true, 'the device has its progress back');
    assert.equal(phone.state.logMap['push-a1']['2026-11-23'][1].w, '80');
    assert.equal(phone.state.notesMap['push-a1']['2026-11-23'], 'elbows in');
    assert.equal(server.get('logs|pull-a2|2026-11-22|1')?.weight, 30, 'the edit never uploaded still is');
    assert.equal(p.pendingCount, 0);
  });

  it("the lifter's own reset still syncs, even when it leaves nothing at all", async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    phone.edit(s => { tick(s, 'legs-a1', 1); s.sessionsMap['2026-11-23'] = 1; });
    await p.sync();
    await l.sync();
    assert.equal(laptop.state.doneMap['legs-a1-set1'], true);

    // A brand-new account's "Reset Entire Week": no ticks, no logs, no notes left.
    phone.edit(s => { s.doneMap = {}; s.sessionsMap = {}; });
    await p.sync();
    await l.sync();
    assert.equal(server.get('checks|legs-a1|1')?.checked, false, 'the reset reached the account');
    assert.equal(laptop.state.doneMap['legs-a1-set1'], undefined, 'and the other device');
  });

  it('a reset just before moving to another page still syncs (the page records it as its sync stops)', async () => {
    const server = new FakeServer();
    const phone = new Device();
    const onLongPage = phone.connect(USER, server);
    phone.edit(s => { tick(s, 'legs-a1', 1); s.sessionsMap['2026-11-23'] = 1; });
    await onLongPage.sync();

    phone.edit(s => { s.doneMap = {}; s.sessionsMap = {}; }); // "Reset Entire Week"…
    onLongPage.capture(); // …then straight to the workout page: CloudSync's cleanup
    onLongPage.stop();
    await phone.connect(USER, server).sync(); // the workout page's own sync
    assert.equal(server.get('checks|legs-a1|1')?.checked, false, 'the reset reached the account');
    assert.deepEqual(phone.state.doneMap, {}, 'and stays reset here');
  });
});

// ---------- two tabs on one device ----------

/**
 * One browser's localStorage, shared by its tabs. As in a real browser, a
 * change fires the "storage" event in every other tab (a moment later), and
 * writing a value that's already there fires nothing.
 */
class Browser {
  readonly data = new Map<string, string>([['hb_schemaVersion_v1', '3']]);
  private readonly tabs = new Set<Tab>();

  storageFor(tab: Tab): SyncStorage {
    this.tabs.add(tab);
    const tellOthers = (key: string) => {
      for (const other of this.tabs) if (other !== tab) setTimeout(() => other.onStorage(key), 0);
    };
    return {
      getItem: k => this.data.get(k) ?? null,
      setItem: (k, v) => {
        if (this.data.get(k) === v) return;
        this.data.set(k, String(v));
        tellOthers(k);
      },
      removeItem: k => {
        if (!this.data.delete(k)) return;
        tellOthers(k);
      },
    };
  }
}

/** One open page: the training store, TrainingRuntime's storage listener and CloudSync's sync. */
class Tab {
  readonly storage: SyncStorage;
  readonly store: TrainingStore;
  readonly engine: SyncEngine;

  constructor(browser: Browser, remote: SyncRemote, clock: () => number) {
    this.storage = browser.storageFor(this);
    this.store = new TrainingStore(this.storage, { now: () => new Date(clock()), saveDelayMs: 0 });
    const { bridge, onChange } = trainingStoreBridge(this.store);
    this.engine = new SyncEngine('user-1', bridge, remote, storageSyncStore(() => this.storage), () => {}, clock);
    // CloudSync syncs once the lifter's own edits pause (1.5 s there, a moment here).
    let pause: ReturnType<typeof setTimeout> | undefined;
    onChange(() => {
      clearTimeout(pause);
      pause = setTimeout(() => void this.engine.sync(), 0);
    });
  }

  /** TrainingRuntime: another tab saved. */
  onStorage(key: string) {
    if (isTrainingKey(key)) this.store.reload();
  }
}

/**
 * The account's server as tabs reach it (at the time `now` says): counts
 * requests, can go offline, can hold a pull "on the network".
 */
function network(server: FakeServer, now: () => number = Date.now) {
  const net = {
    calls: { pull: 0, push: 0 },
    online: true,
    held: null as Promise<void> | null,
    /** The next pull waits on the network until the returned call. */
    hold(): () => void {
      let release = () => {};
      net.held = new Promise<void>(resolve => { release = resolve; });
      return release;
    },
    remote: {
      pull: async since => {
        net.calls.pull++;
        const held = net.held;
        net.held = null;
        if (held) await held;
        if (!net.online) throw new SyncError('offline', 'network');
        return server.pull(since, now());
      },
      push: async p => {
        net.calls.push++;
        if (!net.online) throw new SyncError('offline', 'network');
        server.push(p, now());
      },
    } as SyncRemote,
  };
  return net;
}

/**
 * Lets every queued storage event, save and sync step run: keeps the event
 * loop turning for `ms` (an idle wait would cost ~15 ms a timer on Windows).
 */
async function settle(ms = 25) {
  const until = performance.now() + ms;
  do await new Promise(resolve => setImmediate(resolve));
  while (performance.now() < until);
}

/** Just enough of a Supabase client for the two sync RPCs (at the real time, the clock of the syncs it serves). */
function fakeSupabase(server: FakeServer, online = () => true) {
  return {
    rpc: async (fn: string, args: { p?: PushPayload; since?: string | null }) => {
      if (!online()) throw new TypeError('Failed to fetch');
      if (fn === 'sync_push') { server.push(args.p!, Date.now()); return { data: null, error: null }; }
      return { data: server.pull(args.since ?? null, Date.now()), error: null };
    },
  } as unknown as Parameters<typeof uploadBeforeSignOut>[0];
}

const installLocalStorage = (storage: SyncStorage) => {
  (globalThis as { localStorage?: unknown }).localStorage = storage;
};

/** As in a browser without Web Locks (Safari before 15.4): tabs don't take turns. */
async function withoutWebLocks(run: () => Promise<void>) {
  Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });
  try {
    await run();
  } finally {
    delete (navigator as { locks?: unknown }).locks;
  }
}

describe('two tabs on one device', () => {
  const USER = 'user-1';
  const START = Date.parse('2026-11-23T08:00:00Z');

  async function twoTabs() {
    const server = new FakeServer();
    const browser = new Browser();
    const clock = { time: START };
    const net = network(server, () => clock.time);
    const a = new Tab(browser, net.remote, () => clock.time);
    const b = new Tab(browser, net.remote, () => clock.time);
    await Promise.all([a.engine.sync(), b.engine.sync()]); // both pages open
    await settle();
    return { server, browser, net, clock, a, b };
  }

  it('settle down after an edit instead of waking each other forever', async () => {
    const { server, net, clock, a, b } = await twoTabs();
    const before = { ...net.calls };

    clock.time += 60_000;
    a.store.toggleSet(protocolDay('pushA'), 'push-a1', 1); // the lifter ticks a set in tab A
    await settle();
    assert.equal(server.get('checks|push-a1|1')?.checked, true, 'the tick reached the account');
    assert.equal(b.store.getState().doneMap['push-a1-set1'], true, 'tab B shows it');
    const after = { pull: before.pull + 1, push: before.push + 1 };
    assert.deepEqual(net.calls, after, 'one sync, by the tab where the set was ticked');

    await settle(250);
    assert.deepEqual(net.calls, after, 'then quiet: tab B never answers tab A, nor tab A tab B');
  });

  it("a change one tab pulled in isn't sent back by the other as its own, newer edit", async () => {
    const { server, net, clock, a, b } = await twoTabs();
    // The lifter's laptop logged a set five minutes ago; tab A's poll brings it in.
    const laptopTs = new Date(clock.time - 5 * 60_000).toISOString();
    server.push({
      checks: [], notes: [], days: [], timers: [],
      logs: [{ exercise_key: 'legs-b1', log_date: '2026-11-23', set_idx: 1, weight: 100, reps: 5, rir: 2, is_pr: false, ts: laptopTs }],
    });
    await a.engine.sync();
    await settle();
    assert.equal(b.store.getState().logMap['legs-b1']?.['2026-11-23']?.[1]?.w, '100', 'tab B shows it too');

    const pushes = net.calls.push;
    clock.time += 60_000;
    await b.engine.sync(); // tab B's own poll
    assert.equal(net.calls.push, pushes, 'tab B uploads nothing');
    assert.equal(server.get('logs|legs-b1|2026-11-23|1')?.ts, laptopTs, "the laptop's edit keeps its time, so it can't wrongly beat a later one");
  });

  it("offline, each tab's edits stay in the shared outbox with the time they were made", async () => {
    const { server, browser, net, clock, a, b } = await twoTabs();
    net.online = false;
    const today = dateKey(new Date(clock.time));

    clock.time += 60_000;
    const inA = clock.time;
    a.store.logSet('push-a1', 1, { w: '80', r: '8', rir: '1' });
    await settle();
    clock.time += 60_000;
    const inB = clock.time;
    b.store.logSet('pull-a1', 1, { w: '60', r: '10', rir: '2' });
    await settle();
    clock.time += 60_000;
    await a.engine.sync(); // tab A tries again, still offline
    await settle();

    const outbox = (JSON.parse(browser.data.get('hb_sync_v1')!) as SyncMeta).pending;
    assert.equal(outbox[`l|push-a1|${today}|1`]?.ts, inA);
    assert.equal(outbox[`l|pull-a1|${today}|1`]?.ts, inB, "tab A kept tab B's entry as it was");

    net.online = true;
    await b.engine.sync();
    assert.equal(server.get(`logs|push-a1|${today}|1`)?.ts, new Date(inA).toISOString());
    assert.equal(server.get(`logs|pull-a1|${today}|1`)?.ts, new Date(inB).toISOString());
  });

  /** Both tabs synced with a ticked and logged set; tab B's next poll is out on the network. */
  async function signedInWithTabBPolling() {
    const tabs = await twoTabs();
    const { server, clock, a } = tabs;
    clock.time += 60_000;
    a.store.toggleSet(protocolDay('legsA'), 'legs-a1', 1);
    a.store.logSet('legs-a1', 1, { w: '100', r: '8', rir: '1' });
    await settle();
    assert.equal(server.get('checks|legs-a1|1')?.checked, true);
    const release = tabs.net.hold();
    const bPoll = tabs.b.engine.sync();
    await settle();
    return { ...tabs, release, bPoll, today: dateKey(new Date(clock.time)) };
  }

  /** The lifter signs out in tab A (the You page: device.ts, as AccountPanel calls it). */
  async function signOutInTabA(server: FakeServer, a: Tab) {
    installLocalStorage(a.storage);
    const unregister = setRunningSync(USER, a.engine);
    try {
      assert.equal(await uploadBeforeSignOut(fakeSupabase(server), USER, a.store), 0);
      await forgetDeviceProgress();
    } finally {
      unregister();
    }
  }

  it("signing out while the other tab is mid-sync: its step ends first, then the device is cleared and stays cleared", async () => {
    const { server, browser, a, b, release, bPoll, today } = await signedInWithTabBPolling();

    const signingOut = signOutInTabA(server, a);
    await settle();
    assert.ok(browser.data.has('hb_state_v1'), "nothing is cleared while tab B's step is out");
    release();
    await Promise.all([signingOut, bPoll]);
    await settle();
    for (const key of ['hb_sync_v1', 'hb_state_v1', 'hb_sessionTimerStarts_v1']) assert.equal(browser.data.has(key), false, `${key} is gone`);

    // Later, tab B polls again and is hidden.
    await b.engine.sync();
    b.engine.capture();
    await settle();
    assert.equal(browser.data.has('hb_sync_v1'), false, 'tab B never writes the old snapshot back');
    assert.equal(browser.data.has('hb_state_v1'), false);
    assert.ok(b.engine.isStopped, "tab B's sync stopped when it found the bookkeeping gone");
    assert.equal(server.get('checks|legs-a1|1')?.checked, true, 'nothing was deleted from the account');
    assert.equal(server.get(`logs|legs-a1|${today}|1`)?.weight, 100);
  });

  it('without Web Locks, a step that comes back after the sign-out still writes nothing', async () => {
    await withoutWebLocks(async () => {
      const { server, browser, net, a, b, release, bPoll, today } = await signedInWithTabBPolling();
      await signOutInTabA(server, a); // doesn't wait for tab B here
      assert.equal(browser.data.has('hb_sync_v1'), false);
      await settle(); // tab B hears the device was cleared (its store is empty now)
      assert.deepEqual(b.store.getState().doneMap, {});

      const pushes = net.calls.push;
      release(); // tab B's answer arrives after all
      await bPoll;
      await settle();
      assert.equal(browser.data.has('hb_sync_v1'), false, 'tab B saved nothing');
      assert.equal(browser.data.has('hb_state_v1'), false, 'and applied nothing');
      assert.equal(net.calls.push, pushes, 'and pushed nothing: no removals');
      assert.ok(b.engine.isStopped);
      assert.equal(server.get('checks|legs-a1|1')?.checked, true);
      assert.equal(server.get(`logs|legs-a1|${today}|1`)?.weight, 100);
    });
  });
});

// ---------- signing out (src/lib/sync/device.ts) ----------

describe('a shared phone', () => {
  it("another account signing in leaves nothing of the previous lifter's log on the device", async () => {
    const browser = new Browser();
    const storage = browser.storageFor({ onStorage() {} } as unknown as Tab);
    const clock = { time: Date.parse('2026-11-23T08:00:00Z') };
    const store = new TrainingStore(storage, { now: () => new Date(clock.time), saveDelayMs: 0 });
    const { bridge } = trainingStoreBridge(store);
    const serverA = new FakeServer(), serverB = new FakeServer();

    store.toggleSet(protocolDay('legsA'), 'legs-a3', 1);
    store.setNote('legs-a3', 'A was here');
    assert.ok(store.swapExercise('pushA', 'push-a4', 'push-b4').ok);
    await new SyncEngine('lifter-A', bridge, network(serverA, () => clock.time).remote, storageSyncStore(() => storage), () => {}, () => clock.time).sync();
    await settle();
    assert.equal(serverA.get('checks|legs-a3|1')?.checked, true, "A's progress is in A's account");
    assert.ok(serverA.get('routine_days|pushA'));

    // A's session ends without signing out (it expired); B signs in on the same phone.
    clock.time += 86_400_000;
    await new SyncEngine('lifter-B', bridge, network(serverB, () => clock.time).remote, storageSyncStore(() => storage), () => {}, () => clock.time).sync();
    await settle();
    assert.deepEqual(store.getState().doneMap, {}, "B doesn't see A's ticks");
    assert.equal(serverB.get('checks|legs-a3|1'), undefined, "A's progress never reaches B's account");
    assert.equal(store.getRoutine(), PROTOCOL);
    assert.equal(serverB.get('routine_days|pushA'), undefined);
    const leftovers = [...browser.data].filter(([, value]) => value.includes('A was here') || value.includes('legs-a3') || value.includes('push-b4'));
    assert.deepEqual(leftovers, [], "no copy of A's log stays anywhere on the device");
    assert.equal(browser.data.has(OLD_ACCOUNT_COPY_KEY), false);
  });

  it('a copy older versions left is removed, and nothing else is', () => {
    const data = new Map([[OLD_ACCOUNT_COPY_KEY, '{"owner":"A","state":{}}'], ['hb_state_v1', '{}'], ['hb_sync_v1', '{}'], ['ecorche-theme', 'light']]);
    forgetOldAccountCopy({ removeItem: k => void data.delete(k) });
    assert.deepEqual([...data.keys()], ['hb_state_v1', 'hb_sync_v1', 'ecorche-theme']);
    assert.doesNotThrow(() => forgetOldAccountCopy({ removeItem: () => { throw new Error('SecurityError: storage is off'); } }));
  });
});

describe('sign-out', () => {
  const USER = 'user-1';

  /** A Map-backed localStorage for the page. */
  function fakeStorage() {
    const data = new Map<string, string>();
    installLocalStorage({
      getItem: k => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, String(v)),
      removeItem: k => void data.delete(k),
    });
    return data;
  }
  /** The page's live training store, on that storage. Its own saves wait (flush() writes them). */
  const pageStore = (now = new Date()) => new TrainingStore(localStorage, { now: () => now, saveDelayMs: 60_000 });
  /** What the device looks like after a sync, plus one edit made since. */
  function deviceWithUnsyncedEdit(data: Map<string, string>, owner = USER) {
    const state = emptyState();
    tick(state, 'push-a1', 1);
    log(state, 'push-a1', '2026-11-23', 1, '80', '8', '1');
    data.set('hb_state_v1', JSON.stringify({ doneMap: state.doneMap, logMap: state.logMap, notesMap: {}, sessionsMap: {} }));
    data.set('hb_completed_sets_v1', JSON.stringify({ 'pull-a1-set1': true })); // old pre-unified key
    data.set('hb_audioEnabled_v1', 'false');
    const meta: SyncMeta = { v: 1, owner, cursor: null, shadow: flatten(emptyState()), pending: {} };
    data.set('hb_sync_v1', JSON.stringify(meta));
  }

  it('uploads the last edits first, then the device forgets the progress but keeps preferences', async () => {
    const data = fakeStorage();
    const server = new FakeServer();
    deviceWithUnsyncedEdit(data);

    assert.equal(await uploadBeforeSignOut(fakeSupabase(server), USER, pageStore()), 0);
    assert.equal(server.get('checks|push-a1|1')?.checked, true, 'tick reached the account');
    assert.equal(server.get('logs|push-a1|2026-11-23|1')?.weight, 80, 'log reached the account');

    await forgetDeviceProgress();
    for (const key of ['hb_state_v1', 'hb_completed_sets_v1', 'hb_sync_v1']) assert.equal(data.has(key), false, key);
    assert.equal(data.get('hb_audioEnabled_v1'), 'false', 'preferences stay');
  });

  it('includes a set logged a moment ago, before the page had saved it', async () => {
    const data = fakeStorage();
    const server = new FakeServer();
    deviceWithUnsyncedEdit(data);
    const now = new Date();
    const store = pageStore(now);
    store.logSet('pull-a2', 1, { w: '30', r: '12', rir: '2' });
    assert.ok(!data.get('hb_state_v1')!.includes('pull-a2'), 'not on the device yet');

    assert.equal(await uploadBeforeSignOut(fakeSupabase(server), USER, store), 0);
    assert.equal(server.get(`logs|pull-a2|${dateKey(now)}|1`)?.weight, 30, 'it reached the account');
    assert.ok(data.get('hb_state_v1')!.includes('pull-a2'), 'and was saved on the device first');
  });

  it('reports a waiting day before sign-out, uploads after 0009, then clears both local copies', async () => {
    const data = fakeStorage();
    const server = new FakeServer();
    server.hasRoutineDays = false;
    const store = pageStore();
    const client = fakeSupabase(server);
    assert.equal(await uploadBeforeSignOut(client, USER, store), 0);
    assert.ok(store.swapExercise('pushA', 'push-a4', 'push-b4').ok);
    assert.equal(await uploadBeforeSignOut(client, USER, store), 1);
    assert.ok(data.has('hb_routine_v1'));
    assert.ok(localSyncStore.load()?.pending['r|pushA']);
    server.hasRoutineDays = true;
    assert.equal(await uploadBeforeSignOut(client, USER, pageStore()), 0);
    assert.ok(server.get('routine_days|pushA')?.plan);
    await forgetDeviceProgress();
    assert.equal(data.has('hb_routine_v1') || data.has('hb_sync_v1'), false);
  });

  it("uses the page's running sync, then stops it before clearing: a step it still had out writes nothing", async () => {
    const data = fakeStorage();
    const server = new FakeServer();
    deviceWithUnsyncedEdit(data);
    const store = pageStore();
    const net = network(server);
    const engine = new SyncEngine(USER, trainingStoreBridge(store).bridge, net.remote, localSyncStore);
    const unregister = setRunningSync(USER, engine);
    try {
      // (This client is offline: only the page's own sync could have uploaded.)
      assert.equal(await uploadBeforeSignOut(fakeSupabase(server, () => false), USER, store), 0);
      assert.equal(server.get('checks|push-a1|1')?.checked, true);

      const release = net.hold();
      const poll = engine.sync(); // the page's next poll, out on the network
      await settle();
      const clearing = forgetDeviceProgress();
      await settle();
      assert.ok(engine.isStopped, 'the sync is stopped');
      assert.equal(data.has('hb_state_v1'), false, 'and the device cleared without waiting for that answer');
      await clearing;

      const pushes = net.calls.push;
      release();
      await poll;
      await settle();
      assert.equal(data.has('hb_sync_v1'), false, 'nothing was saved back');
      assert.equal(data.has('hb_state_v1'), false);
      assert.equal(net.calls.push, pushes, 'nothing was sent');
      assert.equal(server.get('checks|push-a1|1')?.checked, true, 'the account still has it all');
    } finally {
      unregister();
    }
  });

  it('offline: reports the changes that would be lost instead of deleting them', async () => {
    const data = fakeStorage();
    const server = new FakeServer();
    deviceWithUnsyncedEdit(data);

    const left = await uploadBeforeSignOut(fakeSupabase(server, () => false), USER, pageStore());
    assert.ok(left > 0, 'unsent changes reported');
    assert.equal(server.get('checks|push-a1|1'), undefined);
    assert.ok(data.has('hb_state_v1'), 'nothing removed');
  });

  it("another tab stuck mid-sync: reports the changes as not uploaded, so they aren't wiped", async t => {
    const data = fakeStorage();
    const server = new FakeServer();
    deviceWithUnsyncedEdit(data);
    let unstick = () => {};
    const stuck = withSyncLock(() => new Promise<void>(resolve => { unstick = resolve; }), { waitMs: 1000, onTimeout: 'fail' });
    await settle();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    try {
      const left = uploadBeforeSignOut(fakeSupabase(server), USER, pageStore());
      await settle();
      t.mock.timers.tick(20_000); // the last sync gives up waiting for its turn
      assert.ok((await left) > 0, 'unsent changes reported, though this sync never got to look at them');
      assert.equal(server.get('checks|push-a1|1'), undefined);
      assert.ok(data.has('hb_state_v1'), 'nothing removed');
    } finally {
      t.mock.timers.reset();
      unstick();
      await stuck;
    }
  });

  it('keeps the weight unit (the account page reads it from the device too)', async () => {
    const data = fakeStorage();
    const server = new FakeServer();
    deviceWithUnsyncedEdit(data);
    data.set('hb_weightUnit_v1', 'lb');

    assert.equal(await uploadBeforeSignOut(fakeSupabase(server), USER, pageStore()), 0);
    assert.equal(server.settings.row.weight_unit, 'lb');
  });

  it("doesn't clear a workout timer that's still running on another device", async () => {
    const data = fakeStorage();
    const server = new FakeServer();
    deviceWithUnsyncedEdit(data);
    const start = Date.now() - 10 * 60_000;
    const iso = new Date(start).toISOString();
    server.push({ checks: [], logs: [], notes: [], days: [], timers: [{ day_id: 'legsA', started_at: iso, ts: iso }] });
    // This device had synced that timer too.
    const meta = JSON.parse(data.get('hb_sync_v1')!) as SyncMeta;
    meta.shadow!['t|legsA'] = start;
    data.set('hb_sync_v1', JSON.stringify(meta));
    data.set('hb_sessionTimerStarts_v1', JSON.stringify({ legsA: start }));

    assert.equal(await uploadBeforeSignOut(fakeSupabase(server), USER, pageStore()), 0);
    assert.equal(server.get('timers|legsA')?.started_at, iso);
  });

  it("never uploads another account's progress", async () => {
    const data = fakeStorage();
    const server = new FakeServer();
    deviceWithUnsyncedEdit(data, 'someone-else');

    assert.equal(await uploadBeforeSignOut(fakeSupabase(server), USER, pageStore()), 0);
    assert.equal(server.get('checks|push-a1|1'), undefined);
  });
});

// ---------- edited routine days (r|<day>, 0009) ----------

describe('edited routine days', () => {
  const USER = 'user-1';
  /** Push A with its 4th exercise swapped for the crossovers (as the store saves it). */
  const swapped = () => {
    const plan = protocolPlan('pushA');
    plan.slots[3] = { ...plan.slots[3], exercise: 'push-b4' };
    return plan;
  };
  const edit = (s: LegacyState, day: string, plan: object | null) => {
    s.routine ??= { v: 1, days: {} };
    if (plan) s.routine.days[day] = plan;
    else delete s.routine.days[day];
  };
  const dayOn = (d: Device, day: string) => d.state.routine?.days[day] as RoutineDayValue | undefined;

  it('compares plans all the way down (two different days used to look the same)', () => {
    const a = swapped(), b = protocolPlan('pushA');
    assert.equal(sameValue(a, b), false, 'one exercise swapped');
    assert.equal(sameValue(a, { ...a, slots: [...a.slots].reverse() }), false, 'same slots in another order');
    const fewer = protocolPlan('pushA');
    fewer.slots[0] = { ...fewer.slots[0], sets: 2 };
    assert.equal(sameValue(fewer, b), false, 'one set fewer');
    const reordered = { slots: b.slots.map(x => ({ rir: x.rir, reps: x.reps, sets: x.sets, exercise: x.exercise, slot: x.slot })), v: 1 };
    assert.equal(sameValue(reordered, b), true, 'the same plan with its keys in another order (as the database gives them back)');
    assert.equal(sameValue(normalizePrefs({ unit: 'lb' }), normalizePrefs({ unit: 'lb' })), true);
    assert.equal(sameValue({ w: 60, r: 8, rir: null, pr: false }, { w: 60, r: 8, rir: 1, pr: false }), false);
  });

  it('go to records and back, a newer version\'s day too; one the database can\'t hold stays on the device', () => {
    const s = emptyState();
    const newer = { v: 2, slots: [{ slot: 'legs-b1', exercise: 'legs-b1', sets: 3, reps: '8-10', rir: '1-2', tempo: '3-1-1' }] };
    const huge = { v: 1, slots: Array.from({ length: 200 }, () => ({ slot: 'pull-b1', exercise: 'pull-b1', sets: 3, reps: '8-10', rir: '1-2' })) };
    assert.ok(JSON.stringify(huge).length > ROUTINE_DAY_MAX_BYTES);
    s.routine = { v: 1, days: { pushA: swapped(), armsA: swapped(), pullB: huge, legsA: { v: 1 } }, newer: { legsB: newer } };
    const records = flatten(s);
    assert.deepEqual(Object.keys(records).filter(k => k.startsWith('r|')).sort(), ['r|legsB', 'r|pushA']);
    const rebuilt = applyChanges(emptyState(), Object.entries(records).map(([key, value]) => ({ key, value })));
    assert.deepEqual(flatten(rebuilt), records);

    const payload = toPushPayload([{ key: 'r|pushA', value: swapped(), ts: 5 }, { key: 'r|pullA', value: null, ts: 6 }]);
    assert.deepEqual(payload.routine_days?.map(r => [r.day_id, r.plan === null]), [['pushA', false], ['pullA', true]]);
    assert.equal(toPushPayload([{ key: 'c|push-a1|1', value: true, ts: 1 }]).routine_days, undefined, 'a push with no edited days has none');
    const back = fromPullResult({
      server_time: '', checks: [], logs: [], notes: [], days: [], settings: null,
      routine_days: [...payload.routine_days!, { day_id: 'legsA', plan: 'junk', ts: '' }],
    });
    assert.deepEqual(back.map(c => [c.key, c.value === null]), [['r|pushA', false], ['r|pullA', true]], 'only explicit null resets a day');
    assert.equal(toPushPayload([{ key: 'r|pushA', value: huge, ts: 7 }]).routine_days, undefined);
  });

  it('a future backup that cannot be uploaded never turns a previously synced day into a reset', async () => {
    const server = new FakeServer();
    const phone = new Device();
    const p = phone.connect(USER, server);
    phone.edit(s => { edit(s, 'pushA', swapped()); edit(s, 'legsA', protocolPlan('legsA')); });
    await p.sync();
    // Valid for a newer app, but one has a new format and the other exceeds
    // the UTF-8 limit despite having fewer than 8192 JS characters.
    const newer = { pushA: { v: 2, layout: [] }, legsA: { v: 2, slots: ['界'.repeat(6000)] } };
    phone.edit(s => { s.routine = { v: 1, days: {}, newer }; tick(s, 'pull-a2', 1); });
    await p.sync();
    await phone.connect(USER, server).sync();
    assert.deepEqual(server.get('routine_days|pushA')?.plan, swapped());
    assert.deepEqual(server.get('routine_days|legsA')?.plan, protocolPlan('legsA'));
    assert.equal(server.get('checks|pull-a2|1')?.checked, true);
    assert.deepEqual(phone.state.routine?.newer, newer);
  });

  it('a reset or a newer day arriving replaces whatever the device had for that day', () => {
    const s = emptyState();
    s.routine = { v: 1, days: { pushA: swapped() }, newer: { legsB: { v: 2, slots: [] } } };
    const after = applyChanges(s, [{ key: 'r|pushA', value: null }, { key: 'r|legsB', value: protocolPlan('legsB') }]);
    assert.deepEqual(after.routine, { v: 1, days: { legsB: protocolPlan('legsB') }, newer: {} });
    assert.equal(applyChanges(emptyState(), [{ key: 'c|push-a1|1', value: true }]).routine, undefined, 'no routine is made up');
  });

  it('a future plan already stored by the server can still be reset there, even above our upload limit', async () => {
    const server = new FakeServer();
    const phone = new Device();
    const p = phone.connect(USER, server);
    const plan = { v: 2, slots: ['x'.repeat(ROUTINE_DAY_MAX_BYTES)] };
    server.push({ ...toPushPayload([]), routine_days: [{ day_id: 'pushA', plan, ts: new Date(phone.time).toISOString() }] }, phone.time);
    await p.sync();
    assert.deepEqual(dayOn(phone, 'pushA'), plan);
    phone.time += 60_000;
    server.push(toPushPayload([{ key: 'r|pushA', value: null, ts: phone.time }]), phone.time);
    await p.sync();
    assert.equal(dayOn(phone, 'pushA'), undefined);
    assert.equal(p.pendingCount, 0);
  });

  it('an edited day reaches the other device, and edits to different days on two devices both survive', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    await p.sync();
    await l.sync();

    phone.edit(s => edit(s, 'pushA', swapped()));
    laptop.edit(s => edit(s, 'pullB', { v: 1, slots: protocolPlan('pullB').slots.slice(1) }), 2);
    await p.sync();
    await l.sync();
    await p.sync();
    for (const d of [phone, laptop]) {
      assert.equal((dayOn(d, 'pushA')?.slots[3] as { exercise: string }).exercise, 'push-b4');
      assert.equal(dayOn(d, 'pullB')?.slots.length, 7);
    }
    assert.equal(p.pendingCount + l.pendingCount, 0);
  });

  it('a change inside a day syncs, and the newest edit of the same day wins', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    phone.edit(s => edit(s, 'pushA', swapped()));
    await p.sync();
    await l.sync();

    // One number in one slot: with the old comparison this was "no change" and never left the phone.
    phone.edit(s => { ((s.routine!.days.pushA as RoutineDayValue).slots[3] as { sets: number }).sets = 3; });
    await p.sync();
    await l.sync();
    assert.equal((dayOn(laptop, 'pushA')!.slots[3] as { sets: number }).sets, 3);

    // Both change Push A offline; the laptop's is later, so it wins on both.
    phone.online = laptop.online = false;
    phone.edit(s => edit(s, 'pushA', { v: 1, slots: protocolPlan('pushA').slots.slice(0, 5) }));
    laptop.edit(s => edit(s, 'pushA', { v: 1, slots: protocolPlan('pushA').slots.slice(0, 3) }), 5);
    phone.online = laptop.online = true;
    await l.sync();
    await p.sync();
    await l.sync();
    assert.equal(dayOn(phone, 'pushA')?.slots.length, 3);
    assert.equal(dayOn(laptop, 'pushA')?.slots.length, 3);
  });

  it('a reset to the protocol reaches the other device', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    phone.edit(s => edit(s, 'pushA', swapped()));
    await p.sync();
    await l.sync();
    assert.ok(dayOn(laptop, 'pushA'));

    phone.edit(s => edit(s, 'pushA', null));
    await p.sync();
    assert.equal(server.get('routine_days|pushA')?.plan, null, 'kept as a row with no plan');
    await l.sync();
    assert.equal(dayOn(laptop, 'pushA'), undefined);
  });

  it('an offline swap clears even an unseen earlier tick, whichever device comes back first', async () => {
    for (const phoneFirst of [true, false]) {
      const server = new FakeServer();
      const phone = new Device(), laptop = new Device();
      const p = phone.connect(USER, server), l = laptop.connect(USER, server);
      await p.sync();
      await l.sync();
      phone.edit(s => {
        tick(s, 'push-a4', 1);
        tick(s, 'push-a1', 1);
        log(s, 'push-a4', '2026-11-23', 1, '40', '10');
        s.sessionsMap['2026-11-23'] = 2;
      });
      p.capture();
      laptop.edit(s => edit(s, 'pushA', swapped()), 2);
      l.capture();
      phone.time = laptop.time;
      if (phoneFirst) await p.sync();
      await laptop.connect(USER, server).sync(); // reopen after the offline swap
      await p.sync();
      await l.sync();
      for (const d of [phone, laptop]) {
        assert.deepEqual(dayOn(d, 'pushA'), swapped());
        assert.equal(d.state.doneMap['push-a4-set1'], undefined);
        assert.equal(d.state.doneMap['push-a1-set1'], true, 'untouched slot');
        assert.equal(d.state.logMap['push-a4']['2026-11-23'][1].w, '40');
        assert.equal(d.state.sessionsMap['2026-11-23'], 2);
      }
      assert.equal(server.get('checks|push-a4|1')?.checked, false);
    }
  });

  it('a losing offline swap leaves the winning plan’s ticks alone', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    await p.sync();
    await l.sync();
    phone.edit(s => tick(s, 'push-a4', 1));
    await p.sync();
    laptop.edit(s => edit(s, 'pushA', swapped()), 2);
    l.capture();
    const reordered = protocolPlan('pushA');
    reordered.slots.reverse();
    phone.edit(s => edit(s, 'pushA', reordered), 3);
    await p.sync();
    laptop.time = phone.time;
    await l.sync();
    assert.deepEqual(dayOn(laptop, 'pushA'), reordered);
    assert.equal(laptop.state.doneMap['push-a4-set1'], true);
    assert.equal(server.get('checks|push-a4|1')?.checked, true);
  });

  it('a new tick after a swap survives even if the old exercise had the same set ticked', async () => {
    const server = new FakeServer();
    const phone = new Device();
    const p = phone.connect(USER, server);
    phone.edit(s => tick(s, 'push-a4', 1));
    await p.sync();
    // A quick swap, then the new exercise's first set, all before sync runs.
    phone.edit(s => { edit(s, 'pushA', swapped()); tick(s, 'push-a4', 1); });
    await p.sync();
    const check = server.get('checks|push-a4|1');
    assert.equal(check?.checked, true);
    assert.equal(check?.ts, new Date(phone.time).toISOString());
  });

  it('an upgraded phone gets days its old app skipped, even past the pull overlap', async () => {
    const server = new FakeServer();
    const phone = new Device();
    const earlier = phone.time - 60_000;
    server.push(toPushPayload([{ key: 'r|pushA', value: swapped(), ts: earlier }]), earlier);
    // The old app read everything except routine_days and moved the cursor on.
    phone.stored = { v: 1, owner: USER, cursor: server.pull(null, phone.time).server_time, shadow: flatten(emptyState()), pending: {} };
    phone.edit(s => tick(s, 'pull-b1', 2));
    await phone.connect(USER, server).sync();
    assert.deepEqual(dayOn(phone, 'pushA'), swapped());
    assert.equal(server.get('checks|pull-b1|2')?.checked, true);
  });

  it('a local day from before routine sync never wins just because the app updated', async () => {
    const server = new FakeServer();
    const phone = new Device();
    const earlier = phone.time - 60_000;
    server.push(toPushPayload([{ key: 'r|pushA', value: null, ts: earlier }]), earlier);
    phone.stored = { v: 1, owner: USER, cursor: null, shadow: flatten(emptyState()), pending: {} };
    edit(phone.state, 'pushA', swapped());
    edit(phone.state, 'pullB', protocolPlan('pullB'));
    await phone.connect(USER, server).sync();
    assert.equal(dayOn(phone, 'pushA'), undefined);
    assert.equal(server.get('routine_days|pushA')?.plan, null);
    assert.deepEqual(server.get('routine_days|pullB')?.plan, protocolPlan('pullB'));
  });

  it('an old tab syncing logs cannot swallow a queued reset or skip another device’s edit', async () => {
    const server = new FakeServer();
    const browser = new Browser();
    let now = Date.parse('2026-11-23T08:00:00Z');
    const net = network(server, () => now);
    const tab = new Tab(browser, net.remote, () => now);
    await tab.engine.sync();
    now += 60_000;
    tab.store.swapExercise('pushA', 'push-a4', 'push-b4');
    await settle();
    assert.deepEqual(server.get('routine_days|pushA')?.plan, swapped());

    net.online = false;
    now += 60_000;
    tab.store.resetRoutineDay('pushA');
    await settle();
    assert.equal(tab.engine.pendingCount, 1);
    now += 60_000;
    server.push(toPushPayload([{ key: 'r|pullB', value: protocolPlan('pullB'), ts: now }]), now);

    // The pre-0009 engine replaces shadow with records it knows, confirms
    // its whole outbox and advances cursor. It leaves other fields alone.
    net.online = true;
    now += 60_000;
    const old = JSON.parse(browser.data.get('hb_sync_v1')!) as SyncMeta;
    old.shadow = flatten(emptyState());
    old.pending = {};
    old.cursor = server.pull(null, now).server_time;
    browser.data.set('hb_sync_v1', JSON.stringify(old));
    await tab.engine.sync();
    assert.equal(server.get('routine_days|pushA')?.plan, null);
    assert.deepEqual(tab.store.getState().routine.days.pullB, protocolPlan('pullB'));
  });

  it("before 0009 has run, edited days wait on the device (nothing else does), and go up once it has", async () => {
    const server = new FakeServer();
    server.hasRoutineDays = false;
    const phone = new Device(), laptop = new Device();
    const statuses: SyncStatus[] = [];
    const p = new SyncEngine(USER, phone.bridge, phone.remoteFor(server), phone.store, status => statuses.push(status), () => phone.time);
    const l = laptop.connect(USER, server);
    phone.edit(s => { edit(s, 'pushA', swapped()); tick(s, 'push-a1', 1); });
    await p.sync();
    assert.equal(server.get('checks|push-a1|1')?.checked, true, 'the tick went up as usual');
    assert.equal(server.get('routine_days|pushA'), undefined);
    assert.equal(p.pendingCount, 1, 'the edited day is still in the outbox, not lost');
    assert.notEqual(statuses.at(-1), 'synced', 'never claim that everything was saved while a day is waiting');
    await p.sync();
    assert.equal(p.pendingCount, 1, 'and stays there, sync after sync');

    server.hasRoutineDays = true; // Shrey runs 0009
    await p.sync();
    assert.equal(p.pendingCount, 0);
    assert.equal(statuses.at(-1), 'synced');
    await l.sync();
    assert.equal((dayOn(laptop, 'pushA')?.slots[3] as { exercise: string }).exercise, 'push-b4');
  });

  it('a reset stays queued across a restart if a database stops returning routine_days', async () => {
    const server = new FakeServer();
    const phone = new Device();
    const p = phone.connect(USER, server);
    phone.edit(s => edit(s, 'pushA', swapped()));
    await p.sync();
    server.hasRoutineDays = false;
    phone.edit(s => edit(s, 'pushA', null));
    await p.sync();
    assert.equal(p.pendingCount, 1);
    server.hasRoutineDays = true;
    const reloaded = phone.connect(USER, server);
    await reloaded.sync();
    assert.equal(reloaded.pendingCount, 0);
    assert.equal(server.get('routine_days|pushA')?.plan, null);
  });

  it('knowing the database has 0009 belongs to the device, so another account on it starts out knowing', async () => {
    const server = new FakeServer();
    const phone = new Device();
    await phone.connect(USER, server).sync();
    assert.equal(phone.stored?.routineDays, true);
    // The second account signs in offline: its first pull hasn't answered yet.
    phone.online = false;
    const o = phone.connect('user-2', server);
    phone.edit(s => edit(s, 'legsA', protocolPlan('legsA')));
    await o.sync();
    assert.equal(phone.stored?.owner, 'user-2');
    assert.equal(phone.stored?.routineDays, true);
  });

  it("through the real store: a swap on the phone shows on the laptop; a newer version's day is never sent back changed", async () => {
    const server = new FakeServer();
    const clock = { time: Date.parse('2026-11-23T08:00:00Z') };
    const net = network(server, () => clock.time);
    const phone = new Tab(new Browser(), net.remote, () => clock.time);
    const laptop = new Tab(new Browser(), net.remote, () => clock.time);
    await phone.engine.sync();
    await laptop.engine.sync();

    clock.time += 60_000;
    phone.store.toggleSet(protocolDay('pushA'), 'push-a4', 1);
    await phone.engine.sync();
    await laptop.engine.sync();
    assert.equal(laptop.store.getState().doneMap['push-a4-set1'], true);
    clock.time += 60_000;
    const change = phone.store.swapExercise('pushA', 'push-a4', 'push-b4');
    assert.ok(change.ok);
    await settle();
    await laptop.engine.sync();
    const slot = routineDay(laptop.store.getRoutine(), 'pushA')!.slots[3];
    assert.deepEqual([slot.key, slot.ex.key], ['push-a4', 'push-b4']);
    assert.equal(laptop.store.getState().doneMap['push-a4-set1'], undefined, "the swap cleared the slot's tick there too");

    clock.time += 60_000;
    change.undo();
    await settle();
    await laptop.engine.sync();
    assert.equal(laptop.store.getRoutine(), PROTOCOL, 'Undo puts the protocol back on both');
    assert.equal(laptop.store.getState().doneMap['push-a4-set1'], true);

    // A newer version saved Legs B on another device.
    const newer = { v: 2, slots: [{ slot: 'legs-b1', exercise: 'legs-b1', sets: 3, reps: '8-10', rir: '1-2', tempo: '3-1-1' }] };
    clock.time += 60_000;
    server.push({ checks: [], logs: [], notes: [], days: [], timers: [], routine_days: [{ day_id: 'legsB', plan: newer, ts: new Date(clock.time).toISOString() }] });
    const pushes = net.calls.push;
    await laptop.engine.sync();
    await settle();
    await laptop.engine.sync();
    assert.equal(routineDay(laptop.store.getRoutine(), 'legsB')!.readOnly, true);
    assert.deepEqual(server.get('routine_days|legsB')?.plan, newer, 'still exactly as the newer version saved it');
    assert.equal(net.calls.push, pushes, 'and the laptop sent nothing back');
    assert.equal(laptop.engine.pendingCount, 0);
  });

  it('Undo cannot overwrite a read-only day that arrived from another device after the edit', async () => {
    const server = new FakeServer();
    let now = Date.parse('2026-11-23T08:00:00Z');
    const tab = new Tab(new Browser(), network(server, () => now).remote, () => now);
    await tab.engine.sync();
    tab.store.swapExercise('pushA', 'push-a4', 'push-b4');
    await tab.engine.sync();
    now += 1000;
    const change = tab.store.resetRoutineDay('pushA');
    assert.ok(change.ok);
    await tab.engine.sync();
    now += 1000;
    const newer = { v: 2, slots: [] };
    server.push(toPushPayload([{ key: 'r|pushA', value: newer, ts: now }]), now);
    await tab.engine.sync();
    assert.equal(routineDay(tab.store.getRoutine(), 'pushA')?.readOnly, true);
    now += 1000;
    change.undo();
    await tab.engine.sync();
    assert.deepEqual(server.get('routine_days|pushA')?.plan, newer);
    assert.equal(tab.store.getState().routine.days.pushA, undefined);
  });
});

describe('your own exercises and open exercise IDs (0010)', () => {
  const USER = 'user-1';
  const OWN = 'u-7k2m9x4q';
  const def = (name: string, extra: object = {}) => ({ v: 1 as const, name, muscles: ['chest'], equipment: 'machine', ...extra });
  const make = (s: LegacyState, id: string, value: object | null) => {
    s.custom ??= { v: 1, items: {} };
    if (value) s.custom.items[id] = value as never;
    else delete s.custom.items[id];
  };

  it('own exercises and logs under library slugs go to records and back; malformed IDs never become records', () => {
    const s = emptyState();
    make(s, OWN, def('Plate-Loaded Press'));
    make(s, 'u-BAD', def('Not an own ID'));
    log(s, 'incline-barbell-press', '2026-11-20', 1, '80', '8');
    log(s, OWN, '2026-11-20', 1, '60', '10');
    log(s, 'push-a1', '2026-11-20', 1, '40', '12');
    log(s, 'Bad Key', '2026-11-20', 1, '40', '12');
    s.notesMap['incline-barbell-press'] = { '2026-11-20': 'Pins at 3' };
    const records = flatten(s);
    const keys = Object.keys(records).sort();
    assert.ok(keys.includes(`x|${OWN}`));
    assert.ok(!keys.some(k => k.includes('u-BAD') || k.includes('Bad Key')));
    assert.ok(keys.includes('l|incline-barbell-press|2026-11-20|1') && keys.includes(`l|${OWN}|2026-11-20|1`));
    assert.deepEqual(keys.filter(needsOpenIds), ['l|incline-barbell-press|2026-11-20|1', `l|${OWN}|2026-11-20|1`, 'n|incline-barbell-press|2026-11-20', `x|${OWN}`]);
    const rebuilt = applyChanges(emptyState(), Object.entries(records).map(([key, value]) => ({ key, value })));
    assert.deepEqual(flatten(rebuilt), records);

    const payload = toPushPayload([{ key: `x|${OWN}`, value: def('Press'), ts: 5 }, { key: 'x|u-00000000', value: null, ts: 6 }]);
    assert.deepEqual(payload.custom_exercises?.map(r => [r.exercise_id, r.def === null]), [[OWN, false], ['u-00000000', true]]);
    assert.equal(toPushPayload([{ key: 'c|push-a1|1', value: true, ts: 1 }]).custom_exercises, undefined);
    const back = fromPullResult({
      server_time: '', checks: [], logs: [], notes: [], days: [], settings: null,
      custom_exercises: [...payload.custom_exercises!, { exercise_id: 'u-junkjunk', def: { muscles: [] }, ts: '' }, { exercise_id: 'push-a1', def: def('X'), ts: '' }],
    });
    assert.deepEqual(back.map(c => [c.key, c.value === null]), [[`x|${OWN}`, false], ['x|u-00000000', true]], 'only a named definition or an explicit null');
  });

  it('a definition too big for the database stays on the device', () => {
    const big = def('Big', { cues: 'x'.repeat(3000) });
    assert.equal(toPushPayload([{ key: `x|${OWN}`, value: big, ts: 1 }]).custom_exercises, undefined);
  });

  it('before 0010 has run, own exercises and open-ID logs wait on the device (nothing else does), and go up once it has', async () => {
    const server = new FakeServer();
    server.hasOpenIds = false;
    const phone = new Device(), laptop = new Device();
    const statuses: SyncStatus[] = [];
    const p = new SyncEngine(USER, phone.bridge, phone.remoteFor(server), phone.store, status => statuses.push(status), () => phone.time);
    phone.edit(s => {
      make(s, OWN, def('Plate-Loaded Press'));
      log(s, OWN, '2026-11-23', 1, '60', '10');
      log(s, 'incline-barbell-press', '2026-11-23', 1, '80', '8');
      log(s, 'push-a1', '2026-11-23', 1, '40', '12');
      tick(s, 'push-a1', 1);
    });
    await p.sync();
    assert.equal(server.get('logs|push-a1|2026-11-23|1')?.weight, 40, 'the protocol log went up as usual');
    assert.equal(server.get('checks|push-a1|1')?.checked, true);
    assert.equal(server.get('logs|incline-barbell-press|2026-11-23|1'), undefined);
    assert.equal(server.get(`custom_exercises|${OWN}`), undefined);
    assert.equal(p.pendingCount, 3, 'waiting in the outbox, not lost and not refused');
    assert.notEqual(statuses.at(-1), 'synced');
    await p.sync();
    assert.equal(p.pendingCount, 3);

    server.hasOpenIds = true; // the migration runs
    await p.sync();
    assert.equal(p.pendingCount, 0);
    assert.equal(statuses.at(-1), 'synced');
    assert.equal((server.get(`custom_exercises|${OWN}`)?.def as { name: string }).name, 'Plate-Loaded Press');
    await laptop.connect(USER, server).sync();
    assert.equal((laptop.state.custom?.items[OWN] as { name?: string } | undefined)?.name, 'Plate-Loaded Press');
    assert.equal(Number(laptop.state.logMap['incline-barbell-press']?.['2026-11-23']?.[1]?.w), 80);
    assert.equal(Number(laptop.state.logMap[OWN]?.['2026-11-23']?.[1]?.w), 60);
  });

  it('the later edit wins on either device; an archive travels like any edit', async () => {
    const server = new FakeServer();
    const phone = new Device(), laptop = new Device();
    const p = phone.connect(USER, server), l = laptop.connect(USER, server);
    phone.edit(s => make(s, OWN, def('Press')));
    await p.sync();
    await l.sync();
    phone.edit(s => make(s, OWN, def('Chest Press')), 1);
    laptop.edit(s => make(s, OWN, def('Press', { archived: true })), 5);
    await p.sync();
    await l.sync();
    await p.sync();
    for (const d of [phone, laptop]) assert.deepEqual(d.state.custom?.items[OWN], def('Press', { archived: true }));
  });

  it('knowing the database has 0010 is remembered, and an older tab can’t see waiting records as deletions', async () => {
    const browser = new Browser();
    const server = new FakeServer();
    server.hasOpenIds = false;
    let now = Date.parse('2026-11-23T08:00:00Z');
    const tab = new Tab(browser, network(server, () => now).remote, () => now);
    await tab.engine.sync();
    now += 60_000;
    tab.store.createExercise({ v: 1, name: 'Plate-Loaded Press', muscles: ['chest'], equipment: 'machine' }, OWN);
    await settle();
    await tab.engine.sync();
    const meta = JSON.parse(browser.data.get('hb_sync_v1')!) as Record<string, unknown>;
    assert.ok(!JSON.stringify(meta.shadow ?? {}).includes(OWN), 'kept out of the fields older versions read');
    assert.ok(JSON.stringify(meta.openSync ?? {}).includes(OWN), 'kept in its own sidecar');
    server.hasOpenIds = true;
    now += 60_000;
    await tab.engine.sync();
    assert.equal(tab.engine.pendingCount, 0);
    assert.equal((server.get(`custom_exercises|${OWN}`)?.def as { name: string }).name, 'Plate-Loaded Press');
    assert.equal((JSON.parse(browser.data.get('hb_sync_v1')!) as SyncMeta).openIds, true);
  });
});
