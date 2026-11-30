/**
 * The app menu's icons: simple line drawings in the same stroke style as the
 * session bar's buttons (TrainingMinibar), coloured by the link they sit in.
 */
const LINE = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
} as const;

/** Train: a dumbbell. */
export function IconTrain() {
  return (
    <svg {...LINE}>
      <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />
    </svg>
  );
}

/** Week: a calendar. */
export function IconWeek() {
  return (
    <svg {...LINE}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8.5 3v4M15.5 3v4M8 14h2M14 14h2M8 17h2" />
    </svg>
  );
}

/** Program: a list. */
export function IconProgram() {
  return (
    <svg {...LINE}>
      <path d="M9.5 6.5h10M9.5 12h10M9.5 17.5h10M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />
    </svg>
  );
}

/** Learn: an open book. */
export function IconLearn() {
  return (
    <svg {...LINE}>
      <path d="M12 7c-1.6-1.6-4.2-2.3-8.5-2.3v13.6c4.3 0 6.9.7 8.5 2.3 1.6-1.6 4.2-2.3 8.5-2.3V4.7C16.2 4.7 13.6 5.4 12 7z" />
      <path d="M12 7v13.6" />
    </svg>
  );
}

/** You: a person (the same figure as the long page's sign-in button). */
export function IconYou() {
  return (
    <svg {...LINE}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

/** A page that needs an account, on a visitor's menu: a small padlock beside its name. */
export function IconLock() {
  return (
    <svg {...LINE} width={12} height={12} strokeWidth={2.5} className="app-nav-lock">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
