// Plan item 804: the first-person weapon lit by the street's own lamps and neon, and the blades' plates lettered in
// light on a dark face so the words hold through bloom.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Arsenal } from "../games/cathode/src/game/weapons";
import { buildLevel } from "../games/cathode/src/render/level";
import { rainBeads } from "../games/cathode/src/game/viewmodel";

describe("NIGHT SHIFT viewmodel lamps (plan item 804)", () => {
  it("turns the two strongest street lights into view-space lights from where they really are", () => {
    const a = new Arsenal(new THREE.Scene());
    const eye = new THREE.Vector3(0, 1.6, 0);
    const q = new THREE.Quaternion(); // looking down -Z
    const sodium = { pos: new THREE.Vector3(-3, 5, -4), color: new THREE.Color(1, 0.55, 0.2), w: 0.08 };
    const neon = { pos: new THREE.Vector3(4, 2.5, 1), color: new THREE.Color(0.1, 0.9, 1), w: 0.05 };
    for (let i = 0; i < 60; i++) a.lamps([sodium, neon], eye, q, 1 / 30);
    const [l0, l1] = a.lampLights;
    expect(l0!.intensity).toBeGreaterThan(0.8);
    expect(l1!.intensity).toBeGreaterThan(0.5);
    // The sodium is up, ahead and to the left; the neon to the right and a little behind.
    expect(l0!.position.x).toBeLessThan(0);
    expect(l0!.position.y).toBeGreaterThan(0.4);
    expect(l0!.position.z).toBeLessThan(0);
    expect(l1!.position.x).toBeGreaterThan(0);
    // Each in its own hue.
    expect(l0!.color.r).toBeGreaterThan(l0!.color.b);
    expect(l1!.color.b).toBeGreaterThan(l1!.color.r);
    expect(a.lampShare).toBeGreaterThan(0.5);
  });

  it("follows the view: turning to face the lamp brings it in front", () => {
    const a = new Arsenal(new THREE.Scene());
    const eye = new THREE.Vector3(0, 1.6, 0);
    const lamp = { pos: new THREE.Vector3(6, 1.6, 0), color: new THREE.Color(1, 1, 1), w: 0.1 };
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2); // facing +X
    for (let i = 0; i < 90; i++) a.lamps([lamp], eye, q, 1 / 30);
    expect(a.lampLights[0]!.position.z).toBeLessThan(-0.9);
  });

  it("fades out where no light reaches", () => {
    const a = new Arsenal(new THREE.Scene());
    const eye = new THREE.Vector3();
    const q = new THREE.Quaternion();
    for (let i = 0; i < 30; i++) a.lamps([{ pos: new THREE.Vector3(0, 4, -2), color: new THREE.Color(1, 1, 1), w: 0.1 }], eye, q, 1 / 30);
    for (let i = 0; i < 90; i++) a.lamps([], eye, q, 1 / 30);
    expect(a.lampLights[0]!.intensity).toBeLessThan(0.01);
    expect(a.lampShare).toBeLessThan(0.01);
  });

  it("beads rain on the Pin's steel, mostly along its top", () => {
    const g = rainBeads().geometry;
    const pos = g.getAttribute("position");
    let top = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const r = Math.hypot(pos.getX(i), y);
      // On the shaft's skin (radius 10-19 mm plus a bead), never inside it.
      expect(r).toBeGreaterThan(0.0085);
      expect(r).toBeLessThan(0.023);
      if (y > 0) top++;
    }
    expect(top / pos.count).toBeGreaterThan(0.7);
  });

  it("letters the blades' plates in light on a dark face", () => {
    const level = buildLevel("high");
    const plates = level.signs.filter((s) => s.key?.endsWith("|plate") && s.style === "box");
    expect(plates.length).toBeGreaterThan(0);
    for (const s of plates) expect(s.lit, s.text).toBe(true);
    // (slice 3: 0.86 m tall or more: at 0.72 a phone at half render scale set NOODLE BAR's letters 5 px tall)
    for (const s of plates) expect(s.h, s.text).toBeGreaterThanOrEqual(0.86);
  });
});
