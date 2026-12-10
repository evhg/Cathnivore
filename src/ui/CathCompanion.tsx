import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react'
import type { CathExpression, CathPoseId } from '../../shared/cath/cath'
import CathArt from './CathArt'

// ROADMAP "Cath in Cathnivore, as guide and narrator": a companion on the game screen who reacts to what
// just happened with an expression and a short line from `cathCompanionLines.ts`. Purely presentational —
// Game.tsx decides which reaction is current.
//
// AAA UI M4 (aaa-ui-specs.md "cathnivore" 4.9 "Cath's aside"): a 48px wheat-ringed cameo beside a torn
// paper strip in her voice. A new line slides in from the left and the cameo gives a small nod; the nod
// alternates between two identical keyframe names so it replays without remounting her portrait.
export default function CathCompanion({ expression, line }: { expression: CathExpression; line: string }) {
  const lastLine = useRef(line)
  const nods = useRef(0)
  if (lastLine.current !== line) {
    lastLine.current = line
    nods.current += 1
  }
  const nod = nods.current === 0 ? '' : nods.current % 2 ? ' nod-a' : ' nod-b'
  return (
    <section className="cath-companion" data-expression={expression} aria-live="polite">
      <span className={`cath-frame cameo${nod}`}>
        <CathArt framing="bust" expression={expression} animate width={56} height={56} title="Cath" />
      </span>
      {/* `key` on the text, not the section: swapping it lets the bubble content change without the
          portrait itself remounting (which would restart her idle-animation timers on every reaction). */}
      <span className="cath-strip">
        <p className="cath-companion-line voice" key={line}>
          {line}
        </p>
      </span>
    </section>
  )
}

// Plan item 171: on an upright phone her line docks above the hand, beside a 64 px bust, so nothing of hers lies on
// the board (the table is the hero). A new line slides in over 200 ms; a tap folds it away until she next speaks
// (the dock keeps its height, so the board never jumps), and a tap on the folded dock brings it back.
// Plan item 685: with `figure` (a tall phone) she is a half-length figure, 120 px tall, rising from the counter's left
// end over the board's foot, her face answering each sale, Squeeze and freed region; not a 64 px avatar in a ring.
// Plan item 940: with `tableFirst` (a tall upright phone) her line is a bubble over the board's foot, not a slate in the
// counter, and it folds itself away TALK_FOLD_MS after she says it (a tap on her brings it back), so between lines
// nothing of hers lies on the board. Under webdriver the line stays until tapped unless the URL has `?talkfade`
// (some specs read it well after the game starts).
const TALK_FOLD_MS = 4000
function talkFadeOn(search: string, webdriver: boolean): boolean {
  return !webdriver || new URLSearchParams(search).has('talkfade')
}
// Plan item 958: with `tip` her line is her tip (the move she'd play, item 141), queued after her line as item 535 does
// at a short desktop table; `tipProps` let a tap on it preview the play instead of folding the bubble.
// `onShowTip`: a tap on her folded dock asks for her tip in place of the line she already said (a table-first phone).
export function CathDock({ expression, line, children, beat, figure, pose, tableFirst, tip, tipProps, onShowTip }: { expression: CathExpression; line: string; children?: ReactNode; beat?: { mood: string; n: number }; figure?: boolean; pose?: CathPoseId | null; tableFirst?: boolean; tip?: ReactNode; tipProps?: HTMLAttributes<HTMLElement> & { 'data-previewing'?: string }; onShowTip?: () => void }) {
  const [folded, setFolded] = useState<string | null>(null)
  const isFolded = folded === line
  useEffect(() => {
    if (!tableFirst || !talkFadeOn(window.location.search, navigator.webdriver === true)) return
    const t = window.setTimeout(() => setFolded(line), TALK_FOLD_MS)
    return () => window.clearTimeout(t)
  }, [line, tableFirst])
  return (
    <section className="cath-dock" data-table-first={tableFirst ? '' : undefined} data-expression={expression} data-figure={figure ? '' : undefined} data-pose={figure && pose ? pose : undefined} data-folded={isFolded ? '' : undefined} data-beat-mood={beat?.mood} aria-label="Cath">
      <button
        type="button"
        className="cath-dock-btn"
        aria-label={isFolded ? (onShowTip ? 'Show Cath’s tip' : 'Show Cath’s line') : 'Fold Cath’s line away'}
        aria-pressed={isFolded}
        onClick={() => {
          if (isFolded && onShowTip) onShowTip()
          setFolded(isFolded ? null : line)
        }}
      >
        {/* Plan item 436: keyed on the beat, so each reaction replays her bust's beat (table.css) */}
        {/* Plan item 798: on a figure phone the dock figure strikes the reaction's pose itself (item 276's pop over the
            board stays off there, which had stood a second Cath over this one at every reaction). */}
        <span className="cath-dock-bust" aria-hidden="true" key={`${beat?.n ?? 0}-${figure && pose ? pose : ''}`}>
          {figure ? (
            <CathArt framing="half" pose={pose ?? undefined} expression={expression} animate width={80} height={120} />
          ) : (
            <CathArt framing="bust" expression={expression} animate width={64} height={64} />
          )}
        </span>
      </button>
      {tip ? (
        <p className="cath-dock-line cath-dock-tip voice suggest-line" data-testid="suggest-line" role="status" aria-live="polite" key={line} {...tipProps}>
          {tip}
        </p>
      ) : (
        <p className="cath-dock-line voice" role="status" aria-live="polite" key={line} onClick={() => setFolded(line)}>
          {line}
        </p>
      )}
      {children}
    </section>
  )
}
