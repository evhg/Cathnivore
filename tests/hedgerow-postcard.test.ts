import { describe, expect, it } from "vitest";
import { postcardMarks } from "../games/hedgerow/src/map";
import { LEVELS } from "../games/hedgerow/src/levels";

// Plan item 923: the level card's still as a postcard: the twist drawn as weather, a cream edge, a postmark naming it.
describe("item 923: the level postcard", () => {
  it("stamps every level's number and name on its postmark, escaped", () => {
    for (const lv of LEVELS) {
      const svg = postcardMarks(lv, "t");
      expect(svg).toContain(`LEVEL ${lv.id}`);
      expect(svg).toContain("pc-edge");
      expect(svg).not.toMatch(/<text[^>]*>[^<]*[<>"][^<]*<\/text>/);
    }
    expect(postcardMarks({ id: 1, name: 'A "B" <C>', twists: [] }, "t")).toContain("&#34;B&#34; &#60;C&#62;");
  });
  it("draws the sky its twist names", () => {
    const sky = (t: string) => postcardMarks({ id: 1, name: "x", twists: [t] as never }, "t");
    expect(sky("rain")).toContain("pc-rain");
    expect(sky("fog")).toContain("pc-fog");
    expect(sky("night")).toContain("pc-night");
    expect(sky("wind")).toContain("pc-wind");
    expect(sky("drought")).toContain("pc-drought");
    expect(postcardMarks({ id: 1, name: "x", twists: [] }, "t")).not.toMatch(/pc-(rain|fog|night|wind|drought)/);
  });
});
