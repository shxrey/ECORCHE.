/**
 * How sharp the 3D is drawn: as sharp as the screen, up to twice the page's
 * own pixels, until a graphics chip shows it can't keep up. Then it gets fewer
 * pixels, a step at a time, and never more again while the stage is open: a
 * phone turned on its side is no faster for it.
 */

/** Frames farther apart than this say nothing about the chip: the tab was away, or something else held the page up, ms. */
const AWAY = 250;
/** How many frames it goes by. */
const FRAMES = 45;

export class Sharpness {
  /** picture pixels to each of the page's, as last asked for */
  now = 1;
  private most = 2;
  private n = 0;
  private ms = 0;
  private busy = 0;
  /** the processor's part of the frame being drawn */
  private work = 0;

  /** For a screen with this many pixels to each of the page's. */
  fit(screen: number): number {
    return (this.now = Math.min(this.most, screen || 1));
  }

  /** The processor was busy this long with the frame just drawn. */
  worked(ms: number) {
    this.work += ms;
  }

  /** A frame came this long after the one before; true when the picture should get coarser. */
  frame(ms: number): boolean {
    const { work } = this;
    this.work = 0;
    if (ms > AWAY) return false;
    this.ms += ms;
    this.busy += work;
    if (++this.n < FRAMES) return false;
    const [mean, busy] = [this.ms / this.n, this.busy / this.n];
    this.n = this.ms = this.busy = 0;
    // (when it's the processor that's behind, fewer pixels would only blur the picture)
    if (mean < 21.5 || busy > 10 || this.now <= 1) return false;
    this.now = this.most = Math.max(1, this.now * 0.8);
    return true;
  }
}
