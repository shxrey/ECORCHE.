import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CATALOG_LIBRARY } from '@/content/catalog';
import { measure, renderView, repLength, tempoOf } from '@/lib/formDemo/demo';
import { demosFor } from './index';
import { BATCH7 } from './libraryBatch7';

describe('Batch 7 arms and forearms', () => {
  test('18 unique catalog lifts, each published on its own exercise', () => {
    assert.equal(BATCH7.length, 18);
    assert.equal(new Set(BATCH7.map(d => d.id)).size, 18);
    for (const { id } of BATCH7) {
      assert.ok(CATALOG_LIBRARY[id], id);
      assert.deepEqual(demosFor(id, true).map(d => d.id), [id], id);
      assert.deepEqual(demosFor(id, false).map(d => d.id), [id], id);
    }
  });

  for (const d of BATCH7) {
    test(`${d.id} fits and reaches in all modes, with a warning for each mistake`, () => {
      const errors = d.mistakes.map(m => m.id);
      assert.equal(errors.length, 2);
      assert.equal(new Set(['right', ...errors]).size, 3);
      assert.equal(d.steps.length, 3);
      for (const s of d.steps) assert.ok(s.text.length > 20 && s.at < repLength(tempoOf(d, 'right')));
      const [[x, y, width, height]] = measure(d);
      for (const mode of ['right', ...errors]) {
        const duration = repLength(tempoOf(d, mode));
        let warned = false;
        for (let i = 0; i < 32; i++) {
          const frame = renderView(d, 0, duration * i / 32, mode, { step: -1, allMarkers: true, still: true });
          const [left, top, right, bottom] = frame.bounds;
          assert.ok(left >= x && top >= y && right <= x + width && bottom <= y + height, mode);
          for (const side of ['R', 'L'] as const) {
            assert.ok(frame.pose.arms[side].miss < 0.6 && frame.pose.legs[side].miss < 0.6, mode);
          }
          warned ||= frame.svg.includes('fd-warn');
        }
        assert.equal(warned, mode !== 'right', mode);
      }
    });
  }
});
