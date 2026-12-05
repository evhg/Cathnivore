// Plan item 865: Quick Game's Start opens the stall onto the table. The Setup measures its opening board and the
// picked producers' portraits as Start is pressed (`captureArrival`); the table, on its first frame, takes that
// capture (`takeArrival`) and flies the board from the Setup's box into its own (a FLIP), shrinks each portrait onto
// its home region, and snaps Hollowell's first pieces in. Pure geometry and timing live here (unit-tested); the
// DOM work is TableArrival.tsx. Off under webdriver unless `?depart`, as the campaign's departure (departure.ts).

import type { Box } from './departure'

/** The shutter's roll on Start when the arrival follows it (the sign flips), and the table's flight after it. */
export const SIGN_MS = 280
export const SIGN_PHONE_MS = 180
export const ARRIVE_MS = 820
export const ARRIVE_PHONE_MS = 520
/** Under reduced motion the table only fades in. */
export const ARRIVE_STILL_MS = 200

export interface ArrivalFig {
  producer: string
  /** Their home region's id on the board. */
  home: string
  box: Box
  node: Element
}
export interface ArrivalCapture {
  board: Box | null
  figs: ArrivalFig[]
}

let pending: ArrivalCapture | null = null

export function captureArrival(capture: ArrivalCapture): void {
  pending = capture
}
/** The capture left by the Setup's Start, once: a later table (Play Again, a resume) gets none. */
export function takeArrival(): ArrivalCapture | null {
  const c = pending
  pending = null
  return c
}

/**
 * The transform (origin at `host`'s top-left) that lays `to` (the table board's box, inside `host`) over `from` (the
 * Setup board's box): one uniform scale, fitted on the wider ratio so the drawing never stretches, centres matched.
 */
export function flipFrom(from: Box, to: Box, host: Box): { x: number; y: number; scale: number } {
  if (!to.width || !to.height) return { x: 0, y: 0, scale: 1 }
  const scale = Math.max(0.2, Math.min(from.width / to.width, from.height / to.height))
  const fx = from.left + from.width / 2
  const fy = from.top + from.height / 2
  const tx = to.left + to.width / 2 - host.left
  const ty = to.top + to.height / 2 - host.top
  return {
    x: Math.round(fx - host.left - scale * tx),
    y: Math.round(fy - host.top - scale * ty),
    scale: Math.round(scale * 1000) / 1000,
  }
}

/**
 * A portrait's flight: from its Setup box to a token `size` px across centred on `target` (its home region's centre),
 * as a translate and scale about the box's own centre.
 */
export function figFlight(box: Box, target: { x: number; y: number }, size: number): { dx: number; dy: number; scale: number } {
  const cx = box.left + box.width / 2
  const cy = box.top + box.height / 2
  const scale = Math.min(1, size / Math.max(1, Math.max(box.width, box.height)))
  return {
    dx: Math.round(target.x - cx),
    dy: Math.round(target.y - cy),
    scale: Math.round(scale * 1000) / 1000,
  }
}

export function centreOf(b: Box): { x: number; y: number } {
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
}
