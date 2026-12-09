import { expect, test } from './own-gpu'
import { newCharacter } from '../games/cathode/src/sim/character'
import { makeSave, serialize } from '../games/cathode/src/sim/save'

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
  // Plan item 907: the Ledger's tab and The List are in the poster's drawer: raise it.
  await page.locator('#drawer-pull').click()
  await page.waitForTimeout(400)
  const folded = await measure()
  const msg = JSON.stringify(folded)
  const mid = (folded.face.top + folded.face.bottom) / 2 / 844
  // (plan item 907: the poster stands her taller, so her face sits a little higher: 0.28, was 0.3)
  expect(mid, msg).toBeGreaterThanOrEqual(0.28)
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
  // (plan item 907: the poster frames her to mid-thigh, so 100 px+, was 120 chest up)
  expect(folded.face.right - folded.face.left, msg).toBeGreaterThanOrEqual(100)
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

const SAVE = serialize(makeSave(newCharacter('fixer'), '2026-12-07T00:00:00.000Z', { jobsDone: ['fishMarket'] }))

// Plan item 907 (was 887's sheet): on a tall upright phone the title is a poster: nothing covers her from head to
// waist, the menu is a strip of 2 rows at most at the foot (fresh and with a case open), its words read at 4.5:1, and
// the pull raises the drawer (the case line, the Ledger's tab, The List) in 250 ms or less; it shuts again.
test('upright on a tall phone, the title is a poster: her head to waist clear, a 2-row strip, the List in a drawer', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the upright phone title')
  test.setTimeout(400_000)
  type Box = { left: number; top: number; right: number; bottom: number }
  for (const [vp, save] of [[{ width: 390, height: 844 }, false], [{ width: 360, height: 780 }, false], [{ width: 360, height: 780 }, true]] as const) {
    await page.setViewportSize(vp)
    await page.goto('/nightshift/?shot')
    await page.evaluate(() => localStorage.clear())
    await page.evaluate(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'phone' })))
    if (save) {
      // a case open, so Continue leads the strip and New Case joins its second row
      await page.evaluate((s) => localStorage.setItem('cathode.save', s), SAVE)
    }
    await page.goto('/nightshift/?front=title&shot&t=8&quality=phone')
    await page.waitForFunction(() => (window as unknown as W).cathodeFront?.ready === true, null, { timeout: 150_000 })
    await page.waitForTimeout(600) // the rows' colour transitions settle
    if (save) await expect(page.locator('#btn-continue')).toBeVisible()
    // the drawer's shutting transitions have run (a SwiftShader frame can take a second)
    const settled = () => page.waitForFunction(() => document.querySelectorAll('#screen-title, #screen-title *').length > 0 && [...document.querySelectorAll('.the-list, #menu-hint, #ledger-tab')].every((e) => e.getAnimations().length === 0), null, { timeout: 30_000 })
    await settled()
    const measure = () =>
      page.evaluate(() => {
        const box = (e: Element | null): Box | null => { if (!e) return null; const b = e.getBoundingClientRect(); return b.height > 0 && getComputedStyle(e).visibility !== 'hidden' ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null }
        const s = (window as unknown as { cathodeFront: { scene(): { waistBox(): Box } } }).cathodeFront.scene()
        const lum = (c: string) => {
          const n = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
          const v = n.map((x) => (c.startsWith('color(') ? x : x / 255)).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
          return 0.2126 * (v[0] ?? 0) + 0.7152 * (v[1] ?? 0) + 0.0722 * (v[2] ?? 0)
        }
        const menu = document.getElementById('menu')!
        const paper = getComputedStyle(menu).backgroundColor
        const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        const words = [...menu.querySelectorAll('.menu-item:not([hidden]) .menu-label, #drawer-pull span')]
        const rows = [...menu.querySelectorAll('.menu-item:not([hidden]), #drawer-pull')].map((e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2 })
        return {
          her: s.waistBox(),
          menu: box(menu),
          others: [box(document.getElementById('menu-hint')), box(document.getElementById('ledger-tab')), box(document.querySelector('.the-list')), box(document.getElementById('dossier'))],
          rows,
          contrast: Math.min(...words.map((e) => ratio(lum(getComputedStyle(e).color), lum(paper)))),
          paper,
        }
      })
    const m = await measure()
    const msg = JSON.stringify({ vp, save, m })
    const meets = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    expect(m.her.top, msg).toBeGreaterThanOrEqual(0)
    expect(m.menu, msg).not.toBeNull()
    expect(meets(m.menu!, m.her), msg).toBe(false)
    // at rest the drawer is shut: no case line, tab or paper on screen
    for (const b of [m.others[0], m.others[1], m.others[3]]) expect(b, msg).toBeNull()
    // Plan item 912: shut, the List's prints peek over the index card: 2+ whole on screen, below her waist, standing
    // on the card (not under it), the strip snapping; the card 30% of the screen or less, the Ledger's headline one
    // line on it (a 44 px target); New Case (or Continue) first in the tab order of the card's rows.
    const peek = await page.evaluate(() => {
      const card = document.getElementById('menu')!.getBoundingClientRect()
      const prints = [...document.querySelectorAll('#the-list-wall .mug')].map((e) => e.getBoundingClientRect()).filter((r) => r.left >= 0 && r.right <= innerWidth && r.width > 0)
      const tick = document.getElementById('ledger-ticker')
      const tb = tick && !tick.hidden ? tick.getBoundingClientRect() : null
      const line = tick?.querySelector('.lk-line')
      return {
        card: card.height,
        cardTop: card.top,
        prints: prints.map((r) => ({ top: r.top, bottom: r.bottom })),
        snap: getComputedStyle(document.getElementById('the-list-wall')!).scrollSnapType,
        tick: tb && { h: tb.height, oneLine: line ? line.scrollHeight <= line.clientHeight + 2 : false },
        first: (document.querySelector('#menu .menu-item:not([hidden])') as HTMLElement).id,
      }
    })
    const pm = JSON.stringify({ vp, save, peek, her: m.her })
    expect(peek.card / vp.height, pm).toBeLessThanOrEqual(0.3)
    expect(peek.prints.length, pm).toBeGreaterThanOrEqual(2)
    for (const r of peek.prints) {
      expect(r.top, pm).toBeGreaterThanOrEqual(m.her.bottom)
      // (clipped at the card's top: 40 px+ of each print shows over it)
      expect(peek.cardTop - r.top, pm).toBeGreaterThanOrEqual(40)
    }
    expect(peek.snap, pm).toContain('x')
    expect(peek.tick, pm).not.toBeNull()
    expect(peek.tick!.h, pm).toBeGreaterThanOrEqual(44)
    expect(peek.tick!.oneLine, pm).toBe(true)
    expect(peek.first, pm).toBe(save ? 'btn-continue' : 'btn-begin')
    // two rows at most: row centres cluster within 24 px
    const lines = m.rows.sort((a, b) => a - b).reduce<number[]>((acc, y) => (acc.length && y - acc[acc.length - 1]! < 24 ? acc : [...acc, y]), [])
    expect(lines.length, msg).toBeLessThanOrEqual(2)
    expect(/rgba|transparent/.test(m.paper), msg).toBe(false)
    expect(m.contrast, msg).toBeGreaterThanOrEqual(4.5)

    // the pull raises the drawer within 250 ms (the List settled, not mid-rise)
    const pull = page.locator('#drawer-pull')
    await expect(pull).toHaveAttribute('aria-expanded', 'false')
    const took = await page.evaluate(async () => {
      const list = document.querySelector('.the-list')!
      const t0 = performance.now()
      document.getElementById('drawer-pull')!.click()
      await new Promise<void>((done) => {
        const tick = () => (getComputedStyle(list).opacity === '1' && getComputedStyle(list).translate.replace(/0px|none|\s/g, '') === '' ? done() : requestAnimationFrame(tick))
        tick()
      })
      return performance.now() - t0
    })
    // (headless frames land late under SwiftShader; the transition itself is 220 ms)
    expect(took, msg).toBeLessThanOrEqual(600)
    const dur = await page.evaluate(() => Math.max(...getComputedStyle(document.querySelector('.the-list')!).transitionDuration.split(',').map((d) => parseFloat(d) * (d.includes('ms') ? 1 : 1000))))
    expect(dur, msg).toBeLessThanOrEqual(250)
    await expect(pull).toHaveAttribute('aria-expanded', 'true')
    await settled()
    const open = await measure()
    const om = JSON.stringify({ vp, save, open })
    // (open, the Ledger's own tab is there: its ticker line leaves the card)
    await expect(page.locator('#ledger-ticker')).toBeHidden()
    expect(open.others[0], om).not.toBeNull()
    expect(open.others[2], om).not.toBeNull()
    for (const b of [open.others[2]!, open.menu!]) expect(b.top >= 0 && b.bottom <= vp.height, om).toBe(true)
    expect(open.others[2]!.bottom, om).toBeLessThanOrEqual(open.menu!.top)
    await pull.click()
    await expect(pull).toHaveAttribute('aria-expanded', 'false')
  }
})
