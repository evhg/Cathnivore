import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildCath } from "../games/hedgerow/src/render3d/models";

// Plan item 310: the 3D Cath worthy of her portrait inside a field-scale budget. Her features are painted on the face
// (cathFaceTexture), not some twenty tiny meshes, and the hair cap carries its own shine band.
describe("Hedgerow 3D Cath's budget", () => {
  // Plan item 904: 3,000 (waved locks with crest glints, and waved curtains beside her face).
  it("is 3,000 triangles or fewer", () => {
    const cath = buildCath(null);
    let tris = 0;
    cath.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const g = m.geometry;
      tris += (g.index ? g.index.count : g.getAttribute("position").count) / 3;
    });
    expect(tris).toBeLessThanOrEqual(3000);
  });

  it("shades her hair cap with vertex colours, a shine band lighter than its rim", () => {
    const cath = buildCath(null);
    let cap: THREE.Mesh | null = null;
    cath.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.material as THREE.Material).name === "hairCap") cap ??= m;
    });
    expect(cap).not.toBeNull();
    const col = (cap as unknown as THREE.Mesh).geometry.getAttribute("color");
    let lo = 1;
    let hi = 0;
    for (let i = 0; i < col.count; i++) {
      const l = new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)).getHSL({ h: 0, s: 0, l: 0 }).l;
      lo = Math.min(lo, l);
      hi = Math.max(hi, l);
    }
    expect(hi - lo).toBeGreaterThan(0.08);
  });

  // Plan item 904: her long hair waved, not one dark block: each lock snakes sideways along its length and its
  // crests carry a warm glint, lighter than the troughs either side.
  it("waves her long hair, with glinting crests", () => {
    const cath = buildCath(null);
    const hair = cath.userData.hair as THREE.Group[];
    expect(hair.length).toBe(3);
    for (const layer of hair) {
      const g = (layer.children[0] as THREE.Mesh).geometry;
      const pos = g.getAttribute("position");
      const col = g.getAttribute("color");
      // Its centre line (mean z per height) drifts side to side, and its lightness rises and falls down the lock.
      const rows = new Map<number, { z: number; l: number; n: number }>();
      for (let i = 0; i < pos.count; i++) {
        const y = Math.round(pos.getY(i) * 1000);
        const r = rows.get(y) ?? { z: 0, l: 0, n: 0 };
        r.z += pos.getZ(i);
        r.l = Math.max(r.l, new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)).getHSL({ h: 0, s: 0, l: 0 }).l);
        r.n++;
        rows.set(y, r);
      }
      const byY = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, r]) => ({ z: r.z / r.n, l: r.l }));
      const zs = byY.map((r) => r.z);
      expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.015);
      let peaks = 0;
      for (let i = 1; i < byY.length - 1; i++) if (byY[i]!.l > byY[i - 1]!.l && byY[i]!.l > byY[i + 1]!.l) peaks++;
      expect(peaks).toBeGreaterThanOrEqual(2);
    }
  });
});
