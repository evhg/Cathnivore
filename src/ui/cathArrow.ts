// Plan item 958: the geometry of Cath's chalk arrow from the card she'd play to the region it plays into. Pure.

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface CathArrowPath {
  /** The chalk line, a quadratic bow from the card to the ring's edge. */
  d: string
  /** The arrowhead: two strokes back from the tip along the bow's last direction. */
  head: string
  start: { x: number; y: number }
  end: { x: number; y: number }
}

const r1 = (n: number) => Math.round(n * 10) / 10

/**
 * The arrow from the card `card` to the ring `ring` (both screen boxes). It leaves the card's edge that faces the
 * ring (its top when the ring is above, as at every table today; a side when the ring is level with it), bows
 * gently upward like a line chalked on the table, and stops on the ring's rim, so its tip sits inside the hex.
 * Returns null when the two overlap or touch (nothing to draw).
 */
export function cathArrowPath(card: Box, ring: Box): CathArrowPath | null {
  const cx = (ring.left + ring.right) / 2
  const cy = (ring.top + ring.bottom) / 2
  const rad = Math.min(ring.right - ring.left, ring.bottom - ring.top) / 2
  if (cx >= card.left && cx <= card.right && cy >= card.top && cy <= card.bottom) return null
  const mid = (card.left + card.right) / 2
  let s: [number, number]
  if (card.top - cy > rad * 0.5) {
    // The ring is above the card: leave from the top edge, toward the ring but inside the card's middle half.
    const quarter = (card.right - card.left) / 4
    s = [Math.min(Math.max(cx, mid - quarter), mid + quarter), card.top - 4]
  } else if (cx < card.left) {
    s = [card.left - 4, (card.top + card.bottom) / 2]
  } else if (cx > card.right) {
    s = [card.right + 4, (card.top + card.bottom) / 2]
  } else {
    s = [mid, card.bottom + 4]
  }
  const dx = cx - s[0]
  const dy = cy - s[1]
  const len = Math.hypot(dx, dy)
  if (len <= rad + 12) return null
  // The bow: a perpendicular offset at the middle, on the side that rises (or, for a level line, away from below).
  let px = -dy / len
  let py = dx / len
  if (py > 0 || (py === 0 && px > 0)) {
    px = -px
    py = -py
  }
  const bow = Math.min(70, len * 0.16)
  const q: [number, number] = [(s[0] + cx) / 2 + px * bow, (s[1] + cy) / 2 + py * bow]
  // The tip: on the ring's rim, where the bow comes in.
  const qx = q[0] - cx
  const qy = q[1] - cy
  const ql = Math.hypot(qx, qy) || 1
  const e: [number, number] = [cx + (qx / ql) * rad, cy + (qy / ql) * rad]
  const tx = e[0] - q[0]
  const ty = e[1] - q[1]
  const tl = Math.hypot(tx, ty) || 1
  const ux = tx / tl
  const uy = ty / tl
  const k = 13
  const wing = (sign: number): [number, number] => [e[0] - ux * k - uy * k * 0.75 * sign, e[1] - uy * k + ux * k * 0.75 * sign]
  const [lx, ly] = wing(1)
  const [rx, ry] = wing(-1)
  return {
    d: `M${r1(s[0])} ${r1(s[1])}Q${r1(q[0])} ${r1(q[1])} ${r1(e[0])} ${r1(e[1])}`,
    head: `M${r1(lx)} ${r1(ly)}L${r1(e[0])} ${r1(e[1])}L${r1(rx)} ${r1(ry)}`,
    start: { x: r1(s[0]), y: r1(s[1]) },
    end: { x: r1(e[0]), y: r1(e[1]) },
  }
}
