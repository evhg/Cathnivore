import { useLayoutEffect, useState, type RefObject } from 'react'
import type { RegionId } from '../engine/types'

// Plan item 814: on a desktop, looking at one of Hollowell's moves (hover, focus or a pinned tap) draws a dashed
// memo line from that move's row on the plan to each region it targets, ending in a cold pin inside the hex.
// Measured from the DOM (the plan and the board are laid out apart), redrawn on resize; pointer-events none.

const SLOTS = ['squeeze', 'expand', 'scout'] as const
type Slot = (typeof SLOTS)[number]

interface Line {
  id: RegionId
  d: string
  x: number
  y: number
}

export function PlanArrows({ slot, regions, stripRef }: { slot: Slot | null; regions: readonly RegionId[]; stripRef: RefObject<HTMLElement | null> }) {
  const [lines, setLines] = useState<Line[]>([])
  const key = regions.join(',')
  useLayoutEffect(() => {
    if (!slot || !regions.length) {
      setLines([])
      return
    }
    const measure = () => {
      const strip = stripRef.current
      const row = strip?.querySelectorAll<HTMLElement>('.plan-strip-item')[SLOTS.indexOf(slot)]
      const from = row?.getBoundingClientRect()
      // Folded away (the phone's placard) or off screen: no line.
      if (!from || !from.width || !from.height) return setLines([])
      const out: Line[] = []
      for (const id of regions) {
        const hex = document.querySelector(`.map-wrap g[data-region="${id}"] > polygon.land-layer`)?.getBoundingClientRect()
        if (!hex || !hex.width) continue
        const cx = hex.left + hex.width / 2
        const cy = hex.top + hex.height / 2
        // Leave from the row's side that faces the hex, end a third of the way in from the hex's centre toward it.
        // A hex below a row of the side-by-side plaque (1280): leave from the row's foot, nearest the hex, and from under
        // the slogan tab hung beneath the plan where the line would cross it, not across the row's own words.
        const sideBySide = (strip?.getBoundingClientRect().width ?? 0) > from.width * 2
        const below = sideBySide && cy > from.bottom + 24
        const sx = below
          ? Math.min(Math.max(cx, from.left + 12), from.right - 12)
          : cx < from.left ? from.left : cx > from.right ? from.right : from.left + from.width / 2
        let sy = below ? from.bottom : from.top + from.height / 2
        if (below) {
          const tab = strip?.querySelector('.plan-plaque-tab')?.getBoundingClientRect()
          if (tab && tab.width && sx > tab.left && sx < tab.right && tab.top < sy + 12) sy = Math.max(sy, tab.bottom)
        }
        const ex = cx + (sx - cx) * 0.18
        const ey = cy + (sy - cy) * 0.18
        // A gentle bow, like a line pencilled on a memo.
        const mx = (sx + ex) / 2
        const my = (sy + ey) / 2 - Math.min(60, Math.hypot(ex - sx, ey - sy) * 0.18)
        out.push({ id, d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, x: ex, y: ey })
      }
      setLines(out)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands in for the regions array
  }, [slot, key, stripRef])
  if (!slot || !lines.length) return null
  return (
    <svg className="plan-arrows" data-slot={slot} aria-hidden="true" focusable="false">
      {lines.map((l) => (
        <g key={l.id} className="plan-arrow" data-target={l.id} data-end-x={Math.round(l.x)} data-end-y={Math.round(l.y)}>
          <path className="plan-arrow-halo" d={l.d} />
          <path className="plan-arrow-line" d={l.d} pathLength={100} />
          <circle className="plan-arrow-pin" cx={l.x} cy={l.y} r={6} />
          <circle className="plan-arrow-pin-glint" cx={l.x - 1.8} cy={l.y - 1.8} r={1.6} />
        </g>
      ))}
    </svg>
  )
}
