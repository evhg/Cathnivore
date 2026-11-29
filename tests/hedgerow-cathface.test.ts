import { describe, expect, it } from "vitest";
import { fieldFace, type FaceCue } from "../games/hedgerow/src/cathface";

const rest: FaceCue = { down: false, mood: "rest", lowGoodwill: false, boss: false };

describe("item 761: Cath's field face follows the round", () => {
  it("rests on the smirk, not a scowl", () => {
    expect(fieldFace(rest)).toBe("smirk");
    expect(fieldFace({ ...rest, mood: null })).toBe("smirk");
    expect(fieldFace({ ...rest, mood: "plant" })).toBe("smirk");
    expect(fieldFace({ ...rest, mood: "swing" })).toBe("smirk");
  });
  it("sets her jaw for a boss", () => expect(fieldFace({ ...rest, boss: true })).toBe("determined"));
  it("cheers a clean round, even with a boss about", () => {
    expect(fieldFace({ ...rest, mood: "cheer" })).toBe("delighted");
    expect(fieldFace({ ...rest, mood: "cheer", boss: true })).toBe("delighted");
  });
  it("worries at a leak, low goodwill or when she's down, over everything else", () => {
    expect(fieldFace({ ...rest, mood: "worried" })).toBe("worried");
    expect(fieldFace({ ...rest, lowGoodwill: true, mood: "cheer" })).toBe("worried");
    expect(fieldFace({ ...rest, down: true, boss: true })).toBe("worried");
  });
});

describe("item 761: a clean round ends on a wink", () => {
  it("winks at the tail of a no-leak cheer, never over trouble", () => {
    expect(fieldFace({ ...rest, mood: "cheer", perfect: true })).toBe("wink");
    expect(fieldFace({ ...rest, mood: "worried", perfect: true })).toBe("worried");
    expect(fieldFace({ ...rest, perfect: true })).toBe("smirk");
  });
});
