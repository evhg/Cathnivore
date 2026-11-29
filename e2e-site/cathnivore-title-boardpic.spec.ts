import { test, expect } from '@playwright/test'

// Item 760 under the site build: Cathnivore is served from /cathnivore/, so the phone title's board picture must load
// from under that base. A root path (/title-board/...) fell through to the site's HTML: the board drew 0 px tall and
// the title lost its board (critique plan1129a). Every layer has to decode and stand at the board's own size.
test('the phone title board picture loads under /cathnivore/ and stands full size', async ({ page }, info) => {
  test.skip(info.project.name !== 'site-phone', 'the board picture is a phone-only (<= 480 px) title')
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/cathnivore/')
  const imgs = page.locator('.title-board-pic-img')
  await expect(imgs).toHaveCount(2)
  await expect
    .poll(() => imgs.evaluateAll((els) => els.map((e) => (e as HTMLImageElement).naturalWidth > 0 && e.getBoundingClientRect().height > 150)))
    .toEqual([true, true])
  const srcs = await imgs.evaluateAll((els) => els.map((e) => new URL((e as HTMLImageElement).currentSrc).pathname))
  for (const s of srcs) expect(s).toMatch(/^\/cathnivore\/title-board\//)
})
