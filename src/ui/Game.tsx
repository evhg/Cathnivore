import DailyPostcard from './DailyPostcard'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react'
import { useMedia } from './useMedia'
import { BoardObject } from './BoardObjects'
import { MARKET_EVENTS } from '../engine/marketEvent'
import { eventWasPrice } from './eventTag'
import { PELL_EVENT_POSE, pellBeatPose, pellPoseFor, rivalMood, type PellEvent } from './portraits/rivalFace'
import type { PellPose } from './portraits/ExecPortrait'
import ExecPortrait from './portraits/ExecPortrait'
import { lightFor } from './tableLight'
import { BeasDrawing, CathCounterArt, ProduceCrates } from './TableProps'
import { awardPin, chosenPin, pinForEvent, PINS, type CathPin } from '../../shared/cath/pins'
import { applyAction, currentDecision, legalActions } from '../engine/api'
import { resolveRules } from '../engine/rules'
import { LONG_MAX, actionPreview, planPreview } from '../engine/preview'
import { createRng } from '../engine/rng'
import { ACTIONS_PER_ROUND, canOpenStallIn, regionStallTotal } from '../engine/region'
import { countGameStats, countLiberated } from '../engine/pieces'
import { PRODUCERS } from '../content/producers'
import { REGIONS, SHORT_NAMES } from '../content/map'
import { planSlogan } from '../content/planSlogans'
import { CHAPTER_HOMES, sealOutlook, type SealOutlook } from '../content/campaignMap'
import { DIFFICULTY_SETTINGS } from '../content/difficulty'
import { HeuristicBot } from '../ai/heuristic'
import { reasonForAction } from '../ai/reason'
import type { AIWorkerRequest, AIWorkerResponse } from '../ai/aiWorker'
import { saveGame, clearGame, markGamePlayed, type SavedGame } from '../platform/storage'
import { goalCard, investGoal, schemeGoal } from './shelfGoal'
import { playHapticsFor } from '../platform/haptics'
import { playCues, playSoundsFor, setScoreMode, setScoreRound, soundRound } from '../platform/sound'
import { eventCue } from '../platform/sound/cues'
import { loadSettings, ENEMY_STEP_MS, AI_SPEED_DELAY_MS, TEAMMATE_PICK_MS } from '../platform/settings'
import { flyCardToHex, pickExpression, pickRegion } from './teammatePick'
import BuyFlight from './BuyFlight'
import { liftEnabled, liftPlayedCard, liftTarget } from './playLift'
import { buyFlightPath, type BuyFlightPath } from './buyFlightGeometry'
import type { ImprovementCard } from '../content/improvements'
import { PlanArt } from './icons/HollowellArt'
import { splitTarget } from './planTarget'
import { PlanArrows } from './PlanArrows'
import { usePlanArming } from './usePlanArming'
import { ArtSceneContext, RoleProducerContext } from './icons/artScene'
import { GraftArt, InvestArt, OpenStallArt, RebutArt, RoleArt, SchemeArt, SellArt, SupplyArt } from './icons/ActionArt'
import { actionCardLabel, actionCost, actionEffect, actionGain, actionLabel, actionFamily, actionGroupKey, actionGroupLabel, actionTermFor, actionTermForKind, cathPickName, familyOptionLabel, improvementGist, pickGist, regionOf, schemeGist } from './actionLabel'
import { investCost, schemeCost, supplyOutletCostPerOutlet, supplyBuyoutCost, rebutCost } from '../engine/actions'
import { IMPROVEMENTS, IMPROVEMENTS_BY_ID } from '../content/improvements'
import { SCHEMES_BY_ID } from '../content/schemes'
import { canUndo, popUndo, pushUndo, type UndoEntry } from './undo'
import { enemyTurnEvents, eventRegion, pendingMidSceneTrigger, type TurnBeat } from './enemyTurnLog'
import EnemyTurnPlayback from './EnemyTurnPlayback'
import { EXECS, execFor, flightStaggerMs, flightsFor, stagedCounters, stagedRegions, stripDock } from './boardroom'
import Figure from './portraits/Figure'
import LogSheet from './LogSheet'
import RailBook from './RailBook'
import BeaPage from './BeaPage'
import FarmSheet, { Stall } from './FarmSheet'
import { vignetteFor } from './vignetteKind'
import Vignette from './Vignette'
import MarketSheet from './MarketSheet'
import CathsPlanSheet from './CathsPlanSheet'
import RegionMap, { Outlet, Buyout, Doubt, CoopMarkerIcon } from './Map'
import RegionCloseUp from './RegionCloseUp'
import RulesReference from './RulesReference'
import Scene from './Scene'
import Portrait from './portraits/Portrait'
import type { ProducerFace } from './portraits/producerFaces'
import { producerMoods, producerPoses, type ProducerPose } from './producerMood'
import { producerReply, type ProducerReply } from '../content/producerLines'
import CathArt from './CathArt'
import { SCREEN_POSE } from '../../shared/cath/screenposes'
import CathCompanion, { CathDock } from './CathCompanion'
import Tooltip from './Tooltip'
import { CathArrow } from './CathArrow'
import { CATH_REACTION_EXPRESSION, CATH_REACTION_POSE, cathLine, cathLineForRegion, type CathReaction } from '../content/cathCompanionLines'
import type { CathExpression, CathPoseId } from '../../shared/cath/cath'
import { WIN_LINE, LOSS_LINE, LOSS_REASON_LABEL } from '../content/endLines'
import { harvestSources, type HarvestGood } from '../engine/harvest'
import SealCard, { WaxSeal } from './SealCard'
import HarvestMoment from './HarvestMoment'
import {
  GoodwillIcon,
  MarksIcon,
  ProduceIcon,
} from './icons/ResourceIcons'
import { OpenStallIcon } from './icons/ActionIcons'
import { MatCoins, MatCrate, MatRosette } from './PlayerMat'
import { RegionTypeIcon } from './icons/RegionTypeIcon'
import { dailyMarket, dailyRecord, dailyShareText, dailyStreak, recordDaily } from '../content/daily'
import { LAYOUTS } from '../content/layouts'
import { FarmIcon, LogIcon, MarketIcon, MenuIcon, PlanIcon, UndoIcon } from './icons/RailIcons'
import { romanStage } from './romanStage'
import { HollowellLogo } from './icons/EnemyLogos'
import type { Action, GameEvent, GameState, ProducerId, RegionId, RegionType, ResourceKind } from '../engine/types'
import type { Mode } from './Setup'
import { useScrollCues } from './useScrollCues'
import { endSummary } from './endSummary'
import EndTally from './EndTally'
import type { TutorialStep } from '../content/chapters'
import { matchesExpect, resumeIndex, stepMode, tutorialTargetId, upcomingExpect } from '../content/tutorial'
import TutorialCoach from './TutorialCoach'
import HandCount from './HandCount'
import HandLift from './HandLift'
import { FAN_LIFT_W, FAN_MINI_GAP, FAN_MINI_W, SPINE_LONG, fanLayout, spineLength, spineName } from './handFan'
import type { Scene as SceneData } from '../content/story/types'
import { plural } from '../content/plural'
import { countFinish } from '../../shared/count/count'

interface Props {
  initial: GameState
  seed: number
  mode: Mode
  onExit(): void
  // Plan item 8: a Quick Game's end screen offers the same seed again and a fresh Setup (App.tsx).
  onPlayAgain?(): void
  onNewGame?(): void
  // SPEC 8.1: a campaign chapter's end screen continues into its closing scene (via App.tsx) instead of
  // going straight back to the title, so it takes this callback instead of the plain onExit button. The
  // final `state` is passed too so App.tsx can read carry-over data (e.g. chapter 3's surviving Wholesome
  // Hollow Contracts, SPEC 7) out of it when a chapter ends.
  onChapterEnd?(won: boolean, state: GameState): void
  // SPEC 8.1 tutorial prompts (2 sentences max), shown one at a time above the plan strip. Simplified
  // from the full spec for now: the player advances them manually rather than the engine gating legal
  // actions down to "only the action being taught" — see DECISIONS.md.
  tutorialSteps?: TutorialStep[]
  // The first-time guided tutorial (chapter 1): `tutorialSteps` play as a spotlight with a hard gate
  // (TutorialCoach) instead of the prompt strip. `onTutorialDone` fires once when it's finished or skipped.
  guided?: boolean
  onTutorialDone?(): void
  // SPEC 8.1 "triggers ... scenes": a chapter's mid-game scripted scenes, keyed by `scriptedTrigger.sceneId`
  // (e.g. chapter 3's round-5 Wholesome Hollow reveal). Absent for non-campaign games and chapters with no
  // scripted trigger — see `state.log`'s `{type: 'trigger'}` events, appended by `round.ts`.
  midGameScenes?: Record<string, SceneData>
  // SPEC 8.1/11.3: which campaign chapter this game belongs to, so the autosave records it (see the effect
  // below) — a reload mid-chapter needs this to resume back into the `chapterGame` screen rather than a
  // plain Quick Game that can never call `onChapterEnd`. Absent for Quick Game/hot-seat games.
  chapterId?: string
  // SPEC 8.1/11.3: mid-game scene ids already dismissed in a prior session of this same save (from
  // `SavedGame.dismissedMidScenes`, App.tsx's `resume()`) — seeds `dismissedMidScenes` state so a scene
  // dismissed just before a reload (before any further action) doesn't replay once more on resume (see
  // DECISIONS.md). Absent for a fresh game or an older save.
  initialDismissedMidScenes?: string[]
  // Plan item 183: each producer's 'Saving for' goal from the save (App.tsx's `resume()`).
  initialSavingFor?: SavedGame['savingFor']
}

// SPEC 10.2 Game screen. Plain controls for now — see PROGRESS.md M3 for what's still missing (the SVG
// map, sheets, targeting-mode highlighting, enemy-turn step playback). `legalActions` already expands
// every choice into its own concrete Action, so a flat button list is enough to play a full game.
// SPEC 11.4 gate 5's "test driving ... using HeuristicBot choices" and the chapters 2-6 "test-only
// auto-play hook driven by MCTSBot" both need some way for a Playwright test to finish a game without
// hand-writing every click. `?e2eAutoplay=1` makes every producer (not just the Solo AI teammate) act via
// HeuristicBot and skips enemy-turn playback instantly, so a test only has to load the URL and poll for
// `state.result`. Never set by the app itself outside a test — see e2e/quick-game.spec.ts.
// Gate 7 (2026-11-27): the hand's measures (the desktop fan, the tight-card check) clear and rewrite every card, which
// costs a style recalc of the whole page each time. They run again only when this key changes: the same card nodes with
// the same classes, text and enabled state, in a hand of the same width, at the same window size, with the fonts in the
// same state. A resize still runs them directly.
const handNodeIds = new WeakMap<Element, number>()
let handNodeNext = 0
function handKey(container: HTMLElement | null, cards: readonly HTMLElement[]): string {
  if (!container) return ''
  const id = (e: Element) => {
    let n = handNodeIds.get(e)
    if (n === undefined) handNodeIds.set(e, (n = ++handNodeNext))
    return n
  }
  const parts = cards.map((c) => `${id(c)}:${c.className}:${c.querySelector('button:disabled') ? 1 : 0}:${c.textContent}`)
  return `${window.innerWidth}x${window.innerHeight}|${container.clientWidth}|${document.fonts?.status ?? ''}|${id(container)}:${container.className}|${parts.join('|')}`
}

// Which of Pell's papers (Squeeze, Expand, Scout) are on the table: Pell reacts when they change.
function papersKeyOf(s: GameState): string {
  return `${s.squeeze?.id ?? ''}|${s.expand?.id ?? ''}|${s.scout?.id ?? ''}`
}

function isE2EAutoplay(): boolean {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('e2eAutoplay') === '1'
}
// Test-only, with `?e2eAutoplay=1`: `&e2eAutoplayUntil=N` stops the autoplay once round N begins, so a test
// can look at the table at a given round (plan item 28's light through the day).
const E2E_AUTOPLAY_UNTIL = typeof window !== 'undefined' ? Number(new URLSearchParams(window.location.search).get('e2eAutoplayUntil') ?? 0) : 0
const E2E_END = typeof window !== 'undefined' && isE2EAutoplay() ? new URLSearchParams(window.location.search).get('e2eEnd') : null

// Test-only: forces the AI teammate's Worker to throw on its very first decision, so
// e2e/ai-teammate-crash.spec.ts can verify the fallback-to-HeuristicBot path (DECISIONS.md) without
// depending on a real MCTS bug. Never set by the app itself outside a test.
function isE2EAiWorkerCrash(): boolean {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('e2eAiWorkerCrash') === '1'
}

// Plan item 34: under webdriver the AI teammate's picks show only briefly, unless `?e2eTeammateShow=1`.
function isE2EWebdriver(): boolean {
  return typeof navigator !== 'undefined' && navigator.webdriver === true
}
const HAND_PEEK = 24
// Plan item 384: a short hand (one Sell card, not three) left slack in the fan, so the first card off the front
// showed half its face. Each strip widens to share the row's room, never under 24 px.
function handPeek(row: HTMLElement): number {
  return parseFloat(row.dataset.peekPx ?? '') || HAND_PEEK
}
// The held fan's stacking: the front card (the first not pinned to the left stack) on top, the left stack rising
// toward it and the right stack falling away from it, so each card off the front shows the strip on its far side.
function stackHand(row: HTMLElement) {
  const cards = [...row.querySelectorAll<HTMLElement>(':scope > .action-item[data-peek]')]
  if (cards.length === 0) return
  const edge = row.getBoundingClientRect().left + parseFloat(getComputedStyle(row).paddingLeft || '0')
  const peek = handPeek(row)
  let front = cards.findIndex((c, i) => c.getBoundingClientRect().left > edge + i * peek + 1.5)
  if (front < 0) front = cards.length - 1
  cards.forEach((c, i) => {
    c.style.setProperty('--peek-z', String(cards.length - Math.abs(i - front)))
    const side = i < front ? 'l' : i > front ? 'r' : 'f'
    if (c.dataset.stack !== side) c.dataset.stack = side
  })
}
// Scrolls the phone's held fan so `card` (the i-th sticky card) stands whole between the two stacks. Its
// unstuck spot is read with the stickiness off for one layout.
function bringToFront(row: HTMLElement, card: HTMLElement, i: number) {
  card.dataset.measure = ''
  const natural = card.offsetLeft
  delete card.dataset.measure
  const lo = i * handPeek(row)
  const hi = row.clientWidth - (parseFloat(card.style.getPropertyValue('--stick-r')) || 0) - card.offsetWidth
  const want = natural - (lo + Math.max(0, hi - lo) / 2)
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('no-animations')
  row.scrollTo({ left: Math.max(0, want), behavior: smooth ? 'smooth' : 'auto' })
  card.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true })
}

// Plan item 405: the phone counter's fanned dock (see the layout effect in Game). The playable cards, in order.
function fanCards(row: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = []
  for (const c of Array.from(row.children) as HTMLElement[]) {
    if (c.matches('.action-head-later')) break
    if (c.matches('.action-item[data-hand-card]')) out.push(c)
  }
  return out
}
function clearFan(c: HTMLElement) {
  delete c.dataset.fan
  delete c.dataset.lifted
  delete c.dataset.side
  delete c.dataset.spine
  delete c.dataset.spineLong
  for (const p of ['--fan-ml', '--fan-w', '--fan-z', '--fan-tilt']) c.style.removeProperty(p)
}
// Lays the fan out (plan item 978, `fanLayout`): the lifted card whole on top at FAN_LIFT_W; the cards before it tuck
// under it leftwards and the cards after it rightwards, each showing an even strip with its name up it (`data-spine`,
// drawn by table.css), so the whole hand fits the row between 16 px gutters. Item 635 had dropped item 405's overlap
// because a 30 px strip showed a cut word; the spine is the name turned to fit the strip.
const fanRest = new WeakMap<HTMLElement, { key: string; w: number }>()
function layFan(row: HTMLElement, cards: HTMLElement[]) {
  if (cards.length < 2) return
  row.dataset.fan = ''
  const keys = cards.map((c) => (c.querySelector('.action-label')?.textContent ?? '').replace(/\s+/g, ' ').trim())
  let lifted = row.dataset.lift !== undefined ? keys.indexOf(row.dataset.lift) : -1
  if (lifted < 0) lifted = Math.max(0, cards.findIndex((c) => c.dataset.suggested === 'true' || c.dataset.suggested === ''))
  // rest widths, read with a card unlifted and the fan's transitions off for one layout, and kept per card face: a
  // re-render (a press on a card re-renders) must not drop the lift to measure, or the lifted card shrinks and the
  // cards slide under the finger mid-tap (plan item 978)
  const restKey = (i: number) => `${keys[i]}|${row.clientWidth}`
  if (cards.some((c, i) => fanRest.get(c)?.key !== restKey(i))) {
    row.dataset.fanMeasure = ''
    for (const [i, c] of cards.entries()) {
      // (plan item 993: measured as mini-cards, the rest face a card off the lifted one takes)
      c.dataset.fan = keys[i]!
      delete c.dataset.lifted
      c.style.removeProperty('--fan-w')
    }
    cards.forEach((c, i) => fanRest.set(c, { key: restKey(i), w: c.offsetWidth }))
    delete row.dataset.fanMeasure
  }
  const rest = cards.map((c) => fanRest.get(c)!.w)
  const rs = getComputedStyle(row)
  const gap = parseFloat(rs.columnGap || '0') || 0
  const inner = row.clientWidth - (parseFloat(rs.paddingLeft) || 0) - (parseFloat(rs.paddingRight) || 0)
  // the not-yet pile's stub (its head, face down) stands at the fan's end, inside the row
  const stub = row.querySelector<HTMLElement>(':scope > .action-head-later')
  const avail = inner - (stub ? FAN_STUB_W + FAN_STUB_GAP : 0)
  // Plan item 993: the cards off the lifted one stand upright as mini-cards (their art, cost and name, horizontal),
  // side by side; the hand swipes when they don't all fit beside the lifted card
  const W = Math.max(FAN_LIFT_W, rest[lifted]!)
  const { lefts, strip, span, sides } = fanLayout(rest, lifted, W, avail, Math.max(FAN_MINI_W, ...rest.filter((_, i) => i !== lifted)) + FAN_MINI_GAP)
  const start = Math.max(0, Math.floor((avail - span) / 2))
  row.style.setProperty('--fan-strip', `${strip}px`)
  const whole = span <= avail + 1
  if (whole) row.dataset.fanWhole = ''
  else delete row.dataset.fanWhole
  const n = cards.length
  const mid = (n - 1) / 2
  let end = 0
  cards.forEach((c, i) => {
    c.dataset.fan = keys[i]!
    const spine = spineName(c)
    if (c.dataset.spine !== spine) c.dataset.spine = spine
    c.toggleAttribute('data-spine-long', spineLength(spine) > SPINE_LONG)
    if (sides[i]) c.dataset.side = sides[i]
    else delete c.dataset.side
    const w = i === lifted ? W : rest[i]!
    if (i === lifted) {
      c.dataset.lifted = ''
      c.style.setProperty('--fan-w', `${W}px`)
    } else delete c.dataset.lifted
    const left = start + lefts[i]!
    c.style.setProperty('--fan-ml', `${Math.round(i === 0 ? left : left - end - gap)}px`)
    end = left + w
    c.style.setProperty('--fan-z', String(i === lifted ? 2 * n + 1 : i < lifted ? i + 1 : 2 * n - i))
    const off = (i - mid) / Math.max(mid, 1)
    c.style.setProperty('--fan-tilt', i === lifted ? '0deg' : `${off.toFixed(2)}deg`)
  })
  // the stub's start: FAN_STUB_GAP after the fan's end, whichever card ends it in the flex row
  // the lifted card's settled left in the row's scroll box, for showLifted (its offsetLeft eases)
  row.dataset.fanLiftAt = String(Math.round((parseFloat(rs.paddingLeft) || 0) + start + lefts[lifted]!))
  if (stub) row.style.setProperty('--fan-stub-ml', `${Math.round(start + span + FAN_STUB_GAP - end - gap)}px`)
}
const FAN_STUB_W = 30
const FAN_STUB_GAP = 4

// Plan item 701: the lifted card (Cath's pick, or the one tapped) rests wholly in view, clear of the right edge's fade,
// at one of the row's snap starts so the mandatory snap doesn't push it back out. Geometry from the cards' layout
// boxes (offsetLeft, the lifted width from --fan-w), not their tilted rects, and read once the fan's 180 ms settle ends.
const FAN_FADE = 36
function showLifted(row: HTMLElement, smooth: boolean) {
  const card = row.querySelector<HTMLElement>(':scope > .action-item[data-lifted]')
  if (!card) return
  // a whole fan (plan item 978) lies in view from the row's start, the lifted card with it; its cards' offsets are
  // read mid-transition otherwise (the margins ease), which once scrolled the row out to the not-yet pile
  if (row.dataset.fanWhole !== undefined) {
    const l = Number(row.dataset.fanLiftAt)
    const r = l + (parseFloat(card.style.getPropertyValue('--fan-w')) || card.offsetWidth)
    if (row.scrollLeft > 1 && (l < row.scrollLeft || r > row.scrollLeft + row.clientWidth)) row.scrollTo({ left: 0, behavior: smooth ? 'smooth' : 'auto' })
    return
  }
  const pad = parseFloat(getComputedStyle(row).scrollPaddingInlineStart || '8') || 8
  const w = parseFloat(card.style.getPropertyValue('--fan-w')) || card.offsetWidth
  const left = card.offsetLeft
  const right = left + w
  const view = row.clientWidth
  const at = row.scrollLeft
  // (plan item 978: a whole fan in the row has no fade over its end; only the not-yet pile lies past it)
  const fade = row.dataset.fanWhole === undefined && row.scrollWidth - (at + view) > 4 ? FAN_FADE : 0
  if (left >= at + pad - 1 && right <= at + view - fade + 1) return
  let to = left - pad
  if (right > at + view - fade) {
    // the first card start that brings its right edge inside the fade's line
    const need = right - view + FAN_FADE
    const starts = fanCards(row).map((c) => c.offsetLeft - pad).filter((x) => x >= need && x <= left - pad)
    to = starts.length ? Math.min(...starts) : left - pad
  }
  // Plan item 997: a card cut at the left edge peeks face down (item 800); under 20 px it reads as a stray sliver,
  // not a card, so the row steps past it and its edge falls between two cards.
  for (const c of fanCards(row)) {
    const peek = c.offsetLeft + c.offsetWidth - Math.max(0, to)
    if (c !== card && c.offsetLeft < Math.max(0, to) && peek > 0 && peek < 20) to = c.offsetLeft + c.offsetWidth
  }
  row.scrollTo({ left: Math.max(0, to), behavior: smooth ? 'smooth' : 'auto' })
}
function showLiftedSoon(row: HTMLElement) {
  const smooth = loadSettings().animations && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.setTimeout(() => {
    if (!row.isConnected) return
    showLifted(row, smooth)
    // the cards' face-down state (useScrollCues) re-reads after a lift resized them without a scroll
    row.dispatchEvent(new Event('scroll'))
  }, smooth ? 200 : 0)
}

// Plan item 302: the phone's held fan covers every card's middle but the front one's, where Playwright aims its
// clicks, so under webdriver the hand stays a plain swiped row unless `?e2eHandFan=1` (e2e/phone-hand-held.spec).
function isE2EHandFanOff(): boolean {
  return isE2EWebdriver() && new URLSearchParams(window.location.search).get('e2eHandFan') !== '1'
}
function isE2ETeammateShow(): boolean {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('e2eTeammateShow') === '1'
}

// ROADMAP 8 "the table, part 1: layout": the action list (see `actionsPanel` below) shows in a different
// place on phone vs desktop, and mounting it unconditionally in both spots (CSS picking which one is
// visible, the way the Farm/Market/Plan/Log `inline` panels split their mobile-modal/desktop-tray copies)
// broke every Playwright locator that queries `.action-item`/`.tooltip-trigger-button` — strict mode counts
// DOM matches regardless of `display: none`, so `e2e/tooltip.spec.ts` started resolving 2 elements for the
// same button. Gating which one actually *mounts* on viewport width avoids that: there is only ever one
// `.actions` in the DOM. Reacts to live resizes (not just the width at first render) since Playwright's
// `setViewportSize` can change the viewport after the page has already mounted.
function useIsDesktopLayout(): boolean {
  return useMedia('(min-width: 1024px)')
}
// Plan item 118: the desktop sizes where Cath stands at the table (styles: .table-cath).
const TABLE_CATH_QUERY = '(min-width: 1240px) and (min-height: 760px)'
// Plan item 131: on an upright phone she stands at the table too, at its lower-left corner, and the header strip goes.
// Plan item 225: her bubble carries the suggestion too only where the table is tall enough for both lines (at
// 1280x800 the two-part bubble rose over the plan strip); shorter desktops keep the suggestion in the rail.
/** Plan item 535: how long her line holds the bubble on a shorter desktop table before her tip takes its place. */
const CATH_TIP_DELAY_MS = 4000
const TABLE_CATH_TALL_QUERY = '(min-width: 1240px) and (min-height: 880px)'
/** Plan item 879: under the scoreboard (from 1240 px, table.css) her column runs from the board's foot to the table's; below
 *  this height (a hand dealt in two rows at 1440x900) her two-part bubble would sink her behind the counter, so it
 *  queues her tip as item 535 does on a shorter table. The column's height is fixed by its edges, not its content. */
const CATH_COLUMN_MIN = 500
/** Plan item 780: where Hollowell's desk has a wing for Pell's 150 px portrait down the cloth's right edge (table.css). */
const DESK_WING_QUERY = '(min-width: 1400px) and (min-height: 860px)'
const PHONE_TABLE_CATH_QUERY = '(max-width: 599.98px) and (min-height: 640px) and (orientation: portrait)'
/** Plan item 685: a tall phone's counter seats her as a half-length figure rising over its left end (a short one keeps the 52 px bust). */
// Plan item 811: short phones (667 px up) get the figure too, smaller (table.css), not a 52 px coin.
const PHONE_CATH_FIGURE_QUERY = '(max-width: 599.98px) and (min-height: 640px) and (orientation: portrait)'
/** Plan item 940: a tall upright phone is table-first: the producer's goods stand on the counter between Cath and the
 *  producers (their row under the counter goes, and the board's frame takes it), and her line is a bubble that folds
 *  itself away after 4 s. A shorter phone (375x667) keeps item 368's goods row. */
const PHONE_TABLE_FIRST_QUERY = '(max-width: 599.98px) and (min-height: 760px) and (orientation: portrait)'


// Plan item 92: Graham Pell, Hollowell's face (the boardroom's, plan item 11), in a glossy boardroom medallion with
// the company's plastic nameplate, at the end of the papers' row on a desktop. A phone meets him in the boardroom
// strip when Hollowell plays its turn.
function Rival({ mood }: { mood: PellPose }) {
  const who = `${EXECS.pell.name}, ${EXECS.pell.title}`
  return (
    <aside className="rival" data-rival data-mood={mood} aria-label={`${who}, ${mood}`}>
      <span className="rival-frame">
        <ExecPortrait mood={mood} title={EXECS.pell.name} />
      </span>
      <span className="rival-plate" aria-hidden="true">
        <HollowellLogo size={11} />
        {/* Plan item 1010: the man's name, as the phone's chip has it ('Hollowell' here and 'G. Pell' there read as two
            people); the logo beside it is the company's */}
        G. Pell
      </span>
      {/* Plan item 951: at a tall desktop's desk he holds the memo up from his window: two hands in suit cuffs grip
          its foot, thumbs over the sheet (table.css shows them on the desk stage only). */}
      <svg className="rival-hands" viewBox="0 0 100 27" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="rival-hands-suit" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#40577e" />
            <stop offset=".6" stopColor="#25344f" />
            <stop offset="1" stopColor="#161f33" />
          </linearGradient>
          <linearGradient id="rival-hands-skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6d6c4" />
            <stop offset="1" stopColor="#d9a891" />
          </linearGradient>
        </defs>
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(100 -3) scale(-1.5 1.5)' : 'translate(0 -3) scale(1.5)'}>
            {/* the sleeve rising out of the window, the shirt cuff with its link, then the hand on the sheet's foot */}
            <path d="M1 44l1-23q0-2 2-2h10q2 0 2 2l1 23Z" fill="url(#rival-hands-suit)" />
            <path d="M3 22q1-1 2-1h8q1 0 2 1" fill="none" stroke="#7d95bd" strokeWidth=".8" opacity=".7" />
            <path d="M2 20.5h14l-.3-4.5H2.3Z" fill="#f5f8fc" />
            <circle cx="12.5" cy="18.2" r="1" fill="#ff8a3a" />
            <path d="M2.6 16q-1.6-8 1-12.6q5.2-3 10.4 0q2.4 4.6 1 12.6Z" fill="url(#rival-hands-skin)" />
            <path d="M5.4 4.6v5M8.8 3.6v6M12.2 4.6v5" fill="none" stroke="#c08b76" strokeWidth=".7" strokeLinecap="round" opacity=".7" />
            {/* the thumb, pressed on the sheet and pointing in, short of the pips */}
            <path d="M13.6 10q2.6-3.4 4.4-3.6q1.6 0 1.1 1.7q-1 1.5-2.6 2.6q-1.4 1-2.6 2.3Z" fill="url(#rival-hands-skin)" stroke="#c08b76" strokeWidth=".5" />
            <path d="M16.9 7q1.1-.3 1.7.3" fill="none" stroke="#fff" strokeWidth=".7" strokeLinecap="round" opacity=".7" />
          </g>
        ))}
      </svg>
    </aside>
  )
}

// Plan item 144: a market event's rule in words: the two Improvement tags it makes 1 Mark cheaper.
// Plan item 141: the leaf on the card Cath would play.
const SUGGEST_LEAF = (
  <span className="suggest-leaf" aria-hidden="true">
    <svg viewBox="0 0 16 16" width="16" height="16" focusable="false">
      <path d="M3 13C3 7 7 3 13 3c0 6-4 10-10 10Z" />
      <path className="suggest-leaf-vein" d="M3.5 12.5 10 6" />
    </svg>
  </span>
)

const EVENT_SHORT: Record<string, string> = { festival: 'Festival', drought: 'Dry Spell', glut: 'Glut' }
const EVENT_TAG: Record<string, string> = { pasture: 'Pasture', crop: 'Crop', coast: 'Coast', community: 'Community', media: 'Media', science: 'Science' }
function eventRule(id: keyof typeof MARKET_EVENTS, short = false): string {
  const tags = MARKET_EVENTS[id].cheap.map((t) => EVENT_TAG[t] ?? t).join(' & ')
  // (item 949: one phrasing with setup's; the phone strip's chip keeps its short form)
  return short ? `${tags} \u22121` : `${tags} Improvements: 1 Mark off`
}

// Plan item 80: a producer's face as the expression name Portrait takes.
// Plan item 374: at a desktop table the producers stand half length behind the board's far rim, at 80% of Cath's
// drawn height (the same `half` framing as hers, so one scale of people): the first in front with their foot on the
// rim, the second behind their shoulder, lifted only as far as the free space needs. Collisions are tested on the
// drawn parts (head and hair, shoulders and arms), not the figure's transparent box, so they can stand in the
// corner beside the hexes; an outer arm may pass behind the frame's edge, as at a table's corner. Each tries 84% of Cath's height down to 60%; with no room, both stay unseated and the
// rail keeps the active producer's portrait.
type Box = { left: number; top: number; right: number; bottom: number }
const FIG_ASPECT = 320 / 480
type Parts = { head: Box; body: Box; prop?: Box }
/** Where a Figure's head (with hair) and body (with arms and prop) sit in its box, as fractions, measured once. */
function figFractions(p: HTMLElement): Parts {
  const svg = p.querySelector('svg')!.getBoundingClientRect()
  const frac = (els: Element[], fallback: Box): Box => {
    const rs = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
    if (rs.length === 0 || svg.width === 0) return fallback
    return {
      left: (Math.min(...rs.map((r) => r.left)) - svg.left) / svg.width,
      top: (Math.min(...rs.map((r) => r.top)) - svg.top) / svg.height,
      right: (Math.max(...rs.map((r) => r.right)) - svg.left) / svg.width,
      bottom: (Math.max(...rs.map((r) => r.bottom)) - svg.top) / svg.height,
    }
  }
  const head = frac([...p.querySelectorAll('.fig-head, .fig-hair-back')], { left: 0.26, top: 0.12, right: 0.74, bottom: 0.58 })
  // The torso and arms; a held prop (Mara's staff, Tomas's carrots) may cross an edge, as a hand would.
  const body = frac([...p.querySelectorAll('.fig-body > path')], { left: 0.1, top: 0.54, right: 0.9, bottom: 1 })
  // Plan item 413: the held prop (Mara's crook) too, so it no longer crosses a hex corner as clutter on the board.
  // (Item 594: a pose's raised arm is a gesture of a few seconds, not where they stand.)
  const propEls = [...p.querySelectorAll('.fig-body > g:not([clip-path]):not(.fig-pose-arm) *')]
  const prop = propEls.length ? frac(propEls, body) : undefined
  return { head: { ...head, bottom: Math.min(head.bottom, body.top) }, body, prop }
}
const PLATE: Box = { left: 0.3, top: 0.6, right: 0.7, bottom: 0.74 }
function figPart(x: number, y: number, h: number, f: Box): Box {
  const fw = h * FIG_ASPECT
  return { left: x + f.left * fw, top: y + f.top * h, right: x + f.right * fw, bottom: y + f.bottom * h }
}
const meets = (a: Box, b: Box, gap = 3) => a.left < b.right + gap && b.left - gap < a.right && a.top < b.bottom + gap && b.top - gap < a.bottom
function standProducers(wrap: HTMLElement, people: HTMLElement[], obstacles: Box[], cathH: number, hexes: Box[] = obstacles): void {
  const w = wrap.getBoundingClientRect()
  const PAD = 4
  const STEP = 3
  // 7 px clear: the active one leans in (1 degree about the foot, ~5 px at the head).
  const clear = (b: Box) => !obstacles.some((o) => meets(b, o, 7))
  // A prop may pass behind the frame's edge or a crate, but not over a hex (3 px clear).
  const clearHex = (b: Box) => !hexes.some((o) => meets(b, o, 3))
  // The hair's back may run above the box (a bun): the head part's top is clamped to the frame below.
  for (const p of people) p.style.setProperty('--fig-h', '240px')
  const parts = people.map(figFractions)
  const fits = (x: number, y: number, h: number, f: Parts) => {
    const head = figPart(x, y, h, f.head)
    // Plan item 594: wholly inside the table's frame (an outer arm used to pass behind its edge, cut by it).
    const body = figPart(x, y, h, f.body)
    return x >= w.left + PAD && Math.max(body.right, head.right) <= w.right - PAD && head.top >= w.top + PAD && clear(head) && clear(body) && (!f.prop || clearHex(figPart(x, y, h, f.prop)))
  }
  const unseat = () => people.forEach((p) => (p.dataset.unseated = ''))
  // Plan item 594: first look for a pair standing side by side on the rim at any scale down to 76% of Cath (a
  // producer lifted high behind a tall crate stack can't step up to act); only then let the back one be lifted.
  const tries = [0.84, 0.81, 0.76].map((k) => ({ k, maxLift: 0.04 })).concat([0.84, 0.81, 0.76, 0.7, 0.64, 0.6].map((k) => ({ k, maxLift: 0.6 })))
  for (const { k, maxLift } of tries) {
    const h = Math.round(cathH * k)
    const fw = h * FIG_ASPECT
    const y = w.bottom - h
    let best: { fx: number; bx: number; by: number; shift: number; score: number } | null = null
    // Where the second one could stand at all, found once per scale (it doesn't depend on the first one's spot).
    const spots: { bx: number; by: number; lift: number }[] = []
    if (people.length > 1)
      for (let lift = 0; lift <= h * maxLift; lift += STEP)
        for (let bx = w.left + PAD; bx + fw * 0.76 <= w.right - PAD; bx += STEP) if (fits(bx, y - lift, h, parts[1]!)) spots.push({ bx, by: y - lift, lift })
    for (let fx = w.right - PAD - fw * 0.76; fx >= w.left + PAD; fx -= STEP) {
      if (!fits(fx, y, h, parts[0]!)) continue
      if (people.length === 1) {
        best = { fx, bx: 0, by: 0, shift: 0, score: 0 }
        break
      }
      const fHead = figPart(fx, y, h, parts[0]!.head)
      const fBody = figPart(fx, y, h, parts[0]!.body)
      for (const { bx, by, lift } of spots) {
        if (Math.abs(bx - fx) < fw * 0.28) continue
        // Least lift, then the pair kept together and toward the far right corner.
        const score = lift * 2 + Math.abs(bx - fx) * 0.5 + (w.right - Math.max(fx, bx) - fw) * 0.3
        if (best && score >= best.score) continue
        if (meets(figPart(bx, by, h, parts[1]!.head), fHead, 6)) continue
        // The back one's name plate sits on their chest, or slides toward their outer shoulder to clear the front one.
        const side = bx > fx ? 1 : -1
        const shift = [0, 0.16 * side].find((sh) => {
          const plate = figPart(bx + sh * fw, by, h, PLATE)
          return !meets(plate, fHead, 2) && !meets(plate, fBody, 2) && plate.right <= w.right - PAD - 8 && plate.left >= w.left + PAD + 8
        })
        if (shift === undefined) continue
        best = { fx, bx, by, shift, score: score + (shift ? 4 : 0) }
      }
    }
    if (!best) continue
    const place = (p: HTMLElement, x: number, top: number, depth: 'front' | 'back', shift = 0) => {
      p.style.setProperty('--plate-shift', `${(shift * fw).toFixed(0)}px`)
      p.style.setProperty('--seat-x', `${(x - w.left).toFixed(0)}px`)
      p.style.setProperty('--seat-y', `${(top - w.top).toFixed(0)}px`)
      p.style.setProperty('--fig-h', `${h}px`)
      p.dataset.depth = depth
      delete p.dataset.unseated
    }
    place(people[0]!, best.fx, y, 'front')
    if (people[1]) {
      place(people[1], best.bx, best.by, 'back', best.shift)
      // Lifted behind the front one, their foot would end in mid-air: it fades into the table instead.
      // Plan item 390: lifted, they stand behind a stack of their crates that reaches down to the rim (a fade left a
      // ghost from the waist down, the name plate on the faded band).
      people[1].style.setProperty('--lift', `${Math.max(0, y - best.by).toFixed(0)}px`)
      if (y - best.by > h * 0.04) people[1].dataset.lifted = ''
      else delete people[1].dataset.lifted
    }
    for (const p of people.slice(2)) p.dataset.unseated = ''
    return
  }
  unseat()
}

const END_DESK_QUERY = '(min-width: 1200px) and (min-height: 700px)'
const faceExpression = (f?: ProducerFace) => (f === 'delighted' ? 'delighted' : f === 'worried' ? 'worried' : undefined)

// The Cath companion's reaction to one log event (ROADMAP "Cath in Cathnivore, as guide and narrator"),
// ranked so that when a round produces several at once (e.g. a Squeeze and a liberation), the most
// significant wins. `null` for events she has nothing to say about yet.
function cathReactionFor(event: GameEvent): { reaction: CathReaction; rank: number; line: string } | null {
  switch (event.type) {
    case 'liberated':
      return { reaction: 'liberated', rank: 1, line: cathLineForRegion('liberated', event.region) }
    case 'expand':
      // Lowest rank: an Outlet/Buyout/Doubt lands most rounds, so it should never bury a rarer, more
      // significant reaction (a liberation or a Squeeze) that landed in the same round's new events.
      return { reaction: 'expand', rank: 0, line: cathLineForRegion('expand', event.region) }
    case 'squeeze':
      return event.lostLand
        ? { reaction: 'squeezeLostLand', rank: 3, line: cathLineForRegion('squeezeLostLand', event.region) }
        : { reaction: 'squeeze', rank: 2, line: cathLineForRegion('squeeze', event.region) }
    case 'invest':
      return { reaction: 'invest', rank: 0.5, line: cathLine('invest', event.improvementId) }
    case 'action':
      return event.action.kind === 'sell'
        ? { reaction: 'sell', rank: 0.5, line: cathLine('sell', `${event.action.count}${event.producer}${event.action.count}`) }
        : null
    case 'riftSplit':
      return { reaction: 'riftSplit', rank: 4, line: cathLine('riftSplit', event.faction) }
    default:
      return null
  }
}

// A scripted campaign Pressure card (SPEC 8.1) may target regions directly instead of by type.
function pressureLabel(card: GameState['squeeze']): string {
  if (!card) return 'Empty'
  if (card.regionTypes.length > 0) return card.regionTypes.join('+')
  return (card.regions ?? []).map((r) => REGIONS[r].name).join('+') || '—'
}

// STYLE.md 8's Pressure card: "one or two region-type icons." A scripted card (SPEC 8.1) has no
// `regionTypes` of its own, only specific `regions` — derived here via each region's own type, deduped,
// so the icon still shows correctly for both the real Pressure deck and a campaign chapter's scripted
// sequence, the same fallback `pressureLabel` above already uses for its text.
function pressureIconTypes(card: GameState['squeeze']): RegionType[] {
  if (!card) return []
  if (card.regionTypes.length > 0) return card.regionTypes
  const types = (card.regions ?? []).map((r) => REGIONS[r].type)
  return [...new Set(types)]
}

// ROADMAP 10 "illustrated gauges": Public Trust's and Rift's fixed ranges, matching the exact bounds
// `validate()` (engine/api.ts) checks state against — the single source of truth for "full" on each
// gauge, so it can never silently drift from what the rules actually allow.
// Plan item 92: when a flown enemy piece lands on its hex (global.css `.flight-land` starts at 640 ms).
const FLIGHT_LAND_MS = 500
function flightLandMs(n: number): number {
  return FLIGHT_LAND_MS + flightStaggerMs(n) * (n - 1)
}
const TRUST_MAX = 15
const RIFT_MAX = 6

// Lost Land has no fixed range — it's a pool that starts at a difficulty (or campaign-chapter override)
// value and only ever shrinks, so "full" for its gauge is this game's own starting pool, computed the
// exact same way `createGame` (engine/api.ts) does rather than a guessed constant.
function lostLandStartingPool(state: GameState): number {
  return state.config.lostLandPoolOverride ?? DIFFICULTY_SETTINGS[state.config.difficulty].lostLandPool
}

// ROADMAP 10 "the HUD ... tick-up and tick-down animation when they change": returns a counter that only
// increments when `value` actually differs from the previous render, computed synchronously during
// render (no effect/timer needed) — starts at 0 and never moves on the very first render of this
// component instance, so a fresh game screen doesn't flash every stat on load, only a real change later
// ticks it. The caller keys its animated element on this counter, so React remounts it (replaying its
// CSS `animation`) exactly once per genuine change, and gates the animation class itself on `tick > 0`
// so that very first key=0 mount never plays it either.
function useHudTick<T>(value: T): number {
  const prev = useRef(value)
  const tick = useRef(0)
  if (prev.current !== value) {
    tick.current += 1
    prev.current = value
  }
  return tick.current
}

// Plan item 36: an income figure ticks up when the same producer's production rises (a buy landing in
// the farmstead), not when the turn passes to someone else.
function useIncomeTick(producer: string, income: number): number {
  const prev = useRef({ producer, income })
  const tick = useRef(0)
  if (prev.current.producer === producer && income > prev.current.income) tick.current += 1
  prev.current = { producer, income }
  return tick.current
}

const COST_ICON: Record<ResourceKind, typeof ProduceIcon> = { produce: ProduceIcon, marks: MarksIcon, goodwill: GoodwillIcon }

// ROADMAP 9 "an icon per action" (STYLE.md 5.1): a leading icon inside each action button, before the
// label. `supplyOutlets`/`supplyBuyout` share one icon (both are "Supply," just a different piece
// removed); `decide`/`tearUpContract` have none yet (a forced choice and a rare campaign-only action,
// neither part of the core 7-actions-plus-role set STYLE.md 5.1 documents).
// Plan item 83: the cards draw each kind's painted picture (ActionArt.tsx) where the glyph was.
const ACTION_ICON: Partial<Record<Action['kind'], typeof OpenStallIcon>> = {
  openStall: OpenStallArt,
  supplyOutlets: SupplyArt,
  supplyBuyout: SupplyArt,
  rebut: RebutArt,
  invest: InvestArt,
  sell: SellArt,
  scheme: SchemeArt,
  graft: GraftArt,
  role: RoleArt,
}

// ROADMAP 9 "cost chips shown with resource tokens": a small icon+number badge inside an action button,
// next to `actionLabel`'s existing cost-as-text (e.g. "(4 Marks)") — additive, not a replacement, so no
// existing button text changes (several e2e tests match button names by prefix, e.g. `/^Graft:/`).
// `undefined` renders nothing, for the actions `actionCost` already returns no cost for.
function ActionCostChip({ cost, was }: { cost: { resource: ResourceKind; amount: number } | undefined; was?: number }) {
  if (!cost) return null
  const Icon = COST_ICON[cost.resource]
  // Plan item 616: a card the week's market event cheapens wears a hand-tied sale tag, its old price struck.
  return (
    <span className="action-cost" data-event-tag={was !== undefined ? '' : undefined}>
      <Icon size={14} />
      {was !== undefined && (
        <s className="action-cost-was" aria-label={`was ${was}`}>
          {was}
        </s>
      )}
      {cost.amount}
    </span>
  )
}

// AAA UI M4 4.9 "Ledger chips": a resource on the active producer's ledger, icon + count, with this
// round's income as a small "+2" rather than "(2/round)".
function LedgerChip({ term, Icon, value, income, tick, incomeTick = 0, tutorial, delta, art }: { term: string; Icon: typeof ProduceIcon; value: number; income: number; tick: number; incomeTick?: number; tutorial?: string; delta?: number; art?: ReactNode }) {
  // Plan item 287: the stall's goods move when their count does: a hop on a gain, a sink on a loss (a fade under
  // reduced motion). The slot remounts on each tick, which replays its animation.
  const last = useRef<{ value: number; dir: 'up' | 'down' }>({ value, dir: 'up' })
  if (last.current.value !== value) last.current = { value, dir: value > last.current.value ? 'up' : 'down' }
  return (
    <Tooltip term={term}>
      <span className={art ? 'ledger-chip mat-store' : 'ledger-chip'} data-ledger-unit={term.toLowerCase()} data-tutorial={tutorial} data-delta={delta ? delta : undefined} data-delta-label={delta ? (delta > 0 ? `+${delta}` : `\u2212${-delta}`) : undefined}>
        {art ? (
          <span key={`a${tick}`} className="mat-art-slot" data-bump={tick > 0 ? last.current.dir : undefined} aria-hidden="true">
            {art}
          </span>
        ) : null}
        <Icon size={18} />
        <span key={tick} className={tick > 0 ? 'num ledger-value hud-tick' : 'num ledger-value'}>{value}</span>
        <span className="visually-hidden"> {term}, </span>
        <span key={`i${incomeTick}`} className={incomeTick > 0 ? 'ledger-income num hud-tick income-tick' : 'ledger-income num'} aria-hidden="true">+{income}</span>
        <span className="visually-hidden">plus {income} a round</span>
      </span>
    </Tooltip>
  )
}

// AAA UI M4 fix: Sell's chip shows what you get (the Marks), since the label already says the Produce
// it takes; the visible label stays on one line ("Sell 2 Produce"), the full one is the accessible name.
function SellGainChip({ gain }: { gain: { marks: number; goodwill: number } }) {
  return (
    <span className="action-cost action-gain" aria-hidden="true">
      <span className="action-gain-arrow">{'\u2192'}</span>
      <MarksIcon size={14} />
      {gain.marks}
      {gain.goodwill > 0 && (
        <>
          <GoodwillIcon size={14} />
          {gain.goodwill}
        </>
      )}
    </span>
  )
}

// A role card's face names just the ability and its effect ("On Air: +1 Trust"); the full label, with
// the producer's role title, stays in its accessible name. The long form ran off the foot of a phone card.
// Plan item 225: a role costs nothing, so its card's foot says so in the cost chip's place (a blank foot read as unfinished).
const ROLE_FREE_CHIP = (
  <span className="action-cost action-free" aria-hidden="true">
    Free
  </span>
)

function roleCardText(action: Extract<Action, { kind: 'role' }>, state: GameState): string {
  const roleName = PRODUCERS[state.activeProducer].roleName
  const ability = roleName.split(', ').pop() ?? roleName
  const target = action.targetRegion ? ` on ${REGIONS[action.targetRegion].name}` : ''
  const choice = action.choice === 'trust' ? ': +1 Trust' : action.choice === 'goodwill' ? ': +2 Goodwill' : ''
  return `${ability}${target}${choice}`
}

// Under the desktop INVEST head the verb is already said, so "Buy" hides there (CSS) and two-line names
// stay two lines: four Invest cards always fit the Actions frame at 1440x900. The text and the accessible
// name keep it.
// Plan item 83: the few long words in card names break at a syllable (a soft hyphen) in a narrow tile, never mid-letter.
const SOFT_BREAKS: [RegExp, string][] = [
  [/Reconnaissance/g, 'Recon\u00ADnaissance'],
  [/Whistleblower/g, 'Whistle\u00ADblower'],
  [/Letterpress/g, 'Letter\u00ADpress'],
]
function softBreaks(text: string): string {
  return SOFT_BREAKS.reduce((t, [re, to]) => t.replace(re, to), text)
}

function BuyVerb({ text: raw }: { text: string }) {
  const text = softBreaks(raw)
  // Plan item 83: in a big turn's two-up tiles the scheme's picture says "Scheme", so the word hides there.
  if (text.startsWith('Scheme: '))
    return (
      <>
        <span className="action-prefix">Scheme: </span>
        {text.slice(8)}
      </>
    )
  // Plan item 83: a lone Rebut's or Supply's count is its own line on a big turn's tile, so the name never cuts
  // mid-phrase.
  const lead = /^(Rebut|Supply): /.exec(text)
  if (lead)
    return (
      <>
        {lead[1]}
        <span className="action-colon">:</span>
        <span className="action-sub">
          {' '}
          {text.slice(lead[0].length).startsWith('remove ') && <span className="action-remove">remove </span>}
          {text
            .slice(lead[0].length)
            .replace(/^remove /, '')
            .replace(/ in…$/, '…')}
        </span>
      </>
    )
  if (!text.startsWith('Buy ')) return <>{text}</>
  return (
    <>
      <span className="action-verb">Buy </span>
      {text.slice(4)}
    </>
  )
}

function ActionButton({
  action,
  state,
  Icon,
  tutorialTarget,
  sellCount,
  onClick,
}: {
  action: Action
  state: GameState
  Icon?: typeof OpenStallIcon
  tutorialTarget?: boolean
  sellCount?: boolean
  onClick(): void
}) {
  if (action.kind === 'sell') {
    // Plan item 384: on the one Sell card the count sits on the 1-2-3 pips; the face just says Sell.
    return (
      <button aria-label={actionLabel(action, state)} data-tutorial={tutorialTarget ? 'action' : undefined} onClick={onClick}>
        <span className="action-label">
          <SellArt size={18} count={action.count} />
          {sellCount ? 'Sell' : `Sell ${action.count}`}
          {/* Plan item 936: the count is on the coins, so the face's effect says what it pays ('Sell for 2 Marks') */}
          {!sellCount && <span className="action-word"> Produce</span>}
          {sellCount && (
            <span className="action-effect" aria-hidden="true">
              {actionEffect(action, state)!.replace(/^.* for /, 'for ')}
            </span>
          )}
        </span>
        <SellGainChip gain={actionGain(action, state)!} />
      </button>
    )
  }
  // Plan item 83: Graft's card is its name over what it gives, drawn as a gain chip (+1 crate, +1 coin) like Sell's.
  if (action.kind === 'graft') {
    const graftGain = actionGain(action, state)!
    return (
      <button aria-label={actionLabel(action, state)} data-tutorial={tutorialTarget ? 'action' : undefined} onClick={onClick}>
        <span className="action-label">
          {Icon && <Icon size={18} />}
          Graft
          <span className="action-effect" aria-hidden="true">
            <span className="action-effect-verb">Earn </span>
            {actionEffect(action, state)!.replace(/^Earn /, '')}
          </span>
        </span>
        <span className="action-cost action-gain action-gain-graft" aria-hidden="true">
          +{graftGain.produce}
          <ProduceIcon size={14} />
          +{graftGain.marks}
          <MarksIcon size={14} />
        </span>
      </button>
    )
  }
  const cost = actionCost(action, state)
  const { text, aria } = chipLabel(actionLabel(action, state), !!cost)
  // Plan item 936: an Invest or Scheme card's ability in words, under its name
  const gist =
    action.kind === 'invest'
      ? improvementGist(IMPROVEMENTS_BY_ID.get(action.improvementId)?.text ?? '')
      : action.kind === 'scheme'
        ? schemeGist(SCHEMES_BY_ID.get(action.schemeId)?.text ?? '')
        : undefined
  return (
    <button aria-label={aria ?? (action.kind === 'scheme' ? text : undefined)} data-tutorial={tutorialTarget ? 'action' : undefined} onClick={onClick}>
      <span className="action-label">
        {action.kind === 'invest' ? (
          <InvestArt size={18} motif={investMotif(action.improvementId)} variant={INVEST_VARIANT.get(action.improvementId)} cardId={action.improvementId} />
        ) : (
          Icon && <Icon size={18} />
        )}
        {action.kind === 'role' ? (
          roleCardText(action, state)
        ) : gist ? (
          // Plan item 936: 'Buy Tide Tables' one name line (it wraps only when long), its ability under it in words
          <span className="action-name">
            <BuyVerb text={text} />
          </span>
        ) : (
          <BuyVerb text={text} />
        )}
        {gist && (
          // (data-long: more than a phone card's face holds under a two-line name; the phone keeps 'Buy' and the price)
          <span className="action-effect action-effect-ability" aria-hidden="true" data-long={gist.length > 15 || text.replace(/^(Buy|Scheme:) /, '').length > 18 ? '' : undefined}>
            {gist}
          </span>
        )}
      </span>
      {action.kind === 'role' ? ROLE_FREE_CHIP : <ActionCostChip cost={cost} was={action.kind === 'invest' ? eventWasPrice(state, action.improvementId) : undefined} />}
    </button>
  )
}

// Plan item 320: an invest card's picture is the Improvement's own vignette scene, varied by its place among the
// Improvements that share its tag (InvestArt).
function investMotif(improvementId: string) {
  const card = IMPROVEMENTS_BY_ID.get(improvementId)
  return card ? vignetteFor(card) : undefined
}
const INVEST_VARIANT: Map<string, number> = (() => {
  const seen = new Map<string, number>()
  const out = new Map<string, number>()
  for (const card of IMPROVEMENTS) {
    const kind = vignetteFor(card)
    const n = seen.get(kind) ?? 0
    out.set(card.id, n)
    seen.set(kind, n + 1)
  }
  return out
})()

// AAA UI M4 (aaa-ui-specs.md "cathnivore" 4.2): a label that ends in its own cost ("Invest: buy Cold
// Store (5 Marks)") shows the cost once, in the price-tag chip; the button keeps the full label as its
// accessible name through aria-label, so every e2e name regex (`/^Invest/`) still matches.
const TRAILING_COST = /\s*\(\d+ (?:Marks?|Produce|Goodwill)\)$/
function chipLabel(label: string, hasChip: boolean): { text: string; aria?: string } {
  if (!hasChip || !TRAILING_COST.test(label)) return { text: label }
  // Under the INVEST head the verb is already said: "Buy Cold Store" fits the key on one line.
  return { text: label.replace(TRAILING_COST, '').replace(/^Invest: buy /, 'Buy '), aria: label }
}

// A region-targeting group (e.g. "Supply: remove 2 Outlets…") can cover several regions whose actual
// cost differs (Supply's per-Outlet Produce cost varies by region type and Improvements, SPEC 7) — the
// group button itself doesn't commit to a region yet, so it can only show one number if every entry in
// the group would actually cost the same. Mixed costs fall back to no chip rather than a misleading one.
function uniformGroupCost(
  entries: { index: number }[],
  actions: Action[],
  state: GameState,
): { resource: ResourceKind; amount: number } | undefined {
  const first = actionCost(actions[entries[0]!.index]!, state)
  if (!first) return undefined
  const uniform = entries.every((e) => {
    const c = actionCost(actions[e.index]!, state)
    return c && c.resource === first.resource && c.amount === first.amount
  })
  return uniform ? first : undefined
}

/**
 * Plan item 48: a win's headline. A Quick Game frees all of Marrow; a campaign chapter frees its own home regions,
 * so it names them ("Highmoor and Brindle Hills are free.") rather than claiming the whole Republic.
 */
function winHeadline(chapterId: string | undefined): string {
  // The last chapter, Kingsmarket, is the one that frees the whole Republic.
  const homes = chapterId && chapterId !== 'kingsmarket' ? CHAPTER_HOMES[chapterId] : undefined
  if (!homes?.length) return 'You liberated Marrow.'
  const names = homes.map((id) => REGIONS[id].name)
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
  return `${list} ${names.length > 1 ? 'are' : 'is'} free.`
}

/** Plan item 104: a disabled action's reason. Its lead ('Need ') and tail (' to remove') are their own spans so the
 *  phone dock's narrow card can drop them ('2 more Marks', 'No Outlets left') instead of cutting the words. */
function WhyNot({ text }: { text: string }) {
  const lead = text.startsWith('Need ') ? 'Need ' : ''
  const tail = / to remove$/.test(text) ? ' to remove' : ''
  return (
    <span className="action-why-not">
      {lead && <span className="why-lead">{lead}</span>}
      {text.slice(lead.length, text.length - tail.length)}
      {tail && <span className="why-tail">{tail}</span>}
    </span>
  )
}

/** Plan item 100: a plan card's target line, each region drawn as a chip (the words stay the accessible text). */
function TargetLine({ line, names }: { line: string; names: string[] }) {
  return (
    <>
      {splitTarget(line, names).map((part, i) =>
        part.region ? (
          <span key={i} className="plan-chip">
            {part.text}
          </span>
        ) : part.sep ? (
          <span key={i}>
            <span className="visually-hidden">,</span>{' '}
          </span>
        ) : (
          part.text
        ),
      )}
    </>
  )
}

export default function Game({ initial, seed, mode, onExit, onPlayAgain, onNewGame, onChapterEnd, tutorialSteps, guided, onTutorialDone, midGameScenes, chapterId, initialDismissedMidScenes, initialSavingFor }: Props) {
  const [state, setState] = useState(initial)
  // Plan item 929: the closing night's primary action (Play again or Continue) takes focus as it appears, so a keyboard
  // player reaches it at once (the board's regions come before it in the page).
  const endPrimaryRef = useRef<HTMLButtonElement>(null)
  const ended = !!state.result
  useEffect(() => {
    if (ended) endPrimaryRef.current?.focus({ preventScroll: true })
  }, [ended])
  const [sellPick, setSellPick] = useState<{ key: string; count: 1 | 2 | 3 } | null>(null)
  const layoutRef = useScrollCues()
  // The tutorial step whose note the player folded away (phone); a new step opens again.
  const [tipCollapsedAt, setTipCollapsedAt] = useState<number | null>(null)
  // ROADMAP 10's HUD tick animation (see `useHudTick`'s own comment) — called unconditionally here,
  // before any of this component's early returns (pass-device, end screen, tutorial rules), so the Rules
  // of Hooks hold regardless of which branch below actually renders.
  const roundTick = useHudTick(state.round)
  // Plan item 476: a new round means the Harvest just paid out; stage it (the state's production is what it paid).
  // The active producer's counts hold back what is still in flight and tick up as each good lands on them.
  const [harvest, setHarvest] = useState<{ round: number; goods: HarvestGood[] } | null>(null)
  const [harvestHeld, setHarvestHeld] = useState<Record<ResourceKind, number> | null>(null)
  const harvestRound = useRef(state.round)
  useLayoutEffect(() => {
    if (state.round > harvestRound.current && !state.result) {
      const goods = harvestSources(state)
      const held = { produce: 0, marks: 0, goodwill: 0 }
      for (const g of goods) if (g.producer === state.activeProducer) held[g.unit] += 1
      setHarvest({ round: state.round, goods })
      setHarvestHeld(held)
    }
    harvestRound.current = state.round
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.round])
  const endHarvest = useCallback(() => {
    setHarvest(null)
    setHarvestHeld(null)
  }, [])
  const landHarvest = useCallback((unit: ResourceKind) => setHarvestHeld((h) => (h ? { ...h, [unit]: Math.max(0, h[unit] - 1) } : h)), [])
  const riftTick = useHudTick(state.rift)
  const realResources = state.producers[state.activeProducer]?.resources
  const activeResources = realResources && harvestHeld ? { produce: realResources.produce - harvestHeld.produce, marks: realResources.marks - harvestHeld.marks, goodwill: realResources.goodwill - harvestHeld.goodwill } : realResources
  const produceTick = useHudTick(`${state.activeProducer}:${activeResources?.produce}`)
  const marksTick = useHudTick(`${state.activeProducer}:${activeResources?.marks}`)
  const goodwillTick = useHudTick(`${state.activeProducer}:${activeResources?.goodwill}`)
  const activeProduction = state.producers[state.activeProducer]?.production
  const produceIncomeTick = useIncomeTick(state.activeProducer, activeProduction?.produce ?? 0)
  const marksIncomeTick = useIncomeTick(state.activeProducer, activeProduction?.marks ?? 0)
  const goodwillIncomeTick = useIncomeTick(state.activeProducer, activeProduction?.goodwill ?? 0)
  const cathLogSeenRef = useRef(0)
  // Plan item 276: the pose she strikes with a reaction, held a few seconds, then back to her resting pose.
  const [cathPose, setCathPose] = useState<CathPoseId | null>(null)
  const poseTimerRef = useRef(0)
  const [poseTick, setPoseTick] = useState(0)
  const strikePose = useCallback((reaction: CathReaction) => {
    setCathPose(CATH_REACTION_POSE[reaction])
    setPoseTick((t) => t + 1)
    window.clearTimeout(poseTimerRef.current)
    poseTimerRef.current = window.setTimeout(() => setCathPose(null), 5000)
  }, [])
  useEffect(() => () => window.clearTimeout(poseTimerRef.current), [])
  // Plan item 436: each reaction plays a short visible beat on her table figure (a hop, a flinch, a lean, a tilt),
  // keyed so the same reaction twice replays it; after a quiet spell she settles into an idle beat.
  const [cathBeat, setCathBeat] = useState<{ kind: CathReaction | 'idle'; n: number }>({ kind: 'greeting', n: 0 })
  const beat = useCallback((kind: CathReaction | 'idle') => setCathBeat((b) => ({ kind, n: b.n + 1 })), [])
  useEffect(() => {
    if (cathBeat.kind === 'idle') return
    const t = window.setTimeout(() => beat('idle'), 30000)
    return () => window.clearTimeout(t)
  }, [cathBeat, beat])
  const [cathReaction, setCathReaction] = useState<{ expression: CathExpression; line: string }>(() => ({
    expression: CATH_REACTION_EXPRESSION.greeting,
    // Plan item 144: a game in a market week opens on Cath naming it (the event's own line, in her voice).
    line: initial.config.marketEvent && initial.round === 1 && initial.actionHistory.length === 0 ? MARKET_EVENTS[initial.config.marketEvent].banner : cathLine('greeting', String(seed)),
  }))
  // A reloaded guided game picks the script up just after the last action it already took.
  const [tutorialIndex, setTutorialIndex] = useState(() =>
    guided && tutorialSteps ? resumeIndex(tutorialSteps, initial.actionHistory.length) : 0,
  )
  // The guided tutorial ends early when skipped, or if the board ever stops matching the script.
  const [guidedEnded, setGuidedEnded] = useState(false)
  const [dismissedMidScenes, setDismissedMidScenes] = useState<string[]>(initialDismissedMidScenes ?? [])
  // Plan item 183: the Not-yet shelf's pinned goal per producer, and whether the folded shelf is open.
  const [savingFor, setSavingFor] = useState<NonNullable<SavedGame['savingFor']>>(initialSavingFor ?? {})
  const [shelfOpen, setShelfOpen] = useState(false)
  // The goal that just became affordable, lifting into the hand.
  const [goalLift, setGoalLift] = useState<string | null>(null)
  const aiProducerRef = useRef<ProducerId | null>(mode === 'solo' ? initial.config.producers[1] ?? null : null)
  const autoplayRef = useRef(isE2EAutoplay())
  const isDesktop = useIsDesktopLayout()
  const deskTableCath = useMedia(TABLE_CATH_QUERY)
  const deskWing = useMedia(DESK_WING_QUERY)
  const phoneTableCath = useMedia(PHONE_TABLE_CATH_QUERY)
  const phoneCathFigure = useMedia(PHONE_CATH_FIGURE_QUERY)
  const phoneTableFirst = useMedia(PHONE_TABLE_FIRST_QUERY) && phoneTableCath
  // Plan item 614: the end screen's producers stand half length at a desktop table, as busts elsewhere.
  const deskEnd = useMedia(END_DESK_QUERY)
  const tableCath = deskTableCath || phoneTableCath
  const bubbleSuggest = useMedia(TABLE_CATH_TALL_QUERY)
  // Plan item 535: a shorter desktop table queues her tip after her line in the one bubble (see the bubble below).
  const [tipTurnRaw, setTipTurn] = useState(false)
  /** Plan item 958: the tip a tap on her brought back to a table-first phone's dock (keyed by the move she means). */
  const [dockTipKey, setDockTipKey] = useState<string | null>(null)
  const tipPointerRef = useRef('')
  const tableCathRef = useRef<HTMLElement>(null)
  const [cathCramped, setCathCramped] = useState(false)
  useEffect(() => {
    const el = tableCathRef.current
    if (!deskTableCath || !el || typeof ResizeObserver === 'undefined') { setCathCramped(false); return }
    const ro = new ResizeObserver(() => setCathCramped(el.clientHeight > 0 && el.clientHeight < CATH_COLUMN_MIN))
    ro.observe(el)
    return () => ro.disconnect()
  }, [deskTableCath])
  // Plan item 958: an upright phone queues her tip into the dock's bubble the same way (the card strip has no room for it).
  const tipQueue = (deskTableCath && (!bubbleSuggest || cathCramped)) || phoneTableCath
  useEffect(() => {
    setTipTurn(false)
    if (!tipQueue) return
    const t = window.setTimeout(() => setTipTurn(true), CATH_TIP_DELAY_MS)
    return () => window.clearTimeout(t)
  }, [cathReaction.line, tipQueue])
  const tipTurn = tipQueue && tipTurnRaw
  // Plan item 149: the same sizes hold the hand of cards at the table's edge.
  const handOnTable = deskTableCath
  // Plan item 302: on a phone every playable card stays in reach. The row still swipes, but each card is sticky on
  // both sides: one swiped past waits at the left edge and one not reached yet at the right, each showing a 24 px
  // strip of itself (`--stick-l`, `--stick-r`, read by table.css), so the whole hand is in view at once. The NOT
  // YET deck after them scrolls as before. A tap on a strip brings that card to the front; it doesn't play it.
  useLayoutEffect(() => {
    const row = document.querySelector<HTMLElement>('.action-tray .actions')
    if (!row) return
    const cards: HTMLElement[] = []
    // Plan item 368: on the phone counter (390x844 and taller) the hand is a plain row of narrow cards, three whole
    // faces in view, not one face and a run of spines.
    if (!handOnTable && !isE2EHandFanOff() && matchMedia('(max-width: 1023.98px)').matches && !matchMedia(PHONE_TABLE_CATH_QUERY).matches) {
      for (const c of Array.from(row.children) as HTMLElement[]) {
        if (c.matches('.action-head-later')) break
        if (c.matches('.action-item')) cards.push(c)
      }
    }
    for (const c of Array.from(row.querySelectorAll<HTMLElement>(':scope > [data-peek]'))) {
      if (!cards.includes(c)) {
        delete c.dataset.peek
        delete c.dataset.stack
      }
    }
    if (cards.length < 2) {
      for (const c of cards) {
        delete c.dataset.peek
        delete c.dataset.stack
      }
      return
    }
    // The right stack's offsets come from each card's width, so cards a few px wider or narrower still show even strips.
    const widths = cards.map((c) => c.offsetWidth)
    const rcs = getComputedStyle(row)
    const inner = row.clientWidth - parseFloat(rcs.paddingLeft || '0') - parseFloat(rcs.paddingRight || '0')
    const peek = Math.max(HAND_PEEK, Math.floor((inner - Math.max(...widths)) / (cards.length - 1)))
    if (row.dataset.peekPx !== String(peek)) row.dataset.peekPx = String(peek)
    let inset = 0
    for (let i = cards.length - 1; i >= 0; i--) {
      const c = cards[i]!
      c.dataset.peek = ''
      // The name a strip shows down its edge while the card is off the front (table.css).
      const name = (c.querySelector('.action-label')?.textContent ?? '').replace(/\s+/g, ' ').trim()
      if (c.dataset.spine !== name) c.dataset.spine = name
      c.style.setProperty('--stick-l', `${i * peek}px`)
      c.style.setProperty('--stick-r', `${inset}px`)
      if (i > 0) inset += peek + widths[i]! - widths[i - 1]!
    }
    stackHand(row)
  })
  useEffect(() => {
    const row = document.querySelector<HTMLElement>('.action-tray .actions')
    if (!row) return
    // A card that isn't the front one is only brought forward: its press, release and click all stop here (hand
    // cards also drag, on pointer events), so it is never played or armed from its strip.
    let held: HTMLElement | null = null
    const covered = (e: Event) => {
      const card = (e.target as HTMLElement | null)?.closest<HTMLElement>('.action-item[data-peek]')
      if (!card || card.parentElement !== row) return null
      const r = card.getBoundingClientRect()
      return card.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) ? null : card
    }
    const swallow = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
    }
    const onDown = (e: PointerEvent) => {
      held = covered(e)
      if (held) swallow(e)
    }
    const onUpOrClick = (e: Event) => {
      const card = held ?? covered(e)
      if (!card) return
      swallow(e)
      if (e.type === 'click') {
        held = null
        const peers = [...row.querySelectorAll<HTMLElement>(':scope > .action-item[data-peek]')]
        bringToFront(row, card, peers.indexOf(card))
      }
    }
    const onScroll = () => stackHand(row)
    row.addEventListener('pointerdown', onDown, true)
    row.addEventListener('pointerup', onUpOrClick, true)
    row.addEventListener('click', onUpOrClick, true)
    row.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      row.removeEventListener('pointerdown', onDown, true)
      row.removeEventListener('pointerup', onUpOrClick, true)
      row.removeEventListener('click', onUpOrClick, true)
      row.removeEventListener('scroll', onScroll)
    }
  })
  // Plan item 519: a card only partly in view (face down, `data-cut-right`, useScrollCues) is brought into view by a
  // tap, never played blind. Measured at the tap, not from the attribute, which is re-set a frame after a scroll.
  useEffect(() => {
    const row = document.querySelector<HTMLElement>('.action-tray .actions')
    if (!row || isDesktop) return
    let held: HTMLElement | null = null
    const partial = (e: Event) => {
      const card = (e.target as HTMLElement | null)?.closest<HTMLElement>('.action-item')
      if (!card || card.parentElement !== row || card.dataset.peek !== undefined || card.dataset.fan !== undefined) return null
      if (card.matches(':focus-within')) return null
      const r = card.getBoundingClientRect()
      const s = row.getBoundingClientRect()
      return r.left < Math.max(s.left, 0) - 3 || r.right > Math.min(s.right, window.innerWidth) + 3 ? card : null
    }
    const swallow = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
    }
    const onDown = (e: PointerEvent) => {
      held = partial(e)
      if (held) swallow(e)
    }
    const onUpOrClick = (e: Event) => {
      const card = held ?? partial(e)
      if (!card) return
      swallow(e)
      if (e.type === 'click') {
        held = null
        card.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: loadSettings().animations ? 'smooth' : 'auto' })
      }
    }
    row.addEventListener('pointerdown', onDown, true)
    row.addEventListener('pointerup', onUpOrClick, true)
    row.addEventListener('click', onUpOrClick, true)
    return () => {
      row.removeEventListener('pointerdown', onDown, true)
      row.removeEventListener('pointerup', onUpOrClick, true)
      row.removeEventListener('click', onUpOrClick, true)
    }
  })
  // Plan item 405: on the phone counter (390x844 and taller) the playable cards are a fanned dock: each lies over the
  // one before, showing its left strip (family seal and price), and one card is lifted whole, 140 px+ wide with its
  // name, price and 'i'. A tap on a strip lifts that card (it doesn't play it); a tap on the lifted card plays it.
  // Cath's suggested card is the one lifted after each move (item 177). Where the row can't hold every strip at
  // 30 px the fan scrolls sideways; the Saving for deck follows it.
  const fanStateRef = useRef<unknown>(null)
  useLayoutEffect(() => {
    const row = document.querySelector<HTMLElement>('.action-tray .actions')
    if (!row) return
    const on = !isDesktop && phoneTableCath && !isE2EHandFanOff()
    const cards = on ? fanCards(row) : []
    if (cards.length < 2) {
      for (const c of row.querySelectorAll<HTMLElement>(':scope > [data-fan]')) clearFan(c)
      delete row.dataset.fan
      delete row.dataset.fanWhole
      delete row.dataset.fanLiftAt
      row.style.removeProperty('--fan-strip')
      row.style.removeProperty('--fan-stub-ml')
      return
    }
    if (fanStateRef.current !== state) {
      fanStateRef.current = state
      delete row.dataset.lift
      layFan(row, cards)
      // a new turn's fan starts at its first card (the plain row had scrolled her card into view), as far along as
      // her lifted card needs to stand whole (plan item 701)
      row.scrollTo({ left: 0, behavior: 'auto' })
      showLiftedSoon(row)
      return
    }
    layFan(row, cards)
  })
  useEffect(() => {
    const row = document.querySelector<HTMLElement>('.action-tray .actions')
    if (!row || row.dataset.fan === undefined) return
    // Plan item 650: while cards lie past the row's right edge, the edge fades (CSS on data-more), so the swiped
    // row says it goes on; scrolled to its end, the last card stands whole.
    const more = () => row.toggleAttribute('data-more', row.scrollLeft + row.clientWidth < row.scrollWidth - 4)
    more()
    row.addEventListener('scroll', more, { passive: true })
    window.addEventListener('resize', more)
    const unmore = () => {
      row.removeEventListener('scroll', more)
      window.removeEventListener('resize', more)
      row.removeAttribute('data-more')
    }
    let held: HTMLElement | null = null
    const strip = (e: Event) => {
      const card = (e.target as HTMLElement | null)?.closest<HTMLElement>('.action-item[data-fan]')
      return card && card.parentElement === row && card.dataset.lifted === undefined ? card : null
    }
    const swallow = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
    }
    const lift = (card: HTMLElement) => {
      row.dataset.lift = card.dataset.fan ?? ''
      layFan(row, fanCards(row))
      showLiftedSoon(row)
    }
    const onDown = (e: PointerEvent) => {
      held = strip(e)
      if (held) swallow(e)
    }
    const onUpOrClick = (e: Event) => {
      // Plan item 978: a tap on the not-yet stub at the whole fan's end brings the pile into view (the count plate
      // then shows, to come back)
      const stub = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('.action-head-later')
      if (e.type === 'click' && stub && stub.parentElement === row && row.dataset.fanWhole !== undefined) {
        swallow(e)
        const smooth = loadSettings().animations && !matchMedia('(prefers-reduced-motion: reduce)').matches
        row.scrollTo({ left: stub.offsetLeft - 8, behavior: smooth ? 'smooth' : 'auto' })
        return
      }
      const card = held ?? strip(e)
      if (!card) return
      swallow(e)
      if (e.type === 'click') {
        held = null
        lift(card)
        card.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true })
      }
    }
    // Keyboard: a card's button taking focus lifts it, so Tab walks the fan card by card.
    const onFocus = (e: FocusEvent) => {
      const card = strip(e)
      if (card) lift(card)
    }
    row.addEventListener('pointerdown', onDown, true)
    row.addEventListener('pointerup', onUpOrClick, true)
    row.addEventListener('click', onUpOrClick, true)
    row.addEventListener('focusin', onFocus)
    return () => {
      row.removeEventListener('pointerdown', onDown, true)
      row.removeEventListener('pointerup', onUpOrClick, true)
      row.removeEventListener('click', onUpOrClick, true)
      row.removeEventListener('focusin', onFocus)
      unmore()
    }
  })
  // Plan item 149: the hand fans out from its middle: outer cards tilt and dip a little, like cards held.
  const fanKeyRef = useRef('')
  // Plan item 779: the tight-name check below runs after the fan in the same commit and can change a card's name size
  // (16 px to 14 px at 1440x900); the fan is laid out again then, so its strip and overlap checks read the real faces.
  const refanRef = useRef<(() => void) | null>(null)
  // Plan item 832: a one-row deal that couldn't clear a long name (below) is retried once the tight-name check has set
  // the names' real size; only if it still fails does the hand go to rows.
  const dealFailRef = useRef(false)
  useLayoutEffect(() => {
    if (!handOnTable) {
      fanKeyRef.current = ''
      return
    }
    // (`again`: the re-lay after the tight-name check keeps the first lay's one row or rows)
    const fan = (again = false, forceRows = false): void => {
    const hand = document.querySelector<HTMLElement>('.table-hand')
    const cards = [...document.querySelectorAll<HTMLElement>('.table-hand .action-item')]
    if (!hand || cards.length === 0) return
    dealFailRef.current = false
    // Plan item 154: every card keeps its whole face. Cards overlap by at most a fifth of a card; a turn with more
    // cards than one row holds that way lays them out as two rows of shorter, landscape cards (`data-rows`), each
    // still showing its picture, whole name and cost. Cards sit at measured spots (`--x`, `--y`), not in a flex
    // row, so nothing can squeeze them.
    const cs = getComputedStyle(hand)
    const padL = parseFloat(cs.paddingLeft)
    const padB = parseFloat(cs.paddingBottom)
    const room = hand.clientWidth - padL - parseFloat(cs.paddingRight)
    const LAP = 6
    const plan = (rows: number, widths: number[]) => {
      const per = Math.ceil(cards.length / rows)
      const out: { from: number; to: number; step: number; width: number }[] = []
      for (let from = 0; from < cards.length; from += per) {
        const to = Math.min(cards.length, from + per)
        const ws = widths.slice(from, to)
        const sum = ws.reduce((x, y) => x + y, 0)
        const n = ws.length
        const step = n > 1 ? Math.min(-LAP, (room - sum) / (n - 1)) : 0
        out.push({ from, to, step, width: sum + step * (n - 1) })
      }
      return out
    }
    const fits = (rows: ReturnType<typeof plan>, widths: number[]) =>
      rows.every((row) => row.step >= -0.2 * Math.min(...widths) - 0.01 && row.width <= room + 0.5)
    // Plan item 177: a card whose name runs past its face is dealt wider; where that would break the row, its name
    // is set tighter instead (`data-dense`: a smaller picture and a 12 px name). Then everything is measured.
    const overflows = (c: HTMLElement) => {
      const face = c.querySelector<HTMLElement>(':scope > button:first-child, .action-card-draggable')
      return !!face && face.scrollHeight > face.clientHeight + 1
    }
    const widen = () => {
      for (const c of cards) { delete c.dataset.wide; delete c.dataset.dense; delete c.dataset.terse; c.style.setProperty('--lap', '0px') }
      // Plan item 936: an Invest card's ability line is the first thing a full face gives up (`data-terse`), before
      // the card is dealt wider or its name set tighter (a long name, or a row's short cards)
      for (const c of cards)
        if (overflows(c) && c.querySelector('.action-effect-ability')) {
          c.dataset.terse = ''
        }
      for (const c of cards) if (overflows(c)) c.dataset.wide = ''
      // Item 218: a name that runs three lines under the picture window can still spill from a wide card; set it tighter.
      for (const c of cards) if (c.dataset.wide !== undefined && overflows(c)) c.dataset.dense = ''
    }
    const wasRows = hand.dataset.rows !== undefined
    delete hand.dataset.rows
    hand.style.removeProperty('--hand-card-w')
    // Plan item 393: one row's cards are dealt as wide as the row allows at about an eighth's overlap (124 to 168 px), so a
    // short hand reads as full-size cards on the table's edge, not a strip of 125 px tiles.
    const n1 = cards.length
    hand.style.setProperty('--hand-card-w1', `${Math.max(124, Math.min(168, Math.floor(room / (n1 - 0.12 * (n1 - 1)))))}px`)
    widen()
    let widths = cards.map((c) => c.offsetWidth)
    let rows = plan(1, widths)
    if (!fits(rows, widths) && cards.some((c) => c.dataset.wide !== undefined)) {
      for (const c of cards) if (c.dataset.wide !== undefined) { delete c.dataset.wide; c.dataset.dense = '' }
      widths = cards.map((c) => c.offsetWidth)
      rows = plan(1, widths)
    }
    if (forceRows || (again ? wasRows : !fits(rows, widths))) {
      hand.dataset.rows = '2'
      widen()
      widths = cards.map((c) => c.offsetWidth)
      for (let r = 2; r <= 4; r++) {
        rows = plan(r, widths)
        if (fits(rows, widths)) break
      }
      // Plan item 312: in rows no card lies over another: every card takes the widest width that fits its row with
      // an 8 px gap (a wide card 19% more), set as --hand-card-w (table.css), and the rows are laid out again.
      const GAP = 8
      let w = window.innerWidth < 1400 ? 186 : 214
      for (const row of rows) {
        const m = row.to - row.from
        const wides = cards.slice(row.from, row.to).filter((c) => c.dataset.wide !== undefined).length
        w = Math.min(w, (room - GAP * (m - 1)) / (m + 0.19 * wides))
      }
      hand.style.setProperty('--hand-card-w', `${Math.floor(w)}px`)
      widths = cards.map((c) => c.offsetWidth)
      rows = rows.map((row) => {
        const ws = widths.slice(row.from, row.to)
        const sum = ws.reduce((x, y) => x + y, 0)
        const n = ws.length
        const step = n > 1 ? Math.min(GAP, (room - sum) / (n - 1)) : 0
        return { ...row, step, width: sum + step * (n - 1) }
      })
    }
    // Plan item 664: a one-row tray's card rises on hover/focus (and transitions back), so its resting height comes from
    // table.css (--rest-h), never from a card the pointer happens to be over while the hand is laid out.
    const restH = (c: HTMLElement) => parseFloat(getComputedStyle(c).getPropertyValue('--rest-h')) || c.offsetHeight
    const cardH = Math.max(...cards.map(restH))
    const rowStep = cardH + 6
    // Set on the parent so the spacer that holds the hand's place while it steps away (item 190) keeps its height:
    // on the hand itself the spacer fell back to 140 px, and the board jumped 34 px on Hollowell's turn after the
    // painted cards (item 218) grew taller.
    // Plan item 501: the hand's foot below its cards (12 px; the tall-desktop table takes 6: table.css `--hand-foot`).
    const foot = parseFloat(cs.getPropertyValue('--hand-foot')) || 12
    ;(hand.parentElement ?? hand).style.setProperty('--hand-h', `${Math.round(cardH + (rows.length - 1) * rowStep + padB + foot)}px`)
    // Plan item 312: where each row's shelf plank runs (table.css .table-hand[data-rows]::before).
    hand.style.setProperty('--row-step', `${rowStep}px`)
    hand.style.setProperty('--pad-b', `${padB}px`)
    // a big deal takes three or four rows, each on its own plank
    if (hand.dataset.rows !== undefined) hand.dataset.rowCount = String(rows.length)
    else delete hand.dataset.rowCount
    // Plan item 879: at 1240-1399 px the scoreboard hangs over Cath's column only while the hand lies in one row (a
    // two-row hand lifts her counter, table.css); an attribute on the table, not a :has() rule over it (item 760).
    hand.closest('.game')?.toggleAttribute('data-hand-rows', hand.dataset.rows !== undefined)
    rows.forEach((row, r) => {
      const n = row.to - row.from
      const mid = (n - 1) / 2
      // Plan item 393: one row is held to the right, its last card a short step from the face-down pile at the rail's
      // foot (centred, a short deal left a gap of 80 px or more before the pile).
      let x = padL + Math.max(0, rows.length === 1 ? room - row.width : (room - row.width) / 2)
      // The first row is the upper one; the last sits at the table's edge.
      const y = padB + (rows.length - 1 - r) * rowStep
      for (let i = row.from; i < row.to; i++) {
        const card = cards[i]!
        const off = mid === 0 || rows.length > 1 ? 0 : (i - row.from - mid) / Math.max(mid, 3)
        card.style.setProperty('--fan', `${(off * 4).toFixed(2)}deg`)
        card.style.setProperty('--rise', rows.length > 1 ? '0px' : `${Math.round(-(1 - off * off) * 8)}px`)
        card.style.setProperty('--x', `${x.toFixed(1)}px`)
        card.style.setProperty('--y', `${y}px`)
        // Item 217: the name keeps clear of the strip the next card covers (a card's face never runs under it).
        card.style.setProperty('--lap', i < row.to - 1 ? `${Math.max(0, Math.round(-row.step))}px` : '0px')
        // Plan item 398: the 'i' keeps clear of the next card even when the name takes the strip back (below).
        card.style.setProperty('--lap-i', i < row.to - 1 ? `${Math.max(0, Math.round(-row.step))}px` : '0px')
        x += widths[i]! + row.step
      }
    })
    // A name that no longer fits its face with the strip kept is set tighter first (item 218: the picture window
    // leaves less height); only then does it take the strip back (it's still read whole).
    for (const c of cards) if (overflows(c)) c.dataset.dense = ''
    const open = new Set<number>()
    cards.forEach((c, i) => { if (overflows(c)) { c.style.setProperty('--lap', '0px'); if (i < cards.length - 1) open.add(i) } })
    // Plan item 566: a card that took its strip back is never covered there: in one row the next card is dealt clear
    // of it, the others overlapping a little more to make the room (at most a fifth of a card, as ever). The 1440x900
    // critique's 'Harbour Stall Licence' ran under Graft.
    // Plan item 832: where no such deal fits (the others would overlap past a fifth, or another name would run off its
    // face), the hand goes to two rows, where no card lies over another: seed 4's 'Buy Letterpress Flyers' ran 7 px
    // under the next card at 1440x900.
    let dealt = open.size === 0
    if (rows.length === 1 && open.size > 0) {
      const n = cards.length
      const sum = widths.reduce((x, y) => x + y, 0)
      const CLEAR = 2
      const rest = n - 1 - open.size
      const step = rest > 0 ? Math.min(-LAP, (room - sum - CLEAR * open.size) / rest) : 0
      if (rest === 0 || step >= -0.2 * Math.min(...widths) - 0.01) {
        const width = sum + CLEAR * open.size + step * rest
        const was = cards.map((c) => ['--x', '--lap', '--lap-i'].map((k) => c.style.getPropertyValue(k)))
        let x = padL + Math.max(0, room - width)
        cards.forEach((card, i) => {
          card.style.setProperty('--x', `${x.toFixed(1)}px`)
          const s = i === n - 1 ? 0 : open.has(i) ? CLEAR : step
          if (!open.has(i)) {
            card.style.setProperty('--lap', i < n - 1 ? `${Math.max(0, Math.round(-s))}px` : '0px')
            card.style.setProperty('--lap-i', i < n - 1 ? `${Math.max(0, Math.round(-s))}px` : '0px')
          }
          x += widths[i]! + s
        })
        // the others overlap more now: if that pushes another name off its face, the deal stays as it was
        if (cards.some((c, i) => !open.has(i) && i < n - 1 && overflows(c)))
          cards.forEach((c, i) => ['--x', '--lap', '--lap-i'].forEach((k, j) => c.style.setProperty(k, was[i]![j]!)))
        else dealt = true
      }
      if (!dealt && !forceRows) {
        if (again) fan(true, true)
        else dealFailRef.current = true
      }
    }
    }
    refanRef.current = () => fan(true)
    const key = handKey(document.querySelector<HTMLElement>('.table-hand'), [...document.querySelectorAll<HTMLElement>('.table-hand .action-item')])
    if (!key || key !== fanKeyRef.current) {
      fanKeyRef.current = key
      fan()
    }
    const onResize = () => {
      fan()
      if (dealFailRef.current) fan(true)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  })
  // Plan item 155: each seated producer takes the free spot in the map frame furthest from Cath (and from the
  // other producer), clear of every hex, name plaque, prop, the event ticket, the map key and Cath herself.
  useLayoutEffect(() => {
    // Plan item 387: a phone seats them at the counter (CathDock), not in the map frame.
    if (!deskTableCath) return
    const seat = () => {
      const wrap = document.querySelector<HTMLElement>('.map-wrap')
      const people = [...document.querySelectorAll<HTMLElement>('.table-producers .table-producer')]
      if (!wrap || people.length === 0) return
      const w = wrap.getBoundingClientRect()
      const rect = (e: Element) => e.getBoundingClientRect()
      const obstacles: DOMRect[] = [
        ...[...wrap.querySelectorAll('.region-hex')].map((h) => rect(h.querySelector('polygon') ?? h)),
        ...[...wrap.querySelectorAll('.region-plaque, .table-prop, .event-ticket, .seal-card, .map-key, .table-cath-line, .table-cath-figure, .map-overlay-btn')].map(rect),
      ].filter((r) => r.width > 0 && r.height > 0)
      const cath = wrap.querySelector('.table-cath-figure')
      if (!phoneTableCath) {
        // The crates stay on the rim in front of them, so they are no obstacle here.
        const standing = [
          ...[...wrap.querySelectorAll('.region-hex')].map((h) => rect(h.querySelector('polygon') ?? h)),
          ...[...wrap.querySelectorAll('.region-plaque, .table-prop:not(.produce-crates), .event-ticket, .seal-card, .map-key, .table-cath-line, .table-cath-figure, .map-overlay-btn')].map(rect),
        ].filter((r) => r.width > 0 && r.height > 0)
        // Plan item 780: Pell's portrait wing runs down the cloth's right edge; nobody stands in it or right under it (a
        // speaker's bubble drops into the empty top of their box to clear it, see ProducerLine).
        const wing = document.querySelector('[data-desk-wing] .rival')
        const wr = wing ? rect(wing) : null
        if (wr && wr.width > 0 && wr.top < w.bottom && wr.right > w.left) standing.push(new DOMRect(wr.left, wr.top, wr.width, wr.height + 40))
        const hexBoxes = [...wrap.querySelectorAll('.region-hex')].map((h) => rect(h.querySelector('polygon') ?? h)).filter((r) => r.width > 0 && r.height > 0)
        standProducers(wrap, people, standing, cath ? rect(cath).height : 300, hexBoxes)
        return
      }
      const cathX = cath ? rect(cath).left + rect(cath).width / 2 : w.left
      const PAD = 6
      const taken: { x: number; y: number; w: number; h: number }[] = []
      for (const person of people) {
        // Full size where the frame has room; a smaller bust (down to 60%) before none at all.
        let best = null as { x: number; y: number; score: number } | null
        let pw = 0
        let ph = 0
        for (const k of [1, 0.88, 0.76, 0.6]) {
        person.style.setProperty('--seat-k', String(k))
        pw = person.offsetWidth
        ph = person.offsetHeight
        for (let y = w.top + PAD; y + ph <= w.bottom - PAD; y += 4)
          for (let x = w.left + PAD; x + pw <= w.right - PAD; x += 4) {
            const hit = (o: { left: number; top: number; right: number; bottom: number }) =>
              x < o.right + 3 && o.left - 3 < x + pw && y < o.bottom + 3 && o.top - 3 < y + ph
            if (obstacles.some(hit)) continue
            if (taken.some((t) => hit({ left: t.x, top: t.y, right: t.x + t.w, bottom: t.y + t.h }))) continue
            const cx = x + pw / 2
            const score = Math.abs(cx - cathX) + taken.reduce((acc, t) => acc + Math.hypot(cx - (t.x + t.w / 2), y - t.y) * 0.5, 0) - y * 0.05
            if (!best || score > best.score) best = { x, y, score }
          }
        if (best) break
        }
        if (best) {
          taken.push({ x: best.x, y: best.y, w: pw, h: ph })
          person.style.setProperty('--seat-x', `${(best.x - w.left).toFixed(0)}px`)
          person.style.setProperty('--seat-y', `${(best.y - w.top).toFixed(0)}px`)
          delete person.dataset.unseated
        } else person.dataset.unseated = ''
      }
    }
    seat()
    const ro = new ResizeObserver(seat)
    const wrap = document.querySelector('.map-wrap')
    if (wrap) ro.observe(wrap)
    return () => ro.disconnect()
  }, [deskTableCath, phoneTableCath, state.config.producers])
  // Item 708 grew Pell to 120 px in the cloth's top-left; on a chapter's board a region's name plate can stand there
  // (Word of Mouth's Highmoor at 1440x900: 'Hig' under his frame). He steps down a size at a time until clear of
  // every plate, the CSS size where none meets him.
  useLayoutEffect(() => {
    if (!deskTableCath) return
    const fit = () => {
      const rival = document.querySelector<HTMLElement>('.table-head.with-table-cath .rival')
      const frame = rival?.querySelector('.rival-frame')
      if (!rival || !frame) return
      rival.style.removeProperty('--pell')
      const plates = [...document.querySelectorAll('.map-wrap .region-plaque')].map((p) => p.getBoundingClientRect()).filter((r) => r.width > 0)
      const meets = () => {
        const f = frame.getBoundingClientRect()
        return plates.some((p) => f.left < p.right + 4 && p.left - 4 < f.right && f.top < p.bottom + 4 && p.top - 4 < f.bottom)
      }
      const base = frame.getBoundingClientRect().width
      for (const s of [base, 104, 92, 80].filter((s) => s <= base)) {
        if (s !== base) rival.style.setProperty('--pell', `${s}px`)
        if (!meets()) return
      }
    }
    fit()
    const ro = new ResizeObserver(fit)
    const wrap = document.querySelector('.map-wrap')
    if (wrap) ro.observe(wrap)
    void document.fonts?.ready.then(fit)
    return () => ro.disconnect()
  }, [deskTableCath])
  // SPEC 4.6: "a human may undo any action taken in their current turn ... undo never reveals hidden
  // information [because refills happen at cleanup]. Any action that reveals hidden information ... is
  // marked irreversible, and undo cannot go back past it. The AI never undoes." So the stack is cleared
  // whenever the turn changes (activeProducer switches, see `advance()`), and once an irreversible action
  // is taken, its own entry can never be popped (see `undo()`) — later actions in the same turn can still
  // be undone individually, right back down to that point.
  const undoStackRef = useRef<UndoEntry[]>([])
  const planStripRef = usePlanArming([state.squeeze?.id ?? '', state.expand?.id ?? '', state.scout?.id ?? ''])
  const rngRef = useRef(createRng(seed + 1))
  // SPEC 9.2's real AI teammate ("MCTSBot running in a Web Worker so the screen never freezes"), created
  // lazily so hotseat/campaign games with no AI producer never spin one up. Terminated on unmount.
  const aiWorkerRef = useRef<Worker | null>(null)
  useEffect(() => {
    return () => {
      aiWorkerRef.current?.terminate()
      aiWorkerRef.current = null
    }
  }, [])
  // Plan item 141: the action(s) under the pointer or focus, previewed on the board.
  const [previewKeys, setPreviewKeys] = useState<string[] | null>(null)
  // A move changes the list, so an old preview's indices would point at the wrong cards.
  useEffect(() => setPreviewKeys(null), [state])
  const [selectedGroup, setSelectedGroup] = useState<{ label: string; entries: { index: number; region: RegionId }[] } | null>(null)
  // SPEC 10.2: "Choosing an action enters targeting mode: legal regions ... glow, everything else dims, a
  // clear Confirm button appears, and Cancel is always visible." Tapping a glowing region used to commit
  // the action immediately; it now only stages a choice (`pendingChoice`), narrowing the glow to that one
  // region, and the action only actually happens on Confirm. Cancel steps back to the full group's glow
  // (or, with nothing pending, drops out of targeting mode entirely).
  const [pendingChoice, setPendingChoice] = useState<{ index: number; region: RegionId } | null>(null)
  // Plan item 109: the region opened up close on a phone (null: none).
  const [closeUp, setCloseUp] = useState<RegionId | null>(null)
  // Plan item 21: a region card can be dragged onto a glowing hex; dropping it there plays it at once.
  // Plan item 451: the card follows the finger with a lean from its speed (`tilt`), the hex it is over shows what
  // it will do (`over`), and a drop off every glowing hex springs it back to where it was picked up (`back`).
  const [drag, setDrag] = useState<{
    label: string
    x: number
    y: number
    x0: number
    y0: number
    tilt: number
    regions: RegionId[]
    entries: { index: number; region: RegionId }[]
    over?: RegionId
    back?: boolean
  } | null>(null)
  // Plan item 451: the hex a region card was just played into (it lands with a stamp), and the hexes a pressed card
  // can go to, lit the moment it is touched (before the drag threshold or the click).
  const [stamp, setStamp] = useState<{ region: RegionId; key: number } | null>(null)
  const [pressRegions, setPressRegions] = useState<RegionId[] | null>(null)
  const [hoverRegion, setHoverRegion] = useState<RegionId | null>(null)
  useEffect(() => setHoverRegion(null), [selectedGroup])
  // Plan item 451: the keyboard's way to aim an armed card (arrows cycle the glowing regions, Enter plays).
  const aimKeysRef = useRef<((e: KeyboardEvent) => void) | null>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => aimKeysRef.current?.(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const dragRef = useRef<{ x0: number; y0: number; moved: boolean; group: { label: string; entries: { index: number; region: RegionId }[] } } | null>(null)
  const dragClickGuard = useRef(false)
  // SPEC 10.2: "Tapping [a Squeeze/Expand/Scout card] highlights the matching regions on the map." A
  // second tap on the same card clears the highlight; tapping a different card switches to it.
  const [planHighlightSlot, setPlanHighlightSlot] = useState<'squeeze' | 'expand' | 'scout' | null>(null)
  // Plan item 25: hovering or focusing a plan card shows its targets too (a tap pins them, as before).
  const [planPeekSlot, setPlanPeekSlot] = useState<'squeeze' | 'expand' | 'scout' | null>(null)
  const planHotSlot = planPeekSlot ?? planHighlightSlot
  // Plan item 951: at a desktop table each target region is its own chip on Pell's memo; hovering or focusing one
  // outlines that region alone.
  const [planChip, setPlanChip] = useState<{ slot: 'squeeze' | 'expand' | 'scout'; region: RegionId } | null>(null)
  // Plan item 212: on an upright phone the three papers fold into one placard; a tap opens them as a sheet.
  const [papersOpen, setPapersOpen] = useState(false)
  useEffect(() => {
    if (!papersOpen) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return
      const t = e.target as Element | null
      if (e.type === 'pointerdown' && t?.closest?.('.plan-strip, [data-intent-placard]')) return
      setPapersOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [papersOpen])
  const planThreat = planChip
    ? { slot: planChip.slot, regions: [planChip.region] }
    : planHotSlot
      ? { slot: planHotSlot, regions: planPreview(state, planHotSlot).regions }
      : undefined
  const [pendingEnemyTurn, setPendingEnemyTurn] = useState<GameEvent[]>([])
  // Plan item 213: Hollowell's turn ducks the market score under its muzak until the turn's playback ends.
  const hollowellPlaying = pendingEnemyTurn.length > 0
  // The round sets the score's tempo and mode (a resumed game too, not only a round change).
  useEffect(() => setScoreRound(state.round), [state.round])
  useEffect(() => {
    setScoreMode(hollowellPlaying ? 'muzak' : 'market')
    return () => setScoreMode('market')
  }, [hollowellPlaying])
  // Plan item 92: the regions the enemy turn started from, so the map can play its changes step by step.
  const [enemyTurnBefore, setEnemyTurnBefore] = useState<GameState['regions'] | undefined>()
  const [enemyStepRegion, setEnemyStepRegion] = useState<RegionId | undefined>()
  // Plan item 11: the step being played, so the map can fly its pieces out of the HQs.
  const [enemyStep, setEnemyStep] = useState<{ events: GameEvent[]; step: number; kind?: TurnBeat['kind'] } | undefined>()
  // Plan item 92: the last step whose change has reached the map (a flown piece lands 640 ms into its step).
  const [enemyLanded, setEnemyLanded] = useState(-1)
  // Plan item 966: the Trust jar and the Land deeds tick down on their Squeeze's own beat, not before the turn plays.
  const [enemyCountersBefore, setEnemyCountersBefore] = useState<{ publicTrust: number; lostLandPool: number } | undefined>()
  const counters =
    pendingEnemyTurn.length > 0 && enemyCountersBefore
      ? (() => {
          const c = stagedCounters(state, pendingEnemyTurn, enemyLanded + 1)
          return { publicTrust: Math.min(c.publicTrust, enemyCountersBefore.publicTrust), lostLandPool: Math.min(c.lostLandPool, enemyCountersBefore.lostLandPool) }
        })()
      : state
  const trustTick = useHudTick(counters.publicTrust)
  const lostLandTick = useHudTick(counters.lostLandPool)
  // The beat a counter last fell on, for its red '-n' chip.
  const [counterDrop, setCounterDrop] = useState<{ trust: number; land: number; key: number } | null>(null)
  const shownTrust = counters.publicTrust
  const shownLand = counters.lostLandPool
  const dropRef = useRef({ trust: shownTrust, land: shownLand })
  useEffect(() => {
    const was = dropRef.current
    dropRef.current = { trust: shownTrust, land: shownLand }
    if (pendingEnemyTurn.length === 0) return
    const trust = was.trust - shownTrust
    const land = was.land - shownLand
    if (trust > 0 || land > 0) setCounterDrop({ trust, land, key: Date.now() })
  }, [shownTrust, shownLand, pendingEnemyTurn.length])
  useEffect(() => {
    if (pendingEnemyTurn.length === 0) setCounterDrop(null)
  }, [pendingEnemyTurn.length])
  // Plan item 966: on a phone the board pans in on each enemy beat's regions (a beat with none, the Agenda, eases back).
  const beatFocus =
    !isDesktop && pendingEnemyTurn.length > 0 && enemyStep
      ? [...new Set(enemyStep.events.map(eventRegion).filter((r): r is RegionId => !!r))]
      : undefined
  const landTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(landTimerRef.current), [])
  const [showLog, setShowLog] = useState(false)
  const [showFarm, setShowFarm] = useState(false)
  const [showMarket, setShowMarket] = useState(false)
  const [showPlan, setShowPlan] = useState(false)
  const [drawer, setDrawer] = useState<DrawerId | null>(null)
  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawer(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer])
  const [showRulesFromTutorial, setShowRulesFromTutorial] = useState(false)
  // SPEC 9.2: "Each AI action shows a one-line reason in the log." Keyed by the index of the `state.log`
  // entry the reason belongs to (the `{type: 'action'}` entry `applyAction` appends for that decision) —
  // engine state itself never carries this narration, since it's not a rule, so it lives alongside the UI
  // state that already tracks everything else not worth serializing into a save (`pendingChoice`, etc.).
  const [aiReasons, setAiReasons] = useState<Record<number, string>>({})
  // Plan item 34: the AI teammate's pick on show (a lifted card with its reason) before it is applied. A
  // tap commits it at once and plays the rest of their turn without the show.
  const [teammatePick, setTeammatePick] = useState<{ from: GameState; action: Action; reason: string } | null>(null)
  const skipTeammateRef = useRef(false)
  // Plan item 36: the card of the last buy, in flight to the farmstead.
  const lastCardRef = useRef<{ el: HTMLElement; at: number } | null>(null)
  const [buyFlight, setBuyFlight] = useState<{ key: number; card: ImprovementCard; cost: number; path: BuyFlightPath } | null>(null)
  // Plan item 83: a desktop turn whose playable cards overflow the Actions frame folds the Farm block for the rest of
  // that turn (its Farm key sits beside Undo), giving the frame its height. Keyed by round and producer, so it
  // never flickers back mid-turn when the fold makes the cards fit.
  const [bigTurn, setBigTurn] = useState('')
  // A folded turn that still cuts a card (15 cards with a three-key Supply, 1 deal in 20 at 1280x800) goes one
  // step tighter: one-line Sell tiles and every family card's name beside its keys.
  const [tightTurn, setTightTurn] = useState('')
  const turnKey = `${state.round}:${state.activeProducer}`
  useLayoutEffect(() => {
    if (!isDesktop || tightTurn === turnKey) return
    const folded = bigTurn === turnKey
    const sheet = document.querySelector('.actions-sheet .actions')
    if (!sheet) return
    const check = () => {
      const frame = sheet.getBoundingClientRect()
      // A card under the frame's bottom fade (shown while more rows lie below) is not really in reach either.
      const more = sheet.scrollHeight - sheet.clientHeight - sheet.scrollTop > 1
      const floor = frame.bottom - (more || sheet.hasAttribute('data-fade-bottom') ? 36 : 0) + 1
      const over = [...sheet.querySelectorAll('.action-item')].some(
        (item) => !item.querySelector(':scope > button:disabled') && item.getBoundingClientRect().bottom > floor,
      )
      if (over) (folded ? setTightTurn : setBigTurn)(turnKey)
      return over
    }
    if (check() || typeof ResizeObserver === 'undefined') return
    // A card can grow after this render (its art or the web fonts land, the frame shrinks as the map settles), so
    // the check runs again whenever the frame or a card changes size during the turn; once is enough to fold.
    const ro = new ResizeObserver(() => {
      if (check()) ro.disconnect()
    })
    ro.observe(sheet)
    for (const item of sheet.querySelectorAll('.action-item')) ro.observe(item)
    return () => ro.disconnect()
  }, [state, isDesktop, bigTurn, tightTurn, turnKey, pendingEnemyTurn.length, selectedGroup, teammatePick])
  // Plan item 123: a phone card whose name and price don't fit beside its 56 px picture (a region's name, a long
  // ability) is marked tight, and its picture steps down so nothing leaves the card. Measured after each render.
  // Plan item 320: on the desktop table's hand the same measure lets a card whose name fits take a 60% window (table.css);
  // there it reads layout offsets, since the fan's tilt inflates on-screen boxes into each other.
  // Every card is cleared, then all are read, then the tight ones marked: clearing and reading one card at a time forced a
  // fresh layout of the whole page per card on every render (gate 7, 2026-11-27).
  const tightKeyRef = useRef('')
  useLayoutEffect(() => {
    const buttons = [...document.querySelectorAll<HTMLElement>(
      isDesktop ? '.table-hand .action-item:not(.action-family) > button:first-child:not(:disabled)' : '.action-tray .actions .action-item > button:first-child:not(:disabled)',
    )]
    const hand = document.querySelector<HTMLElement>(isDesktop ? '.table-hand' : '.action-tray .actions')
    const key = `${isDesktop}|${handKey(hand, [...(hand?.querySelectorAll<HTMLElement>('.action-item') ?? [])])}`
    if (hand && key === tightKeyRef.current) return
    tightKeyRef.current = key
    const wasTight = buttons.filter((b) => b.hasAttribute('data-tight'))
    for (const b of buttons) b.removeAttribute('data-tight')
    if (!isDesktop) for (const b of buttons) b.removeAttribute('data-shed')
    const tight = buttons.filter((b) => {
      if (isDesktop) return [...b.children].some((c) => c instanceof HTMLElement && c.offsetTop + c.offsetHeight > b.clientHeight - 2)
      const bottom = b.getBoundingClientRect().bottom
      return b.scrollHeight > b.clientHeight + 1 || [...b.children].some((c) => c.getBoundingClientRect().bottom > bottom + 1)
    })
    for (const b of tight) b.setAttribute('data-tight', '')
    // Plan item 936: a phone card still too full with its picture stepped down (at 360 'Seed Library / Grafts +1 Mark'
    // ran 9 px past the card's foot) sheds its ability line; its 'i' and spoken name keep it. Read after every write.
    if (!isDesktop) {
      const shed = tight.filter((b) => b.querySelector('.action-effect-ability') && b.scrollHeight > b.clientHeight + 1)
      for (const b of shed) b.setAttribute('data-shed', '')
    }
    if (isDesktop && (dealFailRef.current || tight.length !== wasTight.length || tight.some((b) => !wasTight.includes(b)))) refanRef.current?.()
  })
  // Plan item 141: on a phone the card strip scrolls sideways, so after each move the card Cath suggests is
  // brought into view if it's off the strip (never fighting the player's own scroll between moves).
  useEffect(() => {
    if (isDesktop) return
    const item = document.querySelector<HTMLElement>('.action-tray .actions [data-suggested]')
    // Plan item 405: in the counter's fan her card is the lifted one, already in view
    if (!item || item.dataset.fan !== undefined) return
    let strip: HTMLElement | null = item.parentElement
    while (strip && strip.scrollWidth <= strip.clientWidth + 1) strip = strip.parentElement
    if (!strip) return
    const s = strip.getBoundingClientRect()
    const r = item.getBoundingClientRect()
    if (r.left >= s.left - 1 && r.right <= s.right + 1) return
    // Lands on the card's own snap point (the strip snaps to card starts). Plan item 368: on the phone counter, which
    // holds three whole cards, it lands two cards earlier, so her card is the third and the two before it stay in view.
    let anchor = item
    if (matchMedia(PHONE_TABLE_CATH_QUERY).matches) {
      const hand = Array.from(item.parentElement?.querySelectorAll<HTMLElement>(':scope > .action-item[data-hand-card]') ?? [])
      anchor = hand[Math.max(0, hand.indexOf(item) - 2)] ?? item
    }
    const left = strip.scrollLeft + (anchor.getBoundingClientRect().left - s.left) - (parseFloat(getComputedStyle(strip).scrollPaddingInlineStart) || 0)
    strip.scrollTo({ left: Math.max(0, left), behavior: loadSettings().animations ? 'smooth' : 'auto' })
  }, [state, isDesktop])
  // The teammate's picks this turn, for the ledger beside the card.
  // Keyed by round and producer, so last turn's picks never show on this one.
  const [teammateTurn, setTeammateTurn] = useState<{ turn: string; labels: string[] }>({ turn: '', labels: [] })
  // Hot-seat "pass the device" screen (Known issues, PROGRESS.md): the mode-picker already promises
  // "pass the device back and forth," but turns used to switch with only the active-producer header
  // changing, an easy-to-miss cue on a shared screen. `passAckRef` is the producer whose turn the screen
  // is already showing; whenever `state.activeProducer` moves past it (a new turn, or the next round's
  // first player after enemy-turn playback finishes), a blocking screen names the next producer until
  // dismissed. Solo/campaign games have at most one human seat, so this never fires there.
  const passAckRef = useRef<ProducerId>(initial.activeProducer)
  const [passDeviceFor, setPassDeviceFor] = useState<ProducerId | null>(null)

  const moodRegionsRef = useRef(initial.regions)
  const moodTimerRef = useRef<number | undefined>(undefined)
  const [producerFaces, setProducerFaces] = useState<Partial<Record<ProducerId, ProducerFace>>>({})
  // Plan item 594: and they act it: the producer a beat belongs to steps up into a pose (a cheer, a raised finger, a
  // slump) at once, held while their reply is spoken (it comes 1.2 s later, for 3.5 s).
  const [producerPose, setProducerPose] = useState<Partial<Record<ProducerId, ProducerPose>>>({})
  const producerPoseTimer = useRef<number | undefined>(undefined)
  const strikeProducerPoses = useCallback((poses: Partial<Record<ProducerId, ProducerPose>>) => {
    if (Object.keys(poses).length === 0) return
    setProducerPose(poses)
    window.clearTimeout(producerPoseTimer.current)
    producerPoseTimer.current = window.setTimeout(() => setProducerPose({}), 4800)
  }, [])
  useEffect(() => () => window.clearTimeout(producerPoseTimer.current), [])
  // Plan item 489: one producer answers the turn's beat in their own voice, after Cath's line has settled (1.2 s),
  // for 3.5 s, from their seat. One bubble at a time; a newer turn's reply replaces it.
  const [producerLine, setProducerLine] = useState<(ProducerReply & { n: number }) | null>(null)
  const producerLineTimers = useRef<number[]>([])
  const producersRef = useRef(state.config.producers)
  producersRef.current = state.config.producers
  const sayProducerLine = useCallback((reply: ProducerReply | null) => {
    if (!reply) return
    producerLineTimers.current.forEach((t) => window.clearTimeout(t))
    producerLineTimers.current = [
      window.setTimeout(() => setProducerLine((was) => ({ ...reply, n: (was?.n ?? 0) + 1 })), 1200),
      window.setTimeout(() => setProducerLine(null), 1200 + 3500),
    ]
  }, [])
  useEffect(() => () => producerLineTimers.current.forEach((t) => window.clearTimeout(t)), [])
  // Plan item 467: Pell's pose for a few seconds after something happens to him at the table; otherwise he mirrors Cath.
  const [pellBeat, setPellBeat] = useState<PellPose | null>(null)
  const pellTimerRef = useRef<number | undefined>(undefined)
  const papersKeyRef = useRef(papersKeyOf(state))
  const pellReact = useCallback((pose: PellPose) => {
    setPellBeat(pose)
    window.clearTimeout(pellTimerRef.current)
    pellTimerRef.current = window.setTimeout(() => setPellBeat(null), 5000)
  }, [])
  useEffect(() => () => window.clearTimeout(pellTimerRef.current), [])
  // Plan item 476: a producer's 3+ Harvest haul lights up its bust for a moment as the last good lands.
  const haulTimers = useRef<number[]>([])
  useEffect(() => () => haulTimers.current.forEach((t) => window.clearTimeout(t)), [])
  // Plan item 477: in a campaign game the chapter's three seals read live on the table; when one turns at risk (its
  // last round), Cath says so.
  const seals: SealOutlook[] | null = chapterId ? sealOutlook(chapterId, state) : null
  const sealRiskKey = seals ? seals.filter((x) => x.state === 'atRisk').map((x) => x.id).join(',') : ''
  const sealRiskSeen = useRef(sealRiskKey)
  useEffect(() => {
    const before = sealRiskSeen.current
    sealRiskSeen.current = sealRiskKey
    const fresh = seals?.find((x) => x.state === 'atRisk' && x.id !== 'win' && !before.split(',').includes(x.id))
    if (fresh && !state.result) setCathReaction({ expression: 'determined', line: `Last chance at a seal this round: ${fresh.label}.` })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sealRiskKey])
  const haulHarvest = useCallback((producer: ProducerId) => {
    setProducerFaces((f) => ({ ...f, [producer]: 'delighted' }))
    strikeProducerPoses({ [producer]: 'cheer' })
    haulTimers.current.push(
      window.setTimeout(() => setProducerFaces((f) => {
        if (f[producer] !== 'delighted') return f
        const next = { ...f }
        delete next[producer]
        return next
      }), 2400),
    )
  }, [strikeProducerPoses])
  // The Cath companion (CathCompanion.tsx): react to whatever's newest in the log each time it grows,
  // picking the highest-ranked reaction if a round produced more than one (see `cathReactionFor`).
  // Gate 7 (2026-11-27): `advance` runs this on the move's new state, so the reactions' state lands in the move's own
  // render instead of a second render after it (Preact runs passive effects after a paint). The effect below still runs
  // it for any other change of state (load, undo); a second run on the same state finds nothing new and sets nothing.
  const reactToLog = (s: GameState) => {
    const newEvents = s.log.slice(cathLogSeenRef.current)
    cathLogSeenRef.current = s.log.length
    let best: { reaction: CathReaction; rank: number; line: string } | null = null
    for (const event of newEvents) {
      const candidate = cathReactionFor(event)
      if (candidate && (!best || candidate.rank >= best.rank)) best = candidate
    }
    const papers = papersKeyOf(s)
    const papersMoved = papersKeyRef.current !== papers
    papersKeyRef.current = papers
    const pellPose = pellPoseFor(newEvents, papersMoved)
    if (pellPose) pellReact(pellPose)
    if (best) {
      setCathReaction({ expression: CATH_REACTION_EXPRESSION[best.reaction], line: best.line })
      strikePose(best.reaction)
      beat(best.reaction)
    }
    // Plan item 80: the producers react too, for a few seconds.
    const moods = producerMoods(newEvents, moodRegionsRef.current)
    strikeProducerPoses(producerPoses(newEvents, moodRegionsRef.current))
    if (newEvents.length > 0 && !s.result) {
      sayProducerLine(producerReply(newEvents, moodRegionsRef.current, s.config.producers, s.round, s.round + s.pressureDeck.length))
    }
    moodRegionsRef.current = s.regions
    if (Object.keys(moods).length > 0) {
      setProducerFaces(moods)
      window.clearTimeout(moodTimerRef.current)
      moodTimerRef.current = window.setTimeout(() => setProducerFaces({}), 6000)
    }
  }
  const reactToLogRef = useRef(reactToLog)
  reactToLogRef.current = reactToLog
  useEffect(() => {
    reactToLogRef.current(state)
  }, [state])
  useEffect(() => () => window.clearTimeout(moodTimerRef.current), [])
  // Plan item 127: a moment staged through `?e2eMoment` gets Cath's reaction as the real event would.
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ kind: 'liberate' | 'squeeze'; region: RegionId }>).detail
      const reaction = d.kind === 'liberate' ? 'liberated' : 'squeeze'
      setCathReaction({ expression: CATH_REACTION_EXPRESSION[reaction], line: cathLineForRegion(reaction, d.region) })
      pellReact(PELL_EVENT_POSE[d.kind])
      strikePose(reaction)
      beat(reaction)
      // Plan item 155: the seated producers react as to a real one: worried with a Stall under a Squeeze, the
      // region's first Stall-holder delighted at a liberation.
      {
        const stalls = moodRegionsRef.current[d.region]?.stalls ?? {}
        const holder = (Object.keys(stalls) as ProducerId[]).find((p) => (stalls[p] ?? 0) > 0)
        const events: GameEvent[] =
          d.kind === 'squeeze'
            ? [{ type: 'squeeze', region: d.region, lostLand: false, stallRemoved: false, trustLoss: 0 }]
            : holder
              ? [{ type: 'liberated', region: d.region, producer: holder }]
              : []
        const moods = producerMoods(events, moodRegionsRef.current)
        if (Object.keys(moods).length > 0) {
          setProducerFaces(moods)
          window.clearTimeout(moodTimerRef.current)
          moodTimerRef.current = window.setTimeout(() => setProducerFaces({}), 6000)
        }
        // Plan item 489: and the producer it touched answers, as at a real one (a staged liberation of a region with no
        // Stall yet goes to the first producer, so the moment always has its reply).
        const team = producersRef.current
        const said: GameEvent[] = d.kind === 'liberate' && !holder && team[0] ? [{ type: 'liberated', region: d.region, producer: team[0] }] : events
        // Plan item 594: and whoever answers acts it (a staged liberation with no Stall holder cheers the first producer).
        strikeProducerPoses(producerPoses(said, moodRegionsRef.current))
        sayProducerLine(producerReply(said, moodRegionsRef.current, team, 2, 10))
      }
    }
    window.addEventListener('cathnivore-moment', on)
    // Plan item 467: under `?e2eMoment`, any of the five table events Pell reacts to can be staged.
    const w = window as unknown as { cathnivorePell?: (kind: PellEvent) => void }
    if (new URLSearchParams(window.location.search).has('e2eMoment')) w.cathnivorePell = (kind) => pellReact(PELL_EVENT_POSE[kind])
    return () => {
      window.removeEventListener('cathnivore-moment', on)
      delete w.cathnivorePell
    }
  }, [strikePose, beat, pellReact, sayProducerLine, strikeProducerPoses])

  useEffect(() => {
    setSelectedGroup(null)
    setPendingChoice(null)
  }, [state])

  useEffect(() => {
    saveGame({ version: 1, config: state.config, seed, actions: state.actionHistory, chapterId, dismissedMidScenes, savingFor })
  }, [state, seed, chapterId, dismissedMidScenes, savingFor])

  // SPEC 6/8.1: in Solo mode, the second producer is played by the AI teammate — the real MCTSBot-in-Worker
  // bot below, not a HeuristicBot stand-in (see the effect further down that wires `aiWorker.ts`).
  // Applies an action and, if it ended the round, queues the resulting enemy-turn events for playback
  // (SPEC 10.2) instead of jumping straight to the new state's controls.
  function advance(from: GameState, action: Action, aiReason?: string): void {
    const next = applyAction(from, action)
    // Undo is scoped to "the current turn" (SPEC 4.6) — the moment the active producer changes, whatever
    // was undoable before belongs to a turn that's now over.
    if (next.activeProducer !== from.activeProducer) undoStackRef.current = []
    // Gate 7: a hand-over unmounts the pressed move's button, and the browser's focus fix-up inside that commit's
    // removeChild cost ~50 ms at 4x throttle (blur on a tree mid-update); dropping the focus now, on a clean tree,
    // costs ~13 ms. Focus lands on the body either way, as it did when the button went.
    if (next.activeProducer !== from.activeProducer && typeof document !== 'undefined') {
      const f = document.activeElement
      if (f instanceof HTMLElement && f.closest('.actions, .table-hand')) f.blur()
    }
    const events = enemyTurnEvents(from, next)
    // Plan item 36: a buy flies the card into the farmstead and counts the Marks out.
    // Not when the buy hands a hot-seat device over (the pass screen covers the table).
    if (action.kind === 'invest' && !autoplayRef.current && !(mode === 'hotseat' && next.activeProducer !== from.activeProducer)) {
      const card = IMPROVEMENTS_BY_ID.get(action.improvementId)
      const path = card && buyFlightPath(card.id, from.activeProducer)
      if (card && path) {
        const cost = investCost(from, from.activeProducer, card)
        setBuyFlight({ key: next.log.length, card, cost, path })
      }
    }
    playHapticsFor(action, next.log.slice(from.log.length), next.result)
    // Plan item 53: the enemy turn's cues play on its playback beats (onStep below), not all at once here.
    const staged = events.length > 0 && !autoplayRef.current ? new Set(events) : null
    const added = next.log.slice(from.log.length)
    playSoundsFor(action, staged ? added.filter((e) => !staged.has(e)) : added, next.result)
    if (!next.result) soundRound(next.round, from.round)
    if (aiReason) {
      // `gameLog.ts`'s `actionCaption` deliberately returns null for invest/scheme/decide's own `{type:
      // 'action'}` entry, deferring to the richer 'invest'/'schemePlayed'/'decision' entry `applyAction`
      // also appends for those three kinds — LogSheet then drops the null-caption entry entirely, so a
      // reason attached to it would never render. Attach to whichever entry actually carries the caption
      // for this decision instead. `refreshAllLiberation` may have inserted 'liberated' entries first, so
      // find by type rather than assuming a fixed offset.
      const captionEventType: GameEvent['type'] =
        action.kind === 'invest' ? 'invest' : action.kind === 'scheme' ? 'schemePlayed' : action.kind === 'decide' ? 'decision' : 'action'
      const addedIndex = next.log.slice(from.log.length).findIndex((e) => e.type === captionEventType)
      if (addedIndex !== -1) {
        const logIndex = from.log.length + addedIndex
        setAiReasons((reasons) => ({ ...reasons, [logIndex]: aiReason }))
      }
    }
    reactToLog(next)
    setState(next)
    if (events.length > 0) {
      setEnemyTurnBefore(from.regions)
      setEnemyCountersBefore({ publicTrust: from.publicTrust, lostLandPool: from.lostLandPool })
      setEnemyStep(undefined)
      setEnemyLanded(-1)
      setPendingEnemyTurn(events)
    }
  }

  // SPEC 8.1/8.2 ch3: a chapter's mid-game scripted scene (e.g. the round-5 Wholesome Hollow reveal) pauses
  // play until dismissed. Autoplay (e2e/the AI teammate) skips straight past it, matching how it already
  // skips the enemy-turn caption playback. See `pendingMidSceneTrigger`'s own comment for why this is
  // derived from the log rather than from `dismissedMidScenes` component state alone (that state resets on
  // every reload, which used to make the scene reappear and re-block play long after it was dismissed).
  const pendingTrigger = midGameScenes ? pendingMidSceneTrigger(state.log, dismissedMidScenes) : undefined
  const pendingMidScene = pendingTrigger && !autoplayRef.current ? midGameScenes![pendingTrigger.sceneId] : undefined

  useEffect(() => {
    if (autoplayRef.current && pendingTrigger) setDismissedMidScenes((d) => [...d, pendingTrigger.sceneId])
  }, [pendingTrigger])

  // ROADMAP 238: liberating Marrow while a market event runs earns Cath that event's pin.
  const [newPin, setNewPin] = useState<CathPin | null>(null)
  useEffect(() => {
    if (state.result?.won && awardPin(state.config.marketEvent)) setNewPin(pinForEvent(state.config.marketEvent))
  }, [state.result, state.config.marketEvent])

  // Plan item 938: the first finished game of any kind ends the title's first-visit pointer into Chapter 1.
  useEffect(() => {
    if (state.result) markGamePlayed()
  }, [state.result])

  // GOALS 4: one anonymous count per game that ends here. A finished save that is reopened mounts already ended and
  // is not counted again; a new game in the same view (Play Again) clears both marks.
  const endedAtMount = useRef(!!state.result)
  const countedEnd = useRef(false)
  useEffect(() => {
    if (!state.result) {
      endedAtMount.current = false
      countedEnd.current = false
      return
    }
    if (endedAtMount.current || countedEnd.current) return
    countedEnd.current = true
    countFinish('cathnivore', state.result.won ? 'won' : 'lost')
  }, [state.result])

  // Plan item 15: a Daily Market's first finish of the day is recorded; the end screen shows the streak.
  const [dailyStrip, setDailyStrip] = useState<{ number: number; streak: number; layoutName: string } | null>(null)
  useEffect(() => {
    const date = state.config.daily
    if (!state.result || !date) return
    recordDaily(date, { won: state.result.won, rounds: state.result.round, regions: state.result.regionsLiberated, trust: state.publicTrust })
    const day = dailyMarket(new Date(`${date}T12:00:00Z`))
    setDailyStrip({ number: day.number, streak: dailyStreak(date, dailyRecord()), layoutName: LAYOUTS[day.layout].name })
  }, [state.result, state.config.daily, state.publicTrust])

  // A layout effect (gate 7, 2026-11-27): under Preact a passive effect runs after the next paint, so the next producer's
  // hand showed for a frame before the hand-off screen covered it ("no peeking").
  useLayoutEffect(() => {
    if (mode !== 'hotseat' || autoplayRef.current) return
    if (state.result || pendingEnemyTurn.length > 0 || pendingMidScene) return
    if (state.activeProducer !== passAckRef.current) setPassDeviceFor(state.activeProducer)
  }, [mode, state, pendingEnemyTurn.length, pendingMidScene])

  function showTeammatePick(from: GameState, action: Action, reason: string): void {
    if (skipTeammateRef.current) advance(from, action, reason)
    else setTeammatePick({ from, action, reason })
  }
  function commitTeammatePick(): void {
    if (!teammatePick) return
    const region = pickRegion(teammatePick.action)
    if (region && !skipTeammateRef.current) flyCardToHex(region)
    setTeammatePick(null)
    const turn = `${teammatePick.from.round}:${teammatePick.from.activeProducer}`
    const label = actionLabel(teammatePick.action, teammatePick.from)
    setTeammateTurn((t) => ({ turn, labels: t.turn === turn ? [...t.labels, label] : [label] }))
    advance(teammatePick.from, teammatePick.action, teammatePick.reason)
  }
  useEffect(() => {
    if (!teammatePick) return
    // Under webdriver the show is brief unless a test asks for it, so specs that only need the teammate to
    // move on don't wait out the reading time; the card and its `data-teammate-step` still render first.
    const ms = isE2EWebdriver() && !isE2ETeammateShow() ? 120 : TEAMMATE_PICK_MS[loadSettings().aiSpeed]
    const timer = setTimeout(commitTeammatePick, ms)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teammatePick])

  // A layout effect (gate 7, 2026-11-27): the build renders with Preact, which runs passive effects after the next
  // paint, so every autoplayed or AI move would also wait for a paint of the whole board. This effect only reads state
  // and schedules timers, so running it at commit costs nothing.
  useLayoutEffect(() => {
    if (state.result || pendingEnemyTurn.length > 0 || pendingMidScene || teammatePick) return
    const aiProducer = aiProducerRef.current
    const decision = currentDecision(state)
    // SPEC 4.7 Rift 6's two decisions belong to "the players" collectively, not one producer (unlike
    // squeeze/Kingsmarket, which name whose production is affected) — the current turn holder decides.
    const activeProducer = decision && 'producer' in decision ? decision.producer : state.activeProducer
    const aiShouldAct = autoplayRef.current || (aiProducer !== null && activeProducer === aiProducer)
    if (!aiShouldAct) return

    // Autoplay (e2e tests, SPEC 11.4 gate 5's "HeuristicBot choices" driver) always uses the fast,
    // synchronous HeuristicBot for every producer — including the AI teammate's own seat — so a test can
    // finish a whole game in milliseconds rather than waiting on real MCTS decisions.
    if (autoplayRef.current) {
      // Past the e2e stop round the human's seat waits for the test, but the AI teammate's seat (its turn, or
      // a decision it owns, e.g. Kingsmarket's production bonus at the start of a round) still moves: halting
      // it too left a round-7 deal stuck on 'choose a production bonus' with no card (11-16 E2E run).
      if (E2E_AUTOPLAY_UNTIL > 0 && state.round >= E2E_AUTOPLAY_UNTIL && !(aiProducer !== null && activeProducer === aiProducer)) {
        // Plan item 929, test-only: `&e2eEnd=win|loss` closes the market at the stop round, so a spec sees the closing
        // night for a given result without playing to one.
        if (E2E_END) setState((s) => (s.result ? s : { ...s, result: { won: E2E_END === 'win', lossReason: E2E_END === 'win' ? undefined : 'lostLand', regionsLiberated: countLiberated(s), round: s.round, ...countGameStats(s) } }))
        return
      }
      const timer = setTimeout(() => {
        const [action, nextRng] = HeuristicBot.chooseAction(state, rngRef.current)
        rngRef.current = nextRng
        advance(state, action)
      }, 0)
      return () => clearTimeout(timer)
    }

    // The real Solo AI teammate (SPEC 9.2): MCTSBot in a Web Worker, so its up-to-400ms decision never
    // blocks the UI thread. `cancelled` guards against a stale response landing after the state this
    // decision was made against has already changed (e.g. the player undid something while it was
    // thinking, or the component unmounted).
    let cancelled = false
    let settled = false
    let watchdog: ReturnType<typeof setTimeout> | undefined
    const timer = setTimeout(() => {
      if (!aiWorkerRef.current) {
        aiWorkerRef.current = new Worker(new URL('../ai/aiWorker.ts', import.meta.url), { type: 'module' })
      }
      const worker = aiWorkerRef.current
      // SPEC 1.3's #1 priority ("games can be finished") over a real MCTS decision every time: if the
      // worker throws (`onerror`) or simply never responds within a watchdog well past its own 400ms
      // budget, fall back to the fast, synchronous HeuristicBot rather than leaving the AI teammate's turn
      // — and the whole game — stuck forever with no visible failure and no recovery path.
      const fallBackToHeuristic = (why: string) => {
        // Unregister this turn's listeners before the early return, matching `onMessage`'s order below —
        // otherwise a turn whose effect gets cancelled (state advanced, e.g. an undo, or unmount) before a
        // late `error` event or a late watchdog fire left its now-stale closures permanently attached to
        // the long-lived worker (a listener leak, one pair per such turn — never a stale action, since the
        // `settled`/`cancelled` guard still blocked `advance()` correctly either way; see DECISIONS.md).
        worker.removeEventListener('message', onMessage)
        worker.removeEventListener('error', onError)
        clearTimeout(watchdog)
        if (settled || cancelled) return
        settled = true
        aiWorkerRef.current?.terminate()
        aiWorkerRef.current = null
        // SPEC 9.2's "each AI action shows a one-line reason in the log" must still hold on this path —
        // silently substituting HeuristicBot with no trace left this undiagnosable (no console output, no
        // Log sheet indication) and every fallback move looked like a normal, reason-less action.
        console.warn(`AI teammate: ${why}, falling back to HeuristicBot for this decision.`)
        const [action, nextRng] = HeuristicBot.chooseAction(state, rngRef.current)
        rngRef.current = nextRng
        showTeammatePick(state, action, '(AI worker unavailable — used backup logic)')
      }
      const onMessage = (event: MessageEvent<AIWorkerResponse>) => {
        worker.removeEventListener('message', onMessage)
        worker.removeEventListener('error', onError)
        clearTimeout(watchdog)
        if (settled || cancelled) return
        settled = true
        rngRef.current = event.data.rng
        showTeammatePick(state, event.data.action, event.data.reason)
      }
      const onError = (event: ErrorEvent) => fallBackToHeuristic(`worker error (${event.message || 'unknown'})`)
      worker.addEventListener('message', onMessage)
      worker.addEventListener('error', onError)
      // Well past the bot's own 400ms decision budget (SPEC 9.2) plus the UI's own AI-speed delay, so this
      // only ever fires on a genuine hang, never on a slow-but-alive decision.
      watchdog = setTimeout(() => fallBackToHeuristic('decision timed out'), 3000)
      const request: AIWorkerRequest = { state, rng: rngRef.current, e2eCrash: isE2EAiWorkerCrash() }
      worker.postMessage(request)
    }, AI_SPEED_DELAY_MS[loadSettings().aiSpeed])
    return () => {
      cancelled = true
      clearTimeout(timer)
      clearTimeout(watchdog)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, pendingEnemyTurn.length, pendingMidScene, teammatePick])

  // The guided tutorial (chapter 1): the step showing, and whether the board still matches the script.
  // It always should (tests/tutorial-script.test.ts replays it), but if a step's action were ever not
  // legal, the tutorial steps aside into free play rather than stranding the player behind its gate.
  const guidedActive = !!guided && !guidedEnded && !autoplayRef.current && !!tutorialSteps && tutorialIndex < tutorialSteps.length
  const guidedStep = guidedActive ? tutorialSteps![tutorialIndex] : undefined
  const guidedExpect = guidedStep?.expect
  const guidedBroken =
    !!guidedExpect && !state.result && pendingEnemyTurn.length === 0 && !legalActions(state).some((a) => matchesExpect(guidedExpect, a))
  useEffect(() => {
    if (guidedBroken) setGuidedEnded(true)
  }, [guidedBroken])
  function finishTutorial(): void {
    setGuidedEnded(true)
    onTutorialDone?.()
  }

  // Skip the (otherwise real-time) enemy-turn caption playback instantly under e2e autoplay.
  useLayoutEffect(() => {
    if (autoplayRef.current && pendingEnemyTurn.length > 0) setPendingEnemyTurn([])
  }, [pendingEnemyTurn])

  // Plan item 183: once affordable the goal lifts off the shelf into the hand, and the pin comes off after it lands.
  // (Before the early returns below, so the hooks keep their order; `goalReady` is the render's own check.)
  const goalNow = savingFor[state.activeProducer]
  const goalPlayableNow = useMemo(() => {
    if (!goalNow || pendingEnemyTurn.length > 0) return false
    return legalActions(state).some((a) => (a.kind === 'invest' && investGoal(a.improvementId) === goalNow) || (a.kind === 'scheme' && schemeGoal(a.schemeId) === goalNow))
  }, [state, goalNow, pendingEnemyTurn.length])
  useEffect(() => {
    const goal = goalNow
    if (!goal || !goalPlayableNow || state.activeProducer === aiProducerRef.current) return
    const who = state.activeProducer
    setGoalLift(goal)
    setTimeout(() => {
      setGoalLift((cur) => (cur === goal ? null : cur))
      setSavingFor((cur) => {
        if (cur[who] !== goal) return cur
        const next = { ...cur }
        delete next[who]
        return next
      })
    }, 900)
  }, [goalNow, goalPlayableNow, state.activeProducer])

  // SPEC 8.1: "Each new rule is introduced ... with a '?' link to the rules reference." A full early
  // return (rather than an overlay stacked on top of the game's own `<main>`) avoids nesting two
  // `<main>` landmarks and reuses the exact same screen "How to Play" already opens from the title.
  if (showRulesFromTutorial) {
    // SPEC 8.1: land on the term this tutorial step is actually teaching, not just the top of the page.
    // Only an action-kind highlight names a glossary term this way; a region highlight (e.g. "tap this
    // region") has no single matching entry, so it falls back to opening at the top.
    const highlight = tutorialSteps?.[tutorialIndex]?.highlight
    const taught = highlight?.kind === 'action' ? highlight.action : tutorialSteps?.[tutorialIndex]?.expect?.kind
    const initialTerm = taught ? actionTermForKind(taught) : undefined
    return <RulesReference onClose={() => setShowRulesFromTutorial(false)} initialTerm={initialTerm} />
  }

  if (state.result) {
    const won = state.result.won
    const summary = endSummary(state, seed)
    return (
      // Plan item 48: a tap on the screen (not on a button) skips the sequence: everything lands at once.
      <main
        className={`end-screen ${won ? 'is-win' : 'is-loss'}`}
        data-seed={seed}
        onPointerDown={(ev) => {
          if (!(ev.target as HTMLElement).closest('button, a')) ev.currentTarget.classList.add('end-skip')
        }}
      >
        <section className="end-col end-col-story">
          <div className={`end-screen-hero ${won ? 'is-win' : 'is-loss'}`}>
            {/* Plan item 48: the result staged on the market table: Cath at half length in the bible pose for it,
                cheering a win, arms crossed over a loss. */}
            <CathArt
              className="end-screen-cath"
              framing="half"
              pose={won ? 'cheer' : 'crossed'}
              expression={won ? 'delighted' : 'worried'}
              pin={chosenPin()}
              animate
              width={200}
              height={300}
              title={won ? 'Cath, cheering' : 'Cath, arms crossed, worried'}
            />
            {/* Plan item 467: Graham Pell takes the result too: defeated by a win, gloating over a loss. */}
            <span className="end-rival" data-rival-end data-pell-pose={won ? 'defeated' : 'gloat'}>
              <ExecPortrait mood={won ? 'defeated' : 'gloat'} title={`${EXECS.pell.name}, ${won ? 'defeated' : 'gloating'}`} />
            </span>
            {/* Plan item 929: the closing night at the stall. A win strings bunting over her and slaps a SOLD sign over
                Hollowell's badge; a loss has Hollowell turn the stall's sign from the co-op's Open to his Closed. */}
            {won ? (
              <>
                <svg className="end-bunting" data-end-bunting viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true">
                  <path className="end-bunting-cord" d="M0,4 Q150,30 300,4" />
                  {Array.from({ length: 9 }, (_, i) => {
                    const x = 18 + i * 33
                    const t = x / 300
                    const y = 4 + 2 * t * (1 - t) * 26
                    return <path key={i} className={`end-bunting-flag f${i % 3}`} style={{ '--i': i } as CSSProperties} d={`M${x - 10},${y} L${x + 10},${y} L${x},${y + 16} Z`} />
                  })}
                </svg>
                <span className="end-sold" data-end-sold aria-hidden="true">
                  Sold
                </span>
              </>
            ) : (
              <span className="end-shop-sign" data-end-shop-sign aria-hidden="true">
                <span className="end-shop-face is-open">
                  <small>The co-op</small>Open
                </span>
                <span className="end-shop-face is-closed">
                  <small>Hollowell</small>Closed
                </span>
              </span>
            )}
          </div>
          <div className={`end-stamp ${won ? 'is-win' : 'is-loss'}`} aria-hidden="true">
            {won ? 'Liberated' : 'Repossessed'}
          </div>
          <h1>{won ? winHeadline(chapterId) : 'Not this time.'}</h1>
          {dailyStrip && (
            <p className="end-daily" data-daily-streak={dailyStrip.streak}>
              {won && (
                <span className="end-pennant" data-end-pennant aria-hidden="true">
                  #{dailyStrip.number}
                </span>
              )}
              Daily Market #{dailyStrip.number} · {dailyStrip.layoutName}
              {dailyStrip.streak > 0 && <b> · {dailyStrip.streak} in a row</b>}
              <small>Same market for everyone today. A new one at midnight UTC.</small>
            </p>
          )}
          {newPin && (
            <p className="pin-earned" data-pin={newPin}>
              New pin for Cath: {PINS[newPin].name}. She is wearing it already.
            </p>
          )}
          <p className="end-screen-verdict">
            {won ? 'Win' : `Loss: ${LOSS_REASON_LABEL[state.result.lossReason!]}`}
            <span className="end-grade" data-grade={summary.grade} aria-label={`Grade ${summary.grade} on ${state.config.difficulty}`}>
              <b>{summary.grade}</b>
              <small>{state.config.difficulty}</small>
            </span>
          </p>
          {/* Plan item 477: a won chapter stamps the seals it kept, one after another (the ones missed stay pale). */}
          {won && seals && (
            <p className="end-seals" aria-label={`Seals kept: ${seals.filter((x) => x.state === 'sealed').map((x) => x.label).join(', ')}`}>
              {seals.map((x) => {
                const order = seals.filter((y) => y.state === 'sealed').findIndex((y) => y.id === x.id)
                return (
                  <span
                    key={x.id}
                    className="seal end-seal"
                    data-end-seal={x.id}
                    data-state={x.state === 'sealed' ? 'sealed' : 'open'}
                    data-stamp={order >= 0 ? order : undefined}
                    title={x.label}
                    aria-hidden="true"
                  >
                    <WaxSeal id={x.id} />
                  </span>
                )
              })}
            </p>
          )}
          {/* Plan item 929: the result as one line of score (SPEC 4.8's four stats), under the verdict. */}
          <dl className="end-screen-stats" data-end-score aria-label={`${state.result.regionsLiberated} regions liberated, ${state.result.round} rounds played, ${state.result.cardsBought} cards bought, ${state.result.schemesPlayed} schemes played`}>
            {[
              [state.result.regionsLiberated === 1 ? 'region freed' : 'regions freed', state.result.regionsLiberated],
              [state.result.round === 1 ? 'round' : 'rounds', state.result.round],
              [state.result.cardsBought === 1 ? 'card bought' : 'cards bought', state.result.cardsBought],
              [state.result.schemesPlayed === 1 ? 'scheme' : 'schemes', state.result.schemesPlayed],
            ].map(([label, value]) => (
              <div key={label} className="stat-card">
                <dd>{value}</dd>
                <dt>{label}</dt>
              </div>
            ))}
          </dl>
          <p className="end-screen-story">{won ? WIN_LINE : LOSS_LINE[state.result.lossReason!]}</p>
          {summary.play && (
            <article className="end-play" data-region={summary.play.region}>
              <h2>
                <small>Play of the game, round {summary.play.round}</small>
                {summary.play.title}
              </h2>
              <p>{summary.play.line}</p>
            </article>
          )}
        </section>
        <section className="end-col end-col-data" aria-label="How the game went">
          <EndTally summary={summary} />
          {/* Plan item 614: the final table is the hero; the play of the game is pinned on its region. */}
          <div className="end-screen-map" data-featured={summary.play?.region}>
            <RegionMap state={state} featured={summary.play?.region ? { region: summary.play.region, round: summary.play.round } : undefined} />
          </div>
          {/* Plan item 614: the producers take the result beside the board, with Cath: a cheer for a win, a slump
              for a loss. Half length in the rail at D, a row of busts under the board on a phone. */}
          <div className="end-cast" data-end-cast={won ? 'cheer' : 'slump'}>
            {state.config.producers.map((id) => (
              <figure key={id} className={`end-cast-producer pc-${id}`} data-end-producer={id}>
                {deskEnd ? (
                  <Figure character={id} expression={won ? 'delighted' : 'worried'} pose={won ? 'cheer' : 'slump'} title={`${PRODUCERS[id].name}, ${won ? 'cheering' : 'downcast'}`} />
                ) : (
                  <Portrait character={id} size={56} expression={won ? 'delighted' : 'worried'} />
                )}
                <figcaption>{PRODUCERS[id].name.split(' ')[0]}</figcaption>
              </figure>
            ))}
          </div>
        </section>
        {/* Plan item 484: a Daily ends with a postcard to share; the text share stays as its fallback */}
        {dailyStrip && <DailyPostcard state={state} daily={dailyStrip} grade={summary.grade} />}
        <div className="end-actions">
          {onChapterEnd ? (
            <button
              className="primary"
              ref={endPrimaryRef}
              onClick={() => {
                clearGame()
                onChapterEnd(won, state)
              }}
            >
              Continue
            </button>
          ) : (
            <>
              {onPlayAgain && (
                <button
                  className="primary"
                  ref={endPrimaryRef}
                  onClick={() => {
                    clearGame()
                    onPlayAgain()
                  }}
                >
                  Play again
                  <small>same seed</small>
                </button>
              )}
              {onNewGame && (
                <button
                  onClick={() => {
                    clearGame()
                    onNewGame()
                  }}
                >
                  New game
                </button>
              )}
              <button
                className="end-back"
                onClick={() => {
                  clearGame()
                  onExit()
                }}
              >
                Back to Title
              </button>
            </>
          )}
          <ShareResultButton
            withUrl={!dailyStrip}
            text={dailyStrip ? dailyShareText({ number: dailyStrip.number, layout: state.config.layout ?? 'ring' }, { won, rounds: state.result.round, regions: state.result.regionsLiberated, trust: state.publicTrust }, dailyStrip.streak, dailyStrip.layoutName) : `${won ? 'I liberated Marrow' : 'Marrow held out this time'} in Cathnivore: ${state.result.regionsLiberated} regions liberated in ${state.result.round} rounds, grade ${summary.grade} on ${state.config.difficulty}.`}
          />
        </div>
      </main>
    )
  }

  if (pendingMidScene && pendingTrigger) {
    return <Scene scene={pendingMidScene} chapterId={chapterId} onContinue={() => setDismissedMidScenes((d) => [...d, pendingTrigger.sceneId])} />
  }

  if (passDeviceFor) {
    return (
      <main className="scene pass-device">
        <Portrait character={passDeviceFor} size={96} />
        <h2>Pass the device</h2>
        <p>It's {PRODUCERS[passDeviceFor].name}'s turn.</p>
        <div className="pass-device-cath">
          <CathArt framing="face" expression="smirk" width={44} height={54} title="Cath" />
          <p>No peeking at the other hand. Tap when you've got the device.</p>
        </div>
        <button
          className="pass-device-ready"
          onClick={() => {
            passAckRef.current = passDeviceFor
            setPassDeviceFor(null)
          }}
        >
          I'm ready
        </button>
      </main>
    )
  }

  const rules = resolveRules(state)
  const decision = currentDecision(state)
  const aiProducer = aiProducerRef.current
  const waitingOnAi = decision && 'producer' in decision ? decision.producer === aiProducer : state.activeProducer === aiProducer
  const actions = waitingOnAi || pendingEnemyTurn.length > 0 ? [] : legalActions(state)
  // Plan item 141: on Easy and Normal Cath marks the move she'd play (HeuristicBot's pick, which is deterministic and
  // leaves the rng alone) with a leaf on its card and one line on why. Never on Hard, the Daily, the guided tutorial,
  // a forced decision, or autoplay; Settings can turn it off.
  let suggested: { index: number; why: string } | undefined
  if (
    actions.length > 1 &&
    !decision &&
    !autoplayRef.current &&
    !guidedActive &&
    state.config.difficulty !== 'hard' &&
    !state.config.daily &&
    loadSettings().suggestions
  ) {
    try {
      const [pick] = HeuristicBot.chooseAction(state, rngRef.current)
      const key = JSON.stringify(pick)
      const index = actions.findIndex((a) => JSON.stringify(a) === key)
      if (index >= 0) suggested = { index, why: reasonForAction(state, pick) }
    } catch {
      suggested = undefined
    }
  }
  const isSuggested = (indices: number[]) => (suggested && indices.includes(suggested.index) ? '' : undefined)
  // Plan item 402: the region her suggestion plays into, ringed on the board; lit while that card is looked at.
  const pickAction = suggested ? actions[suggested.index] : undefined
  const cathPickRegion = pickAction && 'region' in pickAction && pickAction.region ? (pickAction.region as RegionId) : undefined
  // Keyed by the action itself, so a preview left over from before a move can't land on a different card.
  const actionKeys = actions.map((a) => JSON.stringify(a))
  const previewActions = (previewKeys ?? []).map((k) => actions[actionKeys.indexOf(k)]).filter((a): a is Action => !!a)
  let previewState: GameState | undefined
  const previewsOn = loadSettings().suggestions
  if (previewsOn && previewActions.length > 0 && !decision && !autoplayRef.current) {
    try {
      const next = applyAction(structuredClone(state), previewActions[0]!)
      // A move that ends the round would preview Hollowell's turn too; only same-round changes are shown.
      if (next.round === state.round && next.activeProducer === state.activeProducer) previewState = next
    } catch {
      previewState = undefined
    }
  }
  const previewRegions = previewActions.flatMap((a) => ('region' in a && a.region ? [a.region as RegionId] : []))
  const ghost = previewsOn && previewRegions.length > 0 ? { regions: [...new Set(previewRegions)], sign: previewActions[0]!.kind === 'openStall' ? ('+' as const) : ('-' as const) } : undefined
  const previewDelta = (f: (g: GameState) => number) => (previewState ? f(previewState) - f(state) : 0)
  const previewProps = (indices: number[]) => {
    const keys = indices.map((i) => actionKeys[i]!)
    return {
      onPointerEnter: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse') setPreviewKeys(keys)
      },
      onPointerLeave: () => setPreviewKeys(null),
      onFocus: (e: React.FocusEvent) => {
        // Keyboard focus previews; a click's focus doesn't (the move is being made, not looked at).
        if ((e.target as HTMLElement).matches(':focus-visible')) setPreviewKeys(keys)
      },
      onBlur: () => setPreviewKeys(null),
      onContextMenu: (e: React.MouseEvent) => {
        // A long-press on a phone previews instead of opening the browser's menu.
        e.preventDefault()
        setPreviewKeys(keys)
      },
    }
  }
  // Plan item 451: the hex a dragged card is over (or the one an armed card has staged) shows what the move does.
  const aimEntry = drag?.over
    ? drag.entries.find((e) => e.region === drag.over)
    : selectedGroup
      ? (pendingChoice ?? selectedGroup.entries.find((e) => e.region === hoverRegion) ?? null)
      : null
  const aimPreview = aimEntry && actions[aimEntry.index] ? actionPreview(state, actions[aimEntry.index]!) : undefined
  const aim =
    aimPreview && aimPreview.chips.length > 0
      ? {
          region: aimPreview.region,
          chips: aimPreview.chips,
          going: (['o', 'b', 'd'] as const).filter((k) => aimPreview.regionDelta[k === 'o' ? 'outlets' : k === 'b' ? 'buyouts' : 'doubt'] < 0),
        }
      : undefined
  // Arrows cycle an armed card's glowing regions, Enter plays the staged one (a focused button keeps its own Enter).
  aimKeysRef.current = (e: KeyboardEvent) => {
    if (!selectedGroup || e.altKey || e.ctrlKey || e.metaKey) return
    const entries = selectedGroup.entries
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (step !== 0) {
      e.preventDefault()
      const at = pendingChoice ? entries.findIndex((en) => en.region === pendingChoice.region) : step > 0 ? -1 : 0
      setPendingChoice(entries[(at + step + entries.length) % entries.length]!)
      return
    }
    if (e.key === 'Enter' && pendingChoice) {
      const t = e.target as HTMLElement | null
      // A focused control (a region hex stages its choice on its own Enter, and React has re-rendered by the
      // time this listener runs) keeps its own Enter: only Enter with nothing focused plays.
      if (e.defaultPrevented || (t && t !== document.body && t.closest('button, a, input, select, textarea, summary, [role="button"], [tabindex]'))) return
      e.preventDefault()
      act(pendingChoice.index)
    }
  }
  // A skip lasts for the rest of the teammate's turn only.
  if (!waitingOnAi) skipTeammateRef.current = false
  const active = state.producers[state.activeProducer]

  // SPEC 8.1: "the first few steps are guided: only the action being taught is enabled." A step with a
  // highlight gates every action except a forced `decide` (never optional) and the one being taught,
  // either a specific action kind or any action targeting the highlighted region. Autoplay never reaches
  // this render path (it calls `legalActions` directly, see the AI-turn effect above), so it's unaffected.
  // If gating would leave nothing playable (a scripting mistake, or the player already cleared the taught
  // move some other way), fall back to the ungated list rather than stranding the player.
  // The prompt strip (chapters 2-6, and chapter 1 outside the guided tutorial) gates on `highlight`.
  const tutorialStep = !guided && !autoplayRef.current && tutorialSteps && tutorialIndex < tutorialSteps.length ? tutorialSteps[tutorialIndex] : undefined
  // The guided tutorial's hard gate: the panel offers only the action the script asks for now (or, on an
  // explain step, the one it asks for next, which `act` still refuses until its own step comes).
  const guidedOffer = guidedActive ? upcomingExpect(tutorialSteps!, tutorialIndex) : undefined
  function guidedAllows(a: Action): boolean {
    return !!guidedExpect && matchesExpect(guidedExpect, a)
  }
  // Every gated state hides the "why not" placeholders: only the action being taught shows.
  const gatedNow = !!tutorialStep?.highlight || guidedActive
  // Whether `a` is genuinely the action a highlight names — used both to gate and (separately, see `act`)
  // to decide whether taking `a` should advance the step. A pending `decide` is never a genuine match: it
  // only needs `tutorialAllows` below to bypass the gate so a forced choice is never blocked, not to be
  // mistaken for the taught action itself (a chapter with both a gated step and an unrelated pending
  // decision at once doesn't exist yet, but this keeps the two concerns from silently coupling).
  function matchesHighlight(a: Action): boolean {
    const highlight = tutorialStep?.highlight
    if (!highlight) return false
    return highlight.kind === 'action' ? a.kind === highlight.action : regionOf(a) === highlight.region
  }
  function tutorialAllows(a: Action): boolean {
    return !tutorialStep?.highlight || a.kind === 'decide' || matchesHighlight(a)
  }
  const allIndices = actions.map((_, i) => i)
  const gatedIndices = allIndices.filter((i) => tutorialAllows(actions[i]!))
  const visibleIndices = guidedActive
    ? allIndices.filter((i) => !!guidedOffer && matchesExpect(guidedOffer, actions[i]!))
    : gatedIndices.length > 0
      ? gatedIndices
      : allIndices

  // SPEC 10.2 targeting mode: group same-action-different-region choices into one button, then let the
  // player tap the glowing region on the map instead of reading N near-identical buttons.
  const standalone: { index: number; action: Action }[] = []
  const groups = new Map<string, { label: string; entries: { index: number; region: RegionId }[] }>()
  visibleIndices.forEach((index) => {
    const a = actions[index]!
    const region = regionOf(a)
    if (region === undefined) {
      standalone.push({ index, action: a })
      return
    }
    const key = actionGroupKey(a)
    const group = groups.get(key) ?? { label: actionGroupLabel(a, state), entries: [] }
    group.entries.push({ index, region })
    groups.set(key, group)
  })

  // ROADMAP 9 "clear disabled and why-not states": Sell's missing counts (Produce too low for 2 or 3)
  // get a disabled placeholder right where the real button would be, so a player learns *why* the full
  // 1-3 range isn't all offered instead of the count quietly shrinking with no explanation. Scoped to
  // Sell only for now, not every action: it's the one whose entire legality is a single resource
  // comparison, so the reason is never ambiguous the way it would be for e.g. Invest (not enough Marks,
  // no affordable card, or the rule not unlocked yet could all look the same from outside) — those stay
  // simply absent, as before, until a later session can give each kind its own real reason. Skipped
  // during a gated tutorial step: SPEC 8.1's "only the action being taught is enabled" already hides
  // everything else outright, and a disabled Sell row competing for attention there would muddy that.
  const sellEntries = standalone.filter((e) => e.action.kind === 'sell')
  const otherStandalone = standalone.filter((e) => e.action.kind !== 'sell' && e.action.kind !== 'invest')
  const investEntries = standalone.filter((e) => e.action.kind === 'invest')
  // Plan item 384: the Sell card's chosen count. It defaults to the count Cath suggests, else 1, and resets
  // whenever the turn's actions change (keyed by them), so a pick never carries into another turn.
  const sellKey = sellEntries.map((e) => actionKeys[e.index]).join('|') + `#${state.activeProducer}`
  const sellCard = (() => {
    if (sellEntries.length === 0) return undefined
    const countOf = (e: (typeof sellEntries)[number]) => (e.action as { count: 1 | 2 | 3 }).count
    const picked = sellPick && sellPick.key === sellKey ? sellEntries.find((e) => countOf(e) === sellPick.count) : undefined
    const chosen = picked ?? sellEntries.find((e) => isSuggested([e.index]) !== undefined) ?? sellEntries[0]!
    return { index: chosen.index, count: countOf(chosen) }
  })()
  const disabledSell: { count: 1 | 2 | 3; missing: number }[] = []
  // Plan item 418 (bug seen in the shots): only when Produce is what's missing; with Produce in hand Sell can be off for
  // another reason (a decision pending), and the strip read 'Need -2 more Produce'.
  if (rules.sell && !gatedNow && sellEntries.length === 0 && active.resources.produce < 1) {
    // Plan item 384: with no Produce at all the one Sell card waits on the shelf as a single strip.
    disabledSell.push({ count: 1, missing: 1 - active.resources.produce })
  }

  // ROADMAP 9 why-not, continued: Invest is the other action whose legality is a single resource
  // comparison per card (Marks vs. `investCost`), so — unlike Scheme/Supply/Rebut/Open Stall, whose
  // legality also depends on region/target state — each unaffordable market slot gets its own
  // unambiguous "Need N more Marks" placeholder, the same way each unaffordable Sell count does.
  const disabledInvest: { improvementId: string; cost: number; missing: number }[] = []
  if (rules.improvements && !gatedNow && !waitingOnAi && pendingEnemyTurn.length === 0) {
    for (const id of state.market) {
      if (!id) continue
      if (investEntries.some((e) => e.action.kind === 'invest' && e.action.improvementId === id)) continue
      const card = IMPROVEMENTS_BY_ID.get(id)
      if (!card) continue
      const cost = investCost(state, state.activeProducer, card)
      if (active.resources.marks < cost) disabledInvest.push({ improvementId: id, cost, missing: cost - active.resources.marks })
    }
  }

  // The same per-card "Need N more Marks" reason `disabledInvest` computes for the main action panel,
  // looked up by card id, for the Market sheet's own Buy-button-less cards to explain themselves too.
  const investMissingByCard = new Map(disabledInvest.map((d) => [d.improvementId, d.missing]))
  function missingMarks(improvementId: string): number | undefined {
    return investMissingByCard.get(improvementId)
  }

  // ROADMAP 9 why-not, continued: a Scheme with `targeting: 'none'` never needs a region (see
  // `legalSchemeTargets`), so its only legality condition is Goodwill vs. `schemeCost` — the same
  // single-comparison shape as Sell/Invest. An 'optional'-targeting Scheme turns out to have exactly the
  // same shape: `legalSchemeTargets` falls back to `[null]` (an untargeted play) whenever no real target
  // exists, so it's never hidden for "no legal target" the way a 'required' Scheme genuinely can be — only
  // for being unaffordable. `state.freeSchemePlays` makes the next Scheme played free regardless of cost,
  // so a card is only genuinely unaffordable when that's spent too.
  const disabledScheme: { schemeId: string; cost: number; missing: number }[] = []
  if (rules.schemes && !state.cathsPlanLocked && !gatedNow && !waitingOnAi && pendingEnemyTurn.length === 0) {
    for (const id of state.cathsPlan) {
      if (!id) continue
      const card = SCHEMES_BY_ID.get(id)
      if (!card || (card.targeting !== 'none' && card.targeting !== 'optional')) continue
      if (standalone.some((e) => e.action.kind === 'scheme' && e.action.schemeId === id)) continue
      if (groups.has(`scheme:${id}`)) continue
      if (state.freeSchemePlays > 0) continue
      const cost = schemeCost(state, state.activeProducer, card)
      if (active.resources.goodwill < cost) disabledScheme.push({ schemeId: id, cost, missing: cost - active.resources.goodwill })
    }
  }
  const schemeMissingByCard = new Map(disabledScheme.map((d) => [d.schemeId, d.missing]))
  function missingGoodwill(schemeId: string): number | undefined {
    return schemeMissingByCard.get(schemeId)
  }

  // ROADMAP 9 why-not, continued: Open Stall has exactly two legality checks in a fixed order — Produce
  // vs. its flat 1-Produce cost, then whether any active region is actually open to place one in
  // (`canOpenStallIn`: under the Stall cap, past the Kingsmarket guard, and adjacent to or holding one of
  // the producer's own Stalls). Unlike a 'required'/'optional' Scheme's single region check, both reasons
  // here are unambiguous to compute directly from state, so a real "every region is full or unreachable"
  // case now gets its own placeholder too, not just the Produce-0 case this used to be scoped to.
  const disabledOpenStall: { text: string } | undefined = (() => {
    if (gatedNow || waitingOnAi || pendingEnemyTurn.length > 0 || groups.has('openStall')) return undefined
    if (active.resources.produce < 1) return { text: 'Need 1 more Produce' }
    const anyLegalRegion = state.config.activeRegions.some((id) => canOpenStallIn(state, state.activeProducer, id))
    return anyLegalRegion ? undefined : { text: 'No region open to place a Stall' }
  })()

  // ROADMAP 9 why-not, continued: Supply and Rebut are per-region grouped actions (SPEC 10.2's targeting
  // mode highlights valid regions on the map rather than listing one button per region), but each kind's
  // legality is still just two checks in a fixed order — a structural one (is there an owned region with
  // something to remove at all: an Outlet, a Buyout, a Doubt) and then a resource comparison (Produce/
  // Goodwill vs. cost). Those two reasons are genuinely distinct, unlike a 'required'/'optional' Scheme's
  // single region check (a missing target there could mean several different things from outside) — so
  // they're worth surfacing instead of leaving the whole group silently absent, same spirit as Sell/
  // Invest/`targeting: 'none'` Scheme/Open Stall above.
  const whyNotGated = gatedNow || waitingOnAi || pendingEnemyTurn.length > 0
  function ownedRegionsWith(filter: (r: GameState['regions'][RegionId]) => boolean) {
    return state.config.activeRegions.map((id) => state.regions[id]).filter((r) => (r.stalls[state.activeProducer] ?? 0) > 0 && filter(r))
  }
  function whyNotSupplyOutlets(count: 1 | 2): { text: string; cost?: { resource: ResourceKind; amount: number } } | undefined {
    if (whyNotGated || groups.has(`supplyOutlets:${count}`)) return undefined
    const candidates = ownedRegionsWith((r) => r.outlets >= count)
    if (candidates.length === 0) return { text: `No Outlet${count > 1 ? 's' : ''} left to remove` }
    const minCost = Math.min(...candidates.map((r) => supplyOutletCostPerOutlet(state, state.activeProducer, r.id) * count))
    const missing = minCost - active.resources.produce
    return missing > 0 ? { text: `Need ${missing} more Produce`, cost: { resource: 'produce', amount: minCost } } : undefined
  }
  function whyNotSupplyBuyout(): { text: string; cost?: { resource: ResourceKind; amount: number } } | undefined {
    if (whyNotGated || groups.has('supplyBuyout')) return undefined
    const candidates = ownedRegionsWith((r) => r.buyouts >= 1 && regionStallTotal(r) >= 2)
    if (candidates.length === 0) return { text: 'No Buyout to remove' }
    const cost = supplyBuyoutCost(state, state.activeProducer)
    const missing = cost - active.resources.produce
    return missing > 0 ? { text: `Need ${missing} more Produce`, cost: { resource: 'produce', amount: cost } } : undefined
  }
  function whyNotRebut(count: 1 | 2): { text: string; cost?: { resource: ResourceKind; amount: number } } | undefined {
    if (whyNotGated || !rules.rebut || groups.has(`rebut:${count}`)) return undefined
    const candidates = ownedRegionsWith((r) => r.doubt >= count)
    if (candidates.length === 0) return { text: `No Doubt to rebut` }
    const cost = rebutCost(state, state.activeProducer, count)
    const missing = cost - active.resources.goodwill
    return missing > 0 ? { text: `Need ${missing} more Goodwill`, cost: { resource: 'goodwill', amount: cost } } : undefined
  }
  const disabledSupplyOutlets = ([1, 2] as const).map((count) => ({ count, reason: whyNotSupplyOutlets(count) })).filter((d) => d.reason)
  const disabledSupplyBuyoutReason = whyNotSupplyBuyout()
  const disabledRebut = ([1, 2] as const).map((count) => ({ count, reason: whyNotRebut(count) })).filter((d) => d.reason)
  // Plan item 149: how many cards sit face down at the end of the desktop hand (the column's 'Not yet' strips).
  const laterCount = () =>
    disabledSell.length +
    disabledInvest.length +
    disabledScheme.length +
    disabledSupplyOutlets.length +
    disabledRebut.length +
    (disabledOpenStall ? 1 : 0) +
    (disabledSupplyBuyoutReason && !groups.has('supplyBuyout') ? 1 : 0)

  function act(actionIndex: number): void {
    const action = actions[actionIndex]!
    // SPEC 8.1: once the taught action is actually taken, move straight to the next tutorial step rather
    // than waiting on a separate "Got it" tap — the gate above already guaranteed this action is the one
    // being taught (or gating had nothing to show, in which case there's nothing to advance past).
    if (guidedActive) {
      // The guided tutorial's hard gate, in code as well as on screen: only the step's own action runs.
      if (!guidedAllows(action)) return
      setTutorialIndex((i) => i + 1)
    } else if (matchesHighlight(action)) setTutorialIndex((i) => i + 1)
    undoStackRef.current = pushUndo(undoStackRef.current, state, action)
    // Plan item 83: the pressed card lifts and sets down toward the board (a buy has its own flight).
    const pressed = lastCardRef.current
    lastCardRef.current = null
    if (pressed && action.kind !== 'invest' && !autoplayRef.current && liftEnabled() && performance.now() - pressed.at < 15_000) {
      liftPlayedCard(pressed.el, liftTarget(regionOf(action)))
    }
    const landed = regionOf(action)
    if (landed && !autoplayRef.current) setStamp({ region: landed, key: Date.now() })
    advance(state, action)
  }

  function endEnemyTurnPlayback(): void {
    setPendingEnemyTurn([])
    setTutorialIndex((i) => (guided && tutorialSteps?.[i]?.waitFor === 'enemyTurn' ? i + 1 : i))
  }

  // What Cath's card shows for the current guided step. An action step follows the action through its
  // phases: its button, then (targeting mode) the glowing region, then Confirm.
  function coachProps(step: TutorialStep): ComponentProps<typeof TutorialCoach> {
    const total = tutorialSteps!.length
    const base = { step: tutorialIndex + 1, total, why: step.why, onSkip: finishTutorial, onRules: () => setShowRulesFromTutorial(true) }
    const mode = stepMode(step)
    if (mode === 'action') {
      const region = step.expect!.region
      const phase = pendingChoice ? 'confirm' : selectedGroup ? 'region' : 'button'
      const text =
        phase === 'confirm'
          ? 'Tap Confirm. Nothing is spent until you do.'
          : phase === 'region' && region
            ? `Now tap ${REGIONS[region].name} on the map. It's the one glowing.`
            : step.text
      return { ...base, targetId: tutorialTargetId(step.target, phase, region), text }
    }
    if (mode === 'enemyTurn') {
      const showing = pendingEnemyTurn.length > 0
      return { ...base, targetId: showing ? tutorialTargetId(step.target) : null, text: step.text, nextLabel: 'Carry on', onNext: endEnemyTurnPlayback }
    }
    const last = tutorialIndex === total - 1
    return {
      ...base,
      targetId: tutorialTargetId(step.target),
      text: step.text,
      nextLabel: last ? 'Let me play' : 'Next',
      onNext: last ? finishTutorial : () => setTutorialIndex((i) => i + 1),
    }
  }

  // Guided tutorial: an action with a region always goes through the map (button, glowing region,
  // Confirm), even with only one region to choose, so the first round teaches targeting too.
  const forceTargeting = !!guidedOffer?.region
  function isGuidedTarget(a: Action): boolean {
    return !!guidedOffer && matchesExpect(guidedOffer, a)
  }

  function undo(): void {
    const popped = popUndo(undoStackRef.current)
    if (!popped) return
    undoStackRef.current = popped.stack
    setState(popped.state)
  }

  // The Market/Cath's Plan sheets (SPEC 10.2) offer a direct Buy/Play button for a card only when the
  // active human producer currently has a legal action for it, reusing the same `actions` this render
  // already computed rather than re-deriving legality.
  function canBuy(improvementId: string): boolean {
    return standalone.some(({ action: a }) => a.kind === 'invest' && a.improvementId === improvementId)
  }

  function buy(improvementId: string): void {
    const entry = standalone.find(({ action: a }) => a.kind === 'invest' && a.improvementId === improvementId)
    if (entry) {
      act(entry.index)
      setShowMarket(false)
    }
  }

  // A Scheme with no region choice is one standalone action; one needing a region lands in `groups` under
  // `scheme:<id>` — a single legal region there still resolves directly (matching the main action panel's
  // own single-entry-group behaviour), more than one opens the map's targeting mode instead.
  function canPlayScheme(schemeId: string): boolean {
    return (
      groups.has(`scheme:${schemeId}`) ||
      standalone.some(({ action: a }) => a.kind === 'scheme' && a.schemeId === schemeId)
    )
  }

  function playScheme(schemeId: string): void {
    const group = groups.get(`scheme:${schemeId}`)
    if (group) {
      if (group.entries.length === 1) act(group.entries[0]!.index)
      else {
        setPendingChoice(null)
        setSelectedGroup(group)
      }
      setShowPlan(false)
      return
    }
    const entry = standalone.find(({ action: a }) => a.kind === 'scheme' && a.schemeId === schemeId)
    if (entry) {
      act(entry.index)
      setShowPlan(false)
    }
  }

  // ROADMAP 8 "the table, part 1: layout": the action list used to render inside the centre `.game`
  // column, squeezed into an internally-scrolling 3-column grid at the bottom (see DECISIONS.md history).
  // Built once here as a value, not a component, so both places that can show it (the phone flow below and
  // the desktop left tray further down, alongside the Farm panel) read the exact same
  // `standalone`/`groups`/`selectedGroup` closures. `useIsDesktopLayout()` (above) mounts exactly one of the
  // two at a time — not both with CSS hiding one, which left a second `.actions`/`.action-item` permanently
  // in the DOM and broke every Playwright strict-mode locator that queried it (e2e/tooltip.spec.ts).
  // Plan item 33: the enemy turn plays in the Actions area (the dock on a phone, the Actions column on a
  // desktop), which has nothing to offer while it runs; over the map it clipped and covered hexes.
  const foldFarm = isDesktop && bigTurn === turnKey
  // Plan item 92: while the enemy turn plays, the map shows each step's change only once its step plays.
  const boardState =
    pendingEnemyTurn.length > 0 && enemyTurnBefore
      ? { ...state, regions: stagedRegions(enemyTurnBefore, state.regions, pendingEnemyTurn, enemyLanded + 1) }
      : state

  // Plan item 149: the cards this turn can play. On a big desktop they are a hand at the table's bottom edge
  // (`.table-hand`, under the map); elsewhere they lead the Actions list.
  const showHand = handOnTable && pendingEnemyTurn.length === 0 && !(waitingOnAi && teammatePick) && !selectedGroup
  const playableCardFaces = (
    <>
          {sellEntries.length > 0 && <span className="action-head" aria-hidden="true">Sell</span>}
          {sellCard && (() => {
            // Plan item 384: Sell is one barrow card with a 1-2-3 count on its face, not three near-identical cards.
            const { index, count } = sellCard
            const a = actions[index]!
            const term = actionTermFor(a)
            const leafIndex = sellEntries.find((e) => isSuggested([e.index]) !== undefined)
            const step = (dir: 1 | -1) => {
              const counts = sellEntries.map((e) => (e.action as { count: 1 | 2 | 3 }).count)
              const next = counts[counts.indexOf(count) + dir]
              if (next) setSellPick({ key: sellKey, count: next })
            }
            return (
              <span
                key="sell"
                className="action-item action-sell"
                data-group="sell"
                data-hand-card=""
                data-sell-count={count}
                data-suggested={leafIndex ? '' : undefined}
                {...previewProps([index])}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') step(1)
                  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') step(-1)
                  else return
                  e.preventDefault()
                }}
              >
                <ActionButton action={a} state={state} sellCount onClick={() => act(index)} />
                <span className="sell-count" role="group" aria-label="How many Produce to sell">
                  {([1, 2, 3] as const).map((n) => {
                    const short = n - active.resources.produce
                    return (
                      <button
                        key={n}
                        type="button"
                        className="sell-count-pip"
                        aria-pressed={n === count}
                        aria-label={`${n} to sell`}
                        disabled={!sellEntries.some((e) => (e.action as { count: number }).count === n)}
                        title={short > 0 ? `Need ${short} more Produce` : undefined}
                        data-leaf={leafIndex && (leafIndex.action as { count: number }).count === n ? '' : undefined}
                        onClick={() => setSellPick({ key: sellKey, count: n })}
                      >
                        {n}
                      </button>
                    )
                  })}
                </span>
                {leafIndex && SUGGEST_LEAF}
                {term && (
                  <Tooltip term={term} label={`What is ${term}?`}>
                    ?
                  </Tooltip>
                )}
              </span>
            )
          })()}
          {investEntries.length > 0 && <span className="action-head" aria-hidden="true">Invest</span>}
          {investEntries.map(({ index, action: a }, position) => {
            const term = actionTermFor(a)
            const Icon = ACTION_ICON[a.kind]
            return (
              <span
                key={index}
                data-group="invest"
                data-hand-card=""
                className={position === 0 && !suggested ? 'action-item action-recommended' : 'action-item'}
                data-buy-card={a.kind === 'invest' ? a.improvementId : undefined}
                data-goal-lift={a.kind === 'invest' && goalLift === investGoal(a.improvementId) ? '' : undefined}
                data-suggested={isSuggested([index])}
                {...previewProps([index])}
              >
                <ActionButton action={a} state={state} Icon={Icon} onClick={() => act(index)} />
                {isSuggested([index]) !== undefined && SUGGEST_LEAF}
                {term && (
                  <Tooltip term={term} label={`What is ${term}?`}>
                    ?
                  </Tooltip>
                )}
              </span>
            )
          })}
          {(otherStandalone.length > 0 || groups.size > 0) && (sellEntries.length > 0 || investEntries.length > 0) && (
            <span className="action-head" aria-hidden="true">Play</span>
          )}
          {otherStandalone.map(({ index, action: a }) => {
            const term = actionTermFor(a)
            const Icon = ACTION_ICON[a.kind]
            return (
              <span
                key={index}
                className="action-item"
                data-group="play"
                data-hand-card=""
                data-suggested={isSuggested([index])}
                data-goal-lift={a.kind === 'scheme' && goalLift === schemeGoal(a.schemeId) ? '' : undefined}
                {...previewProps([index])}
              >
                <ActionButton action={a} state={state} Icon={Icon} tutorialTarget={isGuidedTarget(a)} onClick={() => act(index)} />
                {isSuggested([index]) !== undefined && SUGGEST_LEAF}
                {term && (
                  <Tooltip term={term} label={`What is ${term}?`}>
                    ?
                  </Tooltip>
                )}
              </span>
            )
          })}
          {(() => {
            // Plan item 83: a group's button (a region-target action), whole or as one option of a family card.
            const groupButton = (group: { label: string; entries: { index: number; region: RegionId }[] }, short?: string) => {
              const single = group.entries.length === 1
              const firstAction = actions[group.entries[0]!.index]!
              const cost = single ? actionCost(firstAction, state) : uniformGroupCost(group.entries, actions, state)
              const Icon = ACTION_ICON[firstAction.kind]
              const full = chipLabel(single ? actionLabel(firstAction, state) : `${group.label}…`, !!cost)
              // Plan item 83: a Role group shows its ability ("Injunction…"), as the standalone Role card does.
              const roleText = !short && firstAction.kind === 'role' ? `${PRODUCERS[state.activeProducer].roleName.split(', ').pop()}…` : undefined
              const cardText = !short && !roleText && single ? actionCardLabel(firstAction) : undefined
              // Plan item 103 follow-up: the scheme's painted tile already says Scheme, so the face names the card alone
              // ('Price War in Brindle…' was cut at 1280); the accessible name keeps 'Scheme: '.
              const text = short ?? roleText ?? cardText ?? full.text.replace(/^Scheme: /, '')
              // Plan item 160: a group that still needs a region ends in '…' in the column; the desktop hand's card
              // says so in words instead ('Pick a region' on its own line), so the card never reads as cut.
              const pick = !short && (!single || !!roleText) && /…$/.test(text)
              // Plan item 936: a card with a choice of regions says what it does ('+1 Stall, you pick', a Role's ability);
              // a one-region Role keeps its region on the line (naming it on the name line as well made the face a line
              // taller, and the tray dealt dense).
              const gist = pick && !short && !single ? pickGist(firstAction, state, false) : undefined
              const pickLine = gist ?? (single ? `in ${REGIONS[group.entries[0]!.region].name}` : 'Pick a region')
              // Plan item 936: a one-region Role says what it does there ('−1 Doubt in Brindle Hills'); the head shows
              // where the card has a second line's room (the phone tray), the desktop hand keeps 'in Brindle Hills'.
              const pickWhat = pick && single && roleText ? pickGist(firstAction, state, true) : undefined
              const face = pick ? text.replace(/( in)?…$/, '') : text
              const aria = full.aria ?? (pick || short || roleText || cardText || full.text.startsWith('Scheme: ') ? full.text : undefined)
              return (
                <button
                  aria-label={aria}
                  data-tutorial={isGuidedTarget(firstAction) ? 'action' : undefined}
                  className={short ? 'action-card-draggable action-option' : 'action-card-draggable'}
                  onPointerDown={(e) => {
                    if (guidedActive || e.button !== 0) return
                    dragRef.current = { x0: e.clientX, y0: e.clientY, moved: false, group }
                    e.currentTarget.setPointerCapture(e.pointerId)
                    setPressRegions(group.entries.map((en) => en.region))
                  }}
                  onPointerMove={(e) => {
                    const d = dragRef.current
                    if (!d) return
                    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) return
                    d.moved = true
                    const hex = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest('.region-hex')).find(Boolean)
                    const id = hex?.getAttribute('data-tutorial')?.replace(/^region-/, '')
                    const over = d.group.entries.find((en) => en.region === id)?.region
                    setDrag((prev) => {
                      const dx = prev ? e.clientX - prev.x : 0
                      const tilt = Math.max(-12, Math.min(12, (prev?.tilt ?? 0) * 0.6 + dx * 0.9))
                      return {
                        label: text,
                        x: e.clientX,
                        y: e.clientY,
                        x0: d.x0,
                        y0: d.y0,
                        tilt,
                        regions: d.group.entries.map((en) => en.region),
                        entries: d.group.entries,
                        over,
                      }
                    })
                  }}
                  onPointerUp={(e) => {
                    const d = dragRef.current
                    dragRef.current = null
                    setPressRegions(null)
                    if (!d?.moved) return
                    dragClickGuard.current = true
                    const hex = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest('.region-hex')).find(Boolean)
                    const region = hex?.getAttribute('data-tutorial')?.replace(/^region-/, '')
                    const entry = d.group.entries.find((en) => en.region === region)
                    if (entry) {
                      setDrag(null)
                      act(entry.index)
                      return
                    }
                    // Plan item 451: dropped off every glowing hex, the card springs back to the hand.
                    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                    setDrag((prev) => (prev ? { ...prev, x: prev.x0, y: prev.y0, tilt: 0, over: undefined, back: true } : null))
                    window.setTimeout(() => setDrag((prev) => (prev?.back ? null : prev)), reduce ? 160 : 320)
                  }}
                  onPointerCancel={() => {
                    dragRef.current = null
                    setPressRegions(null)
                    setDrag(null)
                  }}
                  onClick={() => {
                    if (dragClickGuard.current) {
                      dragClickGuard.current = false
                      return
                    }
                    if (guidedActive && !guidedExpect) return
                    if (single && !forceTargeting) act(group.entries[0]!.index)
                    else setSelectedGroup(group)
                  }}
                >
                  <span className="action-label">
                    {!short && Icon && <Icon size={18} />}
                    {short ? text : face.includes('\u00a0· ') ? (
                      // Plan item 368: the region after the name ('Supply 1 Outlet · Brindle Hills') is its own span, so the
                      // phone counter's narrow card can set it on a small line of its own, as a pick line.
                      <>
                        <BuyVerb text={face.slice(0, face.indexOf('\u00a0· '))} />
                        <span className="action-region">
                          <span className="action-region-dot">{'\u00a0· '}</span>
                          {face.slice(face.indexOf('\u00a0· ') + 3)}
                        </span>
                      </>
                    ) : (handOnTable || !isDesktop) && /^(Rebut|Supply): /.test(face) ? (
                      // Plan item 451 (seen mid-drag): the table hand's label is a column, so 'Supply', ':' and
                      // 'remove 1 Outlet' each took a line and pushed 'Pick a region' off the card; one name line.
                      <span className="action-name">
                        <BuyVerb text={face} />
                      </span>
                    ) : (
                      <BuyVerb text={face} />
                    )}
                    {pick && (
                      <>
                        <span className="action-more" aria-hidden="true">…</span>
                        <span className="action-pick" aria-hidden="true">
                          {pickWhat ? (
                            <>
                              <span className="action-pick-what">{pickWhat} </span>
                              in <span className="action-pick-region">{REGIONS[group.entries[0]!.region].name}</span>
                              <span className="action-pick-region-short">{REGIONS[group.entries[0]!.region].name.split(' ')[0]}</span>
                            </>
                          ) : pickLine}
                        </span>
                      </>
                    )}
                  </span>
                  {!short && firstAction.kind === 'role' && !cost ? ROLE_FREE_CHIP : <ActionCostChip cost={cost} />}
                </button>
              )
            }
            // Plan item 83: Supply's three removals and Rebut's two are one card each with their options as keys,
            // so a big turn's Play group is a few rich cards rather than a column of near-identical rows.
            const rendered = new Set<string>()
            const keys = [...groups.keys()]
            return keys.map((key) => {
              if (rendered.has(key)) return null
              const group = groups.get(key)!
              const family = actionFamily(key)
              const members = family ? keys.filter((k) => actionFamily(k) === family) : []
              const firstAction = actions[group.entries[0]!.index]!
              const term = actionTermFor(firstAction)
              if (family && members.length > 1) {
                members.forEach((k) => rendered.add(k))
                const regions = new Set(members.flatMap((k) => groups.get(k)!.entries.map((e) => e.region)))
                const oneRegion = regions.size === 1 && members.every((k) => groups.get(k)!.entries.length === 1) ? [...regions][0]! : undefined
                const Icon = ACTION_ICON[firstAction.kind]
                const name = family === 'supply' ? 'Supply' : 'Rebut'
                return (
                  <span
                    key={`family-${family}`}
                    className="action-item action-family"
                    data-group="play" data-hand-card=""
                    data-family={family}
                    data-suggested={isSuggested(members.flatMap((k) => groups.get(k)!.entries.map((e) => e.index)))}
                    role="group"
                    {...previewProps(members.flatMap((k) => groups.get(k)!.entries.map((e) => e.index)))}
                    aria-label={oneRegion ? `${name} in ${REGIONS[oneRegion].name}` : name}
                  >
                    {isSuggested(members.flatMap((k) => groups.get(k)!.entries.map((e) => e.index))) !== undefined && SUGGEST_LEAF}
                    <span className="action-family-name" aria-hidden="true">
                      {Icon && <Icon size={18} />}
                      <span className="action-family-text">
                        {name}
                        {oneRegion && <span className="action-family-where">{REGIONS[oneRegion].name}</span>}
                      </span>
                    </span>
                    <span className="action-family-options">
                      {members.map((k) => (
                        <span key={k} className="action-family-option">
                          {groupButton(groups.get(k)!, familyOptionLabel(k))}
                        </span>
                      ))}
                    </span>
                    {term && (
                      <Tooltip term={term} label={`What is ${term}?`}>
                        ?
                      </Tooltip>
                    )}
                  </span>
                )
              }
              return (
                <span key={key} className="action-item" data-group="play" data-hand-card="" data-suggested={isSuggested(group.entries.map((e) => e.index))} {...previewProps(group.entries.map((e) => e.index))}>
                  {groupButton(group)}
                  {isSuggested(group.entries.map((e) => e.index)) !== undefined && SUGGEST_LEAF}
                  {term && (
                    <Tooltip term={term} label={`What is ${term}?`}>
                      ?
                    </Tooltip>
                  )}
                </span>
              )
            })
          })()}
    </>
  )
  const playableCards = <RoleProducerContext.Provider value={state.activeProducer}>{playableCardFaces}</RoleProducerContext.Provider>

  // Plan item 167: on a big desktop what can't be played yet is a shelf of small cards, each with its picture.
  const shelf = handOnTable && isDesktop
  const shelfPic = (art: ReactNode) => (shelf ? <span className="later-pic" aria-hidden="true">{art}</span> : null)
  // Plan item 183: the shelf folds to one row (the pinned goal first); each card counts its place as it renders.
  const goal = savingFor[state.activeProducer]
  let shelfCount = 0
  const laterIdx = () => (shelf ? shelfCount++ : undefined)
  const pinnedInvest = shelf && goal ? disabledInvest.find((d) => investGoal(d.improvementId) === goal) : undefined
  const pinnedScheme = shelf && goal && !pinnedInvest ? disabledScheme.find((d) => schemeGoal(d.schemeId) === goal) : undefined
  // How far the goal is, for Cath's line (on every layout), and whether it can be played now.
  const goalEntry = goal ? (disabledInvest.find((d) => investGoal(d.improvementId) === goal) ?? disabledScheme.find((d) => schemeGoal(d.schemeId) === goal)) : undefined
  const goalShort = goalEntry?.missing
  const jarArt = (
    <svg viewBox="0 0 24 30" aria-hidden="true">
      <rect className="jar-lid" x="6" y="1" width="12" height="4" rx="1.2" />
      <path className="jar-glass" d="M7 5h10v2.5c2.6 1 4 3.2 4 6V25a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V13.5c0-2.8 1.4-5 4-6Z" />
      <rect className="jar-fill" x="4" y="9" width="16" height="18" rx="2" />
      <path className="jar-shine" d="M6.5 12.5v10" />
    </svg>
  )
  // Plan item 183: on a phone the goal is a chip on the mat row (the shelf's jar, with its count).
  const goalChipCard = goal && goalEntry ? goalCard(goal) : undefined
  const goalChip =
    goal && goalEntry && goalChipCard && !shelf ? (
      <span
        className="goal-chip saving-jar"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={goalEntry.cost}
        aria-valuenow={Math.max(0, goalEntry.cost - goalEntry.missing)}
        aria-label={`Saving for ${goalChipCard.name}: ${Math.max(0, goalEntry.cost - goalEntry.missing)} of ${goalEntry.cost} ${goalChipCard.coin}`}
        data-coin={goalChipCard.coin === 'Marks' ? 'marks' : 'goodwill'}
        style={{ ['--jar' as string]: String(Math.min(1, (goalEntry.cost - goalEntry.missing) / Math.max(1, goalEntry.cost))) }}
      >
        {jarArt}
        <span className="jar-count">
          {Math.max(0, goalEntry.cost - goalEntry.missing)}/{goalEntry.cost}
        </span>
      </span>
    ) : null
  const togglePin = (key: string) =>
    setSavingFor((cur) => {
      const next = { ...cur }
      if (next[state.activeProducer] === key) delete next[state.activeProducer]
      else next[state.activeProducer] = key
      return next
    })
  // The pin and, on the pinned card, the jar: the coins held toward its price.
  // Plan item 263: on the desktop shelf a priced card shows how far its price is met as a row of coins (filled for
  // those held) and a count, not a red 'Need N more' sentence; a card it is already met for lights its tag.
  const shelfMeter = (name: string, cost: number, missing: number, coin: 'marks' | 'goodwill') => {
    if (!shelf) return null
    const have = Math.max(0, cost - missing)
    const pips = Math.min(cost, 8)
    const lit = Math.round((have / Math.max(1, cost)) * pips)
    return (
      <span
        className="shelf-meter"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={cost}
        aria-valuenow={have}
        aria-label={`${name}: ${have} of ${cost} ${coin === 'marks' ? 'Marks' : 'Goodwill'}`}
        data-coin={coin}
      >
        <span className="shelf-pips" aria-hidden="true">
          {Array.from({ length: pips }, (_, i) => (
            <i key={i} className={i < lit ? 'is-held' : undefined} />
          ))}
        </span>
        <span className="shelf-count" aria-hidden="true">
          {have}/{cost}
        </span>
      </span>
    )
  }
  const shelfGoalBits = (key: string, cost: number, missing: number) => {
    const card = goalCard(key)
    if (!card) return null
    const pinned = goal === key
    const have = Math.max(0, cost - missing)
    return (
      <>
        <button
          type="button"
          className="shelf-pin"
          aria-pressed={pinned}
          aria-label={pinned ? `Stop saving for ${card.name}` : `Save for ${card.name}`}
          title={pinned ? 'Saving for this' : 'Save for this'}
          onClick={() => togglePin(key)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 1.5c-2.3 0-4 1.6-4 3.8 0 2.9 4 7.7 4 7.7s4-4.8 4-7.7c0-2.2-1.7-3.8-4-3.8Z" />
            <circle cx="8" cy="5.4" r="1.5" />
          </svg>
        </button>
        {pinned && shelf && (
          <span
            className="saving-jar"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={cost}
            aria-valuenow={have}
            aria-label={`Saving for ${card.name}: ${have} of ${cost} ${card.coin}`}
            data-coin={card.coin === 'Marks' ? 'marks' : 'goodwill'}
            style={{ ['--jar' as string]: String(Math.min(1, have / Math.max(1, cost))) }}
          >
            {jarArt}
            <span className="jar-count">
              {have}/{cost}
            </span>
          </span>
        )}
      </>
    )
  }
  const investLater = ({ improvementId, cost, missing }: (typeof disabledInvest)[number]) => {
            const card = IMPROVEMENTS_BY_ID.get(improvementId)
            if (!card) return null
            const key = investGoal(improvementId)
            return (
              <span
                key={`disabled-invest-${improvementId}`}
                className="action-item action-invest"
                data-later-idx={laterIdx()}
                data-saving-goal={goal === key ? '' : undefined}
                data-affordable={missing <= 0 ? 'true' : 'false'}
              >
                <button
                  disabled
                  title={`Need ${missing} more ${missing === 1 ? 'Mark' : 'Marks'}`}
                  aria-label={`Invest: buy ${card.name} (${plural(cost, 'Mark')}). Need ${missing} more ${missing === 1 ? 'Mark' : 'Marks'}`}
                >
                  {shelfPic(<Vignette kind={vignetteFor(card)} seed={card.id} />)}
                  <span className="action-label-group">
                    <span className="action-label">
                      <InvestArt size={18} />
                      <BuyVerb text={`Buy ${card.name}`} />
                    </span>
                    <WhyNot text={`Need ${missing} more ${missing === 1 ? 'Mark' : 'Marks'}`} />
                  </span>
                  {shelfMeter(card.name, cost, missing, 'marks')}
                  <ActionCostChip cost={{ resource: 'marks', amount: cost }} was={eventWasPrice(state, card.id)} />
                </button>
                <Tooltip term="Invest" label="What is Invest?">
                  ?
                </Tooltip>
                {shelfGoalBits(key, cost, missing)}
              </span>
            )
          }
  const schemeLater = ({ schemeId, cost, missing }: (typeof disabledScheme)[number]) => {
            const card = SCHEMES_BY_ID.get(schemeId)
            if (!card) return null
            return (
              <span
                key={`disabled-scheme-${schemeId}`}
                className="action-item"
                data-later-idx={laterIdx()}
                data-saving-goal={goal === schemeGoal(schemeId) ? '' : undefined}
                data-affordable={missing <= 0 ? 'true' : 'false'}
              >
                <button disabled title={`Need ${missing} more Goodwill`}>
                  {shelfPic(<SchemeArt size={56} />)}
                  <span className="action-label-group">
                    <span className="action-label">
                      <SchemeArt size={18} />
                      {/* Plan item 104: the picture says Scheme; the word stays for screen readers. */}
                      <span className="visually-hidden">Scheme: </span>
                      {card.name}
                    </span>
                    <WhyNot text={`Need ${missing} more Goodwill`} />
                  </span>
                  {shelfMeter(card.name, cost, missing, 'goodwill')}
                  <ActionCostChip cost={{ resource: 'goodwill', amount: cost }} />
                </button>
                <Tooltip term="Scheme" label="What is Scheme?">
                  ?
                </Tooltip>
                {shelfGoalBits(schemeGoal(schemeId), cost, missing)}
              </span>
            )
          }
  // Plan item 549: on the desktop shelf the goal she is saving for is also shown large under the row: its picture, its
  // name and a fill of the coins held toward its price. With nothing pinned it is the priced card nearest its price.
  const featureCandidates = [
    ...disabledInvest.map((d) => ({ key: investGoal(d.improvementId), cost: d.cost, missing: d.missing })),
    ...disabledScheme.map((d) => ({ key: schemeGoal(d.schemeId), cost: d.cost, missing: d.missing })),
  ].filter((c) => c.cost > 0)
  const featured = shelf
    ? (featureCandidates.find((c) => c.key === goal) ??
      featureCandidates.reduce<(typeof featureCandidates)[number] | undefined>(
        (best, c) => (!best || (c.cost - c.missing) / c.cost > (best.cost - best.missing) / best.cost ? c : best),
        undefined,
      ))
    : undefined
  const featuredCard = featured ? goalCard(featured.key) : undefined
  const goalFeature =
    featured && featuredCard
      ? (() => {
          const have = Math.max(0, featured.cost - featured.missing)
          const share = Math.min(1, have / Math.max(1, featured.cost))
          const imp = featured.key.startsWith('invest:') ? IMPROVEMENTS_BY_ID.get(featured.key.slice(7)) : undefined
          const pinned = goal === featured.key
          // Item 595 (replacing item 586's 'Nothing yet' invite, whose reason, the nearest card repeated in the row
          // above, went with item 589's folded shelf): with nothing pinned, Cath suggests the card nearest its price as
          // a ghosted ticket in her voice, and one tap on Keep pins it.
          const coinWord = featured.missing === 1 && featuredCard.coin === 'Marks' ? 'Mark' : featuredCard.coin
          return (
            <div
              className="goal-feature"
              data-goal-feature={featured.key}
              data-pinned={pinned ? '' : undefined}
              data-suggested={pinned ? undefined : ''}
              // Plan item 882: while Cath tips a move ('I'd play the leaf'), the card keeps its goal and Keep but not her
              // second line, so one Cath voice speaks at the table.
              data-tip={suggested ? '' : undefined}
              data-coin={featuredCard.coin === 'Marks' ? 'marks' : 'goodwill'}
              style={{ ['--goal-fill' as string]: String(share) }}
            >
              <span className="goal-feature-pic" aria-hidden="true">
                {imp ? <Vignette kind={vignetteFor(imp)} seed={imp.id} /> : <SchemeArt size={72} />}
              </span>
              <span className="goal-feature-text">
                <span className="goal-feature-eyebrow">{pinned ? 'Saving for' : 'Cath\u2019s pick'}</span>
                <span className="goal-feature-name">{featuredCard.name}</span>
                <span
                  className="goal-feature-meter"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={featured.cost}
                  aria-valuenow={have}
                  aria-label={`Saving for ${featuredCard.name}: ${have} of ${featured.cost} ${featuredCard.coin}`}
                >
                  <span className="goal-feature-fill" />
                </span>
                <span className="goal-feature-count" aria-hidden="true">
                  <b>{have}</b> of {featured.cost} {featuredCard.coin}
                  {featured.missing > 0 ? ` · ${featured.missing} to go` : ' · ready'}
                </span>
                {!pinned && (
                  <span className="goal-feature-suggest">
                    <span className="goal-feature-line voice">
                      {featured.missing > 0
                        ? `\u201cI\u2019d save for this one, love: ${featured.missing} ${coinWord} short.\u201d`
                        : '\u201cThis one\u2019s paid for, love: it\u2019s in your hand.\u201d'}
                    </span>
                    <button type="button" className="goal-feature-keep" onClick={() => togglePin(featured.key)} aria-label={`Keep ${featuredCard.name} as your goal`}>
                      Keep
                    </button>
                  </span>
                )}
              </span>
            </div>
          )
        })()
      : null
  // Plan item 225: Cath's suggestion, one line in her voice. On a desktop with her at the table it speaks from her
  // bubble there (one Cath voice on screen), elsewhere from the top of the actions.
  // Item 944: her reason, unless it only restates the card she names ('I'd play Satellite Forecast, love. Investing in
  // Satellite Forecast.' read as a leaked label)
  const pickName = suggested ? cathPickName(actions[suggested.index]!, state) : ''
  const pickWhy = suggested && !suggested.why.includes(pickName) ? suggested.why : ''
  const suggestBody = suggested ? (
            <>
              {SUGGEST_LEAF}
              <span>
                {/* Plan item 936: she names the card she means (she said 'the leaf', an icon the player had to find) */}
                <b>Cath:</b> I&rsquo;d play <span data-pick-name="">{pickName}</span>, love.{pickWhy ? ` ${pickWhy}` : ''}
                {goal && goalShort !== undefined && goalCard(goal) && (
                  <span data-goal-line="saving">
                    {` Still saving for ${goalCard(goal)!.name}: ${goalShort} more ${goalShort === 1 && goalCard(goal)!.coin === 'Marks' ? 'Mark' : goalCard(goal)!.coin} to go.`}
                  </span>
                )}
                {goalLift && goalCard(goalLift) && <span data-goal-line="">{` And ${goalCard(goalLift)!.name}'s paid for: it's in your hand.`}</span>}
              </span>
            </>
  ) : null
  // Plan item 958: her tip line previews the play she means: hovering it (D) or a tap on it (P) puts the piece's ghost
  // on the region and the move's change on the ledger, as looking at the card does. A second tap puts it away.
  const tipKeys = suggested ? [actionKeys[suggested.index]!] : []
  const tipPreviewing = !!suggested && previewKeys?.length === 1 && previewKeys[0] === tipKeys[0]
  const tipPreviewProps = suggested
    ? {
        'data-previewing': tipPreviewing ? '' : undefined,
        onPointerEnter: (e: React.PointerEvent) => {
          if (e.pointerType === 'mouse') setPreviewKeys(tipKeys)
        },
        onPointerLeave: (e: React.PointerEvent) => {
          if (e.pointerType === 'mouse') setPreviewKeys(null)
        },
        onPointerDown: (e: React.PointerEvent) => {
          tipPointerRef.current = e.pointerType
        },
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation()
          // A mouse is already previewing it by hovering: its click keeps the preview; a tap toggles it.
          setPreviewKeys(tipPreviewing && tipPointerRef.current !== 'mouse' ? null : tipKeys)
        },
      }
    : {}
  const suggestLine = suggestBody && (
            <p className="suggest-line voice" data-testid="suggest-line">
              {suggestBody}
            </p>
  )
  // Plan item 958: on an upright phone her tip speaks from the dock's bubble, after her line. On a table-first phone her
  // line folds itself away (item 940), and a tap on her then brings back her tip rather than the line she has said.
  const tipKey = suggested ? actionKeys[suggested.index]! : ''
  const phoneTip = phoneTableCath && suggestBody && (phoneTableFirst ? dockTipKey === tipKey : tipTurn) ? suggestBody : null
  const actionsPanel = (
    <div className="actions-well">
      <section
        className="actions"
        data-shelf={shelf ? '' : undefined}
        data-shelf-open={shelf && shelfOpen ? '' : undefined}
        data-rail-section={isDesktop ? 'saving' : undefined}
        data-saving-for={goal}
        tabIndex={0}
        role="region"
        aria-label="Actions"
        data-scroll-cue=""
        onClickCapture={(e) => {
          // Plan item 83: remember which card was pressed, so act() can lift it toward the board.
          const card = (e.target as Element).closest?.('.action-item > button:first-child, .action-family-option > button')
          if (card instanceof HTMLElement && !(card as HTMLButtonElement).disabled) lastCardRef.current = { el: card, at: performance.now() }
        }}
      >
      {pendingEnemyTurn.length > 0 ? (
        <EnemyTurnPlayback
          events={pendingEnemyTurn}
          onStep={(region, beat, step) => {
            // Plan item 966: a beat is a whole memo move, its events `first`..`last` of the turn.
            const beatEvents = beat ? pendingEnemyTurn.slice(beat.first, beat.last + 1) : []
            const event = beatEvents[0]
            setEnemyStepRegion(region)
            setEnemyStep({ events: beatEvents, step, kind: beat?.kind })
            // Everything before this beat has landed by now; this one lands with its flights (at once if nothing flies).
            clearTimeout(landTimerRef.current)
            setEnemyLanded(beat ? beat.first - 1 : pendingEnemyTurn.length - 1)
            const flights = beatEvents.flatMap(flightsFor).length
            if (beat && flights > 0) landTimerRef.current = setTimeout(() => setEnemyLanded((l) => Math.max(l, beat.last)), flightLandMs(flights))
            else if (beat) setEnemyLanded(beat.last)
            const cues = [...new Set(beatEvents.map(eventCue).filter((c): c is NonNullable<typeof c> => !!c))]
            if (cues.length) playCues(cues)
            // Plan item 945: Pell at the table acts each of his beats as it plays.
            const pose = pellBeatPose(event)
            if (pose) pellReact(pose)
          }}
          // The guided tutorial holds each caption until it has been read (and its step moves on with it).
          hold={guidedStep?.waitFor === 'enemyTurn'}
          onDone={endEnemyTurnPlayback}
        />
      ) : waitingOnAi && teammatePick ? (
        // Plan item 34: the pick is lifted as a card with their reason before it lands; a tap skips the rest.
        <div
          className="teammate-pick"
          role="status"
          data-teammate-step={teammatePick.reason}
          style={{ ['--pick' as string]: `var(--p-${state.activeProducer})` }}
          onClick={() => {
            skipTeammateRef.current = true
            commitTeammatePick()
          }}
        >
          <span className={`producer-cameo pc-${state.activeProducer}`} key={`face-${teammatePick.reason}`}>
            <Portrait character={state.activeProducer} size={88} expression={pickExpression(teammatePick.action, teammatePick.reason)} />
          </span>
          <span className="teammate-pick-body">
            <strong>{PRODUCERS[state.activeProducer].name}</strong>
            <span className="teammate-card" key={`card-${teammatePick.from.log.length}`}>
              <span className="teammate-card-name">{actionLabel(teammatePick.action, teammatePick.from)}</span>
              <q className="teammate-card-reason">{teammatePick.reason}</q>
            </span>
            {/* Their turn as a ledger: moves made ticked off, this one lit, the rest to come. */}
            <ol className="boardroom-ledger teammate-ledger" aria-label={`${PRODUCERS[state.activeProducer].name}'s turn`}>
              {(teammateTurn.turn === `${teammatePick.from.round}:${teammatePick.from.activeProducer}` ? teammateTurn.labels : []).map((label, i) => (
                <li key={i} className="done">
                  <span>{label}</span>
                </li>
              ))}
              <li className="now">
                <span>{actionLabel(teammatePick.action, teammatePick.from)}</span>
              </li>
              {Array.from({ length: Math.max(0, teammatePick.from.actionsLeft - (teammatePick.action.kind === 'decide' ? 0 : 1)) }, (_, i) => (
                <li key={`next-${i}`} className="next">
                  <span>Still to come</span>
                </li>
              ))}
            </ol>
            <span className="teammate-pick-hint">
              Tap to skip the rest of their turn
            </span>
          </span>
        </div>
      ) : waitingOnAi ? (
        // Plan item 47: between picks their seat is staged like a pick (the D Actions panel was 560 px of blank
        // cream under one line): their face, a card they are still weighing up, and their turn as a ledger.
        <div
          className="teammate-pick teammate-pick-thinking"
          role="status"
          style={{ ['--pick' as string]: `var(--p-${state.activeProducer})` }}
          onClick={() => {
            skipTeammateRef.current = true
          }}
        >
          <span className={`producer-cameo pc-${state.activeProducer}`}>
            <Portrait character={state.activeProducer} size={88} expression="determined" />
          </span>
          <span className="teammate-pick-body">
            <strong>{PRODUCERS[state.activeProducer].name}</strong>
            <span className="teammate-card teammate-card-thinking">
              <span className="teammate-card-name teammate-thinking-line">
                is weighing up their move
                <span className="thinking-dots" aria-hidden="true">
                  <i>.</i>
                  <i>.</i>
                  <i>.</i>
                </span>
              </span>
            </span>
            <ol className="boardroom-ledger teammate-ledger" aria-label={`${PRODUCERS[state.activeProducer].name}'s turn`}>
              {(teammateTurn.turn === `${state.round}:${state.activeProducer}` ? teammateTurn.labels : []).map((label, i) => (
                <li key={i} className="done">
                  <span>{label}</span>
                </li>
              ))}
              {Array.from({ length: Math.max(0, state.actionsLeft) }, (_, i) => (
                <li key={`next-${i}`} className={i === 0 ? 'now' : 'next'}>
                  <span>{i === 0 ? 'Thinking it over' : 'Still to come'}</span>
                </li>
              ))}
            </ol>
            {/* Plan item 62: while they think, their stall: what they have built so far. */}
            {state.producers[state.activeProducer].improvements.length > 0 && (
              <span className="teammate-stall">
                <Stall producer={state.activeProducer} improvements={state.producers[state.activeProducer].improvements} production={state.producers[state.activeProducer].production} />
              </span>
            )}
            <span className="teammate-pick-hint">Tap to skip the rest of their turn</span>
          </span>
        </div>
      ) : selectedGroup ? (
        pendingChoice ? (
          <>
            <p>{selectedGroup.label} in {REGIONS[pendingChoice.region].name}?</p>
            <button className="primary" data-tutorial="confirm" onClick={() => act(pendingChoice.index)}>Confirm</button>
            <button onClick={() => setPendingChoice(null)}>Cancel</button>
          </>
        ) : (
          <>
            <p className="action-raised">
              <span className="action-raised-name">{selectedGroup.label}</span>
              <span className="action-raised-hint">Tap a glowing region, or drag the card onto one.</span>
            </p>
            <button onClick={() => setSelectedGroup(null)}>Cancel</button>
          </>
        )
      ) : (
        <>
          {/* Plan item 535: with Cath at the table her tips are said only from her bubble (one voice). */}
          {!handOnTable && !phoneTip && suggestLine}
          {/* Plan item 320: on a phone too each playable card's picture is its painted window, full-bleed over the face's top half. */}
          {!handOnTable && (isDesktop ? playableCards : <ArtSceneContext.Provider value="wide">{playableCards}</ArtSceneContext.Provider>)}
          {/* Plan item 83: what this turn can play comes first; what it can't afford yet follows as priced strips. */}
          {disabledSell.length + disabledInvest.length + disabledScheme.length + disabledSupplyOutlets.length + disabledRebut.length > 0 ||
          disabledOpenStall ||
          (disabledSupplyBuyoutReason && !groups.has('supplyBuyout')) ? (
            <span className="action-head action-head-later" aria-hidden="true" data-later={laterCount()}>
              {/* Plan item 225: with the hand on the table the rail's shelf is what she is saving for. */}
              {handOnTable || !isDesktop ? 'Saving for' : 'Not yet'}
            </span>
          ) : null}
          {pinnedInvest && investLater(pinnedInvest)}
          {pinnedScheme && schemeLater(pinnedScheme)}
          {disabledSell.map(({ count, missing }) => (
            <span key={`disabled-sell-${count}`} className="action-item" data-later-idx={laterIdx()}>
              <button disabled title={`Need ${missing} more Produce`}>
                {shelfPic(<SellArt size={44} count={count} />)}
                <span className="action-label-group">
                  <span className="action-label">
                    <SellArt size={18} count={count} />
                    {`Sell ${count} Produce`}
                    <span className="visually-hidden">{` for ${actionEffect({ kind: 'sell', count }, state)!.replace(/^.* for /, '')}`}</span>
                  </span>
                  <WhyNot text={`Need ${missing} more Produce`} />
                </span>
                <SellGainChip gain={actionGain({ kind: 'sell', count }, state)!} />
              </button>
              <Tooltip term="Sell" label="What is Sell?">
                ?
              </Tooltip>
            </span>
          ))}
          {disabledInvest.filter((d) => d !== pinnedInvest).map(investLater)}
          {disabledScheme.filter((d) => d !== pinnedScheme).map(schemeLater)}
          {disabledOpenStall && (
            <span className="action-item" data-later-idx={laterIdx()}>
              <button disabled title={disabledOpenStall.text}>
                {shelfPic(<OpenStallArt size={44} />)}
                <span className="action-label-group">
                  <span className="action-label">
                    <OpenStallArt size={18} />
                    Open Stall
                  </span>
                  <WhyNot text={disabledOpenStall.text} />
                </span>
                {disabledOpenStall.text.startsWith('Need') && <ActionCostChip cost={{ resource: 'produce', amount: 1 }} />}
              </button>
              <Tooltip term="Open Stall" label="What is Open Stall?">
                ?
              </Tooltip>
            </span>
          )}
          {disabledSupplyOutlets.map(({ count, reason }) => (
            <span key={`disabled-supply-outlets-${count}`} className="action-item" data-later-idx={laterIdx()}>
              <button disabled title={reason!.text}>
                {shelfPic(<SupplyArt size={44} />)}
                <span className="action-label-group">
                  <span className="action-label">
                    <SupplyArt size={18} />
                    {`Supply: remove ${count} Outlet${count > 1 ? 's' : ''}`}
                  </span>
                  <WhyNot text={reason!.text} />
                </span>
                {reason!.cost && <ActionCostChip cost={reason!.cost} />}
              </button>
              <Tooltip term="Supply" label="What is Supply?">
                ?
              </Tooltip>
            </span>
          ))}
          {disabledSupplyBuyoutReason && !groups.has('supplyBuyout') && (
            <span className="action-item" data-later-idx={laterIdx()}>
              <button disabled title={disabledSupplyBuyoutReason.text}>
                {shelfPic(<SupplyArt size={44} />)}
                <span className="action-label-group">
                  <span className="action-label">
                    <SupplyArt size={18} />
                    Supply: remove Buyout
                  </span>
                  <WhyNot text={disabledSupplyBuyoutReason.text} />
                </span>
                {disabledSupplyBuyoutReason.cost && <ActionCostChip cost={disabledSupplyBuyoutReason.cost} />}
              </button>
              <Tooltip term="Supply" label="What is Supply?">
                ?
              </Tooltip>
            </span>
          )}
          {disabledRebut.map(({ count, reason }) => (
            <span key={`disabled-rebut-${count}`} className="action-item" data-later-idx={laterIdx()}>
              <button disabled title={reason!.text}>
                {shelfPic(<RebutArt size={44} />)}
                <span className="action-label-group">
                  <span className="action-label">
                    <RebutArt size={18} />
                    {`Rebut: remove ${count} Doubt`}
                  </span>
                  <WhyNot text={reason!.text} />
                </span>
                {reason!.cost && <ActionCostChip cost={reason!.cost} />}
              </button>
              <Tooltip term="Rebut" label="What is Rebut?">
                ?
              </Tooltip>
            </span>
          ))}
          {/* Plan item 183: one row of the shelf shows; the rest wait behind this key. */}
          {/* Plan item 589: on a desktop the shelf is one Saving-for card: the goal on top, the shelf's cards behind
              this key (CSS); on a phone the shelf keeps item 183's one row and this key for the rest. */}
          {shelf && (shelfCount > 3 || (isDesktop && shelfCount > 0)) && (
            <button type="button" className="shelf-fold" data-few={shelfCount <= 6 || undefined} data-all={shelfCount} aria-expanded={shelfOpen} onClick={() => setShelfOpen((o) => !o)}>
              {/* Plan item 548: while the ledger is still blank a tall desktop shows a second row (CSS); the count follows. */}
              {shelfOpen ? (
                'Fold the shelf'
              ) : (
                <>
                  <span className="fold-one-row">{shelfCount - 3} more not yet</span>
                  {shelfCount > 6 && <span className="fold-two-rows">{shelfCount - 6} more not yet</span>}
                  {/* Plan item 799: at D the closed key is a small shelf of crates with the count, not a bare pill. */}
                  <svg className="fold-crates" viewBox="0 0 56 28" aria-hidden="true">
                    <path className="fold-crates-produce" d="M7 12.5a3 3 0 106 0 3 3 0 10-6 0M12 12.8a2.6 2.6 0 105.2 0 2.6 2.6 0 10-5.2 0M24 8a3 3 0 106 0 3 3 0 10-6 0M42 13.5a2.8 2.8 0 105.6 0 2.8 2.8 0 10-5.6 0" />
                    <path className="fold-crates-board" d="M1 24h54v3H1z" />
                    <path className="fold-crates-box" d="M4 14h15v10H4zM21 9h15v15H21zM39 15h14v9H39z" />
                    <path className="fold-crates-slat" d="M4 17.5h15M4 20.8h15M21 12.8h15M21 16.6h15M21 20.4h15M39 18h14M39 21h14" />
                  </svg>
                  <span className="fold-all">{shelfCount} on the shelf</span>
                </>
              )}
            </button>
          )}
          {goalFeature}
        </>
      )}
    </section>
    {/* Plan item 895: the phone hand's count plate ('3-5 of 6 · 9 saving'), on the hand's top edge. */}
    {!isDesktop && !handOnTable && <HandCount />}
    {/* Plan item 895: a hand card held still rises out of the hand at 176 px to read, with a Play key. */}
    {!isDesktop && !handOnTable && <HandLift />}
    </div>
  )

  // SPEC 10.3 desktop 3-column layout (1024px+): both producers' Farms on the left, the map/plan strip in
  // the centre, actions/Market/Cath's Plan/Log on the right, always visible (no scrolling at 1280x800).
  // `.desktop-*` panels reuse the same sheet components in `inline` mode and are shown only above 1024px
  // via CSS; below that the phone layout's toggle buttons and modal sheets (below) still work unchanged.
  // ROADMAP 8, the owner's chat session 2026-09-30: the active producer's panel and the Undo/sheet controls
  // live next to the actions they belong to: in the left tray on desktop (freeing the centre column for
  // the map), in the pinned action tray on phone. Mounted exactly once, like `actionsPanel`.
  const mat = handOnTable && isDesktop
  const producerPanel = (
    <>
      {decision ? (
        <section className="decision">
          <p>
            {decision.kind === 'kingsmarketBonus' && `${PRODUCERS[decision.producer].name}: choose a production bonus`}
            {decision.kind === 'squeezeProductionLoss' && `${PRODUCERS[decision.producer].name}: choose which production to lower`}
            {decision.kind === 'riftSplitFaction' && 'Rift 6, The Split: choose which faction to split'}
            {decision.kind === 'riftSplitRemoval' &&
              `Rift 6, The Split: choose where to remove a ${decision.pieceKind === 'doubt' ? 'Doubt' : decision.pieceKind === 'buyout' ? 'Buyout' : 'Outlet'} from (${decision.remaining + 1} left)`}
          </p>
        </section>
      ) : (
        <section className="active-producer" data-seat={handOnTable && isDesktop ? '' : undefined}>
          {/* Plan item 154: on a big desktop the frame is the active producer's seat at the table: their portrait
              large in a painted chair-back, the action tokens and resources beside them. */}
          {handOnTable && isDesktop && (
            <span className={`producer-seat pc-${state.activeProducer}`} data-seat-producer={state.activeProducer} data-expression={faceExpression(producerFaces[state.activeProducer]) ?? 'neutral'} aria-hidden="true">
              <Portrait character={state.activeProducer} size={150} expression={faceExpression(producerFaces[state.activeProducer])} />
            </span>
          )}
          <span className="active-producer-header">
            <span className={`producer-cameo pc-${state.activeProducer}`}>
              <Portrait character={state.activeProducer} size={48} expression={faceExpression(producerFaces[state.activeProducer])} />
            </span>
            <strong>{PRODUCERS[state.activeProducer].name}</strong>
            {/* Plan item 62: on a phone, the last three things she bought as crates on a little plank, opening
                the Farm sheet's whole stall. */}
            {active.improvements.length > 0 && (
              <button className="mobile-only stall-strip" onClick={() => setShowFarm(true)} aria-label={`${PRODUCERS[state.activeProducer].name}'s stall: ${active.improvements.length} Improvements. Open the Farm`}>
                {active.improvements.slice(-3).map((id) => {
                  const card = IMPROVEMENTS_BY_ID.get(id)
                  return card ? (
                    <span key={id} className="stall-item stall-strip-item" data-tag={card.tags[0]} data-card={id}>
                      <Vignette kind={vignetteFor(card)} seed={card.id} />
                    </span>
                  ) : null
                })}
                {active.improvements.length > 3 && <b className="stall-strip-more">+{active.improvements.length - 3}</b>}
              </button>
            )}
          </span>
          {/* Plan item 167: on a big desktop the ledger is the producer's player mat: a crate, a coin stack and a
              rosette on a wooden board, each with its count and this round's income. */}
          <span className={mat ? 'ledger player-mat' : 'ledger'} data-player-mat={mat ? '' : undefined}>
            <LedgerChip term="Produce" Icon={ProduceIcon} value={activeResources?.produce ?? active.resources.produce} income={active.production.produce} tick={produceTick} incomeTick={produceIncomeTick} tutorial="produce" delta={previewDelta((g) => g.producers[g.activeProducer].resources.produce)} art={mat ? <MatCrate count={activeResources?.produce ?? active.resources.produce} /> : undefined} />
            <LedgerChip term="Marks" Icon={MarksIcon} value={activeResources?.marks ?? active.resources.marks} income={active.production.marks} tick={marksTick} incomeTick={marksIncomeTick} delta={previewDelta((g) => g.producers[g.activeProducer].resources.marks)} art={mat ? <MatCoins count={activeResources?.marks ?? active.resources.marks} /> : undefined} />
            <LedgerChip term="Goodwill" Icon={GoodwillIcon} value={activeResources?.goodwill ?? active.resources.goodwill} income={active.production.goodwill} tick={goodwillTick} incomeTick={goodwillIncomeTick} tutorial="goodwill" delta={previewDelta((g) => g.producers[g.activeProducer].resources.goodwill)} art={mat ? <MatRosette count={activeResources?.goodwill ?? active.resources.goodwill} /> : undefined} />
          </span>
          <span className="pips" data-tutorial="actions-left" role="img" aria-label={`Actions left: ${state.actionsLeft} of ${ACTIONS_PER_ROUND}`}>
            <span className="pips-label">Actions</span>
            {Array.from({ length: ACTIONS_PER_ROUND }, (_, i) => (
              <i key={i} className={i < state.actionsLeft ? 'pip on' : 'pip'} />
            ))}
          </span>
          {goalChip}
        </section>
      )}
    </>
  )
  // AAA UI M4 4.3: on a phone the controls are a tab rail on a kraft strip, Undo as a round key on its
  // left; on desktop only Undo shows, at the foot of the Actions frame. The visible words stay the
  // accessible names ("Undo", "Farm", "Market", "Cath's Plan", "Log").
  const controls = (
    <footer className="controls">
      <button
        className="rail-undo"
        disabled={!canUndo(undoStackRef.current) || pendingEnemyTurn.length > 0 || waitingOnAi || guidedActive}
        onClick={undo}
      >
        <UndoIcon size={22} />
        <span className="rail-undo-text">Undo</span>
        {/* Plan item 196: on a desktop Undo is a rubber stamp that voids the last line on the ledger's receipt. */}
        <span className="rail-undo-void" aria-hidden="true">Void</span>
      </button>
      <button
        className={`${foldFarm ? 'rail-tab rail-tab-farm' : 'mobile-only rail-tab rail-tab-farm'}${showFarm ? ' is-open' : ''}`}
        onClick={() => setShowFarm(true)}
      >
        <FarmIcon />
        <span>Farm</span>
        {/* Plan item 62: on a narrow phone the stall's newest crate rides the Farm tab, with how many she owns. */}
        {active.improvements.length > 0 && (
          <span className="rail-tab-stall" aria-hidden="true">
            {(() => {
              const card = IMPROVEMENTS_BY_ID.get(active.improvements.at(-1)!)
              return card ? (
                <span className="stall-item rail-tab-crate" data-tag={card.tags[0]}>
                  <Vignette kind={vignetteFor(card)} seed={card.id} />
                </span>
              ) : null
            })()}
            <b>{active.improvements.length}</b>
          </span>
        )}
      </button>
      {rules.improvements && (
        <button className={showMarket ? 'mobile-only rail-tab is-open' : 'mobile-only rail-tab'} onClick={() => setShowMarket(true)}>
          <MarketIcon />
          <span>Market</span>
        </button>
      )}
      {rules.schemes && (
        <button
          className={showPlan ? 'mobile-only rail-tab is-open' : 'mobile-only rail-tab'}
          aria-label={'Cath\u2019s Plan'}
          onClick={() => setShowPlan(true)}
        >
          <PlanIcon />
          <span aria-hidden="true">Plan</span>
        </button>
      )}
      <button className={showLog ? 'mobile-only rail-tab is-open' : 'mobile-only rail-tab'} onClick={() => setShowLog(true)}>
        <LogIcon />
        <span>Log</span>
      </button>
    </footer>
  )

  const eventTicket = state.config.marketEvent ? (
    <p className="event-ticket" data-event={state.config.marketEvent}>
      <b>
        <span className="event-name">{MARKET_EVENTS[state.config.marketEvent].name}</span>
        <span className="event-name-short" aria-hidden="true">{EVENT_SHORT[state.config.marketEvent]}</span>
      </b>
      <span className="event-rule">{eventRule(state.config.marketEvent)}</span>
      <span className="event-rule-short" aria-hidden="true">{eventRule(state.config.marketEvent, true)}</span>
    </p>
  ) : null
  return (
    // Gate 7: the wide left column for a big turn is an attribute here, not a `:has()` on the layout (each
    // hand-over re-matched it across the table).
    <div className="game-layout" ref={layoutRef} data-big-turn={foldFarm ? '' : undefined}>
      {(lostLandTick > 0 || riftTick > 0) && (
        <div key={`${lostLandTick}-${riftTick}`} className={riftTick > 0 && (state.rift === 3 || state.rift === 6) ? 'danger-flash danger-flash-deep' : 'danger-flash'} aria-hidden="true" />
      )}
      {/* tabIndex so axe's "scrollable-region-focusable" rule is satisfied unconditionally, not just when
          the panel happens to contain a focusable button — the desktop column scrolls (overflow-y: auto,
          SPEC 10.3), and at some game states (nothing affordable yet in Market/Cath's Plan) it can have no
          focusable descendants of its own, which the right column hit at random in this session's
          testing. */}
      <aside className="desktop-col desktop-col-left" tabIndex={0} data-big-turn={foldFarm ? (tightTurn === turnKey ? 'tight' : '') : undefined}>
        {/* AAA UI M4 fix: the Farm ledger folds into the producer frame (one line a producer) so the
            Actions frame below keeps the column's height for the verbs. */}
        {isDesktop && (
          <div className="sheet-panel producer-sheet frame" data-rail-section="you">
            {/* Plan item 870: at the seated table her wooden board holds the partner's board too, pinned onto it,
                so the rail is one board and the goal card, not a stack of boxes. */}
            <div className="rail-board" data-board={handOnTable && !decision ? '' : undefined}>
              {producerPanel}
              {!foldFarm && <FarmSheet state={state} onClose={() => {}} inline />}
            </div>
          </div>
        )}
        {/* ROADMAP 8: the actions tray lives here on desktop, not the right column — Market/Cath's Plan/Log
            already claim nearly all of the right column's height budget on their own (measured directly:
            close to the full 768px at 1280x800), while the Farm panel leaves real headroom. Mounted only
            when `useIsDesktopLayout()` says so, not just hidden by CSS: `actionsPanel` is otherwise mounted
            twice at once (here and in the phone flow below), and Playwright's strict-mode locators count
            DOM matches regardless of `display: none` — e2e/tooltip.spec.ts caught this directly. Wrapped in
            `.sheet-panel` to match the tray it sits alongside. */}
        {isDesktop && (
          <div className="sheet-panel actions-sheet frame">
            {/* Plan item 225: with the hand on the table the rail holds no actions, so no "Actions" heading. */}
            {!handOnTable && <h2 className="frame-title">Actions</h2>}
            {actionsPanel}
            {/* Plan item 190: the rail's foot holds the game's ledger, Trust and land changes as till receipts. */}
            <RailBook state={state} seed={seed} aiReasons={aiReasons} />
            {controls}
          </div>
        )}
      </aside>

      <main className="game" data-table-cath={tableCath ? '' : undefined} data-table-first={phoneTableFirst ? '' : undefined}>
      {/* ROADMAP 8 "the table, part 1: layout": SPEC 10.2's phone "Bottom panel (fixed)" — the active
          producer, actions and Undo/sheet buttons below — must stay visible without scrolling the page to
          reach it (previously all of this just sat at the end of one long scrolling column, so only the
          first action button was ever on-screen without a scroll, a real gap this wrapper closes). Splits
          `.game` into two flex children: this one (everything *about* the current state — topbar, companion,
          plan strip, map) scrolls internally if it doesn't fit; `.action-tray` below (the actual controls)
          keeps its natural size and is always the second, non-scrolling child, so simple flexbox does the
          pinning with no fixed positioning or measured JS height needed. A plain `display: contents` on
          desktop (`@media (max-width: 1023.98px)` below) makes both wrappers a no-op there — every element
          still flows directly in `.game`'s own column exactly as before this session. */}
      <div className="game-scroll">
      {/* AAA UI M4 (aaa-ui-specs.md "cathnivore" 4.9): the Market Board, one card-stock strip in four
          cells (icon, tabular figure, segmented meter) plus the Menu key. The words stay inside each
          cell's tooltip trigger, visible from landscape up and read by screen readers on a phone. */}
      <header className="market-board" aria-label="Market board">
        <div className="board-cell board-round" data-meter="round" role="group" aria-label={`Round ${state.round} of ${state.round + state.pressureDeck.length}`}>
          <span className="board-head">
            <BoardObject kind="slate" value={state.round} max={state.round + state.pressureDeck.length} />
            <span className="board-label">Round</span>
            <span key={roundTick} className={roundTick > 0 ? 'num board-num hud-tick' : 'num board-num'}>
              {state.round}
              <span className="board-of">/{state.round + state.pressureDeck.length}</span>
            </span>
          </span>
        </div>
        <div className="board-cell" data-tutorial="trust" data-meter="trust" role="group" aria-label={`Public Trust ${counters.publicTrust} of ${TRUST_MAX}`}>
          <Tooltip term="Public Trust">
            <span className="board-head">
              <BoardObject kind="jar" value={counters.publicTrust} max={TRUST_MAX} preview={previewState?.publicTrust} />
              <span className="board-label">Trust</span>
              <span key={trustTick} className={trustTick > 0 ? 'num board-num hud-tick' : 'num board-num'}>{counters.publicTrust}</span>
              {counterDrop && counterDrop.trust > 0 ? (
                <span key={counterDrop.key} className="board-drop" data-counter-drop="trust" aria-hidden="true">
                  −{counterDrop.trust}
                </span>
              ) : null}
            </span>
          </Tooltip>
        </div>
        <div className={counters.lostLandPool <= 3 ? 'board-cell board-cell--danger' : 'board-cell'} data-meter="land" role="group" aria-label={`Land left ${counters.lostLandPool} of ${lostLandStartingPool(state)}`}>
          <Tooltip term="Lost Land">
            <span className="board-head">
              <BoardObject kind="deeds" value={counters.lostLandPool} max={lostLandStartingPool(state)} preview={previewState?.lostLandPool} />
              {/* Critique 2026-11-03: the pool counts land still left to lose (a full bar is good), so the label says
                  so; "Lost Land" over a full bar read as ten regions lost. The tooltip keeps the rules term. */}
              <span className="board-label">{counters.lostLandPool <= 3 ? `Last ${counters.lostLandPool}` : <>Land<span className="board-label-more"> left</span></>}</span>
              <span key={lostLandTick} className={lostLandTick > 0 ? 'num board-num hud-tick' : 'num board-num'}>{counters.lostLandPool}</span>
              {counterDrop && counterDrop.land > 0 ? (
                <span key={counterDrop.key} className="board-drop" data-counter-drop="land" aria-hidden="true">
                  −{counterDrop.land}
                </span>
              ) : null}
            </span>
          </Tooltip>
        </div>
        <div className="board-cell" data-meter="rift" role="group" aria-label={`Rift ${state.rift} of ${RIFT_MAX}`}>
          <Tooltip term="Rift">
            <span className="board-head">
              <BoardObject kind="plate" value={state.rift} max={RIFT_MAX} preview={previewState?.rift} />
              <span className="board-label">Rift</span>
              <span key={riftTick} className={riftTick > 0 ? 'num board-num hud-tick' : 'num board-num'}>{state.rift}</span>
            </span>
          </Tooltip>
        </div>
        {/* SPEC 10.2: the menu button belongs in the fixed top bar. */}
        <button className="btn-icon board-menu" onClick={onExit} aria-label="Menu">
          <MenuIcon size={22} />
        </button>
      </header>

      {/* Plan item 20: on desktop Cath's aside and tomorrow's papers share one row, so the board gets the height. */}
      <div className={tableCath ? 'table-head with-table-cath' : 'table-head'} data-hollowell-stage={deskTableCath && tableCath ? 'desk' : undefined} data-desk-wing={deskTableCath && deskWing ? '' : undefined} data-hollowell-turn={pendingEnemyTurn.length > 0 ? '' : undefined}>
      {!tableCath && <CathCompanion expression={cathReaction.expression} line={cathReaction.line} />}

      {!guided && tutorialSteps && tutorialIndex < tutorialSteps.length && (
        tipCollapsedAt === tutorialIndex ? (
          // AAA UI M4 fix: on a phone the note folds to a pill so the map keeps its full aspect.
          <button type="button" className="tutorial-pill" aria-expanded="false" onClick={() => setTipCollapsedAt(null)}>
            <CathArt className="tutorial-prompt-cath" framing="face" width={22} height={27} />
            Cath&rsquo;s tip
          </button>
        ) : (
        <section className="tutorial-prompt" aria-label="Cath's tip">
          {/* ROADMAP "tutorial prompts spoken by her": her face, so the line reads as Cath teaching,
              not an anonymous system message. Decorative (the section's own text already says it). */}
          <span className="tutorial-prompt-cameo" aria-hidden="true">
            <CathArt className="tutorial-prompt-cath" framing="face" width={30} height={37} />
          </span>
          <p>
            {tutorialSteps[tutorialIndex]!.text}{' '}
            {/* SPEC 8.1: "a '?' link to the rules reference," alongside every tutorial prompt. It wears
                the same italic "i" as every other explain-this trigger. */}
            <button type="button" className="tooltip-trigger-button tooltip-info tutorial-rules-link" aria-label="Open the rules reference" onClick={() => setShowRulesFromTutorial(true)}>
              ?
            </button>
          </p>
          <span className="tutorial-prompt-keys">
            {/* SPEC 8.1: a step teaching one action/region advances by taking it (see `act`'s auto-advance);
                an informational step (no highlight) has nothing to take, so it still needs a manual tap. */}
            {!tutorialSteps[tutorialIndex]!.highlight && <button onClick={() => setTutorialIndex((i) => i + 1)}>Got it</button>}
            <button type="button" className="tutorial-fold" aria-label="Fold Cath's tip away" aria-expanded="true" onClick={() => setTipCollapsedAt(tutorialIndex)}>
              <span aria-hidden="true">{'\u2303'}</span>
            </button>
          </span>
        </section>
        )
      )}

      {/* ROADMAP 8: the plan strip and the map legend used to be two separate full-width rows stacked
          above the map — both are compact, low-height content (a handful of short labels), so on desktop,
          where the centre column is far wider than the map itself, they share one row instead. `.plan-strip`
          grows to fill the leftover width; `.map-legend` keeps its own natural size. Phone keeps the original
          two-row stack (`.plan-legend-row` is a plain block there, see global.css) since the narrower column
          has no spare width to share. */}
      {/* Plan item 212: on an upright phone, tomorrow's papers fold into one glossy placard hung from Pell's portrait,
          so the board starts near the top of the screen; a tap opens the three memos as a sheet over the table. */}
      <div className="papers">
      <button
        type="button"
        className="papers-placard"
        data-intent-placard
        aria-expanded={papersOpen}
        aria-controls="papers-sheet"
        aria-label={`Tomorrow's papers: ${(['squeeze', 'expand', 'scout'] as const)
          .map((slot) => `${slot[0]!.toUpperCase()}${slot.slice(1)} ${state[slot] ? pressureLabel(state[slot]) : 'empty'}`)
          .join(', ')}`}
        onClick={() => setPapersOpen((o) => !o)}
      >
        {/* Plan item 945: Pell at half length at the board's top right, answering Cath's figure at the bottom left; his
            pose follows the table (pellBeat), and the clipboard he holds out is his plan. */}
        {/* Plan item 966: on Hollowell's round end he steps forward over the board's corner (88x140), back after it. */}
        <span className="papers-placard-bust" data-pell-pose={pellBeat ?? rivalMood(cathReaction.expression)} data-forward={pendingEnemyTurn.length > 0 || undefined} aria-hidden="true">
          <ExecPortrait mood={pellBeat ?? rivalMood(cathReaction.expression)} crop="half" />
          <span className="papers-placard-name">G. Pell</span>
        </span>
        {/* Plan item 997: the three moves are three pips under him (the sheet holds their words). */}
        <span className="papers-placard-slots" aria-hidden="true">
        {(['squeeze', 'expand', 'scout'] as const).map((slot) => {
          const card = state[slot]
          const hits = card ? planPreview(state, slot).regions : []
          const target = !card ? null : hits.length === 0 ? pressureLabel(card) : REGIONS[hits[0]!].name
          const step = slot === 'scout' ? 1 : slot === 'expand' ? 2 : 3
          return (
            // Keyed on the card, so a card the conveyor moves in re-mounts and stamps (the strip's arming can't show while folded).
            <span key={`${slot}-${card?.id ?? 'none'}`} className="papers-placard-slot" data-slot={slot} data-hot={planHighlightSlot === slot || undefined} data-empty={!card || undefined} data-more={hits.length > 1 || undefined} aria-hidden="true">
              {/* Plan item 945: where the card stands on the conveyor (Scout, then Expand, then Squeeze), as a three-pip bar
                  along the tab's foot; a second target region is a '+1' tag at its top right. */}
              <span className="papers-placard-pips" data-step={step}>
                <i />
                <i />
                <i />
              </span>
              <span className="papers-placard-head">
                <PlanArt kind={slot} size={18} />
                <b>{slot === 'squeeze' ? 'Squeeze' : slot === 'expand' ? 'Expand' : 'Scout'}</b>
              </span>
              {hits.length > 1 && <span className="papers-placard-more">+{hits.length - 1}</span>}
              {target ? (
                <span className="papers-placard-chip" data-region={hits.length > 0 || undefined}>
                  {/* Under 380 px a long name gives way to its short one (`SHORT_NAMES`, as the board's plates do). */}
                  {hits.length > 0 && SHORT_NAMES[hits[0]!] ? (
                    <>
                      <span className="papers-placard-long">{target}</span>
                      <span className="papers-placard-short">{SHORT_NAMES[hits[0]!]}</span>
                    </>
                  ) : (
                    target
                  )}
                </span>
              ) : (
                <span className="papers-placard-none">Empty</span>
              )}
            </span>
          )
        })}
        </span>
      </button>
      <section ref={planStripRef} id="papers-sheet" className="plan-strip" aria-label="Tomorrow's papers" data-round={state.round} data-corp="hollowell" data-open={papersOpen || undefined}>
        {(['squeeze', 'expand', 'scout'] as const).map((slot) => {
          const slotLabel = slot === 'squeeze' ? 'Squeeze' : slot === 'expand' ? 'Expand' : 'Scout'
          const card = state[slot]
          const preview = planPreview(state, slot)
          // Plan item 951: at a desktop table the targets stand under the move as chips of their own (buttons can't nest).
          const memoChips = deskTableCath && preview.regions.length > 0
          return (
            <span key={`${slot}-${card?.id ?? "none"}`} className="plan-strip-item" data-slot={slot} data-memo-chips={memoChips || undefined}>
              <button
                type="button"
                aria-pressed={planHighlightSlot === slot}
                className={planHighlightSlot === slot ? 'plan-strip-active' : ''}
                onClick={() => {
                  // A tap pins or unpins; it also ends any hover or focus peek, so unpinning really clears.
                  setPlanPeekSlot(null)
                  setPlanHighlightSlot((s) => (s === slot ? null : slot))
                  // Plan item 212: the phone sheet closes so the marked hexes show.
                  setPapersOpen(false)
                }}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setPlanPeekSlot(slot)}
                onPointerLeave={() => setPlanPeekSlot((s) => (s === slot ? null : s))}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && setPlanPeekSlot(slot)}
                onBlur={() => setPlanPeekSlot((s) => (s === slot ? null : s))}
              >
                {/* ROADMAP 10: the enemy's plan strip becomes agenda-card-like — STYLE.md 8's Agenda
                    cards put "the faction logo top-left"; both corporations act through every slot
                    (SPEC 4.7's Scout/Expand/Squeeze all place or count Hollowell pieces, several also
                    count or add Candor Doubt), so both logos brand every card rather than picking one. */}
                {/* AAA UI M4 fix: a dateline row in normal flow (the logos used to sit on the headline's
                    first letter), with the Pressure card's stage spelled out. */}
                <span className="plan-strip-dateline" aria-hidden="true">
                  {/* Plan item 100: where this card stands on Hollowell's conveyor (it arrives as Scout, Expands
                      the round after, then Squeezes): three chevrons, lit up to this slot. */}
                  <span className="plan-strip-dial" data-step={slot === 'scout' ? 1 : slot === 'expand' ? 2 : 3}>
                    <i />
                    <i />
                    <i />
                  </span>
                  {/* Plan item 173: Hollowell's plate on its dashboard (desktop only; a phone's card has no room). */}
                  <span className="plan-strip-plate">Hollowell</span>
                  {card && (
                    <span className="plan-strip-card-meta">
                      <span className="plan-strip-stage" title={`Pressure stage ${romanStage(card.stage)}`}><span className="plan-strip-stage-word">Stage </span>{romanStage(card.stage)}</span>
                      {pressureIconTypes(card).map((type) => (
                        <RegionTypeIcon key={type} type={type} size={13} />
                      ))}
                    </span>
                  )}
                </span>
                {/* Plan item 100: the move's own picture in the corporations' plastic (two 11 px logos were here),
                    beside its headline and effect. */}
                <PlanArt kind={slot} size={38} />
                <span className="plan-strip-headline">{slotLabel}</span>
                <span className="visually-hidden">: </span>
                <span className="plan-strip-effect">{card ? pressureLabel(card) : 'Empty'}</span>
                {/* Plan item 25: what the card will do, by region, from the rules (planPreview). */}
                {/* Plan item 47: a phone's narrow card shows the short line; the full one stays for the
                    accessible name (visually hidden there) and for wider cards. */}
                <span className="plan-strip-target plan-strip-target-full" data-long={preview.summary.length > LONG_MAX || undefined} data-chips-out={memoChips || undefined}>
                  <TargetLine line={preview.summary} names={preview.regions.map((r) => REGIONS[r].name)} />
                  {/* Plan item 189: a region under Mara's Injunction stays on Expand's card, struck through. */}
                  {slot === 'expand' &&
                    state.expandSkip.map((r) => (
                      <span key={r} className="plan-chip plan-chip-enjoined" data-enjoined={r}>
                        <span className="visually-hidden"> (skipped by Injunction: </span>
                        {REGIONS[r].name}
                        <span className="visually-hidden">)</span>
                      </span>
                    ))}
                </span>
                {preview.short !== preview.summary && (
                  <span className="plan-strip-target plan-strip-target-short" aria-hidden="true">
                    <TargetLine line={preview.short} names={preview.regions.map((r) => REGIONS[r].name)} />
                  </span>
                )}
                {card && <span className="visually-hidden">{`, stage ${card.stage}`}</span>}
              </button>
              {/* A separate trigger, not nested inside the button above: that button already has its own
                  tap meaning (toggle the map highlight), so a tooltip needs its own affordance rather than
                  fighting it for the same tap (SPEC 10.5, alongside SPEC 10.2's highlight behaviour). */}
              <Tooltip term={slotLabel} label={`What is ${slotLabel}?`}>
                ?
              </Tooltip>
              {memoChips && (
                <span className="plan-memo-chips" aria-label={`${slotLabel} targets`} role="group">
                  {preview.regions.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className="plan-memo-chip"
                      data-memo-chip={r}
                      data-lit={planChip?.slot === slot && planChip.region === r ? '' : undefined}
                      aria-label={`${slotLabel} targets ${REGIONS[r].name}: show it on the board`}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && setPlanChip({ slot, region: r })}
                      onPointerLeave={() => setPlanChip((c) => (c?.slot === slot && c.region === r ? null : c))}
                      onFocus={() => setPlanChip({ slot, region: r })}
                      onBlur={() => setPlanChip((c) => (c?.slot === slot && c.region === r ? null : c))}
                      onClick={() => setPlanChip({ slot, region: r })}
                    >
                      {REGIONS[r].name}
                    </button>
                  ))}
                  {slot === 'expand' &&
                    state.expandSkip.map((r) => (
                      <span key={`skip-${r}`} className="plan-chip plan-chip-enjoined" data-enjoined={r}>
                        <span className="visually-hidden"> (skipped by Injunction: </span>
                        {REGIONS[r].name}
                        <span className="visually-hidden">)</span>
                      </span>
                    ))}
                </span>
              )}
            </span>
          )
        })}
        {/* Plan item 531: on a desktop the three moves sit on one acrylic plaque docked into Pell's medallion; its
            chrome tab names the plan and, while you look at a move, says that move's slogan in his voice. */}
        {(() => {
          const slot = planHotSlot
          const first = slot ? planPreview(state, slot).regions[0] : undefined
          return (
            <span className="plan-plaque-tab" aria-hidden="true" data-slot={slot ?? undefined}>
              {slot ? (
                <>
                  <span className="plan-plaque-quote">{`\u201c${planSlogan(slot, state[slot]?.id, first ? REGIONS[first].name : undefined)}\u201d`}</span>
                  <span className="plan-plaque-sign">G. Pell</span>
                </>
              ) : (
                <>
                  <b>Hollowell</b>
                  <span>Quarterly Plan</span>
                </>
              )}
            </span>
          )
        })()}
      </section>
      </div>
      {/* Plan item 92: Hollowell's face across the table from Cath, his mood the mirror of hers. */}
      <Rival mood={pellBeat ?? rivalMood(cathReaction.expression)} />
      {/* Plan item 814: at a desktop table the move you look at draws its line to its targets on the board. */}
      {deskTableCath && <PlanArrows slot={planThreat?.slot ?? null} regions={planThreat?.regions ?? []} stripRef={planStripRef} />}
      {/* Plan item 958: her tip drawn on the table: a chalk arrow from the card she'd play to her ring on its region. */}
      <CathArrow
        region={cathPickRegion && !selectedGroup && !drag ? cathPickRegion : undefined}
        tick={`${suggested ? actionKeys[suggested.index] : ''}|${actions.length}|${isDesktop ? 'd' : 'p'}`}
      />
      </div>

      {/* Gate 7 (2026-11-29): the close-up's lean-in is marked on the frame itself, and the hand-over of Cath's table on
          `.game` (data-table-cath), not found by `:has()`: those two `:has()` rules restyled the whole page (3,000+ nodes)
          on every DOM change under them, six times per move. Same conditions as the old selectors. */}
      <section className="map-wrap" data-light={lightFor(state.round)} data-zoom={closeUp && state.config.activeRegions.includes(closeUp) ? '' : undefined} data-beat-zoom={beatFocus?.length ? '' : undefined}>
        {/* Plan item 966: a Squeeze's beat sweeps a shrink-wrap sheen across the board. */}
        {pendingEnemyTurn.length > 0 && enemyStep?.kind === 'squeeze' ? <div key={`sheen-${enemyStep.step}`} className="squeeze-sheen" data-sheen="" aria-hidden="true" /> : null}
        {/* Plan item 28: as the round turns, the new light sweeps across the table once. */}
        {roundTick > 0 && <div key={`sweep-${roundTick}`} className="table-sweep" aria-hidden="true" />}
        {/* Plan item 276: on an upright phone her reaction pops in over the board's lower-left corner (about 140 px tall)
            for a moment, as she strikes the pose; absolutely placed, so nothing moves, and taps go through her. */}
        {phoneTableCath && !phoneCathFigure && cathPose && (
          <span key={`pop-${poseTick}`} className="cath-pop" data-pose={cathPose} data-expression={cathReaction.expression} aria-hidden="true">
            <CathArt framing="half" pose={cathPose} expression={cathReaction.expression} />
          </span>
        )}
        {/* Plan item 769: on a tall phone Bea's drawing is propped on the counter in front of Cath (CathDock), off the board. */}
        {/* Plan item 774: at a desktop table it is propped at the end of Cath's counter. */}
        {!(phoneTableCath && phoneCathFigure) && !deskTableCath && <BeasDrawing />}
        <ProduceCrates />
        {/* Plan item 144: the week's market event pinned to the table: its name and its rule. Plan item 774: at a desktop
            table it is pinned to the front of Cath's counter instead. */}
        {!deskTableCath && eventTicket}
        {seals && <SealCard seals={seals} />}
        {/* Plan item 190: full length now, head to boots, since the papers' ticker gave the table its height. */}
        {/* Plan item 118: on a desktop Cath stands at the table's left edge, half-length, her face following the
            same reactions as her companion line (a liberation, a Squeeze, a plan reveal). Hidden below 1240 px. */}
        {/* Plan item 171: on an upright phone she speaks from the dock above the hand instead (CathDock), off the board. */}
        {deskTableCath && (
          <section
            ref={tableCathRef}
            className="table-cath"
            data-cath-stage="counter"
            data-cramped={cathCramped || undefined}
            data-expression={cathReaction.expression}
            data-pose={cathPose ?? SCREEN_POSE['cathnivore:game']}
            data-beat={cathBeat.kind}
            data-beat-mood={cathBeat.kind === 'idle' ? 'idle' : CATH_REACTION_EXPRESSION[cathBeat.kind]}
            aria-label="Cath"
          >
            {/* Plan item 495: one voice at a time: while a producer answers from their seat, her line steps back. */}
            {/* Plan item 535: on a shorter table (the two-part bubble rose over the plan strip, item 225) her bubble is a
                queue: her line, then after a beat her tip in its place, so she never speaks from the rail as well. */}
            <p className="table-cath-line voice" aria-live="polite" key={cathReaction.line + (tipTurn ? '|tip' : '')} data-hushed={producerLine ? '' : undefined} data-tip-turn={tipTurn || undefined}>
              {tipTurn && suggestBody ? null : cathReaction.line}
              {((bubbleSuggest && !cathCramped) || tipTurn) && suggestBody && (
                <span className="suggest-line table-cath-suggest" data-testid="suggest-line" {...tipPreviewProps}>
                  {suggestBody}
                </span>
              )}
            </p>
            {/* Plan item 555: keyed by her expression too, so a change of face fades in over 200 ms (table.css). */}
            <span className="table-cath-figure" aria-hidden="true" key={`${cathPose ?? 'rest'}-${cathBeat.n}-${cathReaction.expression}`}>
              <CathArt framing="half" pose={cathPose ?? SCREEN_POSE['cathnivore:game']} expression={cathReaction.expression} animate />
            </span>
            {/* Plan item 774: her own counter in front of her (the producers have their crates), the week's event note
                pinned to its front and Bea's drawing propped at its end. */}
            <div className="cath-counter">
              <CathCounterArt />
              {eventTicket}
              <BeasDrawing />
            </div>
          </section>
        )}
        {/* Plan item 155: the producers sit at the table too, opposite Cath, their faces following the turn (an
            ability firing, a Squeeze on their Stall). Placed by `seatProducers` in the map's free corners. */}
        {deskTableCath && (
          <div className="table-producers table-producers-desk" aria-hidden="true">
            {state.config.producers.map((id) => (
              <span key={id} className={`table-producer pc-${id}`} data-table-producer={id} data-expression={producerFaces[id] ?? 'neutral'} data-pose={producerPose[id]} data-active={id === state.activeProducer ? '' : undefined}>
                {/* Plan item 374: at a desktop table they stand half length at Cath's scale (the cast's Figure, drawn in
                    her `half` framing), behind the board's far rim; a phone keeps the small busts. */}
                {phoneTableCath ? (
                  <Portrait character={id} size={54} expression={faceExpression(producerFaces[id])} />
                ) : (
                  <Figure character={id} expression={faceExpression(producerFaces[id])} pose={producerPose[id]} />
                )}
                {/* Plan item 374: at a desktop table each seat carries its producer's name on a plate in their colour. */}
                {!phoneTableCath && <span className="table-producer-name">{PRODUCERS[id].name.split(' ')[0]}</span>}
                {!phoneTableCath && <span className="producer-stack" />}
                {producerLine?.producer === id && <ProducerLineBubble key={producerLine.n} reply={producerLine} />}
              </span>
            ))}
          </div>
        )}
        {/* AAA UI M4 fix: the round's bunting hangs across the map's top edge (it used to float at 18% of
            the viewport, over the clippings on a phone); the Rift's plastic sign hangs below it. */}
        {riftTick > 0 && (state.rift === 3 || state.rift === 6) && (
          <div key={`rift-${riftTick}`} className="round-banner rift-banner" role="status">
            {state.rift === 3 ? 'The Rift widens' : 'The Rift splits open'}
          </div>
        )}
        {/* Plan item 966: the new round's bunting waits for Hollowell's round end, so it never covers a beat's hex. */}
        {roundTick > 0 && pendingEnemyTurn.length === 0 && (
          <div key={roundTick} className="round-banner" aria-hidden="true">
            {state.pressureDeck.length === 0 ? `Final round ${state.round}` : `Round ${state.round}`}
            <span className="round-banner-sub">
              {(() => {
                const n = Object.values(state.regions).filter((r) => r.liberated).length
                return `${n} ${n === 1 ? 'region' : 'regions'} liberated`
              })()}
            </span>
          </div>
        )}
        {/* AAA UI M4: the map key (Outlet, Buyout, Doubt, Co-op marker, Liberated) folds into an "i" tag at
            the map's corner instead of a row of its own, which gives the map the height. Each term keeps
            its own SPEC 10.5 tooltip inside the key. */}
        <details className="map-key">
          <summary aria-label="Map key">
            <span aria-hidden="true">i</span>
            {/* Plan item 378: at a desktop table the "i" carries its word, so it reads as the map's key, not a stray button. */}
            <span className="map-key-word" aria-hidden="true">Map key</span>
          </summary>
          <section className="map-legend">
            <span className="map-key-title label">Map key</span>
            {(
              [
                { term: 'Outlet', icon: <Outlet /> },
                { term: 'Buyout', icon: <Buyout /> },
                { term: 'Doubt', icon: <Doubt /> },
                { term: 'Co-op marker', icon: <CoopMarkerIcon /> },
              ] as const
            ).map(({ term, icon }) => (
              <span key={term} className="map-legend-item">
                <svg className="map-legend-icon" viewBox="0 0 12 14" width={16} height={18} aria-hidden="true">
                  {icon}
                </svg>
                <Tooltip term={term}>{term}</Tooltip>
                {term === 'Co-op marker' && (
                  <>
                    {' · '}
                    <Tooltip term="Liberated">Liberated</Tooltip>
                  </>
                )}
              </span>
            ))}
          </section>
        </details>
        <RegionMap
          state={boardState}
          ghost={selectedGroup || drag ? undefined : ghost}
          pick={cathPickRegion && !selectedGroup && !drag ? { region: cathPickRegion, lit: previewActions.some((a) => JSON.stringify(a) === JSON.stringify(pickAction)) } : undefined}
          aim={aim}
          stamp={stamp ?? undefined}
          onHoverRegion={setHoverRegion}
          aiming={!!(drag || pressRegions || selectedGroup) && pendingEnemyTurn.length === 0}
          faces={producerFaces}
          enemyTurn={
            pendingEnemyTurn.length > 0 && enemyStep
              ? {
                  step: enemyStep.step,
                  flights: enemyStep.events.flatMap(flightsFor),
                  hqSide: stripDock(enemyStepRegion) === 'top' ? 'bottom' : 'top',
                  active: enemyStep.events[0] ? (execFor(enemyStep.events[0]) === 'vane' ? 'candor' : execFor(enemyStep.events[0]) === 'pell' ? 'hollowell' : undefined) : undefined,
                  focus: beatFocus,
                  focusMs: ENEMY_STEP_MS[loadSettings().aiSpeed],
                }
              : undefined
          }
          highlight={
            enemyStepRegion && pendingEnemyTurn.length > 0
              ? [enemyStepRegion]
              : teammatePick && pickRegion(teammatePick.action)
                ? [pickRegion(teammatePick.action)!]
              : drag
                ? drag.regions
                : pressRegions && !selectedGroup
                  ? pressRegions
                : selectedGroup
              ? pendingChoice
                ? [pendingChoice.region]
                : selectedGroup.entries.map((e) => e.region)
              : planThreat && planThreat.regions.length > 0
                ? planThreat.regions
                : undefined
          }
          threat={pendingEnemyTurn.length > 0 || drag || selectedGroup ? undefined : planThreat}
          onPlanStamp={
            phoneTableFirst && !guidedActive && pendingEnemyTurn.length === 0 && !drag && !selectedGroup && !teammatePick
              ? (slot) => {
                  // Plan item 1002: a stamp opens the Quarterly Plan at its move, that move pinned (its targets traced).
                  setPlanPeekSlot(null)
                  setPlanHighlightSlot(slot)
                  setPapersOpen(true)
                  requestAnimationFrame(() => document.querySelector<HTMLElement>(`.plan-strip-item[data-slot="${slot}"] > button`)?.focus({ preventScroll: true }))
                }
              : undefined
          }
          onSelect={
            selectedGroup
              ? (region) => {
                  const entry = selectedGroup.entries.find((e) => e.region === region)
                  if (entry) setPendingChoice(entry)
                }
              : undefined
          }
          inspected={closeUp}
          peekPieces={!guidedActive && !drag}
          onInspect={!isDesktop && !guidedActive && pendingEnemyTurn.length === 0 && !drag && !teammatePick ? setCloseUp : undefined}
        />
        {closeUp && !isDesktop && (
          <RegionCloseUp
            state={boardState}
            region={closeUp}
            onClose={() => setCloseUp(null)}
            // Plan item 109: the actions this turn that can target the region; one goes straight to its confirm step.
            actions={[...groups.values()].flatMap((g) => {
              const entry = g.entries.find((e) => e.region === closeUp)
              return entry
                ? [{ label: g.label, play: () => {
                    setCloseUp(null)
                    setSelectedGroup(g)
                    setPendingChoice(entry)
                  } }]
                : []
            })}
          />
        )}
        {/* Plan item 519: on an upright phone the counter (her bust, her line, the producers) is the board's near edge, inside
            its frame, so the table takes 55% of the screen and she reacts at it, not below it. */}
        {phoneTableCath && (
          <CathDock figure={phoneCathFigure} tableFirst={phoneTableFirst} pose={cathPose} expression={cathReaction.expression} line={phoneTip ? `tip|${tipKey}` : cathReaction.line} tip={phoneTip} tipProps={tipPreviewProps} onShowTip={phoneTableFirst && suggestBody && !phoneTip ? () => setDockTipKey(tipKey) : undefined} beat={{ mood: cathBeat.kind === 'idle' ? 'idle' : CATH_REACTION_EXPRESSION[cathBeat.kind], n: cathBeat.n }}>
            {/* Plan item 387: on an upright phone the producers sit at the counter's right end, opposite Cath, off the
                board: 72 px busts side by side with a name plate in their colour; whoever's turn it is sits up, lit, the
                other back in the counter's shade. A tap opens the Farm. (They were medallions pinned on the board's edge.) */}
            {/* Plan item 940: the goods on the counter's middle, where her slate was (her line floats over the board's foot) */}
            {phoneTableFirst && !decision && producerPanel}
            <span className="table-producers table-producers-phone counter-bench">
              {state.config.producers.map((id) => {
                // Plan item 769: on a tall phone whoever is speaking (else whoever's turn it is) stands half-length at
                // the counter, beside Cath's line, so the balloon's tail always reaches them; the other keeps a bust.
                const lead = phoneCathFigure && id === (producerLine?.producer ?? state.activeProducer)
                return (
                <button
                  type="button"
                  key={id}
                  className={`table-producer pc-${id}`}
                  data-table-producer={id}
                  data-expression={producerFaces[id] ?? 'neutral'}
                  data-pose={producerPose[id]}
                  data-active={id === state.activeProducer ? '' : undefined}
                  data-speaking={producerLine?.producer === id ? '' : undefined}
                  data-lead={lead ? '' : undefined}
                  aria-label={`${PRODUCERS[id].name}${id === state.activeProducer ? ', playing now' : ''}: open the Farm`}
                  onClick={() => setShowFarm(true)}
                >
                  {lead ? (
                    <Figure character={id} expression={faceExpression(producerFaces[id])} pose={producerPose[id]} />
                  ) : (
                    <Portrait character={id} size={72} expression={faceExpression(producerFaces[id])} />
                  )}
                  <span className="table-producer-name" aria-hidden="true">{PRODUCERS[id].name.split(' ')[0]}</span>
                </button>
                )
              })}
              {/* Plan item 489: the busts clip to their frames, so the reply hangs from the bench above them. */}
              {producerLine && <ProducerLineBubble key={producerLine.n} reply={producerLine} />}
            </span>
            {phoneCathFigure && <BeasDrawing />}
          </CathDock>
        )}
      </section>
      {showHand && (
        <section
          className="table-hand"
          role="region"
          aria-label="Your hand"
          onClickCapture={(e) => {
            const card = (e.target as Element).closest?.('.action-item > button:first-child, .action-family-option > button')
            if (card instanceof HTMLElement && !(card as HTMLButtonElement).disabled) lastCardRef.current = { el: card, at: performance.now() }
          }}
          // Plan item 787: Left and Right step through the hand, each card lifting as it takes focus (Sell's own
          // arrows set its amount first and mark the key handled).
          onKeyDown={(e) => {
            if (e.defaultPrevented || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
            const cards = [...e.currentTarget.querySelectorAll<HTMLElement>('.action-item > button:first-child:not(:disabled), .action-family-option > button:not(:disabled)')]
            const at = cards.findIndex((b) => b === document.activeElement || b.closest('.action-item')?.contains(document.activeElement))
            const next = at < 0 ? undefined : cards[at + (e.key === 'ArrowRight' ? 1 : -1)]
            if (!next) return
            e.preventDefault()
            next.focus()
          }}
        >
          <ArtSceneContext.Provider value={true}>{playableCards}</ArtSceneContext.Provider>
        </section>
      )}
      {/* Plan item 190: while the hand steps away (Hollowell's turn, a region pick) its place stays, so the board keeps
          its size instead of growing over Cath's line at the table's edge. */}
      {handOnTable && !showHand && <div className="table-hand-spacer" aria-hidden="true" />}
      </div>

      {/* SPEC 10.2's phone "Bottom panel (fixed)": the active producer, its actions and Undo/sheet-toggle
          buttons, always on screen — see the `.game-scroll` comment above for how. */}
      <div className="action-tray">
      {!isDesktop && !(phoneTableFirst && !decision) && producerPanel}

      {/* Phone copy of `actionsPanel` (defined above), now inside `.action-tray`. Only mounted when
          `useIsDesktopLayout()` says this isn't desktop — see the left tray's copy above for why this is
          gated in JS rather than just hidden by CSS. */}
      {!isDesktop && actionsPanel}

      {!isDesktop && controls}
      </div>

      {showFarm && <FarmSheet state={state} onClose={() => setShowFarm(false)} />}
      {/* SPEC 8.1: "each new rule is introduced exactly once, at the moment it first matters" — a chapter
          with `improvements`/`schemes` off (e.g. chapters 1-2 have no Market, 1-3 have no Cath's Plan) must
          not let the sheet stay reachable with real card content, even read-only, before its own chapter
          narrates that introduction. */}
      {rules.improvements && showMarket && (
        <MarketSheet state={state} canBuy={canBuy} missingMarks={missingMarks} onBuy={buy} onClose={() => setShowMarket(false)} />
      )}
      {rules.schemes && showPlan && (
        <CathsPlanSheet state={state} canPlay={canPlayScheme} missingGoodwill={missingGoodwill} onPlay={playScheme} onClose={() => setShowPlan(false)} />
      )}
      {showLog && <LogSheet log={state.log} aiReasons={aiReasons} onClose={() => setShowLog(false)} page={<BeaPage state={state} seed={seed} />} />}
      {buyFlight && <BuyFlight key={buyFlight.key} card={buyFlight.card} cost={buyFlight.cost} path={buyFlight.path} onDone={() => setBuyFlight(null)} />}
      </main>

      {/* Plan item 20: on desktop the Market, Cath's Plan and the Log are a slim drawer rail, so the board is
          the hero (62%+ of 1440). A key opens its sheet as a drawer over the table's right edge; a count
          on the key says how many cards can be bought or played right now. Esc or the key again closes. */}
      <aside className="desktop-col desktop-col-right desktop-rail" aria-label={'Market, Cath\u2019s Plan and Log'}>
        <nav className="drawer-rail">
          {rules.improvements && (
            <DrawerKey id="market" open={drawer} setOpen={setDrawer} label="Market" count={state.market.filter((id) => id !== null && canBuy(id)).length}>
              <MarketIcon />
            </DrawerKey>
          )}
          {rules.schemes && (
            <DrawerKey id="plan" open={drawer} setOpen={setDrawer} label={'Cath\u2019s Plan'} short="Plan" count={state.cathsPlan.filter((id) => id !== null && canPlayScheme(id)).length}>
              <PlanIcon />
            </DrawerKey>
          )}
          <DrawerKey id="log" open={drawer} setOpen={setDrawer} label="Log">
            <LogIcon />
          </DrawerKey>
        </nav>
        {isDesktop && drawer && (
          <div className="drawer-panel" id={`drawer-${drawer}`} tabIndex={0}>
            {drawer === 'market' && rules.improvements && (
              <MarketSheet state={state} canBuy={canBuy} missingMarks={missingMarks} onBuy={buy} onClose={() => setDrawer(null)} inline />
            )}
            {drawer === 'plan' && rules.schemes && (
              <CathsPlanSheet state={state} canPlay={canPlayScheme} missingGoodwill={missingGoodwill} onPlay={playScheme} onClose={() => setDrawer(null)} inline />
            )}
            {drawer === 'log' && <LogSheet log={state.log} aiReasons={aiReasons} onClose={() => setDrawer(null)} inline />}
            <button className="drawer-close" aria-label="Close drawer" onClick={() => setDrawer(null)}>
              <span aria-hidden="true">{'\u00d7'}</span>
            </button>
          </div>
        )}
      {showHand && laterCount() > 0 && (
          // Plan item 149: what can't be played yet lies face down beside the hand (item 154: in the rail's gutter, so the
          // cards keep the table's width); its reasons are the
          // column's 'Not yet' strips, which a click brings into view.
          <button
            type="button"
            className="hand-later"
            data-later={laterCount()}
            aria-label={`${laterCount()} not yet playable: show why`}
            onClick={() => {
              const head = document.querySelector<HTMLElement>('.actions .action-head-later')
              head?.scrollIntoView({ block: 'start', behavior: 'smooth' })
            }}
          >
            <span className="hand-later-back" aria-hidden="true" />
            <span className="hand-later-back" aria-hidden="true" />
            <span className="hand-later-back" aria-hidden="true">
              <b>{laterCount()}</b>
              <small>Not yet</small>
            </span>
          </button>
        )}
      </aside>
      {drag && (
        // Plan item 451: moved by transform only (no layout per frame), leaning with the finger's speed.
        <div
          className="drag-ghost"
          aria-hidden="true"
          data-over={drag.over ? '' : undefined}
          data-back={drag.back ? '' : undefined}
          style={{ transform: `translate3d(${drag.x}px, ${drag.y}px, 0) rotate(${drag.tilt - 3}deg)` }}
        >
          {drag.label}
        </div>
      )}
      {guidedStep && <TutorialCoach {...coachProps(guidedStep)} />}
      {harvest && <HarvestMoment key={harvest.round} goods={harvest.goods} active={state.activeProducer} onLand={landHarvest} onHaul={haulHarvest} onDone={endHarvest} />}
    </div>
  )
}

type DrawerId = 'market' | 'plan' | 'log'

/** A key on the desktop drawer rail (plan item 20): icon, a short word and, for the Market and Cath's Plan,
 * how many cards the active producer can take right now. */
function DrawerKey({ id, open, setOpen, label, short, count, children }: {
  id: DrawerId
  open: DrawerId | null
  setOpen: (d: DrawerId | null) => void
  label: string
  short?: string
  count?: number
  children: ReactNode
}) {
  const isOpen = open === id
  return (
    <button
      className={isOpen ? 'drawer-key is-open' : 'drawer-key'}
      aria-expanded={isOpen}
      aria-controls={`drawer-${id}`}
      aria-label={count ? `${label}, ${count} ready` : label}
      onClick={() => setOpen(isOpen ? null : id)}
    >
      {children}
      <span className="drawer-key-word" aria-hidden="true">{short ?? label}</span>
      {count ? <span className="drawer-key-count" aria-hidden="true">{count}</span> : null}
    </button>
  )
}

/** End-screen "Share result": the native share sheet where there is one, otherwise the clipboard. */
function ShareResultButton({ text, withUrl = true }: { text: string; withUrl?: boolean }) {
  const [note, setNote] = useState('')
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share(withUrl ? { text, url: location.origin + '/cathnivore/' } : { text })
        return
      }
      await navigator.clipboard.writeText(text)
      setNote('Copied to clipboard')
    } catch {
      setNote('Could not share')
    }
  }
  return (
    <>
      <button className="secondary" onClick={share}>
        Share result
      </button>
      <p className="end-screen-share-note" role="status">
        {note}
      </p>
    </>
  )
}

/** Plan item 971: a desktop producer bubble's spot when where it was placed covers another face (the other producer's
 *  head); null when it is clear. Searched by lifting it, sliding it and widening it, clear of the faces, the portraits,
 *  the memo and the region plates, scored by how much of it lies over a hex (sampled against the polygons' real
 *  outlines), then by how far it sits from its speaker. */
function clearOfFaces(el: HTMLElement, at: DOMRect, map: DOMRect, left0: number, width0: number): { left: number; width: number; dy: number } | null {
  const box = (r: DOMRect | Box) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
  const union = (els: Element[]) => {
    const rs = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
    return rs.length ? { left: Math.min(...rs.map((r) => r.left)), top: Math.min(...rs.map((r) => r.top)), right: Math.max(...rs.map((r) => r.right)), bottom: Math.max(...rs.map((r) => r.bottom)) } : null
  }
  const hard: Box[] = []
  const own = el.parentElement
  for (const p of document.querySelectorAll('.table-producers-desk .table-producer')) {
    // the speaker's own head is left out: item 780's bubble may brush its top as it hangs over them
    if (p === own) continue
    const head = union([...p.querySelectorAll('.fig-head, .fig-hair-back')])
    if (head) hard.push(head)
  }
  // only a face under it moves it: items 780 and 814 already placed it against the plates and the desk wing
  const faces = hard.length
  // Plan item 986: the speaker's own face and chest stay clear of a bubble the search moves (one dropped beside him at
  // 1440x900 covered Tomas from the chin down); its top may still brush their head from above, as item 780 lets it
  const ownHead = own && union([...own.querySelectorAll('.fig-head, .fig-hair-back')])
  // (inset 10 px at the sides: the head's box takes in the hair's outer curls)
  if (ownHead) hard.push({ left: ownHead.left + 10, top: ownHead.top + 12, right: ownHead.right - 10, bottom: ownHead.bottom + 60 })
  for (const s of ['[data-desk-wing] .rival', '.table-head .rival', '.map-wrap .region-plaque', '.table-head .plan-strip']) {
    for (const e of document.querySelectorAll(s)) {
      const r = e.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) hard.push(box(r))
    }
  }
  const height = () => el.offsetHeight
  const dy0 = parseFloat(el.style.getPropertyValue('--pl-dy') || '0')
  // its foot is the fixed edge (bottom-anchored over its speaker): a wider bubble is shorter and its top comes down
  const foot0 = at.top + el.offsetTop + el.offsetHeight - dy0
  const meetsHard = (b: Box) => hard.some((o) => meets(b, o, 4))
  const first = { left: left0, top: foot0 + dy0 - height(), right: left0 + width0, bottom: foot0 + dy0 }
  const onFace = hard.slice(0, faces).some((o) => meets(first, o, 4))
  // Without Hollowell's desk wing the bubble never meets a hex's box (items 489, 632); only beside the wing may it lie
  // over a hex's outer corner (item 780).
  const wing = document.querySelector('[data-desk-wing] .rival')
  // the hexes' outlines in screen space, for a point-in-polygon count
  const polys: { x: number; y: number }[][] = []
  const pboxes: Box[] = []
  for (const hex of document.querySelectorAll('svg.map .region-hex')) {
    // its outline: the hex's first polygon (the rest are its scenery)
    const pg = hex.querySelector('polygon')
    const m = pg?.getScreenCTM()
    if (!pg || !m) continue
    const poly = [...pg.points].map((pt) => ({ x: m.a * pt.x + m.c * pt.y + m.e, y: m.b * pt.x + m.d * pt.y + m.f }))
    polys.push(poly)
    pboxes.push({ left: Math.min(...poly.map((q) => q.x)), top: Math.min(...poly.map((q) => q.y)), right: Math.max(...poly.map((q) => q.x)), bottom: Math.max(...poly.map((q) => q.y)) })
  }
  // 10 px more: the rim's stroke reaches about 6 px past the polygon, and the speaker's lean tips the bubble a few px
  if (!wing) hard.push(...pboxes.map((b) => ({ left: b.left - 10, top: b.top - 10, right: b.right + 10, bottom: b.bottom + 10 })))
  const inside = (x: number, y: number) =>
    polys.some((poly, k) => {
      const pb = pboxes[k]!
      if (x < pb.left || x > pb.right || y < pb.top || y > pb.bottom) return false
      let c = false
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i]!, b = poly[j]!
        if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c
      }
      return c
    })
  // the hex points under a spot (a 12 px grid, its edges included, 6 px out: the land and rim are drawn past the outline)
  const overHex = (b: Box) => {
    let over = 0
    const g = { left: b.left - 6, top: b.top - 6, right: b.right + 6, bottom: b.bottom + 6 }
    if (pboxes.some((pb) => meets(g, pb, 0)))
      for (let x = g.left; x <= g.right + 11; x += 12) for (let y = g.top; y <= g.bottom + 11; y += 12) if (inside(Math.min(x, g.right), Math.min(y, g.bottom))) over++
    return over
  }
  // Plan item 986: a bubble over a hex is searched too, not only one over a face (Tomas's opener at 1440x900 lay over
  // Rivermead's lower corner beside the desk wing); one clear of faces and hexes stays where it was placed
  const over0 = onFace ? Infinity : overHex(first)
  if (!over0) return null
  const seat = own?.getBoundingClientRect()
  let best: { left: number; width: number; dy: number; score: number; over: number } | null = null
  for (const width of [...new Set([width0, 120, 140, 160, 200, 240, 280])]) {
    el.style.setProperty('--pl-w', `${width}px`)
    const h = height()
    for (let dy = 240; dy >= -360; dy -= 8) {
      const top = foot0 + dy - h
      if (top < map.top + 4 || top + h > map.bottom - 4) continue
      for (let left = map.left + 8; left + width <= map.right - 8; left += 4) {
        const b = { left, top, right: left + width, bottom: top + h }
        // near its speaker: the tail must read as theirs (a bubble slid off over Cath read as hers)
        const cx = left + width / 2
        if (seat && (cx < seat.left - 140 || cx > seat.right + 140)) continue
        const base = (seat ? Math.abs(cx - (seat.left + seat.right) / 2) * 0.15 + Math.max(0, seat.top - (top + h)) * 0.15 : 0) + Math.abs(width - width0) * 0.05
        if ((best && base >= best.score) || meetsHard(b)) continue
        const over = overHex(b)
        const score = over * 3 + base
        if (!best || score < best.score) best = { left, width, dy, score, over }
      }
    }
  }
  el.style.setProperty('--pl-w', `${width0}px`)
  // a hex-only search keeps the placed spot unless it finds one over less of the board
  if (best && best.over >= over0) return null
  return best && { left: best.left, width: best.width, dy: best.dy }
}

/** Plan item 489: a producer's reply, a small speech bubble from their seat (aria-hidden: Cath's line is the table's
 *  announced voice; this is colour). Placed once it mounts: at a desktop table above their head, slid right clear of
 *  every hex and inside the map; on an upright phone over Cath's settled dock line, its tail at their busts. */
function ProducerLineBubble({ reply }: { reply: ProducerReply & { n: number } }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // Plan item 632: placed again once its entrance (a scale) has settled: measured mid-entrance, a bubble beside a
    // grown board could slide too little and land on Rivermead's edge.
    const place = () => {
      const parent = el.offsetParent
      if (!parent) return
      const at = parent.getBoundingClientRect()
      // Plan item 940: a table-first counter's reply hangs over the bench, its tail down to the speaker, who stands
      // first there (data-lead); Cath's bubble keeps its own place over her
      if (el.closest('.cath-dock[data-table-first]')) {
        el.dataset.placed = 'bench'
        el.dataset.tail = 'near'
        // Plan item 960 (line 5): it hangs beside the speaker's bust, over the counter, its tail at them (over the bench
        // it lay on the board's foot); measured from the bench's right edge, since a second bust may stand before them
        const lead = el.closest('.counter-bench')?.querySelector('[data-lead]')?.getBoundingClientRect()
        if (lead) el.style.setProperty('--pl-right', `${Math.max(0, at.right - lead.left) + 8}px`)
        return
      }
      const dockLine = el.closest('.cath-dock')?.querySelector('.cath-dock-line')
      if (el.closest('.counter-bench') && dockLine) {
        const t = dockLine.getBoundingClientRect()
        // Custom properties, read by table.css's [data-placed]: the CSP suite allows only those on a style attribute.
        el.style.setProperty('--pl-left', `${t.left - at.left}px`)
        el.style.setProperty('--pl-top', `${t.top - at.top}px`)
        el.style.setProperty('--pl-w', `${t.width}px`)
        el.style.setProperty('--pl-h', `${t.height}px`)
        el.dataset.placed = 'dock'
        // Item 586: the tail can only reach the nearest bust; when the far one speaks it goes, and their name and lit
        // bust say who it is (the tail pointed Tomas's line at Mara).
        // Plan item 769: on a tall phone the speaker stands first at the bench (data-lead), so the tail reaches them.
        const nearest = el.closest('.counter-bench')?.querySelector('[data-lead]') ?? el.closest('.counter-bench')?.querySelector('[data-table-producer]')
        el.dataset.tail = nearest?.getAttribute('data-table-producer') === reply.producer ? 'near' : 'none'
        return
      }
      const map = el.closest('.map-wrap')?.getBoundingClientRect()
      const me = el.getBoundingClientRect()
      if (!map) return
      let clear = map.left + 8
      // 14 px: the box is the polygon's geometry; its rim stroke reaches about 6 px past it
      for (const hex of document.querySelectorAll('.region-hex polygon')) {
        const h = hex.getBoundingClientRect()
        if (h.width > 0 && h.top < me.bottom && me.top < h.bottom) clear = Math.max(clear, h.right + 14)
      }
      const room = map.right - 8 - clear
      // Plan item 632: the grown board leaves about 140 px right of Rivermead at 1440x900; a narrow bubble there beats one
      // over the hexes. Item 664's tray grows the board 12 px more, leaving 121 px: 112 px still holds a 14 px line.
      const wingEl = document.querySelector('[data-desk-wing] .rival')
      if (room < 112 && !wingEl) return
      let width = Math.min(240, room)
      // nearest its producer that keeps it clear: start at its CSS spot, slid right past the hexes and back inside the map
      let left = Math.min(Math.max(me.left, clear), map.right - 8 - width)
      el.style.setProperty('--pl-left', `${left - at.left}px`)
      el.style.setProperty('--pl-w', `${width}px`)
      // Plan item 780: beside Hollowell's desk wing that column is 125-140 px, five or six lines for nine words, and tall
      // enough to cover Pell. There the bubble is 200 px and may lie over the outer corner of the hex beside it for the
      // few seconds it speaks, never over a region's name plate.
      // Plan item 814: only where that column is under 112 px: from 112 px the narrow bubble beside Rivermead keeps
      // every hex clear (at 1440x900 the 200 px one lay over Rivermead's lower-right corner).
      if (wingEl && room < 112) {
        width = 200
        left = map.right - 8 - width
        el.style.setProperty('--pl-left', `${left - at.left}px`)
        el.style.setProperty('--pl-w', `${width}px`)
        const b = el.getBoundingClientRect()
        const plate = [...document.querySelectorAll('.map-wrap .region-plaque')].some((p) => {
          const r = p.getBoundingClientRect()
          return r.width > 0 && r.left < b.right + 4 && b.left - 4 < r.right && r.top < b.bottom + 4 && b.top - 4 < r.bottom
        })
        if (plate) {
          if (room < 112) {
            el.style.removeProperty('--pl-left')
            el.style.removeProperty('--pl-w')
            return
          }
          width = Math.min(240, room)
          left = Math.min(Math.max(me.left, clear), map.right - 8 - width)
          el.style.setProperty('--pl-left', `${left - at.left}px`)
          el.style.setProperty('--pl-w', `${width}px`)
        }
      }
      // Plan item 780: the bubble drops into the empty top of its speaker's box rather than over Pell's (no longer
      // capped at 24 px: item 814's narrow-column bubble is taller, and may brush the top of a producer's head)
      // portrait wing above it.
      el.style.removeProperty('--pl-dy')
      // Plan item 814: placed first, so its width and foot are the placed ones when the drop is measured (on the first
      // pass it was measured at the unplaced width, and came out short until the entrance ended).
      el.dataset.placed = 'map'
      const wing = wingEl?.getBoundingClientRect()
      if (wing && wing.width > 0) {
        const now = el.getBoundingClientRect()
        // Plan item 814: its layout top, not its drawn one: mid-entrance (scale .85 from the foot) the drawn top sits
        // lower, and the drop came out short of the wing.
        const top = at.top + el.offsetTop
        const dy = wing.bottom + 6 - top
        if (dy > 0 && now.left < wing.right && wing.left < now.right) el.style.setProperty('--pl-dy', `${dy}px`)
      }
      // Item 553: the tail points down at whoever is speaking, wherever the slide left the bubble (it sat fixed at the
      // bubble's right, so a slid bubble pointed at the other producer).
      // Plan item 971: never over the other producer's face. With the board moved left the pair may stand with the
      // speaker behind and left of the other one, and the slid bubble then landed on the other one's head: look for the
      // nearest spot (lifted, slid, or wider) clear of every face, Hollowell's portrait and the region plates, with as
      // little of it over a hex as can be.
      const spot = clearOfFaces(el, at, map, left, width)
      if (spot) {
        left = spot.left
        width = spot.width
        el.style.setProperty('--pl-left', `${left - at.left}px`)
        el.style.setProperty('--pl-w', `${width}px`)
        el.style.setProperty('--pl-dy', `${spot.dy}px`)
      }
      const seat = el.parentElement?.getBoundingClientRect()
      if (seat) el.style.setProperty('--pl-tail', `${Math.min(Math.max(seat.left + seat.width / 2 - left - 7, 14), width - 28)}px`)
      // Plan item 986: a bubble dropped beside its speaker (left or right of their face, its foot below their chin)
      // points sideways at their mouth, not down at the cloth
      delete el.dataset.tail
      el.style.removeProperty('--pl-tail-y')
      const head = [...(el.parentElement?.querySelectorAll('.fig-head') ?? [])].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0)
      const now = el.getBoundingClientRect()
      if (spot && head && now.bottom > head.bottom) {
        const side = now.right <= head.left + 4 ? 'right' : now.left >= head.right - 4 ? 'left' : null
        if (side) {
          el.dataset.tail = side
          const mouth = head.top + head.height * 0.62
          el.style.setProperty('--pl-tail-y', `${Math.min(Math.max(mouth - now.top - 7, 12), now.height - 26)}px`)
        }
      }
      el.dataset.placed = 'map'
    }
    place()
    el.addEventListener('animationend', place)
    return () => el.removeEventListener('animationend', place)
  }, [reply])
  return (
    <span ref={ref} className={`producer-line pc-${reply.producer}`} data-producer-line={reply.producer} data-beat={reply.beat} aria-hidden="true">
      <b className="producer-line-who">{PRODUCERS[reply.producer].name.split(' ')[0]}</b>
      {reply.line}
    </span>
  )
}
