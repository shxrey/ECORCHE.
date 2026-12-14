import { useState } from 'react';
import { MAX_SETS, type SlotPlan } from '@/lib/routine/overrides';

function Step({ label, value, min, max, change }: {
  label: string; value: number; min: number; max: number; change: (value: number) => void;
}) {
  return <div className="rx-step">
    <button aria-label={'Decrease ' + label} disabled={value <= min} onClick={() => change(value - 1)}>−</button>
    <output aria-label={label}>{value}</output>
    <button aria-label={'Increase ' + label} disabled={value >= max} onClick={() => change(value + 1)}>+</button>
  </div>;
}

function Range({ label, value, change }: { label: 'Reps' | 'RIR'; value: string; change: (v: string) => void }) {
  const reps = label === 'Reps';
  const fail = reps ? 'To Fail' : 'FAILURE';
  const [previous, setPrevious] = useState(reps ? '8-10' : '1-2');
  const [low, high = low] = value.replace('+', '').split('-').map(Number);
  const set = (a: number, b: number) => change((a === b ? String(a) : a + '-' + b) + (value.endsWith('+') ? '+' : ''));
  return <div className="rx-row">
    <strong>{label}</strong>
    <button className="rx-fail" aria-label={label + ' to failure'} aria-pressed={value === fail} onClick={() => {
      if (value === fail) change(previous);
      else { setPrevious(value); change(fail); }
    }}>Failure</button>
    {value !== fail && <div className="rx-range">
      <Step label={label + ' minimum'} value={low} min={reps ? 1 : 0} max={high} change={n => set(n, high)} />
      <span>to</span>
      <Step label={label + ' maximum'} value={high} min={low} max={reps ? 50 : 5} change={n => set(low, n)} />
    </div>}
  </div>;
}

export function Prescription({ slot, change }: { slot: SlotPlan; change: (values: Partial<Pick<SlotPlan, 'sets' | 'reps' | 'rir'>>) => void }) {
  return <div className="rx">
    <div className="rx-row"><strong>Sets</strong>
      <Step label="sets" value={slot.sets} min={1} max={MAX_SETS} change={sets => change({ sets })} />
    </div>
    <Range label="Reps" value={slot.reps} change={reps => change({ reps })} />
    <Range label="RIR" value={slot.rir} change={rir => change({ rir })} />
  </div>;
}
