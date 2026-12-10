// Plan item 948: a posed figure baked into one mesh per material, for the takedown cutaway. Her title model
// (render/frontcath.ts) is about 50 rigid parts under pivots (no skinning): drawn as it is it costs about 50 draw
// calls and as many again in the shadow pass, and the phone's street already runs at 256 of its 260 calls in a
// firefight. A cutaway holds her in one pose for 1.2-1.8 s, so the pose can be baked: every visible part's
// geometry, moved into the figure's own frame, merged with the other parts that share its material. The result
// draws in one call per material (about 30) and casts no shadow (the cutaway gives her a contact shadow instead).

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** What the baked figure costs and keeps, for the tests and the perf notes. */
export interface HeldFigure {
  readonly group: THREE.Group;
  /** Draw calls: one per material. */
  readonly calls: number;
  readonly triangles: number;
  /** Frees the merged geometries (the materials stay the source figure's). */
  dispose(): void;
}

/** The attribute layout a geometry needs to share a merge: its attribute names and whether it is indexed. */
function layout(g: THREE.BufferGeometry): string {
  return `${g.index ? "i" : "n"}:${Object.keys(g.attributes).sort().map((k) => `${k}${g.attributes[k]!.itemSize}`).join(",")}`;
}

/** frontcath's face material (its program key ends "-relief") or one marked `userData.bakeWhole`. */
function readsOwnPositions(m: THREE.Material): boolean {
  return m.userData.bakeWhole === true || /-relief$/.test(m.customProgramCacheKey?.() ?? "");
}

/**
 * Bakes `root`'s visible meshes, as posed now, into a new group in `root`'s frame (place it with root's position,
 * rotation and scale: her title group is scaled): one mesh per material (and
 * attribute layout). Morph targets and groups (multi-material meshes) are left out of the merge and copied as
 * they are, posed, so nothing she wears goes missing.
 */
export function bakeHeldFigure(root: THREE.Object3D): HeldFigure {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const buckets = new Map<string, { src: THREE.Mesh; geos: THREE.BufferGeometry[] }>();
  const out = new THREE.Group();
  out.name = "held-figure";
  const owned: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  root.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
    m.multiplyMatrices(toRoot, mesh.matrixWorld);
    // A material whose shader reads the part's own vertex positions keeps its part whole too: merged, its positions
    // would be the figure's, not the head's. Her face (frontcath's relief material, the skull's smooth normal from
    // its own vertices) is one; `userData.bakeWhole` marks any other.
    if (Array.isArray(mesh.material) || mesh.geometry.morphAttributes.position || readsOwnPositions(mesh.material)) {
      const copy = new THREE.Mesh(mesh.geometry, mesh.material);
      copy.applyMatrix4(m);
      copy.renderOrder = mesh.renderOrder;
      copy.layers.mask = mesh.layers.mask;
      copy.onBeforeRender = mesh.onBeforeRender;
      out.add(copy);
      return;
    }
    const g = mesh.geometry.clone();
    g.applyMatrix4(m);
    // A mirrored part (a negative scale) turns its triangles inside out once baked: wind them back.
    if (m.determinant() < 0 && g.index) {
      const ix = g.index.array;
      for (let i = 0; i < ix.length; i += 3) {
        const t = ix[i + 1]!;
        ix[i + 1] = ix[i + 2]!;
        ix[i + 2] = t;
      }
      g.index.needsUpdate = true;
    }
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv" && k !== "color") g.deleteAttribute(k);
    // Parts merge only with parts drawn the same way: material, layout, draw order, layers (the ink hulls skip the
    // mirror) and the per-draw hook (the ink hulls set their line width from the canvas).
    const key = `${mesh.material.uuid}|${layout(g)}|${mesh.renderOrder}|${mesh.layers.mask}|${mesh.onBeforeRender === THREE.Object3D.prototype.onBeforeRender ? "" : mesh.onBeforeRender.toString().length}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { src: mesh, geos: [] }));
    b.geos.push(g);
  });
  for (const b of buckets.values()) {
    const merged = b.geos.length === 1 ? b.geos[0]! : mergeGeometries(b.geos, false);
    // A merge three refuses (mismatched attribute arrays) keeps the parts whole rather than losing them.
    const parts = merged ? [merged] : b.geos;
    if (merged) for (const g of b.geos) if (g !== merged) g.dispose();
    for (const g of parts) {
      owned.push(g);
      const mesh = new THREE.Mesh(g, b.src.material);
      mesh.renderOrder = b.src.renderOrder;
      mesh.layers.mask = b.src.layers.mask;
      mesh.onBeforeRender = b.src.onBeforeRender;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      out.add(mesh);
    }
  }
  let calls = 0;
  let triangles = 0;
  out.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    calls += Array.isArray(mesh.material) ? mesh.material.length : 1;
    const g = mesh.geometry;
    triangles += (g.index ? g.index.count : g.attributes.position!.count) / 3;
  });
  return {
    group: out,
    calls,
    triangles: Math.round(triangles),
    dispose: () => {
      for (const g of owned) g.dispose();
    },
  };
}
