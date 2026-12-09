/**
 * Plan item 952: the boss's health as Hollowell's share price: it opens at 100.0 and falls with the boss's health, one
 * decimal; the fight has three phases, the boss shedding a plate at 66% and again at 33%. Pure, for the unit test.
 */
export function sharePrice(hp: number, max: number): number {
  return Math.round((1000 * Math.max(0, Math.min(1, hp / Math.max(1, max))))) / 10;
}

/** 0 above 66%, 1 from 66% to 33%, 2 below 33%. */
export function bossPhase(hp: number, max: number): 0 | 1 | 2 {
  const f = hp / Math.max(1, max);
  return f > 0.66 ? 0 : f > 0.33 ? 1 : 2;
}
