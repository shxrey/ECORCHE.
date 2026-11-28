import { reveal } from '@/components/shell/reveal';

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
