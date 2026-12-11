/**
 * The emailed sign-in link (/auth/confirm) and its "Sign in" button
 * (/auth/confirm/verify), run for real against a stand-in Supabase project
 * (npm run test:unit). Every request that reaches "Supabase" is recorded, so
 * the tests can show the one-time token is used only when the button is
 * pressed, never when the link is merely opened (as email link scanners do).
 */
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';

const PROJECT = 'abcdefghijklmnop';
const SUPABASE_URL = `https://${PROJECT}.supabase.co`;
const COOKIE = `sb-${PROJECT}-auth-token`;
const SITE = 'https://ecorche.app';
const GOOD_TOKEN = 'pkce_good-token-hash';

// The routes read their settings when they load, so they go in first.
process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';

type Page = (props: { searchParams: Promise<Record<string, string>> }) => Promise<ReactElement>;
let ConfirmPage: Page;
let POST: (request: NextRequest) => Promise<Response>;
let realFetch: typeof fetch;
/** Every request that reached the stand-in Supabase: "/auth/v1/verify {…body}". */
let calls: { path: string; body: Record<string, unknown> }[] = [];
/** Tokens the stand-in has already accepted once: a used link stays used. */
let used = new Set<string>();

function session() {
  const now = Math.floor(Date.now() / 1000);
  return {
    access_token: 'header.payload.signature',
    refresh_token: 'refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: now + 3600,
    user: { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'lifter@example.com' },
  };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

before(async () => {
  realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    calls.push({ path: url.pathname, body });
    if (url.origin === SUPABASE_URL && url.pathname === '/auth/v1/verify') {
      if (body.token_hash !== GOOD_TOKEN || used.has(body.token_hash)) {
        return json({ code: 403, error_code: 'otp_expired', msg: 'Email link is invalid or has expired' }, 403);
      }
      used.add(body.token_hash);
      return json(session());
    }
    return json({ message: 'not here' }, 404);
  }) as typeof fetch;
  ({ default: ConfirmPage } = (await import('./page')) as unknown as { default: Page });
  ({ POST } = await import('./verify/route'));
});

after(() => {
  globalThis.fetch = realFetch;
});

beforeEach(() => {
  calls = [];
  used = new Set();
});

/** Opening the emailed link: the page's HTML, as the server sends it. */
async function open(params: Record<string, string>): Promise<string> {
  const page = await ConfirmPage({ searchParams: Promise.resolve(params) });
  return renderToStaticMarkup(createElement('div', null, page));
}

/** Pressing "Sign in": the form's POST. */
async function press(fields: Record<string, string>, headers: Record<string, string> = { 'sec-fetch-site': 'same-origin' }) {
  const response = await POST(
    new NextRequest(`${SITE}/auth/confirm/verify`, {
      method: 'POST',
      body: new URLSearchParams(fields),
      headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
    }),
  );
  const location = response.headers.get('location');
  const sessionCookie = response.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE}=`) && !c.startsWith(`${COOKIE}=;`));
  return { status: response.status, location: location ? location.replace(SITE, '') : null, signedIn: !!sessionCookie };
}

/** Pulls the hidden fields out of the page's form. */
function hiddenFields(html: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [, name, value] of html.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)"\/>/g)) fields[name] = value;
  return fields;
}

const verifyCalls = () => calls.filter((c) => c.path === '/auth/v1/verify');

describe('opening the sign-in link', () => {
  it('shows a "Sign in" button and uses nothing up: no request reaches Supabase', async () => {
    const html = await open({ token_hash: GOOD_TOKEN, type: 'email' });
    assert.match(html, /<form class="auth-form" action="\/auth\/confirm\/verify" method="post">/);
    assert.match(html, /<button class="auth-btn" type="submit">Sign in<\/button>/);
    assert.deepEqual(hiddenFields(html), { token_hash: GOOD_TOKEN, type: 'email', next: '/train' });
    assert.equal(calls.length, 0);
  });

  it('opened again and again (a link scanner, then the lifter), the token still works once the button is pressed', async () => {
    for (let i = 0; i < 3; i++) await open({ token_hash: GOOD_TOKEN, type: 'email' });
    assert.equal(calls.length, 0);
    const html = await open({ token_hash: GOOD_TOKEN, type: 'email' });
    assert.deepEqual(await press(hiddenFields(html)), { status: 303, location: '/train', signedIn: true });
    assert.equal(verifyCalls().length, 1);
    const { token_hash, type } = verifyCalls()[0].body;
    assert.deepEqual({ token_hash, type }, { token_hash: GOOD_TOKEN, type: 'email' });
  });

  it('keeps a same-site "next" for after signing in, and never another site', async () => {
    assert.equal(hiddenFields(await open({ token_hash: GOOD_TOKEN, type: 'email', next: '/week?x=1#pushB' })).next, '/week?x=1#pushB');
    assert.equal(hiddenFields(await open({ token_hash: GOOD_TOKEN, type: 'email', next: '//evil.com' })).next, '/train');
    assert.equal(hiddenFields(await open({ token_hash: GOOD_TOKEN, type: 'email', next: '/\\evil.com' })).next, '/train');
  });

  it('without a token, goes to the sign-in page, which says the link failed', async () => {
    await assert.rejects(open({ type: 'email' }), (e: Error & { digest?: string }) => {
      assert.match(e.digest ?? '', /^NEXT_REDIRECT;replace;\/login\?error=link;/);
      return true;
    });
    assert.equal(calls.length, 0);
  });
});

describe('pressing "Sign in"', () => {
  it('signs in and goes to Train by default', async () => {
    assert.deepEqual(await press({ token_hash: GOOD_TOKEN, type: 'email' }), { status: 303, location: '/train', signedIn: true });
  });

  it('goes to a same-site "next", and to Train for anything that would leave the site', async () => {
    assert.deepEqual(await press({ token_hash: GOOD_TOKEN, type: 'email', next: '/week#pushB' }), { status: 303, location: '/week#pushB', signedIn: true });
    used.clear();
    assert.deepEqual(await press({ token_hash: GOOD_TOKEN, type: 'email', next: 'https://evil.com/' }), { status: 303, location: '/train', signedIn: true });
    used.clear();
    assert.deepEqual(await press({ token_hash: GOOD_TOKEN, type: 'email', next: '//evil.com' }), { status: 303, location: '/train', signedIn: true });
  });

  it('a used or expired link goes to the sign-in page, signed out', async () => {
    await press({ token_hash: GOOD_TOKEN, type: 'email' });
    assert.deepEqual(await press({ token_hash: GOOD_TOKEN, type: 'email' }), { status: 303, location: '/login?error=link', signedIn: false });
    assert.deepEqual(await press({ token_hash: 'pkce_expired', type: 'email' }), { status: 303, location: '/login?error=link', signedIn: false });
  });

  it('an incomplete link, or one of an unknown type, is never sent to Supabase', async () => {
    assert.deepEqual(await press({ token_hash: GOOD_TOKEN }), { status: 303, location: '/login?error=link', signedIn: false });
    assert.deepEqual(await press({ token_hash: GOOD_TOKEN, type: 'sms' }), { status: 303, location: '/login?error=link', signedIn: false });
    assert.deepEqual(await press({}), { status: 303, location: '/login?error=link', signedIn: false });
    assert.equal(verifyCalls().length, 0);
  });

  it("another site can't press it for a visitor (it would sign them into someone else's account)", async () => {
    assert.deepEqual(await press({ token_hash: GOOD_TOKEN, type: 'email' }, { 'sec-fetch-site': 'cross-site' }), {
      status: 303,
      location: '/login?error=link',
      signedIn: false,
    });
    assert.equal(calls.length, 0);
  });
});
