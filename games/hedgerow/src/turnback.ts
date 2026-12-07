// Plan item 905: the turn-back's timing, shared by the 2D and 3D fields.

/** Plan item 905: how long a turned-back Fleet vehicle stays on screen (the spec's 600-900 ms). */
export const TURN_BACK_S = 0.78;

/**
 * Plan item 905: a turned-back vehicle at `age` seconds: its nose dip (0-1, the first 120 ms), how far it has
 * reversed (tiles, easing in after the brake), how far it has veered off the lane toward the verge as it backs
 * (tiles; so it backs out of the traffic behind rather than through it), the yaw of that turn (radians) and its
 * opacity (fading over the last half). Under reduced motion it neither dips nor moves, only fades.
 */
export function turnBack(age: number, reduced: boolean): { dip: number; back: number; side: number; yaw: number; alpha: number } {
  const alpha = Math.max(0, Math.min(1, (TURN_BACK_S - age) / (TURN_BACK_S * 0.55)));
  if (reduced) return { dip: 0, back: 0, side: 0, yaw: 0, alpha };
  const dip = age < 0.12 ? Math.sin((age / 0.12) * Math.PI) : 0;
  const u = Math.max(0, Math.min(1, (age - 0.12) / (TURN_BACK_S - 0.12)));
  const veer = Math.min(1, u * 1.6);
  return { dip, back: 0.7 * u * u, side: 0.5 * veer * veer, yaw: 0.55 * veer, alpha };
}
