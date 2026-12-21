'use client';

import Link from 'next/link';
import { askToConfirm, showToast } from '@/components/overlays/feedback';
import { routineSummary } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
import { sameValue } from '@/lib/sync/model';
import { trainingStore, useTraining } from '@/lib/training/client';

export function RoutineSetting() {
  const routine = useRoutine();
  const original = useTraining(s => s.routine);
  const edited = routine.days.filter(day => day.edited).length;
  const newer = routine.days.filter(day => day.readOnly).length;
  const count = edited + newer;
  const reset = () => askToConfirm(
    'Reset all editable days to the ÉCORCHÉ protocol? Ticks for removed or replaced sets will clear. Logs, notes and PRs stay.' +
      (newer ? ' Days saved by a newer app will stay unchanged.' : ''),
    () => {
      const store = trainingStore();
      // Another tab or device may have saved edits while the question was open.
      if (!sameValue(original, store.getState().routine)) {
        showToast('Your routine changed. Review it before resetting.');
        return;
      }
      const result = store.resetRoutine();
      if (result.ok) showToast(newer ? 'Editable days reset.' : 'Routine reset to ÉCORCHÉ.', result.undo);
    },
  );

  return (
    <div className="routine-setting">
      <div>
        <strong>{count ? `Customised: ${count} ${count === 1 ? 'day' : 'days'}` : 'Routine: ÉCORCHÉ protocol'}</strong>
        {count > 0 && <p className="routine-summary">{routineSummary(routine)}</p>}
      </div>
      <Link href="/program#routine">Edit routine</Link>
      {edited > 0 && <button className="reset-btn" onClick={reset}>{newer ? 'Reset editable days' : 'Reset all'}</button>}
    </div>
  );
}
