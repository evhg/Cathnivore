import { expect, test } from '@playwright/test'

// Plan item 420: on the act map Cath stands on her stop (a token 64 px tall or more, her foot within 8 px of the
// coin), walks the trail to a newly opened stop in about a second, and the docked level card covers no trail.
for (const vp of [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
]) {
  test(`at ${vp.width}x${vp.height} Cath stands on her stop and the card keeps off the trail`, async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'desktop sizes')
    await page.setViewportSize(vp)
    await page.goto('/hedgerow/')
    await page.waitForSelector('#screen-select .node.next .you')
    await page.waitForTimeout(1200)
    const r = await page.evaluate(() => {
      const you = document.querySelector('#screen-select .node.next .you')!.getBoundingClientRect()
      const c = document.querySelector('#screen-select .node.next .level-num')!.getBoundingClientRect()
      const fx = you.x + you.width / 2
      const fy = you.bottom
      const gap = Math.hypot(Math.max(c.left - fx, 0, fx - c.right), Math.max(c.top - fy, 0, fy - c.bottom))
      // The trail's own strokes, sampled along their length, against the docked card's box.
      const card = document.querySelector('#screen-select .act-has-card .level-card')?.getBoundingClientRect()
      let hits = 0
      if (card && card.width) {
        for (const path of document.querySelectorAll<SVGPathElement>('#screen-select .act-has-card .trail-path path')) {
          const m = path.getScreenCTM()
          if (!m || getComputedStyle(path).visibility === 'hidden') continue
          const len = path.getTotalLength()
          for (let s = 0; s <= len; s += 4) {
            const p = path.getPointAtLength(s).matrixTransform(m)
            if (p.x > card.left && p.x < card.right && p.y > card.top && p.y < card.bottom) hits++
          }
        }
      }
      return { h: you.height, gap, hits, card: !!card }
    })
    // (plan item 496: 110 px+ on a desktop of 1100 px or more; 64 px+ elsewhere)
    expect(r.h).toBeGreaterThanOrEqual(!hasTouch && vp.width >= 1100 ? 110 : 64)
    expect(r.gap).toBeLessThanOrEqual(8)
    expect(r.card).toBe(true)
    expect(r.hits).toBe(0)
  })
}

test('her walk down the trail takes about a second', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'one check is enough')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/hedgerow/')
  await page.waitForSelector('#screen-select .node.next .you')
  const d = await page.evaluate(() => {
    const you = document.querySelector<HTMLElement>('#screen-select .node.next .you')!
    you.classList.add('walking')
    const s = getComputedStyle(you)
    const names = s.animationName.split(',').map((x) => x.trim())
    return parseFloat(s.animationDuration.split(',')[names.indexOf('walk')]!)
  })
  expect(d).toBeGreaterThanOrEqual(0.8)
  expect(d).toBeLessThanOrEqual(1.2)
})

// Plan item 805 (plan1202b hedge-menu-D): on a desktop the pin's head stood over the right third of her stop's
// picture. It leans off the coin about its point: her portrait's centre stands 15 px or more outside the coin's circle
// (7 px upright, 22-27 leaning), and the token's foot stays on the coin (the first test above).
for (const vp of [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
]) {
  for (const save of ['fresh', 'act 4'] as const) {
    test(`at ${vp.width}x${vp.height} (${save}) her pin's head keeps off her stop's picture`, async ({ page, hasTouch }) => {
      test.skip(hasTouch, 'desktop sizes')
      await page.setViewportSize(vp)
      if (save === 'act 4') {
        await page.goto('/hedgerow/?2d')
        await page.evaluate(() => {
          const stars = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i + 1), 3]))
          const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true, bridge: true }
          localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 21: true, 27: true }, tips }))
        })
      }
      await page.goto('/hedgerow/')
      await page.waitForSelector('#screen-select .node.next .you svg.you-pin svg.cath')
      await page.waitForTimeout(1200)
      const r = await page.evaluate(() => {
        const c = document.querySelector('#screen-select .node.next .level-num')!.getBoundingClientRect()
        const f = document.querySelector('#screen-select .node.next .you svg.you-pin svg.cath')!.getBoundingClientRect()
        const d = Math.hypot(f.x + f.width / 2 - (c.x + c.width / 2), f.y + f.height / 2 - (c.y + c.height / 2))
        return { d: Math.round(d), coinR: Math.round(Math.min(c.width, c.height) / 2) }
      })
      // (plan item 901, plan1206d hedge-menu-D: at 15 px her medallion still met level 31's picture; it leans 30 deg now, 29-34 px)
      expect(r.d - r.coinR, JSON.stringify(r)).toBeGreaterThanOrEqual(28)
    })
  }
}

// Plan item 823 (plan1203c hedge-menu-P): on a phone her pin stood 2 px off the next stop's glowing ring at level 31.
// Now its drawn box keeps 4 px or more off the coin's box on its side, and stays on screen.
test('on a phone (act 4) her pin keeps off the next stop and on screen', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the phone map')
  await page.goto('/hedgerow/?2d')
  await page.evaluate(() => {
    const stars = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i + 1), 3]))
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: {}, seen: {}, tips: { all: true } }))
  })
  await page.goto('/hedgerow/')
  await page.waitForSelector('#screen-select .node.next .you svg')
  await page.waitForTimeout(1200)
  const r = await page.evaluate(() => {
    const you = document.querySelector<HTMLElement>('#screen-select .node.next .you')!
    const y = you.querySelector('svg')!.getBoundingClientRect()
    const c = you.closest('.node')!.querySelector('.level-num')!.getBoundingClientRect()
    const gap = you.dataset.side === 'left' ? c.left - y.right : y.left - c.right
    return { gap, left: y.left, right: y.right, vw: innerWidth }
  })
  expect(r.gap, JSON.stringify(r)).toBeGreaterThanOrEqual(4)
  expect(r.left).toBeGreaterThanOrEqual(0)
  expect(r.right).toBeLessThanOrEqual(r.vw)
})
