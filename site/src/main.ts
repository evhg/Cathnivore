import { mountShelf } from './shelf'
import '../../shared/ui/base.css'
import './fonts.css'
import './tokens.css'
import './styles.css'
import '../../shared/cath/cath.css'
import { watchCathLines } from '../../shared/cath/lines'
import { cathSvg, type CathExpression, type CathOutfit, type CathPoseId } from '../../shared/cath/cath'
import { WARDROBE, chooseOutfit, chosenOutfit, readProgress, unlockedOutfits } from '../../shared/cath/wardrobe'
import { SCREEN_POSE } from '../../shared/cath/screenposes'
import { scrapbookPages } from '../../shared/cath/scrapbook'
import { renderWeek } from '../../shared/cath/weekui'
import { startScene } from './scene'
import { boardCath, cardLines, ticketExtra, ticketState, todayBoard } from './cards'
import { SLATE_ICONS, SLATE_TICK, mountBooth } from './booth'
import { startPosterPlay } from './posterplay'

// Plan item 442: her line weight at small sizes, including a figure prerendered into the page.
watchCathLines()

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const root = document.documentElement

// Split the title into letters so they can rise in one after another. The visible text stays in one
// aria-label on the heading.
const title = document.querySelector<HTMLElement>('.title-text')
if (title) {
  const text = title.textContent ?? ''
  title.replaceChildren(
    ...[...text].map((ch, i) => {
      const span = document.createElement('span')
      span.className = 'letter'
      // Plan item 648: a space between words keeps its width (the letters are inline blocks, which drop a plain space).
      span.textContent = ch === ' ' ? '\u00A0' : ch
      span.style.setProperty('--i', String(i))
      span.setAttribute('aria-hidden', 'true')
      return span
    }),
  )
}

document.querySelectorAll<HTMLElement>('.reveal').forEach((el, i) => el.style.setProperty('--order', String(i)))

// Cath is the face of every game (VISION.md): she stands in the landscape and reacts to the game cards.
const heroCath = document.getElementById('hero-cath')
// Plan item 452: a returning visitor's Cath answers today's board (points at the next daily, cheers when all are done).
let boardMood: ReturnType<typeof boardCath> = null
try {
  boardMood = boardCath(todayBoard(localStorage, new Date()))
} catch {
  boardMood = null
}
let outfit = chosenOutfit()
const phoneCards = matchMedia('(max-width: 599.98px)').matches
function showCath(expression: CathExpression): void {
  if (heroCath) heroCath.innerHTML = cathSvg({ framing: 'full', expression: boardMood?.expression ?? expression, pose: boardMood?.pose ?? SCREEN_POSE['site:games'], outfit, animate: !reducedMotion })
  // Plan item 96: each game's poster carries Cath in that game's dress. Plan item 108: and in its own pose and
  // mood (`data-pose`, `data-expression`), at half length, so the four cards don't repeat one smiling head.
  for (const el of document.querySelectorAll<HTMLElement>('.hero-game-cath')) {
    el.innerHTML ||= cathSvg({
      // Plan item 563: each card its own framing too (a bust, a small full figure, half length), so they don't blur
      // Plan item 677: a phone's card is 170 px wide and the full figure drew 24 px across beside 40 px busts, so a
      // card may name a phone framing (`data-framing-phone`)
      framing: ((phoneCards && el.dataset.framingPhone) || el.dataset.framing || 'half') as 'bust' | 'half' | 'full',
      expression: (el.dataset.expression ?? 'delighted') as CathExpression,
      pose: (el.dataset.pose ?? 'clasped') as CathPoseId,
      outfit: el.dataset.outfit as CathOutfit,
    })
  }
}
showCath('smirk')

// Plan item 130: on a phone the landscape figure falls below the posters, so a half-length Cath waves beside the
// buttons instead. She dresses for the poster in view (its outfit and mood, a 200 ms crossfade), and her wave
// settles into her clasped hands after 3 s.
const miniCath = document.getElementById('hero-cath-mini')
if (miniCath) {
  let look = { outfit: outfit as CathOutfit, expression: 'delighted' as CathExpression }
  let pose: CathPoseId = 'wave'
  const draw = () => {
    miniCath.innerHTML = cathSvg({ framing: 'half', expression: look.expression, pose, outfit: look.outfit })
    miniCath.dataset.outfit = look.outfit
    miniCath.dataset.pose = pose
  }
  draw()
  window.setTimeout(() => {
    pose = 'clasped'
    draw()
  }, 3000)
  const posters = [...document.querySelectorAll<HTMLElement>('.hero-game')]
  let swap = 0
  const dress = (poster: HTMLElement) => {
    const tag = poster.querySelector<HTMLElement>('.hero-game-cath')
    if (!tag) return
    const next = { outfit: (tag.dataset.outfit ?? look.outfit) as CathOutfit, expression: (tag.dataset.expression ?? 'delighted') as CathExpression }
    if (next.outfit === look.outfit && next.expression === look.expression) return
    look = next
    window.clearTimeout(swap)
    if (reducedMotion) return draw()
    miniCath.classList.add('swapping')
    swap = window.setTimeout(() => {
      draw()
      miniCath.classList.remove('swapping')
    }, 200)
  }
  // The poster in view is the one nearest a line 45% down the screen (both of a row tie, and the first wins); a
  // poster focused or under the pointer outranks it.
  let frame = 0
  // (plan item 655: a poster focused or under the pointer holds her outfit; the scroll its focus causes doesn't undo it)
  let held: HTMLElement | null = null
  const inView = () => {
    frame = 0
    if (held) return dress(held)
    const line = innerHeight * 0.45
    const dist = (p: HTMLElement) => {
      const r = p.getBoundingClientRect()
      return line < r.top ? r.top - line : line > r.bottom ? line - r.bottom : 0
    }
    // Plan item 530: on a phone the posters are a sideways shelf, all on one row: the one snapped in is in view.
    const shelf = posters[0]!.parentElement
    const at = shelf?.dataset.index
    if (at !== undefined && shelf!.scrollWidth > shelf!.clientWidth + 1) return dress(posters[Number(at)] ?? posters[0]!)
    dress(posters.reduce((a, b) => (dist(b) < dist(a) ? b : a)))
  }
  if (posters.length) {
    inView()
    addEventListener('scroll', () => (frame ||= requestAnimationFrame(inView)), { passive: true })
    posters[0]!.parentElement?.addEventListener('scroll', () => (frame ||= requestAnimationFrame(inView)), { passive: true })
    for (const p of posters) {
      p.addEventListener('focus', () => dress((held = p)))
      p.addEventListener('pointerenter', () => dress((held = p)))
      p.addEventListener('blur', () => { if (held === p) held = null })
      p.addEventListener('pointerleave', () => { if (held === p && document.activeElement !== p) held = null })
    }
  }
}

// The wardrobe: outfits earned in the games, one worn everywhere. Hidden until she has more than the blazer.
const wardrobeEl = document.getElementById('wardrobe')
if (wardrobeEl) {
  const open = unlockedOutfits(readProgress())
  if (open.length > 1) {
    wardrobeEl.hidden = false
    const draw = () => {
      wardrobeEl.innerHTML = WARDROBE.map((w) => {
        const got = open.includes(w.id)
        return `<button type="button" class="wardrobe-pick" data-outfit="${w.id}" aria-pressed="${w.id === outfit}" ${got ? '' : 'disabled'} title="${got ? w.name : w.how}">${w.name}</button>`
      }).join('')
    }
    draw()
    wardrobeEl.addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-outfit]')?.dataset.outfit
      if (!id) return
      outfit = id as typeof outfit
      chooseOutfit(outfit)
      draw()
      showCath('delighted')
    })
  }
}
document.querySelectorAll<HTMLElement>('.card[data-cath]').forEach((card) => {
  const react = () => showCath(card.dataset.cath as CathExpression)
  const rest = () => showCath('smirk')
  card.addEventListener('pointerenter', react)
  card.addEventListener('focus', react)
  card.addEventListener('pointerleave', rest)
  card.addEventListener('blur', rest)
})
const cardFace = document.querySelector('.art-cath')
if (cardFace) {
  const face = document.createElement('span')
  face.className = 'mm-cath'
  face.innerHTML = cathSvg({ framing: 'face', expression: 'smirk' })
  cardFace.appendChild(face)
}

const canvas = document.getElementById('scene') as HTMLCanvasElement
let scene = null
try {
  scene = startScene(canvas, reducedMotion)
} catch (err) {
  console.warn('Scene failed to start', err)
}
if (!scene) root.classList.add('no-webgl')

// Start the entrance on the next frame so the first paint is the dark sky, not a flash of content.
requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('ready')))

// Before this landing page, Cathnivore lived at / with a site-wide service worker. The server now serves
// a self-removing worker in its place; this nudges the browser to fetch it straight away.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) if (new URL(reg.scope).pathname === '/') reg.update().catch(() => {})
  }).catch(() => {})
}

// A daily line from Cath, rotating by calendar day, pointing at today's Runnel.
const lede = document.querySelector<HTMLElement>('.lede')
if (lede) {
  const now = new Date()
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000)
  const lines = [
    "Today's Runnel is up. Water every field and keep your streak alive.",
    "Today's Runnel is fresh. Come and turn some pipes with me.",
    "I've set today's Runnel out for you. How few taps can you manage?",
    "New day, new Runnel. The fields are thirsty, the kettle's on.",
    'Fancy a Runnel before the corporations wake up?',
    "Today's Runnel is a tricky one. I believe in you.",
    'Water the fields, share the result, and come back tomorrow.',
  ]
  // Every line holds to two rows at 390 px (games-shelf.spec checks each day): a third row pushes the shelf's Play off
  // the first phone screen.
  // Plan item 126: signed as Cath's, so under the "Cathnivore" title a Runnel line doesn't read as the board game's pitch.
  const line = lines[day % lines.length]
  const said = boardMood?.line ?? line
  if (said) lede.textContent = `\u201C${said}\u201D \u2014 Cath`
}

// U5: the poster cards lean a few degrees toward a mouse pointer. Fine pointers only, never under reduced motion.
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll<HTMLElement>('.games > a.card:not(.card-cathode)').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      card.style.setProperty('--tilt-y', `${(x * 6).toFixed(2)}deg`)
      card.style.setProperty('--tilt-x', `${(-y * 5).toFixed(2)}deg`)
    })
    card.addEventListener('pointerleave', () => {
      card.style.removeProperty('--tilt-x')
      card.style.removeProperty('--tilt-y')
    })
  })
}

// U5: the Today button reads the Runnel save defensively and says Play, Finish or Solved (with the streak).
try {
  const label = document.getElementById('cta-today-label')
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const save = JSON.parse(localStorage.getItem('runnel:v1') ?? 'null') as { results?: Record<string, unknown>; daily?: Record<string, unknown> } | null
  const results = save?.results ?? {}
  if (label && save && typeof save === 'object') {
    let streak = 0
    let cursor = results[today] ? today : new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
    while (results[cursor] && streak < 3650) {
      streak++
      cursor = new Date(Date.parse(`${cursor}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
    }
    if (results[today]) label.textContent = streak > 1 ? `Solved today · ${streak}-day streak` : 'Solved today'
    else if (save.daily?.[today]) label.textContent = "Finish today's Runnel"
    else if (streak > 0) label.textContent = `Keep your ${streak}-day streak`
  }
} catch {
  // Unreadable storage: keep the default label.
}

// Plan item 13: a status line per card (what is on today) and a continue chip from each game's own save.
function fillCards(par?: number): void {
  let lines: ReturnType<typeof cardLines> | null = null
  try {
    lines = cardLines(localStorage, new Date(), par)
  } catch {
    return
  }
  for (const [id, l] of Object.entries(lines)) {
    const status = document.getElementById(`status-${id}`)
    const resume = document.getElementById(`continue-${id}`)
    if (status) {
      status.textContent = l.status
      status.hidden = false
    }
    // Plan item 139: the first screen's poster carries the same line (what is on today) at D.
    const hero = document.getElementById(`hero-status-${id}`)
    if (hero) {
      hero.textContent = l.status
      hero.hidden = false
    }
    if (resume) {
      resume.textContent = l.resume
      resume.hidden = !l.resume
    }
  }
}
fillCards()

// Plan item 452: today's market board, for a returning visitor in place of the first visit's 'Free · No ads' line:
// a tick per game once today's daily is played, the week in seven chalk dots and the run (a pennant at three days).
try {
  const b = todayBoard(localStorage, new Date())
  const meta = document.querySelector<HTMLElement>('.hero-text .hero-meta')
  if (b.any && meta) {
    // Plan item 674: on a phone (and anywhere the stall's slate can't stand) the board is a chalked strip of four
    // links, each its game's own sign over its name and today's state, a gold tick chalked over a played daily's sign
    // (no form-list rings); the week's dots and the run head it.
    const names: Record<string, string> = { cathnivore: 'Market', runnel: 'Runnel', hedgerow: 'Hedgerow', nightshift: 'The List' }
    const order = ['cathnivore', 'runnel', 'hedgerow', 'nightshift']
    const state = (t: { game: string; done: boolean; label: string; todo?: string }): string =>
      t.game === 'nightshift'
        ? t.label.replace(' of ', '/').replace(' names crossed off', ' names')
        : !t.done
          ? // the phone strip's cells are about 90 px: the Market's number, the board's word, the rule
            (t.todo?.replace(/ · .*$/, '').replace(/ board$/, '') ?? 'to play')
          : t.game === 'runnel'
            ? t.label.replace('Solved in ', 'in ').replace(/^in (\d+)$/, 'in $1 taps').replace(/^Solved$/, 'solved')
            : t.label.replace('Daily: best', 'best').replace('Market ', '')
    const tags = order.map((g) => b.tags.find((t) => t.game === g)).filter((t) => t !== undefined)
    const board = document.createElement('div')
    board.className = 'today-board'
    board.setAttribute('role', 'group')
    board.setAttribute('aria-label', "Today's market")
    board.innerHTML =
      `<p class="today-week"><span class="today-head">Today at the market</span><span class="today-run-row"><span class="today-dots" role="img" aria-label="${b.week.filter(Boolean).length} of the last 7 days played">${b.week.map((on) => `<i${on ? ' data-on' : ''}></i>`).join('')}</span>${b.streak > 0 ? `<span class="${b.pennant ? 'today-pennant' : 'today-run'}">${b.streak}-day run</span>` : ''}</span></p>` +
      `<p class="today-tags">${tags.map((t) => `<a class="today-tag" href="/${t.game}/" data-game="${t.game}" data-state="${ticketState(t)}"${t.done ? ' data-done' : ''} title="${t.label}"><svg class="today-icon" viewBox="0 0 24 24" aria-hidden="true">${SLATE_ICONS[t.game] ?? ''}${t.done ? SLATE_TICK : ''}</svg><span class="today-name">${names[t.game]}</span><small${!t.done && t.game !== 'nightshift' ? ' data-todo' : ''}>${state(t)}</small>${ticketExtra(t, 'tag')}</a>`).join('')}</p>`
    meta.replaceWith(board)
  }
} catch {
  // Unreadable storage: the first visit's line stays.
}
// Today's par needs the Runnel generator: load it after first paint so it never holds up the page.
import('../../games/runnel/src/engine')
  .then(({ dailyPuzzle, utcDateString }) => fillCards(dailyPuzzle(utcDateString(new Date())).par))
  .catch(() => {})

// Cath's scrapbook (N27): a page per game she has played, tilted like pinned photos. Hidden for a first visit.
try {
  const hg = JSON.parse(localStorage.getItem('hedgerow:v1') ?? 'null') as { stars?: Record<string, number> } | null
  const hedgerowStars = Object.values(hg?.stars ?? {}).reduce((a: number, n) => a + (typeof n === 'number' ? Math.min(3, n) : 0), 0)
  const pages = scrapbookPages(readProgress(), { hedgerowStars })
  const section = document.getElementById('scrapbook')
  const list = document.getElementById('scrap-pages')
  if (section && list && pages.length > 0) {
    list.replaceChildren(
      ...pages.map((pg, i) => {
        const li = document.createElement('li')
        li.className = 'scrap-page'
        li.style.setProperty('--tilt', `${(i % 2 ? 1 : -1) * (1 + (i % 3) * 0.6)}deg`)
        const g = document.createElement('span')
        g.className = 'scrap-glyph'
        g.textContent = pg.glyph
        g.setAttribute('aria-hidden', 'true')
        const t = document.createElement('b')
        t.textContent = pg.title
        const l = document.createElement('span')
        l.textContent = pg.line
        li.append(g, t, l)
        return li
      }),
    )
    section.hidden = false
  }
} catch {
  // Unreadable storage: no scrapbook.
}

// Cath's week (231): three goals across the games, counted from the saves.
renderWeek(readProgress())

// Plan item 145: the posters play (one at a time, in view, after load; reduced motion keeps the stills).
startPosterPlay(
  [...document.querySelectorAll<HTMLElement>('.hero-game')].flatMap((poster) => {
    const art = poster.querySelector<HTMLElement>('.hero-game-art')
    const game = (['cathnivore', 'runnel', 'hedgerow', 'nightshift'] as const).find((id) => poster.classList.contains(`hero-game-${id}`))
    return art && game ? [{ poster, art, game }] : []
  }),
)

// Plan item 243: at D the hero is Cath's stall, drawn round its measured layout.
mountBooth()
mountShelf()
