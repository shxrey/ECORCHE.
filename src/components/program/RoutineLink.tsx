'use client';

import { useEffect, useRef, useState } from 'react';
import { SignInLink } from '@/components/auth/SignInLink';
import { showToast } from '@/components/overlays/feedback';
import type { DayLetter, Group } from '@/content/types';
import { isOwnId } from '@/lib/exerciseIds';
import { baseDirectory, withCustom } from '@/lib/routine/directory';
import { volumeReport } from '@/lib/routine/doctor';
import { resolveRoutine } from '@/lib/routine/overrides';
import { daySummary, routineDay, weekSets } from '@/lib/routine/routine';
import { decodeRoutine, encodeRoutine, SHARE_PREFIX, ShareError, type SharedRoutine } from '@/lib/routine/share';
import { sameValue } from '@/lib/sync/model';
import { trainingStore, useTraining } from '@/lib/training/client';
import { Report } from './VolumeDoctor';

export function ShareButton() {
  const sharesCustom = useTraining(s => Object.values(s.routine.days).some(day => day.slots.some(slot => isOwnId(slot.exercise))));
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  async function copy() {
    setBusy(true);
    setManual('');
    const { routine, custom } = trainingStore().getState();
    try {
      const link = encodeRoutine({ routine, custom }).then(hash => location.origin + '/program' + hash);
      try {
        // WebKit needs the clipboard request inside the tap, before compression finishes.
        if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
          const content = link.then(text => new Blob([text], { type: 'text/plain' }));
          // If the browser rejects clipboard permission it may never read the item.
          await Promise.all([content, navigator.clipboard.write([new ClipboardItem({ 'text/plain': content })])]);
        } else {
          await navigator.clipboard.writeText(await link);
        }
        showToast('Routine link copied.');
      } catch {
        setManual(await link);
      }
    } catch (error) {
      showToast(error instanceof ShareError ? error.message : 'Couldn’t create a link. Try updating your browser.');
    } finally {
      setBusy(false);
    }
  }
  return <>
    <button type="button" className="share-routine" disabled={busy} onClick={copy}
      title="Copy the week, including custom exercise names and cues">
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19" />
      </svg>
      Share routine
    </button>
    {sharesCustom && <p className="share-hint">Anyone with the link can read your custom exercise names and cues.</p>}
    {manual && <label className="share-manual">Copy this routine link
      <input readOnly value={manual} onFocus={e => e.currentTarget.select()} />
    </label>}
  </>;
}

interface PreviewProps {
  canEdit: boolean;
  loading: boolean;
  editing: boolean;
  order: readonly { group: Group; day: DayLetter }[];
}
type Preview = { hash: string } & ({ shared: SharedRoutine } | { error: string });

export function RoutineLink(props: PreviewProps) {
  const [preview, setPreview] = useState<Preview | null>(null);
  useEffect(() => {
    let active = true;
    async function read() {
      const hash = location.hash;
      setPreview(null);
      if (!hash.startsWith(SHARE_PREFIX)) return;
      try {
        const shared = await decodeRoutine(hash);
        if (active && hash === location.hash) setPreview({ hash, shared });
      } catch (error) {
        if (active && hash === location.hash) setPreview({
          hash, error: error instanceof ShareError ? error.message : 'Couldn’t open this link. Try updating your browser.',
        });
      }
    }
    void read();
    window.addEventListener('hashchange', read);
    return () => {
      active = false;
      window.removeEventListener('hashchange', read);
    };
  }, []);
  if (!preview) return null;

  function close() {
    if (location.hash === preview?.hash) history.replaceState(history.state, '', location.pathname + location.search);
    setPreview(null);
  }

  return <PreviewDialog key={preview.hash} close={close}>
    {'error' in preview ? <p role="alert">{preview.error}</p>
      : <SharedWeek {...props} shared={preview.shared} close={close} />}
  </PreviewDialog>;
}

function PreviewDialog({ close, children }: { close: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialog} className="science-panel share-dialog" aria-labelledby="share-title"
    onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="app-modal">
      <header>
        <h2 id="share-title">Shared routine</h2>
        <button className="modal-close" aria-label="Close preview" onClick={close}>×</button>
      </header>
      {children}
    </div>
  </dialog>;
}

function SharedWeek({ shared, close, canEdit, loading, order, editing }: PreviewProps & { shared: SharedRoutine; close: () => void }) {
  const current = useTraining(s => s.routine);
  const [original] = useState(current);
  const [doctor, setDoctor] = useState(false);
  const [error, setError] = useState('');
  if (shared.routine.newer) return <p role="alert">This routine includes a newer exercise. Keep the link and update the app to preview it.</p>;

  const week = resolveRoutine(shared.routine, withCustom(baseDirectory(), shared.custom));
  const days = order.map(({ group, day }) => routineDay(week, group + day)!);
  const first = days.find(d => d.edited) ?? days[0];
  const blocked = current.newer ? 'Update the app before replacing your routine.'
    : editing ? 'Finish editing your day, then reopen this link.'
    : !sameValue(current, original) ? 'Your routine changed. Reopen the link to review it again.' : error;

  function apply() {
    const store = trainingStore();
    if (!canEdit || blocked || !sameValue(store.getState().routine, original)) return;
    const change = store.applySharedRoutine(shared);
    if (!change.ok) return setError('Couldn’t apply this routine. Your week is unchanged.');
    close();
    showToast('Routine saved.', change.undo);
  }

  return <>
    <p className="share-count">{days.length} days · {days.reduce((n, d) => n + d.slots.length, 0)} exercises · {weekSets(week)} sets</p>
    <div className="share-switch">
      <button aria-pressed={!doctor} onClick={() => setDoctor(false)}>Training days</button>
      <button aria-pressed={doctor} onClick={() => setDoctor(true)}>Volume Doctor</button>
    </div>
    <div className="share-body" data-doctor={doctor}>
      <section aria-label="Training days" className="share-days">
        {days.map(day => <details key={day.id} open={day === first}>
          <summary>
            <span>{day.title} {day.letter}{day.edited && <small>Edited</small>}</span>
            <span>{daySummary(day)}</span>
          </summary>
          <ol>
            {day.slots.map(({ key, ex }) => {
              const own = shared.custom.items[ex.key];
              return <li key={key}>
                <strong>{ex.name}</strong>
                <span>{ex.sets} × {ex.reps} · {ex.rir} RIR</span>
                {own?.cues && <p>{own.cues}</p>}
              </li>;
            })}
          </ol>
        </details>)}
      </section>
      <section className="share-volume" aria-label="Volume Doctor">
        <Report rows={volumeReport(week)} shared />
      </section>
    </div>
    <footer>
      {loading ? <p>Checking sign-in…</p> : !canEdit ? <>
        <p>Sign in to save this routine. Enter your code in this tab to return to the preview.</p>
        <SignInLink className="share-use">Use this routine</SignInLink>
      </> : blocked ? <p role="alert">{blocked}</p> : <>
        <p>This replaces your whole week. Logs, notes and ticks for unchanged sets stay.</p>
        <button className="share-use" onClick={apply}>Use this routine</button>
      </>}
    </footer>
  </>;
}
