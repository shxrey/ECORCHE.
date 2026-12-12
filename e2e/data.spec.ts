import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { EXERCISE_IDS, PROTOCOL, slotKeysOf } from '../src/lib/routine/routine';
import { applyBackup, readBackup } from '../src/lib/training/backup';
import type { TrainingState } from '../src/lib/training/types';
import { confirmDialog, dateKey, dot, expand, goTo, openApp, openHome, openPage, seed, tickWithoutNumbers, weightBox } from './helpers';
import { NOW, randomData, TODAY } from './random-data';

const yesterday = dateKey(-1);

// ---------- every backup format, imported through the page ----------

// The committed example files, plus real ones from BACKUP_DIR=<folder> (never
// commit those: the repo is public; only "your backup #N" is printed).
const fixtureDir = join(process.cwd(), 'src/lib/training/fixtures');
const backupFiles = [
  ...readdirSync(fixtureDir).filter((f) => f.endsWith('.json')).map((f) => ({ name: f, path: join(fixtureDir, f) })),
  ...(process.env.BACKUP_DIR
    ? readdirSync(process.env.BACKUP_DIR).filter((f) => f.endsWith('.json')).map((f, i) => ({ name: `your backup #${i + 1}`, path: join(process.env.BACKUP_DIR!, f) }))
    : []),
];
const KNOWN = { exercises: EXERCISE_IDS, slots: slotKeysOf(PROTOCOL) };

for (const file of backupFiles) {
  test(`importing ${file.name} gives what the backup module works out`, async ({ page }) => {
    const { seed: existing, state } = randomData(7, 'kg'); // progress already on the device: replaced or kept
    await page.clock.setFixedTime(NOW);
    await seed(page, existing);
    await openPage(page, '/you');
    await page.locator('#importFileInput').setInputFiles(file.path);
    await confirmDialog(page);
    await expect(page.locator('#toastStack')).toContainText('Progress imported successfully.');
    const shown = await page.evaluate(() => (window as unknown as { __training: { readState(): TrainingState } }).__training.readState());

    const read = readBackup(readFileSync(file.path, 'utf8'), KNOWN, TODAY);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(shown).toEqual(JSON.parse(JSON.stringify(applyBackup(state, read.contents))));
  });
}

test.describe('backups and exports', () => {
  test('Export Backup saves everything, and importing it on a fresh device restores it', async ({ page, browser }) => {
    test.slow(); // two full page loads
    await seed(page, { logMap: { 'legs-a1': { [yesterday]: { 1: { w: '100', r: '8', rir: '1' } } } } });
    await openApp(page);
    await tickWithoutNumbers(page, 'legs-a2', 1);
    await goTo(page, 'You');

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export Backup' }).click()]);
    expect(download.suggestedFilename()).toBe(`ecorche-backup-${dateKey(0)}.json`);
    const file = await download.path();
    const backup = JSON.parse(readFileSync(file, 'utf8'));
    expect(backup).toMatchObject({
      app: 'hypertrophy-blueprint',
      schemaVersion: 3,
      doneMap: { 'legs-a2-set1': true },
      logMap: { 'legs-a1': { [yesterday]: { 1: { w: '100', r: '8', rir: '1' } } } },
      preferences: { autoRestEnabled: true, audioEnabled: true, weightUnit: 'kg' },
    });

    // A brand-new browser (another phone): import the file.
    const fresh = await browser.newPage();
    await openPage(fresh, '/you');
    await fresh.locator('#importFileInput').setInputFiles(file);
    await confirmDialog(fresh);
    await expect(fresh.locator('#toastStack')).toContainText('Progress imported successfully.');
    await goTo(fresh, 'Train');
    // Train opens on the session after the one started (Push A): back to Legs A.
    await fresh.locator('.tracker-day-card', { hasText: 'Leg Day A' }).click();
    await expect(dot(fresh, 'legs-a2', 1)).toHaveClass(/done/);
    await expand(fresh, 'legs-a1');
    await expect(weightBox(fresh, 'legs-a1', 1)).toHaveValue('100');
    await fresh.close();
  });

  test('a file that is not a backup is refused and changes nothing', async ({ page }) => {
    await openApp(page);
    await tickWithoutNumbers(page, 'legs-a1', 1);
    await goTo(page, 'You');
    await page.locator('#importFileInput').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
    await expect(page.locator('#toastStack')).toContainText(/not look like|could not import/i);
    await goTo(page, 'Train');
    await expect(dot(page, 'legs-a1', 1)).toHaveClass(/done/);
  });

  test('Export CSV has a header and one row per logged set', async ({ page }) => {
    await seed(page, { logMap: { 'legs-a1': { [yesterday]: { 1: { w: '100', r: '8', rir: '1' }, 2: { w: '102.5', r: '6', rir: '' } } } } });
    await openPage(page, '/you');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()]);
    expect(download.suggestedFilename()).toBe(`ecorche-log-${dateKey(0)}.csv`);
    const lines = readFileSync(await download.path(), 'utf8').split('\r\n');
    expect(lines).toEqual(['date,exercise,set,weight_kg,reps,rir', `${yesterday},legs-a1,1,100,8,1`, `${yesterday},legs-a1,2,102.5,6,`]);
  });

  test("View History counts this week's sets", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 10, 25, 15, 0));
    await openApp(page);
    await tickWithoutNumbers(page, 'legs-a1', 1);
    await tickWithoutNumbers(page, 'legs-a1', 2);
    await goTo(page, 'Week');
    await page.getByRole('button', { name: 'View History' }).click();
    await expect(page.locator('#historyModalOverlay')).toHaveClass(/open/);
    await expect(page.locator('#histThisWeek')).toContainText('2');
  });

  // Old-page bug, fixed in the rebuild: the week's start kept the current
  // time of day, so on a Sunday afternoon that morning's sets counted as last
  // week and "this week" read 0. (Every other day, weeks already ran
  // Monday–Sunday.)
  test("on a Sunday, View History counts that day's sets in this week", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 10, 29, 15, 0)); // Sunday
    await openApp(page);
    await tickWithoutNumbers(page, 'legs-a1', 1);
    await goTo(page, 'Week');
    await page.getByRole('button', { name: 'View History' }).click();
    await expect(page.locator('#histThisWeek')).toHaveText('1');
  });

  test('View History draws the last 14 days, today last, and closes with ✕, Escape or the backdrop', async ({ page }) => {
    await seed(page, { sessionsMap: { [dateKey(-3)]: 4, [dateKey(-20)]: 9 } });
    await openApp(page);
    await tickWithoutNumbers(page, 'legs-a1', 1);
    await tickWithoutNumbers(page, 'legs-a1', 2);
    await goTo(page, 'Week');
    const dialog = page.locator('#historyModalOverlay');
    const bars = page.locator('#historySparkline .hs-bar');

    await page.getByRole('button', { name: 'View History' }).click();
    await expect(dialog).toHaveClass(/open/);
    await expect(bars).toHaveCount(14);
    await expect(bars.nth(13)).toHaveAttribute('title', `${dateKey(0)}: 2 sets`);
    await expect(bars.nth(13)).not.toHaveClass(/empty/);
    await expect(bars.nth(10)).toHaveAttribute('title', `${dateKey(-3)}: 4 sets`);
    await expect(bars.nth(10)).toHaveAttribute('style', /height: 74px/); // the busiest day is full height
    await expect(bars.nth(0)).toHaveClass(/empty/);
    await expect(bars.nth(0)).toHaveAttribute('style', /height: 3px/);

    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).not.toHaveClass(/open/);
    await page.getByRole('button', { name: 'View History' }).click();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toHaveClass(/open/);
    await page.getByRole('button', { name: 'View History' }).click();
    await dialog.click({ position: { x: 5, y: 5 } });
    await expect(dialog).not.toHaveClass(/open/);
  });

  test('cancelling an import changes nothing', async ({ page }) => {
    await openApp(page);
    await tickWithoutNumbers(page, 'legs-a1', 1);
    await goTo(page, 'You');
    const other = { app: 'hypertrophy-blueprint', schemaVersion: 3, doneMap: { 'push-a1-set1': true } };
    await page.locator('#importFileInput').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(other)) });
    const dialog = page.locator('#confirmModalOverlay');
    await expect(dialog).toHaveClass(/open/);
    await expect(page.locator('#confirmModalMessage')).toHaveText(/^This backup contains 1 completed set\. Importing will replace/);
    await dialog.locator('.confirm-modal-actions').getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).not.toHaveClass(/open/);
    await goTo(page, 'Train');
    await expect(dot(page, 'legs-a1', 1)).toHaveClass(/done/);
    await expect(dot(page, 'push-a1', 1)).not.toHaveClass(/done/);
  });

  test('broken daily set counts and preferences in a backup are dropped; the rest imports', async ({ page }) => {
    await seed(page, { sessionsMap: { [yesterday]: 4 } });
    await openPage(page, '/you');
    const file = {
      app: 'hypertrophy-blueprint',
      schemaVersion: 3,
      doneMap: { 'legs-a1-set1': true },
      sessionsMap: { '2026-11-13': 24, '2026-02-30': 5, '2026-11-14': '12', '2026-11-15': 2.5, '2026-11-16': -1, '2026-11-18': 2001, 'not-a-day': 3 },
      preferences: { autoRestEnabled: 'no', audioEnabled: false, weightUnit: 'stone', highContrast: true },
    };
    await page.locator('#importFileInput').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await expect(page.locator('#confirmModalMessage')).toHaveText(/^This backup contains 1 completed set, your saved preferences\./);
    await confirmDialog(page);
    await expect(page.locator('#toastStack')).toContainText('Progress imported successfully.');
    const shown = await page.evaluate(() => (window as unknown as { __training: { readState(): TrainingState } }).__training.readState());
    expect(shown.doneMap).toEqual({ 'legs-a1-set1': true });
    expect(shown.sessionsMap).toEqual({ '2026-11-13': 24 });
    expect(shown.prefs).toMatchObject({ autoRest: true, audio: false, highContrast: false, unit: 'kg' });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('hb_state_v1') ?? '{}').sessionsMap);
    expect(saved).toEqual({ '2026-11-13': 24 });
  });

  test('daily set counts or preferences that are not even an object are ignored: the current ones stay', async ({ page }) => {
    await seed(page, { sessionsMap: { [yesterday]: 4 } });
    await openPage(page, '/you');
    const file = { app: 'hypertrophy-blueprint', schemaVersion: 3, doneMap: { 'legs-a1-set1': true }, sessionsMap: [24, 3], preferences: 'lb' };
    await page.locator('#importFileInput').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await expect(page.locator('#confirmModalMessage')).toHaveText(/^This backup contains 1 completed set\. Importing will replace/);
    await confirmDialog(page);
    await expect(page.locator('#toastStack')).toContainText('Progress imported successfully.');
    const shown = await page.evaluate(() => (window as unknown as { __training: { readState(): TrainingState } }).__training.readState());
    expect(shown.sessionsMap).toEqual({ [yesterday]: 4 });
    expect(shown.prefs).toMatchObject({ autoRest: true, audio: true, unit: 'kg' });
  });

  test("a copy of another account's log that an older version left on the device is removed", async ({ page }) => {
    const copy = JSON.stringify({ owner: 'someone-else', savedAt: '2026-12-01T10:00:00.000Z', state: { doneMap: { 'legs-a1-set1': true } } });
    const leftover = () => page.evaluate(() => localStorage.getItem('hb_sync_backup_v1'));
    await seed(page, { extra: { hb_sync_backup_v1: copy } });
    await openHome(page);
    await expect.poll(leftover).toBeNull();
    await page.evaluate((c) => localStorage.setItem('hb_sync_backup_v1', c), copy);
    await openPage(page, '/train');
    await expect.poll(leftover).toBeNull();
  });

  test('a file over 5 MB is refused', async ({ page }) => {
    await openPage(page, '/you');
    await page.locator('#importFileInput').setInputFiles({ name: 'big.json', mimeType: 'application/json', buffer: Buffer.alloc(5 * 1024 * 1024 + 1, 32) });
    await expect(page.locator('#toastStack')).toContainText('That file is too large to be a valid backup.');
    await expect(page.locator('#confirmModalOverlay')).not.toHaveClass(/open/);
  });
});

/** Stands in for Chrome's save dialog: the "file" is a list of what was written to it. */
async function fakeSaveDialog(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __backupWrites: string[]; __pickerName?: string; showSaveFilePicker: unknown };
    w.__backupWrites = [];
    w.showSaveFilePicker = async (options: { suggestedName: string }) => {
      w.__pickerName = options.suggestedName;
      return {
        createWritable: async () => {
          let text = '';
          return {
            write: async (chunk: string) => {
              text += chunk;
            },
            close: async () => {
              w.__backupWrites.push(text);
            },
          };
        },
      };
    };
  });
}

const backupWrites = (page: Page) =>
  page.evaluate(() => (window as unknown as { __backupWrites: string[] }).__backupWrites.map((t) => JSON.parse(t) as { app: string; doneMap: Record<string, boolean> }));

test.describe('auto-backup', () => {
  test('writes the chosen file at once and 5 seconds after a change, while the lifter trains, until turned off', async ({ page }) => {
    await fakeSaveDialog(page);
    await page.clock.install();
    await openPage(page, '/you');
    const button = page.locator('#autoBackupBtn');

    await button.click();
    await expect(button).toHaveText('Auto-Backup: On');
    await expect(button).toHaveClass(/active-toggle/);
    await expect(page.locator('#toastStack')).toContainText('Auto-backup enabled for this session.');
    expect(await page.evaluate(() => (window as unknown as { __pickerName: string }).__pickerName)).toBe('ecorche-autobackup.json');
    let writes = await backupWrites(page);
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ app: 'hypertrophy-blueprint', doneMap: {} });

    await goTo(page, 'Train');
    await tickWithoutNumbers(page, 'legs-a1', 1);
    await tickWithoutNumbers(page, 'legs-a1', 2);
    await page.clock.runFor(6000);
    await expect.poll(async () => (await backupWrites(page)).length).toBe(2); // two sets ticked, one write
    writes = await backupWrites(page);
    expect(writes[1].doneMap).toEqual({ 'legs-a1-set1': true, 'legs-a1-set2': true });

    await goTo(page, 'You');
    await button.click();
    await expect(button).toHaveText('Enable Auto-Backup');
    await expect(button).not.toHaveClass(/active-toggle/);
    await expect(page.locator('#toastStack')).toContainText('Auto-backup turned off.');
    await goTo(page, 'Train');
    await tickWithoutNumbers(page, 'legs-a1', 3);
    await page.clock.runFor(6000);
    expect(await backupWrites(page)).toHaveLength(2);
  });

  test('a browser without the save dialog is told so, and nothing turns on', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'showSaveFilePicker', { value: undefined, configurable: true }));
    await openPage(page, '/you');
    await page.locator('#autoBackupBtn').click();
    await expect(page.locator('#toastStack')).toContainText('Auto-backup needs a browser with File System Access support');
    await expect(page.locator('#autoBackupBtn')).toHaveText('Enable Auto-Backup');
  });
});
