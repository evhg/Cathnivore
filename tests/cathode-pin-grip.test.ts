// Plan item 980: Cath's fist round the Pin. The thumb lies on the leather wrap (its tip just outside the grip's
// surface), never standing off the back of the fist in the air and never sunk through the handle; every finger
// joint stays outside the handle too.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Arsenal } from "../games/cathode/src/game/weapons";

/** The Pin's grip: radius 0.017 m, centred on the action group's Z axis from z -0.075 to 0.075. */
const GRIP_R = 0.017;

function heldPin() {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(54, 16 / 9, 0.01, 10);
  scene.add(cam);
  const a = new Arsenal(scene, false);
  a.owned.add("pin");
  a.equipId("pin");
  a.settle();
  for (let i = 0; i < 90; i++) a.pose(1 / 60, { yaw: 0, pitch: 0 }, 0, 0, false, 0, cam, 75);
  scene.updateMatrixWorld(true);
  const inv = a.rig.action!.matrixWorld.clone().invert();
  /** A world point in the grip's frame: its distance from the handle's axis and its place along it. */
  const local = (p: THREE.Vector3) => {
    const l = p.clone().applyMatrix4(inv);
    return { r: Math.hypot(l.x, l.y), z: l.z };
  };
  return { a, local };
}

describe("NIGHT SHIFT: her fist round the Pin (plan item 980)", () => {
  it("the thumb's tip rests on the wrap, not in the air or through the handle", () => {
    const { a, local } = heldPin();
    const thumb = a.arms.right.bones.thumb;
    const tip = new THREE.Vector3(0, 0.023, 0).applyMatrix4(thumb[2]!.matrixWorld); // the distal phalanx's end
    const t = local(tip);
    expect(t.r).toBeGreaterThan(GRIP_R);
    expect(t.r).toBeLessThan(GRIP_R + 0.02);
    expect(Math.abs(t.z)).toBeLessThan(0.09);
  });

  it("no finger or thumb joint sinks into the handle", () => {
    const { a, local } = heldPin();
    const { fingers, thumb } = a.arms.right.bones;
    // The knuckle row and the thumb's root sit in the palm's mass, above the handle; from the first joint on, the digits wrap it.
    for (const b of [...fingers.flatMap((ch) => ch.slice(1)), thumb[2]!]) {
      const l = local(b.getWorldPosition(new THREE.Vector3()));
      // A glove finger is about 9 mm across: its centreline 5 mm or more off the wrap, and no more than 2 cm off it.
      if (Math.abs(l.z) < 0.075) {
        expect(l.r).toBeGreaterThan(GRIP_R + 0.005);
        expect(l.r).toBeLessThan(GRIP_R + 0.02);
      }
    }
  });
});
