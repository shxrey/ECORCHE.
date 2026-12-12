import { CREST_FLAME, CREST_H, CREST_INK, CREST_W } from '@/lib/crest';

/** The V-wing crest on its own. Decorative: the lockup around it carries the name. */
export function Crest() {
  return (
    <svg className="brand-crest" viewBox={`0 0 ${CREST_W} ${CREST_H}`} aria-hidden="true" focusable="false">
      <path className="brand-crest-ink" d={CREST_INK} />
      <path className="brand-crest-flame" d={CREST_FLAME} />
    </svg>
  );
}

/**
 * The logo: crest, then ÉCORCHÉ in Anton with the last accent in Flame.
 * Put it inside an element with the class "brand-lockup" (the nav's
 * .nav-logo, the footer's .logo-text…), whose font size sets its size.
 *
 * The last letter is a plain E with the Flame accent drawn over it in CSS
 * (.brand-e::after in overrides.css), so the drawn word is "ÉCORCHE" and is
 * hidden from screen readers; they read the visually hidden "ÉCORCHÉ".
 */
export function BrandLockup() {
  return (
    <>
      <Crest />
      <span className="brand-word" aria-hidden="true">
        ÉCORCH<span className="brand-e">E</span>
      </span>
      <span className="brand-name">ÉCORCHÉ</span>
    </>
  );
}
