/**
 * How the page scrolls by itself: smoothly, or at once for people who turn
 * on "reduce motion" in their phone's or computer's settings (the CSS
 * scroll-behavior in base.css already does the same for in-page jumps).
 */
export function scrollBehavior(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}
