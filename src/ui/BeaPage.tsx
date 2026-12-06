import { useMemo, useRef } from 'react'
import type { GameState, RegionId } from '../engine/types'
import { REGIONS } from '../content/map'
import { beaGoods, beaPage } from './beaPage'

// Plan item 889: Bea's crayon page at the foot of the ledger (it replaces item 287's wireframe stall). A Trust line and
// a Land line with a point per round's end, a star stamp on the round a region was liberated, her stall gaining goods
// as the producers' Stalls fill the map, and her caption for the newest round. Each segment, point and stamp is its own
// element keyed by round, so only a round's new strokes draw on (600 ms; a fade under reduced motion).

const W = 200
const H = 80
const X0 = 8
const X1 = 192
const Y0 = 16
const Y1 = 70

const LAND_TOKEN: Partial<Record<RegionId, string>> = {
  shingleBay: 'shingle',
  brindleHills: 'brindle',
}
const landColour = (r: RegionId) =>
  r in REGIONS && ['kingsmarket', 'highmoor', 'saltmarsh', 'rivermead', 'shingleBay', 'oakvale', 'brindleHills'].includes(r) ? `var(--land-${LAND_TOKEN[r] ?? r})` : 'var(--wheat)'
const STAR = 'M0 -5l1.5 3.3 3.6.4-2.7 2.4.8 3.6L0 2.9l-3.2 1.8.8-3.6-2.7-2.4 3.6-.4z'

export default function BeaPage({ state, seed }: { state: GameState; seed: number }) {
  const latest = useRef(state)
  latest.current = state
  // Replayed once a round (and when the game ends or a new one starts), never once a move.
  const model = useMemo(
    () => beaPage(latest.current, seed),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the replay keys on the round, not on every move's state
    [seed, state.config, state.round, state.result],
  )
  const x = (round: number) => X0 + (round / Math.max(1, model.rounds)) * (X1 - X0)
  // the axis starts a little under the lowest reading, so a round's slip shows as a slope, not a flat line at the top
  const floor = Math.max(0, Math.min(...model.points.map((p) => Math.min(p.trust, p.land))) - 4)
  const y = (v: number) => Y1 - ((Math.max(0, v) - floor) / Math.max(1, model.top - floor)) * (Y1 - Y0)
  const lines = [
    {
      key: 'trust',
      label: 'Trust',
      value: (p: (typeof model.points)[number]) => p.trust,
    },
    {
      key: 'land',
      label: 'Land',
      value: (p: (typeof model.points)[number]) => p.land,
    },
  ] as const
  const last = model.points.at(-1)!
  const goods = beaGoods(state)
  return (
    <figure className="bea-page" data-bea-page="" data-rounds={model.points.length - 1}>
      <div className="bea-page-art">
        <svg className="bea-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Bea's chart: Trust ${last.trust}, Land ${last.land}, after ${model.points.length - 1} rounds`}>
          {/* the crayon axis and a tick per round still to play */}
          <path className="bea-axis" d={`M${X0 - 2} ${Y1 + 2}H${X1 + 2}M${X0 - 2} ${Y1 + 2}V${Y0 - 6}`} />
          {Array.from({ length: model.rounds }, (_, i) => (
            <path key={i} className="bea-tick" d={`M${x(i + 1)} ${Y1}v4`} />
          ))}
          {lines.map((l) => (
            <g key={l.key} className="bea-line" data-line={l.key}>
              {model.points.slice(1).map((p, i) => (
                <path key={p.round} className="bea-seg" pathLength={1} d={`M${x(model.points[i]!.round)} ${y(l.value(model.points[i]!))}L${x(p.round)} ${y(l.value(p))}`} />
              ))}
              {model.points.map((p) => (
                <circle key={p.round} className="bea-dot" data-round={p.round} cx={x(p.round)} cy={y(l.value(p))} r={2.4} />
              ))}
            </g>
          ))}
          {model.stamps.map((s) => (
            <g key={s.region} className="bea-stamp" data-region={s.region} transform={`translate(${x(s.round)} 7) rotate(${((s.round * 37) % 24) - 12}) scale(1.3)`}>
              <title>{`${REGIONS[s.region]?.name ?? s.region} liberated, round ${s.round}`}</title>
              <path d={STAR} style={{ fill: landColour(s.region) }} />
            </g>
          ))}
        </svg>
      </div>
      <div className="bea-foot">
        <svg className="bea-stall" viewBox="0 0 64 60" aria-label={`Bea's stall: ${goods} goods`} role="img" data-goods={goods}>
          <path className="bea-awning" d="M6 14h52l-4-9H10zM6 14q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0" />
          <path d="M10 15v40M54 15v40M3 55h58M12 40h40v15" />
          {Array.from({ length: goods }, (_, i) => (
            <circle key={i} className="bea-good" data-good={i} cx={17 + (i % 3) * 15} cy={i < 3 ? 34 : 25} r={5} />
          ))}
        </svg>
        <div className="bea-words">
          {/* the lines' key, in type (the chart's own text would shrink with it in a short rail) */}
          <p className="bea-key">
            {lines.map((l) => (
              <span key={l.key} className="bea-end" data-line={l.key}>
                {l.value(last)} {l.label}
              </span>
            ))}
          </p>
          <figcaption className="bea-caption" key={model.caption}>
            {model.caption}
          </figcaption>
        </div>
      </div>
    </figure>
  )
}
