// Plan item 938: the geometry of Cath's pointer tail on the title (TitlePointer.tsx). Pure.

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface PointerPath {
  d: string
  head: string
  end: { x: number; y: number }
}

/**
 * The tail from the bubble `b` to the sign `c`, in the screen's coordinates (`w` its width). When the sign sits left
 * of the bubble (D: the menu board beside Cath) the line leaves the bubble's left side and ends at the sign's right
 * edge; otherwise (P: the sign under the table) it leaves the bubble's foot, turns into the screen's right margin, runs
 * straight down it (off the board) and ends on the sign's top. Pure, for the unit test.
 */
export function pointerPath(b: Box, c: Box, w: number): PointerPath {
  const r = (n: number) => Math.round(n * 10) / 10
  let s: [number, number], c2: [number, number], e: [number, number]
  let d: string
  if (c.right < b.left) {
    s = [b.left + 4, b.bottom - 10]
    e = [c.right + 10, (c.top + c.bottom) / 2]
    const c1: [number, number] = [b.left - 70, b.bottom + 30]
    c2 = [e[0] + 70, e[1] - 50]
    d = `M${r(s[0])} ${r(s[1])}C${r(c1[0])} ${r(c1[1])} ${r(c2[0])} ${r(c2[1])} ${r(e[0])} ${r(e[1])}`
  } else {
    // Plan item 944 line 1: one curve bowed toward the margin still crossed the board's right column (Salt, River,
    // Shingle); it now turns into the gutter at once, runs straight down it, and only turns in onto the sign below
    // Plan item 1000 line 7: 12 px in from the screen's edge (at 8 its halo grazed it), and the head lands on the
    // sign's top pointing down at it (it ended 8 px above, aimed down-left into the board's corner)
    const margin = w - 12
    s = [Math.min(b.right - 24, margin - 10), b.bottom + 2]
    e = [Math.min(c.right - 18, margin - 14), c.top - 3]
    const down = Math.max(s[1] + 30, e[1] - 40)
    c2 = [e[0] + 4, e[1] - 22]
    d =
      `M${r(s[0])} ${r(s[1])}Q${r(margin)} ${r(s[1])} ${r(margin)} ${r(s[1] + 30)}` +
      `L${r(margin)} ${r(down)}C${r(margin)} ${r(e[1] - 18)} ${r(c2[0])} ${r(c2[1])} ${r(e[0])} ${r(e[1])}`
  }
  // the arrowhead: two strokes back from the tip along the curve's last direction
  const dx = e[0] - c2[0]
  const dy = e[1] - c2[1]
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const k = 12
  const wing = (sign: number): [number, number] => [e[0] - ux * k - uy * k * 0.7 * sign, e[1] - uy * k + ux * k * 0.7 * sign]
  const [lx, ly] = wing(1)
  const [rx, ry] = wing(-1)
  return {
    d,
    head: `M${r(lx)} ${r(ly)}L${r(e[0])} ${r(e[1])}L${r(rx)} ${r(ry)}`,
    end: { x: r(e[0]), y: r(e[1]) },
  }
}
