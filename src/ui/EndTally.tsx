import type { CSSProperties } from 'react'
import type { EndSummary } from './endSummary'
import { plural } from '../content/plural'

// Plan item 929: the closing night's chalkboard. The stall's slate tallies Public Trust and Lost Land round by
// round, one chalked row every 80 ms: five-bar gates for each track (Trust in sea chalk, the land Hollowell took in
// clay), the figure beside them, and the losing line for land in the header. Replaces item 8's line chart.
const MARK = 5 // px between strokes
const GATE = 4 // px between gates of five

function Tally({ n, kind }: { n: number; kind: 'trust' | 'land' }) {
  const gates = Math.floor(n / 5)
  const rest = n % 5
  const w = Math.max(1, gates * (4 * MARK + GATE + 2) + rest * MARK)
  const strokes: JSX.Element[] = []
  let x = 2
  for (let g = 0; g < gates; g++) {
    for (let i = 0; i < 4; i++) strokes.push(<line key={`${g}-${i}`} x1={x + i * MARK} x2={x + i * MARK + 0.6} y1={2} y2={14} />)
    strokes.push(<line key={`${g}-x`} className="tally-gate" x1={x - 2} x2={x + 3 * MARK + 2} y1={12} y2={4} />)
    x += 4 * MARK + GATE + 2
  }
  for (let i = 0; i < rest; i++) strokes.push(<line key={`r${i}`} x1={x + i * MARK} x2={x + i * MARK + 0.6} y1={2} y2={14} />)
  return (
    <svg className={`tally-marks is-${kind}`} width={w + 4} height={16} viewBox={`0 0 ${w + 4} 16`} aria-hidden="true">
      {strokes}
    </svg>
  )
}

export default function EndTally({ summary }: { summary: EndSummary }) {
  const { rounds, lostLandLimit, trustStart } = summary
  const played = rounds.filter((r) => r.round > 0)
  const last = played[played.length - 1]
  const label = last
    ? `Public Trust went from ${trustStart} to ${last.trust}; the corporations took ${last.lostLand} of ${lostLandLimit} land over ${plural(last.round, 'round')}.`
    : 'No rounds were played.'
  return (
    <figure className="end-tally" aria-label={label} data-rows={played.length}>
      <figcaption>
        <span className="end-tally-key is-trust">Trust</span>
        <span className="end-tally-key is-land">
          Land lost <small>/{lostLandLimit}</small>
        </span>
      </figcaption>
      <ol aria-hidden="true">
        {played.map((r, i) => (
          <li
            key={r.round}
            className={`end-tally-row${r === last ? ' is-last' : ''}${r.lostLand >= lostLandLimit ? ' is-over' : ''}`}
            data-tally-row={r.round}
            style={{ '--i': i } as CSSProperties}
          >
            <b className="end-tally-round">{r.round}</b>
            <span className="end-tally-cell is-trust">
              <Tally n={r.trust} kind="trust" />
              <em>{r.trust}</em>
            </span>
            <span className="end-tally-cell is-land">
              <Tally n={r.lostLand} kind="land" />
              <em>{r.lostLand}</em>
            </span>
          </li>
        ))}
      </ol>
    </figure>
  )
}
