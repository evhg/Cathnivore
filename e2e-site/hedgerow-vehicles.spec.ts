import { expect, test } from '@playwright/test'

// Plan item 105: every vehicle on the 2D lane at level 21 (and every fleet rung) is drawn 28 px long or more at D
// and 20 on a phone, at the field's real cell size, and no two vehicle types share a silhouette (overlap under 90%).
type Sil = { w: number; h: number; len: number; mask: number[] }
type HG = { game(): { level: { waves: Array<Array<{ enemy: string }>> } } | null; cellCenter(c: number, r: number): { x: number } | null; enemySilhouette(k: string, cell: number, above?: boolean): Sil; propIconGrey(p: string, d: number): { w: number; grey: number[] } }

test('2D vehicles are long enough to read and each has its own silhouette', async ({ page, hasTouch }) => {
  test.setTimeout(120_000)
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate(() => {
    const stars = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [String(i + 1), 3]))
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { 21: true }, seen: {}, tips: { all: true } }))
  })
  await page.goto('/hedgerow/?sandbox=1&2d&level=21')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
  const r = await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    const cell = Math.round(hg.cellCenter(1, 0)!.x - hg.cellCenter(0, 0)!.x)
    const kinds = [...new Set(hg.game()!.level.waves.flat().map((g) => g.enemy).concat(['courier', 'hatchback', 'van', 'pickup', 'sprinter', 'lorry', 'quad']))]
    const sils = kinds.map((k) => [k, hg.enemySilhouette(k, cell)] as const)
    const lens = sils.map(([k, s]) => [k, s.len] as const)
    const same: string[] = []
    for (let i = 0; i < sils.length; i++)
      for (let j = i + 1; j < sils.length; j++) {
        const a = sils[i]![1].mask
        const b = sils[j]![1].mask
        let and = 0
        let or = 0
        for (let p = 0; p < a.length; p++) {
          and += a[p]! & b[p]!
          or += a[p]! | b[p]!
        }
        if (or && and / or > 0.9) same.push(`${sils[i]![0]}~${sils[j]![0]}`)
      }
    return { cell, lens, same }
  })
  const min = hasTouch ? 20 : 28
  for (const [k, len] of r.lens) expect(len, `${k} at a ${r.cell} px cell`).toBeGreaterThanOrEqual(min)
  expect(r.same).toEqual([])
})

// Plan item 749: the Fleet's six classes told apart by outline alone (the greyscale test): any two classes' masks,
// drawn from above at the field's cell, overlap by 0.8 or less (intersection over union).
test('the Fleet classes differ in outline: pairwise mask IoU 0.8 or less (plan item 749)', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/hedgerow/?sandbox=1&2d&level=27')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
  const r = await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    const cell = Math.round(hg.cellCenter(1, 0)!.x - hg.cellCenter(0, 0)!.x)
    // Plan item 749 slice 2: with the plated lorry and the drone as a Fleet level draws them (from above).
    const kinds = ['courier', 'hatchback', 'van', 'pickup', 'sprinter', 'lorry', 'steel', 'drone']
    const sils = kinds.map((k) => [k, hg.enemySilhouette(k, cell, true)] as const)
    const pairs: Array<[string, number]> = []
    for (let i = 0; i < sils.length; i++)
      for (let j = i + 1; j < sils.length; j++) {
        const a = sils[i]![1].mask
        const b = sils[j]![1].mask
        let and = 0
        let or = 0
        for (let p = 0; p < a.length; p++) {
          and += a[p]! & b[p]!
          or += a[p]! | b[p]!
        }
        pairs.push([`${sils[i]![0]}~${sils[j]![0]}`, Math.round((and / Math.max(1, or)) * 100) / 100])
      }
    return { cell, pairs }
  })
  console.log(r.cell, JSON.stringify(r.pairs))
  expect(r.pairs.filter(([, iou]) => iou > 0.8)).toEqual([])
})

// Plan item 905: Hollowell's convoy at level 34 told apart at a glance: every pair of its kinds' 2D outlines at a
// 24 px cell, from above (as a Fleet level draws them) and side-on, overlaps by 0.75 IoU or less.
test('level 34 convoy kinds differ in outline at a 24 px cell: pairwise IoU 0.75 or less (plan item 905)', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/hedgerow/?sandbox=1&2d&level=34')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
  const over = await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    const kinds = [...new Set(hg.game()!.level.waves.flat().map((g) => g.enemy))]
    const out: string[] = []
    for (const above of [true, false]) {
      const sils = kinds.map((k) => [k, hg.enemySilhouette(k, 24, above).mask] as const)
      for (let i = 0; i < sils.length; i++)
        for (let j = i + 1; j < sils.length; j++) {
          const a = sils[i]![1]
          const b = sils[j]![1]
          let and = 0
          let or = 0
          for (let p = 0; p < a.length; p++) {
            and += a[p]! & b[p]!
            or += a[p]! | b[p]!
          }
          const v = and / Math.max(1, or)
          if (v > 0.75) out.push(`${above ? 'above' : 'side'} ${sils[i]![0]}~${sils[j]![0]} ${v.toFixed(2)}`)
        }
    }
    return out
  })
  expect(over).toEqual([])
})

// Plan item 802: every Fleet property's roof stamp (seal, rotor, frost...) told apart in greyscale at the size a
// lorry carries it at 1440: any two differ in the roundel's tone (mean luma 20+ apart) or in the pictogram's ink
// (ink masks overlapping 0.6 or less, intersection over union).
test('the property roof stamps differ in greyscale: tone or pictogram (plan item 802)', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/hedgerow/?sandbox=1&2d&level=27')
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: HG }).hedgerow?.game(), null, { timeout: 60_000 })
  const r = await page.evaluate(() => {
    const hg = (window as unknown as { hedgerow: HG }).hedgerow
    const props = ['stealth', 'airborne', 'plated', 'wrapped', 'sealed', 'reefer', 'reinforced', 'rebrand', 'plant']
    const out: Array<[string, number, number]> = []
    for (const d of [14, 20]) {
      const st = props.map((p) => {
        const { w, grey } = hg.propIconGrey(p, d)
        // the roundel's own tone: the commonest grey inside it; ink: pixels 40+ away from that tone (the pictogram)
        const hist = new Map<number, number>()
        for (const g of grey) if (g >= 0) hist.set(g >> 3, (hist.get(g >> 3) ?? 0) + 1)
        const tone = ([...hist].sort((a, b) => b[1] - a[1])[0]![0] << 3) + 4
        const c = w / 2
        const r = (d / 2) * 0.8
        const ink = grey.map((g, i) => (g >= 0 && Math.hypot((i % w) + 0.5 - c, Math.floor(i / w) + 0.5 - c) < r && Math.abs(g - tone) > 40 ? 1 : 0))
        return { p, tone, ink }
      })
      for (let i = 0; i < st.length; i++)
        for (let j = i + 1; j < st.length; j++) {
          const a = st[i]!.ink
          const b = st[j]!.ink
          let and = 0
          let or = 0
          for (let k = 0; k < a.length; k++) {
            and += a[k]! & b[k]!
            or += a[k]! | b[k]!
          }
          out.push([`${d}:${st[i]!.p}~${st[j]!.p}`, Math.abs(st[i]!.tone - st[j]!.tone), Math.round((and / Math.max(1, or)) * 100) / 100])
        }
    }
    return out
  })
  console.log(JSON.stringify(r))
  expect(r.filter(([, dTone, iou]) => dTone < 20 && iou > 0.6)).toEqual([])
})
