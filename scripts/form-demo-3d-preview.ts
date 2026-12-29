/**
 * Packs a batch of the live 3D form demos into one HTML file to review, with
 * the site's real player and styles (scripts/form-demo-3d/page.tsx is the
 * page, batches.ts says what's in each batch).
 *
 *   npx tsx scripts/form-demo-3d-preview.ts [batch-0] [out.html]
 *
 * Without a name it's the newest batch. It lands in build/3d-rollout/<batch>/,
 * and takes two things from there if they exist: before-and-after pictures
 * (shots/<name>.png, .jpg or .webp) and the check results (checks.json, a list
 * of { what, result }).
 *
 * The site's fonts come from the last `npm run build`; without one, the
 * page uses the fallbacks.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, parse } from 'node:path';
import { build } from 'esbuild';
import { BATCHES } from './form-demo-3d/batches';

const root = join(__dirname, '..');
const [, , a, b] = process.argv;
const batch = a && !a.endsWith('.html') ? BATCHES.find((x) => x.id === a) : BATCHES[BATCHES.length - 1];
if (!batch) throw new Error(`no batch called ${a}: there's ${BATCHES.map((x) => x.id).join(', ')}`);
const home = join(root, 'build/3d-rollout', batch.id);
const out = [a, b].find((x) => x?.endsWith('.html')) ?? join(home, 'index.html');
const read = (f: string) => readFileSync(join(root, f), 'utf8');

/** next/font's own files, as the build named them, put into the page. */
function fonts(): string {
  const dir = join(root, '.next/static');
  if (!existsSync(dir)) return '';
  const css = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.css'));
  const faces = new Map<string, { css: string; weights: number[]; file: string }>();
  const families = new Map<string, string>();
  for (const f of css) {
    const text = readFileSync(join(dir, f), 'utf8');
    for (const [face] of text.matchAll(/@font-face\s*\{[^}]*\}/g)) {
      const url = face.match(/url\(["']?([^)"']+\.woff2)/)?.[1];
      // the Latin files are all this page writes in; one file serves every weight it's named for
      if (!url || !/unicode-range:U\+(0000-00FF|\?\?)/i.test(face)) continue;
      const file = join(dir, dirname(f), url);
      const seen = faces.get(file) ?? { css: face, weights: [], file };
      seen.weights.push(Number(face.match(/font-weight:(\d+)/)?.[1] ?? 400));
      faces.set(file, seen);
    }
    for (const [, name, value] of text.matchAll(/(--nf-[a-z]+):\s*([^;}]+)/g)) families.set(name, value);
  }
  const rules = [...faces.values()].map(({ css: face, weights, file }) =>
    face
      .replace(/font-weight:\d+/, `font-weight:${Math.min(...weights)} ${Math.max(...weights)}`)
      .replace(/url\([^)]+\)/, () => `url(data:font/woff2;base64,${readFileSync(file).toString('base64')})`),
  );
  return `${rules.join('\n')}\n:root{${[...families].map(([k, v]) => `${k}:${v}`).join(';')}}`;
}

/** The batch's pictures, put into the page. */
function shots(): Record<string, string> {
  const dir = join(home, 'shots');
  if (!existsSync(dir)) return {};
  const files = readdirSync(dir).filter((f) => /\.(png|jpe?g|webp)$/.test(f));
  return Object.fromEntries(files.map((f) => [parse(f).name, `data:image/${extname(f).slice(1).replace('jpg', 'jpeg')};base64,${readFileSync(join(dir, f)).toString('base64')}`]));
}

async function main() {
  const checks = join(home, 'checks.json');
  const js = await build({
    entryPoints: [join(__dirname, 'form-demo-3d/page.tsx')],
    bundle: true,
    write: false,
    outdir: 'x',
    format: 'iife',
    minify: true,
    target: 'es2022',
    jsx: 'automatic',
    tsconfig: join(root, 'tsconfig.json'),
    // (the lifts still in review are the ones to look at here)
    define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_FORM_DEMO_DRAFTS': '"1"', BATCH: JSON.stringify(batch!.id) },
    banner: { js: `var SHOTS=${JSON.stringify(shots())},CHECKS=${existsSync(checks) ? JSON.stringify(JSON.parse(readFileSync(checks, 'utf8'))) : '[]'};` },
  });
  const script = js.outputFiles.find((f) => f.path.endsWith('.js'))!.text;
  const styles = [
    fonts(),
    read('src/styles/protocol/tokens.css'),
    read('src/styles/light.css'),
    read('src/styles/form-demo.css'),
    js.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? '',
    '[data-accent="push"]{--accent:var(--flame);--accent-bright:var(--flame-bright);--accent-glow:var(--flame-glow)}[data-accent="pull"]{--accent:var(--moss);--accent-bright:var(--moss-bright);--accent-glow:var(--moss-glow)}[data-accent="legs"]{--accent:var(--frost);--accent-bright:var(--frost-bright);--accent-glow:var(--frost-glow)}',
    '.science-panel-eyebrow{margin-bottom:8px;font:600 11px var(--font-mono);letter-spacing:.16em;text-transform:uppercase;color:var(--accent-bright)}',
    read('scripts/form-demo-3d/page.css'),
  ].join('\n');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(
    out,
    `<!DOCTYPE html>\n<html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ÉCORCHÉ form demos in 3D</title><style>${styles}</style></head><body><div id="root"></div><script>${script.replace(/<\/script/g, '<\\/script')}</script></body></html>`,
  );
  console.log(`${out}: ${Math.round((script.length + styles.length) / 1024)} KB`);
}
void main();
