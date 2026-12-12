// Plan item 978: the phone counter's hand as one held fan, the whole hand at a glance. The lifted card stands whole on
// top; the cards before it tuck under it leftwards and the cards after it rightwards, each showing an equal strip on
// its outer side, where its name runs up the card (the spine). Pure geometry, so it is unit-tested
// (tests/hand-fan.test.ts); Game.tsx's layFan turns it into margins.

/** The lifted card's width: wide enough to read its rules (the plan asks 150 px+). */
export const FAN_LIFT_W = 156
/** The lifted card's floor when a big hand needs the room (plan item 978: 150 px+). */
export const FAN_LIFT_MIN = 150
/** The narrowest strip that still carries a spine's name; below it the fan swipes sideways. */
export const FAN_STRIP_MIN = 24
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

/** Plan item 993: the cards off the lifted one are upright mini-cards (art, cost, a horizontal name), this wide. */
export const FAN_MINI_W = 64
/** The gap between two mini-cards. */
export const FAN_MINI_GAP = 4

/** Lays out `rest` card widths in `avail` px with card `lifted` at `liftW`. With `fixedStrip` (plan item 993's
 *  mini-cards) each card off the lifted one takes that step, side by side, and the row swipes when they don't fit. */
export function fanLayout(rest: number[], lifted: number, liftW: number, avail: number, fixedStrip?: number): FanLayout {
  const n = rest.length
  const raw = n > 1 ? (avail - liftW) / (n - 1) : 0
  const strip = fixedStrip ?? Math.floor(Math.min(FAN_STRIP_MAX, Math.max(FAN_STRIP_MIN, raw)))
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
  const name = (copy.textContent ?? '')
    // (soft hyphens stay: a long one-word name breaks at one onto its spine's second line)
    .replace(/\s+/g, ' ')
    .replace(/^(Buy|Scheme:)\s+/, '')
    .replace(/\s*[:…].*$/, '')
    .trim()
  return SPINE_SHORT[name] ?? name
}

/** Spines for the names too long for two lines up a 375 px phone's card (about 80 px): the card's face keeps the
 *  full name. (A name over 20 letters, tests/hand-fan.test.ts.) */
export const SPINE_SHORT: Record<string, string> = {
  'Wholesome Hollow Contract': 'Hollow Contract',
}

/** A spine name longer than this sets on two lines in the label size, so it stays whole up a phone card. */
export const SPINE_LONG = 11

/** A spine name's length as read (soft hyphens don't count). */
export const spineLength = (name: string) => name.replace(/\u00ad/g, '').length

/** The lifted card's width for a hand of `n` in `avail` px: FAN_LIFT_W, or down to FAN_LIFT_MIN when that alone makes
 *  the whole hand fit at FAN_STRIP_MIN strips. */
export function fanLiftWidth(n: number, want: number, avail: number): number {
  const fit = avail - (n - 1) * FAN_STRIP_MIN
  return fit >= want ? want : fit >= FAN_LIFT_MIN ? Math.floor(fit) : want
}
