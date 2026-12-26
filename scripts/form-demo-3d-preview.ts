/**
 * Packs the live 3D form demos into one HTML file to open and try, with the
 * site's real player and styles (scripts/form-demo-3d/page.tsx is the page).
 *
 *   npx tsx scripts/form-demo-3d-preview.ts [out.html]
 *
 * The site's fonts come from the last `npm run build`; without one, the
 * page uses the fallbacks.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';

const root = join(__dirname, '..');
const out = process.argv[2] ?? join(root, 'build/3d-prototype-proof/index.html');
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

async function main() {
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
    define: { 'process.env.NODE_ENV': '"production"' },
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
