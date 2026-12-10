// Draws a Runnel puzzle as SVG and keeps it in step with the game state. The page's Content Security
// Policy forbids inline style attributes, so every dynamic style goes through the CSSOM
// (`element.style.setProperty`), never through markup.

import { boardSky, type TimeOfDay } from './sky'
import { furrowAngle, groundFor } from './ground'
import { arrivalMs, bankSunlit, CASCADE_MS } from './water'
import { boardHexes, computeFlow, currentMask, DIRECTIONS, hashString, neighbourTable, type Cell, type Flow, type Puzzle } from './engine'

const SVG = 'http://www.w3.org/2000/svg'
const S = 50 // hex circumradius in SVG units
/** Plan item 646: the channel's width (banks, lips, hub) over item 61's, and the water's, so the water reads as a
 *  running ribbon from across the room rather than a thin line (CSS widths scale with them). Plan item 793: 1.23
 *  (was 1.35), so a dry ditch's inked edge spans 30% of the drawn tile across (25 of 83.6), a groove, not a beam. */
const CW = 1.23
const WATER_W = 1.75
/** Plan item 816: the dry bed's width across (SVG units; styles.css .groove-bed, item 747's 13.7). */
const BED_W = 13.7
/** Plan item 847: the farthest field lights this long after the solve (board.celebrate), so the bloom is done in 1.2 s (runnel-bloom). */
export const LIGHT_SPAN_MS = 420

/** Plan item 829: the water ribbon's width (styles.css `.water`'s stroke), carried across a wet seam. */
const WATER_JOIN = 13.1
/** Plan item 264: how far a tile's side shows under its face (SVG units). */
const TILE_SIDE = 5
const APOTHEM = (S * Math.sqrt(3)) / 2
const TURN_MS = 150

type Crop = 'wheat' | 'cabbage' | 'carrot' | 'sunflower' | 'pumpkin'
const CROPS: Crop[] = ['wheat', 'cabbage', 'carrot', 'sunflower']
/** Crops by season (from the seed's month when it is a daily date; practice seeds use the default pool). */
const SEASON_CROPS: Record<string, Crop[]> = {
  spring: ['carrot', 'cabbage', 'wheat'],
  summer: ['sunflower', 'wheat', 'carrot'],
  autumn: ['pumpkin', 'wheat', 'cabbage'],
  winter: ['cabbage', 'carrot', 'pumpkin'],
}
function cropsForSeed(seed: string): Crop[] {
  const m = /^\d{4}-(\d{2})-\d{2}$/.exec(seed)
  if (!m) return CROPS
  const month = Number(m[1])
  const season = month >= 3 && month <= 5 ? 'spring' : month <= 8 && month >= 6 ? 'summer' : month >= 9 && month <= 11 ? 'autumn' : 'winter'
  return SEASON_CROPS[season]!
}

export interface BoardHandlers {
  onTurn(index: number, clockwise: boolean): void
  onToggleLock(index: number): void
}

interface CellView {
  root: SVGGElement
  piece: SVGGElement | null
  water: SVGLineElement[] // indexed by solved direction; only real openings are present
  spokeDirs: number[]
  /** Plan item 61: each ditch's two banks, lit or shaded by the sky's light as the tile turns. */
  banks: Array<{ line: SVGGeometryElement; dir: number; side: 1 | -1 }>
  /** The pending timer that marks `data-wet` when the water actually arrives. */
  wetTimer?: number
  angle: number // accumulated rotation in degrees, so animations always turn the short way
}

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  parent?: Element,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  parent?.appendChild(node)
  return node
}

export function cellCentre(q: number, r: number): { x: number; y: number } {
  return { x: S * Math.sqrt(3) * (q + r / 2), y: S * 1.5 * r }
}

function hexPoints(radius: number): string {
  const pts: string[] = []
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 180) * (60 * k + 30)
    pts.push(`${(radius * Math.cos(a)).toFixed(2)},${(radius * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

/** Plan item 883: where a bend's straight spokes end and its curve begins, from the tile's centre. */
const BEND_R = APOTHEM * 0.5

/**
 * Plan item 883: the curve joining a bend's two spokes `a` and `b` at BEND_R, `o` units to the side (+ is spoke a's
 * +normal, which carries on as spoke b's -normal): a quadratic whose control point is where the two offset spokes'
 * lines cross, so it leaves and meets each spoke along it.
 */
function bendPath(a: number, b: number, o: number): string {
  const ua = edgePoint(a, 1)
  const ub = edgePoint(b, 1)
  const pa = { x: ua.x * BEND_R - ua.y * o, y: ua.y * BEND_R + ua.x * o }
  const pb = { x: ub.x * BEND_R + ub.y * o, y: ub.y * BEND_R - ub.x * o }
  const det = ub.x * ua.y - ua.x * ub.y
  const t = (ub.x * (pb.y - pa.y) - ub.y * (pb.x - pa.x)) / det
  const c = { x: pa.x + t * ua.x, y: pa.y + t * ua.y }
  const f = (n: number) => n.toFixed(2)
  return `M${f(pa.x)},${f(pa.y)} Q${f(c.x)},${f(c.y)} ${f(pb.x)},${f(pb.y)}`
}

/** Plan item 883: how far a straight run's water swings aside in the middle of its tile. */
const MEANDER = 6

/**
 * Plan item 883: a straight run's middle, from spoke `a` at BEND_R across to the opposite spoke, `o` units to the side
 * (as bendPath), swinging `sway` units aside at the centre in two S-curves that leave and meet the spokes along them.
 */
function meanderPath(a: number, o: number, sway: number): string {
  const u = edgePoint(a, 1)
  const at = (x: number, v: number) => `${(u.x * x - u.y * v).toFixed(2)},${(u.y * x + u.x * v).toFixed(2)}`
  const R = BEND_R
  const h = o + sway
  return `M${at(R, o)} C${at(R / 2, o)} ${at(R / 2, h)} ${at(0, h)} C${at(-R / 2, h)} ${at(-R / 2, o)} ${at(-R, o)}`
}

/** Plan item 883: the middle of a bend's curve (its foam rides there). */
function bendMid(a: number, b: number): { x: number; y: number } {
  const ua = edgePoint(a, BEND_R)
  const ub = edgePoint(b, BEND_R)
  return { x: (ua.x + ub.x) / 4, y: (ua.y + ub.y) / 4 }
}

function edgePoint(dir: number, distance = APOTHEM): { x: number; y: number } {
  const a = (Math.PI / 180) * 60 * dir
  return { x: distance * Math.cos(a), y: distance * Math.sin(a) }
}

export class Board {
  private readonly svg: SVGSVGElement
  private readonly puzzle: Puzzle
  private readonly handlers: BoardHandlers
  private readonly views: CellView[] = []
  private readonly puddles: SVGGElement
  /** Plan item 466: the joined lips where two neighbours' channels meet, redrawn as tiles turn. */
  private readonly joins: SVGGElement
  private readonly nbrs: number[][]
  private joinKeys = new Set<string>()
  /** Plan item 816: the tile under the pointer or with focus, whose joined seams glint (-1: none). */
  private hot = -1
  private flow: Flow
  private readonly reducedMotion: boolean
  private pressTimer = 0
  private pressFired = false
  private focusIndex = -1

  constructor(svg: SVGSVGElement, puzzle: Puzzle, handlers: BoardHandlers) {
    this.svg = svg
    this.puzzle = puzzle
    this.handlers = handlers
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    svg.replaceChildren()
    svg.classList.remove('won')
    this.fitViewBox()

    const defs = el('defs', {}, svg)
    const grain = el('pattern', { id: 'soil-grain', width: 14, height: 14, patternUnits: 'userSpaceOnUse' }, defs)
    el('circle', { cx: 3, cy: 4, r: 0.9, class: 'grain' }, grain)
    el('circle', { cx: 10, cy: 9, r: 0.7, class: 'grain' }, grain)
    el('circle', { cx: 6, cy: 12, r: 0.6, class: 'grain' }, grain)
    // Plan item 50: the dry ground's dressing. A ploughed field's furrows, and a meadow's clover and flowers.
    const furrows = el('pattern', { id: 'ground-furrows', width: 9, height: 9, patternUnits: 'userSpaceOnUse' }, defs)
    el('rect', { x: 0, y: 0, width: 9, height: 3.2, class: 'furrow-line' }, furrows)
    const meadow = el('pattern', { id: 'ground-meadow', width: 26, height: 22, patternUnits: 'userSpaceOnUse' }, defs)
    for (const [cx, cy, k] of [[4, 5, 'clover'], [17, 3, 'flower'], [11, 13, 'clover'], [22, 16, 'clover'], [3, 18, 'flower']] as const)
      el('circle', { cx, cy, r: k === 'flower' ? 1.3 : 1.9, class: `meadow-${k}` }, meadow)

    // A soft plinth under the whole board.
    const shadow = el('g', { class: 'plinth' }, svg)
    for (const c of puzzle.cells) {
      const { x, y } = cellCentre(c.q, c.r)
      el('polygon', { points: hexPoints(S * 1.08), transform: `translate(${x} ${y + 7})` }, shadow)
    }
    // Plan item 186: the board is dug into the valley. Each cell's enlarged hex overlaps its neighbours', so together
    // they make one terrace following the board's outline: a turf lip, then the dug soil apron inside it (its grain
    // the tiles' own), its contact shadow the plinth's. The valley's hedges and furrows stop at its edge.
    const terrace = el('g', { class: 'terrace', 'data-terrace': '' }, svg)
    const lip = el('g', { class: 'terrace-lip' }, terrace)
    const apron = el('g', { class: 'terrace-apron' }, terrace)
    const grainy = el('g', { class: 'terrace-grain' }, terrace)
    for (const c of puzzle.cells) {
      const { x, y } = cellCentre(c.q, c.r)
      // Plan item 516: a slimmer apron (1.06, was 1.14) inside a hedge bank (1.13, was a 1.24 turf lip), so the band
      // round the board reads as the valley's hedge round a dug plot, not a thick plate's bevel
      el('polygon', { points: hexPoints(S * 1.13), transform: `translate(${x} ${y + 1})` }, lip)
      el('polygon', { points: hexPoints(S * 1.06), transform: `translate(${x} ${y})` }, apron)
      el('polygon', { points: hexPoints(S * 1.06), transform: `translate(${x} ${y})`, fill: 'url(#soil-grain)' }, grainy)
    }

    // Plan item 138: each tile's ditches end inside its own dark rim (they used to run over it into the seam). The
    // clip is in the tile's own frame and doesn't turn with the piece, so it holds at every rotation.
    // Plan item 582: each plot's cut edge, shaded where the floor's rim overhangs it (the top) and lit where the cut
    // faces the sky (the foot), so a tile reads as a crafted, sunken plot rather than a flat print.
    const cut = el('linearGradient', { id: 'tile-cut', x1: '0', y1: '0', x2: '0', y2: '1' }, defs)
    el('stop', { offset: '0', class: 'tc-shade' }, cut)
    el('stop', { offset: '0.45', class: 'tc-mid' }, cut)
    el('stop', { offset: '1', class: 'tc-lit' }, cut)
    // Plan item 772: a dug ditch's edges aren't ruled: the dry channels are drawn through a little turbulence (a
    // 3-unit wobble), so their walls wander like cut earth instead of reading as milled timber...
    const rough = el('filter', { id: 'ditch-rough', filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', x: -S * 1.2, y: -S * 1.2, width: S * 2.4, height: S * 2.4, 'color-interpolation-filters': 'sRGB' }, defs)
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.11', numOctaves: '2', seed: '7', result: 'n' }, rough)
    el('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: '3.4', xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' }, rough)
    // ...and the earth mottled, lighter and darker clods (+-6%), so the floor isn't one milled plank of brown.
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.09', numOctaves: '3', seed: '3', result: 'm' }, rough)
    el('feColorMatrix', { in: 'm', type: 'matrix', values: '0 0 0 1 0  0 0 0 1 0  0 0 0 1 0  0 0 0 0 1', result: 'g' }, rough)
    el('feComposite', { in: 'd', in2: 'g', operator: 'arithmetic', k1: '0', k2: '1', k3: '0.12', k4: '-0.06', result: 'mo' }, rough)
    el('feComposite', { in: 'mo', in2: 'd', operator: 'in' }, rough)
    const tileClip = el('clipPath', { id: 'tile-clip' }, defs)
    el('polygon', { points: hexPoints(S * 0.965 - 2.6) }, tileClip)
    const tiles = el('g', { class: 'tiles' }, svg)
    puzzle.cells.forEach((cell, i) => this.views.push(this.drawCell(tiles, cell, i)))
    this.joins = el('g', { class: 'joins', 'aria-hidden': 'true' }, svg)
    this.nbrs = neighbourTable(puzzle.cells)
    this.puddles = el('g', { class: 'puddles' }, svg)
    this.drawSky(svg, defs)
    // drawCell already gave the first playable cell tabindex="0" as the sole initial roving-tabindex
    // stop; track it so the first focus/click elsewhere clears it instead of leaving two.
    this.focusIndex = this.firstPlayable()

    this.flow = computeFlow(puzzle.cells)
    this.applyFlow(this.flow, new Set(), true)
  }

  /** Re-reads the puzzle after a turn and animates the water to match. */
  refresh(turned: number): Flow {
    const view = this.views[turned]
    const cell = this.puzzle.cells[turned]
    if (view?.piece && cell) {
      const target = cell.rot * 60
      // Turn the short way from wherever the piece is drawn now.
      let delta = (((target - view.angle) % 360) + 360) % 360
      if (delta > 180) delta -= 360
      view.angle += delta
      view.piece.style.setProperty('transform', `rotate(${view.angle}deg)`)
      view.root.classList.toggle('locked', cell.locked)
    }
    const next = computeFlow(this.puzzle.cells)
    this.applyFlow(next, new Set([turned]), false)
    this.flow = next
    return next
  }

  setLocked(index: number): void {
    const cell = this.puzzle.cells[index]
    this.views[index]?.root.classList.toggle('locked', !!cell?.locked)
    this.describe(index)
  }

  /** Pulses one tile so the player can spot it. */
  pulse(index: number): void {
    const root = this.views[index]?.root
    if (!root) return
    root.classList.add('tip')
    window.setTimeout(() => root.classList.remove('tip'), 3200)
  }

  /** Plan item 847: the solve's water runs out field by field in graph distance from the spring (`flow.depth`), each
   *  step short enough that the farthest field lights by ~420 ms, whatever the board's size, and never over 60 ms a
   *  field (item 914's bloom: a shallow board ran 70-110 ms steps). Returns each field's
   *  light time (ms after the solve), which main.ts records for the e2e and times the garden's vignette by. */
  celebrate(): Array<{ index: number; depth: number; ms: number }> {
    const flow = computeFlow(this.puzzle.cells)
    const deepest = Math.max(1, ...flow.depth.values())
    const step = Math.floor(Math.min(60, Math.max(20, LIGHT_SPAN_MS / deepest)))
    this.svg.style.setProperty('--step', `${step}ms`)
    const fields: Array<{ index: number; depth: number; ms: number }> = []
    this.puzzle.cells.forEach((c, i) => {
      const depth = flow.depth.get(i)
      if (depth === undefined) return
      this.views[i]?.root.style.setProperty('--ring', String(depth))
      if (c.kind === 'field') fields.push({ index: i, depth, ms: depth * step })
    })
    this.svg.classList.add('won')
    return fields
  }

  focusCell(index: number): void {
    this.views[index]?.root.focus()
  }

  private fitViewBox(): void {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const c of this.puzzle.cells) {
      const { x, y } = cellCentre(c.q, c.r)
      minX = Math.min(minX, x - APOTHEM)
      maxX = Math.max(maxX, x + APOTHEM)
      minY = Math.min(minY, y - S)
      maxY = Math.max(maxY, y + S)
    }
    // Plan item 47: a board with only a few tiles (the lesson's four) keeps the scale of its full radius and sits
    // centred in the frame, rather than zooming its tiles up and running them into a corner.
    let fullW = 0
    let fullH = 0
    const full = boardHexes(this.puzzle.frameRadius ?? this.puzzle.radius)
    if (this.puzzle.cells.length * 2 < full.length) {
      let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity
      for (const h of full) {
        const { x, y } = cellCentre(h.q, h.r)
        a = Math.min(a, x - APOTHEM)
        b = Math.max(b, x + APOTHEM)
        c = Math.min(c, y - S)
        d = Math.max(d, y + S)
      }
      fullW = b - a
      fullH = d - c
    }
    const w = Math.max(maxX - minX, fullW)
    const h = Math.max(maxY - minY, fullH)
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    // Plan item 77: a framed sparse board (the lesson) keeps a margin, so its tiles clear the spring house and garden.
    // Plan item 853: 8 units (was 6), so on a 390 px phone the outer tiles' rims sit 6 px+ inside the board's frame
    // (5.4 px before, the rim meeting the frame's own edge).
    const pad = this.puzzle.frameRadius === undefined ? 8 : S * 0.7
    this.svg.setAttribute('viewBox', `${cx - w / 2 - pad} ${cy - h / 2 - pad} ${w + pad * 2} ${h + pad * 2 + 8}`)
  }

  private drawCell(parent: SVGGElement, cell: Cell, index: number): CellView {
    const { x, y } = cellCentre(cell.q, cell.r)
    const ground = cell.kind === 'stone' ? null : groundFor(this.puzzle.seed, cell.q, cell.r)
    const root = el('g', { class: `cell ${cell.kind}${cell.reservoir ? ' reservoir' : ''}${cell.bridge ? ' bridge' : ''}${ground ? ` ground-${ground}` : ''}`, transform: `translate(${x.toFixed(2)} ${y.toFixed(2)})` }, parent)
    root.style.setProperty('--ring', String(Math.max(Math.abs(cell.q), Math.abs(cell.r), Math.abs(cell.q + cell.r))))
    // Plan item 90: each tile a solid piece casting its shadow on the valley, with a lit bevel inside its dark rim.
    el('polygon', { class: 'tile-shadow', points: hexPoints(S * 0.965), transform: 'translate(1 2)' }, root)
    // Plan item 264: the piece's thickness: its side, a darker band of the same earth under its face.
    el('polygon', { class: 'tile-side', points: hexPoints(S * 0.965), transform: `translate(0 ${TILE_SIDE})` }, root)
    el('polygon', { class: 'tile', points: hexPoints(S * 0.965) }, root)
    el('polygon', { class: 'tile-grain', points: hexPoints(S * 0.965) }, root)
    if (ground === 'field') el('polygon', { class: 'tile-dress', points: hexPoints(S * 0.9), fill: 'url(#ground-furrows)', transform: `rotate(${furrowAngle(this.puzzle.seed, cell.q, cell.r)})` }, root)
    // Plan item 277: a dry field cracks in the sun (three jagged lines from near its middle); water closes them (CSS).
    if (ground === 'field') el('path', { class: 'field-cracks', d: fieldCracks(`${this.puzzle.seed}:${cell.q},${cell.r}`) }, root)
    // ...and once watered it sprouts, in three waves after the water arrives (CSS staggers them from --delay).
    if (ground === 'field') {
      const sp = el('g', { class: 'field-sprouts' }, root)
      fieldSprouts(`${this.puzzle.seed}:${cell.q},${cell.r}`).forEach(([x, y], k) =>
        el('path', { class: `sprout s${(k % 3) + 1}`, d: 'M0 0v-4.5M0 -2.2q-2.6 -2.8 -4.4 -2.4M0 -2.8q2.4 -3 4.2 -2.6', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, sp),
      )
    }
    else if (ground === 'meadow') el('polygon', { class: 'tile-dress', points: hexPoints(S * 0.9), fill: 'url(#ground-meadow)' }, root)
    // Plan item 323: fallow ground is rough pasture, not a blank tile: two field stones and a thistle, at seeded spots
    // between hub and rim on the corner directions.
    else if (ground === 'fallow') {
      const h = hashString(`fallow:${this.puzzle.seed}:${cell.q},${cell.r}`)
      const g = el('g', { class: 'fallow-dress' }, root)
      // On three different corner directions (channels only run to edge midpoints), 0.38 out: clear of the hub and
      // of the tile's fill toward its corners (runnel-tiles samples it at 0.6).
      const first = h % 6
      const at = (k: number, rad: number) => {
        const a = (60 * ((first + k * 2) % 6) + 30) * (Math.PI / 180)
        return { x: Math.cos(a) * S * rad, y: Math.sin(a) * S * rad }
      }
      for (const [k, r] of [[0, 5.6], [1, 4.4]] as const) {
        const p = at(k, 0.38)
        el('ellipse', { cx: (p.x + 0.8).toFixed(1), cy: (p.y + 1.2).toFixed(1), rx: r + 0.6, ry: r * 0.5, class: 'fs-shade' }, g)
        el('ellipse', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), rx: r, ry: r * 0.72, class: 'fs-stone' }, g)
        el('path', { d: `M${(p.x - r * 0.5).toFixed(1)} ${(p.y - r * 0.25).toFixed(1)}q${(r * 0.4).toFixed(1)} ${(-r * 0.35).toFixed(1)} ${(r * 0.8).toFixed(1)} 0`, class: 'fs-lit' }, g)
      }
      const t = at(2, 0.38)
      el('path', { d: `M${t.x.toFixed(1)} ${(t.y + 6).toFixed(1)}v-10m0 4l-4 -3m4 1l4 -3`, class: 'fs-thistle-stem' }, g)
      el('circle', { cx: t.x.toFixed(1), cy: (t.y - 5).toFixed(1), r: 3.2, class: 'fs-thistle' }, g)
    }

    // Plan item 365: on the lesson's few big tiles (shown about 230 px across at D) the ground is drawn up close, on the
    // six corner directions channels never run to: a field stone, a stake, a wildflower tuft and a sprig each, so the
    // player's first close look at the game isn't empty paper. The daily's small tiles keep their own dressing.
    if (this.puzzle.frameRadius !== undefined && cell.kind !== 'spring' && cell.kind !== 'stone') {
      const h = hashString(`near:${this.puzzle.seed}:${cell.q},${cell.r}`)
      const g = el('g', { class: 'near-dress' }, root)
      for (let k = 0; k < 6; k++) {
        const a = (60 * k + 30) * (Math.PI / 180)
        const c = Math.cos(a)
        const s = Math.sin(a)
        const j = ((h >> (k * 3)) & 7) / 7
        // a stake near the rim, leaning a little
        const sx = c * S * 0.8
        const sy = s * S * 0.8
        el('path', { d: `M${sx.toFixed(1)} ${(sy + 3).toFixed(1)}l${(0.8 - j * 1.6).toFixed(1)} -8`, class: 'nd-stake', 'data-detail': '' }, g)
        // a field stone or a wildflower tuft between hub and rim, alternating round the tile
        const fx = c * S * (0.56 + j * 0.06)
        const fy = s * S * (0.56 + j * 0.06)
        if (k % 2 === 0) {
          el('ellipse', { cx: (fx + 0.6).toFixed(1), cy: (fy + 1).toFixed(1), rx: 3.6, ry: 1.8, class: 'fs-shade' }, g)
          el('ellipse', { cx: fx.toFixed(1), cy: fy.toFixed(1), rx: 3, ry: 2.2, class: 'fs-stone', 'data-detail': '' }, g)
        } else {
          const t = el('g', { class: `nd-tuft b${k % 3}`, transform: `translate(${fx.toFixed(1)} ${fy.toFixed(1)})`, 'data-detail': '' }, g)
          el('path', { d: 'M0 2v-5M-2.4 2l1.2 -4M2.4 2l-1.2 -4', class: 'nd-blade' }, t)
          el('circle', { cx: 0, cy: -5.4, r: 1.5, class: 'nd-bloom' }, t)
        }
        // a furrow across the corner between the sprig and the tuft: dry, a soft groove; watered, it fills and glints
        const ux = -s * S * 0.1
        const uy = c * S * 0.1
        const mx = c * S * 0.46
        const my = s * S * 0.46
        const row = `M${(mx - ux).toFixed(1)} ${(my - uy).toFixed(1)}L${(mx + ux).toFixed(1)} ${(my + uy).toFixed(1)}`
        el('path', { d: row, class: 'nd-furrow', 'data-detail': '' }, g)
        el('path', { d: row, class: 'nd-furrow-water' }, g)
        el('path', { d: `M${(mx - ux * 0.5).toFixed(1)} ${(my - uy * 0.5 - 0.5).toFixed(1)}l${(ux * 0.35).toFixed(1)} ${(uy * 0.35).toFixed(1)}`, class: 'nd-glint' }, g)
        // a sprig nearer the hub
        const px = c * S * 0.34
        const py = s * S * 0.34
        el('path', { d: `M${px.toFixed(1)} ${(py + 2).toFixed(1)}v-3.6m0 1.6q-2 -2 -3.4 -1.6m3.4 0.8q1.8 -2.2 3.2 -1.8`, class: 'nd-sprig', 'data-detail': '' }, g)
      }
    }

    el('polygon', { class: 'tile-bevel', points: hexPoints(S * 0.88) }, root)

    const view: CellView = { root, piece: null, water: [], spokeDirs: [], banks: [], angle: cell.rot * 60 }

    if (cell.kind === 'stone') {
      this.drawStones(root, index)
      return view
    }

    root.setAttribute('tabindex', index === this.firstPlayable() ? '0' : '-1')
    root.setAttribute('role', 'button')
    this.bindInput(root, index)

    const piece = el('g', { class: 'piece' }, el('g', { class: 'piece-clip', 'clip-path': 'url(#tile-clip)' }, root))
    // An invisible disc keeps the piece's bounding box centred on the cell, so CSS can rotate it about
    // its centre with transform-box: fill-box.
    el('circle', { r: S, class: 'bbox' }, piece)
    piece.style.setProperty('transform', `rotate(${view.angle}deg)`)
    view.piece = piece

    // Plan item 61: each opening a ditch cut into the ground: a grass or soil lip, banks lit and shaded by the
    // day's light, a dark bed with pebbles, and a stone basin at the hub.
    const cuts = el('g', { class: 'cuts' }, piece)
    const lips = el('g', { class: 'lips' }, piece)
    const grooves = el('g', { class: 'grooves' }, piece)
    const waters = el('g', { class: 'waters' }, piece)
    const shimmer = el('g', { class: 'shimmers' }, piece)
    const seed = hashString(`${this.puzzle.seed}:${cell.q},${cell.r}`)
    // Plan item 747: a field's ditch stops at its plot's rim, so the crop never stands on the channel (a crop over the
    // trench broke the route where it mattered most, at its ends).
    const plot = cell.kind === 'field' && !cell.reservoir
    // Plan item 883: a channel that turns bends round in one curve, like a stream, instead of two straight spokes
    // meeting at a round joint (the 'metro map'). Its spokes run straight from the edge to half way in, where a curved
    // fillet joins them (the fillet's ends are tangent to both spokes, so the seams don't show).
    const open = [0, 1, 2, 3, 4, 5].filter((d) => cell.solved & (1 << d))
    const straightRun = open.length === 2 && Math.abs(open[0]! - open[1]!) === 3
    // (a straight run through the tile meanders a little in its middle, to one side or the other by the tile's seed)
    const bend = !plot && open.length === 2 ? ([open[0]!, open[1]!] as const) : null
    const sway = (seed & 1 ? 1 : -1) * MEANDER
    const r0 = plot ? S * 0.58 : bend ? BEND_R : 0
    for (let d = 0; d < 6; d++) {
      if (!(cell.solved & (1 << d))) continue
      const end = edgePoint(d, APOTHEM + 1.5)
      const st = edgePoint(d, r0)
      // Plan item 264: the cut's outer edge, a dark line just past the lip, so the groove reads as carved into the
      // tile (the lip alone was 2.4:1 on the face; this is 3:1 or more in light and dark).
      // Plan item 466: each open edge named (in the piece's own frame; the piece turns with the tile).
      el('line', { x1: st.x, y1: st.y, x2: end.x, y2: end.y, class: 'groove-cut', 'data-open-edge': String(d) }, cuts)
      el('line', { x1: st.x, y1: st.y, x2: end.x, y2: end.y, class: 'groove-lip' }, lips)
      el('line', { x1: st.x, y1: st.y, x2: end.x, y2: end.y, class: 'groove' }, grooves)
      const a = (Math.PI / 180) * 60 * d
      const nx = -Math.sin(a)
      const ny = Math.cos(a)
      for (const side of [1, -1] as const) {
        const o = 4.6 * CW * side
        const line = el('line', { x1: st.x + nx * o, y1: st.y + ny * o, x2: end.x + nx * o, y2: end.y + ny * o, class: 'bank' }, grooves)
        view.banks.push({ line, dir: d, side })
        // Plan item 97: the cut edge on the shaded side throws a shadow down its wall (hidden on the sunlit side),
        // so the ditch reads as dug into the soil rather than laid on it.
        const c = 7.9 * CW * side
        const cast = el('line', { x1: st.x + nx * c, y1: st.y + ny * c, x2: end.x + nx * c, y2: end.y + ny * c, class: 'bank-cast' }, grooves)
        view.banks.push({ line: cast, dir: d, side })
        // The shaded wall's foot darkens into the damp bed (the sunlit wall stays lit to the bed).
        const f = 3.6 * CW * side
        const foot = el('line', { x1: st.x + nx * f, y1: st.y + ny * f, x2: end.x + nx * f, y2: end.y + ny * f, class: 'bank-foot' }, grooves)
        view.banks.push({ line: foot, dir: d, side })
        // A ragged cut edge: spoil from the digging thrown just past the lip, so the edge is not ruled.
        const r = 11.4 * CW * side
        const crumb = el('line', { x1: st.x + nx * r, y1: st.y + ny * r, x2: end.x + nx * r, y2: end.y + ny * r, class: 'lip-crumb' }, grooves)
        crumb.style.setProperty('stroke-dashoffset', `${((seed >>> (d * 3 + (side > 0 ? 1 : 0))) % 7) * 0.9}`)
      }
      el('line', { x1: st.x, y1: st.y, x2: end.x, y2: end.y, class: 'groove-bed' }, grooves)
      // Plan item 816: the trench's mouth at the tile's edge, flared a little wider than the bed, so two mouths meeting
      // across a seam read as one channel joined (and a mouth facing a blank edge as a dead end).
      {
        const m0 = APOTHEM - 7
        const m1 = APOTHEM + 1.5
        const w0 = BED_W / 2
        const w1 = BED_W / 2 + 2.4
        const c0 = edgePoint(d, m0)
        const c1 = edgePoint(d, m1)
        const pts = [
          [c0.x + nx * w0, c0.y + ny * w0],
          [c1.x + nx * w1, c1.y + ny * w1],
          [c1.x - nx * w1, c1.y - ny * w1],
          [c0.x - nx * w0, c0.y - ny * w0],
        ]
        el('polygon', { points: pts.map(([x, y]) => `${x!.toFixed(2)},${y!.toFixed(2)}`).join(' '), class: 'ditch-mouth' }, grooves)
      }
      // Plan item 772: the dry floor cracked: a seeded hairline wandering down the bed (gone once the water runs).
      {
        const pts: string[] = []
        const n = 6
        for (let k = 0; k <= n; k++) {
          const t = k / n
          const j = k === 0 || k === n ? 0 : (((seed >>> ((d * 5 + k) % 29)) & 7) / 7 - 0.5) * 2.2 * CW
          pts.push(`${(st.x + (end.x - st.x) * t + nx * j).toFixed(2)},${(st.y + (end.y - st.y) * t + ny * j).toFixed(2)}`)
        }
        el('polyline', { points: pts.join(' '), class: 'bed-crack' }, grooves)
        // Plan item 783: ...crazed: short seeded spurs off the crack, so the pale clay floor reads baked, not ruled.
        for (let k = 1; k < n; k++) {
          const h2 = (seed >>> ((d * 7 + k * 3) % 27)) & 15
          if (h2 % 3 === 0) continue
          const [px, py] = pts[k]!.split(',').map(Number) as [number, number]
          const side = h2 & 1 ? 1 : -1
          const len = (2.2 + (h2 >> 1) * 0.35) * CW
          const tx = (end.x - st.x) / Math.hypot(end.x - st.x, end.y - st.y)
          const ty = (end.y - st.y) / Math.hypot(end.x - st.x, end.y - st.y)
          const lean = ((h2 >> 2) - 1.5) * 0.35
          const qx = px + (nx * side + tx * lean) * len
          const qy = py + (ny * side + ty * lean) * len
          el('line', { x1: px, y1: py, x2: qx.toFixed(2), y2: qy.toFixed(2), class: 'bed-crack bed-spur' }, grooves)
        }
      }
      // Plan item 97: a few small stones lie in the damp bed (on the banks they read as bolts on a plank).
      const h = (seed >>> (d * 4)) & 0xff
      if (h % 3 !== 0) {
        const t = 0.4 + (h / 255) * 0.45
        const o = ((h >> 2) % 3 - 1) * 1.3 * CW
        el('circle', { cx: st.x + (end.x - st.x) * t + nx * o, cy: st.y + (end.y - st.y) * t + ny * o, r: 0.7 + (h % 2) * 0.35, class: 'pebble' }, grooves)
      }
      // Plan item 829: water in its trench, not a pipe: the ribbon's lit edges against the banks, a deeper run down the
      // middle (its own line, filling with the ribbon), and two thin streaks of light drifting downstream on it.
      const water = el('line', { x1: st.x, y1: st.y, x2: end.x, y2: end.y, pathLength: 1, class: 'water' }, waters)
      water.dataset.dir = String(d)
      view.water[d] = water
      const deep = el('line', { x1: st.x, y1: st.y, x2: end.x, y2: end.y, pathLength: 1, class: 'water water-deep' }, waters)
      deep.dataset.dir = String(d)
      view.spokeDirs.push(d)
      for (const [k, o] of [[0, 2.3], [1, -2.6]] as const) {
        const sh = el('line', { x1: st.x + nx * o, y1: st.y + ny * o, x2: end.x + nx * o, y2: end.y + ny * o, pathLength: 1, class: k ? 'shimmer shimmer-b' : 'shimmer' }, shimmer)
        sh.dataset.dir = String(d)
      }
    }
    if (bend) {
      const [a, b] = bend
      const path = (o: number, cls: string, parent: SVGGElement, extra: Record<string, string | number> = {}) =>
        el('path', { d: straightRun ? meanderPath(a, o, sway) : bendPath(a, b, o), class: `${cls} bend`, ...extra }, parent) as SVGPathElement
      path(0, 'groove-lip', lips)
      path(0, 'groove', grooves)
      for (const side of [1, -1] as const) view.banks.push({ line: path(4.6 * CW * side, 'bank', grooves), dir: a, side })
      path(0, 'groove-bed', grooves)
      // (data-dir is the far spoke's: when the water comes in by it, setInflow's 'in' runs the fill backwards)
      path(0, 'water', waters, { pathLength: 1, 'data-dir': b })
      path(0, 'water water-deep', waters, { pathLength: 1, 'data-dir': b })
      path(2.3, 'shimmer', shimmer, { pathLength: 1, 'data-dir': b })
      path(-2.6, 'shimmer shimmer-b', shimmer, { pathLength: 1, 'data-dir': b })
    }
    // Plan item 829: white foam where the water turns or meets (a bend, a hub), never on a straight run or a plot.
    {
      const dirs = view.spokeDirs
      const straight = dirs.length === 2 && Math.abs(dirs[0]! - dirs[1]!) === 3
      if (!plot && dirs.length >= 2 && !straight) {
        const foam = el('g', { class: 'foam' }, shimmer)
        const r = dirs.length >= 3 ? S * 0.2 * CW + 1 : 0
        for (const d of dirs) {
          const a = (Math.PI / 180) * 60 * d
          const [px, py] = [-Math.sin(a), Math.cos(a)]
          const c = r ? edgePoint(d, r + 3.2) : bend && !straightRun ? bendMid(bend[0], bend[1]) : { x: 0, y: 0 }
          const h = (seed >>> (d * 3 + 5)) & 7
          const fx = c.x + px * (h - 3.5) * 0.5
          const fy = c.y + py * (h - 3.5) * 0.5
          el('ellipse', { cx: fx.toFixed(2), cy: fy.toFixed(2), rx: 1.6 + (h & 3) * 0.3, ry: 0.9, transform: `rotate(${d * 60} ${fx.toFixed(2)} ${fy.toFixed(2)})`, class: 'foam-fleck' }, foam)
          if (!r) break
        }
        if (!r) {
          // (plan item 883: on the bend's curve, which passes inside the tile's centre)
          const m = bend && !straightRun ? bendMid(bend[0], bend[1]) : { x: 0, y: 0 }
          el('ellipse', { cx: (m.x + 2.2).toFixed(2), cy: (m.y - 1.4).toFixed(2), rx: 1.1, ry: 0.7, class: 'foam-fleck' }, foam)
          el('ellipse', { cx: (m.x - 1.8).toFixed(2), cy: (m.y + 1.9).toFixed(2), rx: 0.8, ry: 0.55, class: 'foam-fleck' }, foam)
        }
      }
    }
    // Plan item 687: the plank rim and its mill wheel only where three or more channels meet (a hub). On every tile they
    // were the loudest repeated shape on the board, louder than the channels; a bend or a run now reads as a ditch.
    const hub = view.spokeDirs.length >= 3
    root.dataset.ends = String(view.spokeDirs.length)
    if (hub) {
      el('circle', { r: S * 0.2 * CW + 1.6, class: 'hub-cut' }, cuts)
      el('circle', { r: S * 0.2 * CW, class: 'hub-lip' }, lips)
      el('circle', { r: S * 0.17 * CW, class: 'hub-groove' }, grooves)
      el('circle', { r: S * 0.155 * CW, class: 'hub-basin' }, grooves)
    }
    if (!plot && !bend) {
      // (plan item 883: a bend's curve needs no joint at the centre)
      // (plan item 816: the dry bed's own width, so a bend's joint is the trench, not a dark knob over it)
      el('circle', { r: BED_W / 2, class: 'hub-bed' }, grooves)
      // (plan item 883: not on a straight run, where it showed as a dark station dot on the solved board's pale water)
      if (!straightRun) el('circle', { r: S * 0.1 * WATER_W, class: 'hub-water' }, waters)
    }
    // Plan item 323: the hub is wooden, not a grey washer: a plank rim (CSS). Plan item 675: in it a small mill wheel
    // (six spokes, a paddle on each, a cap), stopped a little askew while the tile is dry and turning once the water
    // reaches it; item 323's gate board across the hub read, with the round rim, as a 'no entry' sign on a dry board.
    const first = view.spokeDirs[0] ?? 0
    if (hub) {
      const mill = el('g', { class: 'mill', transform: `rotate(${first * 60 + 15})` }, piece)
      const wheel = el('g', { class: 'mill-wheel' }, mill)
      const wr = S * 0.155 * CW * 0.86
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3
        const [c, s2] = [Math.cos(a), Math.sin(a)]
        el('line', { x1: c * wr * 0.22, y1: s2 * wr * 0.22, x2: c * wr, y2: s2 * wr, class: 'mill-spoke' }, wheel)
        // the paddle, a short board square to its spoke at the rim
        el('rect', { x: -1.2, y: -wr * 0.22, width: 2.4, height: wr * 0.44, rx: 0.5, class: 'mill-paddle', transform: `rotate(${(a * 180) / Math.PI}) translate(${wr} 0)` }, wheel)
      }
      el('circle', { r: wr * 0.26, class: 'mill-cap' }, wheel)
    }

    if (cell.bridge) this.drawBridge(piece)
    if (cell.kind === 'spring') this.drawSpring(root)
    else this.drawBanks(root, cell, index)
    if (cell.reservoir) this.drawReservoir(root)
    else if (cell.kind === 'field') this.drawField(root, index)
    // Plan item 61: a pinned tile has a wooden stake driven in by its top edge, a twist of twine round it.
    // (The CSS pop-in scales .pin, which would override a transform on it, so a wrapper places it.)
    const pinAt = el('g', { transform: `translate(0 ${(-S * 0.58).toFixed(2)}) scale(1.45)` }, root)
    const pin = el('g', { class: 'pin' }, pinAt)
    el('ellipse', { cx: 1.5, cy: 7.5, rx: 5, ry: 1.8, class: 'pin-shadow' }, pin)
    el('path', { d: 'M -2.6 -8 L 2.6 -8 L 2.6 5 L 0 8.5 L -2.6 5 Z', class: 'pin-stake' }, pin)
    el('rect', { x: -3.2, y: -4.5, width: 6.4, height: 2.4, rx: 1, class: 'pin-twine' }, pin)
    return view
  }

  /**
   * The day's light and weather over the board, clipped to the tiles: a wash for the time of day,
   * drifting cloud shadows, drizzle (which clears into a rainbow when the board is solved) or a breeze
   * that makes the crops sway harder. Purely decorative and never in the way of a tap.
   */
  private drawSky(svg: SVGSVGElement, defs: SVGDefsElement): void {
    // Screenshot hook: `?sky=<time>,<weather>` forces the day's sky.
    const sky = boardSky(this.puzzle.seed)
    svg.dataset.time = sky.time
    // Plan item 50: the whole scene takes the board's light (a sky band over the page and the field).
    document.documentElement.dataset.time = sky.time
    document.documentElement.dataset.weather = sky.weather
    svg.setAttribute('aria-label', `Puzzle board. ${sky.label}`)
    svg.dataset.weather = sky.weather
    const clip = el('clipPath', { id: 'board-clip' }, defs)
    for (const c of this.puzzle.cells) {
      const { x, y } = cellCentre(c.q, c.r)
      el('polygon', { points: hexPoints(S * 0.965), transform: `translate(${x.toFixed(2)} ${y.toFixed(2)})` }, clip)
    }
    const [vx, vy, vw, vh] = (svg.getAttribute('viewBox') ?? '0 0 0 0').split(' ').map(Number) as [number, number, number, number]
    const g = el('g', { class: 'sky', 'clip-path': 'url(#board-clip)', 'aria-hidden': 'true' }, svg)
    el('rect', { class: 'sky-light', x: vx, y: vy, width: vw, height: vh }, g)
    const rng = (k: number) => (hashString(`${this.puzzle.seed}:sky:${k}`) % 1000) / 1000
    if (sky.weather === 'clouds' || sky.weather === 'drizzle') {
      // Plan item 30: each shadow fades out from its middle, so it drifts over the board without an edge.
      const soft = el('radialGradient', { id: 'cloud-soft' }, defs)
      el('stop', { class: 'cloud-stop', offset: '0', 'stop-opacity': '1' }, soft)
      el('stop', { class: 'cloud-stop', offset: '0.55', 'stop-opacity': '0.6' }, soft)
      el('stop', { class: 'cloud-stop', offset: '1', 'stop-opacity': '0' }, soft)
      for (let k = 0; k < 3; k++) {
        const cl = el('ellipse', {
          class: 'cloud',
          cx: (vx + vw * (0.15 + 0.35 * k)).toFixed(1),
          cy: (vy + vh * (0.2 + 0.6 * rng(k))).toFixed(1),
          rx: (vw * (0.22 + 0.1 * rng(k + 10))).toFixed(1),
          ry: (vh * 0.12).toFixed(1),
        }, g)
        cl.style.setProperty('--drift-delay', `${(-rng(k + 20) * 40).toFixed(1)}s`)
      }
    }
    if (sky.weather === 'drizzle') {
      const rain = el('g', { class: 'rain' }, g)
      for (let k = 0; k < 42; k++) {
        const x = vx + vw * rng(k + 30)
        const y = vy + vh * rng(k + 80)
        const d = el('line', { class: 'drop', x1: x.toFixed(1), y1: y.toFixed(1), x2: (x - 4).toFixed(1), y2: (y + 14).toFixed(1) }, rain)
        d.style.setProperty('--fall-delay', `${(-rng(k + 130) * 1.1).toFixed(2)}s`)
      }
      const bow = el('g', { class: 'rainbow' }, svg)
      bow.setAttribute('aria-hidden', 'true')
      const cx = vx + vw / 2
      const base = vy + vh * 0.95
      ;['#e86f5a', '#f0a33c', '#f2d35b', '#7fbf6a', '#5aa6d6', '#8a7fd0'].forEach((colour, k) => {
        const r = vw * 0.46 - k * 7
        const arc = el('path', { d: `M${(cx - r).toFixed(1)} ${base.toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${(cx + r).toFixed(1)} ${base.toFixed(1)}`, class: 'bow-band' }, bow)
        arc.style.setProperty('stroke', colour)
      })
    }
  }

  private firstPlayable(): number {
    return this.puzzle.cells.findIndex((c) => c.kind === 'spring')
  }

  private drawStones(root: SVGGElement, index: number): void {
    // Plan item 793: weathered boulders, not grey ellipses: each an irregular seeded outline with a cast shadow on the
    // tile (down and right, unrotated so it agrees with the board's other shadows), a lit top facet, a crack and lichen.
    const h = hashString(`stone${index}${this.puzzle.seed}`)
    const flip = h & 1 ? -1 : 1
    const g = el('g', { class: 'rocks', transform: `scale(${flip * 1.3} 1.3)` }, root)
    const rocks: Array<[number, number, number, number, string]> = [
      [-9, 4, 17, 12, 'rock'],
      [12, -6, 12, 9, 'rock rock-2'],
      [6, 15, 7, 5, 'rock rock-3'],
    ]
    rocks.forEach(([cx, cy, rx, ry, cls], k) => {
      const pts: Array<[number, number]> = []
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2
        const j = 0.82 + (((h >>> ((i * 3 + k * 7) % 28)) & 7) / 7) * 0.26
        // a flatter foot: the lower half sits on the ground
        const y = Math.sin(a) > 0 ? ry * Math.sin(a) * 0.86 : ry * Math.sin(a) * j
        pts.push([cx + rx * Math.cos(a) * j, cy + y])
      }
      const poly = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
      el('polygon', { points: poly, class: 'rock-shadow', transform: `translate(${(2.4 * flip).toFixed(1)} 3.2)` }, g)
      el('polygon', { points: poly, class: cls }, g)
      // the lit top facet: the outline's upper part pulled in toward the rock's crown
      const top = pts.filter(([, y]) => y <= cy).map(([x, y]) => `${(cx + (x - cx) * 0.7 - rx * 0.12 * flip).toFixed(1)},${(cy + (y - cy) * 0.78 - ry * 0.08).toFixed(1)}`)
      el('polygon', { points: [...top, `${(cx - rx * 0.12 * flip).toFixed(1)},${(cy + ry * 0.1).toFixed(1)}`].join(' '), class: 'rock-lit' }, g)
      if (rx >= 10) {
        const c0 = ((h >>> (k * 5)) & 7) / 7 - 0.5
        el('polyline', { points: `${(cx - rx * 0.55).toFixed(1)},${(cy + ry * (0.05 + c0 * 0.3)).toFixed(1)} ${(cx - rx * 0.15).toFixed(1)},${(cy + ry * (0.2 - c0 * 0.2)).toFixed(1)} ${(cx + rx * 0.2).toFixed(1)},${(cy + ry * 0.12).toFixed(1)}`, class: 'rock-crack' }, g)
        el('circle', { cx: (cx + rx * 0.35).toFixed(1), cy: (cy + ry * 0.3).toFixed(1), r: 1.6, class: 'rock-lichen' }, g)
        el('circle', { cx: (cx + rx * 0.5).toFixed(1), cy: (cy + ry * 0.1).toFixed(1), r: 1, class: 'rock-lichen' }, g)
      }
    })
  }

  private drawSpring(root: SVGGElement): void {
    const g = el('g', { class: 'spring-well' }, root)
    el('circle', { r: S * 0.46, class: 'well-glow' }, g)
    el('circle', { r: S * 0.46, class: 'well-glow well-glow-2' }, g)
    // Plan item 748: the spring-house feed arrives here. A stone pipe runs in from the tile's corner that faces the
    // culvert in the terrace lip (corners never carry a channel), so the stream visibly reaches the spring. Drawn
    // along +x; main.ts's placeFeeder turns it to that corner and shows it (`data-on`).
    const inlet = el('g', { class: 'spring-inlet' }, g)
    el('rect', { x: S * 0.3, y: -6, width: S * 0.52, height: 12, rx: 3, class: 'inlet-pipe' }, inlet)
    el('line', { x1: S * 0.3, y1: 0, x2: S * 0.8, y2: 0, class: 'inlet-water' }, inlet)
    el('circle', { cx: S * 0.82, r: 9.5, class: 'inlet-mouth' }, inlet)
    el('circle', { cx: S * 0.82, r: 5.5, class: 'inlet-hole' }, inlet)
    el('circle', { r: S * 0.36, class: 'well-ring' }, g)
    el('circle', { r: S * 0.27, class: 'well-water' }, g)
    el('circle', { r: S * 0.12, class: 'well-ripple' }, g)
    el('circle', { r: S * 0.12, class: 'well-ripple well-ripple-2' }, g)
  }

  private drawReservoir(root: SVGGElement): void {
    const g = el('g', { class: 'reservoir-pond' }, root)
    el('ellipse', { cx: 0, cy: 2, rx: S * 0.5, ry: S * 0.38, class: 'pond-rim' }, g)
    el('ellipse', { cx: 0, cy: 2, rx: S * 0.4, ry: S * 0.29, class: 'pond-water' }, g)
    el('ellipse', { cx: -6, cy: -1, rx: 9, ry: 3.5, class: 'pond-shine' }, g)
  }

  /**
   * The living landscape: a soak ripple that spreads when the water arrives, and grass tufts in the
   * tile's corners (channels only ever run to edge midpoints, so corners are always free) that stand up
   * green when watered. Fields also get wildflowers that open after the crop has grown.
   */
  private drawBanks(root: SVGGElement, cell: Cell, index: number): void {
    el('polygon', { class: 'soak', points: hexPoints(S * 0.9) }, root)
    const g = el('g', { class: 'banks' }, root)
    const h = hashString(`${this.puzzle.seed}:bank:${index}`)
    const field = cell.kind === 'field' && !cell.reservoir
    // The top corner is left clear for the pin marker.
    const corners = [0, 1, 2, 3, 5]
    const count = field ? 4 : 2 + (h % 2)
    const start = h % corners.length
    for (let k = 0; k < count; k++) {
      const corner = corners[(start + k * (field ? 1 : 2)) % corners.length]!
      const a = (Math.PI / 180) * (60 * corner + 30)
      const r = S * (0.7 + ((h >>> (k + 3)) % 3) * 0.03)
      const x = r * Math.cos(a)
      const y = r * Math.sin(a)
      const flower = field && k % 2 === 1
      const t = el('g', { class: flower ? 'tuft bloom' : 'tuft', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, g)
      t.style.setProperty('--k', String(k))
      const blades = el('g', { class: 'blades' }, t)
      el('path', { d: 'M0 3 Q-4 -2 -6 -8 M0 3 Q0 -4 1 -10 M0 3 Q3 -2 6 -7', class: 'blade' }, blades)
      if (flower) {
        const head = el('g', { class: 'blossom', transform: 'translate(1 -10)' }, t)
        for (let p = 0; p < 5; p++) {
          const pa = (p * 72 * Math.PI) / 180
          el('circle', { cx: (Math.cos(pa) * 2.6).toFixed(2), cy: (Math.sin(pa) * 2.6).toFixed(2), r: 2.1, class: 'blossom-petal' }, head)
        }
        el('circle', { r: 1.5, class: 'blossom-eye' }, head)
        head.classList.add(`hue-${(h >>> k) % 3}`)
      }
    }
  }

  /** A plank deck over the crossing, so a bridge reads apart from a plain four-way junction. */
  private drawBridge(piece: SVGGElement): void {
    const g = el('g', { class: 'bridge-deck' }, piece)
    el('rect', { x: -S * 0.5, y: -5, width: S, height: 10, rx: 2, class: 'deck-plank' }, g)
    for (const dx of [-14, -5, 5, 14]) el('line', { x1: dx, y1: -5, x2: dx, y2: 5, class: 'deck-seam' }, g)
  }

  private drawField(root: SVGGElement, index: number): void {
    const pool = cropsForSeed(this.puzzle.seed)
    const crop = pool[hashString(`${this.puzzle.seed}:${index}`) % pool.length]!
    // Plan item 711: a dry plot is parched clay, crazed all over (a plate in the middle, spokes to the rim and a ring
    // between them); the water closes the cracks as the crop comes up. Under the plot, inside the tile's own rim.
    if (!this.puzzle.cells[index]?.reservoir) el('path', { class: 'mud-cracks', d: mudCracks(`${this.puzzle.seed}:${index}`), 'clip-path': 'url(#tile-clip)' }, root)
    const g = el('g', { class: 'field-plot' }, root)
    el('ellipse', { cx: 0, cy: 6, rx: S * 0.42, ry: S * 0.3, class: 'mound' }, g)
    for (const dx of [-11, 0, 11]) el('line', { x1: dx - 3, y1: -2, x2: dx + 3, y2: 14, class: 'furrow' }, g)
    // Plan item 729 (was item 636's one generic seedling): dry, the plot holds its own crop wilted (leaning, small, in
    // its own colours gone dusty and inked dark so it reads 3:1 on the clay); the water revives it (styles.css).
    if (!this.puzzle.cells[index]?.reservoir) root.dataset.crop = 'wilted'
    // ...and a splash ring spreads from the plot as the water arrives.
    el('ellipse', { class: 'splash', cx: 0, cy: 6, rx: S * 0.36, ry: S * 0.25 }, g)
    const plant = el('g', { class: `crop crop-${crop}` }, g)
    // Water-arrival sparkle: droplets that burst out of the plot when it turns wet (CSS-driven).
    const spark = el('g', { class: 'spark' }, g)
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2 + 0.4
      const drop = el('circle', { r: k % 2 ? 2 : 3, cx: 0, cy: -4, class: 'spark-drop' }, spark)
      drop.style.setProperty('--sx', `${(Math.cos(ang) * 24).toFixed(1)}px`)
      drop.style.setProperty('--sy', `${(Math.sin(ang) * 20).toFixed(1)}px`)
    }
    const sway = el('g', { class: 'sway' }, plant)
    switch (crop) {
      case 'wheat':
        for (const dx of [-8, 0, 8]) {
          el('line', { x1: dx * 0.5, y1: 8, x2: dx, y2: -16, class: 'stalk' }, sway)
          el('ellipse', { cx: dx, cy: -20, rx: 3.6, ry: 8, class: 'ear' }, sway)
        }
        break
      case 'cabbage':
        // Plan item 911: three wrapper leaves splay from under the head, so a cabbage reads as a plant (not a coin)
        for (const [cx, cy, rot] of [[-8, 3, -30], [8, 3, 30], [0, 6, 0]] as const) {
          el('ellipse', { cx, cy, rx: 10, ry: 7.5, transform: `rotate(${rot} ${cx} ${cy})`, class: 'leaf-outer leaf-wrap' }, sway)
        }
        el('circle', { cx: 0, cy: -2, r: 13, class: 'leaf-outer' }, sway)
        el('circle', { cx: 0, cy: -3, r: 8, class: 'leaf-inner' }, sway)
        el('path', { d: 'M-5 -3 Q0 -9 5 -3', class: 'vein' }, sway)
        break
      case 'carrot':
        for (const dx of [-7, 0, 7]) {
          el('path', { d: `M${dx} 4 L${dx - 2.5} 10 L${dx + 2.5} 10 Z`, class: 'root' }, sway)
          el('path', { d: `M${dx} 4 Q${dx - 6} -10 ${dx - 2} -18 M${dx} 4 Q${dx + 5} -8 ${dx + 3} -16`, class: 'frond' }, sway)
        }
        break
      case 'sunflower':
        el('line', { x1: 0, y1: 10, x2: 0, y2: -8, class: 'stalk' }, sway)
        el('path', { d: 'M0 2 Q-9 -2 -10 4 Q-4 6 0 2', class: 'frond-fill' }, sway)
        for (let k = 0; k < 10; k++) {
          const a = (k * 36 * Math.PI) / 180
          el('ellipse', {
            cx: (Math.cos(a) * 8).toFixed(2),
            cy: (-16 + Math.sin(a) * 8).toFixed(2),
            rx: 4,
            ry: 2.4,
            transform: `rotate(${k * 36} ${(Math.cos(a) * 8).toFixed(2)} ${(-16 + Math.sin(a) * 8).toFixed(2)})`,
            class: 'petal',
          }, sway)
        }
        el('circle', { cx: 0, cy: -16, r: 5.5, class: 'seedhead' }, sway)
        break
      case 'pumpkin':
        el('path', { d: 'M0 -4 Q6 -14 12 -12', class: 'frond' }, sway)
        el('ellipse', { cx: -6, cy: 0, rx: 8, ry: 10, class: 'pumpkin-side' }, sway)
        el('ellipse', { cx: 6, cy: 0, rx: 8, ry: 10, class: 'pumpkin-side' }, sway)
        el('ellipse', { cx: 0, cy: 0, rx: 8, ry: 11, class: 'pumpkin' }, sway)
        el('line', { x1: 0, y1: -10, x2: 1, y2: -15, class: 'stalk' }, sway)
        break
    }
    plant.style.setProperty('--sway-delay', `${(hashString(crop + index) % 900) / 1000}s`)
  }

  private bindInput(root: SVGGElement, index: number): void {
    const cancelPress = () => {
      window.clearTimeout(this.pressTimer)
      this.pressTimer = 0
    }
    root.addEventListener('pointerdown', (e) => {
      this.pressFired = false
      cancelPress()
      if (e.button !== 0) return
      this.pressTimer = window.setTimeout(() => {
        this.pressFired = true
        this.handlers.onToggleLock(index)
        if (navigator.vibrate) navigator.vibrate(15)
      }, 420)
    })
    root.addEventListener('pointerup', (e) => {
      if (e.button !== 0) return
      const wasLongPress = this.pressFired
      cancelPress()
      if (!wasLongPress) this.handlers.onTurn(index, !e.shiftKey)
    })
    root.addEventListener('pointerleave', () => {
      cancelPress()
      if (this.hot === index) this.markHot(-1)
    })
    // Plan item 816: a mouse over a tile (or keyboard focus on it) lights its joined seams, so you can check a
    // connection before any water runs.
    root.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') this.markHot(index)
    })
    root.addEventListener('blur', () => {
      if (this.hot === index) this.markHot(-1)
    })
    root.addEventListener('pointercancel', cancelPress)
    root.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      // A touch long-press (Android fires contextmenu for it) is handled by the pin timer. A right-click
      // never starts that timer, so it turns the piece anticlockwise.
      if (this.pressTimer || this.pressFired) return
      this.handlers.onTurn(index, false)
    })
    root.addEventListener('keydown', (e) => this.onKey(e, index))
    root.addEventListener('focus', () => {
      // Keep the roving tabindex in step with whichever cell actually has DOM focus, however it got
      // there (arrow keys already move it themselves, but a pointer tap or a Tab from outside the
      // board would otherwise leave the old cell as the sole tabindex="0" stop).
      if (this.focusIndex >= 0 && this.focusIndex !== index) {
        this.views[this.focusIndex]?.root.setAttribute('tabindex', '-1')
      }
      root.setAttribute('tabindex', '0')
      this.focusIndex = index
      this.markHot(index)
    })
  }

  private markHot(index: number): void {
    this.hot = index
    const me = String(index)
    for (const g of this.joins.children as HTMLCollectionOf<SVGGElement>) {
      const [a, b] = (g.dataset.join ?? '').split('-')
      g.classList.toggle('hot', index >= 0 && (a === me || b === me))
    }
  }

  private onKey(e: KeyboardEvent, index: number): void {
    const moves: Record<string, number> = {
      ArrowRight: 0,
      ArrowLeft: 3,
      ArrowDown: 1,
      ArrowUp: 5,
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      this.handlers.onTurn(index, !e.shiftKey)
      return
    }
    if (e.key === 'l' || e.key === 'L' || e.key === 'p' || e.key === 'P') {
      e.preventDefault()
      this.handlers.onToggleLock(index)
      return
    }
    const dir = moves[e.key]
    if (dir === undefined) return
    e.preventDefault()
    const from = this.puzzle.cells[index]!
    // Up/down alternate between the two diagonal neighbours so the focus doesn't drift sideways.
    const options = e.key === 'ArrowDown' ? [1, 2] : e.key === 'ArrowUp' ? [5, 4] : [dir]
    for (const d of options) {
      const step = DIRECTIONS[d]!
      const target = this.puzzle.cells.findIndex(
        (c) => c.q === from.q + step.q && c.r === from.r + step.r && c.kind !== 'stone',
      )
      if (target >= 0) {
        this.views[index]!.root.setAttribute('tabindex', '-1')
        this.views[target]!.root.setAttribute('tabindex', '0')
        this.views[target]!.root.focus()
        return
      }
    }
  }

  private applyFlow(flow: Flow, turned: Set<number>, initial: boolean): void {
    const prevWet = initial ? new Set<number>() : this.flow.wet
    let minNewDepth = Infinity
    for (const i of flow.wet) if (!prevWet.has(i)) minNewDepth = Math.min(minNewDepth, flow.depth.get(i)!)
    // Plan item 711: the water sets off as the turn is half done (it waited for the whole turn), so a joining tap shows
    // water within 300 ms on a phone.
    const settle = turned.size && !this.reducedMotion ? TURN_MS / 2 : 0

    this.puzzle.cells.forEach((cell, i) => {
      const view = this.views[i]!
      if (cell.kind === 'stone') return
      const wet = flow.wet.has(i)
      const wasWet = prevWet.has(i)
      const root = view.root
      root.classList.toggle('locked', cell.locked)
      root.classList.toggle('fixed', !!cell.fixed)
      if (wet && !wasWet) {
        const delay = initial || this.reducedMotion ? 0 : arrivalMs(flow.depth.get(i)!, minNewDepth, settle)
        root.style.setProperty('--delay', `${delay}ms`)
        root.classList.add('wet')
        root.classList.toggle('instant', initial)
        // Plan item 729: the crop's revive starts with the class (the CSS waits out the water's own delay)
        if (cell.kind === 'field' && !cell.reservoir) root.dataset.crop = 'revived'
        // `data-wet` marks when the water is really there (tests, and the CSS for the soaked soil).
        clearTimeout(view.wetTimer)
        // Plan item 151: a watered field is tended (its farmer at work, its crop up).
        const mark = () => {
          root.dataset.wet = '1'
          if (cell.kind === 'field') root.dataset.tended = '1'
        }
        if (delay) view.wetTimer = window.setTimeout(mark, delay + 70)
        else mark()
      } else if (!wet && wasWet) {
        root.style.setProperty('--delay', '0ms')
        root.classList.remove('wet')
        if (cell.kind === 'field' && !cell.reservoir) root.dataset.crop = 'wilted'
        clearTimeout(view.wetTimer)
        delete root.dataset.wet
        delete root.dataset.tended
      }
      const time = this.time()
      for (const b of view.banks) b.line.classList.toggle('sun', bankSunlit((b.dir + cell.rot) * 60, b.side, time))
      if (wet) this.setInflow(view, cell, flow.inflow.get(i))
      root.classList.toggle('leaking', flow.leaks.has(i))
      this.describe(i, flow)
    })

    // Plan item 466: where two neighbours' channels meet, a joined lip bridges the seam (dry or wet), so a match
    // reads before any water arrives; it waits out the turn so it lands as the tile settles.
    this.joins.replaceChildren()
    const keys = new Set<string>()
    this.joins.style.setProperty('--delay', `${settle}ms`)
    this.puzzle.cells.forEach((cell, i) => {
      if (cell.kind === 'stone') return
      const mine = currentMask(cell)
      for (let d = 0; d < 3; d++) {
        const j = this.nbrs[i]![d]!
        const other = j >= 0 ? this.puzzle.cells[j]! : null
        if (!other || other.kind === 'stone' || !(mine & (1 << d)) || !(currentMask(other) & (1 << ((d + 3) % 6)))) continue
        const c = cellCentre(cell.q, cell.r)
        const p = edgePoint(d, APOTHEM)
        const g = el('g', { class: 'join', transform: `translate(${(c.x + p.x).toFixed(2)} ${(c.y + p.y).toFixed(2)}) rotate(${d * 60})` }, this.joins)
        g.dataset.join = `${i}-${j}`
        keys.add(g.dataset.join)
        // a connection a turn has just made glints once (not on the first draw, nor one that was already there)
        if (!initial && turned.size && !this.joinKeys.has(g.dataset.join)) g.classList.add('glint')
        g.classList.toggle('wet', flow.wet.has(i) && flow.wet.has(j))
        // (plan item 816: as wide as the trench and its bed now are; item 466's were item 61's narrower section)
        el('rect', { x: -4.6, y: -11, width: 9.2, height: 22, class: 'join-lip' }, g)
        el('rect', { x: -4.8, y: -BED_W / 2 - 2.4, width: 9.6, height: BED_W + 4.8, class: 'join-bed' }, g)
        // Plan item 829: wet, the seam carries the channel's own water across (its lit edges and deep middle), so two
        // tiles' water reads as one stream, not a pipe with a coupling.
        el('rect', { x: -5, y: -WATER_JOIN / 2, width: 10, height: WATER_JOIN, class: 'join-water' }, g)
        el('rect', { x: -5, y: -3.5, width: 10, height: 7, class: 'join-deep' }, g)
        // Plan item 687: a dry match is lit: two bright stitches across the seam either side of the bed, so a tap shows
        // progress before any water flows (the joined lip alone was the channel's own earth, unseen).
        for (const ty of [-10.4, 10.4]) el('rect', { x: -1.2, y: ty - 2.6, width: 2.4, height: 5.2, rx: 1.2, class: 'join-tick' }, g)
      }
    })

    this.joinKeys = keys
    if (this.hot >= 0) this.markHot(this.hot)

    // Plan item 820: a dry tile the water already spills against is damp: its ditch bed darkens with seep and its
    // cracks close, so the network's reach reads ahead of the water (one right turn there and it runs).
    const damp = new Set<number>()
    for (const [i, mask] of flow.leakMask)
      for (let d = 0; d < 6; d++) {
        const j = this.nbrs[i]?.[d] ?? -1
        if (mask & (1 << d) && j >= 0 && !flow.wet.has(j) && this.puzzle.cells[j]!.kind !== 'stone') damp.add(j)
      }
    this.puzzle.cells.forEach((_, i) => {
      const root = this.views[i]?.root
      if (!root) return
      if (damp.has(i)) root.dataset.damp = ''
      else delete root.dataset.damp
    })

    // Puddles where water spills onto dry ground: drawn unrotated, at the spilling edge.
    this.puddles.replaceChildren()
    for (const [i, mask] of flow.leakMask) {
      const cell = this.puzzle.cells[i]!
      const c = cellCentre(cell.q, cell.r)
      // Plan item 97: the spill comes when the front reaches its open end (the tile's arrival plus the out-run),
      // with a splash; a spill already there stays still.
      const fresh = !initial && !this.reducedMotion && !this.flow.leakMask.has(i)
      const depth = flow.depth.get(i)
      const at = fresh && depth !== undefined && Number.isFinite(minNewDepth) ? arrivalMs(depth, minNewDepth, settle) + CASCADE_MS : 0
      for (let d = 0; d < 6; d++) {
        if (!(mask & (1 << d))) continue
        // Plan item 470: a little in from the edge (0.93 straddled the hex border as an oval and read as a glitch),
        // and a lobed puddle, not a perfect ellipse, so it reads as water on the ground.
        const p = edgePoint(d, APOTHEM * 0.86)
        const g = el('g', { class: fresh ? 'puddle splash' : 'puddle', transform: `translate(${(c.x + p.x).toFixed(2)} ${(c.y + p.y).toFixed(2)}) rotate(${d * 60})` }, this.puddles)
        g.dataset.spill = String(i)
        g.style.setProperty('--delay', `${fresh ? at : 0}ms`)
        el('path', { d: puddlePath(i * 7 + d), class: 'puddle-water' }, g)
        el('ellipse', { rx: 4, ry: 6, cx: -1, cy: -2, class: 'puddle-shine' }, g)
        if (fresh) {
          el('ellipse', { rx: 9, ry: 13, class: 'splash-ring' }, g)
          for (const [dx, dy] of [[-7, -9], [6, -11], [9, 4], [-8, 8]] as const) {
            const drop = el('circle', { cx: dx, cy: dy, r: 1.6, class: 'splash-drop' }, g)
            drop.style.setProperty('--dx', `${dx * 0.6}px`)
            drop.style.setProperty('--dy', `${dy * 0.6}px`)
          }
        }
      }
    }
  }

  /** Marks the spoke the water enters by, so its shimmer runs inwards and the others run outwards. */
  private setInflow(view: CellView, cell: Cell, inflow: number | undefined): void {
    const solvedDir = inflow === undefined ? -1 : (((inflow - cell.rot) % 6) + 6) % 6
    view.piece?.querySelectorAll<SVGLineElement>('.water').forEach((w) => w.classList.toggle('in', Number(w.dataset.dir) === solvedDir))
    view.piece?.querySelectorAll<SVGLineElement>('.shimmer').forEach((s) => {
      s.classList.toggle('in', Number(s.dataset.dir) === solvedDir)
    })
  }

  private describe(index: number, flow: Flow = this.flow): void {
    const cell = this.puzzle.cells[index]!
    const view = this.views[index]!
    if (cell.kind === 'stone') return
    const name = cell.reservoir ? 'Reservoir' : cell.bridge ? 'Bridge' : cell.kind === 'spring' ? 'Spring' : cell.kind === 'field' ? 'Field' : 'Channel'
    const state = flow.wet.has(index) ? (flow.leaks.has(index) ? 'watered, spilling' : 'watered') : 'dry'
    view.root.setAttribute('aria-label', `${name}, ${state}${cell.reservoir ? '' : cell.fixed ? ', fixed sluice' : cell.locked ? ', pinned' : ''}`)
  }

  private skyTime: TimeOfDay | null = null
  /** The board's time of day (its light), read once. */
  private time(): TimeOfDay {
    return (this.skyTime ??= boardSky(this.puzzle.seed).time)
  }

  get focusedIndex(): number {
    return this.focusIndex
  }
}

/** Plan item 277: a dry field's cracks, seeded by the cell so a board always draws the same: three jagged lines that
 *  start near the tile's middle and run out most of the way to its rim, each with two kinks and a short fork. */
function fieldCracks(key: string): string {
  let h = hashString(`cracks:${key}`) || 1
  const rnd = () => {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    return ((h >>> 0) % 1000) / 1000
  }
  let d = ''
  const base = rnd() * Math.PI * 2
  for (let k = 0; k < 3; k++) {
    const a = base + (k * Math.PI * 2) / 3 + (rnd() - 0.5) * 0.8
    let x = Math.cos(a) * S * 0.08
    let y = Math.sin(a) * S * 0.08
    d += `M${x.toFixed(1)} ${y.toFixed(1)}`
    for (let j = 1; j <= 3; j++) {
      const r = S * (0.08 + 0.2 * j)
      const t = a + (rnd() - 0.5) * 0.7
      x = Math.cos(t) * r
      y = Math.sin(t) * r
      d += `L${x.toFixed(1)} ${y.toFixed(1)}`
      if (j === 2) {
        const f = t + (rnd() < 0.5 ? -0.9 : 0.9)
        d += `l${(Math.cos(f) * S * 0.14).toFixed(1)} ${(Math.sin(f) * S * 0.14).toFixed(1)}M${x.toFixed(1)} ${y.toFixed(1)}`
      }
    }
  }
  return d
}

/** Plan item 711: a parched plot's craquelure, seeded by the cell: an irregular plate round the middle, a spoke from
 *  each of its corners out past the rim, and a broken ring at 0.75 joining neighbouring spokes (clear of 0.6, where
 *  runnel-tiles reads the tile's own fill). */
function mudCracks(key: string): string {
  let h = hashString(`mud:${key}`) || 3
  const rnd = () => {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    return ((h >>> 0) % 1000) / 1000
  }
  const n = 6
  const base = rnd() * Math.PI * 2
  const inner: Array<[number, number]> = []
  const ring: Array<[number, number]> = []
  let d = ''
  for (let k = 0; k < n; k++) {
    const a = base + (k / n) * Math.PI * 2 + (rnd() - 0.5) * 0.5
    const r0 = S * (0.24 + rnd() * 0.08)
    inner.push([Math.cos(a) * r0, Math.sin(a) * r0])
    const b = a + (rnd() - 0.5) * 0.35
    const r1 = S * (0.74 + rnd() * 0.06)
    ring.push([Math.cos(b) * r1, Math.sin(b) * r1])
  }
  const f = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`
  d += `M${f(inner[0]!)}`
  for (let k = 1; k <= n; k++) d += `L${f(inner[k % n]!)}`
  for (let k = 0; k < n; k++) {
    const [ix, iy] = inner[k]!
    const [rx, ry] = ring[k]!
    // a kinked spoke out from the plate to the ring and on past the rim
    const mx = (ix + rx) / 2 + (rnd() - 0.5) * 4
    const my = (iy + ry) / 2 + (rnd() - 0.5) * 4
    d += `M${f([ix, iy])}L${f([mx, my])}L${f([rx, ry])}L${f([rx * 1.35, ry * 1.35])}`
    // the ring: a few neighbours joined, with a kink (plan item 747: most of the ring is left out, so a dry plot reads
    // as calm baked clay with a few cracks, not a web competing with the channels for the eye)
    if (rnd() < 0.3) {
      const [nx, ny] = ring[(k + 1) % n]!
      const a = Math.atan2((ry + ny) / 2, (rx + nx) / 2)
      const r = S * (0.7 + rnd() * 0.1)
      d += `M${f([rx, ry])}L${f([Math.cos(a) * r, Math.sin(a) * r])}L${f([nx, ny])}`
    }
  }
  return d
}

/** Plan item 277: where a watered field's shoots come up: twelve spots spread over the tile (a seeded jittered ring
 *  pattern), which the CSS brings up in three waves. The channel piece draws over any under its groove. */
function fieldSprouts(key: string): Array<[number, number]> {
  let h = hashString(`sprouts:${key}`) || 7
  const rnd = () => {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    return ((h >>> 0) % 1000) / 1000
  }
  const out: Array<[number, number]> = []
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + rnd() * 0.5
    const r = S * (k % 2 ? 0.34 : 0.62) + (rnd() - 0.5) * S * 0.12
    out.push([Math.cos(a) * r, Math.sin(a) * r + 2])
  }
  return out
}

/** Plan item 470: a spill's puddle outline (about 9 x 13 like the ellipse it replaced): a smooth closed curve through
 *  the midpoints of eight seeded lobe points, each point its curve's control. */
function puddlePath(seed: number): string {
  let h = (seed * 2654435761) >>> 0
  const rnd = () => (h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296
  const pts: Array<[number, number]> = []
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    const w = 0.82 + rnd() * 0.32
    pts.push([Math.cos(a) * 9 * w, Math.sin(a) * 13 * w])
  }
  const mid = (a: [number, number], b: [number, number]) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`
  let d = `M${mid(pts[0]!, pts[1]!)}`
  for (let k = 1; k <= 8; k++) {
    const c = pts[k % 8]!
    d += ` Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${mid(c, pts[(k + 1) % 8]!)}`
  }
  return `${d} Z`
}
