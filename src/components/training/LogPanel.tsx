'use client';

import type { KeyboardEvent, ReactNode } from 'react';
import type { Exercise } from '@/content/types';
import type { SlotKey } from '@/lib/routine/routine';
import { warmupSteps } from '@/lib/training/prescription';
import { formatEstimate, notesPlaceholder } from '@/lib/training/units';
import type { ExerciseLog, LogField, LogRow } from './useExerciseLog';

const PR_CELEBRATION = {
  marginLeft: '8px',
  padding: '2px 8px',
  borderRadius: '999px',
  background: 'var(--gold)',
  color: '#1a1400',
  fontWeight: 700,
  fontSize: '11px',
  display: 'inline-block',
  transition: 'opacity 0.6s ease',
} as const;

/** "Last:" under the exercise name: today's highest-numbered logged set. */
export function LastLogged({ slot, log }: { slot: SlotKey; log: ExerciseLog }) {
  return (
    <div className="last-log" id={`lastLog-${slot}`}>
      {log.lastLogged}
    </div>
  );
}

/**
 * The open card's logging area, below the exercise details: last session,
 * estimated 1RM, the load trend, and the session log (a row of boxes per
 * set, warm-up steps, and today's note). Same markup as the original page.
 */
export function LogPanel({ slot, name, log }: { slot: SlotKey; name: string; log: ExerciseLog }) {
  const { unit } = log;
  const unitWord = unit === 'lb' ? 'pounds' : 'kilograms';
  const steps = log.warmupOpen ? warmupSteps(log.rows[0]?.weight ?? '', unit) : null;
  return (
    <>
      <div className="last-log last-session" id={`lastSession-${slot}`}>
        {log.lastSession}
      </div>
      <div className="last-log est-1rm" id={`est1rm-${slot}`}>
        {log.estimate ? `Est. 1RM: ~${formatEstimate(log.estimate, unit)}` : ''}
      </div>
      <div className="load-sparkline" id={`loadSpark-${slot}`}>
        {log.trend.map((p) => (
          <div
            key={p.date}
            className="ls-bar"
            style={{ height: `${p.height}px` }}
            title={p.date + (p.est ? `: ~${formatEstimate(p.est, unit)} e1RM` : ': no weight logged')}
          />
        ))}
      </div>
      {/* data-rebuilt: lets a long ▲/▼ badge wrap under the boxes on phones (overrides.css). */}
      <div className="set-log-panel" data-rebuilt="">
        <h4>Session Log</h4>
        <div className="set-log-rows">
          {log.rows.map((row) => (
            <SetRow key={row.idx} row={row} log={log} label={`${name}, set ${row.idx}`} unitWord={unitWord} />
          ))}
        </div>
        <button type="button" className="warmup-toggle-btn" onClick={log.toggleWarmup}>
          Warmup %
        </button>
        <div className={log.warmupOpen ? 'warmup-calc open' : 'warmup-calc'} id={`warmupCalc-${slot}`}>
          {!log.warmupOpen ? null : steps ? (
            steps.map((s) => (
              <span key={s.pct} className="warmup-step">
                {s.pct}%: <b>{`${s.weight}${unit}`}</b>
              </span>
            ))
          ) : (
            <span className="warmup-hint">{"Enter set 1's weight first."}</span>
          )}
        </div>
        <div className="last-log last-note" id={`lastNote-${slot}`}>
          {log.lastNote}
        </div>
        <textarea
          className="exercise-notes"
          placeholder={notesPlaceholder(unit)}
          aria-label={`${name}, notes for today`}
          value={log.note}
          onChange={(e) => log.typeNote(e.target.value)}
          onBlur={log.saveNote}
        />
      </div>
    </>
  );
}

/** What every box does: typing is kept in the row; leaving the box or Enter saves the row. */
function boxProps(row: LogRow, log: ExerciseLog, field: LogField) {
  return {
    'data-set': row.idx,
    onChange: (e: { target: { value: string } }) => log.type(row.idx, field, e.target.value),
    onBlur: () => log.commit(row.idx, { whenEdited: true }),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') log.commit(row.idx, { whenEdited: true });
    },
  };
}

const suggested = (on: boolean) => (on ? ' log-input-suggested' : '');

function SetRow({ row, log, label, unitWord }: { row: LogRow; log: ExerciseLog; label: string; unitWord: string }) {
  return (
    <div className={row.easy ? 'set-log-row rir-easy' : 'set-log-row'}>
      Set {row.idx}:{' '}
      <Boxes row={row} log={log} label={label} unitWord={unitWord} />{' '}
      <Badges row={row} />
    </div>
  );
}

/** A set's weight, reps and RIR boxes. */
function Boxes({ row, log, label, unitWord, describedBy }: { row: LogRow; log: ExerciseLog; label: string; unitWord: string; describedBy?: string }) {
  const box = (field: LogField) => boxProps(row, log, field);
  return (
    <>
      <input
        type="number"
        step="any"
        inputMode="decimal"
        className={`log-input log-weight${suggested(row.suggested.weight)}`}
        placeholder={log.unit}
        data-kg={row.weightKg}
        aria-label={`${label}, weight in ${unitWord}`}
        aria-describedby={describedBy}
        value={row.weight}
        {...box('weight')}
      />{' '}
      <input
        type="number"
        inputMode="numeric"
        className={`log-input log-reps${suggested(row.suggested.reps)}`}
        placeholder="reps"
        aria-label={`${label}, reps`}
        value={row.reps}
        {...box('reps')}
      />{' '}
      <input
        type="number"
        inputMode="numeric"
        className="log-input log-rir"
        placeholder="RIR"
        aria-label={`${label}, reps in reserve`}
        value={row.rir}
        {...box('rir')}
      />
    </>
  );
}

/** ▲ / — / ▼ against last time, the "🏆 PR" celebration and the lasting PR tag. */
function Badges({ row }: { row: LogRow }) {
  return (
    <>
      <span className={row.delta ? `delta-badge ${row.delta.className}` : 'delta-badge'}>{row.delta?.text}</span>
      {row.celebration ? (
        <span className="pr-badge" style={{ ...PR_CELEBRATION, opacity: row.celebration === 'fading' ? 0 : 1 }}>
          🏆 PR
        </span>
      ) : null}
      {row.pr ? (
        <span className="pr-persistent-badge" aria-label="Personal record">
          PR
        </span>
      ) : null}
    </>
  );
}

const CHECK = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/**
 * Train's logging area (C1 and C6 in the redesign review): the boxes come
 * first, at the top of the open card, each set's row with its own ✓ that
 * saves the row and ticks the set in one tap. Then "Form & science" (the
 * exercise's cues and research, in a panel) and Warmup %, last session, est.
 * 1RM, the load trend and today's note. The same ids and box markup as
 * LogPanel, so the same checks read both.
 */
export function AppLogPanel({
  slot,
  ex,
  name,
  log,
  done,
  armed,
  onTick,
  onScience,
  swap,
}: {
  /** The card's slot: the panel's ids are its. */
  slot: SlotKey;
  ex: Exercise;
  name: string;
  log: ExerciseLog;
  /** Each set ticked or not, in set order. */
  done: boolean[];
  /** The set whose ✓ was tapped with nothing typed: its weight box has the cursor, and a second tap ticks it without numbers. */
  armed: string | null;
  onTick: (idx: string) => void;
  onScience: () => void;
  swap: ReactNode;
}) {
  const { unit } = log;
  const unitWord = unit === 'lb' ? 'pounds' : 'kilograms';
  const steps = log.warmupOpen ? warmupSteps(log.rows[0]?.weight ?? '', unit) : null;
  return (
    <div className="set-log-panel" data-rebuilt="" data-flow="app">
      <div className="set-log-grid">
        <div className="set-log-head" aria-hidden="true">
          <span>Set</span>
          <span>{unit}</span>
          <span>Reps</span>
          <span>RIR</span>
          <span>Done</span>
        </div>
        {log.rows.map((row, i) => {
          const label = `${name}, set ${row.idx}`;
          const hint = armed === row.idx && !row.weight && !row.reps && !row.rir ? `setHint-${slot}-${row.idx}` : undefined;
          return (
            <div key={row.idx} className={row.easy ? 'set-log-row rir-easy' : 'set-log-row'} data-set-row={row.idx}>
              <span className="set-log-label" aria-hidden="true">
                {ex.setDots[i]?.label ?? row.idx}
              </span>
              <Boxes row={row} log={log} label={label} unitWord={unitWord} describedBy={hint} />
              <button type="button" className={done[i] ? 'set-log-tick done' : 'set-log-tick'} onClick={() => onTick(row.idx)} aria-label={`Log ${label}`} aria-pressed={done[i]}>
                {CHECK}
              </button>
              <span className="set-log-badges">
                <Badges row={row} />
              </span>
              {hint ? (
                <span className="set-log-hint" id={hint}>
                  Type what you lifted, or tap ✓ again to tick it without numbers.
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="set-log-tools">
        <button type="button" className="science-btn" onClick={onScience} aria-haspopup="dialog">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" />
            <path d="M12 11v6M12 7.5v.01" />
          </svg>
          Form &amp; science
        </button>
        {swap}
        <button type="button" className="warmup-toggle-btn" onClick={log.toggleWarmup}>
          Warmup %
        </button>
      </div>
      <div className={log.warmupOpen ? 'warmup-calc open' : 'warmup-calc'} id={`warmupCalc-${slot}`}>
        {!log.warmupOpen ? null : steps ? (
          steps.map((s) => (
            <span key={s.pct} className="warmup-step">
              {s.pct}%: <b>{`${s.weight}${unit}`}</b>
            </span>
          ))
        ) : (
          <span className="warmup-hint">{"Enter set 1's weight first."}</span>
        )}
      </div>
      <div className="last-log last-session" id={`lastSession-${slot}`}>
        {log.lastSession}
      </div>
      <div className="last-log est-1rm" id={`est1rm-${slot}`}>
        {log.estimate ? `Est. 1RM: ~${formatEstimate(log.estimate, unit)}` : ''}
      </div>
      <div className="load-sparkline" id={`loadSpark-${slot}`}>
        {log.trend.map((p) => (
          <div
            key={p.date}
            className="ls-bar"
            style={{ height: `${p.height}px` }}
            title={p.date + (p.est ? `: ~${formatEstimate(p.est, unit)} e1RM` : ': no weight logged')}
          />
        ))}
      </div>
      <div className="last-log last-note" id={`lastNote-${slot}`}>
        {log.lastNote}
      </div>
      <textarea
        className="exercise-notes"
        placeholder={notesPlaceholder(unit)}
        aria-label={`${name}, notes for today`}
        value={log.note}
        onChange={(e) => log.typeNote(e.target.value)}
        onBlur={log.saveNote}
      />
    </div>
  );
}
