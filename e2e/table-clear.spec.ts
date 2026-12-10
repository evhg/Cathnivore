import { test, expect } from '@playwright/test'

// Plan item 971: nothing sits on the board at 1440x900. On a fixed deal (Math.random seeded, so the Setup rolls the same
// seed every run) no hand card, the memo, a portrait or a producer has a region hex under it (sampled on an 8 px grid
// with elementsFromPoint, so the hexes' real outlines count, not their boxes), and the producer who opens the round
// speaks clear of the other producer's face.
test('the table objects stand clear of the board at 1440x900', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'the desktop table')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    let a = 971
    Math.random = () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296
  })
  await page.goto('/?e2eHandFan=1')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.mouse.move(2, 2)
  const line = page.locator('[data-producer-line]')
  await expect(line).toBeVisible({ timeout: 5000 })
  // its entrance settled
  await page.waitForTimeout(600)
  const m = await page.evaluate(() => {
    const sels = { card: '.table-hand .action-item', memo: '.table-head .plan-strip', rival: '.table-head .rival', producer: '.table-producer' }
    const hits: string[] = []
    for (const [k, s] of Object.entries(sels)) {
      for (const e of document.querySelectorAll(s)) {
        const q = e.getBoundingClientRect()
        if (q.width < 10 || q.height < 10) continue
        let n = 0
        for (let x = q.left + 2; x < q.right - 2; x += 8)
          for (let y = q.top + 2; y < q.bottom - 2; y += 8) if (document.elementsFromPoint(x, y).some((el) => el.closest('.region-hex') && !e.contains(el))) n++
        if (n) hits.push(`${k} ${n}`)
      }
    }
    const bubble = document.querySelector('[data-producer-line]')!
    const speaker = bubble.closest('.table-producer')
    const b = bubble.getBoundingClientRect()
    const faces = [...document.querySelectorAll('.table-producers-desk .table-producer')]
      .filter((p) => p !== speaker)
      .flatMap((p) => [...p.querySelectorAll('.fig-head, .fig-hair-back')].map((h) => h.getBoundingClientRect()))
      .filter((r) => r.width > 0 && r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom)
    return { hits, faces: faces.length }
  })
  expect(m.hits, 'objects over a hex').toEqual([])
  expect(m.faces, "the bubble over the other producer's face").toBe(0)
})
