import { useEffect, useRef, useState } from 'react';
import { repLength, tempoOf } from '../../src/lib/formDemo/demo';
import { Stage } from '../../src/lib/formDemo/three/stage';
import '../../src/styles/form-demo-3d.css';
import type { Trial } from './groundwork';

/**
 * One of the groundwork's test set-ups on a stage of its own: play it, stop it,
 * turn it. It rests while it's off the screen, so it never slows down a lift
 * being measured above it.
 */
export function Bench({ trial, at }: { trial: Trial; at?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(() => at === undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [seen, setSeen] = useState(false);
  const time = useRef(at ?? 0);
  const stage = useRef<Stage | null>(null);
  const { demo, lift } = trial;
  const long = repLength(tempoOf(demo, 'right'));
  useEffect(() => {
    let gone = false;
    const el = host.current!;
    void Stage.open(el, demo, { onStep: () => {}, onView: () => {}, onHeld: () => {}, onLost: () => {} }, () => !gone, lift).then((s) => {
      stage.current = s;
      s?.show({ t: time.current * long, mode: 'right', lit: -1, playing: false });
    });
    return () => {
      gone = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, [demo, lift, long]);
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    watch.observe(host.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || !seen) {
      stage.current?.show({ t: time.current * long, mode: 'right', lit: -1, playing: false });
      return;
    }
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (last) time.current = (time.current + Math.min(0.05, (now - last) / 1000) / long) % 1;
      last = now;
      stage.current?.show({ t: time.current * long, mode: 'right', lit: -1, playing: true });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, seen, long]);
  return (
    <div className="fd3">
      <div ref={host} className="fd3-stage" tabIndex={0} role="group" aria-label={`3D view: ${trial.name}. Arrow keys turn it, plus and minus zoom.`}>
        <div className="fd3-wait" aria-hidden="true">
          Loading the 3D view…
        </div>
      </div>
      <div className="pv-lifts pv-play">
        <button type="button" aria-pressed={playing} onClick={() => setPlaying(!playing)}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" onClick={() => stage.current?.look('reset')}>
          Reset the angle
        </button>
      </div>
    </div>
  );
}
