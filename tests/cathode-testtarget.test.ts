import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildTestTarget, CRATE_LOOK, TARGET_CLASSES } from "../games/cathode/src/render/fronttarget";

// Plan item 767: the test-fire target is dressed per class (its crate's paint and stencil, its glass piece), so the
// five rooms don't share one crate and bottle in their best-lit spot. The glass piece stays the one named "bottle".
describe("class pick test-fire target", () => {
  it("shows exactly one glass piece per class, and the crate's map changes with it", () => {
    const t = buildTestTarget();
    const bottle = t.group.getObjectByName("bottle")!;
    expect(bottle).toBe(t.bottle);
    const crate = t.group.getObjectByName("target-crate") as THREE.Mesh;
    const maps = new Set<THREE.Texture | null>();
    for (const c of TARGET_CLASSES) {
      t.dress(c);
      expect(t.dressed).toBe(c);
      const shown = bottle.children.filter((o) => o.visible).map((o) => o.name);
      expect(shown).toEqual([`topper-${c}`]);
      maps.add((crate.material as THREE.MeshStandardMaterial).map);
    }
    expect(maps.size).toBe(TARGET_CLASSES.length);
    t.dress(null);
    expect(t.dressed).toBe("fixer");
  });

  it("stands every glass piece on the lid and gives each its own stencil", () => {
    const t = buildTestTarget();
    for (const c of TARGET_CLASSES) {
      const box = new THREE.Box3().setFromObject(t.group.getObjectByName(`topper-${c}`)!);
      expect(box.min.y, c).toBeCloseTo(-0.12, 3);
      expect(box.max.y - box.min.y, c).toBeGreaterThan(0.12);
      expect(box.max.x - box.min.x, c).toBeLessThan(0.42);
    }
    expect(new Set(TARGET_CLASSES.map((c) => CRATE_LOOK[c].word)).size).toBe(TARGET_CLASSES.length);
  });
});
