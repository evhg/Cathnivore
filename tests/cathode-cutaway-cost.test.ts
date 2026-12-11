import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildFrontCath, type FrontCath } from "../games/cathode/src/render/frontcath";
import { bakeHeldFigure } from "../games/cathode/src/render/heldfigure";

// Plan item 948 (measure first): what her title model would add to the street during a takedown cutaway: her
// visible meshes (each one draw call in the colour pass; the shadow pass doubles the casters) and her triangles, per
// quality, in a class kit. The phone's street runs at 256 of its 260 calls in firefight-12, so the cutaway has to
// pay for her by dropping something it no longer shows (the far men, the mirror) while it holds.
const anything: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : anything), apply: () => anything });
beforeAll(() => {
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => anything }) });
});
afterAll(() => vi.unstubAllGlobals());

/** Her title model in `cls`'s kit, held in its class stance (the cutaway's finale pose). */
function posed(phone: boolean, cls: string): FrontCath {
  const c = buildFrontCath(phone);
  c.kit(cls);
  c.stance(cls, true);
  c.update(1 / 60, 10, { x: 0, z: 0 });
  return c;
}

function cost(c: FrontCath): { calls: number; casters: number; tris: number; mats: number; skinned: number } {
  let calls = 0;
  let casters = 0;
  let tris = 0;
  let skinned = 0;
  const mats = new Set<THREE.Material>();
  c.group.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) mats.add(x);
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) skinned++;
    const n = Array.isArray(m.material) ? m.material.length : 1;
    calls += n;
    if (m.castShadow) casters += n;
    const g = m.geometry;
    tris += (g.index ? g.index.count : g.attributes.position!.count) / 3;
  });
  return { calls, casters, tris: Math.round(tris), mats: mats.size, skinned };
}

describe("NIGHT SHIFT cutaway cost (plan item 948)", () => {
  it("her title model's draw calls and triangles, phone and desktop", () => {
    const rows: string[] = [];
    for (const phone of [true, false])
      for (const cls of ["ghost", "butcher", "gunslinger", "wirewitch", "fixer"]) {
        const c = posed(phone, cls);
        const r = cost(c);
        const held = bakeHeldFigure(c.group);
        rows.push(`${phone ? "phone" : "desk "} ${cls.padEnd(10)} calls ${r.calls} (+${r.casters} shadow) tris ${r.tris}, ${r.mats} materials, ${r.skinned} skinned; held ${held.calls} calls`);
        // The cutaway's plan rests on these: rigid parts (bakeable) and a held figure of 40 calls or fewer.
        expect(r.skinned).toBe(0);
        expect(held.calls).toBeLessThanOrEqual(40);
        expect(r.tris).toBeLessThan(phone ? 70_000 : 110_000);
        held.dispose();
      }
    console.log(rows.join("\n"));
  }, 60_000);
});

/** The bounds of the visible meshes only (Box3.setFromObject counts hidden kits and the umbrella's rain lines). */
function visibleBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    // Each vertex (a part's local box, turned, is looser than the baked part's own).
    const p = m.geometry.attributes.position!;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld));
  });
  return box;
}

describe("NIGHT SHIFT held figure (plan item 948)", () => {
  it("bakes a posed Cath into one draw per material, no shadow casters, every triangle kept and in place", () => {
    for (const phone of [true, false]) {
      const c = posed(phone, "butcher");
      c.group.position.set(3, 0, -2);
      c.group.rotation.y = 0.7;
      const before = cost(c);
      const held = bakeHeldFigure(c.group);
      // About one call per material (a few more where parts of one material differ in layout or draw order), none
      // in the shadow pass.
      expect(held.calls).toBeLessThanOrEqual(before.mats + 6);
      expect(held.calls).toBeLessThan(before.calls);
      let casters = 0;
      held.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.castShadow) casters++;
      });
      expect(casters).toBe(0);
      expect(Math.abs(held.triangles - before.tris)).toBeLessThan(before.tris * 0.01);
      // In her own frame: the baked bounds match the posed figure's (placed back where she stood).
      held.group.position.copy(c.group.position);
      held.group.rotation.copy(c.group.rotation);
      held.group.scale.copy(c.group.scale);
      const a = visibleBox(c.group);
      const b = visibleBox(held.group);
      for (const k of ["min", "max"] as const) for (const ax of ["x", "y", "z"] as const) expect(Math.abs(a[k][ax] - b[k][ax])).toBeLessThan(0.005);
      held.dispose();
    }
  }, 30_000);
  it("keeps her face's skull whole: its shader reads the head's own vertex positions", () => {
    for (const phone of [true, false]) {
      const c = posed(phone, "ghost");
      let src: THREE.BufferGeometry | null = null;
      c.group.traverseVisible((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && /-relief$/.test((m.material as THREE.Material).customProgramCacheKey?.() ?? "")) src = m.geometry;
      });
      expect(src).not.toBeNull();
      const held = bakeHeldFigure(c.group);
      let kept = 0;
      held.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.geometry === src) kept++;
      });
      // The same geometry, unmerged, its pose in the mesh's matrix (so `position` stays the head's).
      expect(kept).toBe(1);
      held.dispose();
    }
  }, 30_000);

  it("the finishers' poses: each class's kit bakes to 40 calls or fewer, her hand where the pose puts it, the pistol only in the shot", () => {
    for (const phone of [true, false])
      for (const cls of ["ghost", "fixer"]) {
        const hands: Record<string, number[]> = {};
        for (const pose of ["td-strike", "td-shot", "td-choke"]) {
          const c = buildFrontCath(phone);
          c.kit(cls);
          c.stance(pose, true);
          c.update(1 / 60, 10, { x: 0, z: 0 });
          const st = c.poseState;
          expect(st.kind).toBe(pose);
          expect(st.prop).toBe(pose === "td-shot" ? "revolver" : null);
          hands[pose] = [...st.hand];
          // Out in front of her (chest frame +z), not hanging at her side as the rest pose does.
          expect(st.hand[2]).toBeGreaterThan(0.25);
          if (pose === "td-shot") expect(c.weaponInCoat().depth).toBeLessThan(0.01);
          const held = bakeHeldFigure(c.group);
          expect(held.calls).toBeLessThanOrEqual(40);
          held.dispose();
        }
        // Three distinct holds: the strike low across her, the shot at shoulder height, the choke at her collar.
        expect(hands["td-strike"]![1]).toBeLessThan(hands["td-choke"]![1]!);
        expect(hands["td-choke"]![1]).toBeLessThan(hands["td-shot"]![1]!);
      }
    // Twelve full Cath builds (3 s alone); CI's shared runner took over 5 s (2026-12-11).
  }, 30_000);
});
