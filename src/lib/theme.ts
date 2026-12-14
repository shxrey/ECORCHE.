/**
 * Light or dark (C7 in the redesign review). The lifter's choice on You,
 * kept on this device only (a phone and a laptop can differ, so it isn't
 * synced), else the phone's own setting. THEME_SCRIPT, in the page's head,
 * applies it before anything is drawn, and again when the phone switches;
 * src/styles/light.css is the light theme.
 */
export type ThemeChoice = 'system' | 'light' | 'dark';

/** localStorage key. Absent means "follow the phone". */
export const THEME_KEY = 'ecorche_theme_v1';

/** The browser bar's colour for each theme (the page background). */
export const THEME_COLORS = { dark: '#0A0B08', light: '#ECEBE5' } as const;

/**
 * Also flags saved routine days before the app paints its protocol fallback.
 * Runs in the head, before the page is drawn: sets <html data-theme> from the
 * choice or the phone, and the browser bar's colour to match; follows the
 * phone when it switches. window.__applyTheme lets setThemeChoice re-run it.
 */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,m=window.matchMedia('(prefers-color-scheme: light)');try{var r=JSON.parse(localStorage.getItem('hb_routine_v1'));if(r&&r.days&&Object.keys(r.days).length)d.setAttribute('data-routine','')}catch(e){}function a(){var c=null;try{c=localStorage.getItem('${THEME_KEY}')}catch(e){}var t=c==='light'||c==='dark'?c:(m.matches?'light':'dark');d.setAttribute('data-theme',t);var s=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<s.length;i++)s[i].setAttribute('content',t==='light'?'${THEME_COLORS.light}':'${THEME_COLORS.dark}')}a();if(m.addEventListener)m.addEventListener('change',a);document.addEventListener('DOMContentLoaded',a);window.__applyTheme=a})();`;

const listeners = new Set<() => void>();

export function readThemeChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

/** Saves the choice on this device and applies it at once. */
export function setThemeChoice(choice: ThemeChoice): void {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    /* storage refused: it still applies for this visit */
  }
  const apply = (window as unknown as { __applyTheme?: () => void }).__applyTheme;
  if (apply) apply();
  else document.documentElement.dataset.theme = choice === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : choice;
  listeners.forEach((listener) => listener());
}

/** For useSyncExternalStore (ThemeSetting): told whenever the choice changes. */
export function subscribeThemeChoice(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
