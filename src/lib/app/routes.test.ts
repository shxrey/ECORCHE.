/** Who may open which page, and where old links go (npm run test:unit). The server side: src/proxy.test.ts. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { legacyAnchorTarget, loginUrl, needsAccount, safeNext } from './routes';

describe('pages that need an account', () => {
  it('are Train, Week and You', () => {
    for (const path of ['/train', '/week', '/you', '/you/anything']) assert.equal(needsAccount(path), true, path);
  });

  it('are not the long page, Program, Learn or the sign-in and legal pages', () => {
    for (const path of ['/', '/program', '/learn', '/learn/volume', '/login', '/privacy', '/terms', '/trainer', '/weekly']) {
      assert.equal(needsAccount(path), false, path);
    }
  });
});

describe('the address to return to after signing in', () => {
  it('keeps same-site addresses, with their query and hash', () => {
    assert.equal(safeNext('/week'), '/week');
    assert.equal(safeNext('/train?x=1#pushB'), '/train?x=1#pushB');
  });

  it('never leaves the site', () => {
    for (const evil of ['//evil.com', '/\\evil.com', '/\\/evil.com', 'https://evil.com', 'javascript:alert(1)', 'evil.com', '']) {
      assert.equal(safeNext(evil), '/train', evil);
    }
    assert.equal(safeNext(null), '/train');
    assert.equal(safeNext(undefined, '/'), '/');
  });

  it('is carried to the sign-in page, encoded', () => {
    assert.equal(loginUrl('/week'), '/login?next=%2Fweek');
    assert.equal(loginUrl('/train#pushB'), '/login?next=%2Ftrain%23pushB');
    assert.equal(loginUrl('/program#routine=abc'), '/login?next=%2Fprogram#routine=abc');
    assert.equal(loginUrl('//evil.com'), '/login?next=%2Ftrain');
  });
});

describe("the long page's old section links", () => {
  it('go to the app page that holds that section now', () => {
    assert.equal(legacyAnchorTarget('#volume'), '/learn/volume');
    assert.equal(legacyAnchorTarget('#gauge'), '/learn/intensity');
    assert.equal(legacyAnchorTarget('#protocol'), '/learn/tempo');
    assert.equal(legacyAnchorTarget('#anatomy'), '/learn/anatomy');
    assert.equal(legacyAnchorTarget('#sources'), '/learn/sources');
    assert.equal(legacyAnchorTarget('#standards'), '/program#standards');
    assert.equal(legacyAnchorTarget('#tracker'), '/train');
    assert.equal(legacyAnchorTarget('#workout'), '/train');
  });

  it("keep a workout day's address", () => {
    assert.equal(legacyAnchorTarget('#workoutPushB'), '/train#pushB');
    assert.equal(legacyAnchorTarget('#workoutlegsa'), '/train#legsA');
  });

  it('leave days and anything else alone', () => {
    for (const hash of ['', '#', '#pushB', '#legsA', '#nothing', '#constructor', '#__proto__']) {
      assert.equal(legacyAnchorTarget(hash), null, hash);
    }
  });
});
