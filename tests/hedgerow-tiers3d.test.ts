import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { TOWERS, type TowerKind } from "../games/hedgerow/src/engine";
import { buildTower } from "../games/hedgerow/src/render3d/models";
import { ROLE_BASE, towerRole } from "../games/hedgerow/src/towerRole";

// Plan item 926: in 3D a tower's tier reads from its height (tier 2 about 1.14x, tier 3 about 1.3x its own tier 1, as
// the 2D sprites' TIER_SCALE), and its plinth wears its role's colour, as the 2D base does.
const height = (g: THREE.Object3D) => new THREE.Box3().setFromObject(g).max.y;

describe("item 926: 3D towers by tier and role", () => {
  for (const kind of Object.keys(TOWERS) as TowerKind[]) {
    it(`${kind}: tier 3 stands about 1.3x tier 1`, () => {
      const [h1, h2, h3] = [1, 2, 3].map((t) => height(buildTower(kind, t, null)) - 0.08) as [number, number, number];
      expect(h2 / h1).toBeGreaterThan(1.08);
      expect(h3 / h1).toBeGreaterThanOrEqual(1.25);
      expect(h3 / h1).toBeLessThanOrEqual(1.35);
    });
  }
  it("the plinth's top is the role's colour", () => {
    for (const kind of ["scarecrow", "hedgerow", "beehive", "stall"] as TowerKind[]) {
      const want = new THREE.Color(ROLE_BASE[towerRole(kind)].top).getHex();
      const colours: number[] = [];
      buildTower(kind, 1, null).traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && "color" in m) colours.push(m.color.getHex());
        const ca = (o as THREE.Mesh).geometry?.getAttribute?.("color");
        if (ca) for (let i = 0; i < ca.count; i++) colours.push(new THREE.Color(ca.getX(i), ca.getY(i), ca.getZ(i)).getHex());
      });
      expect(colours.some((c) => Math.abs(((c >> 16) & 255) - ((want >> 16) & 255)) <= 2 && Math.abs(((c >> 8) & 255) - ((want >> 8) & 255)) <= 2 && Math.abs((c & 255) - (want & 255)) <= 2), kind).toBe(true);
    }
  });
});
