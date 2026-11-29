import { reveal } from '@/components/shell/reveal';

/** How the page scrolls by itself: smoothly, or at once for people who turn on "reduce motion". */
export function scrollBehavior(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

/**
 * How much of the screen's foot is covered (app pages): the phone's tab bar
 * and the docked rest timer (by height: the timer may still be sliding in),
 * up to the "?" button floating above them, which sits over the ✓ column.
 */
function coveredAtFoot(): number {
  const shown = (el: HTMLElement) => {
    const style = getComputedStyle(el);
    return style.position === 'fixed' && style.display !== 'none';
  };
  let px = 0;
  for (const el of document.querySelectorAll<HTMLElement>('.app-nav, .rest-dock.visible')) if (shown(el)) px += el.offsetHeight;
  const help = document.querySelector<HTMLElement>('.app-frame .standards-fab');
  if (help && shown(help)) px = Math.max(px, window.innerHeight - help.getBoundingClientRect().top);
  return px;
}

/**
 * Scrolls the page, if needed, so `el` sits between the pinned session bar
 * and whatever is docked at the foot of the screen. Only the page scrolls:
 * scrollIntoView would also scroll a card's clipped body while it opens.
 */
export function revealInWindow(el: Element | null | undefined): void {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const top = (document.getElementById('sessionMinibar')?.getBoundingClientRect().bottom ?? 0) + 12;
  const bottom = window.innerHeight - coveredAtFoot() - 16;
  // Too low: up until its foot shows, but never so far that its top goes under the bar.
  const by = rect.top < top ? rect.top - top : rect.bottom > bottom ? Math.min(rect.bottom - bottom, rect.top - top) : 0;
  if (by) window.scrollBy({ top: by, behavior: scrollBehavior() });
}

/**
 * Opens or closes a card's body with a height animation. Opening animates to
 * the measured height, then lifts the cap so the body can grow (notes, etc.);
 * closing snaps to the current height first, since CSS can't animate from "none".
 */
export function animateBody(card: HTMLElement, body: HTMLElement, inner: HTMLElement, open: boolean) {
  if (open) {
    body.style.maxHeight = inner.scrollHeight + 'px';
    const onEnd = (e: TransitionEvent) => {
      if (e.target !== body || e.propertyName !== 'max-height') return;
      if (card.classList.contains('expanded')) body.style.maxHeight = 'none';
      body.removeEventListener('transitionend', onEnd);
    };
    body.addEventListener('transitionend', onEnd);
  } else {
    body.style.maxHeight = inner.scrollHeight + 'px';
    void body.offsetHeight; // one reflow, so there's a height to animate from
    body.style.maxHeight = '0px';
  }
}

/**
 * A training day shown again (on load too): its headings fade in again and
 * its exercise cards replay their entrance, one after another.
 */
export function replayEntrance(day: HTMLElement): void {
  day.querySelectorAll('.reveal').forEach((r) => reveal.replay(r));
  const cards = day.querySelectorAll<HTMLElement>('.exercise-card');
  cards.forEach((c) => (c.style.animation = 'none'));
  void day.offsetWidth; // one reflow for the whole day, so the animations restart
  cards.forEach((c, i) => {
    c.style.animation = 'fadeUp 0.5s ease forwards';
    c.style.animationDelay = `${i * 0.06}s`;
  });
}
