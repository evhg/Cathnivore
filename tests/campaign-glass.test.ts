import { describe, expect, it } from 'vitest'
import { GLASS, MAP_FACE_R, glassShards } from '../src/content/campaignMapLayout'

// Plan item 885: the glass over a freed region cracks into shards that tile its face and fall in 800-1200 ms.
const area = (pts: [number, number][]) => Math.abs(pts.reduce((s, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]!; return s + x * v - u * y }, 0)) / 2

describe('glass shards', () => {
  const { shards, cracks } = glassShards()
  it('tile the face hex exactly', () => {
    const hex = (3 * Math.sqrt(3) / 2) * MAP_FACE_R ** 2
    const sum = shards.reduce((s, sh) => s + area(sh.points), 0)
    expect(Math.abs(sum - hex) / hex).toBeLessThan(0.002)
    expect(shards.length).toBeGreaterThanOrEqual(10)
  })
  it('every shard drops and turns', () => {
    for (const s of shards) { expect(s.dy).toBeGreaterThan(8); expect(Math.abs(s.rot)).toBeGreaterThanOrEqual(8) }
  })
  it('the whole moment lasts 800-1200 ms', () => {
    const end = Math.max(...shards.map((s) => s.delay)) + GLASS.fallMs
    expect(end).toBeGreaterThanOrEqual(800)
    expect(end).toBeLessThanOrEqual(1200)
    expect(cracks.split('M').length - 1).toBe(shards.length)
  })
})
