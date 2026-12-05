import '../../shared/ui/base.css'
import './fonts.css'
import './tokens.css'
import './styles.css'
import '../../shared/cath/cath.css'
import { watchCathLines } from '../../shared/cath/lines'
import { cathSvg, type CathExpression } from '../../shared/cath/cath'
import { SCREEN_POSE } from '../../shared/cath/screenposes'
import { startField } from './hero'
import { cards, counters, kinetic, pulse, shippedLine, viewTransitionNames, words } from './fx'
import { startPosterPlay } from '../../site/src/posterplay'
import { loadStudio, renderStudio } from './studio'

// Plan item 442: her line weight at small sizes, including a figure prerendered into the page.
watchCathLines()

// Every page (the home page and each /work/<id>/ case study) runs this. The HTML is complete without
// it; this adds the shader field, the kinetic type and the motion.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

document.querySelectorAll<HTMLElement>('.cell').forEach((el, i) => el.style.setProperty('--order', String(i)))
viewTransitionNames(document)

const field = document.querySelector<HTMLCanvasElement>('#field')
// Automated browsers skip the shader (software WebGL is slow) unless ?field asks for it, for screenshots.
if (field && (!navigator.webdriver || location.search.includes('field'))) startField(field, reduced, { force: location.search.includes('field') })

// Plan item 23: the hero's right half is the studio's work, with Cath (the face of every game) in front.
const heroCath = document.querySelector<HTMLElement>('#hero-cath')
// Built into the page at build time (scripts/build-site.ts); drawn here only if it isn't there.
if (heroCath && !heroCath.firstElementChild) heroCath.innerHTML = cathSvg({ framing: 'full', expression: 'smirk', pose: SCREEN_POSE['site:portfolio'], animate: !reduced })
// Reduced motion: the built-in drawing stops her idle (blink, breath, sway).
if (reduced) heroCath?.querySelector('svg.cath')?.classList.remove('cath-animate')

const h1 = document.querySelector<HTMLElement>('[data-kinetic]')
if (h1) kinetic(h1, reduced)
words(document)
cards(document)
counters(document, reduced)
void pulse(document.querySelector<HTMLElement>('#pulse-text'))

document.documentElement.classList.add('ready')

// Plan item 38: the header turns solid glass once the page has scrolled (styles.css `.top.is-scrolled`).
const top = document.querySelector<HTMLElement>('.top')
if (top) {
  const mark = () => top.classList.toggle('is-scrolled', window.scrollY > 4)
  mark()
  window.addEventListener('scroll', mark, { passive: true })
}

// Plan item 145: the hero's game prints play. Plan item 454: at D (a pointer that hovers) only the print pointed at or
// focused plays, and Cath turns to it, points, and names it; on a phone they play in turn.
// Plan item 715: until a print is first pointed at or focused, the desktop wall tours: the prints play in turn and
// Cath presents each (the wall read as four stills with Cath pointing at nothing); from then on, item 454's rule.
const wall = matchMedia('(min-width: 1100px) and (hover: hover)')
const showCards = [...document.querySelectorAll<HTMLAnchorElement>('.hero-show .show-card')]
let touring = true
let present: ((card: HTMLElement | null) => void) | null = null
startPosterPlay(
  showCards.flatMap((card) => {
    const game = (['cathnivore', 'runnel', 'hedgerow', 'nightshift'] as const).find((id) => card.dataset.game === id)
    return game ? [{ poster: card, art: card, game }] : []
  }),
  {
    hoverOnly: () => wall.matches && !touring,
    onPlay: (e) => {
      if (touring && wall.matches) present?.(e?.poster ?? null)
      if (!wall.matches) phoneSay(e?.game ?? null)
    },
  },
)
if (heroCath) fitHost(heroCath)
if (heroCath) present = presentWork(heroCath, showCards, () => (touring = false))
void shipped(document.querySelector<HTMLElement>('#shipped-text'))
void studio(document.querySelector<HTMLElement>('#studio'))

/** Plan item 831: at D Cath is the wall's host, as tall as the hero lets her stand: from the prints' top down to just
 *  above the studio band (or the numbers), 178 px wide (444 tall) at the least and 285 (711, 1.6x) at the most. The
 *  prints give her the width (`--cw` reads `--cath-w`). Set on load, on resize and when the band fills in. */
function fitHost(cath: HTMLElement): void {
  const show = cath.closest<HTMLElement>('.hero-show')
  if (!show) return
  const ASPECT = 444 / 178 // her full-length drawing's height over its width
  const fit = () => {
    if (!matchMedia('(min-width: 1100px)').matches) {
      show.style.removeProperty('--cath-w')
      show.style.removeProperty('--cath-top')
      return
    }
    const band = document.querySelector<HTMLElement>('#studio:not([hidden])') ?? document.querySelector<HTMLElement>('.hero .stats')
    if (!band) return
    const s = show.getBoundingClientRect()
    const top = s.top + s.height * 0.02
    // her dais and contact shadow run about 6% past her boots; keep them 16 px clear of the band
    const room = (band.getBoundingClientRect().top - 16 - top) / 1.06
    const w = Math.max(178, Math.min(285, room / ASPECT))
    show.style.setProperty('--cath-w', `${Math.round(w)}px`)
    show.style.setProperty('--cath-top', '2%')
  }
  fit()
  addEventListener('resize', fit)
  const band = document.querySelector('#studio')
  if (band) new MutationObserver(fit).observe(band, { attributes: true, attributeFilter: ['hidden'] })
}

/** Wires Cath to the wall; returns how the tour presents a print (null: back to rest). `endTour` runs on the first
 *  point or focus on a print. */
function presentWork(cath: HTMLElement, cards: HTMLElement[], endTour: () => void): (card: HTMLElement | null) => void {
  const say = document.querySelector<HTMLElement>('#show-say .show-say-text')
  const rest = say?.textContent ?? ''
  const resting = cath.innerHTML
  let current: HTMLElement | null = null
  let leaveTimer = 0
  const face = (card: HTMLElement | null) => {
    clearTimeout(leaveTimer)
    if (card === current) return
    current = card
    if (!card || !wall.matches) {
      cath.innerHTML = resting
      delete cath.dataset.facing
      delete cath.dataset.cathPoints
      cath.closest('.hero-show')?.removeAttribute('data-far')
      if (say) say.textContent = rest
      document.querySelector('#show-say')?.removeAttribute('data-game')
      return
    }
    // She stands right of the wall, so she turns to face left (mirrored) and aims at the print from her shoulder
    // (about a fifth of the way down her figure); the angle is in her mirrored SVG space.
    const game = card.dataset.game ?? ''
    // Plan item 785: presenting a print in the far column, her pointer passes under the near column's frames (they
    // stand over her for it) rather than lying across the near print on its way.
    const show = cath.closest<HTMLElement>('.hero-show')
    if (show) show.toggleAttribute('data-far', card.matches('.show-a, .show-c'))
    cath.dataset.facing = game
    aimAt(cath, card, PRESENT_FACE[game] ?? 'delighted')
    cath.dataset.cathPoints = game
    if (say) say.textContent = SHOW_LINES[game] ?? rest
    document.querySelector('#show-say')?.setAttribute('data-game', game)
  }
  for (const card of cards) {
    card.addEventListener('pointerenter', () => (endTour(), face(card)))
    card.addEventListener('focusin', () => (endTour(), face(card)))
    // A short grace so moving between two prints doesn't flick her back to rest in between.
    const leave = () => {
      clearTimeout(leaveTimer)
      leaveTimer = window.setTimeout(() => face(null), 220)
    }
    card.addEventListener('pointerleave', leave)
    card.addEventListener('focusout', leave)
  }
  wall.addEventListener('change', () => face(null))
  return face
}

/** Plan item 778: her face follows the print she presents. */
const PRESENT_FACE: Record<string, CathExpression> = { cathnivore: 'smirk', runnel: 'delighted', nightshift: 'wink', hedgerow: 'delighted' }

/** Plan item 778: she presents a print with a gallery pointer, its brass tip a quarter of the way into the print from
 *  its near side. Her arm can't reach the far column, so the pointer can: the angle and length are fitted by measuring
 *  the drawn fist and tip (her figure is drawn slimmed and mirrored, so the SVG's angles aren't the screen's). */
function aimAt(cath: HTMLElement, card: HTMLElement, expression: CathExpression): void {
  const t = card.getBoundingClientRect()
  const centre = (sel: string) => {
    const r = cath.querySelector(sel)!.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  // (trial drawings are measured turned, without the turn's animation; the last one plays it)
  const draw = (pointAt: number, wand: number, still = true) => {
    cath.innerHTML = cathSvg({ framing: 'full', expression, pose: 'point', pointAt, wand, animate: !reduced })
    const svg = cath.querySelector<SVGElement>('svg.cath')
    if (reduced) svg?.classList.remove('cath-animate')
    if (still) svg?.classList.add('is-measured')
  }
  const c = cath.getBoundingClientRect()
  const sx = c.left + c.width / 2, sy = c.top + c.height * 0.22
  const target = (y: number) => ({ x: t.right - t.width * 0.25, y: Math.min(Math.max(y, t.top + t.height * 0.3), t.bottom - t.height * 0.3) })
  let goal = target(sy)
  let a = (Math.atan2(goal.y - sy, Math.max(1, sx - goal.x)) * 180) / Math.PI
  const TRIAL = 100
  for (let i = 0; i < 4; i++) {
    draw(a, TRIAL)
    const h = centre('[data-cath-hand]'), p = centre('[data-cath-tip]')
    goal = target(h.y)
    const want = Math.atan2(goal.y - h.y, h.x - goal.x), now = Math.atan2(p.y - h.y, h.x - p.x)
    a = Math.min(60, Math.max(-85, a + ((want - now) * 180) / Math.PI))
  }
  draw(a, TRIAL)
  const h = centre('[data-cath-hand]'), p = centre('[data-cath-tip]')
  const per = Math.hypot(p.x - h.x, p.y - h.y) / TRIAL
  draw(a, Math.max(12, Math.hypot(goal.x - h.x, goal.y - h.y) / Math.max(0.01, per)), false)
}

/** Plan item 718: on a phone the prints play in turn and her bubble names the one playing, in a short line; back to
 *  her resting line when none plays (out of view, idle, a hidden tab). */
function phoneSay(game: string | null): void {
  const box = document.querySelector<HTMLElement>('#show-say')
  const short = box?.querySelector<HTMLElement>('.show-say-short')
  if (!box || !short) return
  short.dataset.rest ??= short.textContent ?? ''
  const line = game ? SHORT_LINES[game] : undefined
  short.textContent = line ?? short.dataset.rest
  if (line && game) box.dataset.names = game
  else delete box.dataset.names
}

/** Plan item 718: her phone line per print, short enough for the bubble over her head. */
const SHORT_LINES: Record<string, string> = {
  cathnivore: 'Cathnivore: hold my market!',
  runnel: "Runnel: today's water puzzle.",
  nightshift: 'NIGHT SHIFT: me, after dark.',
  hedgerow: 'Hedgerow: save the farm!',
}

/** Plan item 454: her one line per print, in her voice. */
const SHOW_LINES: Record<string, string> = {
  cathnivore: 'Cathnivore: my market. Hollowell wants it; you hold it.',
  runnel: "Runnel: one water puzzle a day. Today's is fresh.",
  nightshift: 'NIGHT SHIFT: me, after dark. Grown-ups only.',
  hedgerow: 'Hedgerow: hold the lane and save the farm.',
}

/** Plan item 454: the stats' live line: when the live release shipped (its version.json) and the next build session. */
async function shipped(el: HTMLElement | null): Promise<void> {
  if (!el) return
  try {
    const res = await fetch('/version.json', { cache: 'no-store' })
    if (!res.ok) return
    const { buildTime, commit } = (await res.json()) as { buildTime?: string; commit?: string }
    const at = buildTime ? Date.parse(buildTime) : NaN
    if (!Number.isFinite(at)) return
    // Plan item 852: both forms, the long one at D and the one-line one on a phone (CSS picks)
    const since = Date.now() - at
    const long = document.createElement('span')
    long.className = 'shipped-long'
    long.textContent = shippedLine(since, commit, new Date())
    const short = document.createElement('span')
    short.className = 'shipped-short'
    short.textContent = shippedLine(since, commit, new Date(), true)
    el.replaceChildren(long, short)
  } catch {
    // Offline: the static line stays.
  }
}

/** Plan item 491: the numbers row becomes the last 24 hours of build sessions when the build wrote its studio log. */
async function studio(host: HTMLElement | null): Promise<void> {
  if (!host) return
  const log = await loadStudio()
  if (!log) return
  renderStudio(host, log, { reduced, stats: document.querySelector<HTMLElement>('.hero .stats'), shipped: document.querySelector<HTMLElement>('.hero .shipped'), desk: matchMedia('(min-width: 1100px)') })
}
