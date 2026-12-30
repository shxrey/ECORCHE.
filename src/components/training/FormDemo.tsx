'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { BOXES } from '@/content/formDemos/boxes';
import { IN_3D } from '@/content/formDemos/three';
import { measure, phaseAt, progressOf, renderView, repLength, startOf, stepDuring, tempoOf, type Demo, type PhaseAt, type Tempo } from '@/lib/formDemo/demo';
import type { Stage } from '@/lib/formDemo/three/stage';
import { FormDemoStage3D } from './FormDemoStage3D';

/**
 * The form demo player (U2 in the redesign review), at the top of "Form &
 * science": the lifter doing the rep at the program's tempo, from one or two
 * sides, with numbered checkpoints and a switch for the common mistakes
 * (drawn over a dashed outline of the right form). It never plays by itself;
 * the steps stay readable as text. Loaded only when a demo is shown
 * (FormDemoSlot), with the movement's own file.
 *
 * Each frame is drawn straight into the SVGs (not through React), so playing
 * doesn't re-render the panel 60 times a second.
 *
 * The demos in `IN_3D` (src/content/formDemos/three.ts) play on a live 3D
 * stage instead (FormDemoStage3D), with everything else here the same; where
 * the browser can't draw 3D, they fall back to the SVGs.
 */

const PLAY = 'M7 4.5v15l12.5-7.5z';
const PAUSE = 'M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z';

/** "3-1-X" from a tempo ("3 s down, brief touch" when the pause is only a touch). */
function tempoName(t: Tempo): string {
  const get = (k: string) => t.find(([kk]) => kk === k)?.[1] ?? 0;
  const pause = get('pause');
  return pause >= 1 ? `${get('ecc')}-${pause}-X` : `${get('ecc')} s down, brief touch`;
}

/** Writes only what changed: this runs every frame, and the same words written again would still cost a layout. */
const say = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};

export default function FormDemo({ demo, draft }: { demo: Demo; draft: boolean }) {
  // measured ahead (scripts/form-demo-boxes.ts), so a phone doesn't redo it on every open
  const boxes = useMemo(() => BOXES[demo.id] ?? measure(demo), [demo]);
  const [mode, setMode] = useState('right');
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(false);
  const [step, setStep] = useState(-1);
  const [solid, setSolid] = useState(() => IN_3D.has(demo.id) && typeof WebGL2RenderingContext !== 'undefined');
  const stage = useRef<Stage | null>(null);
  const time = useRef(startOf(tempoOf(demo, 'right'), 'pause') + 0.01);
  const still = useRef(false);
  /** when the words were last written, and in which phase */
  const wrote = useRef({ at: 0, phase: -1 });
  const root = useRef<HTMLDivElement>(null);
  const views = useRef<(SVGGElement | null)[]>([]);
  const phaseName = useRef<HTMLSpanElement>(null);
  const phaseCount = useRef<HTMLSpanElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const scrub = useRef<HTMLInputElement>(null);
  const segs = useRef<HTMLDivElement>(null);
  const reads = useRef<HTMLDListElement>(null);
  const stepList = useRef<HTMLOListElement>(null);

  const tempo = tempoOf(demo, mode);
  const mistake = demo.mistakes.find((m) => m.id === mode);
  const rightTempo = tempoOf(demo, 'right');

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    still.current = mq.matches;
  }, []);

  const words = demo.words;
  const nameOf = useCallback(
    (ph: PhaseAt) => (ph.k === 'ecc' ? words.ecc : ph.k === 'pause' ? (words.pause ?? 'Hold') : ph.k === 'top' && words.top ? words.top : words.conc),
    [words],
  );

  const draw = useCallback(() => {
    const t = time.current;
    const ph = phaseAt(t, tempo);
    const lit = playing || step < 0 ? stepDuring(demo, ph.k) : step;
    const frac = ph.at / ph.total;
    let pose = null;
    if (solid) {
      stage.current?.show({ t, mode, lit, playing });
      if (head.current) head.current.style.transform = `translateX(${(frac * 100).toFixed(2)}%)`;
      // the picture and the playhead move every frame; words and numbers a dozen times a second, which is all
      // anyone can read and leaves a phone's processor to the 3D
      const now = performance.now();
      if (playing && ph.i === wrote.current.phase && now - wrote.current.at < 85) return;
      wrote.current = { at: now, phase: ph.i };
      // (as the 3D has it, so the numbers here and in the picture agree)
      pose = (stage.current?.demo ?? demo).pose(progressOf(ph), mode, ph.k);
    } else {
      for (let vi = 0; vi < demo.views.length; vi++) {
        const f = renderView(demo, vi, t, mode, { step: lit, allMarkers: !playing, still: still.current });
        const g = views.current[vi];
        if (g) g.innerHTML = f.svg;
        if (vi === 0) pose = f.pose;
      }
    }
    // the phase and its count
    if (phaseName.current) say(phaseName.current, nameOf(ph));
    const pc = phaseCount.current;
    if (pc) {
      let text = '';
      let big = false;
      let bad = false;
      if (mistake?.tempo) {
        text = ph.k === 'ecc' ? `${ph.d} s: too fast` : 'no pause';
        bad = true;
      } else if (ph.k === 'ecc') {
        text = String(Math.max(1, Math.ceil(ph.d * (1 - ph.u) - 1e-6)));
        big = true;
      } else if (ph.k === 'pause') text = ph.d >= 1 ? `${ph.d} s stretch` : 'brief';
      else if (ph.k === 'top' && words.top) text = `${ph.d} s`;
      else text = 'fast';
      say(pc, text);
      pc.classList.toggle('big', big);
      pc.classList.toggle('bad', bad);
    }
    // the timeline
    if (head.current && !solid) head.current.style.left = `${(frac * 100).toFixed(2)}%`;
    const sc = scrub.current;
    if (sc) {
      if (document.activeElement !== sc) sc.value = String(Math.round(frac * 1000));
      sc.setAttribute('aria-valuetext', `${nameOf(ph)}, ${Math.round(frac * 100)}% through the rep`);
    }
    if (segs.current) for (const el of Array.from(segs.current.children)) el.classList.toggle('on', Number((el as HTMLElement).dataset.i) === ph.i);
    // the readouts
    if (reads.current && pose && demo.readouts) {
      const rows = reads.current.children;
      demo.readouts.forEach((r, i) => {
        const row = rows[i];
        if (!row) return;
        const v = r.value(pose!);
        const val = row.querySelector('.v');
        const hint = row.querySelector('.h');
        if (val) say(val, r.show ? r.show(v) : `${Math.round(v)}°`);
        if (hint) {
          const h = r.hint?.(v, mode) ?? '';
          const o = typeof h === 'string' ? { text: h, bad: false } : h;
          say(hint, o.text);
          hint.classList.toggle('bad', !!o.bad);
        }
      });
    }
    // the lit step
    if (stepList.current) {
      Array.from(stepList.current.querySelectorAll('button')).forEach((b, i) => {
        if ((i === lit) === b.hasAttribute('aria-current')) return;
        if (i === lit) b.setAttribute('aria-current', 'step');
        else b.removeAttribute('aria-current');
      });
    }
  }, [demo, mode, playing, step, tempo, mistake, words, nameOf, solid]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const el = root.current;
    if (!playing || !el) return;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      // follow the real clock so the tempo stays true on a slow phone; skip big gaps (a hidden tab)
      const dt = Math.max(0, (now - last) / 1000);
      last = now;
      time.current += (dt > 1 ? 0 : dt) * (slow ? 0.5 : 1);
      draw();
      raf = requestAnimationFrame(loop);
    };
    // it waits while all of it is off the screen, and goes on from there
    const watch = new IntersectionObserver((all) => {
      cancelAnimationFrame(raf);
      if (!all[all.length - 1].isIntersecting) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    });
    watch.observe(el);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [playing, slow, draw]);

  const pickStep = (i: number) => {
    setPlaying(false);
    setStep(i);
    time.current = demo.steps[i].at;
    draw();
  };
  const total = repLength(tempo);
  const modes = [{ id: 'right', label: 'Right form' }, ...demo.mistakes.map((m) => ({ id: m.id, label: m.label }))];
  const pickMode = (id: string) => {
    setMode(id);
    setStep(-1);
  };
  const onChipKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = modes.findIndex((m) => m.id === mode);
    const next = modes[(i + (e.key === 'ArrowRight' ? 1 : modes.length - 1)) % modes.length];
    pickMode(next.id);
    (e.currentTarget.querySelector(`[data-mode="${next.id}"]`) as HTMLButtonElement | null)?.focus();
    e.preventDefault();
  };
  const segLabel = (k: string, d: number) =>
    k === 'ecc' ? `${words.ecc} ${d} s` : k === 'pause' ? `${words.pause ?? 'Hold'} ${d} s` : k === 'conc' ? words.conc : words.top && d >= 0.5 ? `${words.top} ${d} s` : '';

  return (
    <div className="fd-player" ref={root} data-solid={solid || undefined}>
      <div className="fd-top">
        <div className="fd-eyebrow">How to do it</div>
        <div className={mistake ? 'fd-status bad' : 'fd-status'}>
          {mistake ? `Mistake shown · ${solid ? 'see-through' : 'dashed'} = right form` : `${tempoName(rightTempo).includes('-') ? 'Tempo ' : ''}${tempoName(rightTempo)} · ${slow ? 'half speed' : 'real speed'}`}
        </div>
      </div>

      {solid ? (
        <FormDemoStage3D demo={demo} stage={stage} onStep={pickStep} onReady={draw} onFail={() => setSolid(false)} />
      ) : (
        <div className="fd-stage" data-views={demo.views.length} style={{ gridTemplateColumns: boxes.map((b) => `${(b[2] / b[3]).toFixed(3)}fr`).join(' ') }}>
          {demo.views.map((v, vi) => (
            <figure className="fd-view" key={v.id}>
              <svg viewBox={boxes[vi].join(' ')} className={v.crop ? 'crop' : undefined} role="img" aria-label={`${v.label} view of the lifter`}>
                <g
                  ref={(el) => {
                    views.current[vi] = el;
                  }}
                />
              </svg>
              <figcaption>{v.label}</figcaption>
            </figure>
          ))}
        </div>
      )}

      <div className="fd-ctrl">
        <button
          type="button"
          className="fd-play"
          aria-pressed={playing}
          onClick={() => {
            if (!playing) setStep(-1);
            setPlaying(!playing);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={playing ? PAUSE : PLAY} />
          </svg>
          {playing ? 'Pause' : 'Play'}
        </button>
        <div className="fd-phase" aria-hidden="true">
          <span className="fd-phase-name" ref={phaseName} />
          <span className="fd-phase-count" ref={phaseCount} />
        </div>
        <button type="button" className="fd-slow" aria-pressed={slow} onClick={() => setSlow(!slow)}>
          ½ speed
        </button>
      </div>

      <div className={mistake?.tempo ? 'fd-tl bad' : 'fd-tl'}>
        <div className="fd-tl-segs" ref={segs}>
          {tempo.map(([k, d], i) =>
            d > 0 ? (
              <div key={i} className="fd-tl-seg" data-i={i} style={{ flex: d }}>
                <span className="fd-full">{segLabel(k, d)}</span>
                <span className="fd-short">{d}s</span>
              </div>
            ) : null,
          )}
        </div>
        <input
          ref={scrub}
          type="range"
          min={0}
          max={1000}
          step={1}
          defaultValue={0}
          aria-label="Position in the rep"
          onInput={(e) => {
            setPlaying(false);
            setStep(-1);
            time.current = (Number(e.currentTarget.value) / 1000) * total;
            draw();
          }}
        />
        <div className="fd-tl-head" ref={head} key={solid ? 'rail' : 'line'} />
      </div>

      {demo.readouts?.length ? (
        <dl className="fd-reads" ref={reads} style={{ ['--fd-reads' as string]: demo.readouts.length }}>
          {demo.readouts.map((r) => (
            <div className="fd-read" key={r.label}>
              <dt>{r.label}</dt>
              <dd>
                <span className="v">–</span>
                <span className="h" />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {demo.mistakes.length ? (
        <>
          <div className="fd-chips-label" id={`fdShow-${demo.id}`}>
            Show
          </div>
          <div className="fd-chips" role="radiogroup" aria-labelledby={`fdShow-${demo.id}`} onKeyDown={onChipKey}>
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                data-mode={m.id}
                aria-checked={mode === m.id}
                tabIndex={mode === m.id ? 0 : -1}
                className={m.id === 'right' ? undefined : 'mis'}
                onClick={() => pickMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </>
      ) : null}

      <div className="fd-explain" aria-live="polite">
        {mistake ? (
          <div>
            <div className="fd-mbox">
              <div className="fd-mrow">
                <span>Looks like</span>
                <p>{mistake.looks}</p>
              </div>
              <div className="fd-mrow">
                <span>Why it matters</span>
                <p>{mistake.why}</p>
              </div>
              <div className="fd-mrow fix">
                <span>Fix</span>
                <p>{mistake.fix}</p>
              </div>
            </div>
            <p className="fd-legend">
              Red marks the problem. The {solid ? 'see-through figure' : 'dashed outline'} is the right form, moving at the right tempo.
            </p>
          </div>
        ) : (
          <ol className="fd-steps" ref={stepList}>
            {demo.steps.map((s, i) => (
              <li key={s.title}>
                <button
                  type="button"
                  onClick={() => pickStep(i)}
                >
                  <span className="fd-num">{i + 1}</span>
                  <span>
                    <span className="fd-step-t">{s.title}</span>
                    <span className="fd-step-d">{s.text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
      {draft ? <p className="fd-draft">Draft: these steps and mistakes are still being checked.</p> : null}
    </div>
  );
}
