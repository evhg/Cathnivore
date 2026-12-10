import { describe, expect, it } from 'vitest'
import { streetLife, streetLook } from '../games/cathode/src/sim/streetlife'
import { coatCut, vendorKind } from '../games/cathode/src/render/streetlife'

// Plan item 962: the market street's crowd is made of distinct silhouettes, not one capsule repeated: a figure's
// silhouette is what a player reads at a distance (umbrella, hat, hood, beanie, bare head, apron, a child), its coat
// cut (long, jacket, cape), a vendor's whites or oilcloth, and riders. Measured 2026-12-10: the authored street
// already carries every type the item asked for (umbrella walkers, trench coats, vendors, couples), so this pins it.
function silhouettes(tier: 'phone' | 'high') {
  const plan = streetLife('market', tier)
  const keys = new Set<string>()
  const looks = new Set<string>()
  for (const a of plan.agents) {
    const rider = a.role === 'cyclist' || a.role === 'courier'
    const look = rider ? 'rider' : streetLook(a)
    looks.add(look)
    keys.add(`${look}/${rider ? '-' : coatCut(a, tier === 'phone')}/${vendorKind(a) ?? '-'}`)
  }
  return { plan, keys, looks }
}

describe('NIGHT SHIFT street crowd types (plan item 962)', () => {
  for (const tier of ['phone', 'high'] as const) {
    it(`the ${tier} street shows 6+ silhouette types, with umbrellas, hats, vendors, riders and couples`, () => {
      const { plan, keys, looks } = silhouettes(tier)
      expect(looks.size).toBeGreaterThanOrEqual(6)
      expect(keys.size).toBeGreaterThanOrEqual(8)
      for (const l of ['umbrella', 'apron', 'rider']) expect(looks).toContain(l)
      expect([...looks].some((l) => l === 'hat' || l === 'hood' || l === 'beanie')).toBe(true)
      // Couples: a lead sharing an umbrella with a partner, or a child beside a parent.
      expect(plan.agents.some((a) => a.shares !== undefined || (a.scale ?? 1) < 0.8)).toBe(true)
      // Both vendor kinds stand at the stalls.
      const kinds = new Set(plan.agents.map((a) => vendorKind(a)).filter(Boolean))
      expect(kinds.size).toBe(2)
    })
  }
})
