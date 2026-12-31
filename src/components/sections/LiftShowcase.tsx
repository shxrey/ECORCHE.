'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { LIFT_LOOPS, TAB_LOOP, type LiftLoop } from '@/content/liftLoops';
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion';
import { useView } from '@/lib/view';
import { Accent, SectionIntro } from './SectionIntro';

const src = (loop: LiftLoop, end: string) => `/lift-loops/${loop.file}${end}`;

const never = () => () => {};
/** The browser's data saver is on (Chrome on Android; other browsers don't say). */
const savesData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** The video is fetched once the picture is this close to the window: not when the page opens, whose first screen is the hero. */
const NEAR = '120px 0px';

/**
 * "The Six Lifts", just below the hero: a rendered lifter, one looping rep,
 * and a button for each of six lifts. Landing page only, and not part of the
 * original page, so verify:legacy doesn't cover it.
 *
 * It starts with the lift of the hero's tab (Legs the squat, Push the bench,
 * Pull the row); a lift picked with its button stays until the tab changes.
 *
 * The still first frame is always there, and it's all the server HTML has.
 * The video is laid over it, fetched only when the visitor scrolls near and
 * played only while it's on screen. With "reduce motion" or the data saver
 * on, the still stays and no video is fetched until Play is pressed.
 */
export function LiftShowcase() {
  const { group } = useView();
  /** The lift picked with its button, and the tab it was picked on. */
  const [picked, setPicked] = useState<{ file: LiftLoop['file'] | null; group: typeof group }>({ file: null, group });
  // Another tab: its own lift, now and when the visitor comes back to the first.
  if (picked.group !== group) setPicked({ file: null, group });
  const file = (picked.group === group && picked.file) || TAB_LOOP[group];
  const loop = LIFT_LOOPS.find((l) => l.file === file)!;
  /** What the visitor chose with Play / Pause; null until they do. */
  const [choice, setChoice] = useState<boolean | null>(null);
  const reduced = usePrefersReducedMotion();
  const saving = useSyncExternalStore(never, savesData, () => true);
  const playing = choice ?? !(reduced || saving);
  const [near, setNear] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setNear(true);
        seen.disconnect();
      },
      { rootMargin: NEAR },
    );
    seen.observe(stage.current!);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const el = video.current;
    if (!el || !playing) return;
    const play = () =>
      el.play().catch((error: DOMException) => {
        // The phone won't autoplay (low power mode, say): the still stays, with a Play button.
        if (error.name === 'NotAllowedError') setChoice(false);
      });
    const seen = new IntersectionObserver(([entry]) => (entry.isIntersecting ? void play() : el.pause()), { threshold: 0.15 });
    seen.observe(el);
    return () => {
      seen.disconnect();
      el.pause();
    };
  }, [loop, playing, near]);

  return (
    <section className="section lifts" id="lifts">
      <SectionIntro eyebrow="Rendered in 3D" title={<>The Six <Accent>Lifts</Accent></>}>
        One rep of each big lift, on repeat, with the muscles doing the work lit up.
      </SectionIntro>
      <div className="lifts-stage" ref={stage}>
        <div className="lifts-media">
          <picture>
            <source srcSet={src(loop, '-poster.webp')} type="image/webp" />
            <img src={src(loop, '-poster.jpg')} width={1920} height={1080} alt={`${loop.name}: a 3D lifter with the working muscles lit`} loading="lazy" decoding="async" />
          </picture>
          {near && (playing || choice !== null) && (
            <video key={loop.file} ref={video} muted loop playsInline preload="auto" aria-hidden="true" tabIndex={-1}>
              <source src={src(loop, '.webm')} type='video/webm; codecs="av01.0.08M.10"' />
              <source src={src(loop, '.mp4')} type="video/mp4" />
            </video>
          )}
        </div>
        <div className="lifts-name" aria-hidden="true">
          {loop.name}
        </div>
        <button type="button" className="lifts-play" aria-label={playing ? 'Pause the lift' : 'Play the lift'} onClick={() => setChoice(!playing)}>
          <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d={playing ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M5 2.5v11l8.5-5.5z'} />
          </svg>
        </button>
      </div>
      <div className="lifts-switch" role="group" aria-label="Lift shown">
        {LIFT_LOOPS.map((l) => (
          <button key={l.file} type="button" aria-pressed={l === loop} onClick={() => setPicked({ file: l.file, group })}>
            {l.button}
          </button>
        ))}
      </div>
    </section>
  );
}
