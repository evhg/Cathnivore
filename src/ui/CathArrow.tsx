import { useLayoutEffect, useState } from 'react'
import type { RegionId } from '../engine/types'
import { cathArrowPath, type CathArrowPath } from './cathArrow'

// Plan item 958: Cath's advice drawn on the table. While she tips a move that plays into a region, a chalk-dashed
// arrow runs from the card she'd play to her ring on that region's hex (item 402's ring and stake). Measured from the
// DOM like item 814's plan arrows (the hand and the board are laid out apart), redrawn on resize, on a scroll of the
// phone's card strip and once the card's lift has settled; pointer-events none. Any move, or arming another card,
// takes the suggestion (and so the arrow) away: the caller passes no region then.

/** The card she'd play: the hand's card carrying her leaf (never the rail's saved-for goal ticket). */
const CARD = '[data-hand-card][data-suggested]'
/** Speech on the table (hers, a producer's): the chalk passes under it, never through its words. */
const SPEECH = '.voice, .producer-line'
/** The phone hand's count plate (plan item 969 line 2): the chalk crossed its range ('4–▮ of 6'), so it passes under it. */
const LABELS = '.hand-count'
/** The board's name plates and their status discs (plan item 965): the chalk passes under them too, so a name it
 *  crosses ('Oakvale') and its badge stay whole. */
const PLATES = '.map .region-plaque, .map .region-status-disc'

interface Hole {
  x: number
  y: number
  w: number
  h: number
  r: number
}

export function CathArrow({ region, tick }: { region: RegionId | undefined; tick: string }) {
  const [path, setPath] = useState<CathArrowPath | null>(null)
  const [holes, setHoles] = useState<Hole[]>([])
  useLayoutEffect(() => {
    if (!region) {
      setPath(null)
      return
    }
    const measure = () => {
      const card = [...document.querySelectorAll<HTMLElement>(CARD)].find((e) => e.getClientRects().length > 0)
      const ring = document.querySelector(`.map [data-cath-pick="${region}"] .cath-pick-ring`)
      const c = card?.getBoundingClientRect()
      const g = ring?.getBoundingClientRect()
      if (!c || !g || !c.width || !g.width) return setPath(null)
      // A card scrolled out of the phone's strip has nothing on screen to point from.
      if (c.right < 0 || c.left > window.innerWidth || c.bottom < 0 || c.top > window.innerHeight) return setPath(null)
      const next = cathArrowPath(c, g)
      setPath((prev) => (prev && next && prev.d === next.d ? prev : next))
      const hole = (sel: string, pad: number) =>
        [...document.querySelectorAll(sel)]
          .map((e) => e.getBoundingClientRect())
          .filter((b) => b.width > 0 && b.height > 0)
          .map((b) => ({ x: Math.round(b.left - pad), y: Math.round(b.top - pad), w: Math.round(b.width + pad * 2), h: Math.round(b.height + pad * 2), r: pad * 2 }))
      const found = [...hole(SPEECH, 6), ...hole(PLATES, 3), ...hole(LABELS, 3)]
      setHoles((prev) => (JSON.stringify(prev) === JSON.stringify(found) ? prev : found))
    }
    measure()
    // The hand deals in and the suggested card lifts (items 177, 141), and the phone's strip scrolls it into view after
    // a move: measure again whenever a transition or animation ends, or the page scrolls or resizes (once a frame).
    let raf = 0
    const soon = () => {
      if (!raf) raf = window.requestAnimationFrame(() => ((raf = 0), measure()))
    }
    const timer = window.setTimeout(soon, 400)
    const events = ['resize', 'scroll', 'transitionend', 'animationend'] as const
    events.forEach((e) => (e === 'resize' ? window : document).addEventListener(e, soon, true))
    return () => {
      window.clearTimeout(timer)
      window.cancelAnimationFrame(raf)
      events.forEach((e) => (e === 'resize' ? window : document).removeEventListener(e, soon, true))
    }
  }, [region, tick])
  if (!region || !path) return null
  return (
    <svg
      className="cath-arrow"
      data-region={region}
      data-ends={`${Math.round(path.start.x)},${Math.round(path.start.y)} ${Math.round(path.end.x)},${Math.round(path.end.y)}`}
      aria-hidden="true"
      focusable="false"
    >
      {holes.length > 0 && (
        <mask id="cath-arrow-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
          <rect x="0" y="0" width="100%" height="100%" fill="white" />
          {holes.map((h, i) => (
            <rect key={i} x={h.x} y={h.y} width={h.w} height={h.h} rx={h.r} fill="black" />
          ))}
        </mask>
      )}
      <g mask={holes.length > 0 ? 'url(#cath-arrow-mask)' : undefined}>
        <path className="cath-arrow-halo" d={path.d} />
        <path className="cath-arrow-halo" d={path.head} />
        <path className="cath-arrow-line" d={path.d} />
        <path className="cath-arrow-head" d={path.head} />
      </g>
    </svg>
  )
}
