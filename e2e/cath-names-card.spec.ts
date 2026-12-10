import { test, expect } from '@playwright/test'
import { fillSeed } from './setupSeed'
import { REGIONS } from '../src/content/map'
import type { RegionId } from '../src/engine/types'

// Plan item 936: the card Cath names ('I'd play Supply in Brindle Hills, love') is the card she rings: one card in the
// hand wears her 2 px green ring and leaf, its face names what she said, and on the desktop table it stands raised.
for (const seed of ['1', '7', '13']) {
  test(`Cath names the card she rings (seed ${seed})`, async ({ page }, info) => {
    await page.addInitScript(() => localStorage.setItem('cathnivore:campaign:v1', JSON.stringify({ version: 1, completed: [], playedAny: true })))
    await page.goto('/')
    await page.getByText('Quick Game').click()
    await fillSeed(page, seed)
    await page.getByRole('button', { name: 'Start' }).click()
    await page.locator('.game').waitFor()
    await page.mouse.move(5, 5)
    const seen: string[] = []
    // Her first few tips this turn: each names the ringed card; playing it brings the next (or ends her tips).
    for (let step = 0; step < 3; step++) {
      const line = page.getByTestId('suggest-line').first()
      if (step > 0 && !(await line.isVisible().catch(() => false))) break
      await expect(line).toContainText(/I[’']d play .+, love/, { timeout: 10_000 })
      const said = /I[’']d play (.+?), love/.exec((await line.innerText()).replace(/\s+/g, ' '))![1]!
      const ringed = page.locator('[data-hand-card][data-suggested]')
      await expect(ringed).toHaveCount(1)
      const m = await ringed.evaluate((it) => {
        const b = it.querySelector<HTMLElement>(':scope > button:first-child')!
        return {
          name: `${b.getAttribute('aria-label') ?? ''} ${b.innerText}`.replace(/\s+/g, ' '),
          ring: getComputedStyle(b).boxShadow,
          rise: getComputedStyle(it).getPropertyValue('--pick-rise').trim(),
        }
      })
      seen.push(said)
      const [card, region] = said.split(/ (?:in|on) /) as [string, string | undefined]
      expect(m.name, `'${said}' names the ringed card`).toContain(card)
      // A card with one region names it; a 'you pick' card leaves it to her chalk ring on the board.
      if (region && /you pick|Pick a region/.test(m.name)) {
        const id = (await page.locator('[data-cath-pick]').getAttribute('data-cath-pick'))!
        expect(REGIONS[id as RegionId]?.name, `'${said}': her ring is on ${region}`).toBe(region)
      } else if (region) expect(m.name, `'${said}': the ringed card plays in ${region}`).toContain(region)
      expect(m.ring, 'her 2 px ring').toMatch(/0px 0px 0px 2px/)
      if (info.project.name === 'desktop-chromium') expect(parseFloat(m.rise), 'raised in the hand').toBeLessThan(0)
      const before = said
      // A 'you pick' card arms the board instead of playing: checked above, it ends the walk.
      if (region && /you pick|Pick a region/.test(m.name)) break
      await ringed.locator(':scope > button:first-child').click()
      await expect.poll(async () => {
        const t = await page.getByTestId('suggest-line').first().innerText().catch(() => '')
        return t.includes(before) ? 'same' : 'moved'
      }, { timeout: 8000 }).toBe('moved')
    }
    expect(seen.length).toBeGreaterThanOrEqual(1)
  })
}
