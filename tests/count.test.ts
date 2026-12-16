import { beforeEach, describe, expect, it } from 'vitest'
import { count, countFinish, countPlay, countingAllowed, initCounts, resetCountsForTest } from '../shared/count/count'

// GOALS.md goal 4: anonymous counts. These tests hold the promises the privacy page makes: nothing is counted off the
// live site, under automation or when the browser asks not to be tracked, and what is sent is an address and no more.
type Nav = { webdriver?: boolean; doNotTrack?: string | null; globalPrivacyControl?: boolean }
function fakeWindow(hostname = 'cathnivore.com', navigator: Nav = {}, pathname = '/runnel/') {
  const store = new Map<string, string>()
  return {
    va: undefined as undefined | ((c: string, a?: unknown) => void),
    vaq: undefined as undefined | unknown[][],
    location: { hostname, pathname },
    navigator,
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
    store,
  }
}

describe('anonymous counts', () => {
  beforeEach(() => resetCountsForTest())

  it('counts only on the live site', () => {
    expect(countingAllowed(fakeWindow('cathnivore.com'))).toBe(true)
    expect(countingAllowed(fakeWindow('www.cathnivore.com'))).toBe(true)
    for (const host of ['localhost', '127.0.0.1', 'cathnivore.vercel.app', 'cathnivore-git-build.vercel.app', '']) {
      expect(countingAllowed(fakeWindow(host))).toBe(false)
    }
  })

  it('never counts a test run, or a browser that asks not to be tracked', () => {
    expect(countingAllowed(fakeWindow('cathnivore.com', { webdriver: true }))).toBe(false)
    expect(countingAllowed(fakeWindow('cathnivore.com', { doNotTrack: '1' }))).toBe(false)
    expect(countingAllowed(fakeWindow('cathnivore.com', { globalPrivacyControl: true }))).toBe(false)
    const w = fakeWindow('cathnivore.com', { doNotTrack: '1' })
    initCounts(w)
    count('/runnel/play', w)
    countPlay('runnel', w)
    expect(w.vaq).toBeUndefined()
    expect(w.store.size).toBe(0)
  })

  it('sends nothing off the live site', () => {
    const w = fakeWindow('localhost')
    initCounts(w)
    countPlay('hedgerow', w)
    countFinish('hedgerow', 'won', w)
    expect(w.vaq).toBeUndefined()
    expect(w.store.size).toBe(0)
  })

  it('counts the page once, then plays and results as addresses and nothing else', () => {
    const w = fakeWindow('cathnivore.com', {}, '/hedgerow/')
    initCounts(w)
    initCounts(w)
    countPlay('hedgerow', w, new Date('2026-12-20T10:00:00Z'))
    countFinish('hedgerow', 'lost', w)
    expect(w.vaq).toEqual([
      ['pageview', { path: '/hedgerow/' }],
      ['pageview', { path: '/hedgerow/play' }],
      ['pageview', { path: '/hedgerow/finish/lost' }],
    ])
  })

  it('counts a returning player as "back" once a day, from a date that stays on the device', () => {
    const w = fakeWindow()
    const paths = () => (w.vaq ?? []).map((c) => (c[1] as { path: string }).path)
    countPlay('runnel', w, new Date('2026-12-20T10:00:00Z'))
    countPlay('runnel', w, new Date('2026-12-20T18:00:00Z'))
    expect(paths()).toEqual(['/runnel/play', '/runnel/play'])
    countPlay('runnel', w, new Date('2026-12-21T09:00:00Z'))
    countPlay('runnel', w, new Date('2026-12-21T12:00:00Z'))
    expect(paths()).toEqual(['/runnel/play', '/runnel/play', '/runnel/play', '/runnel/play/back', '/runnel/play'])
    expect([...w.store.entries()]).toEqual([['count:runnel:last-play', '2026-12-21']])
    // Another game's date is its own.
    countPlay('cathnivore', w, new Date('2026-12-21T12:00:00Z'))
    expect(paths().at(-1)).toBe('/cathnivore/play')
  })

  it('still counts the play when storage is blocked', () => {
    const w = fakeWindow()
    w.localStorage.getItem = () => {
      throw new Error('blocked')
    }
    countPlay('nightshift', w)
    expect(w.vaq).toEqual([['pageview', { path: '/nightshift/play' }]])
  })

  it('ignores an address that is not under the site', () => {
    const w = fakeWindow()
    count('https://elsewhere.example/x', w)
    expect(w.vaq).toBeUndefined()
  })
})
