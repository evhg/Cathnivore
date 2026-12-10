// Plan item 953: the Ghost's scope as a staged noir shot. The pure rules: the sway's figure-of-eight, the breath she
// can hold to still it (longer and steadier with Nerve), the gasp when it runs out, and the headshot beat (time at
// 0.35 for 0.8 s; under reduced motion no slow motion, a fade).

export const SCOPE = {
  /** Sway amplitude in radians at rest, before stats, wounds and movement. */
  amp: 0.0045,
  /** Seconds of held breath with no Nerve, and per point of Nerve. */
  breathBase: 2,
  breathPerNerve: 0.06,
  /** The sway multiplier while the breath is held: 0.35 with no Nerve, down to 0.15 at 50 Nerve or more. */
  holdMul: 0.35,
  holdMulPerNerve: 0.004,
  holdMulMin: 0.15,
  /** Run out of breath and she gasps: 1.6x sway for 1.5 s, and the breath can't be held again until it ends. */
  gaspS: 1.5,
  gaspMul: 1.6,
  /** The breath refills at this share of its length per second once released. */
  refill: 0.5,
  /** A scoped headshot kill: the world at 0.35 for 0.8 s (ramp out 150 ms), once per the kill-cams' cooldown. */
  beat: { scale: 0.35, ms: 800, rampOutMs: 150 },
  /** The halftone still of a scoped headshot ranks this much above the kill's own score in the debrief's three. */
  stillBonus: 15,
  /** Reduced motion: no slow motion, the lens dims to this much and back over this long. */
  fade: { dim: 0.55, ms: 600 },
} as const;

/** Seconds of breath Nerve buys. */
export function breathSeconds(nerve: number): number {
  return SCOPE.breathBase + SCOPE.breathPerNerve * Math.max(0, nerve);
}

/** The sway multiplier while the breath is held, by Nerve. */
export function holdMultiplier(nerve: number): number {
  return Math.max(SCOPE.holdMulMin, SCOPE.holdMul - SCOPE.holdMulPerNerve * Math.max(0, nerve));
}

/** The held breath: hold it to still the sway; let it run out and she gasps. */
export class Breath {
  /** Seconds of breath left. */
  left: number;
  /** Seconds of gasp left (no holding, more sway). */
  gasp = 0;
  /** Whether the breath is held this frame. */
  holding = false;
  constructor(private nerve: number) {
    this.left = breathSeconds(nerve);
  }
  setNerve(nerve: number): void {
    const was = breathSeconds(this.nerve);
    this.nerve = nerve;
    this.left = Math.min(breathSeconds(nerve), this.left * (breathSeconds(nerve) / was));
  }
  /** Share of the breath left, 0..1 (the lens's breath arc). */
  get share(): number {
    return this.left / breathSeconds(this.nerve);
  }
  /** Advances by dt (real seconds) with the hold input; `scoped` false lets it refill and ends the gasp's hold. */
  update(dt: number, hold: boolean, scoped: boolean): void {
    const full = breathSeconds(this.nerve);
    if (this.gasp > 0) this.gasp = Math.max(0, this.gasp - dt);
    this.holding = scoped && hold && this.gasp === 0 && this.left > 0;
    if (this.holding) {
      this.left = Math.max(0, this.left - dt);
      if (this.left === 0) {
        this.holding = false;
        this.gasp = SCOPE.gaspS;
      }
    } else this.left = Math.min(full, this.left + dt * full * SCOPE.refill);
  }
  /** The sway multiplier this frame. */
  get mul(): number {
    if (this.holding) return holdMultiplier(this.nerve);
    return this.gasp > 0 ? SCOPE.gaspMul : 1;
  }
}

/** The scope's sway offset (pitch, yaw) at time t for an amplitude: a slow figure-of-eight. */
export function swayAt(t: number, amp: number): [number, number] {
  return [Math.sin(t * 0.9) * amp, Math.sin(t * 0.45) * amp * 1.4];
}

/** What a scoped headshot kill does to time: a slow beat, or under reduced motion a fade of the lens. */
export function headshotBeat(reducedMotion: boolean): { kind: "slow"; scale: number; ms: number; rampOutMs: number } | { kind: "fade"; dim: number; ms: number } {
  return reducedMotion ? { kind: "fade", ...SCOPE.fade } : { kind: "slow", ...SCOPE.beat };
}
