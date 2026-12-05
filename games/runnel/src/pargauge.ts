// Plan item 864: par as a sluice you watch run down. The gauge's channel holds par taps of water at the start; each
// tap drains one, and past par it runs dry to amber clay. Pure, so the HUD and the tests share it.

export type ParState = 'under' | 'at' | 'over'

export interface ParGauge {
  state: ParState
  /** Water left in the channel, 0..1 (1 untouched, 0 at or past par). */
  fill: number
  /** Taps left before par (0 at or past it). */
  left: number
  /** Taps past par (0 until then). */
  over: number
  /** The gauge's short word beside the channel. */
  word: string
  /** For screen readers: '41 of 66 taps'. */
  label: string
}

export function parGauge(taps: number, par: number): ParGauge {
  const p = Math.max(1, Math.round(par))
  const t = Math.max(0, Math.round(taps))
  const state: ParState = t < p ? 'under' : t === p ? 'at' : 'over'
  const left = Math.max(0, p - t)
  const over = Math.max(0, t - p)
  const word = state === 'under' ? `${left} left` : state === 'at' ? 'on par' : `${over} over`
  const label = `${t} of ${p} taps${state === 'over' ? `, ${over} over par` : state === 'at' ? ', on par' : ''}`
  return { state, fill: left / p, left, over, word, label }
}

/** Cath's one line, said once a board, when the taps first pass par. */
export const OVER_PAR_LINE = "Over par: the long way round still waters Bea's beds."
