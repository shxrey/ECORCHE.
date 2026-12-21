import { volumeCards, type VolumeCard } from '@/content/volume';
import { plannedSetsFor } from '../training/volume';
import { PROTOCOL, type Routine } from './routine';

// Count both sides like Week, including indirect work. Learn's direct counts differ.
const baseline = volumeCards.map(card => ({ card, target: plannedSetsFor(card.muscle, PROTOCOL)! }));

export function assess(card: VolumeCard, target: number, sets: number) {
  const delta = sets - target;
  const change = delta > 0 ? '+' + delta : String(delta);
  const result = { card, target, sets, delta, change };
  if (!delta) return { ...result, level: 'same', label: card.verdict.label, note: card.note };
  if (!sets) return { ...result, level: 'red', label: 'No sets', note: 'No exercise in this week trains this muscle.' };
  if (3 * sets <= 2 * target) return { ...result, level: 'amber', label: 'Low volume', note: 'At least a third below the protocol.' };
  if (sets > 20 && sets > target) return { ...result, level: 'amber', label: 'High volume', note: 'Above both 20 weekly sets and the protocol.' };
  return { ...result, level: 'changed', label: delta > 0 ? 'More sets' : 'Fewer sets',
    note: Math.abs(delta) + (Math.abs(delta) === 1 ? ' set ' : ' sets ') + (delta > 0 ? 'above' : 'below') + ' the protocol each week.' };
}

export function volumeReport(routine: Routine) {
  return baseline.map(({ card, target }) => assess(card, target, plannedSetsFor(card.muscle, routine)!));
}
