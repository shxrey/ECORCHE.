/**
 * A review sheet of every form demo: each mode (the right form and every
 * mistake) at the stretch, halfway down and the top, from every view, with
 * its words. For checking the drawings and the cues without clicking through
 * the app.
 *
 *   npx tsx scripts/form-demo-sheet.tsx <out.html> [demo-id …]
 *
 * Open the file in a browser. Add ?light to the address for light mode.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_DEMOS } from '../src/content/formDemos/all';
import { DEMO_TABLE } from '../src/content/formDemos/index';
import { measure, renderView, startOf, tempoOf, type Demo } from '../src/lib/formDemo/demo';

const [out = 'form-demos.html', ...only] = process.argv.slice(2);
const root = join(__dirname, '..');
const css = ['src/styles/protocol/tokens.css', 'src/styles/light.css', 'src/styles/form-demo.css'].map((f) => readFileSync(join(root, f), 'utf8')).join('\n');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function demoHtml(d: Demo): string {
  const boxes = measure(d);
  const modes = ['right', ...d.mistakes.map((m) => m.id)];
  let rows = '';
  const warnings: string[] = [];
  for (const mode of modes) {
    const tempo = tempoOf(d, mode);
    const len = (k: string) => tempo.find(([kk]) => kk === k)?.[1] ?? 0;
    const moments: [string, number][] = [
      ['stretch', startOf(tempo, 'pause') + 0.01],
      ['lowering', startOf(tempo, 'ecc') + len('ecc') / 2],
      ['lifting', startOf(tempo, 'conc') + len('conc') * 0.4],
      ['top', startOf(tempo, 'top') + 0.01],
    ];
    let cells = '';
    for (const [name, t] of moments) {
      for (let vi = 0; vi < d.views.length; vi++) {
        const f = renderView(d, vi, t, mode, { step: -1, allMarkers: true, still: true });
        const b = boxes[vi];
        if (vi === 0) {
          for (const s of ['R', 'L'] as const) {
            if (f.pose.arms[s].miss > 0.6) warnings.push(`${mode} ${name}: ${s} hand misses by ${f.pose.arms[s].miss.toFixed(1)} cm`);
            if (f.pose.legs[s].miss > 0.6) warnings.push(`${mode} ${name}: ${s} foot misses by ${f.pose.legs[s].miss.toFixed(1)} cm`);
          }
        }
        cells += `<figure><svg viewBox="${b.join(' ')}"${d.views[vi].crop ? ' class="crop"' : ''} style="aspect-ratio:${b[2]}/${b[3]}">${f.svg}</svg><figcaption>${name} · ${d.views[vi].label}</figcaption></figure>`;
      }
    }
    const m = d.mistakes.find((x) => x.id === mode);
    rows += `<h3>${m ? `Mistake: ${esc(m.label)}` : 'Right form'}</h3><div class="row">${cells}</div>`;
    if (m) rows += `<p><b>Looks like</b> ${esc(m.looks)}<br><b>Why it matters</b> ${esc(m.why)}<br><b>Fix</b> ${esc(m.fix)}</p>`;
  }
  const steps = d.steps.map((s, i) => `<li><b>${i + 1}. ${esc(s.title)}</b> ${esc(s.text)}</li>`).join('');
  const uses = Object.entries(DEMO_TABLE).filter(([, es]) => es.some((e) => e.id === d.id));
  const checked = uses.length > 0 && uses.every(([, es]) => es.find((e) => e.id === d.id)?.checked);
  return `<section class="sheet-demo fd" id="${d.id}"><h2>${d.id}${checked ? '' : ' <small>(draft)</small>'} <small>${uses.map(([k]) => k).join(', ') || 'not linked to an exercise'}</small></h2>${
    warnings.length ? `<p class="warn">${warnings.map(esc).join('<br>')}</p>` : ''
  }<ol>${steps}</ol>${rows}</section>`;
}

const demos = only.length ? ALL_DEMOS.filter((d) => only.includes(d.id)) : ALL_DEMOS;
const html = `<!doctype html><meta charset="utf-8"><title>Form demos</title><style>${css}
:root { --font-mono: 'JetBrains Mono', ui-monospace, Consolas, monospace; --font-body: system-ui, sans-serif; }
body { margin: 0; padding: 20px; background: var(--bg); color: var(--ink); font: 14px/1.5 system-ui, sans-serif; --accent: var(--frost); --accent-bright: var(--frost-bright); --accent-glow: var(--frost-glow); --bg-card: var(--bg); }
.sheet-demo { margin-bottom: 40px; padding: 16px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg); }
.row { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
figure { margin: 0; } figure svg { display: block; height: 230px; width: auto; overflow: visible; }
figcaption { text-align: center; font-size: 11px; color: var(--ink-dim); }
h2 { margin: 0 0 8px; } h3 { margin: 18px 0 6px; font-size: 14px; } p, li { color: var(--ink-muted); max-width: 900px; }
.warn { color: var(--danger-bright); }
</style><script>if (location.search.includes('light')) document.documentElement.dataset.theme = 'light';</script>
${demos.map(demoHtml).join('')}`;
writeFileSync(out, html);
console.log(`Wrote ${demos.length} demo(s) to ${out}`);
