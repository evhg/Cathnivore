import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Map, { boardFrame, GAP_SCALE, HEX_R, hexCenter, hexPoints } from './Map'
import { nextChapterBeat, titleBoardState, titleLine } from './titleBoard'
import { attractOn, startTitleBeats, useTitleBeat } from './titleBeat'
import type { RegionId } from '../engine/types'
import { BeasDrawing, CoinPile, JamJar, ProduceCrates } from './TableProps'
import { lightForHour } from './tableLight'
import { loadCampaign } from '../platform/storage'
import { loadSettings } from '../platform/settings'
import type { GameState } from '../engine/types'
import CathArt from './CathArt'
import { SCREEN_POSE } from '../../shared/cath/screenposes'
import type { CathExpression } from '../../shared/cath/cath'
import DailyRitual from './DailyRitual'
import { dailyRitual } from '../content/dailyRitual'
import { dailyRecord } from '../content/daily'

// The title screen's illustration: the real board (plan item 60), purely decorative (aria-hidden); every
// animation is CSS so reduced motion stills it.

/**
 * Plan item 60: the title opens on the real table. The game's own board (Map.tsx, read-only) on the market cloth,
 * laid from the player's campaign (titleBoard.ts), with Cath standing beside it, never over a hex.
 */
export default function TitleArt({ first = false }: { first?: boolean }) {
  const completed = useMemo(() => loadCampaign().completed, [])
  const state = useMemo(() => titleBoardState(completed), [completed])
  const light = useMemo(() => lightForHour(new Date().getHours()), [])
  // Plan item 133: her line and face follow the Daily streak once there is one (kept, broken, the first ever).
  const ritual = useMemo(() => dailyRitual(new Date(), dailyRecord()), [])
  const expression = useMenuExpression(ritual.expression)
  // Plan item 503: the board previews the next chapter (a beat about every 10 s; a still highlight under reduced motion).
  // Plan item 938: a first visit holds the beat: her line points at Campaign instead.
  const beat = useMemo(() => (first ? null : nextChapterBeat(completed)), [completed, first])
  const still = useMemo(isStill, [])
  useEffect(() => {
    if (!beat || still || !attractOn(window.location.search, navigator.webdriver === true)) return
    return startTitleBeats(beat.region, new URLSearchParams(window.location.search).has('attract'))
  }, [beat, still])
  const line = first ? FIRST_LINE : (ritual.line ?? titleLine(completed))
  // Plan item 671: on a phone the board keeps its names, as short plates (the full ones ran together).
  const small = useNarrow()
  // Item 760: a phone's first visit draws the board as its picture, with only the vans and the beat live over it.
  const picture = useMemo(() => boardPicture(completed), [completed])
  const movers = (
    <>
      <TitleMovers held={Object.values(state.regions).some((r) => !r.liberated)} />
      {beat && <TitleBeatTile region={beat.region} still={still} />}
    </>
  )
  return (
    <div className="title-art title-table" aria-hidden="true" data-free={Object.values(state.regions).filter((r) => r.liberated).length}>
      {/* Plan item 453: the stall's striped awning over her on a tall phone (it unrolls in the day's opening). */}
      <svg className="title-awning" viewBox="0 0 390 30" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="title-awning-roll" d="M0 0H390V6H0z" />
        {Array.from({ length: 13 }, (_, i) => (
          <path key={i} className={`title-awning-stripe s${i % 2}`} d={`M${i * 30} 5H${i * 30 + 30}V20Q${i * 30 + 15} 32 ${i * 30} 20z`} />
        ))}
      </svg>
      <TitleCath line={line} beatLine={beat?.line} expression={expression} first={first} />
      <div className="title-board" data-light={light}>
        {/* Bea is at the market too: her drawing of her mum, pinned to the cloth's corner. */}
        <div className="title-bea">
          <BeasDrawing />
        </div>
        <div className="title-map-wrap">
          {/* Plan item 98: the vans drive under the region name plates (one sat on Kingsmarket's in early frames). */}
          {picture ? (
            <TitleBoardPicture state={state}>{movers}</TitleBoardPicture>
          ) : (
            <Map state={state} centreLow={small} underNames={movers} />
          )}
        </div>
      </div>
      {/* Plan item 133: on a phone the Daily's receipt is pinned to the table's lip in front of her (outside her
          box, whose fade-in makes a stacking context under the tabletop). */}
      <DailyRitual compact />
      {/* Plan item 75: the market table's near edge, in front of Cath (hiding her waist) and under the board. */}
      {/* Plan item 86: bunting strung across the market at D, from the menu board's side to the cloth's. */}
      <svg className="title-bunting" viewBox="0 0 1440 70" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id="title-lantern-halo">
            <stop className="title-lantern-halo-in" offset="0" />
            <stop className="title-lantern-halo-out" offset="1" />
          </radialGradient>
        </defs>
        <path className="title-bunting-rope" d={BUNTING_ROPE} />
        {BUNTING_FLAGS.map((f, i) => (
          <path key={i} className={`title-bunting-flag f${i % 4}`} d={f} />
        ))}
        {/* Plan item 206: paper lanterns on the rope, unlit by day, lit (and flickering, motion allowing) at evening. */}
        {BUNTING_LANTERNS.map((l, i) => (
          <g key={`l${i}`} className="title-lantern" transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)})`}>
            <circle className="title-lantern-glow" cx="0" cy="14" r="20" fill="url(#title-lantern-halo)" />
            <path className="title-lantern-cord" d="M0 0V5" />
            <rect className="title-lantern-cap" x="-3" y="4" width="6" height="2.5" rx="1" />
            <ellipse className="title-lantern-body" cx="0" cy="14" rx="7.5" ry="8.5" />
            <path className="title-lantern-rib" d="M0 5.5V22.5M-4 6.6Q-6.5 14 -4 21.4M4 6.6Q6.5 14 4 21.4" />
            <rect className="title-lantern-cap" x="-3" y="21.5" width="6" height="2.5" rx="1" />
          </g>
        ))}
      </svg>
      <div className="title-table-front">
        <DailyRitual />
        {/* Plan item 86: the table is dressed like a real stall: crates by the menu board, jam and coins by Cath. */}
        <div className="title-table-props">
          <span className="title-prop title-prop-crates">
            <ProduceCrates />
          </span>
          <span className="title-prop title-prop-jam">
            <JamJar />
          </span>
          <span className="title-prop title-prop-coins">
            <CoinPile />
          </span>
        </div>
      </div>
    </div>
  )
}

/** Plan item 938: her line on a first visit; TitlePointer draws its tail to the Campaign sign. */
export const FIRST_LINE = 'New here, love? Start on the sign. Chapter 1 shows you every move as we play.'

/** Plan item 503: Cath beside the table; while a beat plays she points at it and says where Campaign goes next. */
function TitleCath({ line, beatLine, expression, first }: { line: string; beatLine?: string; expression: CathExpression; first: boolean }) {
  const beat = useTitleBeat()
  const on = beat !== null && beatLine !== undefined
  return (
    <div className="title-cath" data-expression={on ? 'delighted' : expression} data-beat={on || undefined}>
      <p className="title-cath-line" key={on ? `b${beat.n}` : 'rest'} data-first={first || undefined}>
        {on ? beatLine : line}
      </p>
      <CathArt framing="half" expression={on ? 'delighted' : expression} pose={on ? 'point' : SCREEN_POSE['cathnivore:title']} animate />
    </div>
  )
}

/**
 * Plan item 503: the beat on the board, drawn over the tiles in the board's own viewBox: the region flips from
 * Hollowell's orange to the co-op's green (item 127's moment), holds and eases back. Under reduced motion the
 * region keeps a still green ring instead, and nothing moves.
 */
function TitleBeatTile({ region, still }: { region: RegionId; still: boolean }) {
  const beat = useTitleBeat()
  const { x, y } = hexCenter(region)
  if (still) {
    return (
      <g className="title-beat is-still" data-attract-still={region} pointerEvents="none">
        <polygon className="title-beat-edge" points={hexPoints(x, y, HEX_R * GAP_SCALE * 0.94)} />
      </g>
    )
  }
  if (!beat || beat.region !== region) return null
  return (
    <g className="title-beat" key={beat.n} data-attract-beat={region} pointerEvents="none">
      <polygon className="title-beat-wash" points={hexPoints(x, y, HEX_R * GAP_SCALE)} />
      <polygon className="lib-flip" points={hexPoints(x, y, HEX_R * GAP_SCALE)} />
      <g className="title-beat-bunting">
        <g className="lib-bunting">
          <path d={`M${x - HEX_R * 0.62} ${y - HEX_R * 0.32} Q${x} ${y - HEX_R * 0.12} ${x + HEX_R * 0.62} ${y - HEX_R * 0.32}`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
          {Array.from({ length: 7 }, (_, i) => {
            const t = (i + 0.5) / 7
            const bx = x - HEX_R * 0.62 + t * HEX_R * 1.24
            const by = y - HEX_R * 0.32 + 4 * t * (1 - t) * HEX_R * 0.2
            return <path key={i} d={`M${bx - 6} ${by} L${bx + 6} ${by} L${bx} ${by + 12} Z`} className={`title-beat-flag f${i % 3}`} />
          })}
        </g>
      </g>
      <circle className="lib-ring" cx={x} cy={y} r={HEX_R * 0.5} fill="none" stroke="var(--wheat-hi, #e8c35a)" strokeWidth={4} />
      <polygon className="title-beat-edge" points={hexPoints(x, y, HEX_R * GAP_SCALE * 0.94)} />
    </g>
  )
}

/** Plan item 86: two drapes of bunting across a 1440-wide frame, a pennant every 48 units along each. */
const BUNTING_ROPE = 'M0 8 Q360 58 720 10 Q1080 58 1440 8'
const BUNTING_FLAGS = (() => {
  const at = (x: number) => {
    const local = x < 720 ? x / 720 : (x - 720) / 720
    const ox = x < 720 ? 0 : 720
    // the quadratic's y at parameter t (endpoints 8/10 near enough, control 58)
    const t = local
    const y = (1 - t) * (1 - t) * 8 + 2 * (1 - t) * t * 58 + t * t * 10
    return { x: ox + local * 720, y }
  }
  const flags: string[] = []
  for (let x = 24; x < 1440; x += 48) {
    const a = at(x - 13)
    const b = at(x + 13)
    const tip = at(x)
    flags.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)} L${tip.x.toFixed(1)} ${(tip.y + 26).toFixed(1)} Z`)
  }
  return flags
})()
/** Plan item 206: a lantern on the rope between every fourth pair of pennants. */
const BUNTING_LANTERNS = (() => {
  const out: { x: number; y: number }[] = []
  for (let x = 96; x < 1440; x += 192) {
    const ox = x < 720 ? 0 : 720
    const t = (x - ox) / 720
    out.push({ x, y: (1 - t) * (1 - t) * 8 + 2 * (1 - t) * t * 58 + t * t * 10 })
  }
  return out
})()

/** A vertex of Kingsmarket's hex (pointy-top, i = 0 at the top, clockwise), `k` hex radii out from the centre. */
function vertex(i: number, k = 1): string {
  const a = ((-90 + 60 * i) * Math.PI) / 180
  return `${(Math.cos(a) * HEX_R * k).toFixed(1)},${(Math.sin(a) * HEX_R * k).toFixed(1)}`
}
/** The ring road round the capital, and a run in from the board's edge, half round it and out again. */
const RING_ROAD = `M ${[0, 1, 2, 3, 4, 5].map((i) => vertex(i)).join(' L ')} Z`
const THROUGH_ROAD = `M ${vertex(1, 2)} L ${vertex(1)} L ${vertex(2)} L ${vertex(3)} L ${vertex(4)} L ${vertex(4, 2)} L ${vertex(4)} L ${vertex(5)} L ${vertex(0)} L ${vertex(1)} Z`

/** Reduced motion (the OS setting or the game's own Animations toggle) parks the vans and stills the cloth. */
function isStill(): boolean {
  if (typeof window === 'undefined') return true
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('no-animations')
}

/**
 * Plan item 71: the table lives. Hollowell's vans drive the roads between the regions (while any is held); once
 * Marrow is free, the producers' carts take the roads instead. Drawn over the board in its own viewBox.
 */
function TitleMovers({ held }: { held: boolean }) {
  const still = useMemo(isStill, [])
  const runs: Array<{ path: string; dur: string; begin: string; park: string }> = [
    { path: RING_ROAD, dur: '22s', begin: '0s', park: vertex(5) },
    { path: THROUGH_ROAD, dur: '30s', begin: '-9s', park: vertex(2) },
  ]
  return (
    <g className={`title-movers ${held ? 'is-held' : 'is-free'}`} aria-hidden="true" data-still={still || undefined}>
      {runs.map((r, i) => (
        <g key={i} className="title-van" transform={still ? `translate(${r.park})` : undefined}>
          <g transform="translate(-9 -6)">
            <rect className="van-body" x="0" y="1" width="13" height="9" rx="1.5" />
            <path className="van-cab" d="M13 3h3.2l2.3 3v4H13z" />
            <rect className="van-window" x="14" y="4" width="2.4" height="2.2" rx="0.4" />
            <circle className="van-wheel" cx="4" cy="10.5" r="1.9" />
            <circle className="van-wheel" cx="14.5" cy="10.5" r="1.9" />
          </g>
          {!still && <animateMotion dur={r.dur} begin={r.begin} repeatCount="indefinite" rotate="auto" path={r.path} />}
        </g>
      ))}
    </g>
  )
}

/**
 * Item 760 (gate 7): the title's live board is 1,950 nodes, and on a phone its style, layout and paint were the page's
 * first long task and held its first paint behind the entry script. On a phone (480 px or less: the 280 px board whose
 * idle life holds still there anyway), on a fresh save in the light theme with the default board, the board is
 * `public/title-board/` (shot from this same board by `scripts/title-board-pic.mjs`, checked for staleness by
 * tests/keyart-fresh.test.ts): the tiles under, the name plates over, the vans and the beat live between them, as
 * on the live board (item 98). Anything else (progress, dark, patterns, a tablet) draws the live board, as does `?liveboard`
 * (the specs that read the board's own parts). With index.html's shell and the pictures' preload, Lighthouse mobile
 * read 89/89/89 here (FCP 1.9 s, LCP 2.8 s; 80/81 before).
 */
function boardPicture(completed: readonly string[]): boolean {
  if (typeof window === 'undefined' || completed.length > 0) return false
  if (new URLSearchParams(window.location.search).has('liveboard')) return false
  const settings = loadSettings()
  if (settings.colourBlindPatterns || settings.theme === 'dark') return false
  if (settings.theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) return false
  return window.matchMedia?.('(max-width: 480px)').matches === true
}

// Under the site build the game is served from /cathnivore/ (CATHNIVORE_BASE): the pictures sit under the base too.
const BOARD_PICTURE = `${import.meta.env.BASE_URL}title-board/board`

function TitleBoardPicture({ state, children }: { state: GameState; children: ReactNode }) {
  const frame = boardFrame(state)
  const src = (layer: string, x: number) => `${BOARD_PICTURE}${layer}@${x}x.webp`
  return (
    <div className="title-board-pic" data-board-pic="">
      <img className="map title-board-pic-img" src={src('', 3)} srcSet={`${src('', 2)} 2x, ${src('', 3)} 3x`} width={500} height={476} alt="" />
      <svg className="map title-board-pic-live" viewBox={frame.viewBox} aria-hidden="true" focusable="false">
        <g transform={frame.transform}>{children}</g>
      </svg>
      <img className="map title-board-pic-img title-board-pic-names" src={src('-names', 3)} srcSet={`${src('-names', 2)} 2x, ${src('-names', 3)} 3x`} width={500} height={476} alt="" />
    </div>
  )
}

/** Plan item 671: the phone title's layout (the CSS's own 760 px break), following a resize or rotation. Item 954: it
 *  sets Kingsmarket's plate low in its hex (`centreLow`), so every region keeps its full name on the small board. */
function useNarrow(): boolean {
  const query = '(max-width: 760px)'
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(query).matches === true)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const on = () => setNarrow(mq.matches)
    on()
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return narrow
}

/** Plan item 71: Cath reacts to the menu entry under the pointer or the keyboard focus. */
const MENU_FACES: Array<[RegExp, CathExpression]> = [
  [/^campaign/i, 'determined'],
  [/^quick game/i, 'delighted'],
  [/^daily/i, 'wink'],
  [/^credits/i, 'delighted'],
]
function useMenuExpression(rest: CathExpression = 'smirk'): CathExpression {
  const [face, setFace] = useState<CathExpression>(rest)
  useEffect(() => {
    const pick = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.('.title-menu button, .title-menu a')
      if (!el) return setFace(rest)
      const text = (el.textContent ?? '').trim()
      setFace(MENU_FACES.find(([re]) => re.test(text))?.[1] ?? rest)
    }
    const leave = (e: Event) => {
      if (!(e as FocusEvent).relatedTarget || !(e.target as Element).closest?.('.title-menu')) setFace(rest)
    }
    document.addEventListener('pointerover', pick)
    document.addEventListener('focusin', pick)
    document.addEventListener('focusout', leave)
    return () => {
      document.removeEventListener('pointerover', pick)
      document.removeEventListener('focusin', pick)
      document.removeEventListener('focusout', leave)
    }
  }, [rest])
  return face
}
