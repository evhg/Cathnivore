import { test, expect, type Page } from '@playwright/test'
import { CHAPTERS } from '../src/content/chapters'
import { CHAPTER_HOMES } from '../src/content/campaignMap'

// Plan item 1007: picking or pointing at a chapter lights exactly the regions it plays on: its home regions
// (`data-play="home"`), the rest of its board (`"field"`), and nothing else, which recedes under a paper veil.
const KEY = 'cathnivore:campaign:v1'

async function played(page: Page): Promise<Record<string, string>> {
  return page.locator('.cmp-map-svg .cmp-map-hex[data-play]').evaluateAll((els) =>
    Object.fromEntries(els.map((e) => [(e as HTMLElement).dataset.region!, (e as HTMLElement).dataset.play!])),
  )
}

function expected(id: string): Record<string, string> {
  const c = CHAPTERS.find((x) => x.id === id)!
  const homes = CHAPTER_HOMES[id] ?? []
  return Object.fromEntries(c.activeRegions.map((r) => [r, homes.includes(r) ? 'home' : 'field']))
}

test('each chapter lights exactly the regions it plays on', async ({ page }, testInfo) => {
  test.skip(!['phone', 'desktop-chromium'].includes(testInfo.project.name), 'phone and desktop layouts')
  const phone = testInfo.project.name === 'phone'
  await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true })), KEY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  // at rest the next chapter (2) is lit
  await expect(page.locator('.cmp-map')).toHaveAttribute('data-lit-chapter', 'word-of-mouth')
  expect(await played(page)).toEqual(expected('word-of-mouth'))
  for (const c of CHAPTERS) {
    if (phone) await page.locator(`.cmp-pin[data-chapter="${c.id}"] .cmp-pin-hit`).click({ force: true })
    else await page.locator(`.cmp-path > .cmp-stop[data-chapter="${c.id}"] .cmp-card`).first().hover()
    await expect(page.locator('.cmp-map')).toHaveAttribute('data-lit-chapter', c.id)
    expect(await played(page), c.id).toEqual(expected(c.id))
  }
  // a region outside chapter 4's field recedes; one inside it doesn't
  if (phone) await page.locator('.cmp-pin[data-chapter="the-plan"] .cmp-pin-hit').click({ force: true })
  else await page.locator('.cmp-path > .cmp-stop[data-chapter="the-plan"] .cmp-card').first().hover()
  await expect(page.locator('.cmp-map')).toHaveAttribute('data-chosen', 'true')
  const veil = (r: string) => page.locator(`.cmp-map-svg [data-region="${r}"] > .cmp-map-veil`).evaluate((e) => Number(getComputedStyle(e).opacity))
  await expect.poll(() => veil('saltmarsh'), { timeout: 2_000 }).toBeGreaterThan(0.45)
  expect(await veil('oakvale')).toBe(0)
})
