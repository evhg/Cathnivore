import { test, expect, type Page } from '@playwright/test'
import { CHAPTERS } from '../src/content/chapters'
import { CHAPTER_HOMES } from '../src/content/campaignMap'
import { WIN_LINES } from '../src/content/campaignLines'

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

test('a won chapter strings bunting along its road to the next stop, and a fresh win strings it as Cath walks', async ({ page }, testInfo) => {
  test.skip(!['phone', 'desktop-chromium'].includes(testInfo.project.name), 'phone and desktop layouts')
  // two chapters won: three regions free (chapter 1's two homes and Saltmarsh), stop 3 active; chapter 2 just won
  await page.addInitScript(
    (k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat', 'word-of-mouth'], tutorialDone: true, pendingMoment: 'word-of-mouth' })),
    KEY,
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  const map = page.locator('.cmp-map')
  // the old leg (1 to 2) is strung already; the new one (2 to 3) strings itself in the walk
  await expect(page.locator('[data-flag-leg="0"] .cmp-legflag').first()).toBeAttached()
  // Cath speaks to the win, delighted, while the map frees its land and she walks on
  const cath = page.locator('.cmp-cath')
  await expect(cath).toHaveAttribute('data-moment', 'win')
  await expect(cath).toHaveAttribute('data-expression', 'delighted')
  await expect(cath.locator('.cmp-cath-line')).toHaveText(WIN_LINES['word-of-mouth']!)
  await expect(map).toHaveAttribute('data-phase', 'walk', { timeout: 3_000 })
  const fresh = page.locator('[data-flag-leg="1"][data-new="true"]')
  await expect(fresh).toBeAttached()
  const span = await fresh.locator('.cmp-legflag').evaluateAll((els) => {
    const ends = els.map((e) => {
      const cs = getComputedStyle(e)
      return parseFloat(cs.animationDelay) * 1000 + parseFloat(cs.animationDuration) * 1000
    })
    return { n: els.length, ms: Math.max(...ends), name: getComputedStyle(els[0]!).animationName }
  })
  expect(span.name).toBe('cmp-legflag-in')
  expect(span.n).toBeGreaterThanOrEqual(2)
  expect(span.ms).toBeGreaterThanOrEqual(600)
  expect(span.ms).toBeLessThanOrEqual(1200)
  await expect(map).toHaveAttribute('data-phase', 'done', { timeout: 6_000 })
  await expect(page.locator('.cmp-map [data-liberated="true"]')).toHaveCount(3)
  await expect(page.locator('.cmp-pin.cmp-pin-current')).toHaveAttribute('data-chapter', 'growing-season')
  await expect(page.locator('[data-flag-leg="1"] .cmp-legflag').first()).toBeAttached()
  await expect(page.locator('[data-flag-leg="2"]')).toHaveCount(0)
  // then she turns to the next chapter's line
  await expect(cath).not.toHaveAttribute('data-moment', 'win', { timeout: 4_000 })
  await expect(cath.locator('.cmp-cath-line')).not.toHaveText(WIN_LINES['word-of-mouth']!)
})

test('under reduced motion the fresh bunting only fades in', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'one layout')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(
    (k) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: ['fresh-meat'], tutorialDone: true, pendingMoment: 'fresh-meat' })),
    KEY,
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Campaign' }).click()
  await expect(page.locator('.cmp-map')).toHaveAttribute('data-phase', 'walk', { timeout: 3_000 })
  const flag = page.locator('[data-flag-leg="0"][data-new="true"] .cmp-legflag').first()
  expect(await flag.evaluate((e) => getComputedStyle(e).animationName)).toBe('cmp-legflag-fade')
})
