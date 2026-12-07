import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { EnemyKind } from "../games/hedgerow/src/engine";
import { LEVELS } from "../games/hedgerow/src/levels";
import { buildEnemy, buildRung, enemyScale } from "../games/hedgerow/src/render3d/models";

// Plan item 905: Hollowell's convoy tells apart at a glance in 3D too. Each kind's baked model is rasterised from
// above (x, z, the field camera's view) and side-on (x, y) onto a grid of 24 cells to a lane tile, at its own
// scale, and every pair's masks overlap by 0.75 IoU or less (over 25% different), as the 2D probe checks.
const CELL = 24;
const SPAN = 1.6; // world units across the grid, centred on the model

function mask(kind: EnemyKind, above: boolean): Uint8Array {
  const g = buildRung(kind) ?? buildEnemy(kind);
  g.scale.setScalar(enemyScale(kind));
  g.updateMatrixWorld(true);
  const n = Math.round(CELL * SPAN);
  const out = new Uint8Array(n * n);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const uv = (v: THREE.Vector3): [number, number] => [(v.x / SPAN + 0.5) * n, ((above ? v.z : 0.6 - v.y) / SPAN + 0.5) * n];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const pos = m.geometry.getAttribute("position");
    const idx = m.geometry.getIndex();
    const tri = idx ? idx.count / 3 : pos.count / 3;
    for (let t = 0; t < tri; t++) {
      const at = (k: number) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
      a.fromBufferAttribute(pos, at(0)).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, at(1)).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, at(2)).applyMatrix4(m.matrixWorld);
      const [ax, ay] = uv(a);
      const [bx, by] = uv(b);
      const [cx, cy] = uv(c);
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(n - 1, Math.ceil(Math.max(ay, by, cy))); y++)
        for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(n - 1, Math.ceil(Math.max(ax, bx, cx))); x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
          const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
          if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) out[y * n + x] = 1;
        }
    }
  });
  return out;
}

function iou(p: Uint8Array, q: Uint8Array): number {
  let and = 0;
  let or = 0;
  for (let i = 0; i < p.length; i++) {
    and += p[i]! & q[i]!;
    or += p[i]! | q[i]!;
  }
  return and / Math.max(1, or);
}

describe("Hedgerow 3D convoy outlines (plan item 905)", () => {
  const level = LEVELS.find((l) => l.id === 34)!;
  const kinds = [...new Set(level.waves.flat().map((g) => g.enemy))] as EnemyKind[];

  it("level 34 brings four or more kinds", () => {
    expect(kinds.length).toBeGreaterThanOrEqual(4);
  });

  for (const above of [true, false])
    it(`every pair 0.75 IoU or under ${above ? "from above" : "side-on"}`, () => {
      const masks = kinds.map((k) => [k, mask(k, above)] as const);
      const over: string[] = [];
      for (let i = 0; i < masks.length; i++)
        for (let j = i + 1; j < masks.length; j++) {
          const [ka, ma] = masks[i]!;
          const [kb, mb] = masks[j]!;
          const v = iou(ma, mb);
          if (v > 0.75) over.push(`${ka}~${kb} ${v.toFixed(2)}`);
        }
      expect(over).toEqual([]);
    });
});
