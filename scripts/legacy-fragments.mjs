// The original page's sections as HTML (from reference/protocol.html), with the
// rebrand edits applied. Used by verify-legacy.tsx, which proves each section's
// React component still renders the same markup, and extract-program.mjs, which
// reads the workout region. Both apply workoutFixes to the workout.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function readReference() {
  return readFileSync(resolve(root, 'reference/protocol.html'), 'utf8').replace(/\r\n/g, '\n');
}

/**
 * The logo as BrandLockup (src/components/brand/Brand.tsx) renders it, for the
 * nav and footer below. This script can't import TypeScript, so the crest's
 * paths are read from src/lib/crest.ts as text.
 */
function brandLockupHtml() {
  const src = readFileSync(resolve(root, 'src/lib/crest.ts'), 'utf8');
  const path = (name) => {
    const m = src.match(new RegExp(`export const ${name} =([^;]*);`));
    if (!m) throw new Error(`${name} missing in src/lib/crest.ts`);
    return [...m[1].matchAll(/'([^']*)'/g)].map((q) => q[1]).join('');
  };
  return (
    '<svg class="brand-crest" viewBox="0 0 100 88" aria-hidden="true" focusable="false">' +
    `<path class="brand-crest-ink" d="${path('CREST_INK')}"></path><path class="brand-crest-flame" d="${path('CREST_FLAME')}"></path></svg>` +
    '<span class="brand-word" aria-hidden="true">ÉCORCH<span class="brand-e">E</span></span><span class="brand-name">ÉCORCHÉ</span>'
  );
}

/**
 * Corrections to the program's own words in the original workout, as [from, to].
 * reference/protocol.html stays frozen: extract-program.mjs writes these into
 * src/content/program.ts, and verify-legacy.tsx compares the workout with the
 * corrected original.
 */
export const workoutFixes = [
  // push-b4, Cable Crossovers (2026-12-04): pulleys set higher with the hands meeting
  // in front of the hips is a high-to-low path, as its form demo (cable-crossover) shows.
  ['for a low-to-high crossing path, meeting your hands in front of your hips',
    'for a high-to-low crossing path, meeting your hands in front of your hips'],
];

/** The workout's HTML with workoutFixes applied; throws unless each `from` is there exactly once. */
export function fixWorkout(html) {
  for (const [from, to] of workoutFixes) {
    const parts = html.split(from);
    if (parts.length !== 2) throw new Error(`workout fix: expected 1 "${from}", found ${parts.length - 1}`);
    html = parts.join(to);
  }
  return html;
}

/** The page body split at its "<!-- ===== NAME ===== -->" markers. */
export function legacyRegions(src = readReference()) {
  const bodyStart = src.indexOf('>', src.indexOf('<body')) + 1;
  const firstScript = src.indexOf('<script>', bodyStart);
  const body = src.slice(bodyStart, firstScript);
  const parts = body.split(/<!-- ===== (.+?) ===== -->/);
  const regions = {};
  for (let i = 1; i < parts.length; i += 2) regions[parts[i]] = parts[i + 1].trim();
  const expected = ['NAV', 'HERO', 'MASTER WEEKLY TRACKER', 'TEMPO PROTOCOL', 'PROGRAMMING STANDARDS',
    'PRESSURE GAUGE / RIR', 'WEEKLY VOLUME AUDIT', 'WORKOUT SESSIONS', 'ANATOMY / ENGAGEMENT MAP',
    'SOURCES', 'FOOTER', 'REST TIMER', 'TEMPO PACER (3s down / 1s stretch hold / explosive up)',
    'UNDO TOAST STACK', 'STANDARDS FAB', 'SESSION HISTORY MODAL', 'GENERIC CONFIRM MODAL (replaces window.confirm)'];
  const got = Object.keys(regions);
  if (JSON.stringify(got) !== JSON.stringify(expected)) throw new Error('Unexpected regions: ' + JSON.stringify(got));
  return { regions, expected };
}

/** Every section's HTML, keyed by fragment name, rebrand edits applied. */
export function legacyFragments(src = readReference()) {
  const { regions, expected } = legacyRegions(src);
  const fragments = {
    nav: regions['NAV'],
    hero: regions['HERO'],
    tracker: regions['MASTER WEEKLY TRACKER'],
    protocol: regions['TEMPO PROTOCOL'],
    standards: regions['PROGRAMMING STANDARDS'],
    gauge: regions['PRESSURE GAUGE / RIR'],
    volume: regions['WEEKLY VOLUME AUDIT'],
    anatomy: regions['ANATOMY / ENGAGEMENT MAP'],
    sources: regions['SOURCES'],
    footer: regions['FOOTER'],
    overlays: expected.slice(11).map(k => regions[k]).join('\n\n'),
  };
  // Rebrand (2026-11-23): "Shrey's Blueprint" became ÉCORCHÉ. Only visible brand
  // text changes; layout and styling stay exactly as in the original.
  // Same plain link as FEEDBACK_HREF in src/lib/feedback.ts (this script can't import TypeScript).
  const FEEDBACK_HREF = 'mailto:support@ecorche.app?subject=' + encodeURIComponent('ÉCORCHÉ feedback');
  const rebrand = [
    // The logo (2026-12-12): the V-wing crest beside ÉCORCHÉ, the last accent in Flame
    // (was "ÉCORCHÉ" with a green full stop). Styled in src/styles/overrides.css.
    ['nav', `<div class="nav-logo">SHREY'S <span>BLUEPRINT</span></div>`, `<div class="nav-logo brand-lockup">${brandLockupHtml()}</div>`],
    ['footer', `<div class="logo-text">SHREY'S <span>BLUEPRINT</span></div>`, `<div class="logo-text brand-lockup">${brandLockupHtml()}</div>`],
    ['hero', `Shrey's Science-Backed Protocol`, 'Science-Backed Protocol'],
    ['hero', 'id="heroAccent">BLUEPRINT</span>', 'id="heroAccent">PROTOCOL</span>'],
    // Legal links (2026-11-24), just above the signature; styled in src/styles/overrides.css.
    ['footer', '\n  <p style="margin-top:18px;font-size:11px;letter-spacing:0.08em;color:var(--ink-dim);font-family:var(--font-mono);">~ shrey</p>',
      '\n  <p class="footer-links"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:support@ecorche.app">Contact</a>' +
      `<a href="${FEEDBACK_HREF}" data-feedback>Feedback</a></p>` +
      '\n  <p style="margin-top:18px;font-size:11px;letter-spacing:0.08em;color:var(--ink-dim);font-family:var(--font-mono);">~ shrey</p>'],
    // kg / lb switch (2026-11-24) beside Auto-Rest, now drawn by
    // src/components/training/TrainingSettings.tsx and styled in src/styles/overrides.css.
    ['tracker', '<div class="tracker-settings-row">\n',
      '<div class="tracker-settings-row">\n' +
      '      <div class="unit-toggle" role="group" aria-label="Weight unit">\n' +
      '        <span class="unit-toggle-label" aria-hidden="true">Units</span>\n' +
      '        <button type="button" class="active" data-unit="kg" aria-pressed="true" onclick="setWeightUnit(\'kg\')">kg</button>\n' +
      '        <button type="button" data-unit="lb" aria-pressed="false" onclick="setWeightUnit(\'lb\')">lb</button>\n' +
      '      </div>\n'],
    // "Send feedback" at the bottom of the phone menu (2026-11-24); src/components/FeedbackLinks.tsx
    // fills in the page and device details on click. Styled in src/styles/overrides.css.
    ['nav', '  <a href="#sources" onclick="toggleDrawer(false)">Sources</a>\n</div>',
      '  <a href="#sources" onclick="toggleDrawer(false)">Sources</a>\n' +
      `  <a href="${FEEDBACK_HREF}" class="drawer-feedback" data-feedback onclick="toggleDrawer(false)">Send feedback</a>\n</div>`],
    // The hidden file picker behind "Import Backup" had no name (screen-reader audit, 2026-11-24).
    ['tracker', '<input type="file" id="importFileInput" accept="application/json"',
      '<input type="file" id="importFileInput" aria-label="Backup file to import" accept="application/json"'],
  ];
  for (const [key, from, to] of rebrand) {
    if (!fragments[key].includes(from)) throw new Error(`rebrand target missing in ${key}: ${from}`);
    fragments[key] = fragments[key].replace(from, to);
  }
  return fragments;
}
