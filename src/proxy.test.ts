/**
 * The front door and the sign-in gates (src/proxy.ts), run for real with
 * a stand-in Supabase project (npm run test:unit): a session cookie signed
 * with a key made here, and that key served where Supabase publishes its
 * keys. No network, no real database.
 */
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { NextRequest } from 'next/server';

const PROJECT = 'abcdefghijklmnop';
const SUPABASE_URL = `https://${PROJECT}.supabase.co`;
const COOKIE = `sb-${PROJECT}-auth-token`;
const SITE = 'https://ecorche.app';
const KID = 'test-key';

// The proxy reads its settings when it loads, so they go in first.
process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';

let proxy: (request: NextRequest) => Promise<Response>;
let privateKey: KeyObject;
let realFetch: typeof fetch;
/** What the stand-in Supabase does when asked for its keys: answer, or be out of reach. */
let supabaseReachable = true;

const b64url = (data: string | Buffer) => Buffer.from(data).toString('base64url');

/** An access token as Supabase would sign it (ES256), for user "u1". */
function accessToken(expiresInSeconds = 3600): string {
  const header = b64url(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: KID }));
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const payload = b64url(JSON.stringify({ sub: 'u1', aud: 'authenticated', role: 'authenticated', exp, iat: exp - 3600 }));
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  return `${header}.${payload}.${b64url(signature)}`;
}

/** The session cookie a signed-in browser sends (how @supabase/ssr writes it). */
function sessionCookie(token = accessToken()): string {
  const session = {
    access_token: token,
    refresh_token: 'refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'lifter@example.com' },
  };
  return `${COOKIE}=base64-${b64url(JSON.stringify(session))}`;
}

async function visit(path: string, cookie?: string) {
  const response = await proxy(new NextRequest(new URL(path, SITE), { headers: cookie ? { cookie } : {} }));
  const location = response.headers.get('location');
  return { status: response.status, location: location ? location.replace(SITE, '') : null };
}

before(async () => {
  const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  privateKey = pair.privateKey;
  const jwk = { ...pair.publicKey.export({ format: 'jwk' }), kid: KID, alg: 'ES256', use: 'sig' };
  realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!supabaseReachable) throw new TypeError('fetch failed');
    if (url === `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`) {
      return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({ message: 'not here' }), { status: 404, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  ({ proxy } = await import('./proxy'));
});

after(() => {
  globalThis.fetch = realFetch;
});

describe('the front door', () => {
  it('shows the long page to anyone who is not signed in', async () => {
    assert.deepEqual(await visit('/'), { status: 200, location: null });
  });

  it('sends a signed-in lifter from "/" straight to Train', async () => {
    assert.deepEqual(await visit('/', sessionCookie()), { status: 307, location: '/train' });
  });

  it('treats a forged session, or a cookie that is no session, as signed out', async () => {
    // Signed with some other key: the right shape, the wrong signature.
    const [header, payload] = accessToken().split('.');
    const otherKey = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    const badSignature = sign('sha256', Buffer.from(`${header}.${payload}`), { key: otherKey, dsaEncoding: 'ieee-p1363' });
    const forged = sessionCookie(`${header}.${payload}.${b64url(badSignature)}`);
    assert.deepEqual(await visit('/', forged), { status: 200, location: null });
    assert.deepEqual(await visit('/train', forged), { status: 307, location: '/login?next=%2Ftrain' });
    assert.deepEqual(await visit('/train', `${COOKIE}=base64-${b64url('{"access_token":"x.y.z"}')}`), { status: 307, location: '/login?next=%2Ftrain' });
  });
});

describe('the app pages that need an account (full access, decided 29 Nov 2026)', () => {
  for (const page of ['/train', '/week', '/you']) {
    it(`${page} sends visitors who aren't signed in to sign in, then back`, async () => {
      assert.deepEqual(await visit(page), { status: 307, location: `/login?next=${encodeURIComponent(page)}` });
    });
    it(`${page} opens for a signed-in lifter`, async () => {
      assert.deepEqual(await visit(page, sessionCookie()), { status: 200, location: null });
    });
  }

  it("keeps the query, but not Next.js's own page-fetch parameter", async () => {
    assert.equal((await visit('/week?from=mail&_rsc=abc123')).location, `/login?next=${encodeURIComponent('/week?from=mail')}`);
  });

  it('the long page, Program, Learn, sign-in and the legal pages stay open to everyone', async () => {
    for (const page of ['/', '/program', '/learn', '/learn/volume', '/login', '/privacy', '/terms']) {
      assert.deepEqual(await visit(page), { status: 200, location: null }, page);
    }
  });

  it('a signed-in lifter can still read Program and Learn', async () => {
    assert.deepEqual(await visit('/learn/tempo', sessionCookie()), { status: 200, location: null });
  });

  it('lets the page decide when Supabase is out of reach, rather than signing anyone out', async () => {
    supabaseReachable = false;
    try {
      // A fresh key id, so the check can't use the keys fetched earlier.
      const [h, p, s] = accessToken().split('.');
      const header = b64url(JSON.stringify({ ...JSON.parse(Buffer.from(h, 'base64url').toString()), kid: 'another-key' }));
      const cookie = sessionCookie(`${header}.${p}.${s}`);
      assert.deepEqual(await visit('/', cookie), { status: 200, location: null });
      assert.deepEqual(await visit('/train', cookie), { status: 200, location: null });
    } finally {
      supabaseReachable = true;
    }
  });
});
