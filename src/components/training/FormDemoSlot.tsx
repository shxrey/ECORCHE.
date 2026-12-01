'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { demosFor } from '@/content/formDemos';
import type { Demo } from '@/lib/formDemo/demo';

// The player and the drawing code load only when a demo is about to show.
const FormDemo = dynamic(() => import('./FormDemo'), { ssr: false, loading: () => <div className="fd-loading">Loading the demo…</div> });

/**
 * Where an exercise's form demo goes in "Form & science" (nothing, when it
 * has none yet). A two-part exercise (the calf routine, the pulldown
 * superset) gets a switch between its parts.
 */
export function FormDemoSlot({ exKey }: { exKey: string }) {
  const entries = demosFor(exKey);
  const [part, setPart] = useState(0);
  const [demo, setDemo] = useState<Demo | null>(null);
  const entry = entries[Math.min(part, entries.length - 1)];

  useEffect(() => {
    if (!entry) return;
    let live = true;
    entry.load().then((d) => {
      if (live) setDemo(d);
    });
    return () => {
      live = false;
    };
  }, [entry]);

  if (!entry) return null;
  return (
    <section className="fd" aria-label="Form demo">
      {entries.length > 1 ? (
        <div className="fd-parts" role="tablist" aria-label="Part">
          {entries.map((e, i) => (
            <button key={e.id} type="button" role="tab" aria-selected={i === part} onClick={() => setPart(i)}>
              {e.part ?? e.id}
            </button>
          ))}
        </div>
      ) : null}
      {demo && demo.id === entry.id ? <FormDemo key={demo.id} demo={demo} draft={!entry.checked} /> : <div className="fd-loading">Loading the demo…</div>}
    </section>
  );
}
