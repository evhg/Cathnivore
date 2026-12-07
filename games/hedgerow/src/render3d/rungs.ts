// Instanced Fleet rungs (Hedgerow 2 M2, docs/design/hedgerow-2.md section 8). Hundreds of vehicles can be on
// the lane at once, so the rungs are not a cloned Group each: every rung kind is one InstancedMesh, its model
// merged into a single vertex-coloured geometry. A pop swaps a vehicle to the next rung's mesh on the same
// frame (the engine changes its kind in place). About eight draw calls for the whole Fleet.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { EnemyKind } from "../engine";
import { P, PROPERTY_ORDER, type Property } from "../fleet";
import { drawPropIcon } from "../sprites";
import { buildEnemy, buildRung, enemyLift, enemyScale } from "./models";

/** Per-instance tints for the Fleet's materials (section 2): steel, bubble wrap, mesh, frost, hazard bands. */
const TINTS: Array<[number, THREE.Color]> = [
  [P.stealth, new THREE.Color(0.8, 1.0, 0.78)],
  [P.plated, new THREE.Color(0.72, 0.78, 0.86)],
  // Plan item 703: a light lilac (was 0.78, 0.58, 1): the strong one turned the navy lorries the sprinters' purple, so a
  // sealed round (l27's 'Sealed lorries') read as one fleet of purple boxes; the property's icon rides above them
  // Plan item 730: near neutral now; any hue here pulls the lorries toward the vans' violet. The grille icon says it.
  [P.sealed, new THREE.Color(0.97, 0.95, 1.0)],
  [P.reefer, new THREE.Color(0.8, 0.96, 1.0)],
  [P.wrapped, new THREE.Color(0.88, 0.97, 1.0)],
  [P.reinforced, new THREE.Color(1.0, 0.88, 0.45)],
];
const WHITE = new THREE.Color(1, 1, 1);
/** Plan item 730: a hit vehicle's flash, past white so the lit body blooms for a moment. */
const FLASH_TINT = new THREE.Color(2.4, 2.3, 2.1);
/** A stealth vehicle nothing can see: hedge-camo green, drawn see-through (section 2: "hedge-camo, 60% alpha"). */
const CAMO = new THREE.Color(0.45, 0.85, 0.45);
/** Plan item 857: an instanced vehicle's wear (`wearStage`) as its per-instance colour, so a battered lorry reads
 *  without a draw call of its own: dented and scuffed (1), scorched (2), sooty and near-dead (3). */
export const WEAR_TINT: readonly THREE.Color[] = [
  new THREE.Color(1, 1, 1),
  new THREE.Color(0.8, 0.76, 0.72),
  new THREE.Color(0.56, 0.5, 0.44),
  new THREE.Color(0.36, 0.32, 0.3),
];
/** Plan item 857: the limp under 15%: a slight roll about the vehicle's own length (radians). */
export const LIMP_ROLL = 0.07;
/** Plan item 905: the id a turned-back (leaving) vehicle's instance carries; it is not part of the convoy's traffic. */
export const LEAVING_ID = -2;
const GHOST_ALPHA = 0.5;

/** Liveries (H13): each act's fleet wears its own company colours, with a few off-brand vehicles in the mix. */
const LIVERIES: THREE.Color[][] = [
  [[1, 1, 1], [1, 0.82, 0.82], [0.85, 0.9, 1], [1, 0.95, 0.75]],
  [[0.9, 1, 0.92], [0.8, 0.95, 1], [1, 0.9, 0.8], [1, 1, 1]],
  [[1, 0.92, 0.7], [1, 0.8, 0.6], [0.92, 0.92, 1], [1, 1, 1]],
  [[0.82, 0.88, 1], [0.7, 0.8, 0.95], [1, 1, 1], [1, 0.85, 0.85]],
  [[0.95, 0.8, 1], [1, 0.8, 0.9], [0.85, 0.85, 1], [1, 1, 1]],
].map((row) => row.map((c) => new THREE.Color(c[0]!, c[1]!, c[2]!)));
/** Plan item 730: the liveries at half strength. A full tint multiplies the whole body, so act 3's orange turned
 *  the violet vans magenta and the blue lorries grey, and the kinds ran together; half keeps each kind's own hue. */
const SOFT: THREE.Color[][] = LIVERIES.map((row) => row.map((c) => WHITE.clone().lerp(c, 0.5)));

/** The livery of vehicle `id` on a level of the given act. */
export function liveryOf(act: number, id: number): THREE.Color {
  const row = SOFT[(Math.max(1, act) - 1) % SOFT.length]!;
  return row[(Math.imul(id, 2654435761) >>> 0) % row.length]!;
}

/** Icons are drawn this many world units across, a row of them over the vehicle. */
const ICON = 0.24;
const ICON_CAPACITY = 700;

/** One billboard InstancedMesh per property: its icon, drawn by the same code as the 2D field. */
function iconMesh(prop: Property): THREE.InstancedMesh {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  drawPropIcon(ctx, prop, 32, 32, 60);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(ICON, ICON), mat, ICON_CAPACITY);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  mesh.name = `prop:${prop}`;
  return mesh;
}

/** The kinds drawn instanced on fleet levels (the boss keeps its own animated model; the Influencer is its pink hatchback). */
export const INSTANCED_RUNGS: readonly EnemyKind[] = ["courier", "hatchback", "van", "pickup", "sprinter", "lorry", "drone", "quad", "steel", "artic", "transporter", "influencer"];

/** The Fleet's size on the field: each model at this times its `enemyScale`. Plan item 815: 1 (it was 1.3, about a
 *  third bigger, so a lorry filled the road edge to edge and dwarfed the towers and plots beside it). */
export const FLEET_SCALE = 1;

/** Per-kind instance capacity: the engine's live cap, plus a little room. */
const CAPACITY = 360;

/** Bakes a model into one geometry: world transforms applied, materials turned into vertex colours. */
function bakeModel(root: THREE.Object3D): THREE.BufferGeometry {
  root.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  const colour = new THREE.Color();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
    if (mat.transparent && mat.opacity < 0.5) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    colour.copy(mat.color ?? new THREE.Color("#ffffff"));
    const em = (mat as THREE.MeshStandardMaterial).emissive;
    const ei = (mat as THREE.MeshStandardMaterial).emissiveIntensity ?? 0;
    if (em && ei > 0) colour.lerp(em, Math.min(0.8, ei * 0.4));
    const n = g.attributes.position!.count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colour.toArray(cols, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    // Plan item 410: each part keeps its own roughness (glossy paint and glass, matte tyres), so the fleet reads
    // as Hollowell's glossy plastic against the hand-made farm rather than one satin finish.
    g.setAttribute("rough", new THREE.BufferAttribute(new Float32Array(n).fill((mat as THREE.MeshStandardMaterial).roughness ?? 0.5), 1));
    if (!g.attributes.normal) g.computeVertexNormals();
    // Plan item 815: a wheel's vertices carry its axle (centre x, y, z) and radius, so the material rolls them.
    let w: THREE.Object3D | null = m;
    while (w && w !== root && w.userData.wheel === undefined) w = w.parent;
    const hub = new Float32Array(n * 4);
    if (w && w.userData.wheel !== undefined) {
      const c = w.getWorldPosition(new THREE.Vector3());
      for (let i = 0; i < n; i++) hub.set([c.x, c.y, c.z, 1], i * 4);
    }
    g.setAttribute("wheel", new THREE.BufferAttribute(hub, 4));
    parts.push(g);
  });
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Plan item 815: the wheels roll. Each wheel vertex carries its axle (`wheel`: centre x, y, z, and 1; baked) and each
 * vehicle its wheels' turn as a cosine and sine (`roll`, per instance, worked out once a frame on the CPU for the
 * Fleet's 0.07-cell wheel, so the vertex shader does no trigonometry: under SwiftShader a per-vertex sin and cos cost
 * the phone 6% of its frames). The vertex turns about the axle (z: the models face +x); no extra draw calls.
 */
const WHEEL_R = 0.07;
const ROLL_HEAD = "attribute vec4 wheel;\nattribute vec2 roll;\nvec2 rollTurn(vec2 d) { return wheel.w > 0.5 ? vec2(roll.x * d.x - roll.y * d.y, roll.y * d.x + roll.x * d.y) : d; }";
function rollWheels(sh: { vertexShader: string }): void {
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", `#include <common>\n${ROLL_HEAD}`)
    .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal.xy = rollTurn(objectNormal.xy);")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.xy = wheel.xy + rollTurn(transformed.xy - wheel.xy);");
}

/** Plan item 410: the rungs' material reads each vertex's baked roughness (`rough`) instead of one value. */
export function glossyRungMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0.12 });
  mat.onBeforeCompile = (sh) => {
    rollWheels(sh);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float rough;\nvarying float vRough;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRough = rough;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vRough;")
      .replace("float roughnessFactor = roughness;", "float roughnessFactor = roughness * vRough;");
  };
  mat.customProgramCacheKey = () => "rung-gloss";
  return mat;
}

/** The outline's ink and its thickness in world units (a cell is 1). */
const OUTLINE_INK = 0x2b2320;
const OUTLINE = 0.035;

export class RungInstances {
  readonly group = new THREE.Group();
  private meshes = new Map<EnemyKind, THREE.InstancedMesh>();
  private used = new Map<EnemyKind, number>();
  /** The same rungs, translucent and camo-tinted, for unrevealed stealth vehicles. */
  private ghosts = new Map<EnemyKind, THREE.InstancedMesh>();
  private ghostUsed = new Map<EnemyKind, number>();
  /**
   * Ink outlines (plan item 10): each rung again, slightly larger, back faces only, flat ink. In a packed queue
   * every vehicle keeps its own silhouette instead of melting into the next. One draw call per kind on the lane.
   */
  private outlines = new Map<EnemyKind, THREE.InstancedMesh>();
  /** Each kind's model length (its x extent at scale 1). */
  private lengths = new Map<EnemyKind, number>();
  /** Each kind's model width (its z extent at scale 1). */
  private widths = new Map<EnemyKind, number>();
  /** Plan item 871: each kind's model height (its y extent at scale 1). */
  private heights = new Map<EnemyKind, number>();
  /** Plan item 815: each kind's per-instance wheel turn (cosine, sine), which rolls its wheels. */
  private rolls = new Map<EnemyKind, THREE.InstancedBufferAttribute>();
  /** Plan item 815: the driven distance (model units) of each kind's first instance this frame, for the e2e check. */
  private driven = new Map<EnemyKind, number>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private tint = new THREE.Color();
  private icons = new Map<Property, THREE.InstancedMesh>();
  private iconUsed = new Map<Property, number>();
  private face = new THREE.Quaternion();
  private right = new THREE.Vector3(1, 0, 0);

  constructor() {
    const mat = glossyRungMaterial();
    const inkMat = new THREE.MeshBasicMaterial({ color: OUTLINE_INK, side: THREE.BackSide });
    inkMat.onBeforeCompile = rollWheels;
    inkMat.customProgramCacheKey = () => "rung-ink-roll";
    const ghostMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, transparent: true, opacity: GHOST_ALPHA, depthWrite: false });
    for (const kind of INSTANCED_RUNGS) {
      const model = buildRung(kind) ?? (buildEnemy(kind).userData.inner as THREE.Group);
      model.scale.setScalar(1);
      const geo = bakeModel(model);
      geo.computeBoundingBox();
      this.lengths.set(kind, geo.boundingBox ? geo.boundingBox.max.x - geo.boundingBox.min.x : 0.55);
      this.heights.set(kind, geo.boundingBox ? geo.boundingBox.max.y - geo.boundingBox.min.y : 0.4);
      this.widths.set(kind, geo.boundingBox ? geo.boundingBox.max.z - geo.boundingBox.min.z : 0.3);
      // Plan item 815: each vehicle's wheel turn, shared by its body and its ink hull (same instance index);
      // the ghosts don't read it, so their wheels hold still.
      const roll = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 2).fill(1), 2);
      roll.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute("roll", roll);
      this.rolls.set(kind, roll);
      const mesh = new THREE.InstancedMesh(geo, mat, CAPACITY);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.name = `rungs:${kind}`;
      mesh.setColorAt(0, WHITE);
      this.meshes.set(kind, mesh);
      this.group.add(mesh);
      const ink = new THREE.InstancedMesh(geo, inkMat, CAPACITY);
      ink.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      ink.count = 0;
      ink.frustumCulled = false;
      ink.name = `outlines:${kind}`;
      this.outlines.set(kind, ink);
      this.group.add(ink);
      const ghost = new THREE.InstancedMesh(geo, ghostMat, CAPACITY);
      ghost.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      ghost.count = 0;
      ghost.frustumCulled = false;
      ghost.renderOrder = 5;
      ghost.name = `ghosts:${kind}`;
      ghost.setColorAt(0, WHITE);
      this.ghosts.set(kind, ghost);
      this.group.add(ghost);
    }
    for (const prop of PROPERTY_ORDER) {
      const m = iconMesh(prop);
      this.icons.set(prop, m);
      this.group.add(m);
    }
  }

  has(kind: EnemyKind): boolean {
    return this.meshes.has(kind);
  }

  /** Starts a frame; `camera` turns the property icons to face it. */
  begin(camera?: THREE.Camera): void {
    for (const k of this.meshes.keys()) this.used.set(k, 0);
    this.drawnIds.clear();
    for (const k of this.ghosts.keys()) this.ghostUsed.set(k, 0);
    for (const k of this.icons.keys()) this.iconUsed.set(k, 0);
    if (camera) {
      this.face.copy(camera.quaternion);
      this.right.set(1, 0, 0).applyQuaternion(this.face);
    }
  }

  /** A vehicle's row of property icons, centred over (x, top, z). Works for any enemy, instanced or not. */
  addIcons(pm: number, x: number, top: number, z: number): void {
    if (!pm) return;
    const props = PROPERTY_ORDER.filter((p) => pm & P[p]);
    const step = ICON * 1.1;
    let off = (-(props.length - 1) * step) / 2;
    for (const prop of props) {
      const mesh = this.icons.get(prop)!;
      const i = this.iconUsed.get(prop) ?? 0;
      if (i < ICON_CAPACITY) {
        this.p.set(x + this.right.x * off, top + this.right.y * off, z + this.right.z * off);
        this.s.setScalar(1);
        this.m.compose(this.p, this.face, this.s);
        mesh.setMatrixAt(i, this.m);
        this.iconUsed.set(prop, i + 1);
      }
      off += step;
    }
  }

  /** One vehicle this frame: where it stands on the ground, its heading, and a bob for its id. */
  /** Plan item 439: the steep-view lean (radians, top away from the lens) every vehicle takes this frame. */
  tilt = 0;
  private readonly tiltQ = new THREE.Quaternion();
  private readonly xAxis = new THREE.Vector3(1, 0, 0);
  private readonly zAxis = new THREE.Vector3(0, 0, 1);

  /**
   * Plan item 657: a kind's drawn length along the lane in cells (at `add`'s scale), or undefined when it isn't
   * instanced. The convoy spaces the 3D queue by it: on SLOT_LEN slots a lorry (1.31 cells long) overlapped the next by
   * nearly half and a packed queue read as one dark slab.
   */
  /** Plan item 657: a kind's drawn width across the lane, in cells (undefined when it isn't instanced). */
  drawnWidth(kind: EnemyKind): number | undefined {
    const l = this.widths.get(kind);
    return l === undefined ? undefined : l * enemyScale(kind) * FLEET_SCALE;
  }

  drawnLength(kind: EnemyKind): number | undefined {
    const l = this.lengths.get(kind);
    return l === undefined ? undefined : l * enemyScale(kind) * FLEET_SCALE;
  }

  /** Plan item 871: its drawn height (cells), for the lens's foreshortening of a queue running toward it. */
  drawnHeight(kind: EnemyKind): number | undefined {
    const h = this.heights.get(kind);
    return h === undefined ? undefined : h * enemyScale(kind) * FLEET_SCALE;
  }

  /** Plan item 871: the enemy id of each drawn (not ghost) instance this frame, by kind, in instance order. */
  readonly drawnIds = new Map<EnemyKind, number[]>();

  /** `roll` is how far the vehicle has driven along its lane, in cells: it turns the wheels (plan item 815). */
  /** `wear` is its `wearStage` (plan item 857), `limp` a roll about its length in radians. */
  add(kind: EnemyKind, x: number, ground: number, z: number, heading: number, bob: number, ghost = false, pm = 0, livery: THREE.Color = WHITE, flash = 0, roll = 0, wear = 0, limp = 0, id = -1, pitch = 0, size = 1): void {
    const mesh = (ghost ? this.ghosts : this.meshes).get(kind);
    if (!mesh) return;
    const used = ghost ? this.ghostUsed : this.used;
    const i = used.get(kind) ?? 0;
    if (i >= CAPACITY) return;
    const k = enemyScale(kind) * FLEET_SCALE * (ghost ? 0.92 : 1) * size;
    this.p.set(x, ground + enemyLift(kind) + bob, z);
    this.q.setFromAxisAngle(this.up, heading);
    if (limp) this.q.multiply(this.tiltQ.setFromAxisAngle(this.xAxis, limp));
    // Plan item 905: a braking vehicle's nose dips (it faces +x, so nose down is a turn about -z).
    if (pitch) this.q.multiply(this.tiltQ.setFromAxisAngle(this.zAxis, -pitch));
    if (this.tilt) this.q.premultiply(this.tiltQ.setFromAxisAngle(this.xAxis, -this.tilt));
    this.s.setScalar(k);
    this.m.compose(this.p, this.q, this.s);
    mesh.setMatrixAt(i, this.m);
    if (!ghost) {
      const ids = this.drawnIds.get(kind) ?? [];
      ids[i] = id;
      this.drawnIds.set(kind, ids);
      // The outline hull: grown about the body's middle, not its wheels, so it rings the whole silhouette.
      const ink = this.outlines.get(kind)!;
      const grow = 1 + OUTLINE / k;
      this.p.y -= OUTLINE * 0.5;
      this.s.setScalar(k * grow);
      this.m.compose(this.p, this.q, this.s);
      ink.setMatrixAt(i, this.m);
      const a = -roll / k / WHEEL_R;
      this.rolls.get(kind)!.setXY(i, Math.cos(a), Math.sin(a));
      if (i === 0) this.driven.set(kind, roll / k);
    }
    // Its materials: steel, wrap, mesh, frost and hazard bands tint the whole vehicle.
    this.tint.copy(livery);
    for (const [bit, c] of TINTS) if (pm & bit) this.tint.multiply(c);
    if (ghost) this.tint.multiply(CAMO);
    else if (wear > 0) this.tint.multiply(WEAR_TINT[wear]!);
    if (!ghost && flash > 0) this.tint.lerp(FLASH_TINT, flash);
    mesh.setColorAt(i, this.tint);
    used.set(kind, i + 1);
  }

  end(): void {
    for (const [k, mesh] of this.meshes) {
      mesh.count = this.used.get(k) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    for (const [k, mesh] of this.outlines) {
      mesh.count = this.used.get(k) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const r of this.rolls.values()) r.needsUpdate = true;
    for (const [k, mesh] of this.ghosts) {
      mesh.count = this.ghostUsed.get(k) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    for (const [k, mesh] of this.icons) {
      mesh.count = this.iconUsed.get(k) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Plan item 730: every solid vehicle drawn this frame, as its kind and its body's box on screen (CSS px in a
   * `w` x `h` canvas), for the e2e hue sample: the instanced fleet has no per-vehicle object to ask.
   */
  drawnBoxes(camera: THREE.Camera, w: number, h: number): Array<{ kind: EnemyKind; x: number; y: number; w: number; h: number }> {
    const out: Array<{ kind: EnemyKind; x: number; y: number; w: number; h: number }> = [];
    const v = new THREE.Vector3();
    const m = new THREE.Matrix4();
    for (const [kind, mesh] of this.meshes) {
      const bb = mesh.geometry.boundingBox;
      if (!bb) continue;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (let k = 0; k < 8; k++) {
          v.set(k & 1 ? bb.max.x : bb.min.x, k & 2 ? bb.max.y : bb.min.y, k & 4 ? bb.max.z : bb.min.z).applyMatrix4(m).project(camera);
          const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        out.push({ kind, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
      }
    }
    return out;
  }

  /**
   * Plan item 871, for the e2e acceptance: each drawn vehicle's silhouette on screen (CSS px, the canvas's frame), the
   * convex hull of its projected vertices, with its depth (camera distance of its centre). A projected bounding box on
   * a lane running toward the lens is mostly empty corners, so two vehicles a road's width apart read as stacked.
   */
  drawnHulls(camera: THREE.Camera, w: number, h: number): Array<{ kind: EnemyKind; id: number; pts: Array<[number, number]>; depth: number }> {
    const out: Array<{ kind: EnemyKind; id: number; pts: Array<[number, number]>; depth: number }> = [];
    const v = new THREE.Vector3();
    const m = new THREE.Matrix4();
    const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    for (const [kind, mesh] of this.meshes) {
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const bb = mesh.geometry.boundingBox;
      if (!bb) continue;
      for (let i = 0; i < mesh.count; i++) {
        const id = this.drawnIds.get(kind)?.[i] ?? -1;
        if (id === LEAVING_ID) continue;
        mesh.getMatrixAt(i, m);
        const pts: Array<[number, number]> = [];
        for (let k = 0; k < pos.count; k++) {
          v.fromBufferAttribute(pos, k).applyMatrix4(m).project(camera);
          pts.push([((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]);
        }
        bb.getCenter(v).applyMatrix4(m);
        out.push({ kind, id, pts: convexHull(pts), depth: v.distanceTo(eye) });
      }
    }
    return out;
  }

  /**
   * Plan item 815, for the e2e acceptance: each instanced class's drawn box (cells, at `add`'s scale), its vertex
   * count, how many of its vertices are wheels, and the driven distance (model units) its first drawn instance holds.
   */
  classStats(): Array<{ kind: EnemyKind; len: number; wide: number; high: number; verts: number; wheelVerts: number; drawn: number; roll: number }> {
    const out: Array<{ kind: EnemyKind; len: number; wide: number; high: number; verts: number; wheelVerts: number; drawn: number; roll: number }> = [];
    for (const [kind, mesh] of this.meshes) {
      const g = mesh.geometry;
      const bb = g.boundingBox!;
      const k = enemyScale(kind) * FLEET_SCALE;
      const hub = g.attributes.wheel!.array as Float32Array;
      let wheelVerts = 0;
      for (let i = 3; i < hub.length; i += 4) if (hub[i]! > 0) wheelVerts++;
      const roll = this.driven.get(kind) ?? 0;
      out.push({ kind, len: (bb.max.x - bb.min.x) * k, wide: (bb.max.z - bb.min.z) * k, high: (bb.max.y - bb.min.y) * k, verts: g.attributes.position!.count, wheelVerts, drawn: mesh.count, roll });
    }
    return out;
  }

  /** How many draw calls the Fleet costs this frame (one per rung kind on the lane). */
  drawCalls(): number {
    let n = 0;
    for (const mesh of this.meshes.values()) if (mesh.count > 0) n++;
    for (const mesh of this.outlines.values()) if (mesh.count > 0) n++;
    for (const mesh of this.ghosts.values()) if (mesh.count > 0) n++;
    for (const mesh of this.icons.values()) if (mesh.count > 0) n++;
    return n;
  }
}

/** Andrew's monotone chain: the convex hull of screen points, counter-clockwise in screen axes. */
export function convexHull(points: Array<[number, number]>): Array<[number, number]> {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Array<[number, number]> = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
