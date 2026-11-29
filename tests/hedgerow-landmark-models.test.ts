import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildDepot, buildFarmhouse } from "../games/hedgerow/src/render3d/models";

// Plan item 771: the story's two anchors are modelled, not blocked out: the farmhouse timber-framed with a chimney,
// porch and shuttered windows inside a body the renderer can frame; the depot in five or more materials with a
// barrier arm the round raises.
function materials(g: THREE.Object3D): Set<THREE.Material> {
  const mats = new Set<THREE.Material>();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) for (const x of Array.isArray(m.material) ? m.material : [m.material]) mats.add(x);
  });
  return mats;
}

describe("Hedgerow 3D landmarks", () => {
  it("the farmhouse has a body, a chimney above its ridge and enough parts to read as built", () => {
    const f = buildFarmhouse();
    const body = f.userData.body as THREE.Object3D;
    expect(body).toBeInstanceOf(THREE.Object3D);
    const box = new THREE.Box3().setFromObject(body);
    const chimney = f.userData.chimney as THREE.Vector3;
    // The smoke rises from the chimney pots, at the top of the house's box.
    expect(chimney.y).toBeGreaterThan(0.74);
    expect(chimney.y).toBeLessThanOrEqual(box.max.y + 0.05);
    // The porch stands proud of the front wall.
    expect(box.max.z).toBeGreaterThan(0.4);
    expect(materials(f).size).toBeGreaterThanOrEqual(8);
  });

  it("the depot uses five or more materials and carries a barrier arm", () => {
    const d = buildDepot();
    expect(materials(d).size).toBeGreaterThanOrEqual(5);
    const arm = d.userData.barrier as THREE.Object3D;
    expect(arm).toBeInstanceOf(THREE.Object3D);
    expect(arm.children.length).toBeGreaterThanOrEqual(6);
  });
});
