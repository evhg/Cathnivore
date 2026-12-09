// Plan item 921: Bea (Cath's daughter, six), drawn to the family's art, for every game that shows her: Runnel's garden
// first. Her parts carry `.ga-*` classes, which each game colours with its own tokens (Runnel's styles.css).

const p = (d: string, cls: string) => `<path d="${d}" class="${cls}"/>`
const c = (cx: number, cy: number, r: number, cls: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" class="${cls}"/>`
const e = (cx: number, cy: number, rx: number, ry: number, cls: string) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" class="${cls}"/>`
const svg = (inner: string, title: string | undefined, extra = ''): string =>
  `<svg class="ga${extra}" viewBox="-16 -18 32 32" ${title ? `role="img" aria-label="${title}"` : 'aria-hidden="true"'}><g>${inner}</g></svg>`

/** Plan item 921: Bea's expressions: cheering (the solve), proud (her garden), waiting (by the gate for the water). */
export type BeaMood = 'cheer' | 'proud' | 'waiting'

/** Plan item 921: Bea's face, drawn to the family's art (Cath's bible): eyes with a catch-light each, brows, cheeks, a
 *  nose and a mouth that carry her mood, so she reads as a child, not a dot-eyed doll, at 30-160 px. */
function beaFace(mood: BeaMood): string {
  const lift = mood === 'cheer' ? -0.5 : 0
  const eyes = [-2.5, 1.5]
    .map((x) => e(x, -7, 0.95, 1.15, 'ga-face') + c(x + 0.35, -7.45, 0.38, 'ga-eye-hi'))
    .join('')
  const brows =
    mood === 'waiting'
      ? p('M-3.5 -9.1 l2 -0.5 M2.5 -9.1 l-2 -0.5', 'ga-brow')
      : p(`M-3.5 ${-9.2 + lift} q1 -0.6 2 0 M0.5 ${-9.2 + lift} q1 -0.6 2 0`, 'ga-brow')
  const cheeks = e(-3.9, -5.2, 1.1, 0.65, 'ga-cheek') + e(2.9, -5.2, 1.1, 0.65, 'ga-cheek')
  const nose = c(-0.5, -5.6, 0.32, 'ga-nose')
  const mouth =
    mood === 'cheer'
      ? p('M-2 -4 Q-0.5 -1.5 1 -4 Z', 'ga-mouth') + p('M-1.2 -2.8 Q-0.5 -2.1 0.2 -2.8', 'ga-tongue')
      : mood === 'proud'
        ? p('M-1.9 -3.9 Q-0.5 -2.5 0.9 -3.9', 'ga-mouth-line')
        : p('M-1.3 -3.5 Q-0.5 -3 0.3 -3.5', 'ga-mouth-line')
  return eyes + brows + cheeks + nose + mouth
}

/** Bea (Cath's daughter, six) with her watering can, in the garden on a day the daily is solved. Her look
 *  follows the cast: dark hair in two bunches with yellow bobbles, a pink cardigan (plan item 921: over a yellow
 *  skirt, its collar and buttons, red shoes, and a face drawn like the family's). */
export function beaWateringSvg(title?: string, mood: BeaMood = 'cheer'): string {
  const art =
    e(0, 13, 9, 2, 'ga-soil') +
    p('M-2.6 7.5 V12 M1.4 7.5 V12', 'ga-leg') +
    e(-2.9, 12.3, 1.35, 0.75, 'ga-shoe') + e(1.7, 12.3, 1.35, 0.75, 'ga-shoe') +
    p('M-5.8 6.2 H4.8 L5.6 8.2 H-6.6 Z', 'ga-dress') +
    p('M-5.5 6.6 Q-6.2 -1 -0.5 -1.8 Q5.2 -1 4.5 6.6 Z', 'ga-cardi') +
    p('M-2.4 -1.7 L-0.5 0.5 L1.4 -1.7 Z', 'ga-collar') +
    c(-0.5, 2, 0.36, 'ga-button') + c(-0.5, 3.9, 0.36, 'ga-button') +
    // her bunches behind her head, each tied with a yellow bobble
    c(-6.6, -8.4, 2.4, 'ga-hair') + c(5.6, -8.8, 2.4, 'ga-hair') + c(-6.4, -10.6, 0.95, 'ga-yellow') + c(5.4, -11, 0.95, 'ga-yellow') +
    c(-0.5, -7.3, 5.2, 'ga-skin') +
    p('M-5.6 -7.6 Q-5.6 -13.4 -0.5 -13.2 Q4.6 -13.4 4.6 -7.9 Q3.6 -10.6 1 -10.4 Q-0.5 -9.2 -2.2 -10.4 Q-4.8 -10.4 -5.6 -7.6 Z', 'ga-hair') +
    beaFace(mood) +
    p('M3.8 0 L8.4 1.4', 'ga-arm') + c(8.6, 1.5, 0.9, 'ga-skin') +
    // Plan item 567: her free arm, raised to wave (shown only as she reaches the garden at a solve; styles.css)
    `<g class="ga-wave">${p('M-4.8 0 Q-6.6 -3.4 -6.4 -8.8', 'ga-arm')}${c(-6.3, -9.7, 1.1, 'ga-skin')}</g>` +
    p('M8 -1 h6 v6 h-6 Z', 'ga-can') + p('M14 0 L18 -3', 'ga-can-spout') + p('M8 -1 Q11 -5 14 -1', 'ga-can-handle') +
    c(18.5, 0, 0.7, 'ga-water') + c(19, 2.5, 0.7, 'ga-water') + c(18, 5, 0.7, 'ga-water')
  return svg(art, title, ` ga-bea is-${mood}`)
}
