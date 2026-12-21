import { useState } from 'react';
import { createPortal } from 'react-dom';
import { showToast } from '@/components/overlays/feedback';
import { protocolPlan, type DayPlan } from '@/lib/routine/overrides';
import type { RoutineDay, RoutineSlot } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
import { sameValue } from '@/lib/sync/model';
import { trainingStore } from '@/lib/training/client';

type Picker = typeof import('../program/ExercisePicker').ExercisePicker;

export function TrainSwap({ day, slot }: { day: RoutineDay; slot: RoutineSlot }) {
  const routine = useRoutine();
  const [opening, setOpening] = useState(false);
  const [dialog, setDialog] = useState<{ Picker: Picker; original?: DayPlan } | null>(null);
  const close = () => setDialog(null);

  async function open() {
    const original = trainingStore().getState().routine.days[day.id];
    setOpening(true);
    try {
      const { ExercisePicker } = await import('../program/ExercisePicker');
      setDialog({ Picker: ExercisePicker, original });
    } catch {
      showToast('Connect to the internet to load the picker, then try again.');
    } finally {
      setOpening(false);
    }
  }

  if (day.readOnly) return <span className="swap-notice">Update the app to edit this day.</span>;
  return <>
    <button type="button" className="science-btn train-swap" disabled={opening} onClick={open} aria-haspopup="dialog">Swap</button>
    {dialog && createPortal(
      <div className="train-picker" data-accent={day.group}>
        <dialog.Picker routine={routine} dayId={day.id} replacing={slot} immediate close={close}
          plan={dialog.original ?? protocolPlan(day.id)}
          choose={ex => {
            close();
            const store = trainingStore();
            if (!sameValue(dialog.original, store.getState().routine.days[day.id])) {
              showToast('This day changed. Open Swap again.');
              return;
            }
            const result = store.swapExercise(day.id, slot.key, ex.key);
            if (result.ok) showToast('Exercise swapped.', result.undo);
            else showToast('Could not swap this exercise. Check your routine.');
          }} />
      </div>, document.body)}
  </>;
}
