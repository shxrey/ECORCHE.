'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Demo } from '@/lib/formDemo/demo';
import type { Preset } from '@/lib/formDemo/three/plan';
import type { Stage } from '@/lib/formDemo/three/stage';
import '@/styles/form-demo-3d.css';

/**
 * The player's stage in live 3D: the lifter to turn and zoom, the coaching
 * overlay pinned to their joints, and buttons for the set angles. The 3D code
 * (three.js and the mannequin) loads only here, once a demo that has it is on
 * the screen. If it can't load or draw, `onFail` puts the flat drawing back.
 */

/** Panels whose 3D is live right now: browsers drop the oldest when a page holds too many. */
let live = 0;
const MOST = 4;

export function FormDemoStage3D({
  demo,
  stage,
  onStep,
  onReady,
  onFail,
}: {
  demo: Demo;
  /** the running stage, for the player to draw through */
  stage: RefObject<Stage | null>;
  onStep: (i: number) => void;
  onReady: () => void;
  onFail: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [presets, setPresets] = useState<Pick<Preset, 'id' | 'label'>[]>([]);
  const [view, setView] = useState<string | null>('reset');
  const [held, setHeld] = useState(false);
  const [touched, setTouched] = useState(false);
  const act = useRef({ onStep, onReady, onFail });
  useEffect(() => {
    act.current = { onStep, onReady, onFail };
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (live >= MOST) {
      act.current.onFail();
      return;
    }
    live++;
    let gone = false;
    let mine: Stage | null = null;
    import('@/lib/formDemo/three/stage')
      .then(({ Stage }) =>
        Stage.open(
          el,
          demo,
          {
            onStep: (i) => act.current.onStep(i),
            onView: setView,
            onHeld: (on) => {
              setHeld(on);
              if (on) setTouched(true);
            },
            onLost: () => act.current.onFail(),
          },
          () => !gone,
        ),
      )
      .then((opened) => {
        if (gone) opened?.dispose();
        if (gone || !opened) return;
        mine = opened;
        stage.current = mine;
        setPresets(mine.presets.map(({ id, label }) => ({ id, label })));
        // (a page that's come back to keeps what its buttons said, but this is a new stage)
        setView('reset');
        setHeld(false);
        act.current.onReady();
      })
      .catch(() => {
        if (!gone) act.current.onFail();
      });
    return () => {
      gone = true;
      live--;
      if (stage.current === mine) stage.current = null;
      mine?.dispose();
    };
  }, [demo, stage]);

  return (
    <div className="fd3">
      <div
        ref={host}
        className="fd3-stage"
        data-held={held || undefined}
        tabIndex={0}
        role="group"
        aria-label="3D view of the lifter. Arrow keys turn it, plus and minus zoom."
      >
        <div className="fd3-wait" aria-hidden="true">
          Loading the 3D view…
        </div>
        <p className="fd3-hint" data-off={touched || undefined} aria-hidden="true">
          Drag to turn
        </p>
      </div>
      <div className="fd3-views" role="group" aria-label="Angle">
        {presets.map((p) => (
          <button key={p.id} type="button" className={p.id === 'reset' ? 'reset' : undefined} aria-pressed={p.id === 'reset' ? undefined : view === p.id} onClick={() => stage.current?.look(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
