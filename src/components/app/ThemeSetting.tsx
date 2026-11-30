'use client';

import { useSyncExternalStore } from 'react';
import { readThemeChoice, setThemeChoice, subscribeThemeChoice, type ThemeChoice } from '@/lib/theme';

const CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Light, dark, or whatever the phone is set to (You). Kept on this device. */
export function ThemeSetting() {
  const choice = useSyncExternalStore(subscribeThemeChoice, readThemeChoice, (): ThemeChoice => 'system');
  return (
    <div className="unit-toggle theme-toggle" role="group" aria-label="Colour theme">
      <span className="unit-toggle-label" aria-hidden="true">
        Theme
      </span>
      {CHOICES.map(({ value, label }) => (
        <button key={value} type="button" className={value === choice ? 'active' : undefined} data-theme-choice={value} aria-pressed={value === choice} onClick={() => setThemeChoice(value)}>
          {label}
        </button>
      ))}
    </div>
  );
}
