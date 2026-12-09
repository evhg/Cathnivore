import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildFrontCath } from "../games/cathode/src/render/frontcath";

// The model paints a few canvas textures; this test only reads her bones, so a do-nothing 2D context will do.
const anything: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : anything), apply: () => anything });
beforeAll(() => {
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => anything }) });
});
afterAll(() => vi.unstubAllGlobals());

// Plan item 42: the class pick shows Cath facing the camera in each class's signature pose. Held mid-clip, the five
// poses put her bones in five different places (no two classes share a pose).
const CLASSES = ["ghost", "butcher", "gunslinger", "wirewitch", "fixer"];

function poseOf(cls: string): number[] {
  const c = buildFrontCath(false);
  c.play(cls, 0.5);
  c.update(1 / 60, 10, { x: 0, z: 0 });
  c.group.updateMatrixWorld(true);
  const out: number[] = [];
  const v = new THREE.Vector3();
  c.group.traverse((o) => {
    if (o.type === "Group" || o.type === "Object3D" || o.type === "Bone") {
      o.getWorldPosition(v);
      out.push(v.x, v.y, v.z);
      const q = o.getWorldQuaternion(new THREE.Quaternion());
      out.push(q.x, q.y, q.z, q.w);
    }
  });
  return out;
}

describe("NIGHT SHIFT class-pick poses (plan item 42)", () => {
  it("are five distinct poses", () => {
    const poses = CLASSES.map(poseOf);
    for (const p of poses) expect(p.length).toBeGreaterThan(20);
    for (let i = 0; i < poses.length; i++)
      for (let j = i + 1; j < poses.length; j++) {
        const d = poses[i]!.reduce((s, x, k) => s + Math.abs(x - (poses[j]![k] ?? 0)), 0);
        expect(d, `${CLASSES[i]} vs ${CLASSES[j]}`).toBeGreaterThan(0.05);
      }
  }, 20_000); // about 2.5 s alone; it timed out at 5 s with the gates and e2e sharing the machine (2026-11-14)
});

// Plan item 932: the class pick as a kit-up. A real (unheld) 3 s audition puts each class's own weapon in her hand
// within 800 ms of the pick, and the five weapons differ.
const KIT_GUN: Record<string, string> = { ghost: "rifle", butcher: "shotgun", gunslinger: "revolver", wirewitch: "smg", fixer: "launcher" };
describe("NIGHT SHIFT class-pick kit-up (plan item 932)", () => {
  it("has each class's weapon in hand within 800 ms of the pick", () => {
    for (const cls of CLASSES) {
      const c = buildFrontCath(false);
      c.kit(cls);
      c.stance(cls, true);
      c.play(cls, undefined, 3);
      let t = 10;
      let at: number | null = null;
      for (let i = 0; i < 60; i++) {
        t += 1 / 60;
        c.update(1 / 60, t, { x: 0, z: 0 });
        if (at === null && c.poseState.prop === KIT_GUN[cls]) at = i / 60;
      }
      expect(at, cls).not.toBeNull();
      expect(at!, cls).toBeLessThanOrEqual(0.8);
      // The Wirewitch's drone is up off her palm by then too.
      if (cls === "wirewitch") expect(c.poseState.drone).toBe(true);
    }
  }, 30_000);
});
