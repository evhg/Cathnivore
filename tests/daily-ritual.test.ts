import { describe, expect, it } from 'vitest'
import { countdownText, dailyRitual, dailyTicket, MAX_PENNANTS } from '../src/content/dailyRitual'
import type { DailyRecord, DailyResult } from '../src/content/daily'

const now = new Date('2026-11-05T18:30:00Z')
const day = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString().slice(0, 10)
const won: DailyResult = { won: true, rounds: 9, regions: 5, trust: 7 }
const lost: DailyResult = { won: false, rounds: 12, regions: 3, trust: 2 }
const rec = (entries: Array<[number, DailyResult]>): DailyRecord => ({ results: Object.fromEntries(entries.map(([n, r]) => [day(n), r])) })

describe('the Daily Market ritual (plan item 133)', () => {
  it('a player who never played has no receipt, no pennants and no streak line', () => {
    const r = dailyRitual(now, { results: {} })
    expect(r.last).toBeNull()
    expect(r.pennants).toBe(0)
    expect(r.status).toBe('none')
    expect(r.line).toBeNull()
  })
  it('a 3-day streak shows 3 pennants and yesterday on the receipt', () => {
    const r = dailyRitual(now, rec([[1, won], [2, won], [3, won]]))
    expect(r.pennants).toBe(3)
    expect(r.status).toBe('kept')
    expect(r.last?.date).toBe(day(1))
    expect(r.last?.today).toBe(false)
    expect(r.expression).toBe('delighted')
    expect(r.line).toMatch(/3 days running/)
  })
  it("today's result goes on the receipt once played", () => {
    const r = dailyRitual(now, rec([[0, won], [1, won]]))
    expect(r.last?.today).toBe(true)
    expect(r.streak).toBe(2)
  })
  it('the first Daily ever has its own line', () => {
    const r = dailyRitual(now, rec([[1, won]]))
    expect(r.status).toBe('first')
    expect(r.line).toMatch(/first Daily/)
  })
  it('a lost or missed day breaks the streak and worries her', () => {
    const lostDay = dailyRitual(now, rec([[1, lost], [2, won]]))
    expect(lostDay.status).toBe('broken')
    expect(lostDay.expression).toBe('worried')
    const missed = dailyRitual(now, rec([[3, won], [4, won]]))
    expect(missed.status).toBe('broken')
    expect(missed.line).toMatch(/missed/)
  })
  it('a long streak caps the bunting and counts the rest', () => {
    const r = dailyRitual(now, rec(Array.from({ length: 14 }, (_, i) => [i + 1, won] as [number, DailyResult])))
    expect(r.pennants).toBe(MAX_PENNANTS)
    expect(r.more).toBe(4)
  })
  it('counts down to the next Daily at 00:00 UTC', () => {
    const r = dailyRitual(now, { results: {} })
    expect(r.nextInMs).toBe(5.5 * 3_600_000)
    expect(countdownText(r.nextInMs)).toBe('5h 30m')
    expect(countdownText(59_000)).toBe('1m')
  })
})

describe("the phone title's Daily ticket (plan item 959)", () => {
  it("counts down to the same minute as D's face-down card, every minute of the day", () => {
    for (let m = 0; m < 24 * 60; m += 7) {
      const t = new Date(Date.parse('2026-12-10T00:00:00Z') + m * 60_000 + 17_000)
      expect(dailyTicket(t, { results: {} }).next).toBe(`Next in ${countdownText(dailyRitual(t, { results: {} }).nextInMs)}`)
    }
    expect(dailyTicket(new Date('2026-12-10T03:22:00Z'), { results: {} }).next).toBe('Next in 20h 38m')
    expect(dailyTicket(new Date('2026-12-10T23:30:30Z'), { results: {} }).next).toBe('Next in 30m')
  })
  it("says today's status: no sale yet, or the result as the board stamps it, and pins a pennant only on a win", () => {
    const open = dailyTicket(now, rec([[1, won]]))
    expect(open).toMatchObject({ status: 'No sale yet', won: false })
    expect(open.number).toBe(dailyRitual(now, rec([[1, won]])).next - 1)
    expect(dailyTicket(now, rec([[0, won]]))).toMatchObject({ status: 'Sold · 5/5 regions', won: true })
    expect(dailyTicket(now, rec([[0, lost]]))).toMatchObject({ status: 'Held · 3/5 regions', won: false })
  })
})
