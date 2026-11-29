import * as THREE from "three";
/** Plan item 766: the opacity a tower drops to while it stands between the camera and Cath. */
export const OCCLUDER_OPACITY = 0.4;

/** Swaps a tower's meshes to translucent copies at fade f (0 solid with its own materials back, 1 at
 *  OCCLUDER_OPACITY). The copies are made once per mesh and kept in its userData. The plinth stays solid, so the
 *  plot still reads as built. */
export function fadeTower(obj: THREE.Object3D, f: number): void {
  for (const ch of obj.children) if (ch.name !== "plinth") fadeTower(ch, f);
  {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const ud = m.userData;
    if (f <= 0) {
      if (ud.solidMat) m.material = ud.solidMat as THREE.Material;
      return;
    }
    if (!ud.solidMat) {
      ud.solidMat = m.material;
      const src = m.material as THREE.Material;
      const ghost = src.clone();
      ghost.onBeforeCompile = src.onBeforeCompile;
      ghost.customProgramCacheKey = src.customProgramCacheKey;
      ghost.transparent = true;
      ghost.userData.baseOpacity = (m.material as THREE.Material).opacity;
      ud.ghostMat = ghost;
    }
    const g = ud.ghostMat as THREE.Material;
    g.opacity = (g.userData.baseOpacity as number) * (1 - (1 - OCCLUDER_OPACITY) * f);
    m.material = g;
  }
}

const ray = new THREE.Ray();
const hit = new THREE.Vector3();
const dir = new THREE.Vector3();
/** Plan item 766: whether a box stands between the camera and any of the points (closer than the point by 0.15). */
export function hidesFrom(box: THREE.Box3, cam: THREE.Vector3, points: readonly THREE.Vector3[]): boolean {
  if (box.containsPoint(cam)) return false;
  for (const p of points) {
    const d = p.distanceTo(cam);
    ray.set(cam, dir.copy(p).sub(cam).normalize());
    const h = ray.intersectBox(box, hit);
    if (h && h.distanceTo(cam) < d - 0.15) return true;
  }
  return false;
}
