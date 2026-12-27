import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import FormDemo from '../../src/components/training/FormDemo';
import { backSquat } from '../../src/content/formDemos/backSquat';
import { benchPress } from '../../src/content/formDemos/benchPresses';
import { widePulldown } from '../../src/content/formDemos/pulldowns';
import { barbellRdl } from '../../src/content/formDemos/romanianDeadlift';

/**
 * The 3D form demos on a page of their own (scripts/form-demo-3d-preview.ts
 * packs it into one file): the site's real player and styles, with switches
 * for the lift, the theme, a phone's width, and a frame-rate meter to read off
 * a real phone.
 */

const LIFTS = [
  { demo: benchPress, name: 'Barbell bench press', group: 'push' },
  { demo: backSquat, name: 'Back squat', group: 'legs' },
  { demo: widePulldown, name: 'Wide-grip pulldown', group: 'pull' },
  { demo: barbellRdl, name: 'Romanian deadlift', group: 'legs' },
];

const asked = new URLSearchParams(location.hash.slice(1));
const inPhone = asked.has('phone');

/** Frames a second over the last two seconds, the longest wait between two, and the picture's own pixels. */
function Meter() {
  const out = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    let raf = 0;
    let shown = 0;
    let at: number[] = [];
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (at.length && now - at[at.length - 1] > 500) at = []; // it was away
      at.push(now);
      while (now - at[0] > 2000) at.shift();
      if (now - shown < 500 || at.length < 20) return;
      shown = now;
      const gaps = at.slice(1).map((t, i) => t - at[i]);
      const c = document.querySelector<HTMLCanvasElement>('.fd3-canvas');
      const picture = c ? `${c.width}×${c.height}` : 'flat drawing';
      if (out.current) out.current.textContent = `${((gaps.length / (now - at[0])) * 1000).toFixed(0)} fps · slowest ${Math.max(...gaps).toFixed(0)} ms · ${picture}`;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <p className="pv-meter" ref={out}>
      measuring…
    </p>
  );
}

function Page() {
  const [lift, setLift] = useState(asked.get('lift') ?? LIFTS[0].demo.id);
  const [light, setLight] = useState(asked.get('theme') === 'light');
  const [phone, setPhone] = useState(false);
  const [meter, setMeter] = useState(asked.has('fps'));
  const it = LIFTS.find((l) => l.demo.id === lift) ?? LIFTS[0];
  const theme = light ? 'light' : 'dark';
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.body.dataset.group = it.group;
  }, [theme, it]);
  const player = (
    <section className="pv-card" data-accent={it.group}>
      <p className="science-panel-eyebrow">Form &amp; science</p>
      <h3>{it.name}</h3>
      <section className="fd" aria-label="Form demo">
        <FormDemo key={it.demo.id} demo={it.demo} draft={false} />
      </section>
    </section>
  );
  if (inPhone) return player;
  return (
    <>
      <header className="pv-top">
        <div className="pv-lifts" role="group" aria-label="Lift">
          {LIFTS.map((l) => (
            <button key={l.demo.id} type="button" aria-pressed={l === it} onClick={() => setLift(l.demo.id)}>
              {l.name}
            </button>
          ))}
        </div>
        <div className="pv-lifts" role="group" aria-label="View">
          <button type="button" aria-pressed={light} onClick={() => setLight(!light)}>
            Light mode
          </button>
          <button type="button" aria-pressed={meter} onClick={() => setMeter(!meter)}>
            Frame rate
          </button>
          <button type="button" className="pv-wide" aria-pressed={phone} onClick={() => setPhone(!phone)}>
            Phone width
          </button>
        </div>
      </header>
      {phone ? <iframe key={`${lift}-${theme}`} className="pv-phone" title="At a phone's width" src={`${location.href.split('#')[0]}#phone&lift=${lift}&theme=${theme}`} /> : player}
      {meter ? <Meter /> : null}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Page />);
