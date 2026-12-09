import { describe, expect, it } from "vitest";
import { CATH_BARKS, CATH_BARK_GAP_MS, CathBarkPacer, cathBarkMs } from "../games/cathode/src/sim/cathbarks";

describe("plan item 922: Cath's barks", () => {
  it("each bark stays up 2 to 3 s", () => {
    for (const def of Object.values(CATH_BARKS)) for (const l of def.lines) {
      expect(cathBarkMs(l)).toBeGreaterThanOrEqual(2000);
      expect(cathBarkMs(l)).toBeLessThanOrEqual(3000);
      expect(l.length).toBeLessThanOrEqual(24);
    }
  });
  it("keeps a gap between any two barks and a cooldown per kind", () => {
    const p = new CathBarkPacer(() => 0);
    expect(p.say("hurt", 0)?.face).toBe("worried");
    expect(p.say("pickup", CATH_BARK_GAP_MS - 1)).toBeNull();
    expect(p.say("pickup", CATH_BARK_GAP_MS)?.kind).toBe("pickup");
    expect(p.say("hurt", CATH_BARK_GAP_MS * 2)).toBeNull();
    expect(p.say("hurt", CATH_BARKS.hurt.coolMs + 1)?.kind).toBe("hurt");
  });
  it("a kill is only sometimes remarked on, and never the same line twice running", () => {
    const quiet = new CathBarkPacer(() => 0.99);
    expect(quiet.say("kill", 0)).toBeNull();
    const p = new CathBarkPacer(() => 0);
    const a = p.say("kill", 0)!.line;
    const b = p.say("kill", 100000)!.line;
    expect(a).not.toBe(b);
  });
});
