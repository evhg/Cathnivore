// Plan item 917: the first ten seconds as a staged noir tutorial. The first-run controls come one at a time
// (Move, Look, Aim/Fire, Jump) as small case-file slips in the title's paper-and-red-ink style. Each ticks off
// with a red check and slides away once she does it, or after 6 s; then the next. Cath says a line at the end,
// and a save flag skips it for returning players.

import type { Intent } from "../game/input";

export type TutorStep = "move" | "look" | "aim" | "jump";
export const TUTOR_STEPS: readonly TutorStep[] = ["move", "look", "aim", "jump"];
/** A slip that isn't answered goes after this long (seconds of play, not of pause). */
export const TUTOR_LAPSE_S = 6;
/** The check stamps, then the slip slides away: gone this long after the action (acceptance: 250 ms or less). */
export const TUTOR_CLEAR_MS = 240;
export const TUTOR_KEY = "cathode:tutor:v1";

const WORDS: Record<TutorStep, [desk: string, touch: string]> = {
  move: ["WASD to walk", "Left thumb to walk"],
  look: ["Move the mouse to look", "Drag your right thumb to look"],
  aim: ["Right click to aim, left click to fire", "Tap AIM, then FIRE"],
  jump: ["Space to jump", "Flick your left thumb up to jump"],
};
const TITLES: Record<TutorStep, string> = { move: "Move", look: "Look", aim: "Aim and fire", jump: "Jump" };
/** The touch buttons a step names (Input.coach): they glow until pressed. */
const COACH: Record<TutorStep, readonly string[]> = { move: [], look: [], aim: ["aim", "fire"], jump: [] };

/** True once the walk-through has been seen (or skipped by finishing the first job some other way). */
export function tutorSeen(): boolean {
  try {
    return localStorage.getItem(TUTOR_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTutorSeen(): void {
  try {
    localStorage.setItem(TUTOR_KEY, "1");
    // The old phone card ("How to play on a phone") says the same: once taught here it never shows.
    localStorage.setItem("cathode:coach", "1");
  } catch {
    // Unsaved: it shows again next time.
  }
}

/** The pure step logic (unit-tested): what one frame of intent does to the current step. */
export function stepDone(step: TutorStep, intent: Pick<Intent, "move" | "look" | "aim" | "fire" | "jump">, lookSum: number): boolean {
  switch (step) {
    case "move":
      return Math.hypot(intent.move.x, intent.move.y) > 0.25;
    case "look":
      return lookSum > 0.12;
    case "aim":
      return intent.aim || intent.fire;
    case "jump":
      return intent.jump;
  }
}

export interface TutorHost {
  parent: HTMLElement;
  touch: boolean;
  coach?(buttons: readonly string[]): void;
  /** Cath's line when it's done. */
  say(text: string): void;
}

export class Tutor {
  /** Index into TUTOR_STEPS; TUTOR_STEPS.length once finished. */
  index = 0;
  done = false;
  /** What happened to each step, in order: 'did' (she did it) or 'lapsed' (6 s passed). For the spec. */
  readonly log: Array<{ step: TutorStep; how: "did" | "lapsed"; at: number; clearedAt?: number }> = [];
  private t = 0;
  private lookSum = 0;
  private slip: HTMLElement | null = null;

  constructor(private readonly h: TutorHost) {
    document.documentElement.classList.add("hud-tutor");
    this.show();
  }

  get step(): TutorStep | null {
    return TUTOR_STEPS[this.index] ?? null;
  }

  private show(): void {
    const step = this.step;
    if (!step) return;
    const s = document.createElement("div");
    s.className = "tutor-slip";
    s.dataset.step = step;
    s.setAttribute("role", "status");
    const no = document.createElement("span");
    no.className = "tutor-no";
    no.textContent = `${this.index + 1}/${TUTOR_STEPS.length}`;
    const title = document.createElement("span");
    title.className = "tutor-title";
    title.textContent = TITLES[step];
    const what = document.createElement("span");
    what.className = "tutor-what";
    what.textContent = WORDS[step][this.h.touch ? 1 : 0];
    const box = document.createElement("span");
    box.className = "tutor-box";
    box.setAttribute("aria-hidden", "true");
    box.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 13.5l5 5L20.5 5"/></svg>';
    s.append(box, no, title, what);
    this.h.parent.append(s);
    // Next frame, so the slide in runs.
    requestAnimationFrame(() => s.classList.add("on"));
    this.slip = s;
    this.h.coach?.(COACH[step]);
  }

  /** One frame of play (not called while paused or during the arrival). */
  update(dt: number, intent: Pick<Intent, "move" | "look" | "aim" | "fire" | "jump">): void {
    const step = this.step;
    if (!step || this.done) return;
    this.t += dt;
    this.lookSum += Math.abs(intent.look.yaw) + Math.abs(intent.look.pitch);
    if (stepDone(step, intent, this.lookSum)) this.next("did");
    else if (this.t >= TUTOR_LAPSE_S) this.next("lapsed");
  }

  private next(how: "did" | "lapsed"): void {
    const step = this.step!;
    const entry: (typeof this.log)[number] = { step, how, at: performance.now() };
    this.log.push(entry);
    const s = this.slip;
    if (s) {
      s.classList.add(how === "did" ? "did" : "lapsed");
      window.setTimeout(() => {
        s.remove();
        entry.clearedAt = performance.now();
      }, TUTOR_CLEAR_MS);
    }
    this.slip = null;
    this.t = 0;
    this.lookSum = 0;
    this.index++;
    if (this.index >= TUTOR_STEPS.length) this.finish(true);
    // The next slip comes in as this one leaves.
    else window.setTimeout(() => !this.done && this.show(), TUTOR_CLEAR_MS);
  }

  /**
   * Ends the walk-through. `spoken`: she reached the end (Cath says her line); otherwise the street moved on
   * first (the guard under the lamp), and the lesson there takes over.
   */
  finish(spoken: boolean): void {
    if (this.done) return;
    this.done = true;
    this.index = TUTOR_STEPS.length;
    if (this.slip) {
      const s = this.slip;
      s.classList.add("lapsed");
      window.setTimeout(() => s.remove(), TUTOR_CLEAR_MS);
      this.slip = null;
    }
    this.h.coach?.([]);
    markTutorSeen();
    window.setTimeout(() => document.documentElement.classList.remove("hud-tutor"), TUTOR_CLEAR_MS);
    if (spoken) this.h.say(this.log.every((e) => e.how === "did") ? "Hands still remember. Now, the lamp." : "Enough practice. The lamp.");
  }
}
