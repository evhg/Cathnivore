/** Plan items 778 and 875: fit her gallery pointer to a spot on screen. Her figure may be drawn slimmed and mirrored,
 *  so the SVG's angles aren't the screen's: draw a trial pointer, measure the drawn fist and tip, turn by the error,
 *  four times, then set the pointer's length from the measured scale. Returns the angle and length it drew last. */
export interface Point {
  x: number
  y: number
}

export function fitWand(
  /** draws her with the pointer at this angle (SVG degrees) and length (SVG units); `still` for a trial drawing */
  draw: (pointAt: number, wand: number, still: boolean) => void,
  /** the drawn fist's and tip's centres on screen */
  measure: () => { hand: Point; tip: Point },
  /** where the tip should land, given where her fist is */
  goalFor: (hand: Point) => Point,
  /** her shoulder on screen, for the first guess */
  shoulder: Point,
  opts: { min?: number; maxLen?: number } = {},
): { pointAt: number; wand: number } {
  const TRIAL = 100
  let goal = goalFor(shoulder)
  let a = (Math.atan2(goal.y - shoulder.y, Math.max(1, shoulder.x - goal.x)) * 180) / Math.PI
  for (let i = 0; i < 4; i++) {
    draw(a, TRIAL, true)
    const { hand: h, tip: p } = measure()
    goal = goalFor(h)
    const want = Math.atan2(goal.y - h.y, h.x - goal.x), now = Math.atan2(p.y - h.y, h.x - p.x)
    a = Math.min(60, Math.max(-85, a + ((want - now) * 180) / Math.PI))
  }
  draw(a, TRIAL, true)
  const { hand: h, tip: p } = measure()
  const per = Math.hypot(p.x - h.x, p.y - h.y) / TRIAL
  const wand = Math.min(opts.maxLen ?? Infinity, Math.max(opts.min ?? 12, Math.hypot(goal.x - h.x, goal.y - h.y) / Math.max(0.01, per)))
  draw(a, wand, false)
  return { pointAt: a, wand }
}
