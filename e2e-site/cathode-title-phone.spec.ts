import { expect, test } from './own-gpu'

// Plan item 652: an upright phone's title is composed as a poster around Cath. Once the live street draws, her face
// sits in the upper-middle of the screen (its centre 30-55% down), no menu row or the Ledger's tab covers it, and the
// tab (the folded paper) is a 44 px target that opens the paper and folds it again, her face still clear.

type B = { left: number; top: number; right: number; bottom: number }
type W = { cathodeFront?: { ready: boolean; scene(): { faceBox(): B; stats: { frames: number } } | null } }

test('at 390x844 the title frames her face in the upper middle, clear of the menu and the Ledger', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the upright phone title')
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/nightshift/?shot')
  await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
  await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
  await page.waitForFunction(() => (window as unknown as W).cathodeFront?.ready === true, null, { timeout: 150_000 })
  // The live 3D frame, not the poster under it.
  await page.waitForFunction(() => ((window as unknown as W).cathodeFront?.scene()?.stats.frames ?? 0) > 2, null, { timeout: 200_000 })
  const meets = (a: B, b: B) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  const measure = () =>
    page.evaluate(() => {
      const box = (e: Element): B => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }
      return {
        face: (window as unknown as W).cathodeFront!.scene()!.faceBox(),
        menu: [...document.querySelectorAll('#menu .menu-label')].map(box),
        tab: box(document.querySelector('#ledger-tab')!),
        paper: document.querySelector('#dossier.is-open') ? box(document.querySelector('#dossier')!) : null,
        list: document.querySelector('.the-list') ? box(document.querySelector('.the-list')!) : null,
        card: document.querySelector('#menu') ? box(document.querySelector('#menu')!) : null,
        scroll: document.scrollingElement!.scrollHeight - innerHeight,
      }
    })
  const folded = await measure()
  const msg = JSON.stringify(folded)
  const mid = (folded.face.top + folded.face.bottom) / 2 / 844
  expect(mid, msg).toBeGreaterThanOrEqual(0.3)
  expect(mid, msg).toBeLessThanOrEqual(0.55)
  for (const m of folded.menu) expect(meets(m, folded.face), msg).toBe(false)
  // Plan item 678: she is the poster: her face 70 px+ tall, The List a strip below her shoulders (a face's height
  // under her chin) and whole on screen with the menu card, nothing scrolled.
  expect(folded.face.bottom - folded.face.top, msg).toBeGreaterThanOrEqual(70)
  expect(folded.list, msg).not.toBeNull()
  expect(folded.list!.top, msg).toBeGreaterThanOrEqual(folded.face.bottom + (folded.face.bottom - folded.face.top))
  for (const b of [folded.list!, folded.card!]) expect(b.top >= 0 && b.bottom <= 844 && b.left >= 0 && b.right <= 390, msg).toBe(true)
  expect(folded.scroll, msg).toBeLessThanOrEqual(0)
  expect(meets(folded.tab, folded.face), msg).toBe(false)
  // Plan item 776: one composed poster: she is framed chest up (her face 120 px+ wide); the List's polaroids fill the
  // band under the Ledger (no gap over 48 px), snap one by one with a 24 px+ peek of the next, and carry a dot each.
  expect(folded.face.right - folded.face.left, msg).toBeGreaterThanOrEqual(120)
  const strip = await page.evaluate(() => {
    const wall = document.querySelector<HTMLElement>('#the-list-wall')!
    const list = document.querySelector('.the-list')!.getBoundingClientRect()
    const mugs = [...wall.querySelectorAll('.mug')].map((m) => m.getBoundingClientRect())
    const firstCut = mugs.find((r) => r.right > list.right)
    return {
      snap: getComputedStyle(wall).scrollSnapType,
      peek: firstCut ? list.right - firstCut.left : 0,
      dots: document.querySelectorAll('.list-dots i').length,
      on: document.querySelectorAll('.list-dots i.is-on').length,
      mugs: mugs.length,
      tabBottom: document.querySelector('#ledger-tab')!.getBoundingClientRect().bottom,
      listTop: list.top,
    }
  })
  const sm = JSON.stringify(strip)
  expect(strip.snap, sm).toContain('x')
  expect(strip.peek, sm).toBeGreaterThanOrEqual(24)
  expect(strip.dots, sm).toBe(strip.mugs)
  expect(strip.on, sm).toBe(1)
  expect(strip.listTop - strip.tabBottom, sm).toBeLessThanOrEqual(48)
  expect(folded.tab.bottom - folded.tab.top, msg).toBeGreaterThanOrEqual(44)
  await expect(page.locator('#ledger-tab')).toHaveAttribute('aria-expanded', 'false')

  // Open: the paper unfolds under the tab, off her face.
  await page.locator('#ledger-tab').click()
  await expect(page.locator('#ledger-tab')).toHaveAttribute('aria-expanded', 'true')
  await page.waitForTimeout(1500)
  const open = await measure()
  expect(open.paper, JSON.stringify(open)).not.toBeNull()
  expect(meets(open.paper!, open.face), JSON.stringify(open)).toBe(false)
  // ...and a second tap folds it again.
  await page.locator('#ledger-tab').click()
  await expect(page.locator('#ledger-tab')).toHaveAttribute('aria-expanded', 'false')
})

// Plan item 850: the street's first live frame is drawn inside the scene's open, before the page staged her, so on a
// phone it framed her face low behind The List (and under SwiftShader that frame held for ~30 s); the age gate's lens
// aimed so low her head was 120 px above the screen. Both first frames are now fitted: the title's face in the upper
// middle off the menu, the gate's face whole above its copy.
for (const gate of [false, true]) {
  test(`at 390x844 the street's first live frame frames her (${gate ? 'age gate' : 'title'})`, async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'the upright phone title')
    test.setTimeout(300_000)
    await page.setViewportSize({ width: 390, height: 844 })
    if (!gate) await page.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
    await page.goto('/nightshift/?quality=phone')
    await page.waitForFunction(() => ((window as unknown as W).cathodeFront?.scene()?.stats.frames ?? 0) >= 1, null, { timeout: 250_000, polling: 100 })
    const r = await page.evaluate(() => {
      const box = (e: Element | null): B | null => { if (!e) return null; const b = e.getBoundingClientRect(); return b.height > 0 ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null }
      const s = (window as unknown as W).cathodeFront!.scene()!
      return {
        frames: s.stats.frames,
        face: s.faceBox(),
        menu: box(document.querySelector('#menu')),
        copy: box(document.querySelector('#screen-gate:not([hidden]) #gate-title')),
      }
    })
    const msg = JSON.stringify(r)
    expect(r.face.top, msg).toBeGreaterThanOrEqual(0)
    expect(r.face.left, msg).toBeGreaterThanOrEqual(0)
    expect(r.face.right, msg).toBeLessThanOrEqual(390)
    expect(r.face.top / 844, msg).toBeGreaterThanOrEqual(gate ? 0.08 : 0.18)
    expect(r.face.top / 844, msg).toBeLessThanOrEqual(0.45)
    if (gate) {
      expect(r.copy, msg).not.toBeNull()
      expect(r.face.bottom, msg).toBeLessThanOrEqual(r.copy!.top)
    } else {
      expect(r.menu, msg).not.toBeNull()
      // (plan item 887: on a tall phone the menu is a sheet under her, not a column beside her)
      expect(r.face.bottom, msg).toBeLessThanOrEqual(r.menu!.top)
      expect(r.face.bottom / 844, msg).toBeLessThanOrEqual(0.55)
    }
  })
}

// Plan item 887: on a tall upright phone she is framed face and shoulders in the top half, the menu a sheet under her:
// no menu entry, case line or Ledger tab meets her face-and-shoulders box, and the sheet's words read at 4.5:1.
test('upright on a tall phone, the menu, the case line and the Ledger keep off her face and shoulders', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the upright phone title')
  test.setTimeout(300_000)
  type Box = { left: number; top: number; right: number; bottom: number }
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 780 }]) {
    await page.setViewportSize(vp)
    await page.goto('/nightshift/?shot')
    await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
    await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
    await page.waitForFunction(() => (window as unknown as W).cathodeFront?.ready === true, null, { timeout: 150_000 })
    await page.waitForTimeout(600) // the rows' colour transitions settle
    const m = await page.evaluate(() => {
      const box = (e: Element | null): Box | null => { if (!e) return null; const b = e.getBoundingClientRect(); return b.height > 0 ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null }
      const s = (window as unknown as { cathodeFront: { scene(): { shoulderBox(): Box } } }).cathodeFront.scene()
      // rgb() reads 0-255, color(srgb ...) 0-1
      const lum = (c: string) => {
        const n = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
        const v = n.map((x) => (c.startsWith('color(') ? x : x / 255)).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
        return 0.2126 * (v[0] ?? 0) + 0.7152 * (v[1] ?? 0) + 0.0722 * (v[2] ?? 0)
      }
      const menu = document.getElementById('menu')!
      const paper = getComputedStyle(menu).backgroundColor
      const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const k = Math.min(...[...menu.querySelectorAll('.menu-item:not([hidden]) .menu-label')].map((e) => ratio(lum(getComputedStyle(e).color), lum(paper))))
      return {
        bust: s.shoulderBox(),
        boxes: [box(menu), box(document.getElementById('menu-hint')), box(document.getElementById('ledger-tab'))],
        contrast: k,
        paper,
      }
    })
    const msg = JSON.stringify({ vp, m })
    const meets = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    expect(m.bust.top, msg).toBeGreaterThanOrEqual(0)
    for (const b of m.boxes) {
      expect(b, msg).not.toBeNull()
      expect(meets(b!, m.bust), msg).toBe(false)
    }
    // the face and shoulders in the top ~55% of the screen
    expect(m.bust.bottom / vp.height, msg).toBeLessThanOrEqual(0.56)
    expect(/rgba|transparent/.test(m.paper), msg).toBe(false)
    expect(m.contrast, msg).toBeGreaterThanOrEqual(4.5)
  }
})
