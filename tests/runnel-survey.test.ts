// Plan item 956: Hollowell's surveyor and the week's stakes, derived from the week's results.
import { describe, expect, it } from 'vitest'
import { SURVEY_HOLD, stakesSvg, surveyWeek, surveyorSvg } from '../games/runnel/src/survey'
import type { DailyResult } from '../games/runnel/src/store'

const won = { taps: 20, par: 20 } as unknown as DailyResult

describe('runnel survey (item 956)', () => {
  it('stakes are 7 minus the week\'s solved days', () => {
    // 2026-12-10 is a Thursday: Monday 12-07 to Sunday 12-13
    expect(surveyWeek('2026-12-10', {})).toEqual({ stakes: 7, solved: 0, gone: false, sold: false })
    expect(surveyWeek('2026-12-10', { '2026-12-07': won, '2026-12-09': won })).toEqual({ stakes: 5, solved: 2, gone: false, sold: false })
    // last week's days don't count
    expect(surveyWeek('2026-12-10', { '2026-12-06': won, '2026-12-01': won }).stakes).toBe(7)
  })
  it(`he packs up at ${SURVEY_HOLD} solved days`, () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']
    const r = Object.fromEntries(days.map((d) => [d, won]))
    expect(surveyWeek('2026-12-11', r)).toEqual({ stakes: 2, solved: 5, gone: true, sold: false })
    delete r['2026-12-11']
    expect(surveyWeek('2026-12-11', r).gone).toBe(false)
  })
  it('stands a SOLD board after a short week, until this week\'s first solve', () => {
    // last week (11-30 to 12-06): two days solved
    const r: Record<string, DailyResult> = { '2026-12-01': won, '2026-12-03': won }
    expect(surveyWeek('2026-12-08', r).sold).toBe(true)
    expect(surveyWeek('2026-12-08', { ...r, '2026-12-07': won }).sold).toBe(false)
    // five last week: no board; nothing played last week: none
    const full = Object.fromEntries(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d) => [d, won]))
    expect(surveyWeek('2026-12-08', full).sold).toBe(false)
    expect(surveyWeek('2026-12-08', {}).sold).toBe(false)
  })
  it('draws one flag per stake and the surveyor', () => {
    for (let n = 1; n <= 7; n++) expect(stakesSvg(n).match(/fill="#f26a1b"/g)?.length).toBe(n)
    expect(surveyorSvg()).toMatch(/^<svg viewBox="0 0 48 48"/)
    // the day just solved: one more, pulled
    expect(stakesSvg(3, true).match(/fill="#f26a1b"/g)?.length).toBe(4)
    expect(stakesSvg(3, true).match(/stake-pulled/g)?.length).toBe(1)
  })
})
