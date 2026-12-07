import { describe, expect, it } from "vitest";
import { TURN_BACK_S, turnBack } from "../games/hedgerow/src/turnback";

// Plan item 905: a turned-back Fleet vehicle brakes (a nose dip of 120 ms or less), reverses off the way it came and
// is gone in 600-900 ms; under reduced motion it only fades where it stopped.
describe("Hedgerow turn-back (plan item 905)", () => {
  it("lasts 600-900 ms", () => {
    expect(TURN_BACK_S).toBeGreaterThanOrEqual(0.6);
    expect(TURN_BACK_S).toBeLessThanOrEqual(0.9);
    expect(turnBack(TURN_BACK_S, false).alpha).toBe(0);
    expect(turnBack(0, false).alpha).toBe(1);
  });

  it("the brake dips the nose within the first 120 ms, then it reverses", () => {
    expect(turnBack(0.06, false).dip).toBeGreaterThan(0.9);
    for (let t = 0.12; t < TURN_BACK_S; t += 0.03) expect(turnBack(t, false).dip).toBe(0);
    expect(turnBack(0.1, false).back).toBe(0);
    let last = 0;
    for (let t = 0.15; t <= TURN_BACK_S; t += 0.05) {
      const b = turnBack(t, false).back;
      expect(b).toBeGreaterThan(last);
      last = b;
    }
    expect(last).toBeGreaterThan(0.6);
  });

  it("under reduced motion it neither dips nor moves, only fades", () => {
    for (let t = 0; t <= TURN_BACK_S; t += 0.05) {
      const r = turnBack(t, true);
      expect(r.dip).toBe(0);
      expect(r.back).toBe(0);
    }
    expect(turnBack(TURN_BACK_S * 0.8, true).alpha).toBeLessThan(1);
  });
});
