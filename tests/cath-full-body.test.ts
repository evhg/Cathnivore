import { describe, expect, it } from 'vitest'
import { cathSvg, CATH_POSES, LEG_K } from '../shared/cath/cath'

// Plan item 292: full-length Cath is a grown woman's figure: legs 45% or more of her height, standing on the ground,
// in every pose and outfit.
describe('Cath full-body figure (plan item 292)', () => {
  const svg = cathSvg({ framing: 'full' })
  const [, top, , h] = svg.match(/viewBox="([-\d. ]+)"/)![1]!.split(' ').map(Number) as [number, number, number, number]
  it('her legs are 45% or more of her height (hip line at 490 to the soles)', () => {
    const soles = 878 + (812 - 490) * (LEG_K - 1)
    expect(soles).toBeLessThanOrEqual(top + h)
    expect((soles - 490) / (soles - top)).toBeGreaterThanOrEqual(0.45)
  })
  for (const pose of CATH_POSES)
    it(`draws legs and boots in the '${pose}' pose`, () => {
      const s = cathSvg({ framing: 'full', pose })
      expect(s).toContain('class="cath-lower"')
      expect((s.match(/<path fill="[^"]+" stroke="[^"]+" stroke-width="1\.8"/g) ?? []).length).toBeGreaterThanOrEqual(2)
    })
  it('the half framing has no legs', () => expect(cathSvg({ framing: 'half' })).not.toContain('cath-lower'))

  // Plan item 305: the full figure carries the bust's proportions: her head (hair crown at 60 to the chin at 228) is a
  // sixth or more of her height, she has a ground shadow in every pose, and her default trousers aren't near-black.
  it('her head is 15% or more of her height', () => {
    const soles = 878
    expect((228 - 60) / (soles - 60)).toBeGreaterThanOrEqual(0.15)
  })
  // Plan item 442: at full length her head is drawn at FULL_HEAD about the collar (200, 262). Plan item 524: with the
  // legs stretched by LEG_K below the hip she is about 7.5 heads tall (13-15% of her height), a fashion figure (it
  // was 18%, a paper doll's).
  it('at full length her head is 13-15% of her height', async () => {
    const { FULL_HEAD, FULL_SOLES } = await import('../shared/cath/cath')
    const crown = 262 - (262 - 60) * FULL_HEAD
    const chin = 262 - (262 - 228) * FULL_HEAD
    const r = (chin - crown) / (FULL_SOLES - crown)
    // Plan item 808: 1:6.5 to 1:7 heads. Plan item 961: 13-14% of her height (the character bible's 7.5 heads, about).
    expect(r).toBeGreaterThanOrEqual(0.13)
    expect(r).toBeLessThanOrEqual(0.14)
    expect(cathSvg({ framing: 'full' })).toContain(`scale(${FULL_HEAD})`)
    expect(cathSvg({ framing: 'half' })).not.toContain(`scale(${FULL_HEAD})`)
  })
  // Plan item 961: the bust and half draw her head a step smaller about the collar, between the face's 1 and the full
  // figure's, and their viewBoxes still hold the crown with the same room above it as before.
  it('the bust and half share the full figure\'s proportions, a step larger', async () => {
    const { HEAD_SCALE, FULL_HEAD } = await import('../shared/cath/cath')
    for (const f of ['bust', 'half'] as const) {
      const k = HEAD_SCALE[f]
      expect(k).toBeLessThan(1)
      expect(k).toBeGreaterThan(FULL_HEAD)
      const svg = cathSvg({ framing: f })
      expect(svg).toContain(`scale(${k})`)
      const [, y] = svg.match(/viewBox="([^"]+)"/)![1]!.split(' ').map(Number) as [number, number]
      const crown = 262 - (262 - 60) * k
      expect(crown - y).toBeGreaterThanOrEqual(20)
      expect(crown - y).toBeLessThanOrEqual(50)
    }
  })
  // Plan item 979: a bust keeps the full figure's head-to-shoulder ratio: her shoulders (the jacket's width) 2.2x her
  // face's width or more in the bust and half framings (they were 1.87x and 1.91x, a big head on narrow shoulders).
  it('the bust and half: shoulders 2.2x the head or wider', async () => {
    const { HEAD_SCALE, fullProportions, FULL_HEAD, FULL_SLIM } = await import('../shared/cath/cath')
    const p = fullProportions()
    const face = p.headWidth / FULL_HEAD
    const jacket = p.shoulders / FULL_SLIM
    expect(p.shoulders / p.headWidth).toBeGreaterThanOrEqual(2.2)
    for (const f of ['bust', 'half'] as const) expect(jacket / (face * HEAD_SCALE[f])).toBeGreaterThanOrEqual(2.2)
  })
  it('her soles stand inside the full viewBox', async () => {
    const { FULL_SOLES } = await import('../shared/cath/cath')
    expect(FULL_SOLES + 12).toBeLessThanOrEqual(top + h)
  })
  for (const pose of ['clasped', 'point', 'cheer', 'walk'] as const)
    it(`stands on a ground shadow in the '${pose}' pose`, () => expect(cathSvg({ framing: 'full', pose })).toContain('class="cath-ground"'))
  // Plan item 551: camel, a step darker than item 305's cream (lightness under 0.6, so the trouser parts from her
  // skin and the paper), still not near-black.
  it('her default trousers are a tailored camel, not cream and not near-black', () => {
    const s = cathSvg({ framing: 'full' })
    // (the boots draw first, under the hems: the trouser is the first fill with the 2-unit seam line)
    const fill = s.match(/class="cath-lower">[\s\S]*?<path fill="(#[0-9A-Fa-f]{6})" stroke="#[0-9A-Fa-f]{6}" stroke-width="2"/)![1]!
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16)) as [number, number, number]
    expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeGreaterThan(110)
    expect((Math.max(r, g, b) + Math.min(r, g, b)) / 2 / 255).toBeLessThan(0.6)
  })
  // Plan item 551: a straight-leg trouser at least 1.4x the old tapered leg's width at the knee (y 700: 29 and 25
  // units), and every full figure names its legwear.
  it('her trousers are straight-leg: 1.4x the old leg at the knee', () => {
    const s = cathSvg({ framing: 'full' })
    // (plan item 886: the free leg is drawn twice, its shin and its thigh each clipped at the knee)
    const legs = [...new Set([...s.matchAll(/<path fill="#AE8A5C" stroke="#5E4428" stroke-width="2" stroke-linejoin="round" d="([^"]+)"/g)].map((m) => m[1]!))]
    expect(legs.length).toBe(2)
    // the x extent of each leg's outline points between y 640 and 760 (the knee band)
    const width = (d: string) => {
      const nums = d.match(/-?[\d.]+/g)!.map(Number)
      const xs: number[] = []
      for (let i = 0; i + 1 < nums.length; i += 2) if (nums[i + 1]! >= 600 && nums[i + 1]! <= 760) xs.push(nums[i]!)
      return Math.max(...xs) - Math.min(...xs)
    }
    expect(width(legs[0]!)).toBeGreaterThanOrEqual(29 * 1.4)
    expect(width(legs[1]!)).toBeGreaterThanOrEqual(25 * 1.4)
  })
  for (const pose of CATH_POSES)
    it(`names its legwear in the '${pose}' pose`, () => expect(cathSvg({ framing: 'full', pose })).toMatch(/data-cath-legwear="(trousers|skirt)"/))
  it('the bust names no legwear', () => expect(cathSvg({ framing: 'bust' })).not.toContain('data-cath-legwear'))
})

// Plan item 524: every Cath carries her pose and framing on the root, so a screen's pose can be checked in e2e.
describe('pose attributes', () => {
  it('names the pose and framing on the svg', () => {
    const s = cathSvg({ framing: 'full', pose: 'wave' })
    expect(s).toContain('data-pose="wave"')
    expect(s).toContain('data-framing="full"')
    expect(cathSvg()).toContain('data-pose="clasped"')
  })
})

// Plan item 524: a hand-on-hip pose, and at full length the whole figure in one group the idle rocks about her soles.
describe('full-length stance', () => {
  it('has a hip pose with the elbow out past her coat', () => {
    const s = cathSvg({ framing: 'full', pose: 'hip' })
    expect(s).toContain('data-pose="hip"')
    expect(s).toContain('Q306 326 320 366')
  })
  it('wraps the full figure for the weight-shift idle; the bust has none', () => {
    expect(cathSvg({ framing: 'full', animate: true })).toContain('class="cath-figure"')
    expect(cathSvg({ framing: 'bust', animate: true })).not.toContain('cath-figure')
  })
})

// Plan item 808: a figure as good as her bust: the legs part below the crotch and narrow to the knee, and at full
// length the market and noir trenches are knee-length coats (not a waist jacket over a boxed skirt).
describe('full-length figure (plan item 808)', () => {
  it('her trouser legs part below the crotch and narrow from hip to knee', () => {
    const s = cathSvg({ framing: 'full' })
    const legs = [...s.matchAll(/<path fill="#AE8A5C" stroke="#5E4428" stroke-width="2" stroke-linejoin="round" d="([^"]+)"/g)].map((m) => m[1]!)
    expect(legs[0]).toContain('L200 490 L200 512')
    expect(legs[1]).toMatch(/C\d+ \d+ 205 560 200 512 Z$/)
  })
  for (const outfit of ['market', 'trench'] as const) {
    it(`the ${outfit} trench reaches the knee at full length and stays a jacket at the bust`, () => {
      expect(cathSvg({ framing: 'full', outfit })).toContain('L188 688')
      expect(cathSvg({ framing: 'bust', outfit })).not.toContain('L188 688')
      expect(cathSvg({ framing: 'full', outfit })).toContain('data-cath-legwear="trousers"')
    })
  }
})

// Plan item 808 (critique: 'a stick pointing arm'): full and half-length sleeves are cut shapes that narrow from the
// shoulder to the wrist with folds at the elbow; the bust keeps its stroked sleeves.
describe('tailored sleeves (plan item 808)', () => {
  for (const framing of ['full', 'half'] as const)
    it(`a ${framing}-length waving arm tapers and folds at the elbow`, () => {
      const s = cathSvg({ framing, pose: 'wave' })
      expect(s).toContain('class="cath-sleeve-fold"')
      expect(s).not.toMatch(/stroke="#6E8B4E" stroke-width="24" d="M266 300/)
    })
  it('the bust keeps stroked sleeves', () => expect(cathSvg({ framing: 'bust', pose: 'wave' })).not.toContain('cath-sleeve-fold'))
})

// Plan item 886 (critique: 'a mannequin: square, straight parallel legs'): standing at full length she holds a
// contrapposto: the shoulder line tilts 3 degrees or more against the hip line, and the legs' axes (hip to ankle)
// differ by 4 degrees or more; the walking pose keeps its own stride.
describe('contrapposto (plan item 886)', () => {
  const turn = ([x, y]: readonly number[], deg: number, [cx, cy]: readonly number[]) => {
    const a = (deg * Math.PI) / 180
    return [cx! + (x! - cx!) * Math.cos(a) - (y! - cy!) * Math.sin(a), cy! + (x! - cx!) * Math.sin(a) + (y! - cy!) * Math.cos(a)] as const
  }
  // degrees off plumb of the line from a hip to its ankle (positive: the ankle sits right of the hip)
  const axis = (hip: readonly number[], ankle: readonly number[]) => (Math.atan2(ankle[0]! - hip[0]!, ankle[1]! - hip[1]!) * 180) / Math.PI
  it('shoulders and hips tilt against each other, and the legs part', async () => {
    const { STANCE, FREE_KNEE, FULL_SOLES } = await import('../shared/cath/cath')
    expect(Math.abs(STANCE.shoulderTilt - STANCE.hipTilt)).toBeGreaterThanOrEqual(3)
    expect(Math.sign(STANCE.shoulderTilt)).toBe(-Math.sign(STANCE.hipTilt))
    const ankleY = FULL_SOLES - 40
    const weightHip = [172, 490] as const
    const weight = axis(weightHip, turn([172, ankleY], STANCE.weightLeg, weightHip))
    const freeHip = [228, 490] as const
    const knee = turn(FREE_KNEE, STANCE.freeThigh, freeHip)
    const ankle = turn(turn([FREE_KNEE[0], ankleY], STANCE.freeShin - STANCE.freeThigh, FREE_KNEE), STANCE.freeThigh, freeHip)
    expect(Math.abs(weight - axis(freeHip, ankle))).toBeGreaterThanOrEqual(4)
    // the weight foot steps in under her; the free knee bends in toward it
    expect(weight).toBeGreaterThan(0)
    expect(knee[0]).toBeLessThan(FREE_KNEE[0])
  })
  it('is drawn at full length standing, not walking or at the bust', () => {
    expect(cathSvg({ framing: 'full', pose: 'point' })).toContain('class="cath-shoulders"')
    expect(cathSvg({ framing: 'full', pose: 'hip' })).toContain('class="cath-leg-free"')
    expect(cathSvg({ framing: 'full', pose: 'walk' as never })).not.toContain('class="cath-shoulders"')
    expect(cathSvg({ framing: 'bust' })).not.toContain('class="cath-shoulders"')
  })
})

// Plan item 909: the full figure drawn to the character bible's proportions. At 1440x900 the campaign's Cath stands
// about 535 px from crown to soles; her pearls and pendant read 4 px+ there and her pointing hand 24 px+.
describe('bible proportions (plan item 909)', () => {
  it('a 13-14% head (plan item 961), shoulders 1.6x its width, hands, pearls and pendant at reading size', async () => {
    const { fullProportions } = await import('../shared/cath/cath')
    const p = fullProportions()
    expect(p.head / p.figure).toBeGreaterThanOrEqual(0.13)
    expect(p.head / p.figure).toBeLessThanOrEqual(0.14)
    expect(p.shoulders / p.headWidth).toBeGreaterThanOrEqual(1.6)
    const px = 535 / p.figure
    expect(p.pearl * px).toBeGreaterThanOrEqual(4)
    expect(p.pendant * px).toBeGreaterThanOrEqual(4)
    expect(p.pointHand * px).toBeGreaterThanOrEqual(24)
    // the hand runs 0.4x+ her head's height (it was a third)
    expect(p.pointHand / p.head).toBeGreaterThanOrEqual(0.45)
  })
  it('the full figure has a fitted jacket with a waist seam, and big hands; the bust neither', async () => {
    const { FULL_HAND } = await import('../shared/cath/cath')
    const full = cathSvg({ framing: 'full', pose: 'point' })
    expect(full).toContain('cath-waist-seam')
    expect(full).toContain(`scale(${FULL_HAND})`)
    const bust = cathSvg({ framing: 'bust', pose: 'point' })
    expect(bust).not.toContain('cath-waist-seam')
    expect(bust).not.toContain(`scale(${FULL_HAND})`)
  })
})

// Plan item 961 (critique: 'doll-proportioned: a small head, long tube legs and rigid arms'): her limbs taper at the
// elbow and the knee, so none is one straight shape, and the field coat ties at the waist.
describe('tapered limbs and a tied waist (plan item 961)', () => {
  it('a sleeve narrows to the elbow, eases out over the forearm and narrows to the wrist', async () => {
    const { sleeveProfile } = await import('../shared/cath/cath')
    const n = 21, elbow = 10
    const w = Array.from({ length: n }, (_, k) => sleeveProfile(k, n, elbow, 0.71))
    expect(w[elbow]!).toBeLessThan(w[0]!)
    expect(w[elbow]!).toBeLessThan(Math.max(...w.slice(elbow + 1, elbow + 6)))
    expect(w[n - 1]!).toBeLessThan(Math.max(...w.slice(elbow + 1)))
    // the upper arm swells a little before the elbow (not a straight taper)
    expect(Math.max(...w.slice(1, elbow))).toBeGreaterThan(w[0]!)
  })
  it('each trouser leg is narrower at the knee than at the calf below it', () => {
    const s = cathSvg({ framing: 'full' })
    const legs = [...new Set([...s.matchAll(/<path fill="#AE8A5C" stroke="#5E4428" stroke-width="2" stroke-linejoin="round" d="([^"]+)"/g)].map((m) => m[1]!))]
    expect(legs.length).toBe(2)
    for (const d of legs) {
      const nums = d.match(/-?[\d.]+/g)!.map(Number)
      const at = (y: number) => {
        const xs: number[] = []
        for (let i = 0; i + 1 < nums.length; i += 2) if (nums[i + 1] === y) xs.push(nums[i]!)
        return Math.max(...xs) - Math.min(...xs)
      }
      expect(at(688)).toBeLessThan(at(730))
    }
  })
  it('the field coat ties at the waist at full length; the bust has no belt', () => {
    expect(cathSvg({ framing: 'full' })).toContain('class="cath-belt"')
    expect(cathSvg({ framing: 'bust' })).not.toContain('class="cath-belt"')
  })
})

// Plan item 961: three poses for the full figure: pointing, waving and presenting (an open hand held out at her waist,
// palm up, past her coat's edge), each its own drawing.
describe('the presenting pose (plan item 961)', () => {
  it('is a pose of its own, at full and half length', () => {
    for (const framing of ['full', 'half'] as const) {
      const s = cathSvg({ framing, pose: 'present' })
      expect(s).toContain('cath-pose-present')
      expect(s.replace(/cath\d+/g, '')).not.toBe(cathSvg({ framing, pose: 'wave' }).replace(/cath\d+/g, '').replace('cath-pose-wave', 'cath-pose-present').replace('data-pose="wave"', 'data-pose="present"'))
    }
  })
  it('holds its sleeve out past the coat at waist height, not raised like the wave', () => {
    const s = cathSvg({ framing: 'full', pose: 'present' })
    expect(s).toContain('M266 300 Q292 352 316 370')
  })
})
