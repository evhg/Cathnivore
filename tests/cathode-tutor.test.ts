import { describe, expect, it } from "vitest";
import { stepDone, TUTOR_CLEAR_MS, TUTOR_LAPSE_S, TUTOR_STEPS } from "../games/cathode/src/ui/tutor";

// Plan item 917: the first ten seconds teach Move, Look, Aim/Fire and Jump, one slip at a time.
const idle = { move: { x: 0, y: 0 }, look: { yaw: 0, pitch: 0 }, aim: false, fire: false, jump: false };

describe("NIGHT SHIFT first-run walk-through", () => {
  it("teaches the four controls in order, each lapsing after 6 s and clearing inside 250 ms", () => {
    expect(TUTOR_STEPS).toEqual(["move", "look", "aim", "jump"]);
    expect(TUTOR_LAPSE_S).toBe(6);
    expect(TUTOR_CLEAR_MS).toBeLessThanOrEqual(250);
  });

  it("answers each step only with its own action", () => {
    expect(stepDone("move", idle, 0)).toBe(false);
    expect(stepDone("move", { ...idle, move: { x: 0, y: 1 } }, 0)).toBe(true);
    expect(stepDone("move", { ...idle, move: { x: 0.1, y: 0.1 } }, 0)).toBe(false);
    expect(stepDone("look", idle, 0.05)).toBe(false);
    expect(stepDone("look", idle, 0.2)).toBe(true);
    expect(stepDone("aim", { ...idle, jump: true }, 0)).toBe(false);
    expect(stepDone("aim", { ...idle, aim: true }, 0)).toBe(true);
    expect(stepDone("aim", { ...idle, fire: true }, 0)).toBe(true);
    expect(stepDone("jump", { ...idle, fire: true }, 0)).toBe(false);
    expect(stepDone("jump", { ...idle, jump: true }, 0)).toBe(true);
  });
});
