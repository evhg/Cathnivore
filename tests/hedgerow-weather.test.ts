import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { LEVELS } from "../games/hedgerow/src/levels";
import { laneCellsOf } from "../games/hedgerow/src/engine";
import { MACS, WEATHER_PARTS, Weather, macFor, puddlesFor, swarmSize, throwBlow, weatherDepth, weatherOf } from "../games/hedgerow/src/weather";

const B = { x0: -1, y0: -1, x1: 9, y1: 11 };
const level = (id: number) => LEVELS.find((l) => l.id === id)!;

// Plan item 947: weather twists you can see on the field.
describe("item 947: field weather", () => {
  it("gives every rain, wind and drought level its weather, and none to the rest", () => {
    for (const id of [18, 31, 66, 79]) expect(weatherOf(level(id))).toBe("rain");
    for (const id of [29, 54, 57, 87]) expect(weatherOf(level(id))).toBe("wind");
    expect(weatherOf(level(39))).toBe("drought");
    expect(weatherOf(level(1))).toBeNull();
  });

  it("lays puddles on the lane that grow as the rain sets in", () => {
    const lv = level(18);
    const lane = laneCellsOf(lv);
    const early = puddlesFor(lv, weatherDepth(1, lv.waves.length));
    const late = puddlesFor(lv, weatherDepth(lv.waves.length, lv.waves.length));
    expect(early.length).toBeGreaterThan(2);
    expect(late.length).toBe(early.length);
    for (const p of early) expect(lane.has(`${Math.floor(p.x)},${Math.floor(p.y)}`)).toBe(true);
    early.forEach((p, i) => expect(late[i]!.r).toBeGreaterThan(p.r * 1.5));
  });

  it("keeps 50+ particles moving, none under reduced motion", () => {
    for (const kind of ["rain", "wind", "drought"] as const) {
      const w = new Weather();
      for (let i = 0; i < 120; i++) w.step(kind, 1 / 60, B, false);
      expect(w.parts.length).toBe(WEATHER_PARTS[kind]);
      expect(w.parts.length).toBeGreaterThanOrEqual(50);
      w.step(kind, 1 / 60, B, true);
      expect(w.parts.length).toBe(0);
      expect(w.splashes.length).toBe(0);
    }
  });

  it("splashes raindrops where they land", () => {
    const w = new Weather();
    for (let i = 0; i < 60; i++) w.step("rain", 1 / 60, B, false);
    expect(w.splashes.length).toBeGreaterThan(0);
  });
});

describe("item 947: Cath dresses for the weather", () => {
  it("wears her camel trench on a rain level and her own pick elsewhere", async () => {
    const { OUTFITS, RAIN_OUTFIT, dressForWeather, wear, wornOutfit } = await import("../games/hedgerow/src/wardrobe");
    wear(OUTFITS[0]!);
    dressForWeather(level(18));
    expect(wornOutfit()).toBe(RAIN_OUTFIT);
    expect(RAIN_OUTFIT.id).toBe("trench");
    dressForWeather(level(29));
    expect(wornOutfit()).toBe(OUTFITS[0]);
    dressForWeather(level(31));
    expect(wornOutfit().id).toBe("trench");
    dressForWeather(null);
    expect(wornOutfit()).toBe(OUTFITS[0]);
  });

  it("carries her umbrella in 3D on a rain level only", async () => {
    const { dressForWeather, underUmbrella } = await import("../games/hedgerow/src/wardrobe");
    const { buildCath, dressCath } = await import("../games/hedgerow/src/render3d/models");
    dressForWeather(level(18));
    expect(underUmbrella()).toBe(true);
    const cath = buildCath(null);
    expect(cath.getObjectByName("umbrella")).toBeTruthy();
    // Off a rain level it is unparented, not hidden: a hidden child still grows her figure's box (Box3.setFromObject).
    const box = () => new THREE.Box3().setFromObject(cath).getSize(new THREE.Vector3());
    const wet = box();
    dressForWeather(level(29));
    dressCath(cath);
    expect(cath.getObjectByName("umbrella")).toBeUndefined();
    expect(box().y).toBeLessThan(wet.y);
    dressForWeather(level(18));
    dressCath(cath);
    expect(cath.getObjectByName("umbrella")).toBeTruthy();
    dressForWeather(null);
  });

  it("puts the farm folk in macs, three kinds by id", () => {
    expect(new Set([0, 1, 2, 3, 4, 5].map(macFor))).toEqual(new Set(MACS));
  });

  it("shows the rule where it acts: wind bows Scarecrow throws, rain halves the swarm", () => {
    expect(throwBlow("scarecrow", "wind")).toBeGreaterThan(0.3);
    expect(throwBlow("scarecrow", null)).toBe(0);
    expect(throwBlow("cannon", "wind")).toBe(0);
    expect(swarmSize("rain")).toBeLessThan(swarmSize(null));
    expect(swarmSize("wind")).toBe(swarmSize(null));
  });
});
