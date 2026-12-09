// Plan item 491: today in the studio. The hero's numbers row becomes a 24-hour track of the build sessions that ran
// (dist-site/studio.json, written at build time by scripts/studio-log.ts): a notch per session on its lane's row,
// coloured by lane, the four numbers as captions at the track's two ends. A notch opens a card with the session's
// commit subjects, the game it touched and that game's frame: at D a card over the track on hover, focus or click; on a
// phone a swiped row of cards under it, which the notches scroll to. With no JSON (or no sessions) nothing changes and
// the numbers stay as they were.
import type { StudioGame, StudioLog, StudioSession } from './studioLog'

export const GAME_NAMES: Record<StudioGame, string> = {
  cathnivore: 'Cathnivore',
  hedgerow: 'Hedgerow',
  runnel: 'Runnel',
  nightshift: 'NIGHT SHIFT',
  portfolio: 'This site',
}

/** Plan item 626: each game's colour on the track (a token in tokens.css, 3:1 or more on the track: tested). */
export const GAME_COLORS: Record<StudioGame, string> = {
  cathnivore: '--game-cathnivore',
  hedgerow: '--game-hedgerow',
  runnel: '--game-runnel',
  nightshift: '--game-nightshift',
  portfolio: '--game-site',
}

/** A notch's accessible name: its lane, its start, its game and what it changed ('Lane B, 14:05, Hedgerow: ...'). */
export function notchLabel(s: StudioSession, time: string): string {
  const more = s.subjects.length > 1 ? `, and ${s.subjects.length - 1} more ${s.subjects.length === 2 ? 'change' : 'changes'}` : ''
  // A subject that opens with its game's name ('Hedgerow 3D (plan item 621): ...') loses that lead: the label says it.
  const first = (s.subjects[0] ?? 'work in progress').replace(new RegExp(`^${GAME_NAMES[s.game]}\\b[^:]{0,40}:\\s*`, 'i'), '')
  return `Lane ${s.lane}, ${time}, ${GAME_NAMES[s.game]}: ${first}${more}`
}

/** The game's frame, the 640 px cut of the same key art the portfolio's games entry shows (apps.ts). */
export function frameFor(game: StudioGame): string | null {
  return game === 'portfolio' ? null : `/work/games-${game}-640.webp`
}

const HOUR = 3600

/** Plan item 915: the four numbers' drawings (products, sessions, gates, the human), 20 px line art in currentColor. */
const STAT_ICONS = [
  '<svg viewBox="0 0 20 20"><rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5"/><rect x="11" y="2.5" width="6.5" height="6.5" rx="1.5"/><rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5"/><rect x="11" y="11" width="6.5" height="6.5" rx="1.5"/></svg>',
  '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5"/><path d="M10 5.5V10l3 2"/></svg>',
  '<svg viewBox="0 0 20 20"><path d="M10 2.5l6 2.5v4.5c0 4-2.6 6.6-6 8-3.4-1.4-6-4-6-8V5z"/><path d="M7 10l2.2 2.2L13.5 8"/></svg>',
  '<svg viewBox="0 0 20 20"><circle cx="10" cy="6.5" r="3.5"/><path d="M3.5 17.5c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/></svg>',
]

/**
 * Plan item 915: the week's time scale with its idle stretches folded: a gap of more than `fold` seconds between the
 * sessions (an hour of air either side of each) is drawn `gapAs` seconds wide, so a paused weekend is a short 'quiet'
 * break instead of most of the track. Returns the position of any time (0-100) and the folded gaps.
 */
export function foldedScale(spans: ReadonlyArray<{ start: number; end: number }>, from: number, now: number, fold = 6 * HOUR, gapAs = 2 * HOUR, pad = HOUR) {
  const live = spans.map((s) => [Math.max(from, s.start - pad), Math.min(now, s.end + pad)] as [number, number]).sort((a, b) => a[0] - b[0])
  const merged: Array<[number, number]> = []
  for (const iv of live) {
    const last = merged[merged.length - 1]
    if (last && iv[0] <= last[1]) last[1] = Math.max(last[1], iv[1])
    else merged.push([...iv])
  }
  // the timeline's pieces: [from, to, drawn length]
  const pieces: Array<{ from: number; to: number; len: number; gap: boolean }> = []
  let t = from
  for (const [a, b] of [...merged, [now, now] as [number, number]]) {
    if (a > t) pieces.push({ from: t, to: a, len: a - t > fold ? gapAs : a - t, gap: a - t > fold })
    if (b > a) pieces.push({ from: a, to: b, len: b - a, gap: false })
    t = Math.max(t, b)
  }
  const total = pieces.reduce((n, p) => n + p.len, 0) || 1
  let acc = 0
  const placed = pieces.map((p) => { const left = (acc / total) * 100; acc += p.len; return { ...p, left, width: (p.len / total) * 100 } })
  const at = (time: number) => {
    const c = Math.max(from, Math.min(now, time))
    const p = placed.find((q) => c >= q.from && c <= q.to) ?? placed[placed.length - 1]
    if (!p) return 100
    return p.gap ? p.left + p.width / 2 : p.left + ((c - p.from) / Math.max(1, p.to - p.from)) * p.width
  }
  return { at, gaps: placed.filter((p) => p.gap) }
}

/** Plan item 915: a session whose last change landed under this long ago is still at work: its mark pulses. */
export const LIVE_SECS = 50 * 60

/** Left edge and width of a session on a 24 h track ending at `now`, in percent. */
export function notchSpan(s: Pick<StudioSession, 'start' | 'end'>, now: number, hours = 24): { left: number; width: number } {
  const from = now - hours * HOUR
  const left = Math.max(0, Math.min(100, ((s.start - from) / (hours * HOUR)) * 100))
  const right = Math.max(left, Math.min(100, ((s.end - from) / (hours * HOUR)) * 100))
  return { left, width: right - left }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}

const clock = (t: number) => new Date(t * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function card(s: StudioSession, i: number): HTMLElement {
  const c = el('article', 'studio-card')
  c.id = `studio-card-${i}`
  c.dataset.lane = s.lane
  c.dataset.game = s.game
  const frame = frameFor(s.game)
  const art = el('div', 'studio-frame')
  if (frame) {
    const img = el('img')
    img.src = frame
    img.alt = ''
    img.width = 640
    img.height = 400
    img.loading = 'lazy'
    img.decoding = 'async'
    art.append(img)
  } else {
    art.classList.add('studio-frame-site')
    art.append(el('span', 'studio-frame-word', 'cathnivore.com'))
  }
  const body = el('div', 'studio-card-body')
  const meta = el('p', 'studio-card-meta')
  meta.append(el('span', 'studio-lane', `Lane ${s.lane}`), el('span', '', `${clock(s.start)}${s.end - s.start >= 60 ? `–${clock(s.end)}` : ''}`))
  const h = el('h3', 'studio-card-game', GAME_NAMES[s.game])
  const list = el('ul', 'studio-card-list')
  for (const subject of s.subjects.slice(0, 3)) list.append(el('li', '', subject))
  if (s.subjects.length > 3) list.append(el('li', 'studio-more', `and ${s.subjects.length - 3} more`))
  body.append(meta, h, list)
  c.append(art, body)
  return c
}

/** Sessions a lane needs in the window to get its own row on the track. */
export const STUDIO_ROW_MIN = 3

/**
 * Plan1206a (portfolio-D): lane B's row with one notch at 'now' beside lane A's 24 read as broken (item 766's fault,
 * for a near-empty row). A lane gets a row with STUDIO_ROW_MIN sessions or more; a lane with fewer rides the first
 * row, its notches lettered (`guests`). With no lane that full, the busiest lane takes the row.
 */
export function studioRows(sessions: ReadonlyArray<{ lane: 'A' | 'B' }>): { rows: Array<'A' | 'B'>; guests: Array<'A' | 'B'> } {
  const count = (l: 'A' | 'B') => sessions.filter((s) => s.lane === l).length
  const built = (['A', 'B'] as const).filter((l) => count(l) > 0)
  let rows = built.filter((l) => count(l) >= STUDIO_ROW_MIN)
  if (!rows.length && built.length) rows = [built.reduce((a, b) => (count(b) > count(a) ? b : a))]
  return { rows, guests: built.filter((l) => !rows.includes(l)) }
}

export function renderStudio(host: HTMLElement, log: StudioLog, opts: { reduced: boolean; stats?: HTMLElement | null; shipped?: HTMLElement | null; desk: MediaQueryList }): boolean {
  const sessions = log.sessions.filter((s) => s.subjects.length > 0)
  if (sessions.length === 0) return false
  const now = log.generated
  const commits = sessions.reduce((n, s) => n + s.subjects.length, 0)
  // Plan item 915: after a quiet day the track spans the last 7 days (studioWindow), marked by day, not by hour.
  const hours = log.hours ?? 24
  const week = hours > 24
  const span = week ? 'in the last 7 days' : 'in the last 24 hours'
  // (plan item 928: a busy day folds its quiet night too: every session sat in the 24 h track's last 18%)
  const scale = foldedScale(sessions, now - hours * HOUR, now)
  const spanOf = (s: { start: number; end: number }) => {
    const left = scale.at(s.start)
    return { left, width: Math.max(0, scale.at(s.end) - left) }
  }

  host.replaceChildren()
  const head = el('div', 'studio-head')
  const title = el('p', 'studio-title')
  title.append(el('span', 'studio-eyebrow', week ? 'This week in the studio' : 'Today in the studio'), el('span', 'studio-sum', `${sessions.length} sessions, ${commits} changes ${span}`))
  // Plan item 626: a notch is coloured by the game its session worked on; the two rows are the two lanes.
  const legend = el('p', 'studio-legend')
  const shown = (Object.keys(GAME_NAMES) as StudioGame[]).filter((g) => sessions.some((s) => s.game === g))
  for (const g of shown) {
    const key = el('span', 'studio-key', GAME_NAMES[g])
    key.dataset.game = g
    legend.append(key)
  }
  // Item 766: a day one lane sat out drew an empty second row that read as broken (plan1129a portfolio-D): only the
  // lanes that built get a row, and the key names them.
  const { rows: lanes, guests } = studioRows(sessions)
  // Plan item 915: over a week the rows are the games (a lane per game in its colour), so a busy morning's sessions
  // spread over their games' rows instead of stacking into one knot on a single row.
  const gameRows = week ? shown : []
  legend.append(el('span', 'studio-key-lanes', week ? 'A row per game' : lanes.length > 1 ? 'Rows: lane A, lane B' : `Lane ${lanes[0]}${guests.length ? `, ${guests.map((g) => `${g}: lane ${g}`).join(', ')}` : ''}`))
  head.append(title, legend)

  const track = el('div', 'studio-track')
  track.setAttribute('data-studio-track', '')
  // Plan item 798: the hour marks and the 'now' line stand as tall as the rows drawn (a fixed 66 px ran a one-row
  // day's line up into the legend)
  track.style.setProperty('--rows', String(week ? gameRows.length : lanes.length))
  // Item 805: a day with one lane drew its lone 'A' at the row's start, read as a stray letter (plan1202b portfolio-D);
  // the row letter only tells two rows apart.
  track.dataset.lanes = String(week ? gameRows.length : lanes.length)
  if (week) track.dataset.rowsBy = 'game'
  track.setAttribute('role', 'group')
  track.setAttribute('aria-label', `Build sessions ${span}, oldest first`)
  track.dataset.hours = String(hours)
  if (week)
    for (const g of gameRows) {
      const row = el('div', 'studio-row')
      row.dataset.rowGame = g
      row.dataset.game = g
      track.append(row)
    }
  else
    for (const lane of lanes) {
      const row = el('div', 'studio-row')
      row.dataset.lane = lane
      track.append(row)
    }
  // Hour marks every three hours, labelled in the viewer's time.
  const ticks = el('div', 'studio-ticks')
  ticks.setAttribute('aria-hidden', 'true')
  const marks: Array<{ t: number; label: string; major: boolean }> = []
  if (week) {
    // a mark at each local midnight, labelled with the day it opens
    const d = new Date((now - hours * HOUR) * 1000)
    d.setHours(24, 0, 0, 0)
    for (; d.getTime() / 1000 <= now; d.setDate(d.getDate() + 1)) marks.push({ t: d.getTime() / 1000, label: d.toLocaleDateString([], { weekday: 'short' }), major: true })
  } else {
    const firstMark = Math.ceil((now - 24 * HOUR) / (3 * HOUR)) * 3 * HOUR
    for (let t = firstMark; t <= now; t += 3 * HOUR) marks.push({ t, label: new Date(t * 1000).toLocaleTimeString([], { hour: 'numeric' }), major: Math.round(t / HOUR) % 6 === 0 })
  }
  // (a folded quiet stretch is a dashed break labelled 'quiet'; its days' marks fold away with it)
  for (const g of scale.gaps) {
    const q = el('span', 'studio-quiet', 'quiet')
    q.style.setProperty('--at', `${g.left}%`)
    q.style.setProperty('--w', `${g.width}%`)
    ticks.append(q)
  }
  for (const m of marks) {
    if (scale.gaps.some((g) => m.t > g.from && m.t < g.to)) continue
    const at = spanOf({ start: m.t, end: m.t }).left
    // Clear of the track's ends (its first edge and the 'now' mark).
    if (at < 3 || at > 92) continue
    const tick = el('span', 'studio-tick', m.label)
    tick.style.setProperty('--at', `${at}%`)
    if (m.major) tick.dataset.major = ''
    ticks.append(tick)
  }
  const nowMark = el('span', 'studio-now', 'now')
  ticks.append(nowMark)
  track.append(ticks)

  const cards = el('div', 'studio-cards')
  // A scrolled row on a phone, so it takes focus itself (arrow keys scroll it).
  cards.tabIndex = 0
  cards.setAttribute('role', 'region')
  cards.setAttribute('aria-label', "Each session's work")
  const notches: HTMLButtonElement[] = []
  sessions.forEach((s, i) => {
    const { left, width } = spanOf(s)
    const b = el('button', 'notch')
    b.type = 'button'
    b.dataset.lane = s.lane
    b.dataset.game = s.game
    b.dataset.index = String(i)
    b.style.setProperty('--at', `${left}%`)
    b.style.setProperty('--w', `${width}%`)
    if (Date.now() / 1000 - s.end < LIVE_SECS) b.dataset.live = ''
    b.setAttribute('aria-controls', `studio-card-${i}`)
    b.setAttribute('aria-label', notchLabel(s, week ? `${new Date(s.start * 1000).toLocaleDateString([], { weekday: 'short' })} ${clock(s.start)}` : clock(s.start)))
    // (plan1206a: a lane with too few sessions for a row rides the first row, its notch lettered)
    const own = track.querySelector<HTMLElement>(week ? `.studio-row[data-row-game="${s.game}"]` : `.studio-row[data-lane="${s.lane}"]`)
    if (!own) {
      b.dataset.guest = ''
      b.append(el('span', 'notch-lane', s.lane))
    }
    ;(own ?? track.querySelector<HTMLElement>('.studio-row')!).append(b)
    notches.push(b)
    cards.append(card(s, i))
  })

  const stage = el('div', 'studio-stage')
  stage.append(track, cards)
  const foot = el('div', 'studio-foot')
  // Plan item 689: beside the track the sessions figure is the track's own (a fixed '48 a day' sat beside '2 sessions in
  // the last 24 hours' while a lane was paused, and read as a contradiction).
  const sessionStat = opts.stats?.querySelector<HTMLElement>('[data-stat="sessions"]')
  if (sessionStat) {
    const dt = sessionStat.querySelector('dt')
    const n = sessionStat.querySelector<HTMLElement>('[data-count]')
    // (plan item 928: 'Sessions', the tiles' drawings took the room 'Build' had beside the live line)
    if (dt) dt.textContent = week ? 'Sessions, last 7 days' : 'Sessions, last 24 hours'
    if (n) {
      n.dataset.count = String(sessions.length)
      n.textContent = String(sessions.length)
    }
  }
  if (opts.stats) {
    // Plan item 915: each number a small drawn tile, its icon in the game palette's ink (once: a re-render keeps them)
    opts.stats.querySelectorAll<HTMLElement>(':scope > div').forEach((d, i) => {
      if (d.querySelector('.stat-ico')) return
      const ico = el('span', 'stat-ico')
      ico.setAttribute('aria-hidden', 'true')
      ico.innerHTML = STAT_ICONS[i % STAT_ICONS.length]!
      d.dataset.tile = ''
      d.append(ico)
    })
    foot.append(opts.stats)
  }
  // Plan item 638: the 'Live: last shipped' line rides in the numbers' row (between its two pairs at D), so it ends
  // above a 900 px fold instead of under it.
  if (opts.shipped) {
    const shipped = opts.shipped
    const home = shipped.parentElement
    const anchor = shipped.nextSibling
    const wide = matchMedia('(min-width: 1280px)')
    const place = () => {
      if (wide.matches) foot.append(shipped)
      else if (home && shipped.parentElement !== home) home.insertBefore(shipped, anchor && anchor.parentNode === home ? anchor : null)
    }
    place()
    wide.addEventListener('change', place)
    // Plan item 933 follow-up: bound the live line between the two number pairs, 32 px from each (styles.css)
    const bound = () => {
      const pairs = opts.stats ? [...opts.stats.children] : []
      if (!wide.matches || pairs.length < 4) return
      const f = foot.getBoundingClientRect()
      // (34: two px of slack over the 32, so sub-pixel rounding never eats into it)
      const l = pairs[1]!.getBoundingClientRect().right - f.left + 34
      const r = f.right - pairs[2]!.getBoundingClientRect().left + 34
      foot.style.setProperty('--live-l', `${Math.ceil(l)}px`)
      foot.style.setProperty('--live-r', `${Math.ceil(r)}px`)
    }
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(bound)
      ro.observe(foot)
      for (const pair of opts.stats?.children ?? []) ro.observe(pair)
    }
    requestAnimationFrame(bound)
    void document.fonts?.ready.then(bound)
  }
  host.append(head, stage, foot)
  host.hidden = false
  host.closest('.hero')?.classList.add('has-studio')

  let active = -1
  // While a notch steers the phone's row there, the row's scroll doesn't pick a card of its own.
  let steerUntil = 0
  let closeTimer = 0
  const cardEls = [...cards.children] as HTMLElement[]
  const show = (i: number, from: 'point' | 'strip' | 'notch') => {
    clearTimeout(closeTimer)
    if (i === active && from !== 'notch') return
    active = i
    notches.forEach((n, k) => n.setAttribute('aria-pressed', String(k === i)))
    cardEls.forEach((c, k) => c.classList.toggle('is-active', k === i))
    host.dataset.active = String(i)
    if (i < 0) return
    if (opts.desk.matches) {
      // Over the track, above its notch, kept inside the track.
      const t = track.getBoundingClientRect()
      const n = notches[i]!.getBoundingClientRect()
      const w = cardEls[i]!.offsetWidth || 640
      const x = Math.max(0, Math.min(t.width - w, n.left + n.width / 2 - t.left - w / 2))
      cards.style.setProperty('--x', `${x}px`)
    } else if (from === 'notch') {
      const c = cardEls[i]!
      steerUntil = performance.now() + 900
      cards.scrollTo({ left: c.offsetLeft - (cards.clientWidth - c.offsetWidth) / 2, behavior: opts.reduced ? 'auto' : 'smooth' })
    }
  }
  const hide = () => {
    if (!opts.desk.matches) return
    clearTimeout(closeTimer)
    closeTimer = window.setTimeout(() => show(-1, 'point'), 260)
  }
  notches.forEach((n, i) => {
    n.addEventListener('pointerenter', () => { if (opts.desk.matches) show(i, 'point') })
    n.addEventListener('focus', () => show(i, 'notch'))
    n.addEventListener('click', () => show(i, 'notch'))
    n.addEventListener('pointerleave', hide)
    n.addEventListener('blur', hide)
  })
  cards.addEventListener('pointerenter', () => clearTimeout(closeTimer))
  cards.addEventListener('pointerleave', hide)
  host.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active >= 0 && opts.desk.matches) show(-1, 'point')
  })

  // On a phone the cards are a swiped row: the card nearest the row's middle lights its notch.
  let raf = 0
  cards.addEventListener('scroll', () => {
    if (opts.desk.matches || performance.now() < steerUntil) return
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(() => {
      const mid = cards.scrollLeft + cards.clientWidth / 2
      let best = 0
      cardEls.forEach((c, k) => {
        if (Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid) < Math.abs(cardEls[best]!.offsetLeft + cardEls[best]!.offsetWidth / 2 - mid)) best = k
      })
      show(best, 'strip')
    })
  }, { passive: true })

  const settle = () => {
    cards.tabIndex = opts.desk.matches ? -1 : 0
    if (opts.desk.matches) show(-1, 'point')
    else {
      // The newest session first in view.
      const last = cardEls.length - 1
      cards.scrollLeft = cards.scrollWidth
      show(last, 'strip')
    }
  }
  settle()
  opts.desk.addEventListener('change', settle)
  return true
}

/** Fetches the build's studio log; null when it's missing, empty or unreadable. */
export async function loadStudio(): Promise<StudioLog | null> {
  try {
    const res = await fetch('/studio.json', { cache: 'no-store' })
    if (!res.ok) return null
    const log = (await res.json()) as StudioLog
    return Array.isArray(log.sessions) && log.sessions.length > 0 && Number.isFinite(log.generated) ? log : null
  } catch {
    return null
  }
}
