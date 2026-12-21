'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { announce, askToConfirm, showToast } from '@/components/overlays/feedback';
import { addExercise, moveSlot, removeSlot, setPrescription, swapExercise, type EditResult } from '@/lib/routine/edit';
import { isPlain, MAX_SLOTS, protocolPlan, resolveRoutine, resolveSlot } from '@/lib/routine/overrides';
import { routineDay, type RoutineDay } from '@/lib/routine/routine';
import { sameValue } from '@/lib/sync/model';
import { trainingStore, useTraining } from '@/lib/training/client';
import { Prescription } from './Prescription';
import { VolumeDoctor } from './VolumeDoctor';
import { ExercisePicker } from './ExercisePicker';

export default function DayEditor({ day, close }: { day: RoutineDay; close: () => void }) {
  const id = day.id;
  const routine = useTraining(s => s.routine);
  const [original] = useState(routine.days[id]);
  const [initial] = useState(() => original ?? protocolPlan(id));
  const [draft, setDraft] = useState(initial);
  const [swap, setSwap] = useState<string | null>(null);
  const [adjust, setAdjust] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const changed = !sameValue(draft, initial);
  const stale = !sameValue(original, routine.days[id]);
  const preview = resolveRoutine({ ...routine, days: { ...routine.days, [id]: draft } });
  const edited = routineDay(preview, id)!;
  const replacing = edited.slots.find(s => s.key === swap);

  useLayoutEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, []);

  const update = (result: EditResult, message: string) => {
    if (result.ok) {
      setDraft(result.plan);
      announce(message);
    }
  };

  function commit(reset: boolean) {
    const store = trainingStore();
    if (!sameValue(store.getState().routine.days[id], original)) return;
    const result = reset ? store.resetRoutineDay(id) : store.saveDay(id, draft);
    if (!result.ok) return showToast('This day can no longer be edited.');
    close();
    showToast(reset ? 'Day reset to ÉCORCHÉ.' : 'Day saved.', result.undo);
  }

  return (
    <div ref={panel} tabIndex={-1} className="day-editor" role="region" aria-label="Edit day">
      <div className="edit-main">
      <div className="edit-bar">
        <div><strong>{day.title} {day.letter}</strong><small aria-live="polite">Draft · {edited.totalSets} sets</small></div>
        <button onClick={close}>Cancel</button>
        <button className="edit-primary" disabled={!changed || stale} onClick={() => commit(false)}>Save</button>
      </div>
      {stale && <p role="alert">This day changed on another device. Cancel and reopen it to edit the latest version.</p>}
      <ol className="edit-list">
        {edited.slots.map(({ key, ex }, index) => {
          const move = (to: number) => update(moveSlot(draft, key, to), ex.name + ' moved to position ' + (to + 1));
          return (
            <li key={key} data-open={adjust === key || undefined} data-moving={drag === key || undefined}
              onDragOver={event => { if (drag) event.preventDefault(); }}
              onDrop={event => {
                event.preventDefault();
                if (drag) update(moveSlot(draft, drag, index), 'Order updated');
                setDrag(null);
              }}>
              <span className="edit-position" draggable title="Drag to reorder"
                onDragStart={event => {
                  event.dataTransfer.setData('text/plain', key);
                  event.dataTransfer.effectAllowed = 'move';
                  setDrag(key);
                }} onDragEnd={() => setDrag(null)}>{String(index + 1).padStart(2, '0')}</span>
              <div className="edit-lift"><strong>{ex.name}</strong>
                {isPlain(ex.key) ? (
                  <button className="rx-chip" aria-expanded={adjust === key} aria-label={'Edit prescription for ' + ex.name}
                    onClick={() => setAdjust(adjust === key ? null : key)}>
                    {ex.sets} × {ex.reps} · {ex.rir === 'FAILURE' ? 'Failure' : ex.rir + ' RIR'} <span aria-hidden="true">{adjust === key ? '−' : '+'}</span>
                  </button>
                ) : <small>{ex.sets} × {ex.reps} · {ex.rir} · Fixed pattern</small>}
              </div>
              <div className="edit-actions">
                <button aria-label={'Move ' + ex.name + ' up'} disabled={!index} onClick={() => move(index - 1)}>↑</button>
                <button aria-label={'Move ' + ex.name + ' down'} disabled={index === edited.slots.length - 1} onClick={() => move(index + 1)}>↓</button>
                <button className="swap-lift" aria-label={'Swap ' + ex.name} onClick={() => setSwap(key)}>Swap</button>
                <button className="remove-lift" aria-label={'Remove ' + ex.name} disabled={edited.slots.length === 1}
                  onClick={() => update(removeSlot(draft, key), ex.name + ' removed')}>×</button>
              </div>
              {adjust === key && isPlain(ex.key) && <Prescription key={ex.key} slot={draft.slots[index]}
                change={values => update(setPrescription(draft, key, values), 'Prescription updated')} />}
            </li>
          );
        })}
      </ol>
      <button className="add-lift" disabled={draft.slots.length >= MAX_SLOTS} onClick={() => setSwap('add')}>
        {draft.slots.length >= MAX_SLOTS ? 'Day full · 20 exercises' : '+ Add exercise'}
      </button>
      {original && <button className="reset-plan" disabled={stale} onClick={() => askToConfirm(
        'Reset this day to ÉCORCHÉ and discard this draft? Your logged sets and PRs stay. Ticks for replaced or removed sets will clear.',
        () => commit(true),
      )}>Reset day to ÉCORCHÉ</button>}
      </div>
      <VolumeDoctor routine={preview} />
      {swap && <ExercisePicker routine={preview} dayId={id} replacing={replacing?.ex} close={() => setSwap(null)}
        preview={ex => {
          if (!replacing) return ex;
          const swap = swapExercise(draft, replacing.key, ex.key);
          if (!swap.ok) return ex;
          const index = swap.plan.slots.findIndex(slot => slot.slot === replacing.key);
          return resolveSlot(swap.plan.slots[index], index + 1).ex;
        }}
        choose={ex => {
          if (replacing) update(swapExercise(draft, replacing.key, ex.key), 'Swapped for ' + ex.name);
          else {
            update(addExercise(id, draft, ex.key), 'Added ' + ex.name);
            requestAnimationFrame(() => panel.current?.querySelector('.edit-list li:last-child')?.scrollIntoView({ block: 'center' }));
          }
          setAdjust(null);
          setSwap(null);
        }} />}
    </div>
  );
}
