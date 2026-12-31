'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { HERO_LOOPS, TAB_LOOP, type HeroLoop } from '@/content/heroLoops';
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion';
import { useView } from '@/lib/view';

const src = (loop: HeroLoop, end: string) => `/hero-loops/${loop.file}${end}`;

const never = () => () => {};
/** The browser's data saver is on (Chrome on Android; other browsers don't say). */
const savesData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * The landing hero's rendered lifter: one looping rep, and a button for each
 * of the six lifts. It follows the hero's tabs (Legs opens the squat, Push
 * the bench, Pull the row); a lift picked with its button stays until the
 * tab changes. Landing page only (Hero's `loops`).
 *
 * The still first frame is always there, and it's all the server HTML has.
 * The video is laid over it once the page is live, and loads and plays only
 * while the hero is on screen. With "reduce motion" or the data saver on,
 * the still stays and nothing is downloaded until Play is pressed.
 */
export function HeroLoops() {
  const { group } = useView();
  /** The lift picked with its button, and the tab it was picked on. */
  const [picked, setPicked] = useState<{ file: HeroLoop['file'] | null; group: typeof group }>({ file: null, group });
  // Another tab: its own lift, now and when the visitor comes back to the first.
  if (picked.group !== group) setPicked({ file: null, group });
  const file = (picked.group === group && picked.file) || TAB_LOOP[group];
  const loop = HERO_LOOPS.find((l) => l.file === file)!;
  /** What the visitor chose with Play / Pause; null until they do. */
  const [choice, setChoice] = useState<boolean | null>(null);
  const reduced = usePrefersReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const saving = useSyncExternalStore(never, savesData, () => true);
  const playing = choice ?? !(reduced || saving);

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
  }, [loop, playing]);

  return (
    <div className="hero-loops">
      <div className="hero-loop-card">
        <div className="hero-loop-media">
          <picture>
            <source srcSet={src(loop, '-poster.webp')} type="image/webp" />
            <img src={src(loop, '-poster.jpg')} width={1920} height={1080} alt={`${loop.name}: a 3D lifter with the working muscles lit`} fetchPriority="high" />
          </picture>
          {(playing || choice !== null) && (
            <video key={loop.file} ref={video} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1}>
              <source src={src(loop, '.webm')} type='video/webm; codecs="av01.0.08M.10"' />
              <source src={src(loop, '.mp4')} type="video/mp4" />
            </video>
          )}
        </div>
        <div className="hero-loop-name" aria-hidden="true">
          {loop.name}
        </div>
        <button type="button" className="hero-loop-play" aria-label={playing ? 'Pause the lift' : 'Play the lift'} onClick={() => setChoice(!playing)}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d={playing ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M5 2.5v11l8.5-5.5z'} />
          </svg>
        </button>
      </div>
      <div className="hero-loop-lifts" role="group" aria-label="Lift shown">
        {HERO_LOOPS.map((l) => (
          <button key={l.file} type="button" aria-pressed={l === loop} onClick={() => setPicked({ file: l.file, group })}>
            {l.button}
          </button>
        ))}
      </div>
    </div>
  );
}
