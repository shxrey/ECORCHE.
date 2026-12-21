import { useRef, useState } from 'react';
import { WEEK_MUSCLES } from '@/content/muscleUse';
import { WeekFigure } from '@/components/training/WeekFigure';
import { volumeReport } from '@/lib/routine/doctor';
import type { Routine } from '@/lib/routine/routine';
import { muscleGlow } from '@/lib/training/volume';

type Rows = ReturnType<typeof volumeReport>;

export function Report({ rows, shared = false }: { rows: Rows; shared?: boolean }) {
  const [selected, select] = useState<string | null>(null);
  const [hover, point] = useState<string | null>(null);
  const report = useRef<HTMLDivElement>(null);
  const chosen = rows.find(row => row.card.muscle === selected);
  const max = Math.max(...rows.map(r => Math.max(r.target, r.sets)));
  const muscles = rows.map(({ card, sets, target }) => ({
    name: card.muscle,
    ids: WEEK_MUSCLES[card.muscle.toLowerCase()] ?? [],
    ...muscleGlow(sets, Math.max(target, 20)),
  }));
  const pick = (name: string) => {
    select(name === selected ? null : name);
    point(null);
    if (name !== selected) requestAnimationFrame(() => report.current?.parentElement?.scrollTo({ top: 0 }));
  };

  return <div ref={report} className="doctor-report">
    <small>Weekly sets · {shared ? 'Shared routine' : 'Draft'}</small>
    <h3>Volume Doctor</h3>
    <WeekFigure muscles={muscles} active={selected ?? hover} peek={selected && hover !== selected ? hover : null} onHover={point} onPick={pick}
      label={shared ? 'Weekly sets in the shared routine. Brighter muscles have more sets.' : 'Weekly sets in your draft. Brighter muscles have more sets.'} />
    {chosen && <div className="doctor-note" role="status" data-level={chosen.level}>
      <strong>{chosen.card.muscle} · {chosen.label}</strong>
      <p>{chosen.note}</p>
    </div>}
    <div className="doctor-line doctor-head"><span>Muscle</span><span title="ÉCORCHÉ protocol">Plan</span><span>{shared ? 'Shared' : 'Yours'}</span><span>Δ</span></div>
    {rows.map(({ card, sets, target, change, level, label }) => (
      <button key={card.muscle} className="doctor-line" data-level={level} data-muscle={card.muscle}
        aria-pressed={selected === card.muscle} onClick={() => pick(card.muscle)}
        onPointerEnter={e => { if (e.pointerType === 'mouse') point(card.muscle); }} onPointerLeave={() => point(null)}>
        <span>{card.muscle}<i><b style={{ width: sets / max * 100 + '%', background: card.fill }} /></i></span>
        <span>{target}</span><strong>{sets}</strong><span>{change}<span className="visually-hidden"> {label}</span></span>
      </button>
    ))}
    <p>Plan is the ÉCORCHÉ protocol. Select a muscle for its verdict.</p>
  </div>;
}

export function VolumeDoctor({ routine }: { routine: Routine }) {
  const rows = volumeReport(routine);
  const severity = (level: string) => level === 'red' ? 2 : level === 'amber' ? 1 : 0;
  const changed = rows.filter(r => r.delta).sort((a, b) => severity(b.level) - severity(a.level) || Math.abs(b.delta) - Math.abs(a.delta));
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <aside className="doctor-side" aria-label="Volume Doctor"><Report rows={rows} /></aside>
    <button className="doctor-open" data-level={changed[0]?.level} onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
      <strong>Volume Doctor</strong>
      <span>{changed.length ? changed.slice(0, 2).map(r => r.card.muscle + ' ' + r.target + ' → ' + r.sets).join(' · ') : 'Matches the protocol'}</span>
      <span aria-hidden="true">↑</span>
    </button>
    <dialog ref={dialog} className="science-panel doctor-sheet" aria-label="Volume Doctor" onClose={() => setOpen(false)}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="app-modal science-panel-box">
        <button className="modal-close" aria-label="Close Volume Doctor" onClick={() => dialog.current?.close()}>×</button>
        {open && <Report rows={rows} />}
      </div>
    </dialog>
  </>;
}
