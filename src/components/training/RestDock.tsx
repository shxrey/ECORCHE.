'use client';

import { useLayoutEffect, useRef } from 'react';
import { useTraining } from '@/lib/training/client';
import { adjustRest, formatClock, hideRest, restNext, useRest } from './workout';

/**
 * The rest timer on the app pages (C4 in the redesign review): docked at the
 * bottom of the screen (on a phone, on top of the tab bar), with a bar that
 * drains, what's next ("Next: Barbell Back Squats, set 2"), and −15 / +15 /
 * Skip. The same timer as the long page's floating one (workout.ts), drawn by
 * the frame's Overlays, so it keeps counting across pages.
 *
 * While it's up, its height is --rest-dock-h on the page root: the app pages
 * keep that much room at their foot and lift the toasts, the "?" button and
 * the tempo pacer above it (app.css), so it never covers the sets.
 */
export function RestDock() {
  const rest = useRest();
  const done = useTraining((s) => s.doneMap);
  const dock = useRef<HTMLDivElement>(null);
  const next = rest.after ? restNext(rest, done) : null;
  const share = rest.done ? 0 : Math.min(1, rest.remaining / Math.max(1, rest.length));

  useLayoutEffect(() => {
    const el = dock.current;
    const root = document.documentElement;
    if (!el || !rest.visible) return;
    const measure = () => root.style.setProperty('--rest-dock-h', `${el.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--rest-dock-h');
    };
  }, [rest.visible]);

  const classes = ['rest-dock'];
  if (rest.visible) classes.push('visible');
  if (rest.done) classes.push('done');
  return (
    <div ref={dock} className={classes.join(' ')} id="restTimer" role="group" aria-label="Rest timer" inert={!rest.visible}>
      <div className="rest-dock-bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${share})` }} />
      </div>
      <div className="rest-dock-inner">
        <div className="rest-dock-clock">
          <span className="rt-time" id="rtTime" role="timer">
            {formatClock(rest.remaining)}
          </span>
          <span className="rt-label">{rest.done ? 'Rest over' : 'Rest'}</span>
        </div>
        {rest.after ? (
          <p className="rest-dock-next" id="restNext">
            {next ? (
              <>
                Next: <strong>{next}</strong>
              </>
            ) : (
              'Session complete'
            )}
          </p>
        ) : null}
        <div className="rest-dock-actions">
          <button type="button" className="rt-btn" onClick={() => adjustRest(-15)} aria-label="Subtract 15 seconds">
            −15
          </button>
          <button type="button" className="rt-btn" onClick={() => adjustRest(15)} aria-label="Add 15 seconds">
            +15
          </button>
          <button type="button" className="rest-dock-skip" onClick={hideRest}>
            {rest.done ? 'Close' : 'Skip'}
          </button>
        </div>
      </div>
    </div>
  );
}
