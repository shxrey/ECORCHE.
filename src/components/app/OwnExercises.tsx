'use client';

import { useState } from 'react';
import { muscleName, OwnExerciseForm } from '@/components/program/OwnExerciseForm';
import { CUSTOM_EQUIPMENT, MUSCLE_TAGS, type CustomExerciseDef } from '@/lib/routine/custom';
import { trainingStore, useTraining } from '@/lib/training/client';
import { useHydrated } from '@/lib/useHydrated';

type Editing = { kind: 'new' } | { kind: 'edit'; id: string } | null;

function Row({ id, def, edit }: { id: string; def: CustomExerciseDef; edit: () => void }) {
  return (
    <li className="own-row" data-archived={def.archived ? '' : undefined}>
      <div className="own-what">
        <strong>{def.name}</strong>
        <small>{CUSTOM_EQUIPMENT[def.equipment]}</small>
        <span className="muscle-tags">
          {def.muscles.map((m) => (
            <span key={m} className={`muscle-tag tag-${MUSCLE_TAGS[m].tone}`}>{muscleName(m)}</span>
          ))}
        </span>
      </div>
      <div className="own-buttons">
        {def.archived ? (
          <button type="button" className="reset-btn" onClick={() => trainingStore().archiveExercise(id, false)}>Restore</button>
        ) : (
          <>
            <button type="button" className="reset-btn" onClick={edit} aria-label={`Edit ${def.name}`}>Edit</button>
            <button type="button" className="reset-btn" onClick={() => trainingStore().archiveExercise(id, true)} aria-label={`Archive ${def.name}`}>Archive</button>
          </>
        )}
      </div>
    </li>
  );
}

/**
 * You → Your exercises (Phase 2): the exercises the lifter made, to add,
 * edit, archive and bring back. Archiving hides one from the exercise
 * picker; its history, and any day holding it, stay. There's no delete:
 * logs are filed under its ID. Ones saved by a newer version of the app are
 * kept as they are and only counted here.
 */
export function OwnExercises() {
  const hydrated = useHydrated();
  const custom = useTraining((s) => s.custom);
  const [editing, setEditing] = useState<Editing>(null);
  const [showArchived, setShowArchived] = useState(false);
  if (!hydrated) return null;

  const entries = Object.entries(custom.items);
  const active = entries.filter(([, def]) => !def.archived);
  const archived = entries.filter(([, def]) => def.archived);
  const newer = Object.keys(custom.newer ?? {}).length;

  if (editing) {
    const id = editing.kind === 'edit' ? editing.id : null;
    const initial = id ? custom.items[id] : undefined;
    return (
      <OwnExerciseForm
        initial={initial}
        submitLabel={id ? 'Save changes' : 'Add exercise'}
        cancel={() => setEditing(null)}
        save={(def) => {
          const store = trainingStore();
          if (id) store.updateExercise(id, def);
          // a new ID that happens to be taken already: one more try with another
          else if (!store.createExercise(def)) store.createExercise(def);
          setEditing(null);
        }}
      />
    );
  }

  return (
    <>
      {active.length ? (
        <ul className="own-list" aria-label="Your exercises">
          {active.map(([id, def]) => <Row key={id} id={id} def={def} edit={() => setEditing({ kind: 'edit', id })} />)}
        </ul>
      ) : (
        <p className="you-note">Nothing yet. Add a machine your gym has or a lift the library doesn&apos;t, and put it in any day on Program.</p>
      )}
      <div className="you-buttons">
        <button type="button" className="reset-btn" onClick={() => setEditing({ kind: 'new' })}>+ New exercise</button>
        {archived.length ? (
          <button type="button" className="reset-btn" aria-expanded={showArchived} onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? 'Hide archived' : `Archived (${archived.length})`}
          </button>
        ) : null}
      </div>
      {showArchived && archived.length ? (
        <ul className="own-list" aria-label="Archived exercises">
          {archived.map(([id, def]) => <Row key={id} id={id} def={def} edit={() => setEditing({ kind: 'edit', id })} />)}
        </ul>
      ) : null}
      {newer ? <p className="you-note">{newer === 1 ? 'One exercise was' : `${newer} exercises were`} made in a newer version of the app: update the app to see {newer === 1 ? 'it' : 'them'}.</p> : null}
    </>
  );
}
