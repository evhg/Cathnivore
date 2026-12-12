import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isFirstVisit, loadCampaign, markChapterComplete, markGamePlayed } from '../src/platform/storage'
import { pointerPath } from '../src/ui/pointerPath'

// Plan item 938: the title's first visit lasts until any game is finished, and its tail ends at the Campaign sign.
describe('isFirstVisit', () => {
  const data = new Map<string, string>()
  beforeEach(() => {
    data.clear()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
        removeItem: (k: string) => void data.delete(k),
      },
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is a fresh save until a game ends, a chapter is won or a Daily is played', () => {
    expect(isFirstVisit()).toBe(true)
    expect(isFirstVisit(loadCampaign(), true)).toBe(false)
    markGamePlayed()
    expect(isFirstVisit()).toBe(false)
    data.clear()
    markChapterComplete('fresh-meat')
    expect(isFirstVisit()).toBe(false)
  })
})

describe('pointerPath', () => {
  it('at D leaves the bubble left and ends just right of the sign', () => {
    const p = pointerPath({ left: 469, top: 236, right: 829, bottom: 300 }, { left: 66, top: 512, right: 330, bottom: 604 }, 1440)
    expect(p.end).toEqual({ x: 340, y: 558 })
    expect(p.d.startsWith('M473 290')).toBe(true)
  })
  it('at P runs down the right margin and ends on the sign top, inside the screen', () => {
    const p = pointerPath({ left: 166, top: 151, right: 376, bottom: 219 }, { left: 19, top: 607, right: 370, bottom: 688 }, 390)
    expect(p.end).toEqual({ x: 352, y: 604 })
    for (const n of p.d.match(/-?\d+(\.\d+)?/g)!.filter((_, i) => i % 2 === 0)) expect(Number(n)).toBeLessThanOrEqual(378)
    // plan item 1000 line 7: the head points down onto the sign, not sideways into the board's corner
    const [x0, y0, , , x1, y1] = p.head.match(/-?\d+(\.\d+)?/g)!.map(Number)
    expect(y0).toBeLessThan(p.end.y)
    expect(y1).toBeLessThan(p.end.y)
    expect(Math.abs((x0! + x1!) / 2 - p.end.x)).toBeLessThan(6)
    // plan item 944 line 1: between the bubble and the sign it runs straight down the margin, off the board's hexes
    expect(p.d).toContain('L378 564')
  })
})
