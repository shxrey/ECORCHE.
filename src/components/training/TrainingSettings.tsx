'use client';

import { nudge } from '@/components/app/nudge';
import { showToast } from '@/components/overlays/feedback';
import { trainingStore, useTraining } from '@/lib/training/client';

/**
 * The kg / lb switch and Auto-Rest, set once and rarely touched (on You,
 * and in the long page's tracker). The tracker's markup, so the original
 * styles apply. Saved weights are
 * always kg: the unit only changes what's shown.
 */
export function TrainingSettings() {
  const unit = useTraining((s) => s.prefs.unit);
  const autoRest = useTraining((s) => s.prefs.autoRest);

  const setUnit = (next: 'kg' | 'lb') => {
    if (next === unit) return;
    trainingStore().setPrefs({ unit: next });
    showToast(`Weights now in ${next === 'lb' ? 'pounds (lb)' : 'kilograms (kg)'}. Your logged history is unchanged.`);
    nudge('settings');
  };
  const setAutoRest = (on: boolean) => {
    trainingStore().setPrefs({ autoRest: on });
    nudge('settings');
  };

  return (
    <div className="tracker-settings-row">
      <div className="unit-toggle" role="group" aria-label="Weight unit">
        <span className="unit-toggle-label" aria-hidden="true">
          Units
        </span>
        {(['kg', 'lb'] as const).map((u) => (
          <button key={u} type="button" className={u === unit ? 'active' : undefined} data-unit={u} aria-pressed={u === unit} onClick={() => setUnit(u)}>
            {u}
          </button>
        ))}
      </div>
      <label className="auto-rest-toggle">
        <input type="checkbox" id="autoRestToggle" checked={autoRest} onChange={(e) => setAutoRest(e.target.checked)} />
        <span className="auto-rest-switch" aria-hidden="true" />{' '}
        <span className="auto-rest-label">
          <span className="arl-title">Auto-Rest</span> <span className="arl-sub">Start rest timer when a set is marked done</span>
        </span>
      </label>
    </div>
  );
}
