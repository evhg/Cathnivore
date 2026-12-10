// Plan item 956: Hollowell's surveyor in the valley. Cath's line says Hollowell called this land 'underperforming';
// the valley shows it: a glossy surveyor at his theodolite on the verge and an orange survey stake for each day of
// this week not yet solved. Five days solved by Sunday and he packs up. Derived from the week's results (no save
// field), pure data plus SVG strings, unit-tested in tests/runnel-survey.test.ts.

import { weekDays } from './weekstrip'
import type { DailyResult } from './store'

/** Five solved days in a week sees him off. */
export const SURVEY_HOLD = 5

export interface SurveyWeek {
  /** One stake per day of the week (Monday to Sunday) not yet solved. */
  stakes: number
  /** The week's solved days. */
  solved: number
  /** Whether the surveyor has packed up (SURVEY_HOLD days solved). */
  gone: boolean
  /** A SOLD board stands in the valley: last week was played but ended short of SURVEY_HOLD, and nothing is solved
   *  yet this week (this week's first solve takes it down). */
  sold: boolean
}

const weekBefore = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10)

export function surveyWeek(today: string, results: Record<string, DailyResult>): SurveyWeek {
  const solved = weekDays(today, results).filter((d) => d.state === 'solved').length
  const last = weekDays(weekBefore(today), results).filter((d) => d.state === 'solved').length
  return { stakes: 7 - solved, solved, gone: solved >= SURVEY_HOLD, sold: solved === 0 && last > 0 && last < SURVEY_HOLD }
}

const INK = '#2b2f36'
// Hollowell's palette: the brand's orange and its glossy greys, against the valley's paper and soil (VISION's 'warm
// paper against corporate plastic').
const ORANGE = '#f26a1b'
const SUIT = '#3d4a5c'
const GLOSS = '#e9eef3'

/** The surveyor at his theodolite, drawn to a 48 x 48 box with his feet at the bottom centre. */
export function surveyorSvg(): string {
  return (
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<ellipse cx="24" cy="46" rx="19" ry="2" fill="#2a2018" opacity=".22"/>' +
    // the theodolite on its tripod, left
    `<path d="M10 46 13 30M16 46l-3-16M6 45l7-15" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>` +
    `<rect x="9" y="24" width="8" height="6" rx="1.5" fill="${ORANGE}" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M10.5 26h5" stroke="${GLOSS}" stroke-width="1" opacity=".8"/>` +
    `<circle cx="18.5" cy="27" r="1.6" fill="#9fd3ee" stroke="${INK}" stroke-width="1"/>` +
    // the man: navy suit, white glossy hard hat, orange lanyard, clipboard
    `<path d="M26 46v-9M32 46v-9" stroke="${SUIT}" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M24.5 46h3M30.5 46h3.5" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M23 38l1-12c0-2 2-3 5-3s5 1 5 3l1 12z" fill="${SUIT}" stroke="${INK}" stroke-width="1.3"/>` +
    `<path d="M27.5 24l1.5 7 1.5-7" fill="${GLOSS}"/><path d="M29 25v8" stroke="${ORANGE}" stroke-width="1.4"/>` +
    `<path d="M23.5 28 20 31" stroke="${SUIT}" stroke-width="2.6" stroke-linecap="round"/>` +
    `<rect x="33" y="28" width="6" height="8" rx="1" fill="${GLOSS}" stroke="${INK}" stroke-width="1.1" transform="rotate(10 36 32)"/>` +
    `<path d="M34.5 30.5h3.5M34.3 32.5h3.5" stroke="${ORANGE}" stroke-width=".9" transform="rotate(10 36 32)"/>` +
    `<circle cx="29" cy="19" r="3.6" fill="#e7c3a1" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M24.6 17.2c0-3.6 2-5.6 4.4-5.6s4.4 2 4.4 5.6z" fill="${GLOSS}" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M23.6 17.4h10.8" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="M26.6 13.6c.8-.8 1.6-1 2.4-1" stroke="#fff" stroke-width="1" opacity=".9" fill="none"/>` +
    '</svg>'
  )
}

/** A row of `n` survey stakes, each with its orange flag, drawn to a 48 x 24 box (feet along the bottom). */
export function stakesSvg(n: number, pulled = false): string {
  // (pulled: one more stake at the row's end, in a group main.ts animates up and away: the day just solved)
  const all = n + (pulled ? 1 : 0)
  const xs = Array.from({ length: all }, (_, i) => 4 + ((40 / Math.max(1, all - 1)) * i || 20 * (all === 1 ? 1 : 0)))
  return (
    '<svg viewBox="0 0 48 24" aria-hidden="true">' +
    (n > 1 ? `<path d="M${xs[0]} 17.5 ${xs[n - 1]} 17.5" stroke="${ORANGE}" stroke-width=".8" stroke-dasharray="1.6 1.2"/>` : '') +
    xs
      .map((x, i) => {
        const stake =
          `<path d="M${x} 23V7" stroke="#8a5a32" stroke-width="1.6" stroke-linecap="round"/>` +
          `<path d="M${x} ${7 + (i % 2)}l6 2.2-6 2.2z" fill="${ORANGE}" stroke="${INK}" stroke-width=".7"/>`
        return pulled && i === all - 1 ? `<g class="stake-pulled">${stake}</g>` : stake
      })
      .join('') +
    '</svg>'
  )
}

/** The SOLD board Hollowell stakes on a short week's valley: an estate agent's post and its orange board, 48 x 48. */
export function soldSvg(): string {
  return (
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<ellipse cx="14" cy="46" rx="8" ry="1.6" fill="#2a2018" opacity=".22"/>' +
    `<path d="M12 46V6h4v40z" fill="${GLOSS}" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M16 9h26v4H16z" fill="${GLOSS}" stroke="${INK}" stroke-width="1.1"/>` +
    `<path d="M20 13v3M38 13v3" stroke="${INK}" stroke-width="1"/>` +
    `<rect x="17" y="16" width="25" height="15" rx="1.5" fill="${ORANGE}" stroke="${INK}" stroke-width="1.2"/>` +
    '<text x="29.5" y="27.2" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="9" fill="#fff">SOLD</text>' +
    '</svg>'
  )
}

/** His white van (the surveyor's, driving off when five days are solved), 48 x 24, facing right. */
export function vanSvg(): string {
  return (
    '<svg viewBox="0 0 48 24" aria-hidden="true">' +
    '<ellipse cx="24" cy="22.5" rx="20" ry="1.5" fill="#2a2018" opacity=".22"/>' +
    `<path d="M3 19V6c0-1.2 1-2 2-2h24l10 6 6 2v7z" fill="${GLOSS}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M30 6l7 5h-7z" fill="#9fd3ee" stroke="${INK}" stroke-width=".9"/>` +
    `<path d="M3 13h42" stroke="${ORANGE}" stroke-width="2"/>` +
    `<circle cx="12" cy="19.5" r="3" fill="${INK}"/><circle cx="36" cy="19.5" r="3" fill="${INK}"/>` +
    '</svg>'
  )
}

/** Plan item 956: a pulled survey stake, now Bea's plant marker: the same post with its orange flag swapped for a green
 *  seed tag (Hollowell's stripe left on it), 12 x 24, its foot at the bottom. */
export function markerSvg(): string {
  return (
    '<svg viewBox="0 0 12 24" aria-hidden="true">' +
    '<path d="M6 23V7" stroke="#8a5a32" stroke-width="1.8" stroke-linecap="round"/>' +
    '<rect x="1.5" y="2" width="9" height="7" rx="1.2" fill="#6f9a45" stroke="#2b2f36" stroke-width=".8"/>' +
    `<path d="M1.5 7.2h9" stroke="${ORANGE}" stroke-width="1.2"/>` +
    '<path d="M3.5 4.4h5" stroke="#f6f1e4" stroke-width=".9" stroke-linecap="round"/>' +
    '</svg>'
  )
}
