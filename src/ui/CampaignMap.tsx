import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Chapter } from '../content/chapters'
import { REGIONS } from '../content/map'
import { CHAPTER_HOMES, MAP_AXIAL, currentChapterIndex, liberatedRegions } from '../content/campaignMap'
import { BUNTING, CATH_SIZE, PENNANT, LANDMARK_SCALE, LANDMARKS, cathBox, glassShards, MAP_FACE_R, MAP_R, landmarkAt, nameBaseline, nameLines, pinCentre, postAt, regionCentre, riverPath } from '../content/campaignMapLayout'
import { BOARD_FACE_R, GroundArt } from './Map'
import type { RegionId, RegionType } from '../engine/types'
import { Landmark } from './Landmark'
import { cathSvg } from '../../shared/cath/cath'

// Plan item 35: the Republic of Marrow, drawn in code, as the campaign's map. Regions held by Hollowell
// are orange; a won chapter frees its home regions (green, with bunting). Each chapter is a numbered pin
// on a dotted lane, and Cath stands at the one that's next. The chapter cards below stay the accessible
// way in (each is a real button); the pins are a pointer shortcut to the same thing.
//
// Test hooks: each region is `[data-region]` with `data-liberated="true"` once freed; Cath is
// `.cmp-map-cath` with `data-at` naming the chapter she stands at.

const R = MAP_R

function hexPoints(r: number): string {
  return Array.from({ length: 6 }, (_, k) => {
    const a = ((60 * k + 30) * Math.PI) / 180
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`
  }).join(' ')
}

const centre = regionCentre

function pinOf(chapter: Chapter): { x: number; y: number } {
  return pinCentre(CHAPTER_HOMES[chapter.id]?.[0] ?? chapter.activeRegions[0]!)
}

// Plan item 248: a region Hollowell still holds carries one of its outlets, a grey box with an orange fascia and a
// dark door; a freed region has a market stall in its place, striped awning and produce on the counter. Both fit
// the old sign post's box (postBox: 14 x 18 units), so the layout test's clearances still hold.
function Outlet() {
  return (
    <g className="cmp-outlet" aria-hidden="true">
      <path d="M-6.5 2 V-9 H6.5 V2 Z" className="cmp-outlet-wall" />
      <path d="M-7 -9 H7 V-14 H-7 Z" className="cmp-outlet-fascia" />
      <path d="M-4.5 -11.5 H4.5" className="cmp-outlet-sign" />
      <path d="M-2 2 V-5 H2 V2 Z" className="cmp-outlet-door" />
      <path d="M-5.5 -7 H-3.2 V-4.4 H-5.5 Z M3.2 -7 H5.5 V-4.4 H3.2 Z" className="cmp-outlet-window" />
      {/* Plan item 846: white plastic under a chrome trim, one gloss stripe down the wall */}
      <path d="M-6.5 -8.6 H6.5" className="cmp-outlet-trim" />
      <path d="M-5.2 -7.6 V0.6" className="cmp-outlet-gloss" />
    </g>
  )
}

function Stall() {
  return (
    <g className="cmp-stall" aria-hidden="true">
      <path d="M-6 -9 V2 M6 -9 V2" className="cmp-stall-post" />
      <path d="M-7 -9 H7 L6 -15 H-6 Z" className="cmp-stall-awning" />
      <path d="M-3.5 -15 L-4.2 -9 H-1.4 L-1.2 -15 Z M1.2 -15 L1.4 -9 H4.2 L3.5 -15 Z" className="cmp-stall-stripe" />
      <path d="M-6.5 -3 H6.5 V1 H-6.5 Z" className="cmp-stall-counter" />
      <circle cx={-3.6} cy={-4.2} r={1.5} className="cmp-stall-produce" />
      <circle cx={0} cy={-4.4} r={1.6} className="cmp-stall-produce is-b" />
      <circle cx={3.6} cy={-4.2} r={1.5} className="cmp-stall-produce" />
    </g>
  )
}

// Little wave marks in the sea round the island (clear of the coast).
const WAVES: [number, number][] = [[-150, -120], [-128, -96], [118, -128], [140, -104], [-152, 96], [-130, 122], [128, 118], [-60, 138], [36, -146]]

const GROUND_SCALE = MAP_FACE_R / BOARD_FACE_R
// Plan item 580: the tile's thickness under its face, in map units (the board's TILE_DEPTH scaled to the map).
const TILE_DEPTH = 4

// A swag of pennants across a freed hex's upper edge.
function Bunting() {
  const flags = 5
  const span = BUNTING.halfSpan * 2
  const x0 = -span / 2
  const top = BUNTING.top
  const sag = (t: number) => top + Math.sin(t * Math.PI) * 5
  return (
    <g className="cmp-bunting" aria-hidden="true">
      <path d={`M${x0} ${sag(0)} Q0 ${top + 10} ${-x0} ${sag(1)}`} className="cmp-bunting-line" />
      {Array.from({ length: flags }, (_, i) => {
        const t = (i + 0.5) / flags
        const x = x0 + span * t
        const y = sag(t)
        return <path key={i} d={`M${x - 5} ${y} L${x + 5} ${y} L${x} ${y + 9} Z`} className={`cmp-flag cmp-flag-${i % 3}`} />
      })}
    </g>
  )
}

// Plan item 279: Hollowell's signage over the land it still holds: its orange-and-white tape strung taut across
// the hex's upper edge (where a freed region's bunting hangs), a branded placard on it. Freeing the region
// takes the tape down and the bunting goes up in its place.
// Plan item 748: three placards in a row read as the letters 'HHH' (critique 2026-11-28); one sign hung a little
// askew from two ties under the tape reads as a cordon's notice.
function HollowellTape() {
  const x0 = -BUNTING.halfSpan
  const y = BUNTING.top - 1
  return (
    <g className="cmp-tape" aria-hidden="true">
      <path d={`M${x0} ${y} Q0 ${y + 3} ${-x0} ${y}`} className="cmp-tape-band" />
      <path d={`M${x0} ${y} Q0 ${y + 3} ${-x0} ${y}`} className="cmp-tape-stripe" />
      <g className="cmp-tape-sign" transform={`translate(0 ${(y + 2.4).toFixed(1)}) rotate(-5)`}>
        <path d="M-3.4 -1.4 L-2.8 0.6 M3.4 -1.4 L2.8 0.6" className="cmp-tape-tie" />
        <rect x={-5.5} y={0.4} width={11} height={8} rx={1.3} className="cmp-tape-card" />
        <path d="M-2.1 2.4 V6.4 M2.1 2.4 V6.4 M-2.1 4.4 H2.1" className="cmp-tape-h" />
      </g>
    </g>
  )
}

// Plan item 426: the map is a drawn atlas sheet lying on the table, not a flat sea box. The paper is deckled
// (a seeded wobble along each edge, so it never changes between renders); the sea is a wash with engraved
// swell lines and paler shallows round the coast; a compass rose, a cartouche, boats and gulls dress it.
const SHEET = { x0: -158, y0: -148, x1: 158, y1: 144 }
function wobble(i: number): number {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453
  return (v - Math.floor(v) - 0.5) * 2.2
}
function deckled({ x0, y0, x1, y1 }: typeof SHEET): string {
  const pts: string[] = []
  let i = 0
  const run = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number) => {
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 3.5))
    for (let k = 0; k < n; k++) {
      const t = k / n
      const w = wobble(i++)
      pts.push(`${(ax + (bx - ax) * t + nx * w).toFixed(1)},${(ay + (by - ay) * t + ny * w).toFixed(1)}`)
    }
  }
  run(x0, y0, x1, y0, 0, 1)
  run(x1, y0, x1, y1, 1, 0)
  run(x1, y1, x0, y1, 0, 1)
  run(x0, y1, x0, y0, 1, 0)
  return pts.join(' ')
}
const SHEET_EDGE = deckled(SHEET)
const SEA = { x0: -150, y0: -140, x1: 150, y1: 136 }
// Engraved swell: short parallel strokes in the open water, clear of the island (|x| past the coast or the corners).
const SWELL: [number, number, number][] = [
  [-148, -128, 22], [-140, -116, 16], [-150, -104, 26], [-144, -92, 14], [-152, -80, 18],
  [104, -132, 30], [116, -120, 22], [110, -108, 26], [124, -96, 18], [130, -84, 14],
  [-150, 60, 14], [-146, 74, 22], [-150, 98, 30], [-136, 110, 20], [-118, 124, 26],
  [112, 70, 24], [120, 84, 20], [104, 124, 32], [126, 108, 18], [-40, -144, 24], [60, 128, 16], [-24, 130, 20],
]
const GULLS: [number, number, number][] = [[-120, -64, 1], [-104, -72, 0.8], [138, -56, 0.9], [-30, 124, 0.85], [92, -138, 0.8]]
const BOATS: [number, number, number][] = [[128, -122, 1], [-100, 128, -1], [118, 126, 1]]

// Plan item 743: at a desktop the atlas is drawn 'meet' at the top of a box taller than its 320:296 sheet (about 100 px
// of table under the torn edge at 1440x900), and chapter 1's ticket had no place on the paper that left the region
// names whole, so it hung off the edge. The sheet and its sea now run down to fill the box (`extra` viewBox units):
// the island stays put and the open sea below gives the ticket its room.
const shift = (y: number, extra: number) => (y > 40 ? y + extra : y)
function AtlasSheet({ extra = 0 }: { extra?: number }) {
  const edge = useMemo(() => (extra ? deckled({ ...SHEET, y1: SHEET.y1 + extra }) : SHEET_EDGE), [extra])
  const seaH = SEA.y1 + extra - SEA.y0
  return (
    <g className="cmp-atlas" aria-hidden="true">
      <defs>
        <radialGradient id="cmp-sea-wash" cx="50%" cy="48%" r="62%">
          <stop offset="0" className="cmp-sea-in" />
          <stop offset="0.7" className="cmp-sea-mid" />
          <stop offset="1" className="cmp-sea-out" />
        </radialGradient>
      </defs>
      <polygon points={edge} className="cmp-sheet-shadow" transform="translate(2.5 4)" />
      <polygon points={edge} className="cmp-sheet" />
      <rect x={SEA.x0} y={SEA.y0} width={SEA.x1 - SEA.x0} height={seaH} rx={3} className="cmp-sea" fill="url(#cmp-sea-wash)" />
      <rect x={SEA.x0} y={SEA.y0} width={SEA.x1 - SEA.x0} height={seaH} rx={3} className="cmp-sea-rule" />
      <g className="cmp-swell">
        {SWELL.map(([x, y, w]) => (
          <path key={`${x},${y}`} d={`M${x} ${shift(y, extra)} q${w / 4} -2 ${w / 2} 0 t${w / 2} 0`} />
        ))}
      </g>
      {BOATS.map(([x, y, f]) => (
        <g key={`${x},${y}`} className="cmp-boat" transform={`translate(${x} ${shift(y, extra)}) scale(${f} 1)`}>
          <path d="M-7 0 H7 L4.5 3.4 H-4.5 Z" className="cmp-boat-hull" />
          <path d="M0 -0.5 V-12" className="cmp-boat-mast" />
          <path d="M0.8 -11 L7 -1.6 H0.8 Z" className="cmp-boat-sail" />
          <path d="M-0.8 -8.5 L-4.6 -1.6 H-0.8 Z" className="cmp-boat-jib" />
          <path d="M-9 5.4 q2 -1.2 4 0 M5 5.4 q2 -1.2 4 0" className="cmp-boat-wake" />
        </g>
      ))}
      <g className="cmp-gulls">
        {GULLS.map(([x, y, k]) => (
          <path key={`${x},${y}`} transform={`translate(${x} ${shift(y, extra)}) scale(${k})`} d="M-5 0 q2.5 -3 5 0 q2.5 -3 5 0" />
        ))}
      </g>
    </g>
  )
}

// Plan item 426: the compass rose and the cartouche sit over the coast's shallows, so they're drawn after them.
function AtlasMarks({ extra = 0 }: { extra?: number }) {
  return (
    <g className="cmp-atlas-marks" aria-hidden="true">
      {/* the compass rose, bottom left */}
      <g className="cmp-compass" transform={`translate(-128 ${116 + extra})`}>
        <circle r={11} className="cmp-compass-ring" />
        <circle r={8.4} className="cmp-compass-ring is-inner" />
        <path d="M0 -14 L2.4 -2.4 L14 0 L2.4 2.4 L0 14 L-2.4 2.4 L-14 0 L-2.4 -2.4 Z" className="cmp-compass-star" />
        <path d="M0 -14 L2.4 -2.4 L0 0 Z M14 0 L2.4 2.4 L0 0 Z M0 14 L-2.4 2.4 L0 0 Z M-14 0 L-2.4 -2.4 L0 0 Z" className="cmp-compass-shade" />
        <path d="M0 -8 L1.4 -1.4 L8 0 L1.4 1.4 L0 8 L-1.4 1.4 L-8 0 L-1.4 -1.4 Z" transform="rotate(45)" className="cmp-compass-star is-minor" />
        <text y={-16.5} className="cmp-compass-n">N</text>
      </g>
      {/* the cartouche, top left */}
      <g className="cmp-cartouche" transform="translate(-114 -124)">
        <path d="M-30 -15 H30 q4 0 4 4 V11 q0 4 -4 4 H-30 q-4 0 -4 -4 V-11 q0 -4 4 -4 Z" className="cmp-cartouche-card" />
        <path d="M-27 -12 H27 V12 H-27 Z" className="cmp-cartouche-rule" />
        <path d="M-34 -6 q-6 2 -5 9 q2 -3 5 -3 M34 -6 q6 2 5 9 q-2 -3 -5 -3" className="cmp-cartouche-scroll" />
        <text y={-3} className="cmp-cartouche-sub">The Republic of</text>
        <text y={9.5} className="cmp-cartouche-title">Marrow</text>
      </g>
    </g>
  )
}

// Plan item 426: Hollowell's glass tower rises over Kingsmarket while the capital is held.
function HollowellTower() {
  return (
    <g className="cmp-tower" aria-hidden="true" transform="translate(-37 27)">
      <ellipse cx={1} cy={1} rx={6} ry={1.6} className="cmp-tower-shadow" />
      <path d="M-4 0 V-30 L0 -35 L4 -30 V0 Z" className="cmp-tower-body" />
      <path d="M0 -35 V0" className="cmp-tower-edge" />
      <path d="M-4 -24 H4 M-4 -18 H4 M-4 -12 H4 M-4 -6 H4" className="cmp-tower-floors" />
      {/* Plan item 846: Hollowell's billboard on the tower's face, orange on white plastic (beside it, it met the
          market landmark) */}
      <g className="cmp-billboard">
        <rect x={-4.6} y={-31.5} width={9.2} height={8} rx={0.8} className="cmp-billboard-board" />
        <rect x={-3.6} y={-30.5} width={7.2} height={4} rx={0.5} className="cmp-billboard-band" />
        <path d="M-1.5 -29.7 V-27.3 M1.5 -29.7 V-27.3 M-1.5 -28.5 H1.5" className="cmp-billboard-h" />
        <path d="M-3 -25 H3" className="cmp-billboard-line" />
      </g>
    </g>
  )
}

// Plan item 830: freeing a region floods its colour out from the centre over ~1 s: a full-colour copy of its ground
// and paint, clipped to a disc that grows (driven per frame, since a CSS-animated clip disc repaints unevenly across
// browsers). Before the flood the disc is shut; with reduced motion (or animations off) it is open and the copy fades.
const FLOOD_MS = 1000
function prefersStill(): boolean {
  if (typeof window === 'undefined') return true
  const root = document.documentElement
  return root.classList.contains('reduce-motion') || root.classList.contains('no-animations') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
function FloodLayer({ id, type, open }: { id: RegionId; type: RegionType; open: boolean }) {
  const full = MAP_FACE_R * 1.16
  const disc = useRef<SVGCircleElement>(null)
  const [still] = useState(prefersStill)
  useEffect(() => {
    const el = disc.current
    if (!el || !open || still) return
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / FLOOD_MS)
      // ease-out: the colour rushes from the centre and settles at the hex's corners
      el.setAttribute('r', (full * (1 - (1 - k) ** 3)).toFixed(2))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [open, still, full])
  const clip = `cmp-flood-${id}`
  return (
    <g className="cmp-map-flood" data-flood={open ? 'open' : 'shut'} clipPath={`url(#${clip})`}>
      <clipPath id={clip}>
        <circle ref={disc} className="cmp-flood-disc" r={open && still ? full : 0} />
      </clipPath>
      <polygon points={hexPoints(MAP_FACE_R)} className="cmp-map-ground" />
      <g transform={`scale(${GROUND_SCALE.toFixed(4)})`} className="cmp-map-paint">
        <GroundArt type={type} id={id} clip={`cmp-ground-flood-${id}`} />
      </g>
    </g>
  )
}

/** Plan item 885: winning the chapter cracks Hollowell's glass from a point of impact and it falls away in shards
 *  (about 1.1 s: the cracks run out in 240 ms, then each shard drops, turning, 20 ms after the last). With reduced
 *  motion the shards only fade. */
const GLASS_GEO = glassShards()
function GlassCrack() {
  return (
    <g className="cmp-glass" data-glass="" aria-hidden="true">
      {GLASS_GEO.shards.map((s, i) => (
        <polygon
          key={i}
          className="cmp-glass-shard"
          points={s.points.map((p) => p.join(',')).join(' ')}
          style={{ '--dx': `${s.dx}px`, '--dy': `${s.dy}px`, '--rot': `${s.rot}deg`, animationDelay: `${s.delay}ms` } as CSSProperties}
        />
      ))}
      <path className="cmp-glass-cracks" d={GLASS_GEO.cracks} pathLength={1} />
    </g>
  )
}

/** Plan item 830: the co-op's wax seal (the locked postcard's, item 279), pressed on a region as it is freed. */
function FloodSeal({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} aria-hidden="true">
      <g className="cmp-flood-seal" data-flood-seal="">
        <path
          className="cmp-vseal-wax"
          d={Array.from({ length: 12 }, (_, k) => {
            const a = (k / 12) * Math.PI * 2
            const r = k % 2 ? 12.5 : 14
            return `${k ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
          }).join(' ') + ' Z'}
        />
        <circle className="cmp-vseal-rim" r={9.5} />
        <path className="cmp-vseal-leaf" d="M-5 4 C-5 -3 0 -7 6 -6 C6 0 2 5 -5 4 Z M-5 4 L3 -3" />
        <path className="cmp-vseal-shine" d="M-9 -6 A11 11 0 0 1 -3 -10.5" />
      </g>
    </g>
  )
}

// The chapter-complete moment (plan item 35), in phases: 'before' (the chapter's regions still held, Cath
// at its pin), 'flood' (they turn green and the bunting drops), 'walk' (Cath walks to the next pin and
// the next chapter's caption slides in), then 'done'. Reduced motion fades between the same states.
type Phase = 'before' | 'flood' | 'walk' | 'done'
const PHASE_MS: Record<Exclude<Phase, 'done'>, number> = { before: 450, flood: 1100, walk: 1400 }

function useCelebration(celebrate: string | undefined): Phase {
  const [phase, setPhase] = useState<Phase>(celebrate ? 'before' : 'done')
  useEffect(() => {
    if (!celebrate || phase === 'done') return
    const next: Record<Exclude<Phase, 'done'>, Phase> = { before: 'flood', flood: 'walk', walk: 'done' }
    const t = setTimeout(() => setPhase(next[phase]), PHASE_MS[phase])
    return () => clearTimeout(t)
  }, [celebrate, phase])
  return phase
}

export default function CampaignMap({
  chapters,
  completed: savedCompleted,
  onStart,
  celebrate,
  lit,
  host,
  onPick,
  picked,
  onPoint,
  overlay,
  departing,
  chosen,
}: {
  chapters: Chapter[]
  completed: string[]
  onStart(chapter: Chapter): void
  celebrate?: string
  /** Plan item 113: the chapter under the pointer or focus in the list; its home regions glow (`data-lit`). */
  lit?: string
  /** Plan item 248: on a desktop, Cath's full-length host figure stands in the map's sea beside the island. */
  host?: ReactNode
  /** Plan item 386: on a phone a stop opens its chapter in the sheet under the map instead of starting it. */
  onPick?(chapter: Chapter): void
  /** Plan item 386: the chapter open in the phone's sheet; its stop wears a ring. */
  picked?: string
  /** Plan item 395: a stop under the pointer points at its chapter in the rail (null when it leaves). */
  onPoint?(id: string | null): void
  /** Plan item 659: drawn over the atlas (the desktop's pinned chapter ticket). */
  overlay?: ReactNode
  /** Plan item 483: the chapter being started; its home regions lift and glow while the atlas zooms in on them. */
  departing?: string
  /** Plan item 1007: the lit chapter was pointed at or picked by the player (not just the next one, at rest): the
   *  regions outside its field recede. */
  chosen?: boolean
}) {
  const phase = useCelebration(celebrate && savedCompleted.includes(celebrate) ? celebrate : undefined)
  // Until the flood, the chapter just won still reads as not won; Cath waits at its pin until she walks.
  const completed = phase === 'before' ? savedCompleted.filter((id) => id !== celebrate) : savedCompleted
  const walked = phase === 'before' || phase === 'flood' ? savedCompleted.filter((id) => id !== celebrate) : savedCompleted
  const free = liberatedRegions(completed)
  const here = currentChapterIndex(
    chapters.map((c) => c.id),
    walked,
  )
  const allDone = chapters.every((c) => walked.includes(c.id))
  const flooding = celebrate && phase !== 'done' ? new Set(CHAPTER_HOMES[celebrate] ?? []) : new Set<RegionId>()
  const herChapter = chapters[here]!
  const herPin = pinOf(herChapter)
  const herHome = CHAPTER_HOMES[herChapter.id]?.[0]
  const regionIds = Object.keys(MAP_AXIAL) as RegionId[]
  const nextHomes = new Set(allDone ? [] : (CHAPTER_HOMES[herChapter.id] ?? []))
  const litHomes = new Set(lit ? (CHAPTER_HOMES[lit] ?? []) : [])
  // Plan item 1007: the chapter lit (pointed, chosen or next) shows the whole field it plays on, not just its home:
  // its home regions glow (`data-play="home"`), the rest of its board wears a dashed wheat border (`"field"`), and the
  // regions it doesn't play on recede under a paper veil. Chapters 5 and 6 play on all of Marrow, so nothing recedes.
  const litChapter = lit ? chapters.find((c) => c.id === lit) : undefined
  const playOf = (id: RegionId): 'home' | 'field' | undefined =>
    !litChapter ? undefined : litHomes.has(id) ? 'home' : litChapter.activeRegions.includes(id) ? 'field' : undefined
  const departHomes = new Set(departing ? (CHAPTER_HOMES[departing] ?? chapters.find((c) => c.id === departing)?.activeRegions ?? []) : [])
  // Plan item 373: on a desktop the large presenter stands beside the map, so her marker on it is a small leaf pin
  // (one Cath on the screen). Plan item 386: the phone too, where she presents from the header.
  const cath = useMemo(
    () =>
      host || onPick
        ? `<svg width="${CATH_SIZE.w}" height="${CATH_SIZE.h}" viewBox="0 0 28 42" class="cmp-leaf-pin" data-cath-marker=""><ellipse cx="10" cy="33" rx="5" ry="1.6" class="cmp-leaf-shadow"/><path d="M10 32 C4.5 24 2 19.5 2 14 A8 8 0 0 1 18 14 C18 19.5 15.5 24 10 32 Z" class="cmp-leaf-body"/><path d="M10 8.5 C6.6 10.8 6.6 16 10 18.8 C13.4 16 13.4 10.8 10 8.5 Z" class="cmp-leaf-leaf"/><path d="M10 10 V18" class="cmp-leaf-vein"/></svg>`
        : cathSvg({ framing: 'half', pose: allDone ? 'cheer' : 'wave', expression: allDone ? 'delighted' : 'smirk', width: CATH_SIZE.w, height: CATH_SIZE.h, animate: true }),
    [allDone, host, onPick],
  )
  const pins = chapters.map(pinOf)
  // Plan item 386: the stops' hit circles are 44 px across whatever the map's drawn scale (its viewBox is 320 wide),
  // capped so neighbouring stops don't swallow each other.
  const svgRef = useRef<SVGSVGElement>(null)
  const [hitR, setHitR] = useState(21)
  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !onPick || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      const scale = Math.min(svg.clientWidth / 320, svg.clientHeight / 296)
      if (scale > 0) setHitR(Math.min(36, Math.max(21, 22.5 / scale)))
    })
    ro.observe(svg)
    return () => ro.disconnect()
  }, [onPick])
  // Plan item 743: the sheet's sea runs down to fill a desktop box taller than the atlas (see AtlasSheet).
  const [extra, setExtra] = useState(0)
  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !host || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      const w = svg.clientWidth
      const h = svg.clientHeight
      setExtra(w > 0 ? Math.round(Math.min(60, Math.max(0, ((h - 16) * 320) / w - 296))) : 0)
    })
    ro.observe(svg)
    return () => ro.disconnect()
  }, [host])
  // The lane: a gentle curve from each pin to the next.
  const lane = pins
    .map((p, i) => {
      if (i === 0) return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}`
      const a = pins[i - 1]!
      const mx = (a.x + p.x) / 2 + (p.y - a.y) * 0.18
      const my = (a.y + p.y) / 2 - (p.x - a.x) * 0.18
      return `Q${mx.toFixed(1)} ${my.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    })
    .join(' ')
  // Plan item 279: the lane is a sandy road with the chapter path inked along it; the stretches Cath has
  // already walked (from a won chapter's pin to the next) are inked solid in the co-op's green.
  const legs = pins.slice(1).map((p, j) => {
    const a = pins[j]!
    const mx = (a.x + p.x) / 2 + (p.y - a.y) * 0.18
    const my = (a.y + p.y) / 2 - (p.x - a.x) * 0.18
    return { d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`, walked: walked.includes(chapters[j]!.id), a, m: { x: mx, y: my }, b: p }
  })
  // Plan item 1007: a won chapter's road to the next stop is strung with bunting, little pennants hung along the leg
  // (clear of both stops' discs); the leg a win has just opened strings its flags one after another as Cath walks it.
  const legFlags = (leg: (typeof legs)[number]) => {
    const at = (t: number) => ({
      x: (1 - t) ** 2 * leg.a.x + 2 * (1 - t) * t * leg.m.x + t ** 2 * leg.b.x,
      y: (1 - t) ** 2 * leg.a.y + 2 * (1 - t) * t * leg.m.y + t ** 2 * leg.b.y,
    })
    const len = Math.hypot(leg.b.x - leg.a.x, leg.b.y - leg.a.y)
    const n = Math.max(2, Math.round((len - 28) / 9))
    // the leg's ends sit under the stops' 11-unit discs: start and stop 15 units in
    const t0 = 15 / len
    return Array.from({ length: n }, (_, k) => at(t0 + ((1 - 2 * t0) * (k + 0.5)) / n))
  }
  // Plan item 753: choosing a chapter (the phone's open stop, the desktop's pointed or next one) draws the road from
  // Cath's stop to it, leg by leg along the lane, then on to its other home regions; keyed by the target, so each new
  // choice draws afresh (a 600 ms reveal; reduced motion fades it in).
  const target = lit ? chapters.findIndex((c) => c.id === lit) : -1
  const route = (() => {
    if (target < 0 || allDone || (phase !== 'done' && celebrate)) return null
    const step = target >= here ? 1 : -1
    let d = `M${herPin.x.toFixed(1)} ${herPin.y.toFixed(1)}`
    for (let i = here; i !== target; i += step) {
      const a = pins[i]!
      const b = pins[i + step]!
      // the lane's own curve, the same side whichever way it is walked
      const [lo, hi] = step > 0 ? [a, b] : [b, a]
      const mx = (lo.x + hi.x) / 2 + (hi.y - lo.y) * 0.18
      const my = (lo.y + hi.y) / 2 - (hi.x - lo.x) * 0.18
      d += ` Q${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
    }
    const homes = CHAPTER_HOMES[chapters[target]!.id] ?? []
    const end = pins[target]!
    // Plan item 843: the spur to each further home bows away from the pin's own hex, so it doesn't run straight
    // through that hex's name (chapter 1's spur to Highmoor crossed 'Brindle Hills').
    const own = homes[0] ? centre(homes[0]) : end
    for (const h of homes.slice(1)) {
      const c = centre(h)
      const mx = (end.x + c.x) / 2
      const my = (end.y + c.y) / 2
      let nx = -(c.y - end.y)
      let ny = c.x - end.x
      if (nx * (mx - own.x) + ny * (my - own.y) < 0) [nx, ny] = [-nx, -ny]
      const k = 0.2
      d += ` M${end.x.toFixed(1)} ${end.y.toFixed(1)} Q${(mx + nx * k).toFixed(1)} ${(my + ny * k).toFixed(1)} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`
    }
    return d === `M${herPin.x.toFixed(1)} ${herPin.y.toFixed(1)}` ? null : d
  })()
  const freedCount = free.size
  const label = allDone
    ? 'Map of Marrow: every region liberated.'
    : `Map of Marrow: ${freedCount} of 7 regions liberated. Next: chapter ${here + 1}, ${herChapter.title}.`

  return (
    <figure className="cmp-map" data-free={freedCount} data-phase={phase} data-lit-chapter={litChapter && !(celebrate && phase !== 'done') ? litChapter.id : undefined} data-chosen={chosen && litChapter ? 'true' : undefined}>
      <svg ref={svgRef} className="cmp-map-svg" viewBox={`-160 -150 320 ${296 + extra}`} preserveAspectRatio={host ? "xMinYMin meet" : undefined} role="img" aria-label={label}>
        <defs>
          <pattern id="cmp-hold-hatch" width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
            <line x1={0} y1={0} x2={0} y2={6} className="cmp-hold-line" />
          </pattern>
          {/* Plan item 580: the board's tile body (its light and bevel), and Hollowell's shrink-wrap over held land
              (item 525's film and streak), so the map speaks the board's art language. */}
          <linearGradient id="cmp-tile-light" x1="0.15" y1="0" x2="0.75" y2="1">
            <stop offset="0" className="cmp-light-hi" />
            <stop offset="0.42" className="cmp-light-clear" />
            <stop offset="0.62" className="cmp-shade-clear" />
            <stop offset="1" className="cmp-shade-lo" />
          </linearGradient>
          <linearGradient id="cmp-wrap-film" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="cmp-film-hi" />
            <stop offset="0.38" className="cmp-film-clear" />
            <stop offset="0.62" className="cmp-film-clear" />
            <stop offset="1" className="cmp-film-lo" />
          </linearGradient>
          <linearGradient id="cmp-wrap-streak" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0.3" className="cmp-streak-0" />
            <stop offset="0.5" className="cmp-streak-1" />
            <stop offset="0.7" className="cmp-streak-0" />
          </linearGradient>
        </defs>
        <AtlasSheet extra={extra} />
        {/* Plan item 49: Marrow is an island. The coast is every hex grown outward and merged (round joins
            soften it): first the surf, then the sand. */}
        {/* Plan item 426: paler shallows round the coast, drawn on the atlas's sea */}
        <g className="cmp-map-shallows" aria-hidden="true">
          {regionIds.map((id) => {
            const c = centre(id)
            return <polygon key={id} points={hexPoints(R * 1.34)} transform={`translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`} />
          })}
        </g>
        <g className="cmp-map-waves" aria-hidden="true">
          {WAVES.map(([x, y]) => (
            <path key={`${x}${y}`} d={`M${x} ${y} q3 -3 6 0 t6 0`} />
          ))}
        </g>
        <g className="cmp-map-coast-surf" aria-hidden="true">
          {regionIds.map((id) => {
            const c = centre(id)
            return <polygon key={id} points={hexPoints(R * 1.16)} transform={`translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`} />
          })}
        </g>
        <g className="cmp-map-coast-sand" aria-hidden="true">
          {regionIds.map((id) => {
            const c = centre(id)
            return <polygon key={id} points={hexPoints(R * 1.06)} transform={`translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`} />
          })}
        </g>
        <AtlasMarks extra={extra} />
        {/* Plan item 580: every tile's thickness goes down before any face, as on the board (Map's tile-edges). */}
        <g className="cmp-map-edges" aria-hidden="true">
          {regionIds.map((id) => {
            const c = centre(id)
            return (
              <g key={id} className={`cmp-map-${REGIONS[id].type}`} transform={`translate(${c.x.toFixed(1)} ${(c.y + TILE_DEPTH).toFixed(1)})`}>
                <polygon points={hexPoints(MAP_FACE_R)} className="cmp-map-edge" />
                <polygon points={hexPoints(MAP_FACE_R)} className="cmp-map-edge-shade" />
              </g>
            )
          })}
        </g>
        {regionIds.map((id) => {
          const c = centre(id)
          const isFree = free.has(id)
          const type = REGIONS[id].type
          const cls = `cmp-map-hex cmp-map-${type} ${isFree ? 'is-free' : 'is-held'}${nextHomes.has(id) ? ' is-next' : ''}${flooding.has(id) ? ' is-flooding' : ''}${departHomes.has(id) ? ' is-departing' : ''}`
          // Plan item 248: freed (full colour, a market), current (the next chapter's home), locked (Hollowell's grey).
          const state = isFree ? 'freed' : nextHomes.has(id) ? 'current' : 'locked'
          return (
            <g key={id} data-region={id} data-state={state} data-liberated={isFree ? 'true' : 'false'} data-lit={litHomes.has(id) ? 'true' : undefined} data-play={playOf(id)} className={cls} transform={`translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`}>
              <polygon points={hexPoints(MAP_FACE_R)} className="cmp-map-ground" />
              {/* The board's own painted ground for this region type, scaled down to the map's hex. */}
              <g transform={`scale(${GROUND_SCALE.toFixed(4)})`} className="cmp-map-paint">
                <GroundArt type={type} id={id} clip={`cmp-ground-${id}`} />
              </g>
              {flooding.has(id) && <FloodLayer id={id} type={type} open={phase !== 'before'} />}
              <polygon points={hexPoints(MAP_FACE_R)} className="cmp-map-tint" />
              <polygon points={hexPoints(MAP_FACE_R)} className="cmp-map-hatch" fill="url(#cmp-hold-hatch)" />
              <polygon points={hexPoints(MAP_FACE_R)} className="cmp-map-light" fill="url(#cmp-tile-light)" />
              <polygon points={hexPoints(MAP_FACE_R - 2.2)} className="cmp-map-bevel" />
              {/* Plan item 580: Hollowell's gloss: held land under shrink-wrap that catches the light in one streak;
                  freeing the region peels it away. */}
              <g className="cmp-map-wrap">
                <polygon points={hexPoints(MAP_FACE_R)} fill="url(#cmp-wrap-film)" />
                <polygon points={hexPoints(MAP_FACE_R)} fill="url(#cmp-wrap-streak)" />
              </g>
              <polygon points={hexPoints(MAP_FACE_R)} className="cmp-map-veil" />
              <polygon points={hexPoints(MAP_FACE_R - 3.2)} className="cmp-map-field" />
            </g>
          )
        })}
        <g className="cmp-map-river" aria-hidden="true">
          <path d={riverPath()} className="cmp-river-bank" />
          <path d={riverPath()} className="cmp-river-water" />
        </g>
        <path d={lane} className="cmp-map-road" aria-hidden="true" />
        {/* Plan item 373: the route's dots run bright up to the open stop and dim after it. */}
        <g className="cmp-map-lane" aria-hidden="true">
          {legs.map((leg, j) => (
            <path key={j} d={leg.d} className={j >= here ? 'is-ahead' : undefined} />
          ))}
        </g>
        <g className="cmp-map-trail" aria-hidden="true">
          {legs.map((leg, j) => (leg.walked ? <path key={j} d={leg.d} data-leg={j} pathLength={1} /> : null))}
        </g>
        <g className="cmp-map-legflags" aria-hidden="true">
          {legs.map((leg, j) =>
            leg.walked ? (
              <g
                key={j}
                data-flag-leg={j}
                data-new={celebrate === chapters[j]!.id && phase === 'walk' ? 'true' : undefined}
                style={{ '--step': `${Math.round(600 / legFlags(leg).length)}ms` } as CSSProperties}
              >
                {legFlags(leg).map((f, k) => (
                  <path
                    key={k}
                    d={`M${(f.x - 2.8).toFixed(1)} ${(f.y + 0.6).toFixed(1)} H${(f.x + 2.8).toFixed(1)} L${f.x.toFixed(1)} ${(f.y + 6).toFixed(1)} Z`}
                    className={`cmp-flag cmp-flag-${k % 3} cmp-legflag`}
                    style={{ '--k': k } as CSSProperties}
                  />
                ))}
              </g>
            ) : null,
          )}
        </g>
        {route && (
          <g className="cmp-map-route" data-to={chapters[target]!.id} key={`route-${chapters[target]!.id}`} aria-hidden="true">
            <mask id="cmp-route-reveal" maskUnits="userSpaceOnUse" x={-160} y={-150} width={320} height={296 + extra}>
              <path d={route} pathLength={1} className="cmp-route-reveal" />
            </mask>
            <path d={route} className="cmp-route-ink" mask="url(#cmp-route-reveal)" />
          </g>
        )}
        {regionIds.map((id) => {
          const c = centre(id)
          const isFree = free.has(id)
          const lm = landmarkAt(id)
          const post = postAt(id)
          const showPost = !isFree && id !== herHome
          return (
            <g key={id} className={`cmp-map-dress ${isFree ? 'is-free' : 'is-held'}${flooding.has(id) ? ' is-flooding' : ''}`} data-play={playOf(id)} aria-hidden="true">
              {/* item 885: the glass's shards fall over the neighbouring land, under the landmarks and names */}
              {flooding.has(id) && phase !== 'before' && (
                <g transform={`translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`}>
                  <GlassCrack />
                </g>
              )}
              <g transform={`translate(${lm.x.toFixed(1)} ${lm.y.toFixed(1)}) scale(${LANDMARK_SCALE})`} className="cmp-landmark" data-landmark={LANDMARKS[id]!.kind}>
                <Landmark kind={LANDMARKS[id]!.kind} />
              </g>
              {(showPost || isFree) && (
                <g transform={`translate(${post.x.toFixed(1)} ${post.y.toFixed(1)})`} data-building={isFree ? 'stall' : 'outlet'}>
                  {isFree ? <Stall /> : <Outlet />}
                </g>
              )}
              {/* item 553: over a two-line name the tape or bunting hangs 3 units higher (its placards touched the name's caps) */}
              <g transform={`translate(${c.x.toFixed(1)} ${(c.y - (nameLines(id).length > 1 ? 3 : 0)).toFixed(1)})`}>{isFree ? <Bunting /> : <HollowellTape />}</g>
              {/* item 830: the seal goes under the name, so the name reads through the moment */}
              {flooding.has(id) && phase !== 'before' && <FloodSeal x={c.x} y={c.y} />}
              {/* Plan item 47: a two-word name goes on two lines, so it stays inside its own hex. */}
              <text x={c.x.toFixed(1)} y={(c.y + nameBaseline(id)).toFixed(1)} className="cmp-map-name">
                {nameLines(id).length > 1
                  ? nameLines(id).map((word, i) => (
                      <tspan key={word} x={c.x.toFixed(1)} dy={i === 0 ? 0 : 11}>
                        {word}
                      </tspan>
                    ))
                  : nameLines(id)[0]}
              </text>
            </g>
          )
        })}
        {!free.has('kingsmarket') && (
          <g transform={`translate(${centre('kingsmarket').x.toFixed(1)} ${centre('kingsmarket').y.toFixed(1)})`}>
            <HollowellTower />
          </g>
        )}
        {chapters.map((chapter, i) => {
          const p = pins[i]!
          const done = completed.includes(chapter.id)
          const state = done ? 'done' : i === here ? 'current' : 'ahead'
          return (
            <g
              key={chapter.id}
              className={`cmp-pin cmp-pin-${state}${picked === chapter.id ? ' is-picked' : ''}${lit === chapter.id ? ' is-linked' : ''}`}
              data-chapter={chapter.id}
              transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}
              onClick={() => (onPick ? onPick(chapter) : onStart(chapter))}
              onPointerEnter={onPoint ? () => onPoint(chapter.id) : undefined}
              onPointerLeave={onPoint ? () => onPoint(null) : undefined}
              aria-hidden="true"
            >
              {/* Plan item 386: a 44 px+ hit target round the stop on a phone (the disc draws about 24 px). */}
              <circle r={hitR} className="cmp-pin-hit" />
              {picked === chapter.id && <circle r={15.5} className="cmp-pin-ring" />}
              {/* Plan item 395: the stop of the chapter pointed at in the rail (or this stop under the pointer). */}
              {lit === chapter.id && picked !== chapter.id && <circle r={15.5} className="cmp-pin-ring cmp-pin-link" />}
              {state === 'current' && <circle r={15} className="cmp-pin-pulse" />}
              <circle r={11} className="cmp-pin-disc" />
              <text y={4} className="cmp-pin-n">
                {i + 1}
              </text>
            </g>
          )
        })}
        {/* Plan item 830: the chapter's pennant is planted on the map at its stop (the chapter pointed at or chosen, else
            Cath's), dyed the chapter's colour: it was a banner in the empty column beside the atlas. */}
        {(() => {
          const at = lit ? chapters.findIndex((c) => c.id === lit) : here
          if (at < 0 || allDone) return null
          const p = pins[at]!
          return (
            <g className="cmp-map-pennant" data-pennant={chapters[at]!.id} data-n={at + 1} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} aria-hidden="true">
              <path d={`M${PENNANT.poleX} -10 V${PENNANT.top}`} className="cmp-pennant-pole" />
              <circle cx={PENNANT.poleX} cy={PENNANT.top - 0.4} r={1.3} className="cmp-pennant-knob" />
              <g className="cmp-pennant-fly">
                <path
                  d={`M${PENNANT.poleX + 0.5} ${PENNANT.top + 0.6} H${PENNANT.poleX + PENNANT.flagW} L${PENNANT.poleX + PENNANT.flagW - 3.6} ${PENNANT.top + 0.6 + PENNANT.flagH / 2 - 0.3} L${PENNANT.poleX + PENNANT.flagW} ${PENNANT.top + PENNANT.flagH - 0.6} H${PENNANT.poleX + 0.5} Z`}
                  className="cmp-pennant-flag"
                />
                <path d={`M${PENNANT.poleX + 0.5} ${PENNANT.top + 2.2} H${PENNANT.poleX + PENNANT.flagW - 1.2} M${PENNANT.poleX + 0.5} ${PENNANT.top + PENNANT.flagH - 2.2} H${PENNANT.poleX + PENNANT.flagW - 1.2}`} className="cmp-pennant-hem" />
              </g>
            </g>
          )
        })()}
        {/* Positioned by CSS transform (custom properties, set without a style attribute) so a walk between
            pins can transition. */}
        <g
          className="cmp-map-cath"
          data-at={herChapter.id}
          ref={(el) => {
            // Plan item 49: her box comes from the map layout, whose unit test keeps it clear of every name.
            const box = cathBox(herPin)
            el?.style.setProperty('--cx', `${box.x0.toFixed(1)}px`)
            el?.style.setProperty('--cy', `${box.y0.toFixed(1)}px`)
          }}
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: cath }}
        />
      </svg>
      {host && <div className="cmp-map-host">{host}</div>}
      {overlay}
      {celebrate && (phase === 'walk' || phase === 'done') && !allDone && (
        <figcaption className="cmp-map-next" role="status">
          <span className="cmp-map-next-kicker">Next stop</span> Chapter {here + 1}: {herChapter.title}
        </figcaption>
      )}
    </figure>
  )
}
