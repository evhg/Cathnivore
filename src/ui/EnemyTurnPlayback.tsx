import { useEffect, useMemo, useState } from 'react'
import { beatCaption, eventRegion, turnBeats, type TurnBeat } from './enemyTurnLog'
import { boardroomBeat, cathReply, EXECS, MOOD_EXPRESSION, stripDock, type Exec } from './boardroom'
import Figure from './portraits/Figure'
import ExecPortrait from './portraits/ExecPortrait'
import { ENEMY_STEP_MS, loadSettings } from '../platform/settings'
import type { GameEvent, RegionId } from '../engine/types'

// SPEC 10.2: "the enemy turn plays back as a short series of steps, at most 1 second each ... Tapping
// skips ahead." Plan item 11: each step is played in the boardroom strip by the executive behind it (Graham
// Pell for Hollowell, Octavia Vane for Candor) with a face and a bark over the step's card and caption; after
// the last step Cath answers whoever spoke last. A tap anywhere skips the whole turn. With `hold` (the guided
// tutorial), it waits on each beat until tapped, so a first-time player can read it.
// Plan item 966: a step is a memo move (`turnBeats`), not a piece: every piece an Expand places lands on one beat,
// each beat under a second, so the whole round end reads as Hollowell's memo being carried out line by line.
export default function EnemyTurnPlayback({ events, onDone, onStep, hold }: { events: GameEvent[]; onDone(): void; onStep?(region: RegionId | undefined, beat: TurnBeat | undefined, step: number): void; hold?: boolean }) {
  const [step, setStep] = useState(0)
  const turn = useMemo(() => turnBeats(events), [events])
  const beats = useMemo(() => turn.map((b, i) => boardroomBeat(events[b.first]!, i)), [events, turn])
  const lastExec = useMemo<Exec | undefined>(() => [...beats].reverse().find((b) => b)?.exec, [beats])
  // One beat more than the moves when someone spoke: Cath's reply.
  const total = turn.length + (lastExec ? 1 : 0)
  // Plan item 34: the AI speed setting paces the enemy turn too.
  const [stepMs] = useState(() => ENEMY_STEP_MS[loadSettings().aiSpeed])
  const regionOf = (b: TurnBeat | undefined) => (b ? events.slice(b.first, b.last + 1).map(eventRegion).find(Boolean) : undefined)

  useEffect(() => {
    const beat = step < turn.length ? turn[step] : undefined
    onStep?.(regionOf(beat), beat, step)
    if (step >= total) {
      onDone()
      return
    }
    if (hold) return
    const timer = setTimeout(() => setStep((s) => s + 1), stepMs)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, turn.length, hold])

  if (step >= total) return null

  const replying = step >= turn.length
  const beat = replying ? undefined : beats[step]
  const move = replying ? undefined : turn[step]
  const exec = beat?.exec
  const card = move ? beatCaption(events, move) || beat?.card || '' : ''
  // The strip docks away from the hex the step plays on, so a piece landing in the bottom row stays in view.
  const dock = stripDock(regionOf(move))
  return (
    <div
      className={`enemy-turn-playback boardroom${exec ? ` boardroom-${EXECS[exec].faction}` : ''}${replying ? ' boardroom-reply' : ''} boardroom-dock-${dock}`}
      data-tutorial="enemy-turn"
      data-beat={replying ? 'reply' : move?.kind}
      data-beat-index={step}
      onClick={() => setStep(hold ? (s) => s + 1 : total)}
    >
      {exec && beat ? (
        // Plan item 34: a long card (a Candor scheme) takes the bark's place in a phone's dock.
        <div className={`boardroom-row${card.length > 48 ? ' boardroom-long' : ''}`} key={step}>
          <div className="boardroom-face" aria-hidden="true">
            {/* Plan item 467: Pell in his own corporate portrait, the face the table shows; Vane keeps the figure. */}
            {exec === 'pell' ? <ExecPortrait mood={beat.mood} crop="face" /> : <Figure character={exec} expression={MOOD_EXPRESSION[beat.mood]} />}
          </div>
          <div className="boardroom-words">
            <span className="boardroom-who">
              {EXECS[exec].name}
              <small>{EXECS[exec].title}</small>
            </span>
            <q className="boardroom-bark">{beat.bark}</q>
            {/* The card names the move in full (with its regions), so there is no second caption line. */}
            <span className="boardroom-card">{card}</span>
          </div>
        </div>
      ) : null}
      {replying && lastExec ? (
        <p className="boardroom-cath" key="reply">
          <b>Cath</b> {cathReply(lastExec, `${events.length}:${lastExec}`)}
        </p>
      ) : exec ? null : (
        <p>{card}</p>
      )}
      {/* Plan item 34: the turn's moves as a ledger that ticks off (pips on a phone, the list on a desktop); item 966
          stamps each carried-out line DONE. */}
      <ol className="boardroom-ledger" aria-label="Enemy turn steps">
        {turn.map((b, i) => (
          <li key={i} className={i < step ? 'done' : i === step ? 'now' : 'next'} data-ledger-step={i < step ? 'done' : i === step ? 'now' : 'next'} data-beat={b.kind}>
            <span>{beatCaption(events, b) || beats[i]?.card}</span>
            {i < step ? (
              <b className="ledger-stamp" aria-label="done">
                Done
              </b>
            ) : null}
          </li>
        ))}
      </ol>
      <span className="enemy-turn-playback-hint">
        Enemy turn — {Math.min(step + 1, turn.length)}/{turn.length} · {hold ? 'tap to carry on' : 'tap to skip'}
      </span>
    </div>
  )
}
