'use client';

import { useId, useState } from 'react';
import {
  CUES_MAX,
  CUSTOM_EQUIPMENT,
  defFromInput,
  MUSCLE_TAGS,
  MUSCLES_MAX,
  NAME_MAX,
  WEEK_MUSCLE_IDS,
  type CustomEquipment,
  type CustomExerciseDef,
  type WeekMuscle,
} from '@/lib/routine/custom';

/** "front delts" → "Front Delts", as Week names its muscles. */
export const muscleName = (muscle: string) => muscle.replace(/(^|[\s/])([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase());

interface Props {
  /** Editing one: its definition. Leave it out to make a new one. */
  initial?: CustomExerciseDef;
  /** A new one's name to start from (the picker's search words). */
  startName?: string;
  submitLabel: string;
  save: (def: CustomExerciseDef) => void;
  cancel: () => void;
}

/**
 * The form for an exercise the lifter makes (docs/custom-routines.md,
 * "Phase 2: Your own exercises"): its name, the Week muscles it trains (the
 * first picked is its main muscle, which the picker groups it under), its
 * equipment and optional cues. Used on You and in the exercise picker.
 */
export function OwnExerciseForm({ initial, startName = '', submitLabel, save, cancel }: Props) {
  const id = useId();
  const [name, setName] = useState(initial?.name ?? startName);
  const [muscles, setMuscles] = useState<WeekMuscle[]>(initial ? [...initial.muscles] : []);
  const [equipment, setEquipment] = useState<CustomEquipment>(initial?.equipment ?? 'machine');
  const [cues, setCues] = useState(initial?.cues ?? '');
  const [problem, setProblem] = useState<string | null>(null);

  const toggle = (muscle: WeekMuscle) =>
    setMuscles((now) => (now.includes(muscle) ? now.filter((m) => m !== muscle) : now.length < MUSCLES_MAX ? [...now, muscle] : now));

  return (
    <form
      className="own-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const result = defFromInput({ name, muscles, equipment, cues }, initial?.archived === true);
        if (!result.ok) return setProblem(result.problem);
        setProblem(null);
        save(result.def);
      }}
    >
      <label htmlFor={`${id}-name`}>Name</label>
      <input id={`${id}-name`} type="text" value={name} maxLength={NAME_MAX} autoComplete="off" placeholder="e.g. Plate-Loaded Chest Press"
        onChange={(e) => setName(e.target.value)} />

      <fieldset>
        <legend>Muscles it trains <small>(up to {MUSCLES_MAX}; the first is its main muscle)</small></legend>
        <div className="own-muscles">
          {WEEK_MUSCLE_IDS.map((muscle) => {
            const at = muscles.indexOf(muscle);
            return (
              <button key={muscle} type="button" className={`muscle-tag tag-${MUSCLE_TAGS[muscle].tone}`} aria-pressed={at >= 0}
                disabled={at < 0 && muscles.length >= MUSCLES_MAX} onClick={() => toggle(muscle)}>
                {muscleName(muscle)}
                {at === 0 ? <span className="own-main"> · main</span> : null}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label htmlFor={`${id}-equipment`}>Equipment</label>
      <select id={`${id}-equipment`} value={equipment} onChange={(e) => setEquipment(e.target.value as CustomEquipment)}>
        {Object.entries(CUSTOM_EQUIPMENT).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>

      <label htmlFor={`${id}-cues`}>Cues <small>(optional)</small></label>
      <textarea id={`${id}-cues`} value={cues} maxLength={CUES_MAX} rows={3} placeholder="How you set up and do it"
        onChange={(e) => setCues(e.target.value)} />

      {problem ? <p className="own-problem" role="alert">{problem}</p> : null}
      <div className="own-actions">
        <button type="button" onClick={cancel}>Cancel</button>
        <button type="submit" className="edit-primary">{submitLabel}</button>
      </div>
    </form>
  );
}
