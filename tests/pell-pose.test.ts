import { describe, expect, it } from 'vitest'
import { PELL_EVENT_POSE, pellBeatPose, pellPoseFor } from '../src/ui/portraits/rivalFace'

// Plan item 467: Graham Pell's pose for a batch of table events.
describe('pellPoseFor', () => {
  it('is rattled by a liberation above all', () => {
    expect(pellPoseFor([{ type: 'squeeze', region: 'oakvale', lostLand: true, stallRemoved: false, trustLoss: 0 }, { type: 'liberated', region: 'oakvale', producer: 'mara' }], true)).toBe('rattled')
  })
  it('gloats over a Squeeze', () => {
    expect(pellPoseFor([{ type: 'squeeze', region: 'oakvale', lostLand: false, stallRemoved: false, trustLoss: 1 }], true)).toBe('gloat')
  })
  it('schemes when tomorrow\'s papers move with nothing else to react to', () => {
    expect(pellPoseFor([], true)).toBe('scheme')
  })
  it('is smug at a new Outlet, and indifferent to Candor\'s Doubt', () => {
    expect(pellPoseFor([{ type: 'expand', region: 'oakvale', piece: 'outlet' } as never], false)).toBe('smug')
    expect(pellPoseFor([{ type: 'expand', region: 'oakvale', piece: 'doubt' } as never], false)).toBeNull()
  })
  it('has five distinct poses for the five events', () => {
    expect(new Set(Object.values(PELL_EVENT_POSE)).size).toBe(5)
  })
})

// Plan item 945: his pose for each beat of Hollowell's turn as it plays back.
describe('pellBeatPose', () => {
  it('gloats at a Squeeze that costs something and is rattled when one is blocked', () => {
    expect(pellBeatPose({ type: 'squeeze', region: 'oakvale', lostLand: false, stallRemoved: true, trustLoss: 0 })).toBe('gloat')
    expect(pellBeatPose({ type: 'squeeze', region: 'oakvale', lostLand: false, stallRemoved: false, trustLoss: 0 })).toBe('rattled')
  })
  it('is rattled by a freed region, smug at an Outlet, scheming at a Scout', () => {
    expect(pellBeatPose({ type: 'liberated', region: 'oakvale', producer: 'mara' })).toBe('rattled')
    expect(pellBeatPose({ type: 'expand', region: 'oakvale', piece: 'buyout' })).toBe('smug')
    expect(pellBeatPose({ type: 'scout', region: 'oakvale', doubtAdded: true })).toBe('scheme')
  })
  it("leaves Candor's Doubt and the players' own steps alone", () => {
    expect(pellBeatPose({ type: 'expand', region: 'oakvale', piece: 'doubt' })).toBeNull()
    expect(pellBeatPose({ type: 'action', producer: 'mara', action: { kind: 'graft' } })).toBeNull()
    expect(pellBeatPose(undefined)).toBeNull()
  })
})
