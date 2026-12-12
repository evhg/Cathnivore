import { expect, test } from '@playwright/test'

// Plan item 989: mid-round, every number a depot shows (its 'to go' board or plate and the van count of its lane's
// vehicles on the road) stands within 60 px of the depot, labelled (a word or the van), and a lane with a depot counting
// it has no swarm badge out over the field (plan1211b: D l27's '233' and '41' floated 350 px off over a strawberry field).

type R = { x: number; y: number; w: number; h: number }
type HG = { game(): { level: { towers: string[] } }; sendWave(g: unknown, force?: boolean): void; renderer(): { depotRects?(): R[] } | null }

const seed = (level: number) => JSON.stringify({ version: 3, stars: Object.fromEntries(Array.from({ length: level - 1 }, (_, i) => [String(i + 1), 3])), seenBefore: { [level]: true }, seen: {}, tips: { all: true } })

const gap = (a: R, b: R) => Math.hypot(Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w)), Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h)))

for (const mode of ['2d', '3d'] as const)
  test(`${mode}: every depot number stands by its depot, labelled`, async ({ page }, info) => {
    test.skip(mode === '3d' && info.project.name !== 'site-desktop', '3D at D only (headless WebGL is slow)')
    test.setTimeout(mode === '3d' ? 240_000 : 90_000)
    const level = mode === '3d' ? 27 : 34
    await page.goto('/hedgerow/?sandbox=1')
    await page.evaluate((s) => localStorage.setItem('hedgerow:v1', s), seed(level))
    await page.goto(`/hedgerow/?sandbox=1&level=${level}${mode === '2d' ? '&2d' : ''}`)
    await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 120_000 })
    await page.addStyleTag({ content: '#intro { display: none !important; }' })
    await page.evaluate(() => {
      const hg = (window as unknown as { hedgerow: HG }).hedgerow
      for (let i = 0; i < 3; i++) hg.sendWave(hg.game(), true)
    })
    const out = page.locator('.depot-out:not([hidden]), .gate-plate:not([hidden]) > .gate-plate-out:not([hidden])')
    await expect.poll(() => out.count(), { timeout: mode === '3d' ? 120_000 : 20_000 }).toBeGreaterThan(0)
    await page.waitForTimeout(mode === '3d' ? 4000 : 1500)
    const f = await page.evaluate((m) => {
      const cv = document.getElementById('canvas')!.getBoundingClientRect()
      const box = (e: Element): R => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }
      const hg = (window as unknown as { hedgerow: HG }).hedgerow
      const depots: R[] = m === '2d'
        ? [...document.querySelectorAll<HTMLElement>('[data-depot]')].sort((a, b) => Number(a.dataset.depot) - Number(b.dataset.depot)).map((d) => box(d.querySelector('svg') ?? d))
        : (hg.renderer()?.depotRects?.() ?? []).map((r) => ({ x: r.x + cv.left, y: r.y + cv.top, w: r.w, h: r.h }))
      const nums = m === '2d'
        ? [...document.querySelectorAll<HTMLElement>('[data-depot]')].flatMap((d) =>
            [...d.querySelectorAll<HTMLElement>('.depot-board, .depot-out:not([hidden])')].map((e) => ({ lane: Number(d.dataset.depot), text: e.textContent!.trim(), van: !!e.querySelector('svg'), box: box(e), cls: e.className })))
        : [...document.querySelectorAll<HTMLElement>('.gate-plate[data-leaving]:not([hidden])')].flatMap((p) => {
            const lane = Number(p.dataset.lane)
            const o = p.querySelector<HTMLElement>('.gate-plate-out:not([hidden])')
            return [
              { lane, text: p.querySelector('.gate-plate-count')!.textContent!.trim(), van: false, box: box(p), cls: 'plate', off: p.hasAttribute('data-off') },
              ...(o ? [{ lane, text: o.textContent!.trim(), van: !!o.querySelector('svg'), box: box(o), cls: 'plate-out', off: p.hasAttribute('data-off') }] : []),
            ]
          })
      const badges = m === '2d'
        ? (window as unknown as { hedgerow: { field2d(): { badges: unknown[] } | null } }).hedgerow.field2d()?.badges.length ?? 0
        : document.querySelectorAll('.swarm-badge:not(.column-count):not([hidden])').length
      return { depots, nums, badges }
    }, mode)
    expect(f.depots.length, 'depots').toBeGreaterThan(0)
    expect(f.nums.some((n) => n.van), 'a van count shows').toBe(true)
    expect(f.badges, 'swarm badges on lanes whose depot counts them').toBe(0)
    for (const n of f.nums) {
      // (a word or the van labels every number)
      if (n.van) expect(n.text, n.cls).toMatch(/^\d+$/)
      else expect(n.text.toLowerCase(), n.cls).toMatch(/^\d+\s*(to go|next)$/)
      // (an edge chip points out to a depot past the frame's side: its place is the edge, not the depot)
      if ((n as { off?: boolean }).off) continue
      const d = f.depots[n.lane]
      expect(d, `lane ${n.lane}'s depot`).toBeTruthy()
      expect(gap(n.box, d!), `${n.cls} '${n.text}' to its depot`).toBeLessThanOrEqual(60)
    }
  })
