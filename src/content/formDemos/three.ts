/**
 * The demos that play in live 3D (src/lib/formDemo/three/, whose lifts.ts
 * holds each one's equipment and landmarks). Every other demo, and these too
 * where a browser can't draw 3D, plays as the flat drawing.
 *
 * Kept apart from lifts.ts so knowing it doesn't load any 3D code.
 */
export const IN_3D: ReadonlySet<string> = new Set(['bench-press', 'back-squat', 'wide-pulldown', 'barbell-rdl']);
