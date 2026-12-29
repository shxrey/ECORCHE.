import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import FormDemo from '../../src/components/training/FormDemo';
import { ALL_DEMOS } from '../../src/content/formDemos/all';
import { BATCHES, type Batch } from './batches';
import { Bench } from './Bench';
import type { Trial } from './groundwork';

/**
 * A batch's review page (scripts/form-demo-3d-preview.ts packs it into one
 * file): the site's real player and styles, each lift's 3D beside its approved
 * flat drawing, with switches for the theme, a phone's width and a frame-rate
 * meter to read off a real phone.
 */

/** Put in by the packer: which batch, its pictures and its check results. */
declare const BATCH: string;
declare const SHOTS: Record<string, string>;
declare const CHECKS: { what: string; result: string }[];

const batch = BATCHES.find((b) => b.id === BATCH) ?? BATCHES[0];
const asked = new URLSearchParams(location.hash.slice(1));
const demoOf = (id: string) => ALL_DEMOS.find((d) => d.id === id)!;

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

/** The site's player with one lift; `flat` is its approved drawing (under another name, it isn't on the 3D list). */
function Player({ lift, flat = false, label }: { lift: Batch['lifts'][number]; flat?: boolean; label?: string }) {
  const demo = useMemo(() => {
    const d = demoOf(lift.id);
    return flat ? { ...d, id: `${d.id}~flat` } : d;
  }, [lift.id, flat]);
  return (
    <section className="pv-card" data-accent={lift.group}>
      <p className="science-panel-eyebrow">{label ?? <>Form &amp; science</>}</p>
      <h3>{lift.name}</h3>
      <section className="fd" aria-label={flat ? 'Flat drawing' : 'Form demo'}>
        <FormDemo key={demo.id} demo={demo} draft={false} />
      </section>
    </section>
  );
}

const Pills = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="pv-lifts" role="group" aria-label={label}>
    {children}
  </div>
);
const Pill = ({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) => (
  <button type="button" className={className} aria-pressed={on} onClick={onClick}>
    {children}
  </button>
);

function Lifts({ theme }: { theme: string }) {
  const [it, setIt] = useState(batch.lifts.find((l) => l.id === asked.get('lift')) ?? batch.lifts[0]);
  const [phone, setPhone] = useState(false);
  const [side, setSide] = useState<'3d' | 'flat'>('3d');
  const frame = (flat: boolean) => (
    <iframe key={`${it.id}-${theme}-${flat}`} className="pv-phone" title={flat ? 'The flat drawing at a phone’s width' : 'In 3D at a phone’s width'} src={`${location.href.split('#')[0]}#phone&lift=${it.id}&theme=${theme}${flat ? '&flat' : ''}`} />
  );
  return (
    <section className="pv-part" id="lifts" data-side={side}>
      <h2>The lifts</h2>
      <p className="pv-about">{batch.liftsAbout}</p>
      <div className="pv-row">
        <Pills label="Lift">
          {batch.lifts.map((l) => (
            <Pill key={l.id} on={l === it} onClick={() => setIt(l)}>
              {l.name}
            </Pill>
          ))}
        </Pills>
        <Pill className="pv-one pv-wide" on={phone} onClick={() => setPhone(!phone)}>
          Phone width
        </Pill>
      </div>
      <div className="pv-narrow">
        <Pills label="Drawing">
          <Pill on={side === '3d'} onClick={() => setSide('3d')}>
            In 3D
          </Pill>
          <Pill on={side === 'flat'} onClick={() => setSide('flat')}>
            Flat drawing
          </Pill>
        </Pills>
      </div>
      <div className="pv-pair" data-phone={phone || undefined}>
        {phone ? frame(false) : <Player key={it.id} lift={it} label="In 3D" />}
        {phone ? frame(true) : <Player key={`${it.id}~`} lift={it} flat label="Approved flat drawing" />}
      </div>
    </section>
  );
}

const KINDS: Record<Trial['group'], string> = { hands: 'Hands', loads: 'Loads', positions: 'Positions' };
function Trials({ about, list }: { about: string; list: Trial[] }) {
  const [it, setIt] = useState(list[0]);
  return (
    <section className="pv-part" id="trials">
      <h2>What the 3D can do now</h2>
      <p className="pv-about">{about}</p>
      <div className="pv-try">
        <div className="pv-kinds">
          {(Object.keys(KINDS) as Trial['group'][]).map((k) => (
            <div key={k}>
              <h3 className="pv-kind">{KINDS[k]}</h3>
              <Pills label={KINDS[k]}>
                {list
                  .filter((t) => t.group === k)
                  .map((t) => (
                    <Pill key={t.name} on={t === it} onClick={() => setIt(t)}>
                      {t.name}
                    </Pill>
                  ))}
              </Pills>
            </div>
          ))}
        </div>
        <div>
          <Bench key={it.name} trial={it} />
          <p className="pv-about pv-shows">{it.shows}</p>
        </div>
      </div>
    </section>
  );
}

function Changes({ list }: { list: NonNullable<Batch['changes']> }) {
  return (
    <section className="pv-part" id="changes">
      <h2>What changed in the approved lifts</h2>
      {list
        .filter((c) => SHOTS[`${c.id}-before`] && SHOTS[`${c.id}-after`])
        .map((c) => (
          <figure key={c.id} className="pv-change">
            <figcaption>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
            </figcaption>
            {(['before', 'after'] as const).map((w) => (
              <div key={w}>
                <p className="pv-kind">{w === 'before' ? 'Before' : 'Now'}</p>
                {/* eslint-disable-next-line @next/next/no-img-element -- a page of its own, not the site */}
                <img src={SHOTS[`${c.id}-${w}`]} alt={`${c.title}: ${w === 'before' ? 'before' : 'now'}`} />
              </div>
            ))}
          </figure>
        ))}
    </section>
  );
}

function Page() {
  const [light, setLight] = useState(asked.get('theme') === 'light');
  const [meter, setMeter] = useState(asked.has('fps'));
  const theme = light ? 'light' : 'dark';
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const trial = batch.trials?.list.find((t) => t.demo.id === asked.get('trial'));
  if (trial) return <Bench trial={trial} at={asked.has('at') ? Number(asked.get('at')) : undefined} />;
  if (asked.has('phone')) return <Player lift={batch.lifts.find((l) => l.id === asked.get('lift')) ?? batch.lifts[0]} flat={asked.has('flat')} />;
  return (
    <>
      <header className="pv-top">
        <div>
          <p className="science-panel-eyebrow">Form demos in 3D</p>
          <h1>{batch.title}</h1>
        </div>
        <Pills label="View">
          <Pill on={light} onClick={() => setLight(!light)}>
            Light mode
          </Pill>
          <Pill on={meter} onClick={() => setMeter(!meter)}>
            Frame rate
          </Pill>
        </Pills>
        <p className="pv-about">{batch.about}</p>
      </header>
      <Lifts theme={theme} />
      {batch.trials ? <Trials {...batch.trials} /> : null}
      {batch.changes ? <Changes list={batch.changes} /> : null}
      {CHECKS.length ? (
        <section className="pv-part" id="checks">
          <h2>Checks</h2>
          <dl className="pv-checks">
            {CHECKS.map((c) => (
              <div key={c.what}>
                <dt>{c.what}</dt>
                <dd>{c.result}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      {batch.notes ? (
        <section className="pv-part" id="notes">
          <h2>Found on the way</h2>
          <dl className="pv-checks">
            {batch.notes.map((n) => (
              <div key={n.title}>
                <dt>{n.title}</dt>
                <dd>{n.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      {meter ? <Meter /> : null}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Page />);
