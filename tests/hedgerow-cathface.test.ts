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

describe("item 761: the small-scale face in shared/cath", () => {
  it("is opt-in and differs from the full face: bigger catch-lights, a halved brow lift, its own smile", async () => {
    const { cathSvg } = await import("../shared/cath/cath");
    const full = cathSvg({ framing: "face", expression: "smirk" });
    const small = cathSvg({ framing: "face", expression: "smirk", small: true });
    expect(full).not.toContain("cath-small");
    expect(small).toContain("cath-small");
    expect(small).toContain('r="4.2"');
    expect(full).not.toContain('r="4.2"');
    // the mouths differ (the small one's smile curve)
    expect(small).toContain("M186 194.5");
    expect(full).not.toContain("M186 194.5");
    // symmetric brows (worried) barely move; the smirk's raised brow does
    const w = (s: string) => s.replace(/cath\d+/g, "id");
    expect(w(cathSvg({ framing: "face", expression: "smirk", small: true }))).not.toBe(w(full.replace("cath-smirk", "cath-smirk cath-small")));
  });
});

describe("item 910: her ability sets her jaw", () => {
  it("is determined while she casts, over a cheer, but worry still wins", () => {
    expect(fieldFace({ ...rest, mood: "cheer", cast: true })).toBe("determined");
    expect(fieldFace({ ...rest, mood: "cheer", cast: true, perfect: true })).toBe("determined");
    expect(fieldFace({ ...rest, mood: "worried", cast: true })).toBe("worried");
  });
});
