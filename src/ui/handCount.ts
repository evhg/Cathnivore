// Plan item 895: the phone's hand says how much of it is in view ('3-5 of 6'), and how many cards wait in the
// Saving-for deck after it, so a sideways row never hides cards without a word. Pure, so it is unit-tested.

export interface CardSpan {
  left: number
  right: number
  /** A card of the Saving-for deck (after the hand), not a playable hand card. */
  later: boolean
}

export interface HandView {
  /** 1-based index of the first hand card in view, 0 when none is. */
  first: number
  last: number
  total: number
  /** Saving-for cards, and how many of them are in view. */
  later: number
  laterShown: number
  canBack: boolean
  canOn: boolean
}

/** A card counts as in view when more than half of it is inside [viewLeft, viewRight]. */
export function handView(cards: readonly CardSpan[], viewLeft: number, viewRight: number): HandView {
  let first = 0
  let last = 0
  let total = 0
  let later = 0
  let laterShown = 0
  let canBack = false
  let canOn = false
  for (const c of cards) {
    const mid = (c.left + c.right) / 2
    const shown = mid >= viewLeft && mid <= viewRight
    if (mid < viewLeft) canBack = true
    if (mid > viewRight) canOn = true
    if (c.later) {
      later++
      if (shown) laterShown++
      continue
    }
    total++
    if (shown) {
      if (!first) first = total
      last = total
    }
  }
  return { first, last, total, later, laterShown, canBack, canOn }
}

/** The plate's words: '3-5 of 6', '6 of 6', and the deck as '9 saving'. */
export function handViewLabel(v: HandView): { hand: string; deck: string } {
  const hand = v.first === 0 ? (v.total ? `${v.total} in hand` : '') : v.first === v.last ? `${v.first} of ${v.total}` : `${v.first}–${v.last} of ${v.total}`
  // (item 954: 'not yet', the desktop deck stub's words for the same pile: it said 'saving')
  const deck = v.later ? `${v.later} not yet` : ''
  return { hand, deck }
}
