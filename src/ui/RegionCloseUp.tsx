import { useEffect, useId, useRef } from 'react'
import { REGIONS, regionType } from '../content/map'
import { PRODUCERS } from '../content/producers'
import type { GameState, ProducerId, RegionId, RegionType } from '../engine/types'
import { Buyout, Doubt, GAP_SCALE, GripProps, ProducerMini, GroundArt, HEX_R, Outlet, REGION_FILL, TerrainArt, hexPoints } from './Map'
import { Landmark } from './Landmark'
import { BOARD_LANDMARKS } from './landmarkSpot'
import RegionFolk from './RegionFolk'
import RegionGroundArt from './RegionGroundArt'
import { regionFolk } from './regionFolk'
import { regionGround } from './regionGround'
import { atTheEdge, gripStage, regionControl, squeezeReading } from './grip'
import type { PieceRect } from './pieceLayout'
import { useSheetDismiss } from './useSheetDismiss'

/** Plan item 417: the row Hollowell's pieces stand in (tile units), which the ground's stalls and sign keep clear of;
 *  plan item 925: and the landmark's plot above it. */
const PIECE_ROW: PieceRect[] = [
  { kind: 'badge', x0: -60, y0: 22, x1: 60, y1: 50 },
  { kind: 'badge', x0: -30, y0: -62, x1: 30, y1: 4 },
]
/** Plan item 925: where the producers' stalls stand on the focus hex (tile units, centre of the piece's foot): either
 *  side of the landmark, then above them. A piece spans about 22 units above its spot and 16 below. */
const STALL_SPOTS = [
  { x: -54, y: -6 },
  { x: 54, y: -6 },
  { x: -42, y: -52 },
  { x: 42, y: -52 },
]
const STALL_SCALE = 0.95
/** The boxes they take, which the shoppers keep clear of. */
const STALL_RECTS: PieceRect[] = STALL_SPOTS.map((p) => ({ kind: 'badge', x0: p.x - 14, y0: p.y - 24, x1: p.x + 14, y1: p.y + 17 }))
/** Plan item 925: the hex's own width (pointy-top) and height in tile units, plus a margin for its ink. */
const HALF_W = HEX_R * GAP_SCALE * (Math.sqrt(3) / 2) + 3
const HALF_H = HEX_R * GAP_SCALE + 3


const TYPE_NAME: Record<RegionType, string> = { capital: 'The capital', pasture: 'Pasture', crop: 'Cropland', coast: 'Coast' }

/**
 * Plan item 109: on a phone, a region up close. Its hex at 300 px or more with its own ground, its pieces at
 * 32 px or more with their counts, and what is on it in words: who holds it, Hollowell's pieces and the
 * producers' stalls. Esc, a tap outside, a swipe down or Close returns to the board.
 */
export default function RegionCloseUp({ state, region, onClose, actions = [] }: { state: GameState; region: RegionId; onClose(): void; actions?: Array<{ label: string; play(): void }> }) {
  const sheetRef = useSheetDismiss(onClose, true)
  const overlayRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // Plan item 925: the focus view sits over the board and leaves the hand in reach: the overlay ends where the hand's
  // cards begin, and a press on the hand (or anything else outside it) closes it and goes on to what was pressed.
  useEffect(() => {
    const overlay = overlayRef.current
    const cards = document.querySelector('.game .actions-well .actions')
    const top = cards?.getBoundingClientRect().top
    if (overlay && top && top > window.innerHeight * 0.5) overlay.style.setProperty('--focus-bottom', `${Math.round(window.innerHeight - top)}px`)
    const away = (e: PointerEvent) => {
      if (overlay && e.target instanceof Node && !overlay.contains(e.target)) closeRef.current()
    }
    document.addEventListener('pointerdown', away, true)
    return () => document.removeEventListener('pointerdown', away, true)
  }, [])
  const sq = squeezeReading(state, region)
  const pips = Math.max(sq.damage, sq.defence, 3)
  const uid = useId().replace(/:/g, '')
  const def = REGIONS[region]
  const r = state.regions[region]
  const type = regionType(state, region)
  const stalls = (Object.entries(r.stalls).filter(([, n]) => (n ?? 0) > 0) as [ProducerId, number][]).map(([id, n]) => ({ id, n }))
  // Plan item 417: the close-up's ground shows who holds it, as the board's does.
  const control = regionControl(r)
  const marks = regionGround(region, type, PIECE_ROW, control)
  const holder = r.liberated ? 'Freed: the co-op holds it' : control === 'held' ? 'Held: Hollowell has dug in' : r.outlets + r.buyouts > 0 ? 'Hollowell has its hooks in it' : 'Open ground'
  const pieces: Array<{ key: string; label: string; n: number; art: JSX.Element }> = [
    { key: 'outlet', label: r.outlets === 1 ? 'Outlet' : 'Outlets', n: r.outlets, art: <Outlet /> },
    { key: 'buyout', label: r.buyouts === 1 ? 'Buyout' : 'Buyouts', n: r.buyouts, art: <Buyout /> },
    { key: 'doubt', label: 'Doubt', n: r.doubt, art: <Doubt /> },
  ].filter((p) => p.n > 0)
  let touch: number | null = null
  return (
    <div className="sheet-overlay region-closeup-overlay" ref={overlayRef} onClick={onClose}>
      <div
        className="sheet region-closeup"
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${def.name} up close`}
        data-region={region}
        data-actions={actions.length > 0 || undefined}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => (touch = e.touches[0]?.clientY ?? null)}
        onTouchEnd={(e) => {
          const y = e.changedTouches[0]?.clientY
          if (touch !== null && y !== undefined && y - touch > 70) onClose()
          touch = null
        }}
      >
        <header>
          <div>
            <h2 className="region-closeup-name">{def.name}</h2>
            <p className="region-closeup-kind">{TYPE_NAME[type]} · {holder}</p>
          </div>
          <button onClick={onClose}>Close</button>
        </header>
        <svg className="region-closeup-hex" viewBox={`${-HALF_W} ${-HALF_H} ${HALF_W * 2} ${HALF_H * 2}`} aria-hidden="true">
          <g className="closeup-land" data-control={control}>
            <polygon className="land-layer" points={hexPoints(0, 0, HEX_R * GAP_SCALE)} fill={REGION_FILL[type]} stroke="var(--ink)" strokeWidth={3} />
            <g className="land-layer">
              <GroundArt type={type} id={region} clip={`${uid}-cu`} />
            </g>
            {control === 'held' && <polygon className="held-sheen" points={hexPoints(0, 0, HEX_R * GAP_SCALE * 0.97)} fill="var(--wrap-film)" opacity={0.16} stroke="var(--wrap-shine)" strokeWidth={3} strokeOpacity={0.6} />}
            <RegionGroundArt marks={marks} />
            <g className="terrain-art land-layer">
              <TerrainArt type={type} id={region} />
            </g>
          </g>
          {/* Plan item 925: the region's landmark stands on its plot, as on the board, with Hollowell's boards on it. */}
          <g className="board-landmark-ground" transform="translate(0, -26) scale(2.3)">
            <ellipse className="lm-contact" cx={0.4} cy={11.6} rx={12.8} ry={2.4} />
          </g>
          <g className="region-closeup-landmark" data-landmark={BOARD_LANDMARKS[region]} transform="translate(0, -26) scale(2.3)">
            <Landmark kind={BOARD_LANDMARKS[region]} />
            <GripProps stage={gripStage(r)} edge={atTheEdge(r)} />
          </g>
          <RegionFolk folk={regionFolk(region, [...PIECE_ROW, ...STALL_RECTS.slice(0, stalls.length)], marks, control)} control={control} seed={region.length} />
          {/* Plan item 925: the producers' own stalls standing on the region, as the board draws them. */}
          {stalls.slice(0, STALL_SPOTS.length).map((st, i) => (
            <g key={st.id} className="region-closeup-stall-mini" data-producer={st.id} transform={`translate(${STALL_SPOTS[i]!.x - 13 * STALL_SCALE}, ${STALL_SPOTS[i]!.y})`}>
              <ProducerMini pid={st.id} n={st.n} scale={STALL_SCALE} countR={0} clip={`${uid}-st-${st.id}`} showInitial={false} py={0} />
            </g>
          ))}
          {/* Hollowell's pieces standing on the ground, each about 32 px across on a 320 px hex. */}
          {(() => {
            const row = pieces.flatMap((p) => Array.from({ length: Math.min(p.n, 4) }, (_, i) => ({ key: `${p.key}${i}`, art: p.art })))
            const step = Math.min(26, 126 / Math.max(1, row.length - 1))
            const x0 = -((row.length - 1) * step) / 2
            return row.map((q, i) => (
              <g key={q.key} className="region-closeup-piece" transform={`translate(${x0 + i * step - 11}, 22) scale(1.8)`}>
                {q.art}
              </g>
            ))
          })()}
        </svg>
        <section className="region-closeup-squeeze" data-when={sq.when} data-outcome={sq.outcome} aria-label={`Squeeze in ${def.name}`}>
          <p className="sq-when">{sq.whenText}</p>
          {sq.when !== 'freed' && (
            <>
              <div className="sq-track" aria-hidden="true">
                <span className="sq-side">Hollowell</span>
                <span className="sq-pips sq-damage">
                  {Array.from({ length: pips }, (_, i) => <i key={i} data-on={i < sq.damage || undefined} />)}
                </span>
                <b className="sq-n">{sq.damage}</b>
                <span className="sq-side">Stalls</span>
                <span className="sq-pips sq-defence">
                  {Array.from({ length: pips }, (_, i) => <i key={i} data-on={i < sq.defence || undefined} />)}
                </span>
                <b className="sq-n">{sq.defence}</b>
              </div>
              <p className="sq-what">
                <span className="sr-only">{`Damage ${sq.damage} against ${sq.defence} stalls. `}</span>
                {sq.what}
              </p>
            </>
          )}
        </section>
        <ul className="region-closeup-pieces" aria-label="On this region">
          {pieces.map((p) => (
            <li key={p.key} data-piece={p.key}>
              <svg viewBox="-1 -1 14 16" aria-hidden="true">{p.art}</svg>
              <span>
                <b>{p.n}</b> {p.label}
              </span>
            </li>
          ))}
          {stalls.map((s) => (
            <li key={s.id} data-piece="stall">
              <span className="region-closeup-stall" aria-hidden="true">{PRODUCERS[s.id].name.slice(0, 1)}</span>
              <span>
                <b>{s.n}</b> {s.n === 1 ? 'stall' : 'stalls'} of {PRODUCERS[s.id].name}
              </span>
            </li>
          ))}
          {r.lostLand > 0 && (
            <li data-piece="lost">
              <span className="region-closeup-lost" aria-hidden="true">×</span>
              <span>
                <b>{r.lostLand}</b> Lost Land
              </span>
            </li>
          )}
          {pieces.length + stalls.length === 0 && r.lostLand === 0 && <li className="region-closeup-empty">Nothing on it yet.</li>}
        </ul>
        {actions.length > 0 && (
          <section className="region-closeup-actions" aria-label={`What you can do in ${def.name}`}>
            <h3>This turn, here</h3>
            {actions.map((a) => (
              <button key={a.label} className="region-closeup-action" onClick={a.play}>
                {a.label}
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
