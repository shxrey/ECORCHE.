'use client';

import { useEffect, useRef, useState } from 'react';
import { DetailBlockView } from '@/components/training/ExerciseDetails';
import { FormDemoSlot } from '@/components/training/FormDemoSlot';
import { EQUIPMENT, LIBRARY } from '@/content/library';
import type { DayId, Exercise } from '@/content/types';
import { swapExercise } from '@/lib/routine/edit';
import { resolveSlot, type DayPlan } from '@/lib/routine/overrides';
import { pickerGroups } from '@/lib/routine/picker';
import type { Routine, RoutineSlot } from '@/lib/routine/routine';
import { useToday, useTraining } from '@/lib/training/client';
import { lastLoggedText, lastSessionText } from '@/lib/training/history';

function Tags({ ex }: { ex: Exercise }) {
  return <span className="muscle-tags">{ex.tags.map(t => (
    <span key={t.label} className={'muscle-tag tag-' + t.tone}>{t.label}</span>
  ))}</span>;
}

interface Props {
  routine: Routine;
  dayId: DayId;
  replacing?: RoutineSlot;
  plan: DayPlan;
  immediate?: boolean;
  close: () => void;
  choose: (ex: Exercise) => void;
}

export function ExercisePicker({ routine, dayId, replacing: slot, plan, immediate, close, choose }: Props) {
  const replacing = slot?.ex;
  function preview(ex: Exercise) {
    if (!slot) return ex;
    const swap = swapExercise(plan, slot.key, ex.key);
    if (!swap.ok) return ex;
    const index = swap.plan.slots.findIndex(s => s.slot === slot.key);
    return resolveSlot(swap.plan.slots[index], index + 1).ex;
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<Exercise | null>(null);
  const logs = useTraining(s => s.logMap);
  const unit = useTraining(s => s.prefs.unit);
  const today = useToday();
  const groups = pickerGroups({ routine, dayId, replacing: replacing?.key, query });
  const previous = useRef<HTMLButtonElement | null>(null);
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    if (detail) back.current?.focus();
    else previous.current?.focus({ preventScroll: true });
  }, [detail]);

  return (
    <dialog ref={dialog} className="science-panel exercise-picker" aria-label={replacing ? 'Swap exercise' : 'Add exercise'}
      onCancel={e => { e.preventDefault(); if (detail) setDetail(null); else close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="app-modal science-panel-box">
        <div hidden={!!detail}>
          <button className="modal-close" aria-label="Close picker" onClick={close}>×</button>
          <div className="science-panel-eyebrow">{replacing ? 'Replacing' : 'Exercise library'}</div>
          <h3>{replacing?.name ?? 'Add exercise'}</h3>
          {replacing && <Tags ex={replacing} />}
          <input type="search" aria-label="Search exercises" placeholder="Search exercises, muscles or equipment"
            value={query} onChange={e => setQuery(e.target.value)} />
          <div className="picker-results" key={query}>
            {!groups.length && <p role="status">No exercises match. Try another name or muscle.</p>}
            {groups.map(group => <section key={group.title}>
              <h4>{group.title}</h4>
              {group.rows.map(({ ex, inDay, alsoOn }) => {
                const last = lastLoggedText(logs[ex.key], today, unit) || lastSessionText(logs[ex.key], today, unit);
                return <button key={ex.key} className="picker-lift" disabled={inDay} onClick={e => {
                  previous.current = e.currentTarget;
                  setDetail(preview(ex));
                }}>
                  <strong>{ex.name}</strong>
                  <small>{ex.sets} × {ex.reps} · {EQUIPMENT[LIBRARY[ex.key].equipment]} · <span className="demo-label">Demo</span></small>
                  <Tags ex={ex} />
                  {last && !last.endsWith('—') && <span>{last}</span>}
                  {inDay ? <span>Already in this day</span> : alsoOn.length > 0 &&
                    <span>Also on {alsoOn.map(id => id[0].toUpperCase() + id.slice(1, -1) + ' ' + id.slice(-1)).join(', ')}</span>}
                </button>;
              })}
            </section>)}
          </div>
        </div>
        {detail && <>
          <div className="picker-bar">
            <button ref={back} onClick={() => setDetail(null)}>← Back</button>
            <button className="edit-primary" onClick={() => choose(detail)}>Use this</button>
          </div>
          <div className="picker-detail">
            <div className="science-panel-eyebrow">Form &amp; science</div>
            <h3>{detail.name} {detail.nameSuffix?.text}</h3>
            <Tags ex={detail} />
            <p className="swap-plan">{replacing ? 'After swap' : 'Starting plan'} · {detail.sets} × {detail.reps} · {detail.rir === 'FAILURE' ? 'Failure' : detail.rir + ' RIR'}</p>
            {immediate && <p className="swap-notice">This changes your routine and clears this slot’s ticks. Both lifts keep their history.</p>}
            <FormDemoSlot key={detail.key} exKey={detail.key} />
            <p>Open a demo online once to view it offline.</p>
            <div className="body-grid">{detail.blocks.map((block, i) => <DetailBlockView key={i} block={block} />)}</div>
          </div>
        </>}
      </div>
    </dialog>
  );
}
