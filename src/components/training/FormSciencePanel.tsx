'use client';

import { useEffect, useRef } from 'react';
import type { Exercise } from '@/content/types';
import { createSignal } from '@/lib/signal';
import { DetailBlockView } from './ExerciseDetails';
import { FormDemoOrMap } from './FormDemoOrMap';

/** Which exercise's "Form & science" is open, if any: as its card shows it. */
const shown = createSignal<Exercise | null>(null);

/** Opens an exercise's "Form & science" panel (its card's button on Train). */
export const openFormScience = (ex: Exercise) => shown.set(ex);

/**
 * "Form & science" (C6 in the redesign review): an exercise's cues,
 * activation bars and sources, in a panel over Train instead of inside the
 * card, so an open card starts with its boxes. The same content and markup
 * as the long page's cards (src/content/program.ts), in the site's dialog
 * look. It rises from the bottom on a phone and sits in the middle of a wide
 * screen. A native <dialog>: the focus stays inside, Escape closes it (and
 * only it: Workout Mode stays on), and the focus goes back to the button
 * that opened it. The form demo (U2 in the review), when the exercise has
 * one, sits above the cues; without one, the muscle map does (FormDemoOrMap).
 */
export function FormSciencePanel() {
  const ex = shown.use();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (ex && !d.open) d.showModal();
    if (!ex && d.open) d.close();
  }, [ex]);

  // Leaving Train (Back, to another app page) closes it, so it can't hold the focus there.
  useEffect(() => {
    const d = dialog.current;
    return () => {
      if (d?.open) d.close();
      shown.set(null);
    };
  }, []);

  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      className="science-panel"
      aria-labelledby="sciencePanelTitle"
      onClose={() => shown.set(null)}
      onClick={(e) => {
        if (e.target === e.currentTarget) close(); // the dimmed backdrop, not the panel
      }}
    >
      {ex ? (
        <div className="app-modal science-panel-box">
          <button type="button" className="modal-close" onClick={close} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <div className="science-panel-eyebrow">Form &amp; science</div>
          <h3 id="sciencePanelTitle">
            {ex.name}
            {ex.nameSuffix ? ' ' : null}
            {ex.nameSuffix ? <span className={ex.nameSuffix.tone === 'danger' ? 'science-panel-suffix danger' : 'science-panel-suffix'}>{ex.nameSuffix.text}</span> : null}
          </h3>
          <div className="muscle-tags">
            {ex.tags.map((tag) => (
              <span key={tag.label} className={`muscle-tag tag-${tag.tone}`}>
                {tag.label}
              </span>
            ))}
          </div>
          <FormDemoOrMap key={ex.key} ex={ex} />
          <div className="body-grid">
            {ex.blocks.map((block, i) => (
              <DetailBlockView key={i} block={block} />
            ))}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
