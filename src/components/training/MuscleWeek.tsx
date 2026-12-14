'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { displayName } from '@/content/names';
import { WEEK_MUSCLES } from '@/content/muscleUse';
import { volumeCards, type VolumeCard } from '@/content/volume';
import { volumeReport } from '@/lib/routine/doctor';
import { useRoutine } from '@/lib/routine/useRoutine';
import { useToday, useTraining } from '@/lib/training/client';
import { formatRecency } from '@/lib/training/dates';
import { exerciseHref } from '@/lib/training/jump';
import { completedSetsFor, exerciseSetsFor, lastTrainedDate, muscleGlow, plannedSetsFor } from '@/lib/training/volume';
import type { DoneMap } from '@/lib/training/types';
import { useHydrated } from '@/lib/useHydrated';
import { scrollBehavior } from './cardBody';
import { WeekFigure, type FigureMuscle } from './WeekFigure';

interface Row {
  card: VolumeCard;
  planned: number;
  done: number;
}

/**
 * "Am I hitting my volume?" (C5 and U7 in the redesign review): each
 * muscle's ticked sets this training week against the sets the week plans
 * for it, as a bar, beside the week on the body (WeekFigure: the more of a
 * muscle's sets are done, the more it glows). Pointing at a muscle on the
 * figure or at its row picks it in both and shows its detail: sets, when
 * it was last trained, the program's target and the exercises that work
 * it, each a link to it on Train. A click or tap keeps it picked until
 * closed, and pointing at others meanwhile only previews them. Muscles and
 * colours are the Volume section's; sets count every exercise tagged with
 * the muscle (lib/training/volume.ts), so a fully ticked week fills every
 * bar.
 */
export function MuscleWeek() {
  const hydrated = useHydrated();
  const routine = useRoutine();
  const doneMap = useTraining((s) => s.doneMap);
  const logMap = useTraining((s) => s.logMap);
  const today = useToday();
  const rows = useMemo<Row[]>(
    () =>
      volumeCards.map((card) => ({
        card,
        planned: plannedSetsFor(card.muscle, routine) ?? card.sets,
        done: completedSetsFor(card.muscle, doneMap, routine) ?? 0,
      })),
    [doneMap, routine],
  );

  // hover: what a mouse points at (or the keyboard focuses); pinned: what a click or tap chose.
  // A pinned muscle keeps the detail: pointing at another only previews it (peek), faintly,
  // on the body and in the list, and a click moves the pin.
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const active = pinned ?? hover;
  const peek = pinned && hover !== pinned ? hover : null;
  const detailRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<HTMLElement>(null);
  const pick = (name: string) => setPinned((p) => (p === name ? null : name));

  // Pointing away lets go after a moment, and pointing at the detail holds it, so the mouse
  // can cross from a row or the body to the detail's links.
  const letGo = useRef<ReturnType<typeof setTimeout>>(undefined);
  const preview = (name: string | null) => {
    clearTimeout(letGo.current);
    if (name) setHover(name);
    else letGo.current = setTimeout(() => setHover(null), 350);
  };
  useEffect(() => () => clearTimeout(letGo.current), []);
  const close = () => {
    clearTimeout(letGo.current);
    setPinned(null);
    setHover(null);
  };

  useEffect(() => {
    if (!pinned) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(null);
        setHover(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pinned]);

  // Wide: the figure and detail stay in view as the list scrolls (sticky, app.css). Taller than the
  // window, the column moves with the page until its far end shows, either way, then holds,
  // so a long detail (Chest's lifts) reads with the page's own scroll, not a box of its own.
  const sideRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const side = sideRef.current;
    if (!side) return;
    const GAP = 24;
    let top = GAP;
    let lastY = window.scrollY;
    let frame = 0;
    const apply = () => {
      frame = 0;
      const y = window.scrollY;
      if (getComputedStyle(side).position !== 'sticky') {
        side.style.removeProperty('--side-top');
        lastY = y;
        return;
      }
      const main = side.closest('.app-main');
      const covered = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0; // the tab bar or rest dock
      const lowest = Math.min(GAP, window.innerHeight - covered - side.offsetHeight - GAP);
      top = Math.max(lowest, Math.min(GAP, top - (y - lastY)));
      lastY = y;
      side.style.setProperty('--side-top', `${Math.round(top)}px`);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const resized = new ResizeObserver(schedule);
    resized.observe(side);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  // A row tapped on a phone (the figure and its detail above the list): bring them into view,
  // the figure at the top so the picked muscle glows above its detail.
  const pickRow = (name: string) => {
    pick(name);
    requestAnimationFrame(() => {
      const box = detailRef.current?.getBoundingClientRect();
      if (box && (box.top < 0 || box.top > window.innerHeight * 0.6))
        figureRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    });
  };

  const figure = useMemo<FigureMuscle[]>(
    () =>
      rows.map(({ card, planned, done }) => ({
        name: card.muscle,
        ids: WEEK_MUSCLES[card.muscle.toLowerCase()] ?? [],
        ...muscleGlow(hydrated ? done : 0, planned),
      })),
    [rows, hydrated],
  );

  const onMouse = (e: PointerEvent, name: string | null) => {
    if (e.pointerType !== 'touch') preview(name);
  };
  const shown = rows.find((r) => r.card.muscle === active) ?? null;

  return (
    <section className="muscle-week" aria-labelledby="muscle-week-title">
      <div className="muscle-heading"><h2 id="muscle-week-title">Sets by muscle</h2>
        <Link href="/program#routine">Edit routine</Link>
      </div>
      <p className="muscle-week-lead">This week&apos;s ticked sets for each muscle, against what the program plans for it.</p>
      <div className="muscle-week-layout" data-picked={pinned ? '' : undefined}>
        <div ref={sideRef} className="muscle-week-side">
          <figure ref={figureRef} className="muscle-week-figure">
            <WeekFigure
              muscles={figure}
              active={active}
              peek={peek}
              onHover={preview}
              onPick={pick}
              label="Your week on the body: the more of a muscle's planned sets are done, the more it glows."
            />
            <figcaption>Brighter glow: more of that muscle&apos;s sets done this week.</figcaption>
          </figure>
          <div
            ref={detailRef}
            className="muscle-detail-slot"
            aria-live="polite"
            onPointerEnter={(e) => {
              if (e.pointerType !== 'touch') clearTimeout(letGo.current);
            }}
            onPointerLeave={(e) => onMouse(e, null)}
          >
            {shown ? (
              <MuscleDetail
                row={shown}
                doneMap={doneMap}
                last={hydrated && today ? lastTrainedDate(shown.card.muscle, logMap, routine) : null}
                today={today}
                pinned={pinned === shown.card.muscle}
                onClose={close}
              />
            ) : (
              <MuscleHint rows={rows} hydrated={hydrated} />
            )}
          </div>
        </div>
        <ul className="muscle-week-list">
          {rows.map(({ card, planned, done }) => {
            const last = hydrated && today ? lastTrainedDate(card.muscle, logMap, routine) : null;
            const full = planned > 0 && done >= planned;
            const classes = ['muscle-week-row'];
            if (full) classes.push('complete');
            if (active === card.muscle) classes.push('on');
            if (peek === card.muscle) classes.push('peek');
            return (
              <li key={card.muscle} className={classes.join(' ')} data-muscle={card.muscle} style={{ '--row-color': card.color } as CSSProperties}>
                <button
                  type="button"
                  className="muscle-week-pick"
                  aria-pressed={pinned === card.muscle}
                  onClick={() => pickRow(card.muscle)}
                  onPointerEnter={(e) => onMouse(e, card.muscle)}
                  onPointerLeave={(e) => onMouse(e, null)}
                  // the keyboard's focus picks like a pointer; a tap's focus mustn't, or a second tap couldn't close it
                  onFocus={(e) => {
                    if (e.currentTarget.matches(':focus-visible')) setHover(card.muscle);
                  }}
                  onBlur={() => setHover(null)}
                >
                  <span className="muscle-week-name">
                    {card.muscle}
                    {last ? <span className="muscle-week-last">last trained {formatRecency(last, today)}</span> : null}
                  </span>
                  <span className="muscle-week-bar" aria-hidden="true">
                    <span style={{ transform: `scaleX(${planned ? Math.min(1, done / planned) : 0})`, background: card.fill }} />
                  </span>
                  <span className="muscle-week-count">
                    {done}
                    <span> / {planned}</span>
                    <span className="visually-hidden"> sets</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="muscle-week-note">
        Every set of an exercise that works a muscle counts for it, so biceps also count the pulldowns and forearms the hammer-grip curls: more than the
        direct sets on <Link href="/learn/volume">Learn → Volume</Link>, which explains the numbers and the 10–20 set growth zone.
      </p>
    </section>
  );
}

/**
 * The picked muscle in full: sets done of the week's target, when it was
 * last trained, the program's target and what Learn → Volume says of it
 * (a verdict on the plan, never on sets done: "Optimal" beside 0 sets
 * read as praise, C12 in the redesign review), and every exercise that
 * works it with its sets this week, each opening on Train.
 */
function MuscleDetail({
  row,
  doneMap,
  last,
  today,
  pinned,
  onClose,
}: {
  row: Row;
  doneMap: DoneMap;
  last: string | null;
  today: string;
  pinned: boolean;
  onClose: () => void;
}) {
  const { card, planned, done } = row;
  const pct = planned ? Math.round((100 * Math.min(done, planned)) / planned) : 0;
  const routine = useRoutine();
  const lifts = useMemo(() => exerciseSetsFor(card.muscle, doneMap, routine), [card.muscle, doneMap, routine]);
  const spill = planned - card.sets;
  const advice = volumeReport(routine).find(row => row.card === card)!;
  return (
    <article className="muscle-detail" aria-label={`${card.muscle} this week`} style={{ '--md-color': card.color } as CSSProperties}>
      <header className="muscle-detail-head">
        <h3>
          {card.muscle}
          {card.detail ? <span> {card.detail}</span> : null}
        </h3>
        {pinned ? (
          <button type="button" className="muscle-detail-close" onClick={onClose} aria-label={`Close ${card.muscle}`}>
            ×
          </button>
        ) : null}
      </header>
      <p className="muscle-detail-sets">
        <strong>{done}</strong>
        <span> / {planned} sets</span>
        <em>{pct}%</em>
      </p>
      <span className="muscle-week-bar muscle-detail-bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${Math.min(1, done / (planned || 1))})`, background: card.fill }} />
      </span>
      {last && today ? <p className="muscle-detail-last">Last trained {formatRecency(last, today)}</p> : done === 0 ? <p className="muscle-detail-last">No sets yet this week</p> : null}

      <div className="muscle-detail-plan">
        {advice.delta ? <div data-level={advice.level}>
          <h4>Volume Doctor</h4>
          <p>ÉCORCHÉ {advice.target} → {planned} sets ({advice.change}) · <strong>{advice.label}</strong></p>
          <p className="muscle-detail-note">{advice.note}</p>
        </div> : <>
        <h4>Program&apos;s weekly target</h4>
        <p>
          {planned} sets a week counted here
          {spill > 0 ? (
            <>
              : {card.sets} direct, plus {spill} from other lifts that also work it
            </>
          ) : null}
          . Learn → Volume rates the plan <span className={`volume-verdict verdict-${card.verdict.tone}`}>{card.verdict.label}</span>.
        </p>
        <p className="muscle-detail-note">{card.note}</p>
        </>}
      </div>

      <div className="muscle-detail-lifts">
        <h4>Where it&apos;s trained</h4>
        <ul>
          {lifts.map(({ slot, ex, dayLabel, done: d, total }) => (
            <li key={slot} className={d >= total ? 'done' : undefined}>
              <Link href={exerciseHref(slot)}>
                <span className="muscle-detail-day">{dayLabel}</span>
                <span className="muscle-detail-lift">{displayName(ex)}</span>
                <span className="muscle-detail-count">
                  {d}/{total}
                  <span className="visually-hidden"> sets done, open on Train</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

/** Before a muscle is picked (wide screens): the week's headline and how to pick one. */
function MuscleHint({ rows, hydrated }: { rows: readonly Row[]; hydrated: boolean }) {
  const best = hydrated ? [...rows].filter((r) => r.done > 0).sort((a, b) => b.done / b.planned - a.done / a.planned)[0] : undefined;
  const untouched = hydrated ? rows.filter((r) => r.done === 0).length : rows.length;
  return (
    <div className="muscle-detail muscle-detail-hint">
      <p className="muscle-detail-hint-lead">Point at a muscle, on the body or in the list, to see its sets and the exercises that work it. Click to keep it open.</p>
      {best ? (
        <p>
          Most worked so far: <strong style={{ color: best.card.color }}>{best.card.muscle}</strong>, {best.done} of {best.planned} sets.
          {untouched > 0 ? ` ${untouched} of ${rows.length} muscles not touched yet.` : ' Every muscle has had some work.'}
        </p>
      ) : (
        <p>Nothing ticked yet this week: the body lights up as you train.</p>
      )}
    </div>
  );
}
