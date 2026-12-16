/**
 * Anonymous counts (GOALS.md goal 4; owner, 2026-12-16: "add anonymous counts").
 *
 * What it does: tells Vercel Web Analytics that a page was opened, and that a game was started or finished, as page
 * views at made-up addresses (`/runnel/play`, `/hedgerow/finish/won`). The free plan counts page views only, so a
 * play is a page view. Vercel sets no cookie and keeps nothing that identifies a visitor (it tells one day's
 * visitors apart with a hash of the request, thrown away after 24 hours).
 *
 * What it never does: send an id, a save, a name or anything typed. The one thing kept on the device is the day
 * of the last play per game, so a returning player can be counted as "back"; that date never leaves the device.
 *
 * Where it counts: only on the live site, never in the iPhone app, a preview or a test run, and never when the
 * browser asks not to be tracked (Do Not Track or Global Privacy Control). `/privacy` says all of this in plain
 * words; change that page in the same release as anything here.
 */

export type CountedGame = 'cathnivore' | 'runnel' | 'hedgerow' | 'nightshift'

/** The hosts whose visits count: production only. */
export const LIVE_HOSTS: readonly string[] = ['cathnivore.com', 'www.cathnivore.com']
const SCRIPT = '/_vercel/insights/script.js'

type Va = (command: string, arg?: unknown) => void
type CountWindow = {
  va?: Va
  vaq?: unknown[][]
  location: { hostname: string; pathname: string }
  navigator: { webdriver?: boolean; doNotTrack?: string | null; globalPrivacyControl?: boolean }
  document?: Document
  localStorage?: Pick<Storage, 'getItem' | 'setItem'>
}

function win(): CountWindow | undefined {
  return typeof window === 'undefined' ? undefined : (window as unknown as CountWindow)
}

/** True only on the live site, for a real visitor who hasn't asked not to be tracked. */
export function countingAllowed(w: CountWindow | undefined = win()): boolean {
  if (!w) return false
  if (!LIVE_HOSTS.includes(w.location.hostname)) return false
  const n = w.navigator
  if (n.webdriver) return false
  if (n.doNotTrack === '1' || n.globalPrivacyControl === true) return false
  return true
}

/** Vercel's own queue: calls made before its script has loaded are replayed by the script when it arrives. */
function queue(w: CountWindow): Va {
  if (!w.va) {
    w.va = (command, arg) => {
      ;(w.vaq ??= []).push([command, arg])
    }
  }
  return w.va
}

let started = false

/** Call once at page load: counts this page and loads Vercel's script when the page is idle. */
export function initCounts(w: CountWindow | undefined = win()): void {
  if (started || !w || !countingAllowed(w)) return
  started = true
  // Counted by hand (auto-tracking off), so a made-up address below can't stick to a later navigation.
  queue(w)('pageview', { path: w.location.pathname })
  const doc = w.document
  if (!doc) return
  const load = (): void => {
    if (doc.head.querySelector(`script[src="${SCRIPT}"]`)) return
    const s = doc.createElement('script')
    s.src = SCRIPT
    s.defer = true
    s.dataset.disableAutoTrack = '1'
    doc.head.appendChild(s)
  }
  const idle = (): void => {
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback
    if (ric) ric(load, { timeout: 4000 })
    else setTimeout(load, 1200)
  }
  if (doc.readyState === 'complete') idle()
  else window.addEventListener('load', idle, { once: true })
}

/** One page view at a made-up address under the site (it must start with "/"). */
export function count(path: string, w: CountWindow | undefined = win()): void {
  if (!w || !countingAllowed(w) || !path.startsWith('/')) return
  queue(w)('pageview', { path })
}

const dayKey = (game: CountedGame): string => `count:${game}:last-play`
const today = (now: Date): string => now.toISOString().slice(0, 10)

/** A play started. Also counts "back" once a day for a device that last played on an earlier day. */
export function countPlay(game: CountedGame, w: CountWindow | undefined = win(), now: Date = new Date()): void {
  if (!w || !countingAllowed(w)) return
  count(`/${game}/play`, w)
  try {
    const store = w.localStorage
    if (!store) return
    const last = store.getItem(dayKey(game))
    const day = today(now)
    if (last && last < day) count(`/${game}/play/back`, w)
    if (last !== day) store.setItem(dayKey(game), day)
  } catch {
    // Storage can be blocked (private windows): the play is still counted, the return is not.
  }
}

/** A play ended with a result. */
export function countFinish(game: CountedGame, result: 'won' | 'lost', w: CountWindow | undefined = win()): void {
  count(`/${game}/finish/${result}`, w)
}

/** For tests: forget that this page was counted. */
export function resetCountsForTest(): void {
  started = false
}
