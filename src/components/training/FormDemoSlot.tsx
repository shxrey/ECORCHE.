'use client';

import { useEffect, useRef, useState } from 'react';
import { demosFor } from '@/content/formDemos';
import type { Demo } from '@/lib/formDemo/demo';

type Loaded = { demo: Demo; Player: typeof import('./FormDemo').default };

/**
 * Where an exercise's form demo goes in "Form & science" (nothing, when it
 * has none yet). A two-part exercise (the calf routine, the pulldown
 * superset) gets a switch between its parts.
 *
 * The player and the drawing code load only when a demo is about to show,
 * with the movement's own file. Without a signal either may not come: then it
 * says so, with a button to try again. (Not `next/dynamic` for the player: when
 * its file doesn't come, that throws, and the whole page goes.)
 */
export function FormDemoSlot({ exKey }: { exKey: string }) {
  const entries = demosFor(exKey);
  const [part, setPart] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const root = useRef<HTMLElement>(null);
  const entry = entries[Math.min(part, entries.length - 1)];

  useEffect(() => {
    if (!entry) return;
    let live = true;
    Promise.all([entry.load(), import('./FormDemo')]).then(
      ([demo, { default: Player }]) => {
        if (live) setLoaded({ demo, Player });
      },
      (e) => {
        if (live) setFailed(true);
        reportError(e); // still counted when it isn't the signal (ErrorReporter)
      },
    );
    return () => {
      live = false;
    };
  }, [entry, tries]);

  const load = (i: number) => {
    setPart(i);
    setFailed(false);
    setTries((n) => n + 1);
  };

  if (!entry) return null;
  return (
    <section className="fd" aria-label="Form demo" ref={root} tabIndex={-1}>
      {entries.length > 1 ? (
        <div className="fd-parts" role="tablist" aria-label="Part">
          {entries.map((e, i) => (
            <button key={e.id} type="button" role="tab" aria-selected={i === part} onClick={() => load(i)}>
              {e.part ?? e.id}
            </button>
          ))}
        </div>
      ) : null}
      {loaded && loaded.demo.id === entry.id ? (
        <loaded.Player key={loaded.demo.id} demo={loaded.demo} draft={!entry.checked} />
      ) : (
        <div className="fd-loading">
          <p role="status">{failed ? "Couldn't load the demo. Check your connection and try again." : 'Loading the demo…'}</p>
          {failed ? (
            <button
              type="button"
              onClick={() => {
                root.current?.focus(); // the button goes
                load(part);
              }}
            >
              Try again
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}
