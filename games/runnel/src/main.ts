import { wetVars } from './tileFaces'
import '../../../shared/ui/base.css'
import '../../../shared/ui/palette.css'
import { drawShareCard, CARD_W, CARD_H, type CardResult } from './sharecard'
import { postcard, seasonOf, weatherMarkup } from './season'
import { ORCHARD_LEVELS, orchardName, orchardOptions, orchardSeed, recordOrchard, totalDrops, unlockedLevel } from './orchard'
import { cropFor, gardenPlots, gardenVisitor } from './garden'
import { beaWateringSvg, cropSvg, dropSvg, eventCropSvg, treeSvg, visitorSvg } from './gardenart'
import { creditBoard, eventBoardOf, eventCrops, eventOn } from './events'
import './fonts.css'
import './tokens.css'
import './styles.css'
import '../../../shared/cath/cath.css'
import { cathMarkup, cathMoment, cathWalker, createHost } from './host'
import { Board } from './board'
import { LESSON_DONE, LESSON_STEPS, lessonPuzzle, lessonTap } from './lesson'
import { CLIMB, climbDailyLine, climbDue, climbPuzzle } from './climb'
import { COACH_DONE, COACH_STEPS, coachWanted, frontierTile, pinTile, turnDone } from './dailycoach'
import { boardSky, skyArt } from './sky'
import { lightVars, sceneLight, valleyLayers } from './valley'
import { weekBeds, weekStrip } from './weekstrip'
import { SPOTS, featureSvg, firstSpot, propSvg, valleyProps, weekFeatures } from './weekvalley'
import { markerSvg, soldSvg, stakesSvg, surveyWeek, surveyorSvg, vanSvg, type SurveyWeek } from './survey'
import { FOLK, FOLK_SPOTS, WALK_POSES, WALK_STOPS, folkStart, folkSvg, walkerHeight, walkStop } from './valleyfolk'
import {
  arcLabel,
  computeFlow,
  dailyNumber,
  dropsFor,
  dailyPuzzle,
  generatePuzzle,
  rotateCell,
  rotateMask,
  tapsToSolve,
  hexDistance,
  utcDateString,
  type Puzzle,
  sundayOf,
  sundayPuzzle,
} from './engine'
import { isMuted, playMusic, playPeg, playTurn, playWater, playWin, setMusicLevel, setMuted } from './sound'
import { OVER_PAR_LINE, parGauge } from './pargauge'
import { REPLAY_MS, replayEnd, replayFrames, type ReplayFrame } from './replay'
import { clipType, recordReplayClip } from './replayclip'
import { boardCode, parseBoardCode } from './code'
import { initWorkshop } from './workshopui'
import { encodeLayout, isWorkshopSeed, parseLayout, workshopPuzzle, workshopSeed } from './workshop'
import { mountWeekChip } from '../../../shared/cath/weekchip'
import { countFinish, countPlay, initCounts } from '../../../shared/count/count'
import { dailyStats, formatTime, load, save, saveView, SIZE_RADIUS, type SavedGame, type Size } from './store'

// GOALS 4: one anonymous count of this page (live site only; see shared/count/count.ts and /privacy).
initCounts()

type Mode = 'daily' | 'practice' | 'orchard' | 'sunday' | 'climb'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const ui = {
  board: document.getElementById('board') as unknown as SVGSVGElement,
  tabDaily: $<HTMLButtonElement>('tab-daily'),
  tabPractice: $<HTMLButtonElement>('tab-practice'),
  tabOrchard: $<HTMLButtonElement>('tab-orchard'),
  levels: $<HTMLDivElement>('levels'),
  codebar: $<HTMLFormElement>('codebar'),
  picks: $<HTMLElement>('picks'),
  sizes: $<HTMLDivElement>('sizes'),
  btnBoard: $<HTMLButtonElement>('btn-board'),
  boardSheet: $<HTMLDialogElement>('board-sheet'),
  hudTitle: $<HTMLDivElement>('hud-title'),
  hudTime: $<HTMLElement>('hud-time'),
  hudTaps: $<HTMLElement>('hud-taps'),
  hudPar: $<HTMLElement>('hud-par'),
  parGauge: $<HTMLElement>('par-gauge'),
  progress: $<HTMLDivElement>('progress-fill'),
  hint: $<HTMLParagraphElement>('hint'),
  btnNew: $<HTMLButtonElement>('btn-new'),
  btnTip: $<HTMLButtonElement>('btn-tip'),
  announce: $<HTMLParagraphElement>('announce'),
  dlgHelp: $<HTMLDialogElement>('dlg-help'),
  dlgStats: $<HTMLDialogElement>('dlg-stats'),
  dlgWin: $<HTMLDialogElement>('dlg-win'),
  statGrid: $<HTMLDivElement>('stat-grid'),
  streakCal: $<HTMLDivElement>('streak-cal'),
  winEyebrow: $<HTMLParagraphElement>('win-eyebrow'),
  winTitle: $<HTMLHeadingElement>('win-title'),
  winTime: $<HTMLElement>('win-time'),
  winTaps: $<HTMLElement>('win-taps'),
  winPar: $<HTMLElement>('win-par'),
  winNote: $<HTMLParagraphElement>('win-note'),
  btnShare: $<HTMLButtonElement>('btn-share'),
  btnNext: $<HTMLButtonElement>('btn-next'),
  toast: $<HTMLParagraphElement>('toast'),
}

const host = createHost($<HTMLSpanElement>('host-face'), $<HTMLParagraphElement>('host-line'), document.getElementById('valley-cath'), () => scheduleValleyPlace())
// Plan item 835: on an upright phone her line docks over the valley's foot; a tap puts it away until her next line.
const phoneDockQuery = matchMedia('(max-width: 600px) and (orientation: portrait) and (min-height: 700px)')
$<HTMLParagraphElement>('host-line').addEventListener('click', (e) => {
  if (!phoneDockQuery.matches || document.body.classList.contains('in-lesson')) return
  const dock = (e.currentTarget as HTMLElement).parentElement
  if (dock) dock.dataset.hushed = ''
})
/** Cath's spot (and her line's) and the folk round her, placed once on the next frame however many renders and lines
 *  asked for it: each placement measures the valley, and the lesson's handover ran it three times in one task, holding
 *  the daily's board past 1.5 s on a busy CI (E2E red on 03c4226). */
let valleyPlaceFrame = 0
function scheduleValleyPlace(): void {
  if (valleyPlaceFrame) return
  valleyPlaceFrame = requestAnimationFrame(() => {
    valleyPlaceFrame = 0
    placeValleyCath()
    placeValleyFolk()
  })
}
$<HTMLDivElement>('help-cath').innerHTML = cathMarkup('wink', 'face')

const data = load()
let today = utcDateString(new Date())
document.documentElement.dataset.season = seasonOf(today)
let playDay = today // the daily being played: today, or a missed day from the last week
let mode: Mode = 'daily'
/** Plan item 864: the board Cath last said her over-par line on (once a board). */
let overParSaid = ''
let size: Size = 'medium'
let level = 1 // the Orchard level being played
let climbAt = 0 // plan item 653: the first-week climb's board being played
let puzzle: Puzzle
let game: SavedGame
let board: Board
let startedAt = 0 // performance.now() when the clock last resumed, or 0 while paused

// ---- game lifecycle ---------------------------------------------------------------------------------

function newPracticeSeed(): string {
  const r = Math.floor(Math.random() * 1e9).toString(36)
  return `practice-${size}-${Date.now().toString(36)}-${r}`
}

function blankGame(p: Puzzle): SavedGame {
  return {
    seed: p.seed,
    radius: p.radius,
    rots: p.cells.map((c) => c.rot),
    locks: [],
    taps: 0,
    elapsedMs: 0,
    solved: false,
  }
}

function restore(p: Puzzle, saved: SavedGame | undefined): SavedGame {
  if (!saved || saved.seed !== p.seed || saved.rots.length !== p.cells.length) return blankGame(p)
  p.cells.forEach((c, i) => {
    c.rot = saved.rots[i] ?? c.rot
    if (!c.fixed) c.locked = saved.locks.includes(i)
    else c.rot = 0
  })
  return saved
}

function openGame(): void {
  hideStrip()
  document.querySelector('.bea-runner')?.remove()
  renderRail()
  // Leaving the lesson early (a tab, a board code): it comes back on the next visit.
  if (lessonStep >= 0) {
    lessonStep = -1
    markLessonCard(-1)
    document.body.classList.remove('in-lesson')
  }
  pauseClock()
  if (mode === 'daily') {
    puzzle = dailyPuzzle(playDay)
    game = restore(puzzle, data.daily[playDay])
    data.daily[playDay] = game
  } else if (mode === 'sunday') {
    // Plan item 193: the week's big valley, its progress kept all week.
    const week = sundayOf(today)
    puzzle = sundayPuzzle(today)
    game = restore(puzzle, (data.sunday ??= {})[week])
    data.sunday[week] = game
  } else if (mode === 'climb') {
    // Plan item 653: the first-week climb, from the board it reached (a reload resumes it).
    climbAt = Math.min(data.climb ?? 0, CLIMB.length - 1)
    puzzle = climbPuzzle(climbAt)
    game = restore(puzzle, data.climbGame)
    data.climbGame = game
  } else if (mode === 'orchard') {
    const games = (data.orchardGames ??= {})
    level = Math.min(level, unlockedLevel((data.orchard ??= {})))
    puzzle = generatePuzzle(orchardSeed(level), orchardOptions(level))
    game = restore(puzzle, games[level])
    games[level] = game
  } else {
    const saved = data.practice[size]
    const seed = saved && !saved.solved ? saved.seed : newPracticeSeed()
    puzzle = practicePuzzle(seed, size)
    game = restore(puzzle, saved && saved.seed === seed ? saved : undefined)
    data.practice[size] = game
  }
  save(data)
  board = new Board(ui.board, puzzle, { onTurn, onToggleLock })
  wetCount = computeFlow(puzzle.cells).wet.size
  if (mode === 'climb') host.say(CLIMB[climbAt]!.expression, CLIMB[climbAt]!.ask)
  else host.greet(mode !== 'practice', mode === 'daily' ? dailyNumber(playDay) : mode === 'orchard' ? level : Math.floor(Math.random() * 3) + 1, Object.keys(data.results).length > 0)
  // Plan item 934: a player with no daily solved gets the first-day coach on today's board (it says its own lines).
  coachStep = -1
  coachTarget = -1
  // (Under webdriver only with ?coach: some sixty specs seed a save with no daily solved and test the board as it was.)
  if (mode === 'daily' && COACH_ON && !document.body.classList.contains('in-lesson') && coachWanted(data, game.taps, game.solved)) coachStep = 0
  // Plan item 750: on a phone the foot has no hint line; a first daily's how-to is Cath's own line instead.
  if (coachStep < 0 && mode === 'daily' && !game.solved && game.taps === 0 && dailyStats(data, today).played === 0 && matchMedia('(max-width: 600px) and (orientation: portrait)').matches)
    host.say('smirk', FIRST_DAILY_LINE)
  if (game.solved) host.react(1, true)
  if (game.solved) board.celebrate()
  render()
  showCoach(-1)
  if (!game.solved && game.taps > 0) resumeClock()
}

let wetCount = 0

/**
 * Release blocker 2026-11-07 (runnel-lesson-close): the valley's placements asked the DOM for every sample point's
 * transform and fill, tile by tile (a few hundred ms on a phone each time a board opened). Each polygon's outline is
 * measured in screen space once instead, and points are tested against it with an even-odd rule.
 */
type ScreenPoly = { pts: DOMPoint[]; x0: number; x1: number; y0: number; y1: number }
function screenPolys(els: Iterable<SVGPolygonElement>): ScreenPoly[] {
  return [...els].flatMap((t) => {
    const m = t.getScreenCTM()
    if (!m) return []
    const pts = [...t.points].map((q) => new DOMPoint(q.x, q.y).matrixTransform(m))
    const xs = pts.map((q) => q.x)
    const ys = pts.map((q) => q.y)
    return [{ pts, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }]
  })
}
function inPolys(polys: ScreenPoly[], x: number, y: number): boolean {
  return polys.some((t) => {
    if (x < t.x0 || x > t.x1 || y < t.y0 || y > t.y1) return false
    let c = false
    for (let i = 0, j = t.pts.length - 1; i < t.pts.length; j = i++) {
      const a = t.pts[i]!
      const b = t.pts[j]!
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c
    }
    return c
  })
}

function onTurn(index: number, clockwise: boolean): void {
  if (game.solved) return
  if (!rotateCell(puzzle.cells, index, clockwise)) {
    if (puzzle.cells[index]?.reservoir) flashHint('Reservoirs take water from any side.')
    else if (puzzle.cells[index]?.fixed) flashHint('That sluice is fixed in place.')
    else if (puzzle.cells[index]?.locked) flashHint('That tile is pinned. Hold it to unpin.')
    return
  }
  game.taps++
  if (game.taps === 1) countPlay('runnel') // GOALS 4: a puzzle's first turn (taps come back with a save, so a reload doesn't recount)
  game.rots[index] = puzzle.cells[index]!.rot
  // Plan item 864: the sluice drains a notch; reaching par passes the brass peg with a click, and the first tap past
  // it has Cath say her line, once a board.
  dripParGauge()
  const lessonOn = document.body.classList.contains('in-lesson')
  if (!lessonOn && game.taps === puzzle.par) playPeg()
  if (!lessonOn && game.taps === puzzle.par + 1 && overParSaid !== game.seed) {
    overParSaid = game.seed
    host.say('determined', OVER_PAR_LINE)
  }
  if (!startedAt) resumeClock()
  // Plan item 478: the turn, for the solve's replay.
  ;(game.log ??= []).push([index, clockwise ? 1 : -1, Math.round(elapsed())])
  const wetBefore = wetCount
  const flow = board.refresh(index)
  wetCount = flow.wet.size
  playTurn()
  playMusic()
  const wetFraction = wetCount / Math.max(1, puzzle.cells.filter((c) => c.kind !== 'stone').length)
  setMusicLevel(wetFraction)
  playWater(wetCount - wetBefore, wetFraction)
  coachAfterTurn(index, flow)
  if (flow.solved) finish()
  else save(data)
  render()
}

function onToggleLock(index: number): void {
  if (game.solved) return
  const cell = puzzle.cells[index]
  if (!cell || cell.kind === 'stone' || cell.fixed) return
  cell.locked = !cell.locked
  game.locks = puzzle.cells.flatMap((c, i) => (c.locked ? [i] : []))
  board.setLocked(index)
  if (coachStep === 1 && cell.locked) showCoach(-1, 2)
  save(data)
}

function finish(): void {
  game.elapsedMs = elapsed()
  pauseClock()
  game.solved = true
  countFinish('runnel', 'won')
  if (mode === 'daily') {
    data.dailyCoach = true
    if (coachStep >= 0) endCoach()
  }
  if (mode === 'climb') return finishClimb()
  if (mode === 'daily' && !data.results[playDay]) {
    data.results[playDay] = { number: dailyNumber(playDay), timeMs: game.elapsedMs, taps: game.taps, par: puzzle.par }
  }
  if (mode === 'sunday') {
    const week = sundayOf(today)
    ;(data.sundayResults ??= {})[week] ??= { number: 0, timeMs: game.elapsedMs, taps: game.taps, par: puzzle.par }
  }
  renderRail()
  if (mode === 'orchard') recordOrchard((data.orchard ??= {}), level, game.taps, puzzle.par, game.elapsedMs)
  if (mode === 'practice') {
    data.practiceSolved++
    const best = data.bestPractice[size]
    if (best === undefined || game.elapsedMs < best) data.bestPractice[size] = game.elapsedMs
    const wsCode = workshopCode(game.seed)
    if (wsCode) {
      // Plan item 39: a tested board goes on Bea's shelf and can now be shared.
      data.workshopSolved = [wsCode, ...(data.workshopSolved ?? []).filter((c) => c !== wsCode)].slice(0, 50)
      data.picks = [wsCode, ...(data.picks ?? []).filter((c) => c !== wsCode)].slice(0, 8)
    }
    const eb = eventBoardOf(game.seed)
    if (eb) {
      const done = (data.eventDone ??= {})
      const c = creditBoard(done[eb.event.id] ?? [], eb.index)
      done[eb.event.id] = c.done
      if (c.complete && !(data.eventCrops ??= []).includes(eb.event.id)) {
        data.eventCrops.push(eb.event.id)
        ui.toast.textContent = `Bea planted an exclusive ${eb.event.cropName} in your garden!`
      }
    }
  }
  save(data)
  for (const slot of ['week-slot', 'pal-week']) mountWeekChip(document.getElementById(slot), 'Runnel', document, saveView()) // plan item 677: the solve counts on the chip at once
  const fields = board.celebrate()
  playWin()
  beaRunsOut()
  ui.announce.textContent = 'Solved. Every field is watered.'
  // Plan item 819: while the water plays out the foot says only 'Solved': its 'See result' squeezed the note beside her
  // into one word a line ('Next / in / 10h 42m') a second before the result itself arrived.
  document.body.classList.add('win-pending')
  gardenMoment(fields)
}

/** Plan item 847 (after items 786 and 801): the solve pays off at Bea's garden before the result. The water lights the
 *  fields outward from the spring (board.celebrate, <= 420 ms), and as it reaches the last one the view eases to the
 *  garden: it steps up to three times its size from its corner, the board falling back behind it, Bea watering and
 *  waving and Cath cheering; then the result rises and the garden settles back. The whole moment is <= 2.3 s; a tap or a
 *  key skips to the result at once. Reduced motion: no vignette, the result at once (the board's crops fade in). */
function gardenMoment(fields: Array<{ index: number; depth: number; ms: number }>): void {
  const t0 = performance.now()
  const record: SolveRecord = { fields, cardMs: -1, skipped: false }
  ;(window as unknown as { __runnelSolve?: SolveRecord }).__runnelSolve = record
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const garden = document.querySelector<HTMLElement>('.bea-garden')
  const lastLit = Math.max(0, ...fields.map((f) => f.ms))
  const timers: number[] = []
  const settle = (): void => {
    garden?.removeAttribute('data-vignette')
    document.body.removeAttribute('data-garden-moment')
    // Plan item 854: Bea lands during the vignette, so her tag was placed at three times the size; place it again
    // once the garden has settled back: when its scale's ease ends (a fixed 500 ms ran while the result's work held
    // the ease back, the garden still at 3x, and left the tag under the fence over her legs at 1440x900), and again at
    // 1.5 s in case no transition runs.
    if (garden) {
      const done = (e: TransitionEvent): void => {
        if (e.target !== garden || e.propertyName !== 'scale') return
        garden.removeEventListener('transitionend', done)
        placeGardenSign()
        scheduleValleyPlace()
      }
      garden.addEventListener('transitionend', done)
    }
    window.setTimeout(() => {
      placeGardenSign()
      scheduleValleyPlace()
    }, 1500)
  }
  const reveal = (skipped: boolean): void => {
    if (record.cardMs >= 0) return
    for (const t of timers) window.clearTimeout(t)
    removeEventListener('pointerdown', onSkip, true)
    removeEventListener('keydown', onSkip, true)
    record.cardMs = Math.round(performance.now() - t0)
    record.skipped = skipped
    settle()
    showWin()
  }
  const onSkip = (): void => reveal(true)
  if (!still && garden) {
    timers.push(
      window.setTimeout(() => {
        // (at most 3x, and no more than fits on screen from its bottom-right corner: a wide garden on 12-07's phone
        // board grew 64 px past the screen's left edge)
        const g = garden.getBoundingClientRect()
        const fit = Math.min(3, (g.right - 8) / Math.max(1, g.width), (g.bottom - 8) / Math.max(1, g.height))
        garden.style.setProperty('--vignette', String(Math.max(1, Math.round(fit * 100) / 100)))
        garden.setAttribute('data-vignette', '')
        document.body.setAttribute('data-garden-moment', '')
      }, lastLit + 150),
    )
  }
  // (the skip listens from the next frame, so the solving tap's own pointer events can't take it)
  requestAnimationFrame(() => {
    if (record.cardMs >= 0) return
    addEventListener('pointerdown', onSkip, true)
    addEventListener('keydown', onSkip, true)
  })
  // (plan item 914: the card is up by 1.5 s and has landed on the board by about 2.1 s: bloom and settle in 1.2-2.2 s)
  // (reduced motion: no vignette to wait for, so the card comes up in the solving tap's own task: a 200 ms timer read
  // 320-390 ms locally and 512 on CI, even a 0 ms one 300-480, the rest of the tap's work holding the queue, against
  // item 914's 400 ms)
  if (still) {
    reveal(false)
    return
  }
  // (1.4 s at the soonest, item 801's 1.2 s floor with room for the tap's own work: a shallow daily, 2026-12-10's,
  // lights its last field by 300 ms and its result rose 1.16-1.19 s after the tap returned)
  timers.push(window.setTimeout(() => reveal(false), Math.min(CARD_BY_MS, Math.max(1400, lastLit + 950))))
}

type SolveRecord = { fields: Array<{ index: number; depth: number; ms: number }>; cardMs: number; skipped: boolean }
/** Plan item 847: the result rises by this long after the solving tap (item 914: 1.5 s, so it has landed by 2.2 s). */
const CARD_BY_MS = 1500

/** Plan item 77: the valley painted for this board (its fields seeded by it) and lit by its time and weather. */
function paintValley(daily: string): void {
  const slot = document.getElementById('valley-paint')
  // Plan item 365: the lesson plays over the daily's HUD but opens on its own clear golden morning (the daily's sky
  // could be a violet dusk or a drizzle, and the first field read murky); the daily's own sky returns after it.
  const lesson = document.body.classList.contains('in-lesson')
  const seed = lesson ? 'lesson' : daily
  if (!slot || slot.dataset.seed === seed) return
  const sky = lesson ? { time: 'golden' as const, weather: 'clear' as const } : boardSky(seed)
  slot.dataset.seed = seed
  slot.innerHTML = valleyLayers(seed, sky.weather, seasonOf(/^daily-/.test(seed) ? seed.slice(6) : today))
  const stage = slot.closest<HTMLElement>('.stage')
  for (const [k, v] of Object.entries({ ...lightVars(sceneLight(sky)), ...wetVars(sky.time) })) stage?.style.setProperty(k, v)
}

/** Plan item 70: Cath stands in the valley's bottom-left corner unless the board's tiles reach into it. */
/** Plan item 142: the valley keeps the week. Each daily solved since Monday stands as a feature in the valley's margins
 *  (a missed day is a fallow plot), each at the first spot from its own that meets no tile, Cath or the garden. */
let keepsKey = ''
let surveySeen: SurveyWeek | null = null
function placeWeekValley(): void {
  const stage = document.querySelector<HTMLElement>('.stage')
  if (!stage) return
  let layer = document.getElementById('valley-keeps')
  if (!layer) {
    layer = document.createElement('div')
    layer.id = 'valley-keeps'
    layer.className = 'valley-keeps'
    layer.setAttribute('aria-hidden', 'true')
    stage.querySelector('svg.valley')?.after(layer)
  }
  const feats = weekFeatures(today, data.results)
  // Plan item 252: the valley's everyday props (a hayrick, a trough, a stile...), different kinds set by the board, in
  // the spots the week's keeps leave free.
  const seed = document.getElementById('valley-paint')?.dataset.seed ?? today
  const props = valleyProps(seed, Math.max(2, 5 - feats.length))
  // Plan item 956: Hollowell's surveyor at his theodolite and a stake for each day of the week not yet solved (a daily's
  // valley only); five solved days and he has packed up.
  const survey = mode === 'daily' ? surveyWeek(today, data.results) : null
  // (a solve seen here pulls one stake, and the fifth sends him off: the last count this page drew)
  const pulled = !!survey && surveySeen !== null && survey.stakes < surveySeen.stakes
  const leaving = !!survey && surveySeen !== null && survey.gone && !surveySeen.gone
  if (survey) surveySeen = survey
  const key = feats.map((f) => `${f.day}:${f.kind}`).join('|') + `|${props.join(',')}|${survey ? `${survey.stakes}:${survey.gone}:${survey.sold}` : '-'}`
  if (key !== keepsKey) {
    keepsKey = key
    layer.replaceChildren(
      ...feats.map((f) => {
        const el = document.createElement('span')
        el.className = 'valley-feature'
        el.dataset.valleyFeature = f.kind
        el.dataset.day = f.day
        el.innerHTML = featureSvg(f.kind)
        return el
      }),
      ...(survey && (!survey.gone || leaving)
        ? [(() => {
            const el = document.createElement('span')
            el.className = 'valley-feature valley-survey'
            el.dataset.survey = 'surveyor'
            if (leaving) el.dataset.leaving = ''
            el.dataset.day = `${today}:surveyor`
            // (leaving, his white van waits beside him and drives off as he goes)
            el.innerHTML = surveyorSvg() + (leaving ? `<span class="survey-van">${vanSvg()}</span>` : '')
            return el
          })()]
        : []),
      ...(survey && (survey.stakes > 0 || pulled)
        ? [(() => {
            const el = document.createElement('span')
            el.className = 'valley-feature valley-stakes'
            el.dataset.survey = 'stakes'
            el.dataset.stakes = String(survey.stakes)
            el.dataset.day = `${today}:stakes`
            el.innerHTML = stakesSvg(survey.stakes, pulled)
            return el
          })()]
        : []),
      ...(survey?.sold
        ? [(() => {
            const el = document.createElement('span')
            el.className = 'valley-feature valley-sold'
            el.dataset.survey = 'sold'
            el.dataset.day = `${today}:sold`
            el.innerHTML = soldSvg()
            return el
          })()]
        : []),
      ...props.map((k, i) => {
        const el = document.createElement('span')
        el.className = 'valley-feature valley-prop'
        el.dataset.valleyProp = k
        el.dataset.day = `${seed}:prop${i}`
        el.innerHTML = propSvg(k)
        return el
      }),
    )
  }
  // The layer's own box: it sits inside the stage's frame, and the % positions are of the layer, not the stage.
  const st = layer.getBoundingClientRect()
  if (!st.width) return
  // The week's keeps are earned, so they come first: the phone's standing Cath (item 165) steps round them.
  const blocks = [...document.querySelectorAll<Element>('#board polygon.tile, #valley-cath:not([hidden]):not([data-cath-figure]), .bea-garden, .spring-house, .valley-say:not([hidden])')]
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0)
  const taken: DOMRect[] = []
  // Every size read before any position is written (release blocker 2026-11-07: a read after each write forced a
  // layout per keep, ~250 ms on a phone each time a board opened).
  const els = [...layer.querySelectorAll<HTMLElement>('.valley-feature')]
  const sizes = els.map((el) => el.offsetWidth || 48)
  // (a strip, item 956's stakes, is half as tall as it is wide)
  const tall = els.map((el, i) => el.offsetHeight || sizes[i]!)
  // (item 956: the stakes may also stand on the surveyor's own plot, beside him, when the valley's spots are full)
  let surveyAt: readonly [number, number, number] | null = null
  // (and off Cath's dock, her line and the HUD card: the phone's host stands in the valley's foot)
  const hostBlocks = els.some((el) => el.dataset.survey)
    ? [...document.querySelectorAll<Element>('.host, #host-face, #host-line, .hud, .progress-tag')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0)
    : []
  for (const [n, el] of els.entries()) {
    const size = sizes[n]!
    let placed = false
    const start = firstSpot(el.dataset.day ?? '')
    const spots = [...SPOTS.slice(start), ...SPOTS.slice(0, start)]
    if ((el.dataset.survey === 'stakes' || el.dataset.survey === 'sold') && surveyAt) {
      const [sx, sy, sw] = surveyAt
      const dx = ((sw / 2 + size / 2 + 4) / st.width) * 100
      spots.push([sx - dx, sy], [sx + dx, sy], [sx - dx * 2, sy], [sx + dx * 2, sy])
    }
    // (E2E red on 40943578d, Friday 2026-12-11: that day's board and four earned keeps left none of the valley's spots
    // free for the surveyor or his stakes, so both hid: they try the rest of the valley on a fine grid after its spots)
    if (el.dataset.survey) for (let gy = 96; gy >= 24; gy -= 3) for (let gx = 4; gx <= 96; gx += 3) spots.push([gx, gy])
    for (let k = 0; k < spots.length && !placed; k++) {
      const [px, py] = spots[k]!
      // Plan item 259: an everyday prop stands on the fields, not on the hill crest against the sky.
      if (el.classList.contains('valley-prop') && py < 30) continue
      const x = st.left + (st.width * px) / 100, y = st.top + (st.height * py) / 100
      const box = new DOMRect(x - size / 2, y - tall[n]!, size, tall[n]!)
      const meets = (r: DOMRect) => r.left < box.right && box.left < r.right && r.top < box.bottom && box.top < r.bottom
      // (inside the valley: the spots beside the surveyor can reach past its edge)
      if (box.left < st.left + 2 || box.right > st.right - 2 || box.top < st.top) continue
      if (blocks.some(meets) || taken.some(meets) || (el.dataset.survey && hostBlocks.some(meets))) continue
      taken.push(box)
      el.style.setProperty('--vx', `${px}%`)
      el.style.setProperty('--vy', `${py}%`)
      if (el.dataset.survey === 'surveyor') surveyAt = [px, py, size]
      placed = true
    }
    el.hidden = !placed
  }
}

// Plan item 151: the valley's people, each at the first spot from its own whose standing box and walk meet no tile,
// Cath, her line, the garden, the spring house, a keep or another folk. One that fits nowhere stays home (hidden).
// Plan item 178: a dry ditch runs from the board's outlet (the field nearest the garden, from its nearest corner) to
// Bea's garden, routed clear of every tile and of Cath. Plan item 226: it is dug through the valley, not laid over the
// board: its layer sits under the board (so it leaves the field from under the terrace lip) and is dimmed with the
// valley in a lesson; the route bends round the board's foot as a smooth curve, sampled exactly, so it never cuts a
// tile; it is a dry earth trench until its own field is watered, then the water fills it front-first in 400 ms
// (a fade under reduced motion), and the garden turns watered on a solve once the water has arrived.
let ditchKey = ''
let ditchRun = 0
let ditchField = -1
function placeDitch(): void {
  const deco = document.querySelector<HTMLElement>('.farm-deco')
  const garden = document.querySelector<HTMLElement>('.bea-garden')
  const crops = document.getElementById('bea-crops')
  const boardEl = document.getElementById('board')
  let svg = document.getElementById('runnel-ditch') as SVGSVGElement | null
  if (!deco || !garden || !crops || !boardEl || !deco.offsetWidth) {
    svg?.setAttribute('hidden', '')
    return
  }
  const flow = computeFlow(puzzle.cells)
  const solved = flow.solved
  const box = deco.getBoundingClientRect()
  const tiles = [...document.querySelectorAll<SVGPolygonElement>('#board polygon.tile')]
  const cath = document.querySelector<HTMLElement>('#valley-cath:not([hidden])')?.getBoundingClientRect()
  const c = crops.getBoundingClientRect()
  const key = [puzzle.seed, box.width, box.height, c.left, c.top, cath?.left, cath?.top, ...tiles.slice(0, 2).map((t) => t.getBoundingClientRect().left)].join('|')
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.id = 'runnel-ditch'
    svg.setAttribute('class', 'runnel-ditch-layer')
    svg.setAttribute('data-outflow', '')
    svg.setAttribute('aria-hidden', 'true')
    svg.innerHTML =
      '<path class="runnel-ditch-bank" /><path class="runnel-ditch" /><path class="runnel-ditch-crust" />' +
      '<path class="runnel-ditch-water" pathLength="100" />'
    boardEl.before(svg)
  }
  if (key !== ditchKey) {
    ditchKey = key
    const polys = screenPolys(tiles)
    const onTile = (x: number, y: number) => inPolys(polys, x, y)
    const onCath = (x: number, y: number) => !!cath && x > cath.left && x < cath.right && y > cath.top && y < cath.bottom
    // Where the water enters the garden: the left end of its beds, at their foot.
    const G = { x: c.left + 6, y: c.bottom - 4 }
    // A route's drawn shape: a polyline whose bends are rounded (a quadratic over at most 36 px either side), so it
    // reads as a dug channel following the land, and stays near the line it was checked along.
    const shape = (rel: Array<{ x: number; y: number }>) => {
      let d = `M${rel[0]!.x} ${rel[0]!.y}`
      for (let i = 1; i < rel.length - 1; i++) {
        const p = rel[i - 1]!, a = rel[i]!, n = rel[i + 1]!
        const lp = Math.hypot(p.x - a.x, p.y - a.y) || 1, ln = Math.hypot(n.x - a.x, n.y - a.y) || 1
        const rp = Math.min(36, lp / 2) / lp, rn = Math.min(36, ln / 2) / ln
        d += `L${a.x + (p.x - a.x) * rp} ${a.y + (p.y - a.y) * rp}Q${a.x} ${a.y} ${a.x + (n.x - a.x) * rn} ${a.y + (n.y - a.y) * rn}`
      }
      const z = rel[rel.length - 1]!
      return d + `L${z.x} ${z.y}`
    }
    const probe = svg.querySelector<SVGPathElement>('.runnel-ditch')!
    // Clear when every point along the drawn curve, past its first few px (it leaves its field from under the lip),
    // is off every tile, off Cath and inside the valley.
    const clear = (route: Array<{ x: number; y: number }>) => {
      const rel = route.map((q) => ({ x: q.x - box.left, y: q.y - box.top }))
      const d = shape(rel)
      probe.setAttribute('d', d)
      const len = probe.getTotalLength()
      for (let l = 0; l <= len; l += 4) {
        const q = probe.getPointAtLength(l)
        const x = q.x + box.left, y = q.y + box.top
        if (Math.hypot(x - route[0]!.x, y - route[0]!.y) < 12) continue
        if (onTile(x, y) || onCath(x, y) || x < box.left || x > box.right || y < box.top || y > box.bottom) return null
      }
      return d
    }
    const tileBottom = Math.max(...tiles.map((t) => t.getBoundingClientRect().bottom))
    // Each field's corners, nearest the garden first, with the field they belong to.
    const corners = puzzle.cells
      .map((cell, i) => ({ cell, t: tiles[i], i }))
      .filter((x) => x.cell.kind === 'field' && x.t)
      .flatMap(({ t, i }) => {
        const m = t!.getScreenCTM()
        if (!m) return []
        const pts = [...t!.points].map((q) => new DOMPoint(q.x, q.y).matrixTransform(m))
        const cx = pts.reduce((a, q) => a + q.x, 0) / pts.length, cy = pts.reduce((a, q) => a + q.y, 0) / pts.length
        // just outside the corner, along the line from the tile's centre
        return pts.map((q) => {
          const u = 1 / Math.max(1, Math.hypot(q.x - cx, q.y - cy))
          const out = (px: number) => ({ x: q.x + (q.x - cx) * u * px, y: q.y + (q.y - cy) * u * px })
          const o = out(16)
          return { x: q.x + (q.x - cx) * 0.06, y: q.y + (q.y - cy) * 0.06, field: i, ox: o.x, oy: o.y, open: [8, 16, 28, 40].every((px) => !onTile(out(px).x, out(px).y)) }
        })
      })
      // only corners on the board's edge (open valley straight out from them, not a neighbouring tile)
      .filter((q) => q.open && !onTile(q.x, q.y))
      .sort((a, b) => Math.hypot(a.x - G.x, a.y - G.y) - Math.hypot(b.x - G.x, b.y - G.y))
    let found: { d: string; field: number } | null = null
    for (const V of corners.slice(0, 30)) {
      const P = { x: V.x, y: V.y }
      const O = { x: V.ox, y: V.oy } // a step straight out from the corner, so it leaves the field square
      // Under the board's foot, then along the valley floor to the garden, like the footpath.
      const floors = [Math.max(tileBottom + 22, G.y), (Math.max(tileBottom + 22, G.y) + box.bottom) / 2].map((f) => Math.min(box.bottom - 8, f))
      const routes: Array<Array<{ x: number; y: number }>> = [
        [P, G],
        [P, O, G],
        [P, { x: V.x, y: G.y }, G],
        [P, { x: G.x, y: V.y }, G],
        ...floors.flatMap((floor) => [
          [P, O, { x: O.x, y: floor }, { x: G.x - 24, y: floor }, G],
          [P, O, { x: O.x + (G.x - O.x) * 0.2, y: floor }, { x: G.x - 24, y: floor }, G],
        ]),
      ]
      for (const r of routes) {
        const d = clear(r)
        if (d) {
          found = { d, field: V.field }
          break
        }
      }
      if (found) break
    }
    if (found) {
      for (const path of svg.querySelectorAll('path')) path.setAttribute('d', found.d)
      ditchField = found.field
      svg.removeAttribute('hidden')
    } else {
      ditchField = -1
      svg.setAttribute('hidden', '')
    }
  }
  // The water: the trench stays dry until its own field is watered, then fills front-first; the garden turns watered
  // on a solve once it has arrived.
  const fieldWet = ditchField >= 0 && flow.wet.has(ditchField)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!fieldWet && !solved) {
    window.clearTimeout(ditchRun)
    ditchRun = 0
    svg.removeAttribute('data-running')
    svg.removeAttribute('data-full')
  } else if (!svg.hasAttribute('data-running') && !svg.hasAttribute('data-full')) {
    // a board opened already solved (a field merely wet at the first placement still runs its water in)
    if (garden.dataset.garden === undefined && solved) svg.setAttribute('data-full', '')
    else {
      svg.setAttribute('data-running', '')
      ditchRun = window.setTimeout(() => {
        ditchRun = 0
        svg!.removeAttribute('data-running')
        svg!.setAttribute('data-full', '')
        if (computeFlow(puzzle.cells).solved) garden.dataset.garden = 'watered'
      }, reduce ? 300 : 900)
    }
  }
  if (!solved) garden.dataset.garden = 'dry'
  else if (svg.hasAttribute('data-full') || svg.hasAttribute('hidden')) garden.dataset.garden = 'watered'
}

// Plan item 186: the spring-house stream feeds the board: a short branch leaves the valley stream where it runs
// nearest the terrace and ends in a stone culvert in the terrace's turf lip (the spring sits inside the board, so
// the water goes under the tiles from there). Drawn in the farm layer, re-routed when the layout moves.
let feederKey = ''
let feederEnd: { x: number; y: number } | null = null
function placeFeeder(): void {
  const deco = document.querySelector<HTMLElement>('.farm-deco')
  const bed = document.querySelector<SVGPathElement>('.valley .vl-bed')
  const lips = [...document.querySelectorAll<SVGPolygonElement>('#board .terrace-lip polygon')]
  let svg = document.getElementById('runnel-feeder') as SVGSVGElement | null
  if (!deco || !bed || !lips.length || !deco.offsetWidth) {
    svg?.setAttribute('hidden', '')
    return
  }
  const box = deco.getBoundingClientRect()
  const first = lips[0]!.getBoundingClientRect()
  const key = [puzzle.seed, box.width, box.height, first.left, first.top].join('|')
  if (key === feederKey && svg) {
    // A board redrawn on the same layout (a reset) has a fresh spring tile: its inlet needs turning again.
    if (feederEnd && !document.querySelector('.tiles > g.cell.spring .spring-inlet[data-on]')) aimInlet(feederEnd)
    return
  }
  feederKey = key
  feederEnd = null
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.id = 'runnel-feeder'
    svg.setAttribute('class', 'runnel-feeder-layer')
    svg.setAttribute('aria-hidden', 'true')
    svg.innerHTML = '<path class="feeder-bed" /><path class="feeder-water" /><g class="feeder-culvert"><path class="culvert-stone" /><path class="culvert-mouth" /></g>'
    deco.prepend(svg)
  }
  const m = bed.getScreenCTM()
  if (!m) return
  const len = bed.getTotalLength()
  const stream: DOMPoint[] = []
  for (let l = 0; l <= len; l += len / 160) stream.push(bed.getPointAtLength(l).matrixTransform(m))
  // Each lip hex in screen space, measured once (see screenPolys).
  const polys = screenPolys(lips)
  // The lip's outline points (each enlarged hex's corners and edge midpoints), in screen space.
  const rim = polys.flatMap(({ pts }) =>
    pts.flatMap((q, i) => {
      const n = pts[(i + 1) % pts.length]!
      return [q, new DOMPoint((q.x + n.x) / 2, (q.y + n.y) / 2)]
    }),
  )
  // Only the rim's outer points: those no other lip hex covers.
  const covered = (x: number, y: number) => inPolys(polys, x, y)
  const outer = rim.filter((q) => {
    const cx = q.x + Math.sign(q.x - first.left) * 0
    return !covered(cx - 3, q.y) || !covered(cx + 3, q.y) || !covered(cx, q.y - 3) || !covered(cx, q.y + 3)
  })
  // Only the stream's run from the spring house to where it first reaches the terrace (it later runs under the
  // board's foot on its way to the garden).
  const run: DOMPoint[] = []
  for (const st of stream) {
    if (st.x < box.left || st.y < box.top || st.y > box.bottom) continue
    if (covered(st.x, st.y)) break
    run.push(st)
  }
  // Nearest the terrace, but early in the stream's run: the branch should leave it near the spring house.
  // Plan item 259: never under the spring house's sign (its tag hid the branch, leaving the culvert a stray arc by
  // the words), unless no route avoids it.
  const sign = document.querySelector<HTMLElement>('.spring-sign')?.getBoundingClientRect()
  const underSign = (p: { x: number; y: number }, q: { x: number; y: number }): boolean => {
    if (!sign || !sign.width) return false
    for (let k = 0; k <= 10; k++) {
      const x = p.x + ((q.x - p.x) * k) / 10
      const y = p.y + ((q.y - p.y) * k) / 10
      if (x > sign.left - 14 && x < sign.right + 14 && y > sign.top - 14 && y < sign.bottom + 14) return true
    }
    return false
  }
  let best: { s: DOMPoint; r: DOMPoint; d: number; score: number } | null = null
  let walked = 0
  for (let i = 0; i < run.length; i++) {
    const st = run[i]!
    if (i) walked += Math.hypot(st.x - run[i - 1]!.x, st.y - run[i - 1]!.y)
    for (const r of outer) {
      const d = Math.hypot(r.x - st.x, r.y - st.y)
      const score = d + walked * 0.25 + (underSign(st, r) ? 1e4 : 0)
      if (!best || score < best.score) best = { s: st, r, d, score }
    }
  }
  if (!best || best.d > box.width * 0.4) {
    svg.setAttribute('hidden', '')
    return
  }
  const a = { x: best.s.x - box.left, y: best.s.y - box.top }
  const b = { x: best.r.x - box.left, y: best.r.y - box.top }
  const d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${((a.x + b.x) / 2).toFixed(1)} ${(a.y + 4).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
  svg.querySelector('.feeder-bed')!.setAttribute('d', d)
  svg.querySelector('.feeder-water')!.setAttribute('d', d)
  // The culvert: a stone arch round a dark mouth, at the lip.
  const r = 7
  svg.querySelector('.culvert-stone')!.setAttribute('d', `M${b.x - r - 3} ${b.y + 4}a${r + 3} ${r + 3} 0 0 1 ${2 * (r + 3)} 0z`)
  svg.querySelector('.culvert-mouth')!.setAttribute('d', `M${b.x - r + 1} ${b.y + 4}a${r - 1} ${r - 1} 0 0 1 ${2 * (r - 1)} 0z`)
  svg.dataset.end = `${Math.round(best.r.x)},${Math.round(best.r.y)}`
  svg.removeAttribute('hidden')
  feederEnd = { x: best.r.x, y: best.r.y }
  aimInlet(feederEnd)
}

/** Plan item 748: turn the spring tile's inlet pipe to the corner facing the culvert (never the top corner, which
 *  keeps the pin's stake), so the feed visibly arrives at the spring rather than stopping at the board's edge. */
function aimInlet(end: { x: number; y: number }): void {
  const inlet = document.querySelector<SVGGElement>('.tiles > g.cell.spring .spring-inlet')
  const m = inlet?.parentElement instanceof SVGGraphicsElement ? inlet.parentElement.getScreenCTM() : null
  if (!inlet || !m) return
  const local = new DOMPoint(end.x, end.y).matrixTransform(m.inverse())
  const deg = (Math.atan2(local.y, local.x) * 180) / Math.PI
  // Corners sit at 30 + 60k degrees (pointy-top hex); 270 is the top corner.
  let best = 30
  for (const c of [30, 90, 150, 210, 330]) {
    const off = (a: number) => Math.abs(((deg - a + 540) % 360) - 180)
    if (off(c) < off(best)) best = c
  }
  inlet.setAttribute('transform', `rotate(${best})`)
  inlet.dataset.on = String(best)
}

/**
 * Plan item 389: the valley at the tiles' grain. `--tile-e` on the stage is a tile's edge in CSS px (a hex's edge is
 * its circumradius, half its drawn height); the folk, the spring house and the valley's keeps size from it, so a
 * person stands about 0.3 of a tile's edge on any board. Returns 0 (and leaves the fixed sizes) before the board draws.
 */
function setGrain(): number {
  const stage = document.querySelector<HTMLElement>('.stage')
  const tile = document.querySelector('#board polygon.tile')?.getBoundingClientRect()
  if (!stage || !tile?.height || !stage.offsetWidth) return 0
  const zoom = stage.getBoundingClientRect().width / stage.offsetWidth || 1
  const grain = tile.height / 2 / zoom
  stage.setAttribute('data-tile-e', '')
  stage.style.setProperty('--tile-e', `${grain.toFixed(1)}px`)
  return grain
}

/** Plan item 764: at D the spring house is a stone building at the wood's edge (160 px+), so the stream rises lower,
 *  at its culvert; the phone keeps the stream's old start beside its small house. */
const STREAM_TAIL = 'S60 560 40 680 55 850 120 885 300 912 520 908 820 902 880 898'
const STREAM = `M128 128C175 190 70 215 45 330${STREAM_TAIL}`
const STREAM_D = `M140 172C185 228 72 244 47 340${STREAM_TAIL}`
function setStream(): void {
  const d = matchMedia('(min-width: 1100px)').matches ? STREAM_D : STREAM
  for (const path of document.querySelectorAll<SVGPathElement>('.valley :is(.vl-bed, .vl-trickle, .vl-water)'))
    if (path.getAttribute('d') !== d) path.setAttribute('d', d)
}

function placeValleyFolk(): void {
  setStream()
  placeDitch()
  placeFeeder()
  const stage = document.querySelector<HTMLElement>('.stage')
  if (!stage) return
  let layer = document.getElementById('valley-folk')
  if (!layer) {
    layer = document.createElement('div')
    layer.id = 'valley-folk'
    layer.className = 'valley-folk'
    layer.setAttribute('aria-hidden', 'true')
    ;(document.getElementById('valley-keeps') ?? stage.querySelector('svg.valley'))?.after(layer)
    layer.replaceChildren(
      ...FOLK.map((f) => {
        const el = document.createElement('span')
        el.className = 'valley-folk-one'
        el.dataset.valleyFolk = f.kind
        el.dataset.id = f.id
        el.style.setProperty('--range', `${f.range}px`)
        el.innerHTML = folkSvg(f.kind)
        return el
      }),
    )
  }
  // The layer's own box: it sits inside the stage's frame, and the % positions are of the layer, not the stage.
  const st = layer.getBoundingClientRect()
  if (!st.width) return
  const grain = setGrain()
  const walk = grain ? Math.min(1, grain / 110) : 1
  const blocks = [
    ...document.querySelectorAll<Element>('#board polygon.tile, #valley-cath:not([hidden]), .bea-garden, .spring-house, .farm-sign, .valley-say:not([hidden]), .valley-feature:not([hidden])'),
  ]
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0)
  const taken: DOMRect[] = []
  const walker = placeWalker(layer, st, blocks)
  if (walker) taken.push(walker)
  FOLK.forEach((f, i) => {
    const el = layer!.querySelector<HTMLElement>(`[data-id="${f.id}"]`)
    if (!el) return
    // Measured shown: a hidden one reads 0 wide, and a guess would keep it hidden for good.
    el.hidden = false
    const size = el.offsetWidth || 40
    // A phone's frame is half as wide, so each walk is half as long; where a walk won't fit anywhere, a shorter one
    // (or standing still) is tried before staying home.
    const full = Math.round((st.width < 600 ? f.range / 2 : f.range) * walk)
    let placed = false
    for (const range of [full, Math.round(full / 2), 0]) {
      for (let k = 0; k < FOLK_SPOTS.length && !placed; k++) {
        const [px, py] = FOLK_SPOTS[(folkStart(i) + k) % FOLK_SPOTS.length]!
        const x = st.left + (st.width * px) / 100, y = st.top + (st.height * py) / 100
        const box = new DOMRect(x - size / 2 - range, y - size, size + 2 * range, size)
        // Plan item 166: a margin inside the frame, so a walk's far end isn't cut by the frame's rounded edge.
        const EDGE = 12
        if (box.left < st.left + EDGE || box.right > st.right - EDGE || box.bottom > st.bottom) continue
        const meets = (r: DOMRect) => r.left < box.right && box.left < r.right && r.top < box.bottom && box.top < r.bottom
        if (blocks.some(meets) || taken.some(meets)) continue
        taken.push(box)
        el.style.setProperty('--vx', `${px}%`)
        el.style.setProperty('--vy', `${py}%`)
        el.style.setProperty('--range', `${range}px`)
        placed = true
      }
      if (placed) break
    }
    el.hidden = !placed
  })
}

/**
 * Plan item 906: Cath walks the valley (valleyfolk.ts). Her route runs from under the spring house across to the
 * valley's left side, down it, along the foot and up to Bea's garden; each stop takes the spot on it nearest its own
 * share of the way whose figure meets nothing (and never goes back up the route past her last stop). She moves by a
 * transform, walking while she goes, and takes the stop's pose once there. Returns her box, for the folk to keep clear.
 */
let walkerAt: { stop: number; x: number; y: number; t: number } | null = null
let walkerTimer = 0
function placeWalker(layer: HTMLElement, st: DOMRect, blocks: DOMRect[]): DOMRect | null {
  let el = document.getElementById('valley-walker')
  if (!el) {
    el = document.createElement('span')
    el.id = 'valley-walker'
    el.className = 'valley-walker'
    layer.prepend(el)
  }
  const stop = Number(layer.dataset.walkStop ?? 0)
  const H = walkerHeight(st.width)
  const W = Math.round(H * 0.42)
  el.style.setProperty('--walk-h', `${H}px`)
  const spring = document.querySelector('.spring-house')?.getBoundingClientRect()
  // (the garden at its own size: the solve's beat scales it up from its corner for a moment, item 786)
  const gEl = document.querySelector<HTMLElement>('.bea-garden')
  // (she holds her place while the solve's vignette grows the garden and settles it back: mid-ease its box and its
  // computed scale disagree, and a placing then sent her back over the board; finish() places her again after it)
  if (walkerAt && !el.hidden && gEl && (gEl.hasAttribute('data-vignette') || gEl.getAnimations().some((a) => a instanceof CSSTransition && a.transitionProperty === 'scale')))
    return el.getBoundingClientRect()
  const gRaw = gEl?.getBoundingClientRect()
  const gs = gEl ? parseFloat(getComputedStyle(gEl).scale) || 1 : 1
  const garden = gRaw && gs !== 1 ? new DOMRect(gRaw.right - gRaw.width / gs, gRaw.bottom - gRaw.height / gs, gRaw.width / gs, gRaw.height / gs) : gRaw
  // Her line and the phone's dock (her portrait and line at the valley's foot) as well as the valley's things.
  // (and the HUD card over the stage's top right, which her phone route passes under)
  const more = [...document.querySelectorAll<Element>('.host, #host-face, .win-strip:not([hidden]), dialog[open], .hud, .progress-tag')]
    // (seen ones: after a solve the phone's dock stays laid out, faded away under the result)
    .filter((e) => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true)
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0)
  const EDGE = 10
  const left = st.left + EDGE + W / 2
  const foot = st.bottom - 6
  const start = spring?.width ? { x: Math.max(left, spring.left + spring.width / 2), y: Math.min(foot, spring.bottom + H + 4) } : { x: left, y: st.top + st.height * 0.3 }
  const end = garden?.width ? { x: Math.max(left, garden.left - W / 2 - 4), y: Math.min(foot, garden.bottom) } : { x: st.right - EDGE - W / 2, y: foot }
  const route = [start, { x: left, y: start.y }, { x: left, y: foot }, { x: end.x, y: foot }, end]
  const lens = route.slice(1).map((q, i) => Math.hypot(q.x - route[i]!.x, q.y - route[i]!.y))
  const total = lens.reduce((a, b) => a + b, 0) || 1
  // Her feet's points along the route, every 6 px, each with its share of the way.
  const pts: Array<{ x: number; y: number; t: number }> = []
  let run = 0
  lens.forEach((len, i) => {
    const a = route[i]!, b = route[i + 1]!
    for (let l = 0; l < len; l += 6) pts.push({ x: a.x + ((b.x - a.x) * l) / len, y: a.y + ((b.y - a.y) * l) / len, t: (run + l) / total })
    run += len
  })
  pts.push({ ...end, t: 1 })
  // (on a phone the board fills the valley's width and the dock its foot, which left her three places: so her route
  // also runs down the right margin under the HUD card to the garden's top, between the left side and the garden)
  if (st.width < 600 && garden?.width) {
    const tSide = (lens[0]! + lens[1]!) / total
    const rx = st.right - EDGE - W / 2
    const y0 = st.top + H, y1 = garden.top - 1
    for (let y = y0; y <= y1; y += 6) pts.push({ x: rx, y, t: tSide + ((1 - tSide) * (y - y0)) / Math.max(1, y1 - y0) })
  }
  // (and along the garden's top, over its fence: on a phone the dock takes the valley's foot beside it)
  if (garden?.width) for (let x = garden.left + W / 2; x <= garden.right - W / 2; x += 6) pts.push({ x, y: garden.top - 1, t: 1.04 })
  // (at the last stop she may step into the garden itself, in front of its beds, left of Bea and her sign)
  // (not now: the garden paints over the valley's folk, so in it she stood half hidden behind its raised bed and bean
  // poles, at D and on a phone alike; she waits at its fence)
  const inGarden = false as boolean
  if (inGarden) for (let x = garden!.left + W / 2 + 2; x <= garden!.left + garden!.width * 0.3; x += 6) pts.push({ x, y: garden!.bottom - 2, t: 1.08 })
  const boxOf = (q: { x: number; y: number }) => new DOMRect(q.x - W / 2, q.y - H, W, H)
  // Tiles by their own hexagons (a board's corners leave room its boxes don't), everything else by its box.
  const tilePolys = screenPolys(document.querySelectorAll<SVGPolygonElement>('#board polygon.tile'))
  const tileBoxes = new Set([...document.querySelectorAll<Element>('#board polygon.tile')].map((e) => e.getBoundingClientRect()).map((r) => `${r.left}|${r.top}`))
  const isGarden = (r: DOMRect) => !!gRaw && r.left === gRaw.left && r.top === gRaw.top
  const all = [...blocks.filter((r) => !tileBoxes.has(`${r.left}|${r.top}`) && !(inGarden && isGarden(r))), ...more]
  const clear = (q: { x: number; y: number }) => {
    const b = boxOf(q)
    if (b.left < st.left + 2 || b.right > st.right - 2 || b.top < st.top || b.bottom > st.bottom) return false
    // (her figure is the box's middle: a hand or the hem may brush a corner)
    const core = new DOMRect(b.left + W * 0.15, b.top + 2, W * 0.7, H - 4)
    if (all.some((r) => r.left < core.right && core.left < r.right && r.top < core.bottom && core.top < r.bottom)) return false
    // (sampled 3 px past her edges, so no tile's corner pokes into her)
    for (let yy = core.top - 3; yy <= core.bottom; yy += 3) for (let xx = core.left - 3; xx <= core.right + 3; xx += 3) if (inPolys(tilePolys, xx, yy)) return false
    return true
  }
  const want = WALK_STOPS[stop] ?? 0
  // The stops spread over the route's clear spots, not its length: on a phone the dock takes the valley's foot and
  // the board most of its side, and by length three stops fell in one gap. (A later stop never goes back along the
  // route; a new board or a smaller share starts her afresh.)
  const from = walkerAt && stop > walkerAt.stop ? walkerAt.t : 0
  // (thinned to places a step apart, so a long clear stretch doesn't take every stop)
  const open: typeof pts = []
  for (const q of pts.filter((p) => clear(p)).sort((a, b) => a.t - b.t)) {
    const last = open[open.length - 1]
    if (!last || Math.hypot(q.x - last.x, q.y - last.y) >= H * 0.6) open.push(q)
  }
  // (a later stop steps on to the next place at least, where there is one, so she moves at every stop she can)
  const next = walkerAt && stop > walkerAt.stop ? open.findIndex((q) => q.t > from + 0.001 && Math.hypot(q.x - st.left - walkerAt!.x, q.y - st.top - walkerAt!.y) > W) : 0
  const spot = open.length ? open[Math.min(open.length - 1, Math.max(Math.round(want * (open.length - 1)), next < 0 ? open.length - 1 : next))] : undefined
  if (!spot) {
    el.hidden = true
    walkerAt = null
    return null
  }
  el.hidden = false
  const x = Math.round(spot.x - st.left), y = Math.round(spot.y - st.top)
  const moved = !walkerAt || Math.hypot(walkerAt.x - x, walkerAt.y - y) > 2
  const newStop = !walkerAt || walkerAt.stop !== stop
  el.dataset.stop = String(stop)
  el.dataset.at = spot.t.toFixed(2)
  if (moved) {
    // Walking while she goes (not on her first placing, or a re-fit's small shift), the stop's pose once there.
    const walking = !!walkerAt && newStop && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const pose = WALK_POSES[stop] ?? 'clasped'
    const expression = stop >= 3 ? 'delighted' : 'smirk'
    clearTimeout(walkerTimer)
    if (walking) {
      el.dataset.walking = ''
      el.dataset.pose = 'walk'
      el.innerHTML = cathWalker('walk', expression)
      // (facing the way she walks)
      el.dataset.face = x < (walkerAt?.x ?? x) ? 'left' : 'right'
      walkerTimer = window.setTimeout(() => {
        delete el!.dataset.walking
        el!.dataset.pose = pose
        el!.innerHTML = cathWalker(pose, expression)
      }, 1300)
    } else if (newStop || !el.firstChild) {
      delete el.dataset.walking
      el.dataset.pose = pose
      el.innerHTML = cathWalker(pose, expression)
    }
    el.style.setProperty('--walk-x', `${x - W / 2}px`)
    el.style.setProperty('--walk-y', `${y - H}px`)
    el.style.setProperty('--walk-w', `${W}px`)
  }
  walkerAt = { stop, x, y, t: spot.t }
  return boxOf(spot)
}

// The board settles its size after the first layout (fonts, the phone's frame): re-place the keeps when it does.
if (typeof ResizeObserver !== 'undefined') {
  let raf = 0
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(() => {
      // Cath first (item 165 sizes her to the settled frame), then the keeps and the folk round her.
      placeValleyCath()
      placeValleyFolk()
    })
  })
  const watch = () => {
    const b = document.getElementById('board')
    if (b) ro.observe(b)
    const st = document.querySelector('.stage')
    if (st) ro.observe(st)
  }
  watch()
  // Plan item 488 follow-up: the garden's tag grows when its font arrives (no board resize follows), so it re-checks
  // its own clearance then.
  const sign = document.querySelector('.bea-garden .farm-sign')
  if (sign) new ResizeObserver(() => placeGardenSign()).observe(sign)
  // (plan item 786: and when the garden itself grows, as today's bed fills on a solve: the tag's top spot then rises
  // into Bea's, after the board's own re-fit has already placed it)
  const garden = document.querySelector('.bea-garden')
  if (garden) {
    let graf = 0
    new ResizeObserver(() => {
      cancelAnimationFrame(graf)
      graf = requestAnimationFrame(() => placeGardenSign())
    }).observe(garden)
  }
  void document.fonts?.ready.then(() => placeGardenSign())
}

// Plan item 165: on an upright phone Cath stands in the valley, as tall as the board leaves room for (140, 120, 100
// or 84 px), at the first spot from the frame's bottom-left whose figure meets no tile (each hexagon's own shape:
// a board's corners leave room its boxes don't), the garden, the spring house, a sign or a keep. Her line stays in
// the card above the valley, its tail down to her, and the card's portrait goes, so one Cath shows. No room: the
// portrait keeps the line, as before.
const PHONE_DOCK = true
function placePhoneCath(cath: HTMLElement): void {
  const app = document.querySelector<HTMLElement>('.app')
  const stage = document.querySelector<HTMLElement>('.stage')
  const phone = matchMedia('(max-width: 600px) and (orientation: portrait) and (min-height: 700px)').matches
  const none = () => {
    cath.hidden = true
    delete cath.dataset.cathFigure
    if (app?.dataset.valleySay === 'phone') delete app.dataset.valleySay
  }
  // Plan item 407: on an upright phone her portrait and line are a dock under the board (styles.css), off the field,
  // so the valley figure stands down there: one Cath, and no tile or bridge under her.
  if (!app || !stage || !phone || PHONE_DOCK) return none()
  const st = stage.getBoundingClientRect()
  if (!st.width) return none()
  const blocks = [...document.querySelectorAll<Element>('.bea-garden, .spring-house, .farm-sign, .valley-feature:not([hidden])')]
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0)
  const tilePolys = screenPolys(document.querySelectorAll<SVGPolygonElement>('#board polygon.tile'))
  const onTile = (x: number, y: number) => inPolys(tilePolys, x, y)
  for (const H of [140, 120, 100, 84]) {
    const W = Math.round(H * (2 / 3))
    for (let y = st.bottom - 4 - H; y >= st.top + st.height * 0.45; y -= 4)
      for (let x = st.left + 4; x + W <= st.left + st.width * 0.5; x += 4) {
        const r = { l: x + W * 0.2, t: y, r: x + W * 0.8, b: y + H }
        if (blocks.some((b) => b.left < r.r - 4 && r.l + 4 < b.right && b.top < r.b - 4 && r.t + 4 < b.bottom)) continue
        let hit = false
        // Her shape: shoulders to feet at the box's middle 70%, her head the middle 40% of its top third.
        for (let yy = r.t; yy <= r.b && !hit; yy += 6)
          for (let xx = r.l; xx <= r.r && !hit; xx += 6) {
            if (yy < r.t + H / 3 && (xx < x + W * 0.3 || xx > x + W * 0.7)) continue
            hit = onTile(xx, yy)
          }
        if (hit) continue
        cath.hidden = false
        cath.dataset.cathFigure = String(H)
        // Positions are in her containing block's frame, not the stage's.
        const base = (cath.offsetParent ?? stage).getBoundingClientRect()
        cath.style.setProperty('--fig-x', `${Math.round(x - base.left)}px`)
        cath.style.setProperty('--fig-y', `${Math.round(y - base.top)}px`)
        cath.style.setProperty('--fig-h', `${H}px`)
        app.dataset.valleySay = 'phone'
        return
      }
  }
  none()
}

/** Plan item 488 follow-up (E2E red 2026-11-18): Bea's garden is pinned to the valley's corner, and a wide daily's
 *  board reaches under it (the 18 Nov phone board ran a tile's channel under its name tag). The tag moves to the
 *  foot of the garden (under the fence) when it meets a tile. */
function placeGardenSign(): void {
  const garden = document.querySelector<HTMLElement>('.bea-garden')
  const sign = garden?.querySelector<HTMLElement>('.farm-sign')
  if (!garden || !sign) return
  delete garden.dataset.signUnder
  delete garden.dataset.tight
  garden.style.removeProperty('--gw')
  for (const b of garden.querySelectorAll<HTMLElement>('[data-tuck], [data-back]')) {
    delete b.dataset.tuck
    delete b.dataset.back
    b.style.removeProperty('--k')
  }
  const polys = screenPolys(document.querySelectorAll<SVGPolygonElement>('#board polygon.tile'))
  // Plan item 661: a wide daily's board can reach into the garden's corner (the 22 Nov phone board ran its last
  // hexes over the older beds and the fence). The garden then keeps to the clear strip right of the tiles: today's
  // bed and Bea stay at full size at its right end, the older beds that no longer fit tuck away on the left.
  // Plan item 801: measured at its own size. On a phone the solve's beat scales the garden up 2.1x from its corner
  // (item 786), and a measure taken then (or as it settles back) read the board's lower half as 'in the garden': the
  // cap below shrank the solved board from 410 px tall to 244 and the result opened on a board a third of the screen.
  const s = parseFloat(getComputedStyle(garden).scale) || 1
  const raw = garden.getBoundingClientRect()
  const g = s === 1 ? raw : new DOMRect(raw.right - raw.width / s, raw.bottom - raw.height / s, raw.width / s, raw.height / s)
  // (plan item 786: its untucked width, for the result's postcard, which must leave room for the garden it widens to)
  garden.dataset.fullW = String(Math.round(g.width))
  if (g.width) {
    let clear = g.left
    for (let y = g.top + 2; y <= g.bottom - 2; y += 3)
      for (let x = g.right - 2; x >= g.left; x -= 2)
        if (inPolys(polys, x, y)) {
          clear = Math.max(clear, x)
          break
        }
    const zoom = g.width / garden.offsetWidth || 1
    const w = Math.floor((g.right - clear - 6) / zoom)
    if (clear > g.left && w >= 72) {
      garden.dataset.tight = ''
      garden.style.setProperty('--gw', `${w}px`)
      // The beds keep their size; the days ahead tuck away first, then the oldest, never today's.
      const row = garden.querySelector<HTMLElement>('.bea-crops')
      const beds = [...(row?.querySelectorAll<HTMLElement>(':scope > i') ?? [])]
      const order = [...beds.filter((b) => b.classList.contains('bed-ahead')).reverse(), ...beds.filter((b) => !b.classList.contains('bed-ahead') && !b.classList.contains('is-today'))]
      // Plan item 896: a solved day's bed that doesn't fit the row stands in a back row of smaller beds behind it
      // (up to four, newest on the right), so the garden still shows a plant per day solved; a bare one tucks away.
      let back = 0
      for (const b of order) {
        // (laid out from the right, a row too full spills off its left edge, which scrollWidth doesn't count)
        const first = beds.find((x) => x.dataset.tuck === undefined && x.dataset.back === undefined)
        if (!row || !first || first.getBoundingClientRect().left >= row.getBoundingClientRect().left - 1) break
        if (b.classList.contains('bed-solved') && back < 4) b.dataset.back = String(back++)
        else b.dataset.tuck = ''
      }
      // (numbered from the right: the newest back bed stands behind the front row's right end)
      const backs = beds.filter((x) => x.dataset.back !== undefined).reverse()
      backs.forEach((x, k) => x.style.setProperty('--k', String(k)))
    }
  }
  const meets = (): boolean => {
    const r = sign.getBoundingClientRect()
    if (!r.width) return false
    for (let y = r.top + 2; y <= r.bottom - 2; y += 4) for (let x = r.left + 2; x <= r.right - 2; x += 4) if (inPolys(polys, x, y)) return true
    // Plan item 786: once she has run out after a solve, Bea stands at the fence under the tag's top spot (574-604 vs
    // the tag's 568-588 at 390x844). The tag used to go under only by meeting a tile, so when the result's stage re-fit
    // stepped the board up off the garden the tag went back over her head: it goes under for Bea too.
    const bea = garden.querySelector<HTMLElement>('.bea-runner')?.getBoundingClientRect()
    return !!bea?.width && r.left < bea.right && r.right > bea.left && r.top < bea.bottom && r.bottom > bea.top
  }
  if (meets()) {
    garden.dataset.signUnder = ''
    // Plan item 854: under the fence it can still cross her legs and shadow (at D she stands mid-fence, 1254-1362 of a
    // 214 px garden, no tag-wide gap either side): it then hangs off the garden's left foot, if no tile is there.
    if (meets()) {
      garden.dataset.signUnder = 'bea'
      const r = sign.getBoundingClientRect()
      let tile = false
      for (let y = r.top + 2; y <= r.bottom - 2 && !tile; y += 4) for (let x = r.left + 2; x <= r.right - 2; x += 4) if (inPolys(polys, x, y)) tile = true
      if (tile || r.left < 0) garden.dataset.signUnder = ''
    }
    // Plan item 914: Bea stands 120 px+ after a solve (70 on a phone); where the tag still meets her in every place it
    // can go, it steps aside while she stands there (she is the garden's label then), and is back on the next day.
    if (meets() && garden.querySelector('.bea-runner')) garden.dataset.signUnder = 'off'
  }
  // (E2E red on 142941cc: the 23 Nov phone board spans the screen and its last row reaches 47 px down into the garden,
  // with no strip beside it wide enough for item 661. On an upright phone the board then gives up that height, so
  // its last row ends over the garden, not in it; it re-fits next frame and this runs again until clear.)
  if (garden.dataset.tight === undefined && matchMedia('(max-width: 600px) and (orientation: portrait) and (min-height: 700px)').matches) {
    const board = document.getElementById('board')
    let deepest = -1
    for (let y = g.top + 2; y <= g.bottom - 2; y += 3) for (let x = g.left + 2; x <= g.right - 2; x += 3) if (inPolys(polys, x, y)) deepest = Math.max(deepest, y)
    // (a cap on its drawn height, not a cut from 100%: its frame's height settles while the fonts load, so a cut
    // could land with no effect and be added again: 17 Nov's board took 64 px in most loads and 125-195 in some)
    if (board && deepest >= 0) {
      const cap = Math.floor(board.getBoundingClientRect().height - (deepest - g.top) - 6)
      board.dataset.gardenMax = String(cap)
      board.style.setProperty('--garden-max', `${cap}px`)
      requestAnimationFrame(() => placeValleyCath())
    }
  }
  // Plan item 630's hero plant: 40 px+ whatever size the beds come to (a tight or wide daily's 20 px beds grew it to
  // 34 px at the 1.7 scale: E2E red on d01f1ba3); styles.css takes the larger of its scale and this floor.
  const bed = garden.querySelector<HTMLElement>('.bea-crops > i')
  if (bed?.offsetWidth) garden.style.setProperty('--hero-min', (42 / bed.offsetWidth).toFixed(3))
}

function placeValleyCath(): void {
  setGrain()
  placeWeekValley()
  placeGardenSign()
  const cath = document.getElementById('valley-cath')
  if (!cath) return
  // Plan item 122: one Cath. On a phone the portrait beside her line is the one (its face follows the water the
  // same way); the corner bust in the valley goes, since no bubble spot fits by it on a phone board.
  if (!matchMedia('(min-width: 1100px) and (min-height: 640px)').matches) {
    // Plan item 458: in the lesson the phone dock's half figure points up at the board (host.ts), and a layout that
    // crossed into or out of the upright phone redraws her framing.
    host.aim(null, document.body.classList.contains('in-lesson'))
    host.frame()
    delete document.querySelector<HTMLElement>('.app')?.dataset.valleyCath
    placePhoneCath(cath)
    placeValleySay()
    return
  }
  cath.hidden = false
  // Plan item 694: where the rail's foot has the room she hosts from there at half length, out of the valley.
  if (placeRailCath(cath)) return
  // Plan item 430: full length on the bank at D (the layout may have just crossed from the phone's half figure).
  host.frame()
  // Plan item 268: she stands as large as the valley's corner allows (her face 60 px at 300 px tall), down to the old
  // 128 px; the tiles are measured once as screen outlines, and her shape (head narrower than her shoulders) tested.
  const tilePolys = screenPolys(document.querySelectorAll<SVGPolygonElement>('#board polygon.tile'))
  const meets = (r: DOMRect) => {
    for (let y = r.top + 8; y < r.bottom - 8; y += 8)
      for (let x = r.left + r.width * 0.18; x < r.right - r.width * 0.18; x += 8) {
        if (y < r.top + r.height * 0.3 && (x < r.left + r.width * 0.32 || x > r.right - r.width * 0.32)) continue
        if (inPolys(tilePolys, x, y)) return true
      }
    return false
  }
  // ...and her line still finds a spot beside her (a bigger figure that sent it back to the rail pushed the page into
  // a scroll at D): the largest size that clears the tiles and keeps her bubble, else the largest that clears them.
  const app = document.querySelector<HTMLElement>('.app')
  // (Plan item 430: the full-length figure is 2.4x as tall as it is wide, so its widths are narrower: 360 to 230 px tall.)
  const sizes = cath.dataset.framing === 'full' ? [150, 140, 130, 120, 112, 104, 96] : [200, 184, 168, 152, 140, 128]
  let fits: number | null = null
  for (const w of sizes) {
    cath.style.setProperty('--cath-w', `${w}px`)
    const r = cath.getBoundingClientRect()
    if (!r.width) return
    if (meets(r)) continue
    // each try measured as the valley stands with her line in it (a previous try's fallback to the rail grows the
    // page and moves the stage)
    if (app && app.dataset.valleySay === 'side') app.dataset.valleySay = ''
    cath.hidden = false
    aimValleyCath(cath)
    placeValleySay()
    if (app?.dataset.valleySay !== 'side') {
      fits = w
      break
    }
  }
  // none keeps her line beside her: the old size (8.6vw, 104-128 px), hidden only if that meets a tile
  if (fits === null) {
    cath.style.removeProperty('--cath-w')
    if (app && app.dataset.valleySay === 'side') app.dataset.valleySay = ''
  } else cath.style.setProperty('--cath-w', `${fits}px`)
  const r0 = cath.getBoundingClientRect()
  cath.dataset.cathW = String(Math.round(r0.width))
  cath.hidden = fits === null && meets(r0)
  // E2E red 2026-11-20: a board that leaves her no spot at all hides her, and her line keeps its portrait in the rail,
  // which on a short desktop scrolled the page 116 px; the rail's calendar steps aside then too (styles.css).
  if (app) {
    if (cath.hidden) app.dataset.valleyCath = 'none'
    else delete app.dataset.valleyCath
  }
  aimValleyCath(cath)
  placeValleySay()
  // Plan item 679: the postcard keeps clear of her as she settles (the open result shrinks the stage, and she moves)
  if (document.getElementById('win-strip')?.hidden === false) placeStrip()
}

/** Plan item 694: at D Cath hosts from the rail's foot, at half length and 300 px+ tall (her face about 75 px), under
 *  the almanac page: her bubble to the left of her face, Bea's drawing pinned under it, the tap hint at the foot
 *  beside her. The valley figure and her bubble move into the rail's host box; where the foot lacks the room (a short
 *  desktop, the month open, the result docked in the rail, the lesson) they go back to the valley as before. */
// (plan item 998: 250 -> 240, as the rail's labels went to 14 px and took 2-3 px of her room at 1440x900; she still stands
// 267 px+, room / 0.9)
const RAIL_CATH_MIN = 240
function placeRailCath(cath: HTMLElement): boolean {
  const app = document.querySelector<HTMLElement>('.app')
  const rail = document.getElementById('rail')
  const box = document.getElementById('rail-host')
  const say = document.getElementById('valley-say')
  const deco = document.querySelector<HTMLElement>('.farm-deco')
  if (!app || !rail || !box || !say || !deco) return false
  const r = rail.getBoundingClientRect()
  // (plan item 819: a result top-docked over the almanac leaves the rail's foot to her)
  const docked = document.querySelector('.has-win-strip:not(.has-postcard):not(.has-onboard)') !== null && !document.querySelector('.win-strip[data-dock-top]:not([hidden])')
  // (plan item 840: with her in the rail the how-to line moves up onto the page above the almanac, so the rail stands
  // that much lower; measure the room with the line where it will be)
  const was = app.dataset.railCath !== undefined
  if (!was && !document.body.classList.contains('in-lesson')) app.dataset.railCath = ''
  const room = Math.floor(innerHeight - rail.getBoundingClientRect().bottom - 12)
  if (!was) delete app.dataset.railCath
  if (document.body.classList.contains('in-lesson') || !r.height || docked || room < RAIL_CATH_MIN) {
    if (app.dataset.railCath !== undefined) {
      delete app.dataset.railCath
      box.hidden = true
      cath.style.removeProperty('--rc-h')
      cath.style.removeProperty('--rc-top')
      app.removeAttribute('data-rail-say-top')
      deco.prepend(cath)
      deco.append(say)
      say.hidden = true
      sayKey = ''
    }
    return false
  }
  if (cath.parentElement !== box) {
    box.append(cath, say)
    sayKey = ''
  }
  box.hidden = false
  app.dataset.railCath = ''
  host.aim(null)
  host.frame()
  // Her waist cut sits just under the window's foot, so she leans in from below the page.
  const h = Math.min(Math.round(room / 0.9), 400)
  rail.style.setProperty('--rc-room', `${room}px`)
  cath.style.setProperty('--rc-h', `${h}px`)
  cath.dataset.cathW = String(Math.round((h * 2) / 3))
  delete app.dataset.valleyCath
  placeRailSay()
  return true
}

/** Plan item 694: her line in the rail, a bubble left of her face with its tail to her cheek. */
function placeRailSay(): void {
  const app = document.querySelector<HTMLElement>('.app')
  const cath = document.getElementById('valley-cath')
  const say = document.getElementById('valley-say')
  const box = document.getElementById('rail-host')
  const rail = document.getElementById('rail')
  const text = document.getElementById('host-line')?.textContent ?? ''
  if (!app || !cath || !say || !box || !rail) return
  cath.style.setProperty('--rc-top', '0px')
  app.removeAttribute('data-rail-say-top')
  if (!text) {
    say.hidden = true
    return
  }
  const b = box.getBoundingClientRect()
  const fig = cath.getBoundingClientRect()
  // (In the half framing (viewBox 40 20 320 480) her face spans about 0.3-0.7 of the width, 0.14-0.42 of the height.)
  const face = { left: fig.left + fig.width * 0.3, top: fig.top + fig.height * 0.14, bottom: fig.top + fig.height * 0.42 }
  say.textContent = text
  say.hidden = false
  let w = Math.max(140, Math.round(face.left - b.left - 14))
  say.style.setProperty('--say-w', `${w}px`)
  say.style.setProperty('--say-l', '0px')
  say.style.setProperty('--say-t', '4px')
  let sh = say.offsetHeight
  // Plan item 779: beside her face the bubble is about 170 px wide, so a long line wrapped a word or two a line
  // (six lines at 1440x900). Past four lines it spans the rail above her instead, and she stands that much lower,
  // still showing head and shoulders, the tail running down to her face.
  const lineH = parseFloat(getComputedStyle(say).lineHeight) || 19.5
  let drop = 0
  if (sh > lineH * 4 + 24) {
    const wTop = Math.round(b.width - 8)
    say.style.setProperty('--say-w', `${wTop}px`)
    const shTop = say.offsetHeight
    const top = shTop + 14
    if (b.height - top >= fig.height * 0.52) {
      w = wTop
      sh = shTop
      drop = top
    } else say.style.setProperty('--say-w', `${w}px`)
  }
  cath.style.setProperty('--rc-top', `${drop}px`)
  app.toggleAttribute('data-rail-say-top', drop > 0)
  if (drop) {
    const fx = face.left + fig.width * 0.1 - b.left
    const ax = Math.min(Math.max(fx, 24), w - 24)
    const ay = 4 + sh - 2
    const ey = face.top + drop - b.top - 4
    const len = Math.max(Math.hypot(fx - ax, ey - ay), 12)
    say.style.setProperty('--tail-x', `${ax}px`)
    say.style.setProperty('--tail-y', `${sh - 2}px`)
    say.style.setProperty('--tail-len', `${len}px`)
    say.style.setProperty('--tail-a', `${Math.atan2(ey - ay, fx - ax)}rad`)
    app.dataset.valleySay = ''
    // Bea's drawing goes under the bubble, left of her.
    rail.style.setProperty('--rc-doodle-top', `${4 + sh + 16}px`)
    rail.style.setProperty('--rc-doodle-w', `${Math.max(120, Math.min(Math.round(face.left - b.left - 30), 190))}px`)
    app.style.setProperty('--rc-fig-left', `${Math.round(fig.left - b.left)}px`)
    return
  }
  const fy = (face.top + face.bottom) / 2 - b.top
  const ty = Math.min(Math.max(fy - 4, 18), sh - 18)
  const len = Math.max(face.left - b.left - w + 6, 12)
  say.style.setProperty('--tail-x', `${w - 2}px`)
  say.style.setProperty('--tail-y', `${ty}px`)
  say.style.setProperty('--tail-len', `${len}px`)
  say.style.setProperty('--tail-a', `${Math.atan2(fy - ty, len) || 0}rad`)
  app.dataset.valleySay = ''
  // Bea's drawing pinned under her line, and the tap hint at the foot beside her.
  rail.style.setProperty('--rc-doodle-top', `${4 + sh + 16}px`)
  rail.style.setProperty('--rc-doodle-w', `${Math.max(120, Math.min(w - 10, 190))}px`)
  app.style.setProperty('--rc-fig-left', `${Math.round(fig.left - b.left)}px`)
}

/** Plan item 122: her pointing arm aims at the glowing tile: the lesson's target or a tip's pulse, else the
 *  spring. In the lesson she points at it all along; in a daily only once the water is flowing (item 70). */
function aimValleyCath(cath: HTMLElement): void {
  const svg = cath.querySelector('svg')
  const m = svg?.getScreenCTM()
  const target = document.querySelector('.tiles > g.cell.lesson-target, .tiles > g.cell.tip') ?? document.querySelector('.tiles > g.cell.spring')
  if (cath.hidden || !m || !target || !matchMedia('(min-width: 1100px) and (min-height: 640px)').matches) {
    host.aim(null)
    return
  }
  const shoulder = new DOMPoint(266, 300).matrixTransform(m)
  const t = target.getBoundingClientRect()
  const deg = (Math.atan2(t.top + t.height / 2 - shoulder.y, t.left + t.width / 2 - shoulder.x) * 180) / Math.PI
  host.aim(deg, document.body.classList.contains('in-lesson'))
}

/** Plan item 122: one Cath. Where the valley figure stands at full length (D), her line is a bubble near her
 *  head with a tail to her face, and the side portrait goes. It searches the valley within 56 px of her face at a
 *  few widths, preferring above her head, for a spot that meets no tile; if none fits, the portrait keeps the
 *  line and the figure steps out of view, so there is still only one of her. */
let sayKey = ''
/** How often each lesson line found no room beside her on a phone (a few tries, while the board settles). */
const phoneSayMiss = new Map<string, number>()
function placeValleySay(): void {
  const app = document.querySelector<HTMLElement>('.app')
  const cath = document.getElementById('valley-cath')
  const say = document.getElementById('valley-say')
  const stage = document.querySelector<HTMLElement>('.stage')
  const text = document.getElementById('host-line')?.textContent ?? ''
  if (!app || !cath || !say || !stage) return
  if (app.dataset.railCath !== undefined) return placeRailSay()
  const off = () => {
    say.hidden = true
    // The phone's standing figure (item 165) keeps its own flag.
    if (app.dataset.valleySay !== 'phone') delete app.dataset.valleySay
    delete app.dataset.phoneSay
    sayKey = ''
  }
  // Plan item 170: in the lesson on an upright phone her line leaves the card above the valley for a bubble beside
  // her standing figure (it read 400 px above her). A line that finds no room keeps the card; after three misses
  // (the board settling) it stops trying, so the layout can't swing between the two.
  const phoneLesson =
    document.body.classList.contains('in-lesson') && app.dataset.valleySay === 'phone' && !cath.hidden && !!cath.dataset.cathFigure && (phoneSayMiss.get(text) ?? 0) < 3
  // Otherwise only the full-length figure at D speaks.
  if (!text || !(phoneLesson || matchMedia('(min-width: 1100px) and (min-height: 640px)').matches)) return off()
  // She steps back into view to try (placeValleyCath hid her if a tile reaches into her corner).
  if (cath.hidden) return off()
  const fig = cath.getBoundingClientRect()
  if (fig.height < (phoneLesson ? 84 : 140)) return off()
  const st = stage.getBoundingClientRect()
  // The search is costly, so it runs only when her line or the layout changes, not on every tap.
  const board = document.getElementById('board')?.getBoundingClientRect()
  // A solve's result strip is in the way too (her solve line sat under it, 2026-11-20).
  const stripEl = document.querySelector<HTMLElement>('.win-strip')
  const strip = stripEl && !stripEl.closest('[hidden]') ? stripEl.getBoundingClientRect() : null
  const key = [text, fig.left, fig.top, fig.height, st.width, st.height, board?.left, board?.top, board?.width, puzzle.seed, strip?.top, strip?.left].join('|')
  if (key === sayKey && app.dataset.valleySay !== undefined) return
  sayKey = key
  // (Plan item 430: in the full-length framing her face is the top quarter of the box.)
  const full = cath.dataset.framing === 'full'
  const face = { left: fig.left + fig.width * 0.3, right: fig.left + fig.width * 0.7, top: fig.top + fig.height * (full ? 0.04 : 0.1), bottom: fig.top + fig.height * (full ? 0.25 : 0.42) }
  const fx = (face.left + face.right) / 2
  const fy = (face.top + face.bottom) / 2
  // Each tile's hexagon in screen space (its bounding box would rule out the empty corners beside her head).
  const tiles = [...document.querySelectorAll<SVGPolygonElement>('#board polygon.tile')].flatMap((t) => {
    const m = t.getScreenCTM()
    if (!m) return []
    const pts = [...t.points].map((pt) => new DOMPoint(pt.x, pt.y).matrixTransform(m))
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y)
    return [{ pts, l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) }]
  })
  const inside = (x: number, y: number, poly: DOMPoint[]) => {
    let hit = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i]!, b = poly[j]!
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit
    }
    return hit
  }
  const pad = 6
  const meets = (l: number, t: number, w: number, h: number) =>
    (!!strip && strip.width > 0 && strip.left < l + w + pad && l - pad < strip.right && strip.top < t + h + pad && t - pad < strip.bottom) ||
    tiles.some(({ pts, ...b }) => {
      if (b.l > l + w + pad || b.r < l - pad || b.t > t + h + pad || b.b < t - pad) return false
      if (pts.some((q) => q.x > l - pad && q.x < l + w + pad && q.y > t - pad && q.y < t + h + pad)) return true
      for (let x = l - pad; x <= l + w + pad; x += 6) if (inside(x, t - pad, pts) || inside(x, t + h + pad, pts)) return true
      for (let y = t - pad; y <= t + h + pad; y += 6) if (inside(l - pad, y, pts) || inside(l + w + pad, y, pts)) return true
      return false
    })
  say.textContent = text
  say.hidden = false
  if (phoneLesson) app.dataset.phoneSay = ''
  else app.dataset.valleySay = ''
  let best: { l: number; t: number; w: number; score: number } | null = null
  for (const w of [300, 260, 230, 200, 180, 160, 140]) {
    say.style.setProperty('--say-w', `${w}px`)
    const h = say.offsetHeight
    for (let l = Math.max(st.left + 10, face.left - w - 60); l <= Math.min(st.right - 10 - w, face.right + 60); l += 10) {
      for (let t = Math.max(st.top + 10, face.top - h - 60); t <= Math.min(st.bottom - 10 - h, face.bottom + 40); t += 10) {
        // Never on her own figure, and its nearest edge within 56 px of her face.
        if (l < fig.right - 6 && fig.left + 6 < l + w && t < fig.bottom && fig.top + 4 < t + h) continue
        const gx = Math.max(face.left - (l + w), l - face.right, 0)
        const gy = Math.max(face.top - (t + h), t - face.bottom, 0)
        const gap = Math.hypot(gx, gy)
        if (gap > 56) continue
        // Prefer above her head, close, and wide (fewer lines).
        const score = gap + (t + h <= fig.top + 8 ? 0 : 30) - w * 0.08
        if (best && score >= best.score) continue
        if (meets(l, t, w, h)) continue
        best = { l, t, w, score }
      }
    }
  }
  if (!best && phoneLesson) {
    // Only a miss after it fit counts (the valley grew when the card went): misses while the board settles don't.
    if (app.dataset.phoneSay !== undefined) phoneSayMiss.set(text, (phoneSayMiss.get(text) ?? 0) + 1)
    return off()
  }
  if (!best) {
    // No room beside her on this board: the line stays in the sidebar, beside the valley, with its tail toward
    // her and without the portrait, so the page still shows one Cath.
    say.hidden = true
    app.dataset.valleySay = 'side'
    return
  }
  say.style.setProperty('--say-w', `${best.w}px`)
  const h = say.offsetHeight
  const box = (say.offsetParent ?? stage).getBoundingClientRect()
  say.style.setProperty('--say-l', `${best.l - box.left}px`)
  say.style.setProperty('--say-t', `${best.t - box.top}px`)
  // The tail runs from inside the bubble, nearest her face, to just short of her face box.
  let ax = Math.min(Math.max(fx, best.l + 20), best.l + best.w - 20)
  let ay = Math.min(Math.max(fy, best.t + 18), best.t + h - 18)
  const gx = Math.max(face.left - (best.l + best.w), best.l - face.right, 0)
  const gy = Math.max(face.top - (best.t + h), best.t - face.bottom, 0)
  if (gx > gy) ax = fx < best.l ? best.l + 2 : best.l + best.w - 2
  else ay = fy < best.t ? best.t + 2 : best.t + h - 2
  const ex = Math.min(Math.max(ax, face.left - 4), face.right + 4)
  const ey = Math.min(Math.max(ay, face.top - 4), face.bottom + 4)
  const len = Math.max(Math.hypot(ex - ax, ey - ay), 12)
  say.style.setProperty('--tail-x', `${ax - best.l}px`)
  say.style.setProperty('--tail-y', `${ay - best.t}px`)
  say.style.setProperty('--tail-len', `${len}px`)
  say.style.setProperty('--tail-a', `${Math.atan2(ey - ay, ex - ax)}rad`)
  if (!phoneLesson) app.dataset.valleySay = ''
}

/** Plan item 68: on a solve Bea runs out to her garden with her watering can. */
function beaRunsOut(): void {
  const garden = document.querySelector<HTMLElement>('.bea-garden')
  if (!garden || garden.querySelector('.bea-runner')) return
  // Plan item 106: today's bed pops its sprout as the water arrives (once, on the solve itself).
  garden.dataset.pop = ''
  window.setTimeout(() => delete garden.dataset.pop, 2600)
  // Plan item 623: the rail's bed grows today's plant in with it.
  const rail = document.querySelector<HTMLElement>('.rail-garden')
  if (rail) {
    rail.dataset.pop = ''
    window.setTimeout(() => delete rail.dataset.pop, 2600)
  }
  const bea = document.createElement('span')
  bea.className = 'bea-runner'
  bea.setAttribute('aria-hidden', 'true')
  bea.innerHTML = beaWateringSvg()
  garden.append(bea)
  // (plan item 786: where she stops decides the tag's place; her run is a CSS animation, so measure once it ends)
  bea.addEventListener('animationend', (e) => {
    if (e.target === bea) placeGardenSign()
  })
  requestAnimationFrame(() => placeGardenSign())
}

// ---- clock ------------------------------------------------------------------------------------------

function elapsed(): number {
  return game.elapsedMs + (startedAt ? performance.now() - startedAt : 0)
}

function resumeClock(): void {
  if (startedAt || game.solved || document.hidden) return
  startedAt = performance.now()
}

function pauseClock(): void {
  if (!startedAt || !game) return
  game.elapsedMs = elapsed()
  startedAt = 0
  save(data)
}

function checkDailyRollover(): void {
  const now = utcDateString(new Date())
  if (now !== today) {
    today = now
    playDay = now
    document.documentElement.dataset.season = seasonOf(today)
    if (mode === 'daily') openGame()
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseClock()
  else if (game && game.taps > 0) resumeClock()
  // A tab left open past midnight moves on to the new daily when it comes back.
  if (!document.hidden) checkDailyRollover()
})

window.setInterval(() => {
  if (startedAt) ui.hudTime.textContent = formatTime(elapsed())
}, 250)

// A tab left open and visible (never backgrounded) across UTC midnight also needs to roll over,
// since visibilitychange alone never fires in that case. A coarse interval is enough for this.
window.setInterval(() => {
  if (!document.hidden) checkDailyRollover()
}, 30_000)

// ---- rendering --------------------------------------------------------------------------------------

/** Plan item 567: which valley plots each field tile waters, measured once per layout (screen-space centroids): a field
 *  owns its two nearest plots, and every plot follows its own nearest field. */
let valleyMap: { key: string; plots: Array<{ el: SVGPolygonElement; fields: number[] }> } | null = null
let valleyWet: ReadonlySet<number> = new Set()
let valleyFrame = 0
function scheduleValleyWet(wet: ReadonlySet<number>): void {
  valleyWet = new Set(wet)
  if (!valleyFrame) valleyFrame = requestAnimationFrame(() => {
    valleyFrame = 0
    applyValleyWet()
  })
}
function applyValleyWet(): void {
  const paint = document.getElementById('valley-paint')
  const cellEls = [...ui.board.querySelectorAll<SVGGElement>('g.cell')]
  if (!paint || cellEls.length !== puzzle.cells.length) return
  const br = ui.board.getBoundingClientRect()
  const pr = paint.getBoundingClientRect()
  const key = [puzzle.seed, cellEls.length, br.left, br.top, br.width, pr.left, pr.top, pr.width, pr.height].join('|')
  if (valleyMap?.key !== key || !valleyMap.plots[0]?.el.isConnected) {
    const fields = puzzle.cells.flatMap((c, i) => {
      if (c.kind !== 'field') return []
      const r = cellEls[i]!.getBoundingClientRect()
      return r.width > 0 ? [{ i, x: r.left + r.width / 2, y: r.top + r.height / 2 }] : []
    })
    const plots = [...paint.querySelectorAll<SVGPolygonElement>('.vl-f')].map((el) => {
      const r = el.getBoundingClientRect()
      return { el, x: r.left + r.width / 2, y: r.top + r.height / 2, fields: [] as number[] }
    })
    const d2 = (a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
    for (const f of fields) for (const p of [...plots].sort((a, b) => d2(a, f) - d2(b, f)).slice(0, 2)) p.fields.push(f.i)
    for (const p of plots) {
      let best = -1
      let bestD = Infinity
      for (const f of fields) if (d2(f, p) < bestD) [bestD, best] = [d2(f, p), f.i]
      if (best >= 0 && !p.fields.includes(best)) p.fields.push(best)
    }
    valleyMap = { key, plots: plots.map(({ el, fields }) => ({ el, fields })) }
  }
  for (const p of valleyMap.plots) {
    const wet = p.fields.some((i) => valleyWet.has(i))
    p.el.toggleAttribute('data-wet', wet)
    // Plan item 567 slice 2: three sprouts in the plot come up one after another as it greens (styles.css staggers
    // them; made once per plot, in the plot's own SVG units, so they sit in it however the valley scales).
    let sp = p.el.nextElementSibling
    if (!sp?.classList.contains('vl-sprouts') && wet) {
      const b = p.el.getBBox()
      const k = Math.min(b.width, b.height) * 0.07
      if (k > 0) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
        g.setAttribute('class', 'vl-sprouts')
        g.setAttribute('aria-hidden', 'true')
        g.innerHTML = [[0.32, 0.58], [0.52, 0.44], [0.7, 0.62]]
          .map(([fx, fy], j) => {
            const x = b.x + b.width * fx!
            const y = b.y + b.height * fy!
            return `<path class="vl-sprout vl-sprout-${j}" d="M${x} ${y}v${-k}m0 ${k * 0.4}c${-k * 0.5} 0 ${-k * 0.7} ${-k * 0.3} ${-k * 0.7} ${-k * 0.6}c${k * 0.5} 0 ${k * 0.7} ${k * 0.3} ${k * 0.7} ${k * 0.6}m0 ${-k * 0.25}c${k * 0.45} 0 ${k * 0.6} ${-k * 0.3} ${k * 0.6} ${-k * 0.55}c${-k * 0.45} 0 ${-k * 0.6} ${k * 0.3} ${-k * 0.6} ${k * 0.55}" stroke-width="${Math.max(0.6, k * 0.12)}"/>`
          })
          .join('')
        p.el.after(g)
        sp = g
      }
    }
    if (sp?.classList.contains('vl-sprouts')) sp.toggleAttribute('data-wet', wet)
  }
}

function render(): void {
  const isDaily = mode === 'daily'
  ui.tabDaily.setAttribute('aria-selected', String(isDaily))
  const isOrchard = mode === 'orchard'
  ui.tabPractice.setAttribute('aria-selected', String(mode === 'practice'))
  ui.tabOrchard.setAttribute('aria-selected', String(isOrchard))
  $<HTMLButtonElement>('tab-weekly').setAttribute('aria-selected', String(mode === 'sunday'))
  document.body.dataset.mode = mode
  ui.btnBoard.hidden = mode !== 'practice'
  $<HTMLButtonElement>('btn-climb-skip').hidden = mode !== 'climb'
  const sizeName = `${size[0]!.toUpperCase()}${size.slice(1)}`
  $<HTMLSpanElement>('board-chip-label').textContent = sizeName
  ui.btnBoard.setAttribute('aria-label', `Board options: ${sizeName} board`)
  if (mode !== 'practice' && ui.boardSheet.open) ui.boardSheet.close()
  renderPicks()
  ui.levels.hidden = !isOrchard
  if (isOrchard) renderLevels()
  ui.sizes.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.size === size))
  })
  ui.hudTitle.textContent = isDaily
    ? `Daily #${dailyNumber(playDay)} · ${formatDay(playDay)}${arcLabel(playDay) ? ` · ${arcLabel(playDay)}` : ''}`
    : isOrchard
    ? `Orchard ${level} · ${orchardName(level)}`
    : mode === 'sunday'
    ? `The big valley · week of ${formatDay(sundayOf(today))}`
    : mode === 'climb'
    ? `First fields · ${climbAt + 1} of ${CLIMB.length}`
    : `Practice · ${size[0]!.toUpperCase()}${size.slice(1)}`
  const skySlot = document.getElementById('hud-sky')
  if (skySlot) {
    const art = skyArt(boardSky(puzzle.seed))
    if (skySlot.dataset.art !== art) {
      skySlot.innerHTML = art
      skySlot.dataset.art = art
      // Plan item 158: the almanac page carries the day's weather as a picture, with its words under it.
      const page = document.getElementById('al-sky-art')
      // Cropped to fill the page's frame (the HUD's art is a wider strip).
      if (page) page.innerHTML = art.replace(/sk-g/g, 'sk-g-al').replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')
      const words = document.getElementById('al-sky-label')
      if (words) words.textContent = boardSky(puzzle.seed).label
      // Plan item 750: and the phone's almanac strip carries the same sky, its words as its name.
      const pal = document.getElementById('pal-sky')
      if (pal) {
        pal.innerHTML = art.replace(/sk-g/g, 'sk-g-pal').replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')
        pal.title = boardSky(puzzle.seed).label
      }
      // Plan item 941: and the phone's almanac card, at its full width.
      const pc = document.getElementById('pc-sky-art')
      if (pc) pc.innerHTML = art.replace(/sk-g/g, 'sk-g-pc').replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')
      const pcWords = document.getElementById('pc-sky-label')
      if (pcWords) pcWords.textContent = boardSky(puzzle.seed).label
    }
  }
  paintValley(puzzle.seed)
  ui.hudTime.textContent = formatTime(elapsed())
  ui.hudTaps.textContent = String(game.taps)
  ui.hudPar.textContent = String(puzzle.par)
  renderParGauge(game.taps)
  // Plan item 873: the first page's sketch pencils in today's par once the daily is open.
  const skPar = document.querySelector<SVGTextElement>('#rail-figures .sk-par')
  if (skPar && mode === 'daily' && skPar.textContent !== `par ${puzzle.par}`) skPar.textContent = `par ${puzzle.par}`
  // Plan item 670: Bea's drawing of today's field at the rail's foot (the page was 250 px of bare paper before a solve)
  const doodle = document.getElementById('rail-doodle')
  if (doodle && doodle.dataset.seed !== puzzle.seed) {
    doodle.dataset.seed = puzzle.seed
    doodle.innerHTML = beaDrawing(puzzle.seed, false)
  }

  const flow = computeFlow(puzzle.cells)
  const playable = puzzle.cells.filter((c) => c.kind !== 'stone').length
  // Plan item 705: the spring is wet before the first tap, so progress counts the water past it: an untouched board
  // shows an empty track, not a lone blue dot under its foot.
  const springs = puzzle.cells.filter((c) => c.kind === 'spring').length
  // Plan item 927: 'Fields watered' counts the fields (it counted every wet tile, '10/34' on a board of 12 fields), and
  // the bar fills by them; a turn that brings a field into the water bumps the count.
  const fieldIdx = puzzle.cells.map((c, i) => (c.kind === 'field' ? i : -1)).filter((i) => i >= 0)
  const fieldsWet = fieldIdx.filter((i) => flow.wet.has(i)).length
  const share = fieldIdx.length ? fieldsWet / fieldIdx.length : Math.max(0, flow.wet.size - springs) / Math.max(1, playable - springs)
  ui.progress.style.setProperty('--progress', String(flow.solved ? 1 : share))
  ui.progress.classList.toggle('done', flow.solved)
  const count = document.getElementById('progress-count')
  if (count) {
    const was = Number(count.dataset.fields ?? -1)
    count.textContent = fieldIdx.length ? `${fieldsWet}/${fieldIdx.length}` : `${Math.max(0, flow.wet.size - springs)}/${Math.max(1, playable - springs)}`
    count.dataset.fields = String(fieldsWet)
    if (was >= 0 && fieldsWet > was) {
      count.removeAttribute('data-bump')
      void count.offsetWidth
      count.setAttribute('data-bump', '')
    }
  }
  // Plan item 308: a solved board greens the valley's fields over, in a wave (styles.css).
  document.getElementById('valley-paint')?.toggleAttribute('data-greened', flow.solved)
  // Plan item 567: each valley plot follows the board's field tile nearest it on screen: watered, it greens (styles.css).
  // (Next frame, off the render path: measuring the board here held the lesson's handover past 1.5 s on CI.)
  scheduleValleyWet(flow.wet)
  const wetShare = flow.solved ? 1 : flow.wet.size / playable
  for (const path of document.querySelectorAll<SVGPathElement>('.vl-water, .vl-trickle')) path.style.setProperty('--wet', String(wetShare))
  // Plan item 70: today's seed in Bea's garden sprouts as the stream reaches the fields (a full plant at a solve).
  const crops = document.getElementById('bea-crops')
  crops?.style.setProperty('--wet', String(wetShare))
  crops?.toggleAttribute('data-sprouting', game.taps > 0 || flow.solved)
  // Plan item 106: a solved board waters the garden: its beds go dark and wet (the e2e reads `data-watered`).
  document.querySelector('.bea-garden')?.setAttribute('data-watered', String(flow.solved))
  // Plan item 329: Bea waits at her garden's gate with her can until the water comes (she runs out on the solve).
  {
    const garden = document.querySelector<HTMLElement>('.bea-garden')
    if (garden && !garden.querySelector('.bea-waiting')) {
      const bea = document.createElement('span')
      bea.className = 'bea-waiting'
      bea.setAttribute('aria-hidden', 'true')
      bea.innerHTML = beaWateringSvg(undefined, 'waiting')
      garden.append(bea)
    }
  }
  // Plan item 197: the garden grows with the share of fields watered: seedlings at a third, leaves at two thirds,
  // flowers and a scarecrow at the solve.
  {
    const fields = puzzle.cells.flatMap((c, i) => (c.kind === 'field' ? [i] : []))
    const share = fields.length ? fields.filter((i) => flow.wet.has(i)).length / fields.length : 0
    const stage = flow.solved ? 3 : share >= 2 / 3 ? 2 : share >= 1 / 3 ? 1 : 0
    document.querySelector('.bea-garden')?.setAttribute('data-garden-stage', String(stage))
  }
  // Plan item 151: water on a field sets the farmer to work; a solve makes the whole valley cheer.
  const folk = document.getElementById('valley-folk')
  folk?.toggleAttribute('data-working', [...flow.wet].some((i) => puzzle.cells[i]!.kind === 'field'))
  folk?.toggleAttribute('data-cheer', flow.solved)
  {
    // Plan item 906: Cath's stop on her walk down the valley.
    const fields = puzzle.cells.flatMap((c, i) => (c.kind === 'field' ? [i] : []))
    const share = fields.length ? fields.filter((i) => flow.wet.has(i)).length / fields.length : 0
    const stop = String(walkStop(share, flow.solved))
    // (and again once the solve's re-fit has settled: the board moves under her as the result opens)
    if (folk && folk.dataset.walkStop !== stop) for (const ms of [1600, 3200]) window.setTimeout(scheduleValleyPlace, ms)
    if (folk) folk.dataset.walkStop = stop
  }
  scheduleValleyPlace()
  if (game.taps > 0) {
    const fields = [...flow.wet].filter((i) => puzzle.cells[i]!.kind === 'field').length
    host.react(flow.wet.size / playable, flow.solved, fields, flow.leaks.size > 0)
  }

  // Plan item 68's strip shows the solve's time; the foot keeps what it doesn't (the next puzzle), and at D sits the
  // note and its button side by side so the column doesn't grow past the screen (it ran 30 px over at 1440x900).
  document.querySelector('.foot')?.toggleAttribute('data-solved', game.solved)
  if (game.solved) {
    ui.hint.textContent = isDaily
      ? `Solved. Next in ${untilTomorrow().replace(/ /g, '\u00a0')}.`
      : `Solved in ${formatTime(game.elapsedMs)}.`
    ui.btnNew.hidden = false
    ui.btnNew.textContent = isDaily || isOrchard || mode === 'sunday' ? 'See result' : 'New puzzle'
    // Plan item 633: 'See result' only reopens the result; while its strip is open the foot doesn't repeat it (CSS).
    ui.btnNew.toggleAttribute('data-reopens', ui.btnNew.textContent === 'See result')
  } else {
    ui.btnNew.removeAttribute('data-reopens')
    const wet = Math.max(0, flow.wet.size - 1)
    ui.hint.textContent =
      game.taps === 0
        ? // Plan item 91: under the lesson its card's "Up next" already names the sky; the hint doesn't repeat it.
          `${document.getElementById('lesson-card')?.hidden === false || almanacShown() ? '' : `${boardSky(puzzle.seed).label}. `}Tap a tile to turn it, hold to pin it.`
        : `${wet} of ${playable - 1} fields watered. Hold a tile to pin it.`
    ui.btnNew.hidden = mode !== 'practice'
    ui.btnNew.textContent = 'New puzzle'
  }
  ui.btnTip.hidden = isDaily || game.solved
  ui.btnTip.disabled = !!game.hinted
}

let hintTimer = 0
/** Plan item 864: the HUD's par sluice for this many taps (render() and the replay both draw it). */
function renderParGauge(taps: number, replay = false): void {
  const g = parGauge(taps, puzzle.par)
  const el = ui.parGauge
  // Solved under par, the water left in the sluice pours away down to Bea's garden: the channel empties (CSS eases it
  // after the board's own celebration starts) and the word says what was spared.
  const pour = !replay && game.solved && g.state === 'under'
  el.setAttribute('aria-label', g.label)
  // (at D the one you see sits on the board's watering tag, item 773; the HUD's stays for screen readers)
  for (const gauge of [el, document.querySelector<HTMLElement>('.par-gauge-d')]) {
    if (!gauge) continue
    gauge.dataset.parState = g.state
    gauge.toggleAttribute('data-pouring', pour)
    gauge.style.setProperty('--pg-fill', String(pour ? 0 : g.fill))
    gauge.style.setProperty('--pg-par', String(Math.max(10, puzzle.par)))
    const word = gauge.querySelector('.pg-word')
    if (word) word.textContent = pour ? `${g.left} to spare` : g.word
  }
}

/** The water's end drips as it drains (CSS; the class restarts the animation). */
function dripParGauge(): void {
  for (const el of document.querySelectorAll<HTMLElement>('.par-gauge')) {
    el.classList.remove('dripping')
    void el.offsetWidth
    el.classList.add('dripping')
  }
}

function flashHint(text: string): void {
  ui.hint.textContent = text
  ui.hint.classList.add('flash')
  window.clearTimeout(hintTimer)
  hintTimer = window.setTimeout(() => {
    ui.hint.classList.remove('flash')
    render()
  }, 1800)
}

function formatDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`)
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
}

function untilTomorrow(): string {
  const now = Date.now()
  const next = Date.parse(`${today}T00:00:00Z`) + 86_400_000
  const mins = Math.max(0, Math.round((next - now) / 60000))
  const h = Math.floor(mins / 60)
  return h ? `${h}h ${mins % 60}m` : `${mins}m`
}

function parNote(taps: number, par: number): string {
  if (taps < par) return `${par - taps} under par. You found a shorter route than the puzzle maker.`
  if (taps === par) return 'Exactly on par. Not a tap wasted.'
  return `${taps - par} over par.`
}

// ---- dialogs ----------------------------------------------------------------------------------------

function showWin(): void {
  document.body.classList.remove('win-pending')
  $<HTMLDivElement>('win-cath').innerHTML = cathMoment('win', 'bust')
  const isDaily = mode === 'daily'
  const isOrchard = mode === 'orchard'
  ui.winEyebrow.textContent = isDaily
    ? `Daily #${dailyNumber(playDay)}${playDay === today ? '' : ' · catch-up'}`
    : isOrchard
    ? `Orchard ${level} of ${ORCHARD_LEVELS}`
    : mode === 'sunday'
    ? `This week's big valley`
    : `Practice · ${size}`
  ui.winTitle.textContent = 'Every field is watered.'
  ui.winTime.textContent = formatTime(game.elapsedMs)
  ui.winTaps.textContent = String(game.taps)
  ui.winPar.textContent = String(puzzle.par)
  const stats = dailyStats(data, today)
  ui.winNote.textContent = isDaily
    ? `${parNote(game.taps, puzzle.par)} Streak: ${stats.streak} day${stats.streak === 1 ? '' : 's'} (best ${stats.maxStreak}). Next puzzle in ${untilTomorrow()}.`
    : parNote(game.taps, puzzle.par)
  const best = isOrchard ? data.orchard?.[level] : undefined
  if (best) {
    ui.winNote.textContent = ` ${parNote(game.taps, puzzle.par)} Orchard drops: ${totalDrops(data.orchard ?? {})} of ${ORCHARD_LEVELS * 3}.`
    const drops = document.createElement('span')
    drops.className = 'win-drops'
    drops.setAttribute('role', 'img')
    drops.setAttribute('aria-label', `${best.drops} of 3 drops`)
    drops.innerHTML = [1, 2, 3].map((n) => dropSvg(n <= best.drops)).join('')
    ui.winNote.prepend(drops)
  }
  ui.btnNext.textContent = isDaily ? 'Play practice' : isOrchard ? (level >= ORCHARD_LEVELS ? 'Back to daily' : 'Next row') : mode === 'sunday' ? 'Back to daily' : 'Next puzzle'
  const wsCode = workshopCode(puzzle.seed)
  if (wsCode) {
    ui.winEyebrow.textContent = "Made in Bea's workshop"
    ui.winTitle.textContent = 'Your board works.'
    ui.winNote.textContent = `${parNote(game.taps, puzzle.par)} Its code is ${wsCode}: anyone can paste it to play your board.`
    ui.btnNext.textContent = 'Back to the workshop'
  }
  ui.toast.textContent = ''
  $<HTMLElement>('win-bea').innerHTML = beaDrawing(puzzle.seed, game.taps <= puzzle.par)
  // (plan item 847: the share card draws after the result is up: drawn inline it held a skipped solve's reveal)
  window.setTimeout(() => renderCard(stats.streak), 0)
  // Plan item 478: Save clip, when the solve can be replayed (a WebM where the browser can film it, else the card image).
  const clip = $<HTMLButtonElement>('btn-save-clip')
  clip.hidden = !replayOf()
  clip.dataset.clip = clipType() ? 'webm' : 'png'
  // Plan item 68: the board keeps the stage. A workshop test keeps its sheet (it carries the board's code);
  // every other win shows the slim strip at the foot, and the full sheet opens from "Your card".
  if (wsCode) {
    if (!ui.dlgWin.open) ui.dlgWin.showModal()
    syncWinPager()
    return
  }
  showStrip(isDaily, stats.streak)
}

const strip = {
  root: $<HTMLElement>('win-strip'),
  cath: $<HTMLDivElement>('strip-cath'),
  eyebrow: $<HTMLParagraphElement>('strip-eyebrow'),
  title: $<HTMLHeadingElement>('strip-title'),
  nums: $<HTMLParagraphElement>('strip-nums'),
  next: $<HTMLButtonElement>('strip-next'),
  toast: $<HTMLParagraphElement>('strip-toast'),
}

/** Plan item 68: the result as a strip under the watered board: time, taps against par, the streak, and three buttons. */
function showStrip(isDaily: boolean, streak: number): void {
  // Plan item 615 slice 3: on a phone Cath stands at half length at the strip's edge, rising over it, with a line on
  // the result (at D the strip's row is the buttons', so she keeps her portrait ring, and her line is the valley's).
  strip.cath.innerHTML = cathMoment('win', matchMedia('(max-width: 600px)').matches ? 'half' : 'face')
  strip.eyebrow.textContent = ui.winEyebrow.textContent
  strip.title.textContent = ui.winTitle.textContent
  // Plan item 615 slice 1: the result reads as figures, not a line of small print: the time and the taps large, the
  // taps against par as a stamp, and on a daily the streak as a shelf of seven jars (the days of it, filled).
  const fig = (value: string, unit: string) => {
    const f = document.createElement('span')
    f.className = 'sn-fig'
    const b = document.createElement('b')
    b.textContent = value
    f.append(b, ` ${unit}`)
    return f
  }
  const diff = game.taps - puzzle.par
  const stamp = document.createElement('span')
  stamp.className = 'sn-stamp'
  stamp.dataset.par = diff < 0 ? 'under' : diff > 0 ? 'over' : 'on'
  stamp.textContent = diff < 0 ? `${-diff} under par` : diff > 0 ? `${diff} over par` : 'on par'
  stamp.title = `Par ${puzzle.par}`
  const parts: HTMLElement[] = [fig(formatTime(game.elapsedMs), 'time'), fig(String(game.taps), game.taps === 1 ? 'tap' : 'taps'), stamp]
  if (isDaily) {
    const jars = document.createElement('span')
    jars.className = 'sn-jars'
    jars.setAttribute('role', 'img')
    jars.setAttribute('aria-label', `Streak: ${streak} day${streak === 1 ? '' : 's'}`)
    for (let i = 0; i < 7; i++) {
      const j = document.createElement('i')
      if (i < Math.min(7, streak)) j.dataset.full = ''
      jars.append(j)
    }
    const n = document.createElement('span')
    n.className = 'sn-jars-n'
    // Plan item 837: the jars carry their count in words, so the row reads as the streak, not as seven boxes
    n.textContent = `${streak} day${streak === 1 ? '' : 's'}`
    n.setAttribute('aria-hidden', 'true')
    jars.append(n)
    parts.push(jars)
  }
  strip.nums.replaceChildren(...parts)
  const say = $<HTMLParagraphElement>('strip-say')
  say.textContent =
    diff < 0 ? `${-diff} under par! Bea will want to hear about this.` : diff === 0 ? 'Right on par, love. Not a drop wasted.' : 'Every field watered. Par can wait for tomorrow.'
  // Plan item 615 slice 2: a daily's solve plants today's crop in Bea's garden: the strip shows it, ripe as it will
  // grow, with its gold star when solved on par or under.
  const planted = $<HTMLElement>('strip-plant')
  planted.hidden = !isDaily
  // (plan item 950: the phone peek's postcard layout keys off this, not a :has() on the strip)
  strip.root.toggleAttribute('data-daily', isDaily)
  if (isDaily) {
    const crop = cropFor(playDay)
    const gold = game.taps <= puzzle.par
    planted.toggleAttribute('data-gold', gold)
    planted.innerHTML = `${cropSvg(crop, 'ripe')}<span class="sp-cap"><span class="sp-verb">Planted in </span><span class="sp-where">Bea's garden: </span><b><span class="sp-art">a </span>${crop}</b></span>`
    planted.setAttribute('aria-label', `Planted in Bea's garden: a ${crop}${gold ? ', with a gold star' : ''}`)
  }
  strip.next.textContent = ui.btnNext.textContent
  strip.toast.textContent = ui.toast.textContent
  // Plan item 478: Watch, when this solve's turns were all logged (a game resumed from before the log has a partial one).
  $<HTMLButtonElement>('strip-watch').hidden = !replayOf()
  // Plan item 801: on an upright phone the result rises as a peek (the figures, 140 px at most) under the whole board,
  // so the watered board and Bea's garden stay in view; a tap or an upward drag opens it for the buttons.
  // (plan item 1001: at D it lands folded too, on the board: placeOnBoard)
  setStripPeek(matchMedia(PEEK_MQ).matches || matchMedia(DESK_PEEK_MQ).matches)
  strip.root.hidden = false
  document.body.classList.remove('win-pending')
  // (plan item 1001: at D the card lands on the board, item 914, so the stage keeps no under-board strip's room while its
  // first place is measured: that room had it measure a 711 px board for an 841 px one at 1440x900; placeStrip drops
  // the class where it docks elsewhere)
  if (matchMedia(DESK_PEEK_MQ).matches) document.body.classList.add('has-onboard')
  document.body.classList.add('has-win-strip')
  placeStrip()
  // (Plan item 694: a result docked in the rail takes its foot, so she steps back to the valley)
  if (document.querySelector('.app[data-rail-cath]') && !document.body.classList.contains('has-postcard') && !strip.root.hasAttribute('data-dock-top') && !strip.root.hasAttribute('data-onboard')) scheduleValleyPlace()
  // her solve line steps clear of the strip (it sat under it, 2026-11-20), measured once the strip has slid in (not
  // as it starts: the search beside her held up the slide on a slow CI)
  if (getComputedStyle(strip.root).animationName === 'none') requestAnimationFrame(() => placeValleySay())
  else strip.root.addEventListener('animationend', () => placeValleySay(), { once: true })
}

/** Plan item 801: the phone result's two steps. Peeked, the figures alone; open, Cath's line, the crop and the buttons. */
const PEEK_MQ = '(max-width: 600px) and (orientation: portrait)'
/** Plan item 1001: at D the on-board result lands folded, a low strip that keeps the solved board's size. */
const DESK_PEEK_MQ = '(min-width: 1100px) and (min-height: 640px)'
const stripMore = $<HTMLButtonElement>('strip-more')
function setStripPeek(peek: boolean): void {
  strip.root.toggleAttribute('data-peek', peek)
  stripMore.hidden = !matchMedia(PEEK_MQ).matches && !matchMedia(DESK_PEEK_MQ).matches
  stripMore.setAttribute('aria-expanded', String(!peek))
  stripMore.querySelector('.sm-word')!.textContent = peek ? 'More' : 'Less'
  stripMore.setAttribute('aria-label', peek ? 'Show the result in full' : 'Fold the result down')
  placeStrip()
}
stripMore.addEventListener('click', (e) => {
  e.stopPropagation()
  setStripPeek(!strip.root.hasAttribute('data-peek'))
  if (!strip.root.hasAttribute('data-peek')) $<HTMLButtonElement>('strip-share').focus({ preventScroll: true })
})
// (a tap anywhere on the peek opens it; a drag up opens it, a drag down folds it back)
let dragY: number | null = null
let dragged = false
strip.root.addEventListener('click', (e) => {
  if (dragged) return void (dragged = false)
  if (strip.root.hasAttribute('data-peek') && !(e.target as Element).closest('button')) setStripPeek(false)
})
strip.root.addEventListener('pointerdown', (e) => {
  dragged = false
  if (matchMedia(PEEK_MQ).matches && !(e.target as Element).closest('button')) dragY = e.clientY
})
strip.root.addEventListener('pointerup', (e) => {
  if (dragY === null) return
  const dy = e.clientY - dragY
  dragY = null
  dragged = Math.abs(dy) > 24
  if (dy < -24) setStripPeek(false)
  else if (dy > 24) setStripPeek(true)
})
strip.root.addEventListener('pointercancel', () => (dragY = null))

/** At D the strip centres under the board, not the window (the rail sits to its left). */
let postcardRecheck = 0
let postcardSettled = false
function placeStrip(): void {
  if (strip.root.hidden) return
  // Plan item 819: on an upright phone the peek fills the room under the board with her line about the result (it left
  // a 65 px empty band between the board's frame and the peek at 390x844), and only when that room is there.
  if (matchMedia(PEEK_MQ).matches) {
    strip.root.removeAttribute('data-roomy')
    const frame = document.querySelector('.stage') ?? ui.board
    const below = frame.getBoundingClientRect().bottom
    if (strip.root.hasAttribute('data-peek') && innerHeight - below - strip.root.offsetHeight >= 64) {
      strip.root.setAttribute('data-roomy', '')
      if (strip.root.getBoundingClientRect().top < below + 8) strip.root.removeAttribute('data-roomy')
    }
  }
  const r = ui.board.getBoundingClientRect()
  let left = r.left
  let right = r.right
  // Plan item 630: at D the result docks clear of Bea's garden (the place the solve planted), between the board's
  // left edge and the garden's, so the garden's new plant stays in view beside it.
  const garden = document.querySelector<HTMLElement>('.bea-garden')?.getBoundingClientRect()
  // Plan item 642: at D the folded rail leaves its column's foot free, so the result docks there, off the board and
  // the garden, and the solve's last channel into Bea's garden stays in view.
  const rail = document.getElementById('rail')
  const railBox = rail && rail.offsetParent ? rail.getBoundingClientRect() : null
  const desk = matchMedia('(min-width: 1100px) and (min-height: 640px)').matches
  // Plan item 679: at D a daily's result is a postcard that lands on the field under the solved board, between Cath
  // (she waves from the valley) and Bea's garden, with today's crop drawn large; the rail stays the almanac.
  const face = document.querySelector<HTMLElement>('#valley-cath:not([hidden])')?.getBoundingClientRect()
  const postcard = !!(desk && r.width && garden?.width && !$<HTMLElement>('strip-plant').hidden)
  const pcLeft = Math.max(r.left, face && face.width ? face.right + 16 : r.left)
  // (plan item 786: a garden tucked beside a big board widens again as the board steps up for the card: room for all of it)
  const gardenLeft = garden?.width ? garden.right - Math.max(garden.width, Number(document.querySelector<HTMLElement>('.bea-garden')?.dataset.fullW) || 0) : 0
  const pcRight = garden?.width ? gardenLeft - 14 : r.right
  // (once landed it stays a postcard while it is open: a passing measure while the stage re-fits under it, such as the
  // garden or Cath between placements, must not swap it back to the rail card)
  // Plan item 819: with the rail beside it the result lies over the almanac's page, top-docked in the rail, and the
  // stage keeps no room for it: the solved board keeps the size and place it was solved at (the postcard under it had
  // the board shrink from 854 px wide to 596 at 1440x900, and to 388 at 1280x720, as the payoff landed).
  // Plan item 914: at D the solved day is staged on the board itself: a postcard (520-640 px) settles over the board's
  // lower third, clear of the spring house, Bea's garden and Cath, and the rail stays the almanac. The board keeps its
  // place and size (the stage keeps no room for the card).
  if (desk && placeOnBoard(r)) return
  strip.root.removeAttribute('data-onboard')
  document.body.classList.remove('has-onboard')
  const almanac = document.getElementById('almanac-head')?.getBoundingClientRect()
  const railTop = !!(desk && railBox && railBox.width >= 260 && almanac && almanac.height)
  strip.root.toggleAttribute('data-dock-top', railTop)
  document.body.classList.toggle('has-dock-top', railTop)
  // (from the page's own top edge, its padding included, down to the rail's foot, so no edge of the page peeks out)
  const pageTop = railTop && almanac && railBox ? Math.max(railBox.top, almanac.top - 24) : 0
  strip.root.style.setProperty('--strip-top', railTop ? `${Math.round(pageTop)}px` : '')
  strip.root.style.setProperty('--strip-minh', railTop && railBox ? `${Math.round(railBox.bottom - pageTop)}px` : '')
  const fits = !railTop && postcard && pcRight - pcLeft >= 440 && !strip.root.hasAttribute('data-no-postcard')
  if (!fits && desk && strip.root.hasAttribute('data-postcard')) {
    // Plan item 786: but a postcard that landed on a field the stage then narrowed (at 1100x700 the garden widened from
    // 100 px to 208 and Cath stepped in beside it once the card was up) lay over Bea's garden: a measure 700 ms after
    // the last change decides, and a card that no longer fits goes to the rail for the rest of this result.
    window.clearTimeout(postcardRecheck)
    if (!postcardSettled) {
      postcardRecheck = window.setTimeout(() => {
        postcardSettled = true
        placeStrip()
        postcardSettled = false
      }, 700)
      return
    }
    strip.root.setAttribute('data-no-postcard', '')
  }
  strip.root.toggleAttribute('data-postcard', fits)
  document.body.classList.toggle('has-postcard', fits)
  strip.root.toggleAttribute('data-dock-rail', !fits && !!(desk && railBox && railBox.width >= 260))
  if (fits) {
    left = pcLeft
    right = Math.min(pcRight, pcLeft + 640)
    // (centred in the field between them when it has room to spare)
    const spare = pcRight - pcLeft - (right - left)
    left += spare / 2
    right += spare / 2
  } else if (desk && railBox && railBox.width >= 260) {
    left = railBox.left
    right = railBox.right
  } else if (r.width && garden?.width && desk && garden.left > left + 320) {
    right = Math.min(right, garden.left - 14)
    // (as wide as its four buttons need, so it stays off Cath at the board's left foot)
    left = Math.max(left, right - 700)
  }
  strip.root.style.setProperty('--strip-x', r.width ? `${Math.round((left + right) / 2)}px` : '')
  strip.root.style.setProperty('--strip-max', r.width ? `${Math.round(right - left)}px` : '')
  // Plan item 638: at D the stage keeps the strip's own height clear, so the solved board draws whole above it
  // (the postcard stands 16 px higher, inside the field's frame, and keeps a hand's gap under the tiles)
  // Bug 2026-12-06: a long day's card (a two-line title, the week's tally, Watch's fourth key) stood up to 36 px taller
  // than the rail's room and ran under Cath's line at the rail's foot: such a card sets tighter (its type and gaps),
  // and stays so while it is open, so a re-measure can't flip it back and forth.
  if (railTop && railBox && strip.root.offsetHeight > Math.round(railBox.bottom - pageTop) + 1) strip.root.setAttribute('data-tight', '')
  document.body.style.setProperty('--strip-h', `${Math.round(strip.root.offsetHeight) + (fits ? 34 : 0)}px`)
}
window.addEventListener('resize', placeStrip)

/** Plan item 914: the on-board postcard's place: centred under the board's tiles, its foot a little inside their lowest
 *  row, moved left of Bea's garden (and right of Cath in the valley) when it would meet them, and down off the spring
 *  house. False when the board has no 520 px of room for it (the card then docks in the rail as item 819's did). */
const ONBOARD_MIN = 520
/** Plan item 963: after the tiles settle, the card's top is measured against them; any overlap left (the card's height
 *  and place settle late: the plant, the fonts, Bea's sign coming back) grows the room by it, a few times at most. */
function settleCheck(tries: number): void {
  const stage = ui.board.closest<HTMLElement>('.stage')
  if (!stage?.hasAttribute('data-card-room') || strip.root.hidden || !strip.root.hasAttribute('data-onboard') || !strip.root.hasAttribute('data-peek')) return
  window.setTimeout(() => {
    const tiles = [...document.querySelectorAll<SVGPolygonElement>('#board polygon.tile')].map((e) => e.getBoundingClientRect())
    const card = strip.root.getBoundingClientRect()
    const under = tiles.filter((t) => t.right > card.left + 1 && t.left < card.right - 1 && t.bottom > card.top + 1)
    if (!under.length) return
    const over = Math.max(...under.map((t) => t.bottom)) - card.top + 10
    const svg = ui.board.getBoundingClientRect()
    const had = parseFloat(stage.style.getPropertyValue('--card-room')) || 0
    const next = Math.min(svg.height * 0.42, had + over)
    if (next <= had + 1) return
    stage.style.setProperty('--card-room', `${Math.round(next)}px`)
    window.setTimeout(() => {
      scheduleValleyPlace()
      if (!strip.root.hidden) placeStrip()
      if (tries > 1) settleCheck(tries - 1)
    }, 420)
  }, 120)
}
function placeOnBoard(svg: DOMRect): boolean {
  const ps = [...document.querySelectorAll<SVGPolygonElement>('#board polygon.tile')].map((e) => e.getBoundingClientRect())
  if (!ps.length || !svg.width) return false
  const t = { left: Math.min(...ps.map((q) => q.left)), top: Math.min(...ps.map((q) => q.top)), right: Math.max(...ps.map((q) => q.right)), bottom: Math.max(...ps.map((q) => q.bottom)) }
  const lo = Math.max(svg.left, 8) + 8
  const hi = Math.min(svg.right, innerWidth - 8) - 8
  const full = Math.min(640, hi - lo, Math.max(ONBOARD_MIN, t.right - t.left - 96))
  // (plan item 963: once the tiles have settled up above the card it keeps its first place: re-sized to the smaller
  // tiles it narrowed, grew taller and rose back over them)
  const held = ui.board.closest<HTMLElement>('.stage')?.hasAttribute('data-card-room') ? Number(strip.root.dataset.held) || 0 : 0
  if (!held && full < ONBOARD_MIN) return false
  strip.root.setAttribute('data-onboard', '')
  document.body.classList.add('has-onboard')
  strip.root.removeAttribute('data-postcard')
  strip.root.removeAttribute('data-dock-top')
  strip.root.removeAttribute('data-dock-rail')
  document.body.classList.remove('has-postcard', 'has-dock-top')
  strip.root.style.setProperty('--strip-top', '')
  strip.root.style.setProperty('--strip-minh', '')
  // (the garden at rest: during the solve's vignette it is scaled up from its bottom-right corner, and the card is placed
  // as it settles back, so its layout size from that corner, not its scaled box; and as wide as it grows untucked, item
  // 786: at 1280x800 it widened from 106 px to 178 after the card had landed)
  const gEl = document.querySelector<HTMLElement>('.bea-garden')
  const gs = gEl?.getBoundingClientRect()
  const gw = gEl ? Math.max(gEl.offsetWidth, Number(gEl.dataset.fullW) || 0) : 0
  let garden = gEl && gs?.width ? new DOMRect(gs.right - gw, gs.bottom - gEl.offsetHeight, gw, gEl.offsetHeight) : undefined
  // (with Bea where she stops after her run, 120 px+ tall in front of it: she stands above and beside the garden's box)
  const bea = gEl?.querySelector<HTMLElement>('.bea-runner')
  if (garden && bea) {
    const cs = getComputedStyle(bea)
    const bl = garden.right - (parseFloat(cs.right) || 0) - bea.offsetWidth
    const bt = garden.bottom - (parseFloat(cs.bottom) || 0) - bea.offsetHeight
    const l = Math.min(garden.left, bl)
    const t = Math.min(garden.top, bt)
    garden = new DOMRect(l, t, garden.right - l, garden.bottom - t)
  }
  const face = document.querySelector<HTMLElement>('#valley-cath:not([hidden])')
  const cath = face && !face.closest('.rail-host') ? face.getBoundingClientRect() : undefined
  const spring = document.querySelector('.spring-house')?.getBoundingClientRect()
  const across = (b: DOMRect | undefined, top: number, h: number) => !!b && b.width > 0 && top < b.bottom && top + h > b.top
  const fit = (width: number, bottom: number) => {
    strip.root.style.setProperty('--strip-max', `${Math.round(width)}px`)
    const h = strip.root.offsetHeight
    // the room across the board at the card's height: right of Cath in the valley, left of Bea's garden
    const l = Math.max(lo, across(cath, bottom - h, h) ? cath!.right + 16 : lo)
    const r = Math.min(hi, across(garden, bottom - h, h) ? garden!.left - 14 : hi)
    return { h, l, r }
  }
  // (its foot at the board's own foot, past the tiles' lowest row, never past the window's foot: plan item 928, at 4% inside
  // the lowest row it hid the finished board's last two rows at 1440x900)
  let bottom = Math.min(innerHeight - 12, svg.bottom - 6)
  let width = held || full
  let room = fit(width, bottom)
  // too narrow there: it stands above the garden's top, else Cath's head, else both (the lowest place with the room)
  const base = bottom
  for (const b of [garden && garden.top - 12, cath && cath.top - 12, Math.min(garden?.top ?? base, cath?.top ?? base) - 12]) {
    if (room.r - room.l >= ONBOARD_MIN - 2 || b === undefined) break
    bottom = Math.min(base, b)
    room = fit(width, bottom)
  }
  width = held || Math.max(ONBOARD_MIN, Math.min(full, room.r - room.l))
  room = fit(width, bottom)
  let left = Math.max(room.l, Math.min((t.left + t.right) / 2 - width / 2, room.r - width))
  left = Math.max(lo, Math.min(left, hi - width))
  // (plan item 928: hung to the board's foot it met Bea's garden sign: it stops above the sign where they'd meet)
  const sign = document.querySelector<HTMLElement>('.bea-garden .farm-sign')?.getBoundingClientRect()
  // (plan item 963: with the tiles settled up above it the card keeps the board's foot and ends short of the sign, where
  // that leaves it 520 px; stepping up over the tiles again would undo the room)
  if (held && sign && sign.width > 0 && left < sign.left && left + width > sign.left && sign.left - 14 - left >= ONBOARD_MIN) {
    width = Math.floor(sign.left - 14 - left)
    room = fit(width, bottom)
  }
  if (sign && sign.width > 0 && left < sign.right && left + width > sign.left && across(sign, bottom - room.h, room.h)) bottom = Math.max(bottom - 60, sign.top - 8)
  if (spring && spring.width > 0 && left < spring.right && left + width > spring.left && across(spring, bottom - room.h, room.h)) bottom = Math.min(innerHeight - 12, spring.bottom + 12 + room.h)
  strip.root.style.setProperty('--strip-x', `${Math.round(left + width / 2)}px`)
  strip.root.style.setProperty('--strip-bottom', `${Math.round(innerHeight - bottom)}px`)
  document.body.style.setProperty('--strip-h', '0px')
  // Plan item 963: once the card has landed (the bloom played on the whole board), the board's tiles settle up above
  // it: the board keeps its box and takes the card's height (and a hand's gap) as padding at its foot, so the finished
  // board shows whole (the card covered 15 of 37 tiles at 1440x900). The valley re-places round the smaller board.
  // (taken once per card, at its first landing and only at the board's foot, so the re-placing can't feed back into
  // more room; at most 38% of the board's height (1440x900 asks 36%): at 1280x800 the card already stands above the garden, mid-board)
  const stage = ui.board.closest<HTMLElement>('.stage')
  // (24 px over its height: a hand's gap under the tiles, and room for a line more once it narrows off Bea's sign)
  // (plan item 1001: folded, less 16: the board's view box keeps its own margin under the tiles, so the full 24 left a
  // 69 px gap over the strip at 1440x900; settleCheck still grows it where a tile would meet the card)
  const roomFor = Math.round(svg.bottom - (bottom - strip.root.offsetHeight) + (strip.root.hasAttribute('data-peek') ? -16 : 24))
  const atFoot = bottom >= svg.bottom - 40 && roomFor <= svg.height * 0.38
  // (and it grows, never shrinks, as the card's own height settles after landing: fonts and the plant, item 694)
  const had = stage ? parseFloat(stage.style.getPropertyValue('--card-room')) || 0 : 0
  // (plan item 1001: the room is the folded strip's; opened, the postcard rises over the board's lower rows)
  if (stage && atFoot && roomFor > had + 1 && strip.root.hasAttribute('data-peek')) {
    if (!had) strip.root.dataset.held = String(Math.round(width))
    stage.style.setProperty('--card-room', `${roomFor}px`)
    stage.toggleAttribute('data-card-room', true)
    // (the valley round the smaller board, and the card once more at the board's foot, clear of Bea's sign)
    window.setTimeout(() => {
      scheduleValleyPlace()
      if (!strip.root.hidden) placeStrip()
      settleCheck(3)
    }, 420)
  }
  return true
}
// Plan item 694: the card's own height settles after it lands (its fonts and plant), and the stage keeps that height
// clear: measured once at landing it kept 18 px too little, and the solved board's last row ran under it.
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => placeStrip()).observe(strip.root)
// (plan item 914: and the on-board card moves off Bea's garden if the garden grows under it after it has landed)
if (typeof ResizeObserver !== 'undefined') {
  const gardenEl = document.querySelector('.bea-garden')
  if (gardenEl) new ResizeObserver(() => strip.root.hasAttribute('data-onboard') && placeStrip()).observe(gardenEl)
}

function hideStrip(): void {
  strip.root.hidden = true
  strip.root.removeAttribute('data-postcard')
  strip.root.removeAttribute('data-no-postcard')
  strip.root.removeAttribute('data-dock-top')
  strip.root.removeAttribute('data-onboard')
  strip.root.removeAttribute('data-tight')
  document.body.classList.remove('has-win-strip', 'has-postcard', 'has-dock-top', 'has-onboard')
  // (plan item 963: the board takes its full height again)
  const stage = ui.board.closest<HTMLElement>('.stage')
  stage?.removeAttribute('data-card-room')
  stage?.style.removeProperty('--card-room')
  delete strip.root.dataset.held
  placeValleySay()
  scheduleValleyPlace()
}
// Plan item 694: the month opened or folded moves the rail's foot, and her with it.
document.getElementById('rail-more')?.addEventListener('toggle', () => scheduleValleyPlace())

$<HTMLButtonElement>('strip-share').addEventListener('click', () => {
  ui.toast.textContent = ''
  void shareOut(shareText(), cardBlob).then(() => (strip.toast.textContent = ui.toast.textContent))
})
$<HTMLButtonElement>('strip-card').addEventListener('click', () => {
  if (!ui.dlgWin.open) ui.dlgWin.showModal()
  syncWinPager()
})
strip.next.addEventListener('click', () => ui.btnNext.click())

/** Plan item 478: the solve's replay, if its log is whole: the board it started from and the frames that solve it. */
function replayOf(): { start: number[]; frames: ReplayFrame[] } | null {
  const log = game.log
  if (!log?.length || log.length !== game.taps) return null
  const end = puzzle.cells.map((c) => c.rot)
  const net = end.map(() => 0)
  for (const [c, d] of log) net[c] = (net[c] ?? 0) + d
  const start = end.map((r, i) => (((r - (net[i] ?? 0)) % 6) + 6) % 6)
  const frames = replayFrames(start, log)
  if (!frames.length || replayEnd(start, frames).some((r, i) => r !== end[i])) return null
  return { start, frames }
}

let replaying = false
/** Cath on the replay's turning point (the turn that watered the most). */
const KEY_LINES = ['That bend was the key.', 'There. That one opened the valley.', 'Watch this turn. That was the clever bit.']
/** Plays the solve again on the real board: back to where it started, then each turn at the player's rhythm in about
 *  six seconds, the water following and the tap count climbing, ending on the watered board. */
async function watchReplay(): Promise<void> {
  const r = replayOf()
  if (!r || replaying) return
  replaying = true
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const end = puzzle.cells.map((c) => c.rot)
  const wait = (ms: number) => new Promise((res) => window.setTimeout(res, Math.max(0, ms)))
  const body = document.body
  body.dataset.replay = 'on'
  r.start.forEach((rot, i) => {
    const c = puzzle.cells[i]!
    if (c.rot !== rot) {
      c.rot = rot
      board.refresh(i)
    }
  })
  ui.hudTaps.textContent = '0'
  renderParGauge(0, true)
  // The turning point: the frame after which the most fields run wet. Cath names it as it plays.
  const probe = puzzle.cells.map((c) => ({ ...c }))
  let key = -1
  let best = 0
  let wetBefore = computeFlow(probe).wet.size
  for (const [k, f] of r.frames.entries()) {
    probe[f.cell]!.rot = f.rot
    const wet = computeFlow(probe).wet.size
    if (wet - wetBefore > best) {
      best = wet - wetBefore
      key = k
    }
    wetBefore = wet
  }
  await wait(reduce ? 200 : 500)
  const t0 = performance.now()
  for (const [k, f] of r.frames.entries()) {
    await wait(f.at - (performance.now() - t0))
    puzzle.cells[f.cell]!.rot = f.rot
    board.refresh(f.cell)
    if (!reduce) playTurn()
    body.dataset.replayStep = String(k + 1)
    if (k === key && r.frames.length > 1) host.say('delighted', KEY_LINES[(r.frames.length + key) % KEY_LINES.length]!)
    ui.hudTaps.textContent = String(Math.round((game.taps * (k + 1)) / r.frames.length))
    renderParGauge(Math.round((game.taps * (k + 1)) / r.frames.length), true)
  }
  await wait(REPLAY_MS - (performance.now() - t0))
  end.forEach((rot, i) => (puzzle.cells[i]!.rot = rot))
  body.dataset.replay = 'done'
  replaying = false
  render()
}
$<HTMLButtonElement>('strip-watch').addEventListener('click', () => void watchReplay())

/** Plan item 47: dots under the keepsakes when they page sideways (a phone), one per keepsake. */
function syncWinPager(): void {
  const row = $<HTMLElement>('win-keepsakes')
  const pager = $<HTMLElement>('win-pager')
  const pages = [...row.querySelectorAll<HTMLElement>(':scope > .keep')].filter((k) => k.offsetParent !== null)
  const paged = pages.length > 1 && row.scrollWidth > row.clientWidth + 2
  pager.hidden = !paged
  if (!paged) return
  pager.innerHTML = pages.map(() => '<button type="button" tabindex="-1"></button>').join('')
  const dots = [...pager.querySelectorAll('button')]
  const mark = (): void => {
    const at = Math.round(row.scrollLeft / Math.max(1, row.clientWidth))
    dots.forEach((d, i) => d.setAttribute('aria-current', String(i === at)))
  }
  dots.forEach((d, i) => (d.onclick = () => row.scrollTo({ left: i * row.clientWidth, behavior: 'smooth' })))
  row.onscroll = mark
  mark()
}

/** Plan item 6: the share card (the solved board and the numbers) as an image on the win card. */
let cardBlob: Blob | null = null
/** What the share card shows, for the replay clip (plan item 478). */
let cardResult: CardResult | null = null
let filming = false
/** Plan item 478: films the solve's replay on the card and saves it as a WebM; without a recorder, saves the card image. */
async function saveClip(): Promise<void> {
  const btn = $<HTMLButtonElement>('btn-save-clip')
  const r = replayOf()
  if (!r || !cardResult || filming) return
  if (!clipType()) {
    $<HTMLAnchorElement>('btn-save-card').click()
    return
  }
  filming = true
  btn.disabled = true
  btn.setAttribute('aria-busy', 'true')
  btn.dataset.state = 'filming'
  const label = btn.textContent
  btn.textContent = 'Filming…'
  const blob = await recordReplayClip(puzzle, r.start, r.frames, cardResult).catch(() => null)
  filming = false
  btn.disabled = false
  btn.removeAttribute('aria-busy')
  btn.textContent = label
  if (!blob) {
    delete btn.dataset.state
    $<HTMLAnchorElement>('btn-save-card').click()
    return
  }
  btn.dataset.state = 'saved'
  btn.dataset.bytes = String(blob.size)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${cardResult.title.replace(/[^\w#]+/g, '-').replace(/#/g, '').toLowerCase()}-replay.webm`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 30_000)
  ui.toast.textContent = 'Clip saved.'
}
$<HTMLButtonElement>('btn-save-clip').addEventListener('click', () => void saveClip())
/** The workshop code the current share card shows, if it shows one. */
let cardCode: string | null = null
function renderCard(streak: number): void {
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  const img = $<HTMLImageElement>('win-card')
  const save = $<HTMLAnchorElement>('btn-save-card')
  if (!ctx) return
  const wsCode = workshopCode(puzzle.seed)
  const title = wsCode ? `Bea's workshop ${wsCode}` : mode === 'daily' ? `Runnel #${dailyNumber(playDay)}` : mode === 'orchard' ? `Runnel Orchard ${level}` : mode === 'sunday' ? `Runnel big valley` : `Runnel practice`
  cardCode = wsCode
  // Plan item 142: a daily's card carries the week's valley (today's solve included).
  const week = mode === 'daily' ? weekFeatures(today, data.results).map((f) => f.kind) : undefined
  cardResult = { title, time: formatTime(game.elapsedMs), taps: game.taps, par: puzzle.par, streak: mode === 'daily' ? streak : undefined, ...(week?.length ? { week } : {}) }
  drawShareCard(ctx, puzzle, cardResult)
  img.alt = `${title}: the solved board, ${formatTime(game.elapsedMs)}, ${game.taps} taps, par ${puzzle.par}.`
  cardBlob = null
  // Plan item 847: the PNG is encoded off the main thread (toBlob), not inline (toDataURL held the result's reveal
  // ~300 ms on a loaded phone), and shown once it's ready.
  const made = ++cardMade
  canvas.toBlob((b) => {
    if (!b || made !== cardMade) return
    cardBlob = b
    // (a data: URL, which the site's CSP allows for images; blob: it doesn't)
    const read = new FileReader()
    read.onload = () => {
      if (made !== cardMade || typeof read.result !== 'string') return
      img.src = read.result
      img.hidden = false
      save.href = read.result
      save.hidden = false
      // (the card can land after the result opened, 2-5 s on a loaded phone: the keepsakes then page, so the dots follow)
      if (ui.dlgWin.open) syncWinPager()
    }
    read.readAsDataURL(b)
  }, 'image/png')
}
let cardMade = 0

/** Bea's crayon drawing of the field, different every day; a gold star when you were on par. */
function beaDrawing(seed: string, onPar: boolean): string {
  const season = seasonOf(/^daily-/.test(seed) ? seed.slice(6) : today)
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const rnd = (): number => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296)
  const colours = ['#e0524d', '#f2a33a', '#7bbf4a', '#b25fc4', '#f2d13a']
  // Plan item 873: a crayon picture, not rows of dots on lines (it read as a music staff beside Cath): a green hill, the
  // stream running across it from the spring, and two rows of flowers on stems.
  let rows = '<path d="M4 112 Q 60 70 120 84 T 236 78 L 236 116 L 4 116 Z" class="bea-hill"/>'
  rows += '<path d="M8 96 q 30 -12 60 -2 t 60 0 t 60 -6 t 46 4" class="bea-row bea-stream d1" pathLength="1"/>'
  for (let i = 0; i < 2; i++) {
    const y = 88 + i * 18
    for (let x = 18 + i * 14; x < 228; x += 30 + rnd() * 12) {
      const c = colours[Math.floor(rnd() * colours.length)]
      const top = y - 10 - rnd() * 4
      rows += `<path d="M${x.toFixed(0)} ${y} V ${top.toFixed(0)}" class="bea-stem d${i + 2}" pathLength="1"/>`
      rows += `<circle cx="${x.toFixed(0)}" cy="${top.toFixed(0)}" r="${(3.5 + rnd() * 1.5).toFixed(1)}" fill="${c}" class="bea-bloom d${i + 2}"/>`
    }
  }
  const star = onPar ? '<path d="M200 12 l3 8 9 0 -7 5 3 9 -8 -5 -8 5 3 -9 -7 -5 9 0z" fill="#f2c94c" class="bea-bloom d5"/>' : ''
  return `<svg viewBox="0 0 240 120" role="img" aria-label="Bea's drawing of the watered field"><circle cx="34" cy="26" r="12" fill="#f6d24a" class="bea-bloom"/><path d="M110 84 l8 -22 8 22 M118 62 v-12 M111 54 h14" class="bea-row" pathLength="1"/><circle cx="118" cy="45" r="5" class="bea-row" pathLength="1"/>${weatherMarkup(season)}${rows}${star}</svg><figcaption>Drawn by Bea, age 6. ${postcard(season)}</figcaption>`
}

/** Spoiler-free: shows the board's shape (stones, spring, fields) but not a single rotation. */
function shareGrid(): string {
  const rows = new Map<number, { q: number; e: string }[]>()
  for (const c of puzzle.cells) {
    const e = c.kind === 'stone' ? '⬛' : c.kind === 'spring' ? '💧' : '🟩'
    const row = rows.get(c.r) ?? []
    row.push({ q: c.q + c.r / 2, e })
    rows.set(c.r, row)
  }
  return [...rows.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([r, row]) => (r % 2 ? ' ' : '') + row.sort((a, b) => a.q - b.q).map((x) => x.e).join(''))
    .join('\n')
}

function shareText(): string {
  const wsCode = workshopCode(puzzle.seed)
  if (wsCode) return workshopShareText(wsCode, `⏱ ${formatTime(game.elapsedMs)} · ${game.taps} taps (par ${puzzle.par})`)
  const head = mode === 'daily' ? `Runnel #${dailyNumber(playDay)}` : mode === 'orchard' ? `Runnel Orchard ${level}` : mode === 'sunday' ? `Runnel big valley, week of ${formatDay(sundayOf(today))}` : `Runnel practice (${size})`
  const drops = '💧'.repeat(dropsFor(game.taps, puzzle.par))
  return `${head} 🌱 Cath's fields, all watered\n⏱ ${formatTime(game.elapsedMs)} · ${game.taps} taps (par ${puzzle.par}) ${drops}\n${shareGrid()}\nhttps://cathnivore.com/runnel/`
}

function workshopShareText(code: string, result?: string): string {
  return `I made a Runnel board in Bea's workshop. Can you water every field?\n${result ? `${result}\n` : ''}Board code: ${code}\nPaste it in Practice, under Board: https://cathnivore.com/runnel/`
}

ui.btnShare.addEventListener('click', () => void shareOut(shareText(), cardBlob))

async function shareOut(text: string, blob: Blob | null): Promise<void> {
  try {
    const file = blob ? new File([blob], 'runnel.png', { type: 'image/png' }) : null
    if (file && navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text, files: [file] })
      return
    }
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text })
      return
    }
    await navigator.clipboard.writeText(text)
    ui.toast.textContent = 'Copied to clipboard.'
  } catch {
    ui.toast.textContent = 'Could not share from this browser.'
  }
}

ui.btnNext.addEventListener('click', () => {
  ui.dlgWin.close()
  hideStrip()
  if (workshopCode(puzzle.seed) && game.solved) workshop?.open()
  else if (mode === 'daily') switchMode('practice')
  else if (mode === 'sunday') switchMode('daily')
  else if (mode === 'orchard') {
    if (level >= ORCHARD_LEVELS) switchMode('daily')
    else playLevel(level + 1)
  } else newPractice()
})

function renderGarden(): void {
  const plots = gardenPlots(data.results, today)
  const note = $<HTMLParagraphElement>('garden-note')
  const visitor = gardenVisitor(seasonOf(today), plots)
  const base = visitor ? visitor.line : 'Solve a daily and Bea plants a seed.'
  note.textContent = base
  if (visitor) {
    const v = document.createElement('span')
    v.className = 'garden-visitor'
    v.innerHTML = visitorSvg(visitor.visitor)
    note.prepend(v)
  }
  // Plan item 37: on a day the daily is solved, Bea is out with her watering can beside the newest crops.
  const bea: HTMLElement[] = []
  if (data.results[today]) {
    const b = document.createElement('div')
    b.className = 'garden-bea'
    b.innerHTML = beaWateringSvg("Bea, watering today's seedling", 'proud')
    bea.push(b)
  }
  $<HTMLDivElement>('garden').replaceChildren(
    ...plots.map((p) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = `plot ${p.stage}${p.gold ? ' gold' : ''}`
      b.innerHTML = cropSvg(p.crop, p.stage)
      b.setAttribute('aria-label', p.label)
      b.addEventListener('click', (e) => {
        e.preventDefault()
        note.textContent = p.label
      })
      return b
    }),
    ...eventCrops(data.eventCrops ?? []).map((c) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'plot ripe gold exclusive'
      b.innerHTML = eventCropSvg(c.crop)
      b.setAttribute('aria-label', c.label)
      b.addEventListener('click', (e) => {
        e.preventDefault()
        note.textContent = c.label
      })
      return b
    }),
    ...bea,
  )
}

/**
 * Plan item 30: on a wide screen the stats sit in a rail beside the board (the streak, dailies solved, the best
 * streak and the last 28 days as a strip), so the board can take the middle of the farm. Hidden by CSS elsewhere.
 */
/**
 * Plan item 623: the rail's foot is Bea's raised bed for this week: one plant for each daily solved since Monday (its
 * crop, growing or ripe), a bare patch of soil for a day missed, a seed packet on today's, a faint row for days ahead;
 * each bed with its day under it. The visitor or a nudge below.
 */
function renderRailGarden(): void {
  const all = gardenPlots(data.results, today)
  const beds = weekBeds(today, data.results)
  const planted = beds.filter((b) => b.plot)
  const box = $<HTMLDivElement>('rail-plots')
  box.setAttribute(
    'aria-label',
    planted.length
      ? `Bea's bed this week: ${planted.map((b) => `${b.short} a ${b.plot!.crop}`).join(', ')}`
      : "Bea's bed this week is bare: solve today's daily and she plants a seed",
  )
  box.replaceChildren(
    ...beds.map((b) => {
      const i = document.createElement('i')
      i.className = `plot rb-${b.state}${b.plot?.gold ? ' gold' : ''}${b.day === today ? ' is-today' : ''}`
      i.dataset.day = b.day
      i.innerHTML = `${b.plot ? cropSvg(b.plot.crop, b.plot.stage) : bareBedSvg(b.state)}<b aria-hidden="true">${b.short.slice(0, 1)}</b>`
      return i
    }),
  )
  const visitor = gardenVisitor(seasonOf(today), all)
  const n = planted.length
  $<HTMLParagraphElement>('rail-garden-note').textContent = visitor
    ? visitor.line
    : n
    ? `${n} planted this week. Every daily you solve plants another.`
    : 'Solve a daily and Bea plants a seed.'
}

/** An unplanted bed: a patch of turned soil (missed), a seed packet on its stick (today), a faint row (ahead). */
function bareBedSvg(state: string): string {
  return `<svg viewBox="0 0 28 28" aria-hidden="true"><ellipse class="bed-mound" cx="14" cy="22" rx="11" ry="4.5"/><path class="bed-furrow" d="M7 21.5q3.5 -1.6 7 0t7 0"/>${
    state === 'today' ? '<path class="bed-marker" d="M14 21V9"/><rect class="bed-packet" x="9.5" y="4" width="9" height="7.5" rx="1"/>' : ''
  }</svg>`
}

/** Plan item 750: Cath's first line on a phone's first daily, the hint folded into her bubble. */
const FIRST_DAILY_LINE = 'Tap a tile to turn it, hold one to pin it. Get the spring to every field.'

/** Plan item 725: one figure on the almanac page: its drawing, its number in the display face and a word under it. */
function railFigure(cls: string, label: string, art: string, value: string, word: string): HTMLDivElement {
  const div = document.createElement('div')
  div.className = cls
  div.setAttribute('role', 'img')
  div.setAttribute('aria-label', label)
  div.innerHTML = `<span class="al-art" aria-hidden="true">${art}</span><b class="num" aria-hidden="true">${value}</b><span aria-hidden="true">${word}</span>`
  return div
}
/** Seven pressed flowers, one for each day of the streak (a week's worth); the rest only their faint pencil outline. */
function pressedFlowers(streak: number, count = 7): string {
  const kept = Math.min(count, streak)
  const flowers = Array.from({ length: count }, (_, i) => {
    const x = 9 + i * 18
    const rot = ((i * 47) % 50) - 25
    const petals = Array.from({ length: 5 }, (_, k) => `<ellipse cx="0" cy="-4.6" rx="3" ry="4.6" transform="rotate(${k * 72})"/>`).join('')
    return `<g class="pf${i < kept ? ' kept' : ''}" data-n="${i % 3}" transform="translate(${x} 10) rotate(${rot})">${i < kept ? '<path class="pf-stem" d="M0 3 Q2 8 0 13"/>' : ''}${petals}<circle class="pf-eye" r="2"/></g>`
  }).join('')
  return `<svg class="pressed" viewBox="0 0 ${count * 18} 24">${flowers}</svg>`
}
const BARE_BED_SVG = '<svg viewBox="0 0 28 28" aria-hidden="true"><ellipse class="bed-mound" cx="14" cy="21" rx="10" ry="4.5"/></svg>'
const CAN_SVG =
  '<svg viewBox="0 0 32 24"><path class="can-body" d="M8 8h13l-1.5 13h-10z"/><path class="can-spout" d="M20 12l9-6"/><path class="can-rose" d="M27.5 3.5l3.5 2-2 3.5z"/><path class="can-handle" d="M10 8q4.5-7 9 0"/><path class="can-drop" d="M30 11q1 2 0 3q-1-1 0-3z"/></svg>'
const ROSETTE_SVG =
  '<svg viewBox="0 0 24 24"><path class="ros-tail" d="M9 13l-3 10 4-2 2 3 1-10zM15 13l3 10-4-2-2 3-1-10z"/><circle class="ros-frill" cx="12" cy="10" r="8.5"/><circle class="ros-eye" cx="12" cy="10" r="5"/></svg>'

/** Plan item 873: whether the almanac last drew a page with no history (null before its first draw), so the first
 *  solve can stamp the figures in. */
let almanacWasFresh: boolean | null = null
/** Plan item 873: the first page of a new player's almanac: at D Bea's pencil sketch of today's garden (the spring,
 *  the beds, par pencilled in) beside Cath's line; on a phone's strip, her line alone. */
function firstPage(sketch: boolean): HTMLDivElement {
  const div = document.createElement('div')
  div.className = 'al-first'
  const par = puzzle && mode === 'daily' ? puzzle.par : null
  const art = sketch
    ? `<svg class="al-sketch" viewBox="0 0 120 64" aria-hidden="true"><circle class="sk-spring" cx="18" cy="34" r="8"/><path class="sk-ripple" d="M11 34q7 -5 14 0"/>` +
      `<path class="sk-run" d="M26 30q12 -14 30 -14"/><path class="sk-run" d="M27 35q24 -4 46 -2"/><path class="sk-run" d="M25 39q14 12 34 12"/>` +
      [[58, 9], [76, 27], [62, 44]].map(([x, y]) => `<rect class="sk-bed" x="${x}" y="${y}" width="22" height="13" rx="2"/><path class="sk-bed" d="M${x! + 7} ${y! + 10}q4 -6 4 -6q0 0 4 6M${x! + 11} ${y! + 4}v6"/>`).join('') +
      `<text class="sk-par" x="4" y="60">${par === null ? '' : `par ${par}`}</text></svg>`
    : ''
  div.innerHTML = `${art}<p class="al-first-line">${sketch ? 'A blank page, love. Water today\'s field and Bea starts counting.' : 'Day one: water today\'s field and Bea starts counting.'}</p>`
  return div
}

// Plan item 158: the almanac page (desktop rail) shows the weather, so the foot hint needn't say it again.
function almanacShown(): boolean {
  const head = document.getElementById('almanac-head')
  // Plan item 750: or the phone's almanac strip, which shows the sky too.
  return (!!head && head.offsetParent !== null) || document.getElementById('phone-almanac')?.offsetParent != null
}

// Plan item 158: Bea's note on the almanac page, by the day's place in the weekly arc.
const BEA_NOTES: Record<string, string> = {
  Gentle: 'Monday, so a gentle one. Mum says to warm up your thumbs.',
  Easy: 'An easy field today. I bet you do it under par.',
  Steady: 'Steady going. Follow the water out from the spring.',
  Tricky: 'Tricky today: look for the tiles that can only go one way first.',
  Hard: 'A hard one. Work from the fields back to the spring.',
  Harder: 'Harder still. The fixed sluices are your friends.',
  Hardest: "Sunday's the hardest of the week. Take your time, I'm watching.",
}
function beaNote(arc: string | null): string {
  return `“${(arc && BEA_NOTES[arc]) || 'Every field watered, not a drop spilled. That\'s the rule.'}” — Bea`
}

function renderRail(): void {
  // Plan item 193: the Weekly tab says how this week's big valley stands.
  const wk = document.getElementById('tab-weekly')
  if (wk) {
    const week = sundayOf(today)
    const g = data.sunday?.[week]
    wk.dataset.state = data.sundayResults?.[week] ? 'watered' : g && g.taps > 0 ? 'started' : 'fresh'
  }
  renderRailGarden()
  // Plan item 158: the almanac's masthead, today's date (UTC, the daily's own day).
  const head = document.getElementById('almanac-head')
  if (head && head.dataset.almanacDate !== today) {
    const d = new Date(`${today}T12:00:00Z`)
    head.dataset.almanacDate = today
    $<HTMLParagraphElement>('al-day').textContent = d.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })
    $<HTMLParagraphElement>('al-date').textContent = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    $<HTMLParagraphElement>('al-note').textContent = beaNote(arcLabel(today))
  }
  const s = dailyStats(data, today)
  // Plan item 873: a new player's page has no figures to show, so it shows none: Bea's pencil sketch of today's
  // garden and Cath's line take their place, and the figures arrive with a stamp after the first solve.
  const fresh = s.played === 0 && s.maxStreak === 0
  const stamp = almanacWasFresh === true && !fresh
  almanacWasFresh = fresh
  const railFigs = $<HTMLDivElement>('rail-figures')
  railFigs.classList.toggle('is-fresh', fresh)
  railFigs.classList.toggle('al-stamped', stamp || (railFigs.classList.contains('al-stamped') && !fresh))
  // Plan item 725: the figures are drawn on the almanac's page, not set in form circles: the streak as a row of Bea's
  // pressed flowers (one pressed for each day kept, up to a week), the dailies watered as a can with its count, the
  // best streak as a ribbon rosette. Each carries its words as its accessible name.
  if (fresh) railFigs.replaceChildren(firstPage(true))
  else railFigs.replaceChildren(
    railFigure('al-streak', `Current streak: ${s.streak} day${s.streak === 1 ? '' : 's'}`, pressedFlowers(s.streak), `${s.streak}`, s.streak === 1 ? 'day kept' : 'days kept'),
    railFigure('al-solved', `Dailies solved: ${s.played}`, CAN_SVG, `${s.played}`, 'watered'),
    railFigure('al-best', `Best streak: ${s.maxStreak} day${s.maxStreak === 1 ? '' : 's'}`, ROSETTE_SVG, `${s.maxStreak}`, 'best run'),
  )
  // Plan item 750: the phone's strip draws the same figures (the rail is hidden there), led by the week's seven beds
  // (a solved day's crop, a bare mound otherwise, today's watered, its day's initial under each); the streak is then
  // one pressed flower with its count, as the week row already shows which days were kept.
  const weekRow = weekBeds(today, data.results)
  const week = document.createElement('div')
  week.className = 'al-week'
  week.setAttribute('role', 'img')
  week.setAttribute('aria-label', `This week: ${weekRow.filter((b) => b.plot).length} of 7 days watered`)
  week.innerHTML = weekRow
    .map((b) => `<i class="mw mw-${b.state}" aria-hidden="true">${b.plot ? cropSvg(b.plot.crop, b.plot.stage) : BARE_BED_SVG}<b>${b.short.slice(0, 1)}</b></i>`)
    .join('')
  const palFigs = $<HTMLDivElement>('pal-figs')
  palFigs.classList.toggle('is-fresh', fresh)
  palFigs.classList.toggle('al-stamped', stamp || (palFigs.classList.contains('al-stamped') && !fresh))
  if (fresh) palFigs.replaceChildren(week, firstPage(false))
  else palFigs.replaceChildren(
    week,
    railFigure('al-streak', `Current streak: ${s.streak} day${s.streak === 1 ? '' : 's'}`, pressedFlowers(Math.min(1, s.streak), 1), `${s.streak}`, s.streak === 1 ? 'day kept' : 'days kept'),
    railFigure('al-solved', `Dailies solved: ${s.played}`, CAN_SVG, `${s.played}`, 'watered'),
    railFigure('al-best', `Best streak: ${s.maxStreak} day${s.maxStreak === 1 ? '' : 's'}`, ROSETTE_SVG, `${s.maxStreak}`, 'best run'),
  )
  // ...and the fold's tab is the week as a strip of the days' beds (a solved day's crop, today's seed packet), not a
  // select-like bar with a caret.
  $<HTMLSpanElement>('rail-more-week').replaceChildren(
    ...weekBeds(today, data.results).map((b) => {
      const i = document.createElement('i')
      i.className = `mw mw-${b.state}`
      i.innerHTML = `${b.plot ? cropSvg(b.plot.crop, b.plot.stage) : BARE_BED_SVG}<b aria-hidden="true">${b.short.slice(0, 1)}</b>`
      return i
    }),
  )
  const solvedThisWeek = weekBeds(today, data.results).filter((b) => b.plot).length
  $<HTMLSpanElement>('rail-more-week').setAttribute('aria-label', `This week: ${solvedThisWeek} of 7 days watered`)
  const cells: HTMLElement[] = []
  for (let i = 27; i >= 0; i--) {
    const day = new Date(Date.parse(`${today}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10)
    const cell = document.createElement('i')
    if (data.results[day] !== undefined) cell.className = 'on'
    if (day === today) cell.classList.add('today')
    cells.push(cell)
  }
  $<HTMLDivElement>('rail-cal').replaceChildren(...cells)
  // Plan item 50: the week's arc in the rail, as small boards (solved ones watered).
  $<HTMLOListElement>('rail-week').replaceChildren(
    ...weekStrip(today, data.results).map(({ day, svg }) => {
      const li = document.createElement('li')
      li.dataset.state = day.state
      li.setAttribute('aria-label', `${day.short}${day.arc ? `, ${day.arc}` : ''}: ${day.state === 'solved' ? 'solved' : day.state === 'today' ? "today's board" : day.state === 'missed' ? 'not played' : 'still to come'}`)
      li.innerHTML = `${svg}<span aria-hidden="true">${day.short}</span>`
      return li
    }),
  )
  // Bea's garden in the farm's corner: the week's seven beds, a solved day's crop at its stage, a mound otherwise.
  const beds = weekBeds(today, data.results).map((b) => {
    const i = document.createElement('i')
    i.className = `bed bed-${b.state}${b.plot?.gold ? ' gold' : ''}${b.day === today ? ' is-today' : ''}`
    // Plan item 896: today's solved bed is the day's reward, so the scene draws it ripe (its fruit showing, as the
    // panel's 'Bea's garden: a pumpkin' names it), not the week clock's 'growing' vine, which read as clutter at hero size
    i.innerHTML = b.plot ? cropSvg(b.plot.crop, b.day === today ? 'ripe' : b.plot.stage) : `<svg viewBox="0 0 28 28" aria-hidden="true"><ellipse class="bed-mound" cx="14" cy="22" rx="12" ry="5"/>${b.state === 'today' ? '<path class="bed-marker" d="M14 21V8"/><rect class="bed-packet" x="9" y="4" width="10" height="8" rx="1"/><g class="bed-sprout"><path class="bed-stem" d="M14 21V11"/><path class="bed-leaf" d="M14 16c-4 0-6-3-6-6 4 0 6 3 6 6zM14 13c4 0 6-3 6-6-4 0-6 3-6 6z"/></g>' : ''}</svg>`
    // Plan item 956: each solved bed of the week carries the survey stake Bea pulled that day, now its plant marker
    if (b.plot && b.state === 'solved') i.insertAdjacentHTML('beforeend', `<span class="bed-stake">${markerSvg()}</span>`)
    i.title = `${b.short}${b.plot ? `: ${b.plot.label}` : ''}`
    return i
  })
  renderPhoneCard(s)
  $<HTMLDivElement>('bea-crops').replaceChildren(...beds)
  $<HTMLDivElement>('bea-crops').classList.remove('bare')
}

/** Plan item 941: the phone's almanac card under the board (styles.css shows it on an upright phone only): today's date,
 *  Bea's line, the whole month with its watered days, the week's beds and the streak; a solved daily turns its head to
 *  the result (time, taps, par and the day's crop). */
function renderPhoneCard(s: ReturnType<typeof dailyStats>): void {
  const card = document.getElementById('phone-card')
  if (!card) return
  const d = new Date(`${today}T12:00:00Z`)
  $<HTMLElement>('pc-date').textContent = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const won = data.results[today]
  card.toggleAttribute('data-solved', !!won)
  const note = $<HTMLParagraphElement>('pc-note')
  note.textContent = beaNote(arcLabel(today))
  const result = $<HTMLDivElement>('pc-result')
  result.hidden = !won
  if (won) {
    const plot = weekBeds(today, data.results).find((b) => b.day === today)?.plot
    const verdict = won.taps < won.par ? 'under par' : won.taps === won.par ? 'on par' : `${won.taps - won.par} over par`
    const crop = plot ? `a ${String(plot.crop).replace(/([A-Z])/g, ' $1').toLowerCase()}` : ''
    result.setAttribute('role', 'group')
    result.setAttribute('aria-label', `Today's field watered in ${formatTime(won.timeMs)}, ${won.taps} taps, par ${won.par}${plot ? `. Planted in Bea's garden: ${crop}` : ''}`)
    result.innerHTML =
      `<span class="pc-crop" aria-hidden="true">${plot ? cropSvg(plot.crop, 'ripe') : ''}</span>` +
      `<p class="pc-won" aria-hidden="true">Watered</p>` +
      `<p class="pc-nums" aria-hidden="true"><span><b class="num">${formatTime(won.timeMs)}</b> time</span><span><b class="num">${won.taps}</b> taps</span><span><b class="num">${won.par}</b> par</span></p>` +
      `<p class="pc-verdict" aria-hidden="true">${verdict[0]!.toUpperCase()}${verdict.slice(1)}${plot ? `, and ${crop} planted` : ''}</p>`
  }
  // The month, Monday first: every day a cell, today outlined, a solved day filled with water.
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth()
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7
  $<HTMLElement>('pc-month').textContent = d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const cal: HTMLElement[] = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w) => {
    const b = document.createElement('b')
    b.textContent = w
    b.setAttribute('aria-hidden', 'true')
    return b
  })
  for (let i = 0; i < lead; i++) cal.push(document.createElement('span'))
  let watered = 0
  for (let n = 1; n <= days; n++) {
    const day = `${y}-${String(m + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`
    const i = document.createElement('i')
    i.textContent = String(n)
    i.setAttribute('aria-hidden', 'true')
    if (data.results[day] !== undefined) { i.className = 'on'; watered++ }
    if (day === today) i.classList.add('today')
    else if (day > today) i.classList.add('ahead')
    cal.push(i)
  }
  const calEl = $<HTMLDivElement>('pc-cal')
  calEl.replaceChildren(...cal)
  calEl.setAttribute('aria-label', `${d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })}: ${watered} of ${days} days watered${won ? ', today included' : ''}`)
  // The week as Bea's beds, at a size the eye can read (the strip's are 17 px).
  const row = weekBeds(today, data.results)
  const beds = $<HTMLDivElement>('pc-beds')
  beds.setAttribute('aria-label', `This week: ${row.filter((b) => b.plot).length} of 7 days watered`)
  beds.innerHTML = row
    .map((b) => `<i class="mw mw-${b.state}" aria-hidden="true">${b.plot ? cropSvg(b.plot.crop, b.plot.stage) : BARE_BED_SVG}<b>${b.short.slice(0, 3)}</b></i>`)
    .join('')
  // (a new player's page has no figures yet: Bea's first-page line stands in for three zeros, as on the rail)
  const fresh = s.played === 0 && s.maxStreak === 0
  $<HTMLDivElement>('pc-figs').classList.toggle('is-fresh', fresh)
  if (fresh) $<HTMLDivElement>('pc-figs').replaceChildren(firstPage(false))
  else $<HTMLDivElement>('pc-figs').replaceChildren(
    railFigure('al-streak', `Current streak: ${s.streak} day${s.streak === 1 ? '' : 's'}`, pressedFlowers(Math.min(1, s.streak), 1), `${s.streak}`, s.streak === 1 ? 'day kept' : 'days kept'),
    railFigure('al-solved', `Dailies solved: ${s.played}`, CAN_SVG, `${s.played}`, 'watered'),
    railFigure('al-best', `Best streak: ${s.maxStreak} day${s.maxStreak === 1 ? '' : 's'}`, ROSETTE_SVG, `${s.maxStreak}`, 'best run'),
  )
}

function showStats(): void {
  const s = dailyStats(data, today)
  // Plan item 158: on a phone (no rail) the stats sheet opens on the almanac page: the same masthead, date, sky and
  // Bea's note, copied without its ids.
  const slot = document.getElementById('stats-almanac')
  const head = document.getElementById('almanac-head')
  if (slot && head) {
    renderRail()
    const copy = head.cloneNode(true) as HTMLElement
    copy.removeAttribute('id')
    // The page's own ids go; the sky's gradient ids stay, renamed so they don't clash with the rail's.
    for (const el of copy.querySelectorAll('[id]')) if (!el.closest('svg')) el.removeAttribute('id')
    copy.innerHTML = copy.innerHTML.replace(/sk-g-al/g, 'sk-g-st')
    slot.replaceChildren(copy)
  }
  const cells: Array<[string, string]> = [
    [String(s.played), 'dailies solved'],
    [String(s.streak), 'current streak'],
    [String(s.maxStreak), 'best streak'],
    [s.averageMs === null ? '–' : formatTime(s.averageMs), 'average daily time'],
    [String(data.practiceSolved), 'practice solved'],
    [data.bestPractice.large === undefined ? '–' : formatTime(data.bestPractice.large), 'best large time'],
  ]
  // Plan item 193: this week's big valley, on its own line under the tiles (the grid keeps its two rows of three).
  {
    const week = sundayOf(today)
    const r = data.sundayResults?.[week]
    const g = data.sunday?.[week]
    $<HTMLParagraphElement>('stats-weekly').textContent = r
      ? `This week's big valley: watered in ${formatTime(r.timeMs)}, ${r.taps} taps (par ${r.par}).`
      : g && g.taps > 0
        ? `This week's big valley: ${g.taps} taps in, still drying.`
        : "This week's big valley: not started. It's under Weekly."
  }
  ui.statGrid.replaceChildren(
    ...cells.map(([value, label]) => {
      const div = document.createElement('div')
      const b = document.createElement('b')
      b.className = 'num'
      b.textContent = value
      const span = document.createElement('span')
      span.textContent = label
      div.append(b, span)
      return div
    }),
  )
  const cal: HTMLElement[] = []
  for (let i = 27; i >= 0; i--) {
    const day = new Date(Date.parse(`${today}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10)
    const solved = data.results[day] !== undefined
    const missed = !solved && i > 0 && i <= 7
    const cell = document.createElement(missed ? 'button' : 'i')
    if (solved) cell.className = 'on'
    if (day === today) cell.classList.add('today')
    cell.title = `${day}${solved ? ': solved' : ''}`
    if (missed) {
      cell.classList.add('missed')
      cell.setAttribute('aria-label', `Catch up on ${formatDay(day)}`)
      cell.title = `${formatDay(day)}: tap to catch up`
      cell.addEventListener('click', () => {
        playDay = day
        mode = 'daily'
        ui.dlgStats.close()
        openGame()
      })
    }
    cal.push(cell)
  }
  ui.streakCal.replaceChildren(...cal)
  renderGarden()
  const hot = s.streak > 1
  $<HTMLDivElement>('stats-cath').innerHTML = cathMarkup(hot ? 'delighted' : 'wink', 'face')
  $<HTMLParagraphElement>('stats-line').textContent =
    s.played === 0
      ? "Nothing yet. Today's puzzle is waiting, and the fields are thirsty."
      : hot
        ? `${s.streak} days running. The fields have never been so well kept.`
        : 'Come back tomorrow and the streak starts to grow.'
  ui.dlgStats.showModal()
}

// Close a dialog when its backdrop is tapped.
for (const dlg of [ui.dlgHelp, ui.dlgStats, ui.dlgWin]) {
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close()
  })
}
ui.dlgHelp.addEventListener('close', () => {
  if (!data.seenHelp) {
    data.seenHelp = true
    save(data)
  }
})

// ---- mode switching ---------------------------------------------------------------------------------

function switchMode(next: Mode): void {
  if (next === mode) return
  pauseClock()
  mode = next
  if (next === 'daily') playDay = today
  openGame()
}

function playLevel(n: number): void {
  pauseClock()
  level = n
  openGame()
}

function renderLevels(): void {
  const results = data.orchard ?? {}
  const open = unlockedLevel(results)
  ui.levels.replaceChildren()
  for (let n = 1; n <= ORCHARD_LEVELS; n++) {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.level = String(n)
    const r = results[n]
    // Plan item 37: each level is a tree. Locked: a sapling; open: in leaf; solved: in blossom; a
    // three-drop solve: in fruit. The current tree glows with Cath beside it.
    const state = n > open ? 'locked' : !r ? 'open' : r.drops === 3 ? 'fruit' : 'blossom'
    b.innerHTML = treeSvg(n, state)
    const num = document.createElement('span')
    num.className = 'tree-n'
    num.textContent = String(n)
    b.append(num)
    b.disabled = n > open
    b.classList.toggle('done', !!r)
    b.setAttribute('aria-label', `Orchard ${n}, ${orchardName(n)}${r ? `, ${r.drops} drops` : n > open ? ', locked' : ''}`)
    if (n === level) {
      b.setAttribute('aria-current', 'true')
      const cath = document.createElement('span')
      cath.className = 'tree-cath'
      cath.setAttribute('aria-hidden', 'true')
      cath.innerHTML = cathMarkup('wink', 'face')
      b.append(cath)
    }
    ui.levels.append(b)
  }
}

ui.levels.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-level]')
  if (b && !b.disabled && Number(b.dataset.level) !== level) playLevel(Number(b.dataset.level))
})

function newPractice(): void {
  pauseClock()
  delete data.practice[size]
  openGame()
}

ui.tabDaily.addEventListener('click', () => switchMode('daily'))
ui.tabPractice.addEventListener('click', () => switchMode('practice'))
ui.tabOrchard.addEventListener('click', () => {
  if (mode !== 'orchard') level = unlockedLevel(data.orchard ?? {})
  switchMode('orchard')
})
function practicePuzzle(seed: string, forSize: Size): Puzzle {
  return workshopPuzzle(seed) ?? generatePuzzle(isWorkshopSeed(seed) ? newPracticeSeed() : seed, { radius: SIZE_RADIUS[forSize] })
}

function playCode(text: string): boolean {
  const layout = parseLayout(text)
  if (layout) {
    const p = workshopPuzzle(workshopSeed(encodeLayout(layout)))
    if (!p) return false
    pauseClock()
    size = (Object.keys(SIZE_RADIUS) as Size[]).find((k) => SIZE_RADIUS[k] === layout.radius) ?? size
    data.practice[size] = blankGame(p)
    openGame()
    return true
  }
  const parsed = parseBoardCode(text)
  if (!parsed) return false
  pauseClock()
  size = parsed.size
  data.practice[size] = blankGame(generatePuzzle(parsed.seed, { radius: SIZE_RADIUS[size] }))
  openGame()
  return true
}

/** The seasonal event strip: five limited boards while an event runs (?event=spring|autumn previews one). */
function renderEvent(): void {
  const forced = new URLSearchParams(location.search).get('event')
  const ev = eventOn(forced === 'spring' ? `${today.slice(0, 4)}-04-05` : forced === 'autumn' ? `${today.slice(0, 4)}-10-05` : today)
  const el = $<HTMLElement>('season-event')
  el.hidden = !ev
  if (!ev) return
  const done = data.eventDone?.[ev.id] ?? []
  const title = document.createElement('span')
  title.className = 'event-title'
  title.textContent = `${ev.crop} ${ev.name}: solve all 5 for an exclusive ${ev.cropName}${data.eventCrops?.includes(ev.id) ? ' (earned)' : ` (${done.length}/5)`}`
  el.replaceChildren(
    title,
    ...ev.boards.map((b, i) => {
      const chip = document.createElement('span')
      chip.className = `pick${done.includes(i) ? ' done' : ''}`
      const play = document.createElement('button')
      play.type = 'button'
      play.textContent = `${i + 1}${done.includes(i) ? ' ✓' : ''} ${b.size}`
      play.addEventListener('click', () => playCode(b.code))
      chip.append(play)
      return chip
    }),
  )
}

/** Bea's picks shelf: saved board codes as chips; tap one to play it, the cross removes it. */
function renderPicks(): void {
  renderEvent()
  const picks = data.picks ?? []
  ui.picks.hidden = picks.length === 0
  ui.picks.replaceChildren(
    ...picks.map((code) => {
      const chip = document.createElement('span')
      chip.className = 'pick'
      const play = document.createElement('button')
      play.type = 'button'
      play.textContent = code
      play.addEventListener('click', () => playCode(code))
      const del = document.createElement('button')
      del.type = 'button'
      del.className = 'pick-x'
      del.textContent = '×'
      del.setAttribute('aria-label', `Remove ${code}`)
      del.addEventListener('click', () => {
        data.picks = (data.picks ?? []).filter((c) => c !== code)
        save(data)
        renderPicks()
      })
      chip.append(play, del)
      return chip
    }),
  )
}

ui.codebar.addEventListener('submit', (e) => {
  e.preventDefault()
  const input = $<HTMLInputElement>('code-input')
  if (!playCode(input.value)) {
    ui.toast.textContent = 'That is not a board code. It looks like M-abc123-xyz789.'
    return
  }
  input.value = ''
  ui.boardSheet.close()
})
// Plan item 39: Practice's board tools live in one "Board" chip's sheet, so the board keeps the screen.
ui.btnBoard.addEventListener('click', () => ui.boardSheet.showModal())
$<HTMLButtonElement>('board-sheet-close').addEventListener('click', () => ui.boardSheet.close())
ui.boardSheet.addEventListener('click', (e) => {
  // A tap on the backdrop (the dialog box itself, outside its body) closes the sheet.
  if (e.target === ui.boardSheet) ui.boardSheet.close()
  else if ((e.target as HTMLElement).closest('.pick button:not(.pick-x)')) ui.boardSheet.close()
})
$<HTMLButtonElement>('btn-pick').addEventListener('click', () => {
  const code = boardCode(puzzle.seed) ?? workshopCode(puzzle.seed)
  if (!code) return
  const picks = (data.picks ?? []).filter((c) => c !== code)
  data.picks = [code, ...picks].slice(0, 8)
  save(data)
  renderPicks()
  ui.toast.textContent = `Saved ${code} to Bea's picks.`
})
$<HTMLButtonElement>('btn-code').addEventListener('click', async () => {
  const code = boardCode(puzzle.seed) ?? workshopCode(puzzle.seed)
  if (!code) return
  try {
    await navigator.clipboard.writeText(code)
    ui.toast.textContent = `Copied ${code}. Send it to a friend to play the same board.`
  } catch {
    ui.toast.textContent = `Board code: ${code}`
  }
})
ui.sizes.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-size]')
  if (!target) return
  const next = target.dataset.size as Size
  ui.boardSheet.close()
  if (next === size) return
  pauseClock()
  size = next
  openGame()
})
ui.btnTip.addEventListener('click', () => {
  if (mode === 'daily' || game.solved || game.hinted) return
  const spring = puzzle.cells.find((c) => c.kind === 'spring') ?? puzzle.cells[0]!
  let pick = -1
  let best = Infinity
  puzzle.cells.forEach((c, i) => {
    if (c.kind !== 'channel' || c.fixed || c.reservoir || tapsToSolve(c) === 0) return
    const d = hexDistance(c, spring)
    if (d < best) {
      best = d
      pick = i
    }
  })
  if (pick < 0) return
  game.hinted = true
  board.pulse(pick)
  flashHint("Cath: this one's facing the wrong way.")
  save(data)
  render()
})
ui.btnNew.addEventListener('click', () => {
  if (mode === 'daily' || mode === 'orchard' || mode === 'sunday') showWin()
  else newPractice()
})
const soundBtn = $<HTMLButtonElement>('btn-sound')
soundBtn.setAttribute('aria-pressed', String(!isMuted()))
soundBtn.addEventListener('click', () => {
  setMuted(!isMuted())
  soundBtn.setAttribute('aria-pressed', String(!isMuted()))
})
$<HTMLButtonElement>('btn-help').addEventListener('click', () => ui.dlgHelp.showModal())
$<HTMLButtonElement>('btn-stats').addEventListener('click', showStats)
$<HTMLButtonElement>('btn-rail-stats').addEventListener('click', showStats)
$<HTMLButtonElement>('tab-weekly').addEventListener('click', () => switchMode('sunday'))

// Focus rings on the board only for keyboard players; a tap focuses the tile too, and a ring there
// would look like a selection.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.body.classList.add('keyboard')
})
document.addEventListener('pointerdown', () => document.body.classList.remove('keyboard'))

// ---- the first-week climb (plan item 653) ------------------------------------------------------------

/** What she says as the lesson's field blooms when the climb comes next. */
const LESSON_CLIMB_DONE = "That's all there is to it: every tile watered, nothing spilling. Three small fields to warm up, then today's."
function climbAfterLesson(): boolean {
  return mode === 'daily' && !params.has('lesson') && climbDue(data)
}
function finishClimb(): void {
  data.climb = Math.max(data.climb ?? 0, climbAt + 1)
  data.climbGame = undefined
  const last = climbAt + 1 >= CLIMB.length
  if (last) data.climbDone = true
  save(data)
  board.celebrate()
  playWin()
  ui.announce.textContent = last ? "Watered. Here comes today's puzzle." : 'Watered. Here comes a bigger field.'
  const at = climbAt
  // (a tick later: the turn's render() runs after finish(), and its solve reaction would talk over her line)
  if (!last) window.setTimeout(() => mode === 'climb' && climbAt === at && host.say('delighted', CLIMB[at]!.bloom), 0)
  window.setTimeout(() => {
    if (mode !== 'climb' || climbAt !== at) return
    if (last) leaveClimb()
    else openGame()
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 600 : 1600)
}
/** On to today's daily, the climb finished or skipped; it doesn't come back. */
function leaveClimb(): void {
  data.climbDone = true
  data.climbGame = undefined
  mode = 'daily'
  playDay = today
  openGame()
  host.say('delighted', climbDailyLine(arcLabel(today)))
}
$<HTMLButtonElement>('btn-climb-skip').addEventListener('click', () => {
  if (mode === 'climb') leaveClimb()
})

// ---- the first-visit lesson -------------------------------------------------------------------------

/** The lesson's step while it runs, else -1. */
let lessonStep = -1
/** Plan item 590: Cath's margin note in the lesson notebook, one for each tap made (the last once it's watered). */
const FIELD_NOTES = [
  'Spring\'s full. The bend is in the way.',
  'Water\'s moving. Line up the channel next.',
  'Nearly there. Turn the field to face it.',
  'Watered. Today\'s puzzle is next.',
]
/** The lesson tiles the water has reached so far (each gets its ring once). */
let lessonWet = new Set<number>()
function startLesson(): void {
  const lp = lessonPuzzle()
  lessonStep = 0
  document.body.classList.add('in-lesson')
  paintValley('lesson')
  board = new Board(ui.board, lp, {
    onTurn: (index) => {
      const r = lessonTap(lp.cells, lessonStep, index)
      if (!r.accepted) {
        flashHint('Tap the glowing tile.')
        return
      }
      const before = wetCount
      const flow = board.refresh(index)
      wetCount = flow.wet.size
      // Plan item 170: a ring breaks on each tile the water reaches for the first time.
      for (const i of flow.wet) if (!lessonWet.has(i)) lessonRing(i)
      lessonWet = new Set(flow.wet)
      playTurn()
      playWater(wetCount - before, wetCount / lp.cells.length)
      lessonStep = r.step
      if (r.solved) {
        board.celebrate()
        playWin()
        markLessonTarget(-1)
        markLessonCard(LESSON_STEPS.length)
        host.say('delighted', climbAfterLesson() ? LESSON_CLIMB_DONE : LESSON_DONE)
        ui.announce.textContent = 'Watered. Here comes today\'s puzzle.'
        // Plan item 134: on to today's daily in about a second (it waited 2.6 s); item 170: 1 s, so the board is up by 1.5.
        // (750 ms, was 1000: the daily's board build after it took a slow CI past runnel-lesson-close's 1.5 s handover)
        window.setTimeout(endLesson, matchMedia('(prefers-reduced-motion: reduce)').matches ? 500 : 750)
      } else showLessonStep()
    },
    onToggleLock: () => flashHint('No need to pin anything yet. Tap the glowing tile.'),
  })
  lessonWet = new Set(computeFlow(lp.cells).wet)
  wetCount = lessonWet.size
  showLessonStep()
}
/** Plan item 170: the flourish as the water reaches a lesson tile: a ring breaking out from its centre. */
function lessonRing(index: number): void {
  const cell = ui.board.querySelectorAll<SVGGElement>('.tiles > g.cell')[index]
  const tile = cell?.querySelector<SVGPolygonElement>('polygon.tile')
  if (!cell || !tile) return
  const b = tile.getBBox()
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
  ring.setAttribute('class', 'lesson-ring')
  ring.setAttribute('cx', String(b.x + b.width / 2))
  ring.setAttribute('cy', String(b.y + b.height / 2))
  ring.setAttribute('r', String(Math.min(b.width, b.height) * 0.42))
  cell.append(ring)
  window.setTimeout(() => ring.remove(), 900)
}
function showLessonStep(): void {
  markLessonCard(lessonStep)
  const s = LESSON_STEPS[lessonStep]
  if (!s) return
  host.say(s.expression, s.ask)
  markLessonTarget(s.target)
}
function markLessonTarget(index: number): void {
  const tiles = ui.board.querySelectorAll<SVGGElement>('.tiles > g.cell')
  tiles.forEach((t, i) => t.classList.toggle('lesson-target', i === index))
  if (index >= 0) tiles[index]?.focus({ preventScroll: true })
  placeValleyCath()
  placeLessonHand()
}

/** Plan item 134: Cath's hand (her jacket's green at the cuff) taps the lesson's glowing tile, so the lesson shows
 *  rather than tells. Its fingertip sits on the tile's centre; it goes when the lesson does. */
const HAND_SVG = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M30 60c-7-1-12-6-14-12l-4-11c-1-3 1-5 3-5s3 1 4 3l3 6V12c0-3 2-5 4-5s4 2 4 5v14c0-2 2-4 4-4s4 2 4 4v2c0-2 2-4 4-4s4 2 4 4v3c0-2 2-3 4-3s3 2 3 4v12c0 10-6 17-15 17z" fill="#fbe3d2" stroke="#3b2a20" stroke-width="2.4" stroke-linejoin="round"/><path d="M27 54h18l1 10H26z" fill="#5f7a3a" stroke="#3b2a20" stroke-width="2.4" stroke-linejoin="round"/></svg>'
function placeLessonHand(): void {
  const stage = document.querySelector<HTMLElement>('.stage')
  const target = ui.board.querySelector<SVGGElement>('.tiles > g.cell.lesson-target')
  let hand = document.getElementById('lesson-hand')
  if (!stage || !target || (lessonStep < 0 && coachStep < 0)) {
    hand?.remove()
    return
  }
  if (!hand) {
    hand = document.createElement('span')
    hand.id = 'lesson-hand'
    hand.className = 'lesson-hand'
    hand.setAttribute('aria-hidden', 'true')
    hand.innerHTML = HAND_SVG
    stage.append(hand)
  }
  const st = stage.getBoundingClientRect()
  const t = target.getBoundingClientRect()
  hand.style.setProperty('--hx', `${Math.round(t.left + t.width / 2 - st.left)}px`)
  hand.style.setProperty('--hy', `${Math.round(t.top + t.height / 2 - st.top)}px`)
  // Plan item 934: the coach's pin step presses and holds.
  hand.toggleAttribute('data-hold', coachStep === 1)
  const ring = document.getElementById('coach-ring')
  if (ring) {
    ring.style.setProperty('--hx', `${Math.round(t.left + t.width / 2 - st.left)}px`)
    ring.style.setProperty('--hy', `${Math.round(t.top + t.height / 2 - st.top)}px`)
    ring.style.setProperty('--d', `${Math.round(Math.max(72, Math.min(t.width, t.height) * 0.94))}px`)
  }
}

// ---- plan item 934: the first-day coach on the daily's board ----

let coachStep = -1
let coachTarget = -1
const COACH_ON = !navigator.webdriver || new URLSearchParams(location.search).has('coach')
/** Shows the coach's step (`step`, or the current one): rings its tile, says its line, lights the fields bar on the
 *  last step. `turned` is the tile just turned (the pin step prefers it). */
function showCoach(turned: number, step = coachStep): void {
  coachStep = step
  if (step < 0) {
    document.getElementById('coach-ring')?.remove()
    delete document.body.dataset.coach
    ui.progress.removeAttribute('data-coach')
    return
  }
  // (step 1 keeps its tile until it is turned right: a fresh pick after each tap could hop to another tile)
  const target = step === 1 ? pinTile(puzzle.cells, turned) : step === 0 && coachTarget >= 0 ? coachTarget : frontierTile(puzzle.cells)
  coachTarget = target
  if (step === 1 && target < 0) return showCoach(-1, 2)
  // (a field the water already reaches ends it: the third step is done)
  if (step === 2) {
    const wet = computeFlow(puzzle.cells).wet
    if (puzzle.cells.some((c, i) => c.kind === 'field' && wet.has(i))) return endCoach()
  }
  const s = COACH_STEPS[step]!
  host.say(s.expression, s.ask)
  document.body.dataset.coach = String(step + 1)
  ui.progress.toggleAttribute('data-coach', step === 2)
  const stage = document.querySelector<HTMLElement>('.stage')
  if (stage && !document.getElementById('coach-ring')) {
    const ring = document.createElement('span')
    ring.id = 'coach-ring'
    ring.className = 'coach-ring'
    ring.setAttribute('aria-hidden', 'true')
    stage.append(ring)
  }
  const tiles = ui.board.querySelectorAll<SVGGElement>('.tiles > g.cell')
  tiles.forEach((t, i) => t.classList.toggle('lesson-target', i === target))
  const ring = document.getElementById('coach-ring')
  if (ring) ring.hidden = target < 0
  // (twice: the board can still be settling into its frame on the first frame of a load)
  requestAnimationFrame(() => {
    placeLessonHand()
    placeValleyCath()
  })
  window.setTimeout(placeLessonHand, 300)
}
function coachAfterTurn(index: number, flow: { wet: Set<number> }): void {
  if (coachStep < 0 || flow.wet.size === 0) return
  const fields = puzzle.cells.some((c, i) => c.kind === 'field' && flow.wet.has(i))
  if (coachStep === 0 && turnDone(puzzle.cells, coachTarget)) return showCoach(coachTarget, 1)
  if (coachStep === 2 && fields) return endCoach()
  if (coachStep !== 1) showCoach(index)
}
function endCoach(): void {
  coachStep = -1
  data.dailyCoach = true
  save(data)
  delete document.body.dataset.coach
  ui.progress.removeAttribute('data-coach')
  document.getElementById('coach-ring')?.remove()
  ui.board.querySelectorAll('.tiles > g.cell.lesson-target').forEach((t) => t.classList.remove('lesson-target'))
  placeLessonHand()
  if (!game.solved) host.say(COACH_DONE.expression, COACH_DONE.ask)
}
addEventListener('resize', () => placeLessonHand())
const escapeText = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** Plan item 77: the lesson card ticks off the taps done and lights the one to do now. */
function markLessonCard(step: number): void {
  const card = document.getElementById('lesson-card')
  if (!card) return
  card.hidden = step < 0
  // Plan item 91: the hint may have been written before the card showed; drop its sky label (Up next carries it).
  const skyLead = `${boardSky(puzzle.seed).label}. `
  if (!card.hidden && ui.hint.textContent?.startsWith(skyLead)) ui.hint.textContent = ui.hint.textContent.slice(skyLead.length)
  // Up next: today's daily, with its sky painted (the HUD already holds both for the board under the lesson).
  const next = document.getElementById('lc-next')
  if (next && step >= 0 && !next.dataset.filled) {
    next.dataset.filled = '1'
    // Plan item 326: the day on its own line under "Up next" (no dot: the column is too narrow for one line, and a wrap left the dot dangling).
    next.innerHTML = `<span class="lc-next-sky">${(document.getElementById('hud-sky')?.innerHTML ?? '').replace(/sk-g/g, 'sk-g-next')}</span><span><small>Up next <span class="lc-next-day">${upNextDay(today)}</span></small><b>${upNextTitle(ui.hudTitle.textContent ?? '')}</b><span>${escapeText(boardSky(puzzle.seed).label)}</span></span>`
    // Plan item 653: on a first visit three small warm-up fields come before the daily.
    if (climbAfterLesson()) next.innerHTML = `<span class="lc-next-sky">${(document.getElementById('hud-sky')?.innerHTML ?? '').replace(/sk-g/g, 'sk-g-next')}</span><span><small>Up next</small><b><span class="unt-head">First&nbsp;fields</span></b><span>Three small fields, then today's daily</span></span>`
  }
  // Plan item 590: the field notes: a pencil tally of the taps and Cath's margin note for where the water is.
  const taps = Math.max(0, Math.min(LESSON_STEPS.length, step))
  const marks = document.getElementById('lc-fn-marks')
  if (marks) marks.textContent = '|'.repeat(taps)
  const of = document.getElementById('lc-fn-of')
  if (of) of.textContent = `${taps} of ${LESSON_STEPS.length}`
  const line = document.getElementById('lc-fn-line')
  if (line) line.textContent = taps >= LESSON_STEPS.length && climbAfterLesson() ? 'Watered. Three small fields next.' : (FIELD_NOTES[Math.min(FIELD_NOTES.length - 1, taps)] ?? '')
  card.querySelectorAll<HTMLLIElement>('.lc-steps li').forEach((li, i) => {
    const done = i < step || step >= LESSON_STEPS.length
    li.classList.toggle('done', done)
    // Plan item 176: at D a finished step is struck through in pencil on the notebook page.
    if (done) li.dataset.ticked = ''
    else delete li.dataset.ticked
    li.classList.toggle('now', i === step)
    if (i === step) li.setAttribute('aria-current', 'step')
    else li.removeAttribute('aria-current')
  })
}
function endLesson(): void {
  if (lessonStep < 0) return
  // Plan item 653: a first visit climbs three short fields before the daily (`?lesson`, a replay, goes to the daily).
  const climb = climbAfterLesson()
  if (!climb) flyDailyCard()
  markLessonCard(-1)
  lessonStep = -1
  document.body.classList.remove('in-lesson')
  data.seenHelp = true
  if (climb) {
    mode = 'climb'
    data.climb ??= 0
  }
  save(data)
  openGame()
  // Plan item 170: the camera pulls back from the lesson's close field to today's board in the same valley.
  ui.board.classList.remove('pull-back')
  void ui.board.getBoundingClientRect()
  ui.board.classList.add('pull-back')
  window.setTimeout(() => ui.board.classList.remove('pull-back'), 1000)
}

/** Plan item 134: the lesson hands over to today's daily with its weather card: the Up next card lifts from the
 *  lesson column (or the middle of the screen on a phone, where it isn't shown), flies to the centre and fades as
 *  the daily opens behind it. Under reduced motion it only fades. */
function flyDailyCard(): void {
  const src = document.getElementById('lc-next')
  if (!src?.innerHTML) return
  const r = src.getBoundingClientRect()
  const card = document.createElement('div')
  card.className = 'daily-fly'
  card.setAttribute('aria-hidden', 'true')
  card.innerHTML = src.innerHTML
  const w = r.width || Math.min(300, innerWidth - 64)
  const from = r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight * 0.6 }
  card.style.setProperty('--w', `${Math.round(w)}px`)
  card.style.setProperty('--fx', `${Math.round(from.x - innerWidth / 2)}px`)
  card.style.setProperty('--fy', `${Math.round(from.y - innerHeight / 2)}px`)
  document.body.append(card)
  window.setTimeout(() => card.remove(), 1300)
}

/** Plan item 462: the daily under the lesson is today's, so on its own day it says 'today', not the weekday it is
 * ('Up next Monday' read as next week on a Monday); a daily from another day keeps its weekday. */
function upNextDay(day: string): string {
  return day === utcDateString(new Date()) ? 'today' : new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })
}

/** Critique 2026-11-04 (item 126): "Daily #37 · Wed, Nov 4" may wrap only at a dot, never inside the date. */
function upNextTitle(title: string): string {
  // Plan item 138: the daily's number on its own line and the date with its sky under it, so no line ends on a dot.
  // Plan item 364: the day is the kicker's own line ('Up next Friday'), so the title drops its 'Fri, Nov 13'.
  const parts = title
    .split(' · ')
    .filter((part, i) => i === 0 || !/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/.test(part))
    .map((part) => escapeText(part).replace(/ /g, '&nbsp;'))
  if (parts.length < 2) return parts.join('')
  return `<span class="unt-head">${parts[0]}</span><span class="unt-rest">${parts.slice(1).join(' · ')}</span>`
}

// ---- start ------------------------------------------------------------------------------------------

const params = new URLSearchParams(location.search)
// Plan item 116: `?keyart` is the site poster's frame (scripts/keyart.mjs): the valley and the board alone, no
// header, stats, host line or buttons (styles.css "key art").
if (params.has('keyart')) document.documentElement.dataset.keyart = ''
if (params.get('mode') === 'practice') mode = 'practice'
if (params.get('mode') === 'sunday') mode = 'sunday'
if (params.get('mode') === 'orchard') {
  mode = 'orchard'
  level = unlockedLevel(data.orchard ?? {})
}
// A first visit learns on the board, not from a rules sheet (plan item 22): `?lesson` replays it.
const lessonNow = ((!data.seenHelp && !params.has('nohelp')) || params.has('lesson')) && !params.has('climb')
// Plan item 653: a climb left part-way resumes on the next visit (`?climb` starts it, for the tests).
if (mode === 'daily' && !lessonNow && (params.has('climb') || (climbDue(data) && data.climb !== undefined && !params.has('nohelp')))) {
  mode = 'climb'
  data.climb ??= 0
}
openGame()
if (lessonNow) startLesson()
// Screenshot hook: `?shotwin` finishes the board straight away so the win dialog can be shot. It plays as a solve
// on par (with no taps it read '0 taps, 41 under par'); `?shotwin` saves nothing (store.ts `frozen`).
if (params.has('shotwin')) shotWin()
function shotWin(): void {
  if (!game.solved && game.taps === 0) game.taps = puzzle.par
  // Plan item 627: and a time a solve would take (the shot read '0:00 time': the hook kept no clock; a real solve does)
  if (!game.solved && game.elapsedMs === 0) game.elapsedMs = 134_000
  // Plan item 620: the shot shows the board as a solve leaves it, every channel running (it finished a dry board,
  // so the card said 'Every field is watered.' over dry channels). Rotation 0 is each tile's solution.
  if (!game.solved) {
    puzzle.cells.forEach((c) => {
      c.locked = false
      c.rot = 0
    })
    game.rots = puzzle.cells.map((c) => c.rot)
    board = new Board(ui.board, puzzle, { onTurn, onToggleLock })
    wetCount = computeFlow(puzzle.cells).wet.size
  }
  finish()
  // and Cath says her solve line (the bubble kept her greeting beside the solved card)
  host.react(1, true)
  render()
  // Plan item 992: the valley's folk are laid out after this first render (it found no #valley-folk to tell her stop
  // to), so every solved shot left Cath at the spring house; once they're there, render again and she walks down to
  // Bea's garden as on a real solve.
  window.setTimeout(render, 1200)
}
// Screenshot hook: `?shotsolve` sets every piece to its solution except the first turnable one next to
// the spring, which is left one clockwise tap away (marked `data-last`), so a single tap shows the whole
// river running out across the board and the win. Nothing is saved until that tap.
if (params.has('shotsolve')) shotSolve()
function shotSolve(): void {
  if (game.solved) return
  const spring = puzzle.cells.findIndex((c) => c.kind === 'spring')
  const near = (i: number) => Math.abs(puzzle.cells[i]!.q - puzzle.cells[spring]!.q) + Math.abs(puzzle.cells[i]!.r - puzzle.cells[spring]!.r)
  const candidates = puzzle.cells
    .map((_, i) => i)
    .filter((i) => {
      const c = puzzle.cells[i]!
      // Not a bridge: turned, its crossing channel can still carry water, so it would not be the dry last tile.
      return c.kind !== 'stone' && c.kind !== 'spring' && !c.fixed && !c.reservoir && !c.bridge && rotateMask(c.solved, 1) !== c.solved
    })
    .sort((a, b) => near(a) - near(b))
  // The nearest tile that one turn back really leaves dry (on some boards a turned tile still meets the water), and
  // first one that leaves a field dry with it (E2E red on 40943578d: on 2026-12-11's practice board the nearest such
  // tile dried only itself, so no crop wilted for the revive spec).
  const dries = (i: number, field: boolean) => {
    puzzle.cells.forEach((c, j) => (c.rot = j === i ? 5 : 0))
    const wet = computeFlow(puzzle.cells).wet
    return !wet.has(i) && (!field || puzzle.cells.some((c, j) => c.kind === 'field' && !c.reservoir && !wet.has(j)))
  }
  const last = candidates.find((i) => dries(i, true)) ?? candidates.find((i) => dries(i, false))
  puzzle.cells.forEach((c, i) => {
    c.locked = false
    c.rot = i === last ? 5 : 0
  })
  // (the saved turns follow, so a reload after the tap restores the solved board, not the scrambled one)
  game.rots = puzzle.cells.map((c) => c.rot)
  board = new Board(ui.board, puzzle, { onTurn, onToggleLock })
  wetCount = computeFlow(puzzle.cells).wet.size
  if (last !== undefined) ui.board.querySelectorAll('.tiles > g.cell')[last]?.setAttribute('data-last', '')
}

// Plan item 39's e2e: under webdriver, set the board one tap from solved (the tile is marked `data-last`).
// Plan item 478's shots: `tapsLeft()` gives each tile's clockwise taps to its solution, so a script can solve by hand.
if (navigator.webdriver)
  (window as unknown as { runnelTest: object }).runnelTest = {
    nearlySolve: shotSolve,
    // plan item 906: Cath's walk to a stop, without the water (render() sets it back from the board's share)
    walkTo: (stop: number) => {
      const folk = document.getElementById('valley-folk')
      if (folk) folk.dataset.walkStop = String(stop)
      scheduleValleyPlace()
    },
    tapsLeft: () => puzzle.cells.map((c) => (c.kind === 'stone' || c.fixed ? 0 : tapsToSolve(c))),
  }

function workshopCode(seed: string): string | null {
  return isWorkshopSeed(seed) ? seed.slice('workshop-'.length) : null
}

const workshop = initWorkshop({
  play: (code) => playCode(code),
  share: (code) => {
    // Share the card too when the last win card was this board's.
    ui.toast.textContent = ''
    void shareOut(workshopShareText(code), cardCode === code ? cardBlob : null).then(() => {
      const st = document.getElementById('ws-status')
      if (st && ui.toast.textContent) st.textContent = ui.toast.textContent === 'Copied to clipboard.' ? `Copied. Send ${code} to a friend.` : ui.toast.textContent
    })
  },
  picks: () => data.picks ?? [],
  tested: (code) => (data.workshopSolved ?? []).includes(code),
  toast: (t) => (ui.toast.textContent = t),
})

for (const slot of ['week-slot', 'pal-week']) mountWeekChip(document.getElementById(slot), 'Runnel', document, saveView())
// Plan item 941: the foot's almanac strip opens the page: a tap scrolls the phone's almanac card into view.
{
  const strip = document.getElementById('phone-almanac')
  const go = () => document.getElementById('phone-card')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  // (the chevron is the button; the rest of the strip answers a tap too)
  strip?.addEventListener('click', go)
}
