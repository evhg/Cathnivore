// Plan item 978: the phone counter's hand as one held fan, the whole hand at a glance. The lifted card stands whole on
// top; the cards before it tuck under it leftwards and the cards after it rightwards, each showing an equal strip on
// its outer side, where its name runs up the card (the spine). Pure geometry, so it is unit-tested
// (tests/hand-fan.test.ts); Game.tsx's layFan turns it into margins.

/** The lifted card's width: wide enough to read its rules (the plan asks 150 px+). */
export const FAN_LIFT_W = 156
/** The narrowest strip that still carries a spine's name; below it the fan swipes sideways. */
export const FAN_STRIP_MIN = 32
/** The widest strip: a short hand doesn't spread into gaps. */
export const FAN_STRIP_MAX = 64

export interface FanLayout {
  /** each card's left edge, from the fan's start */
  lefts: number[]
  /** the strip each covered card shows */
  strip: number
  /** the fan's whole width */
  span: number
  /** which side of each card shows ('l' before the lifted card, 'r' after it, '' the lifted card) */
  sides: ('l' | 'r' | '')[]
}

/** Lays out `rest` card widths in `avail` px with card `lifted` at `liftW`. */
export function fanLayout(rest: number[], lifted: number, liftW: number, avail: number): FanLayout {
  const n = rest.length
  const raw = n > 1 ? (avail - liftW) / (n - 1) : 0
  const strip = Math.floor(Math.min(FAN_STRIP_MAX, Math.max(FAN_STRIP_MIN, raw)))
  const liftLeft = lifted * strip
  const lefts = rest.map((w, i) => {
    if (i <= lifted) return i * strip
    // a card after the lifted one shows its right edge: it ends one strip past the card before it
    return liftLeft + liftW + (i - lifted) * strip - w
  })
  const sides = rest.map((_, i) => (i < lifted ? 'l' : i > lifted ? 'r' : '') as FanLayout['sides'][number])
  return { lefts, strip, span: (n - 1) * strip + liftW, sides }
}

/** A card's short name for its spine: the face's name without its effect, region, pick line or 'Buy'. */
export function spineName(card: Element): string {
  const label = card.querySelector('.action-family-text') ?? card.querySelector('.action-label')
  if (!label) return ''
  const copy = label.cloneNode(true) as Element
  copy
    .querySelectorAll('svg, .action-effect, .action-pick, .action-more, .action-region, .action-word, .visually-hidden, .action-family-where, .action-colon, .action-remove, .action-why-not')
    .forEach((n) => n.remove())
  return (copy.textContent ?? '')
    .replace(/\u00ad/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^(Buy|Scheme:)\s+/, '')
    .replace(/\s*[:…].*$/, '')
    .trim()
}

/** A spine name longer than this sets in the caption size, so it stays whole up a phone card. */
export const SPINE_LONG = 12
