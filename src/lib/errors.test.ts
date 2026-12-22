/** Error reports from phones (npm run test:unit). The database side: supabase/tests/rls.test.mjs. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { buildReport, describeRejection, isWorthReporting, type CaughtError, type Where } from './errors';

const where: Where = { href: 'https://ecorche.app/train?from=pwa#pushB', userAgent: 'Mozilla/5.0 (iPhone)', version: 'abc1234', online: true };
const ours: CaughtError = {
  kind: 'error',
  message: "TypeError: undefined is not an object (evaluating 'a.b')",
  source: 'https://ecorche.app/_next/static/chunks/0siqf8.js',
  line: 1,
  column: 2042,
  stack: 'f@https://ecorche.app/_next/static/chunks/0siqf8.js:1:2042',
};

describe('which errors are sent', () => {
  test("an error in the site's own code is", () => {
    assert.equal(isWorthReporting(ours, where), true);
    assert.equal(isWorthReporting({ kind: 'rejection', message: 'Error: sync failed' }, where), true);
  });

  test("not other sites' scripts, browser extensions or harmless browser warnings", () => {
    assert.equal(isWorthReporting({ kind: 'error', message: 'Script error.' }, where), false);
    assert.equal(isWorthReporting({ ...ours, source: 'https://ads.example.com/x.js' }, where), false);
    assert.equal(isWorthReporting({ ...ours, source: 'chrome-extension://abc/content.js' }, where), false);
    assert.equal(isWorthReporting({ ...ours, stack: 'at x (safari-web-extension://abc/inject.js:1:1)' }, where), false);
    assert.equal(isWorthReporting({ kind: 'error', message: 'ResizeObserver loop completed with undelivered notifications.' }, where), false);
    assert.equal(isWorthReporting({ kind: 'rejection', message: 'AbortError: The operation was aborted.' }, where), false);
    assert.equal(isWorthReporting({ kind: 'error', message: '   ' }, where), false);
  });

  test('a network failure is sent only while the phone says it is online', () => {
    const failed: CaughtError = { kind: 'rejection', message: 'TypeError: Load failed' };
    assert.equal(isWorthReporting(failed, where), true);
    assert.equal(isWorthReporting(failed, { ...where, online: false }), false);
  });

  test('a routine fragment in exception details never goes into a report', () => {
    for (const key of ['message', 'source', 'stack']) {
      assert.equal(isWorthReporting({ ...ours, [key]: 'https://ecorche.app/program#routine=abc' }, where), false);
    }
  });
});

describe('what a report holds', () => {
  test("the message, where in the code, the page's path only, the browser and the version", () => {
    assert.deepEqual(buildReport(ours, where), {
      p_kind: 'error',
      p_message: "TypeError: undefined is not an object (evaluating 'a.b')",
      p_source: '/_next/static/chunks/0siqf8.js:1:2042',
      p_stack: 'f@/_next/static/chunks/0siqf8.js:1:2042',
      p_page: '/train',
      p_user_agent: 'Mozilla/5.0 (iPhone)',
      p_app_version: 'abc1234',
    });
  });

  test('every field is cut to the length the database keeps', () => {
    const r = buildReport({ kind: 'error', message: 'x'.repeat(900), stack: 'y'.repeat(9000) }, { ...where, userAgent: 'u'.repeat(900), version: undefined });
    assert.equal(r.p_message.length, 500);
    assert.equal(r.p_stack!.length, 2000);
    assert.equal(r.p_user_agent.length, 300);
    assert.equal(r.p_source, null);
    assert.equal(r.p_app_version, null);
  });

  test('a rejection is described whatever it was rejected with', () => {
    const e = new TypeError('Load failed');
    assert.equal(describeRejection(e).message, 'TypeError: Load failed');
    assert.equal(describeRejection('plain text').message, 'plain text');
    assert.equal(describeRejection({ code: 42 }).message, '{"code":42}');
    assert.equal(describeRejection(undefined).message, 'undefined');
  });
});
