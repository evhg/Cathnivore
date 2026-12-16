// Plan item 1002: on an upright phone Hollowell's plan folds into Pell's chip, so the board itself says which regions
// his next moves hit: a glossy stamp on each targeted hex (Expand in Hollowell's orange, Squeeze in clay) beside the
// lit rim item 550 draws. The stamp keeps off every name plate (and its count disc) and every piece, its own hex's and
// its neighbours'; it would rather not cover the landmark, but the landmark is art, not a piece. Pure, so a unit test
// proves it.

import { TILE_R } from './pieceLayout'
import type { Box } from './landmarkSpot'

/** The stamp's radius on screen in CSS px, by the hex's rendered radius: about a fifth of the hex, 13-20 px. */
export function stampRadiusPx(hexPx: number): number {
  return Math.max(13, Math.min(20, hexPx * 0.2))
}

/** Edge normals of a pointy-top hex in preference order: the right flank, the lower corners, the left flank, then
 *  the upper corners (under the name plate's ends, rarely free). */
const NORMALS = [0, 60, 120, 180, -60, -120]
/** How far out along each normal, as a share of (apothem - r): against the rim, half over it, then steps in. */
const REACH = [1, 1 + 0.5, 0.88, 0.76, 0.64]

export interface StampSpot {
  x: number
  y: number
  /** It covers no plate or piece (false only when no spot on the tile manages that). */
  clear: boolean
}

function circleBox(x: number, y: number, r: number): Box {
  return { x0: x - r, y0: y - r, x1: x + r, y1: y + r }
}

function overlapArea(a: Box, b: Box): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
  return w > 0 && h > 0 ? w * h : 0
}

/**
 * Where a hex's plan stamp goes, in tile units round the hex centre; `r` is its radius in tile units. `hard` holds
 * what it must never cover (pieces, name plates and their count discs, the neighbours' too); `soft` what it would
 * rather not (the landmark). The first spot clear of both wins; else the clear-of-hard spot covering least of `soft`;
 * else the spot covering least of `hard`. A half-over-the-rim spot is taken only where the hex has no neighbour on
 * that side (`open[i]` for NORMALS[i]), so the stamp never sits on another region's face; `bounds` is the drawn
 * board round the hex, which no spot leaves.
 */
export function stampSpot(hard: readonly Box[], soft: readonly Box[], r: number, open: readonly boolean[] = [], bounds?: Box, pad = 1.5): StampSpot {
  const span = (TILE_R * 0.96 * Math.sqrt(3)) / 2 - 2 - r
  let best: { x: number; y: number; hard: number; soft: number } | null = null
  for (const reach of REACH) {
    for (let i = 0; i < NORMALS.length; i++) {
      if (reach > 1 && !open[i]) continue
      const a = (NORMALS[i]! * Math.PI) / 180
      const x = span * reach * Math.cos(a)
      const y = span * reach * Math.sin(a)
      const box = circleBox(x, y, r + pad)
      // off the drawn board (the ring runs edge to edge on a phone) it can't be seen whole
      if (bounds && (box.x0 < bounds.x0 || box.x1 > bounds.x1 || box.y0 < bounds.y0 || box.y1 > bounds.y1)) continue
      const h = hard.reduce((s, t) => s + overlapArea(box, t), 0)
      const sft = soft.reduce((s, t) => s + overlapArea(box, t), 0)
      if (h === 0 && sft === 0) return { x, y, clear: true }
      if (!best || h < best.hard || (h === best.hard && sft < best.soft)) best = { x, y, hard: h, soft: sft }
    }
  }
  if (!best) return { x: 0, y: 0, clear: false }
  return { x: best.x, y: best.y, clear: best.hard === 0 }
}

/** The neighbour directions (NORMALS order) as offsets between hex centres, `ring` apart. */
export function normalOffsets(ring: number): { x: number; y: number }[] {
  return NORMALS.map((deg) => ({ x: ring * Math.cos((deg * Math.PI) / 180), y: ring * Math.sin((deg * Math.PI) / 180) }))
}
