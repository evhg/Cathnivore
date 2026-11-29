import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { OCCLUDER_OPACITY, fadeTower, hidesFrom } from "../games/hedgerow/src/render3d/occlude";

// Plan item 766 (critique plan1129a, l27 P): Cath vanished behind a Radio Mast. A tower between the camera and her
// fades to a ghost (its plinth stays solid), and back once she's clear.
describe("item 766: a tower in front of Cath fades", () => {
  const box = new THREE.Box3(new THREE.Vector3(4, 0, 5), new THREE.Vector3(5, 3, 6));
  const cam = new THREE.Vector3(4.5, 10, 15);
  it("finds a box between the camera and her", () => {
    expect(hidesFrom(box, cam, [new THREE.Vector3(4.5, 0.6, 4.2)])).toBe(true);
    // beside it, or in front of it, she's clear
    expect(hidesFrom(box, cam, [new THREE.Vector3(7.5, 0.6, 4.2)])).toBe(false);
    expect(hidesFrom(box, cam, [new THREE.Vector3(4.5, 0.6, 7.5)])).toBe(false);
    // a camera inside the box (a close frame) never ghosts it
    expect(hidesFrom(box, new THREE.Vector3(4.5, 2, 5.5), [new THREE.Vector3(4.5, 0.6, 4.2)])).toBe(false);
  });
  it("ghosts the tower but not its plinth, and restores its own materials", () => {
    const solid = new THREE.MeshStandardMaterial();
    const plinthMat = new THREE.MeshStandardMaterial();
    const tower = new THREE.Group();
    const plinth = new THREE.Group();
    plinth.name = "plinth";
    const slab = new THREE.Mesh(new THREE.BoxGeometry(), plinthMat);
    plinth.add(slab);
    const body = new THREE.Mesh(new THREE.BoxGeometry(), solid);
    tower.add(plinth, body);
    fadeTower(tower, 1);
    expect(body.material).not.toBe(solid);
    expect((body.material as THREE.Material).transparent).toBe(true);
    expect((body.material as THREE.Material).opacity).toBeCloseTo(OCCLUDER_OPACITY, 5);
    expect(slab.material).toBe(plinthMat);
    expect(solid.transparent).toBe(false);
    fadeTower(tower, 0);
    expect(body.material).toBe(solid);
  });
});
