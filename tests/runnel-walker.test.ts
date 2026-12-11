import { describe, expect, it } from 'vitest'
import { WALK_POSES, WALK_STOPS, walkStop, walkerHeight } from '../games/runnel/src/valleyfolk'

// Plan item 906: Cath's walk down the valley, stop by stop with the share of fields watered.
describe('the valley walker', () => {
  it('steps on at a quarter, half and three quarters watered, and reaches the garden on the solve', () => {
    expect([0, 0.24, 0.25, 0.5, 0.74, 0.75, 1].map((s) => walkStop(s, false))).toEqual([0, 0, 1, 2, 2, 3, 3])
    expect(walkStop(0.2, true)).toBe(4)
  })
  it('has a place and a pose for every stop, in order along her route', () => {
    expect(WALK_STOPS).toHaveLength(5)
    expect(WALK_POSES).toHaveLength(5)
    expect([...WALK_STOPS].sort((a, b) => a - b)).toEqual(WALK_STOPS)
    expect(WALK_POSES[4]).toBe('wave')
  })
  it('stands 72 px tall on a phone and larger on wider valleys (plan item 979: 1.6x Bea)', () => {
    expect(walkerHeight(386)).toBe(72)
    expect(walkerHeight(1022)).toBeGreaterThan(72)
  })
})
