const smoother = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);

/**
 * Plan item 781: the stage key's strength through a class switch's dip, `u` 0..1 of the dip's length: down to a fifth
 * by a third of the way, held through the pick's dark phase, back up over the last 40% (frontscene's `wardrobe`).
 */
export const keyDip = (u: number): number =>
  u <= 0 || u >= 1 ? 1 : u < 0.3 ? 1 - 0.8 * smoother(u / 0.3) : u < 0.6 ? 0.2 : 0.2 + 0.8 * smoother((u - 0.6) / 0.4);
