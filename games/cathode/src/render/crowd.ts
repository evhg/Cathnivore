// Ambient crowds: dozens of dark, rain-coated silhouettes milling about `crowd:*` markers. One InstancedMesh,
// CPU-animated sway (no lights, no shadows), so a whole plaza of bystanders costs a single draw call.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LAYER_NO_REFLECT } from "./reflection";
import { hearShot, initialState, standerPlan, stepStreet, visible } from "../sim/streetlife";

export interface Spot {
  x: number;
  z: number;
  yaw: number;
  phase: number;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Deterministic scatter of `count` figures within `radius` of (cx, cz). */
export function crowdSpots(cx: number, cz: number, count: number, radius: number, seed = 1): Spot[] {
  const out: Spot[] = [];
  for (let i = 0; i < count; i++) {
    const a = hash(seed * 97 + i * 3.1) * Math.PI * 2;
    const r = Math.sqrt(hash(seed * 31 + i * 7.7)) * radius;
    out.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, yaw: hash(seed + i * 5.3) * Math.PI * 2, phase: hash(i + seed) * 6.28 });
  }
  return out;
}

/** Sway offset (metres) of a figure at time t. */
export function crowdSway(s: Spot, t: number): number {
  return Math.sin(t * 1.3 + s.phase) * 0.06;
}

export function addCrowd(scene: THREE.Scene, centres: THREE.Vector3[], perCluster = 14, radius = 3.2) {
  const spots = centres.flatMap((c, k) => crowdSpots(c.x, c.z, perCluster, radius, k + 1).map((s) => ({ ...s, y: c.y })));
  if (!spots.length) return null;
  // Coat + head merged into one capsule-ish silhouette.
  const geo = new THREE.CapsuleGeometry(0.28, 1.2, 3, 8);
  geo.translate(0, 0.9, 0);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x0a0d12 }), spots.length);
  mesh.layers.set(LAYER_NO_REFLECT);
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const place = (t: number) => {
    spots.forEach((s, i) => {
      q.setFromAxisAngle(up, s.yaw);
      sc.set(1, 0.9 + hash(i) * 0.2, 1);
      p.set(s.x + crowdSway(s, t), s.y, s.z + crowdSway({ ...s, phase: s.phase + 1.7 }, t));
      mesh.setMatrixAt(i, m.compose(p, q, sc));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place(0);
  scene.add(mesh);
  return { update: place };
}

// ------------------------------------------------------------ seated patients (the clinic's waiting room)
// Plan item 1: the Candor Clinic's waiting room seats its debtors in the chairs: hunched, seated figures in gowns
// and street coats, each with a lit debt tag on a lanyard. Four instanced draws (clothes, skin, hair, tags), built
// once and static. Each seat is (x, z, yaw): yaw 0 faces +x.

export interface Seat {
  x: number;
  z: number;
  yaw: number;
}

/** Segment counts for limbs and balls; standingParts(true) lowers them for the phone's street (plan item 57). */
let segs = { cyl: 7, sw: 10, sh: 8 };

/** A cylinder from a to b (a limb). */
function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r1, r0, d.length(), segs.cyl, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

function ball(c: THREE.Vector3, r: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, segs.sw, segs.sh);
  g.scale(sx, sy, sz);
  g.translate(c.x, c.y, c.z);
  return g;
}

/** A small ball (eyes, buttons, ears, a nose tip): few segments, since it is a handful of pixels even up close. */
function dot(c: THREE.Vector3, r: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const lo = segs.sw < 12;
  const g = new THREE.SphereGeometry(r, lo ? 5 : 7, lo ? 3 : 5);
  g.scale(sx, sy, sz);
  g.translate(c.x, c.y, c.z);
  return g;
}

function boxAt(x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (tilt) g.rotateZ(tilt);
  g.translate(x, y, z);
  return g;
}

/** The seated figure's parts, in its own frame (seat centre on the floor, facing +x). */
export function seatedParts() {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const clothes: THREE.BufferGeometry[] = [];
  const skin: THREE.BufferGeometry[] = [];
  // Thighs along the seat, shins down to the floor, shoes.
  for (const s of [-1, 1]) {
    const hip = v(-0.12, 0.55, s * 0.1);
    const knee = v(0.3, 0.56, s * 0.12);
    const ankle = v(0.36, 0.08, s * 0.12);
    clothes.push(limb(hip, knee, 0.085, 0.07), limb(knee, ankle, 0.06, 0.05), ball(knee, 0.07));
    clothes.push(boxAt(0.42, 0.04, s * 0.12, 0.24, 0.08, 0.1));
  }
  // Torso hunched forward over the knees, shoulders rounded.
  const pelvis = v(-0.14, 0.6, 0);
  const chest = v(-0.04, 1.02, 0);
  clothes.push(ball(pelvis, 0.17, 1, 0.7, 1.15), limb(pelvis, chest, 0.16, 0.19), ball(chest, 0.19, 0.8, 0.6, 1.15));
  // Arms: shoulder to elbow, forearms resting on the thighs, hands together near the knees.
  for (const s of [-1, 1]) {
    const sh = v(-0.04, 1.06, s * 0.21);
    const el = v(0.1, 0.74, s * 0.2);
    const wr = v(0.3, 0.64, s * 0.07);
    clothes.push(ball(sh, 0.07), limb(sh, el, 0.06, 0.05), limb(el, wr, 0.048, 0.04));
    skin.push(ball(v(0.33, 0.63, s * 0.05), 0.045, 1.3, 0.7, 1));
  }
  // Neck and a bowed head.
  skin.push(limb(v(0.0, 1.12, 0), v(0.06, 1.24, 0), 0.05), ball(v(0.1, 1.31, 0), 0.105, 1, 1.12, 0.92));
  const hair = [ball(v(0.07, 1.36, 0), 0.112, 1.02, 0.9, 0.97)];
  // Brows and the shadow of downcast eyes, so a face reads as a face at a few metres.
  for (const s of [-1, 1]) hair.push(boxAt(0.192, 1.33, s * 0.04, 0.02, 0.014, 0.045, -0.2), boxAt(0.193, 1.305, s * 0.038, 0.012, 0.012, 0.03));
  // The debt tag: a lanyard card on the chest, tipped forward with the hunch.
  const tags = [boxAt(0.15, 0.92, 0.0, 0.012, 0.085, 0.06, -0.25), boxAt(0.33, 0.67, -0.07, 0.035, 0.02, 0.05)];
  return { clothes, skin, hair, tags };
}

const CLOTHES = ["#6f8c86", "#7d8a8e", "#5d7a74", "#2a2622", "#3a2f2a", "#1d2430", "#4a3a3e", "#6a7072"];
export const SKINS = ["#c99a7a", "#8a5a3c", "#e0b494", "#5c3a26", "#b07a58", "#d7a888"];
export const HAIRS = ["#14100e", "#2a1c14", "#5a4a3a", "#8a8a88", "#1a1410"];

export function addPatients(scene: THREE.Scene, seats: Seat[], wrap: (m: THREE.MeshStandardMaterial) => THREE.Material) {
  if (!seats.length) return null;
  const parts = seatedParts();
  const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, palette: string[] | null, salt: number) => {
    const mesh = new THREE.InstancedMesh(geo, mat, seats.length);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const sc = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    seats.forEach((s, i) => {
      // A little slump and turn per person, and a spread of builds.
      e.set(0, s.yaw + (hash(i * 3.3 + 1) - 0.5) * 0.35, (hash(i * 7.1) - 0.5) * 0.12);
      q.setFromEuler(e);
      const k = 0.92 + hash(i * 1.9) * 0.14;
      sc.set(k, k * (0.96 + hash(i * 2.7) * 0.08), k * (0.94 + hash(i * 4.1) * 0.16));
      mesh.setMatrixAt(i, m.compose(p.set(s.x, 0, s.z), q, sc));
      if (palette) mesh.setColorAt(i, c.set(palette[Math.floor(hash(i * 5.7 + salt) * palette.length)]!));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    return mesh;
  };
  const std = (rough: number) => wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0 }));
  mk(merge(parts.clothes), std(0.88), CLOTHES, 1);
  mk(merge(parts.skin), std(0.6), SKINS, 2);
  mk(merge(parts.hair), std(0.7), HAIRS, 3);
  // Tags glow amber (overdue) or red (in collections); unlit HDR like the signs.
  const tagMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tags = mk(merge(parts.tags), tagMat, null, 4);
  const c = new THREE.Color();
  seats.forEach((_, i) => tags.setColorAt(i, c.set(hash(i * 9.1) > 0.7 ? "#ff2a18" : "#ffa020").multiplyScalar(4)));
  tags.instanceColor!.needsUpdate = true;
  return { count: seats.length };
}

/** A body under a sheet, lying along +x (head at +x), its underside at y = 0: the sheet drapes head, chest and feet. */
export function shroudParts() {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const sheet = [
    ball(v(0.78, 0.11, 0), 0.12, 1.1, 0.9, 1),
    limb(v(0.62, 0.1, 0), v(0.05, 0.12, 0), 0.17, 0.2),
    ball(v(0.3, 0.12, 0), 0.2, 1.4, 0.55, 1.15),
    limb(v(0.05, 0.1, 0), v(-0.7, 0.07, 0), 0.19, 0.14),
    ball(v(-0.78, 0.16, 0.07), 0.06, 1, 1.5, 1),
    ball(v(-0.78, 0.16, -0.07), 0.06, 1, 1.5, 1),
    // The sheet's hem hangs past the gurney's edges.
    boxAt(0, 0.04, 0, 1.9, 0.03, 0.66),
  ];
  const tag = [boxAt(-0.86, 0.12, 0.08, 0.01, 0.05, 0.08, 0.3)];
  return { sheet, tag };
}

/** Shrouded bodies on the morgue's gurneys, with a lit toe tag each (two draws). */
export function addShrouds(scene: THREE.Scene, bodies: Array<{ x: number; y: number; z: number; yaw: number }>, wrap: (m: THREE.MeshStandardMaterial) => THREE.Material) {
  if (!bodies.length) return;
  const parts = shroudParts();
  const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
  const sheetMat = wrap(new THREE.MeshStandardMaterial({ color: "#b8c4c0", roughness: 0.92, metalness: 0 }));
  const tagMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffa020").multiplyScalar(3) });
  for (const [geo, mat] of [[merge(parts.sheet), sheetMat], [merge(parts.tag), tagMat]] as const) {
    const mesh = new THREE.InstancedMesh(geo, mat, bodies.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    bodies.forEach((b, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.yaw);
      const k = 0.94 + hash(i * 2.3) * 0.1;
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(k, 1, 1)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
}

// ------------------------------------------------------------ standing crowds (Hollowell Plaza's rally)
// Plan item 4: Pell wants a crowd tonight. Standing figures in long rain coats, about half under umbrellas, the
// rest hatted or bare-headed, a few holding up lit phones to film him. Lit like the props (wet coats catch the
// lamps), instanced per part (coats, skin, hair, umbrellas, phones), and swayed on the CPU.

export interface CrowdGroup {
  /** Centre of the scatter (y is the ground height there). */
  x: number;
  y?: number;
  z: number;
  count: number;
  radius: number;
  /** Everyone turns roughly towards this point (x, z); unset faces random ways. */
  face?: [number, number];
  /** Scatter as a w x d rectangle instead of a disc (w along x). */
  rect?: [number, number];
  seed: number;
}

export interface Stander {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  /** 0 umbrella, 1 hat, 2 bare head. */
  kind: number;
  phone: boolean;
}

/** Deterministic positions for every group, a minimum spacing kept so figures don't stand inside each other. */
export function crowdStanders(groups: CrowdGroup[], keepOut: (x: number, z: number) => boolean = () => false): Stander[] {
  const out: Stander[] = [];
  groups.forEach((g, gi) => {
    let tries = 0;
    let i = 0;
    while (i < g.count && tries < g.count * 12) {
      tries++;
      const h1 = hash(g.seed * 97 + tries * 3.1);
      const h2 = hash(g.seed * 31 + tries * 7.7);
      let x: number;
      let z: number;
      if (g.rect) {
        x = g.x + (h1 - 0.5) * g.rect[0];
        z = g.z + (h2 - 0.5) * g.rect[1];
      } else {
        const a = h1 * Math.PI * 2;
        const r = Math.sqrt(h2) * g.radius;
        x = g.x + Math.cos(a) * r;
        z = g.z + Math.sin(a) * r;
      }
      if (keepOut(x, z)) continue;
      if (out.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < 0.62 * 0.62)) continue;
      const k = hash(gi * 13.7 + tries * 1.3);
      // Yaw 0 faces +x; turn towards the focus with a little scatter.
      const yaw = g.face ? Math.atan2(-(g.face[1] - z), g.face[0] - x) + (hash(tries * 2.9 + gi) - 0.5) * 0.7 : hash(g.seed + tries * 5.3) * Math.PI * 2;
      out.push({ x, y: g.y ?? 0, z, yaw, phase: hash(tries + g.seed) * 6.28, kind: k < 0.45 ? 0 : k < 0.75 ? 1 : 2, phone: !!g.face && hash(tries * 4.4 + gi) < 0.14 });
      i++;
    }
  });
  return out;
}

/** The standing figure's parts in its own frame (feet on the floor, facing +x); `lo` is a low-poly cut (about a third). */
export function standingParts(lo = false) {
  const prev = segs;
  if (lo) segs = { cyl: 5, sw: 6, sh: 4 };
  try {
    return standingPartsAt();
  } finally {
    segs = prev;
  }
}

function standingPartsAt() {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const coat: THREE.BufferGeometry[] = [];
  const skin: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  // Trousers and shoes below the coat's hem.
  for (const s of [-1, 1]) {
    dark.push(limb(v(0, 0.08, s * 0.1), v(0, 0.62, s * 0.1), 0.06, 0.07), boxAt(0.06, 0.04, s * 0.1, 0.26, 0.08, 0.1));
  }
  // The long coat: hem flared, waist, shoulders, a turned-up collar.
  coat.push(limb(v(0, 0.52, 0), v(0, 1.05, 0), 0.25, 0.18));
  coat.push(limb(v(0, 1.05, 0), v(0, 1.42, 0), 0.18, 0.2));
  coat.push(ball(v(0, 1.42, 0), 0.2, 0.7, 0.45, 1.15));
  coat.push(limb(v(-0.02, 1.44, 0), v(-0.02, 1.56, 0), 0.09, 0.11));
  // Arms hang at the sides, a little forward.
  for (const s of [-1, 1]) {
    const sh = v(0, 1.4, s * 0.22);
    const el = v(0.05, 1.1, s * 0.25);
    const wr = v(0.1, 0.84, s * 0.23);
    coat.push(ball(sh, 0.075), limb(sh, el, 0.065, 0.058), limb(el, wr, 0.055, 0.05));
    skin.push(ball(v(0.12, 0.79, s * 0.23), 0.045, 1, 1.4, 0.8));
  }
  skin.push(limb(v(0, 1.5, 0), v(0.01, 1.6, 0), 0.05), ball(v(0.02, 1.68, 0), 0.105, 1, 1.15, 0.9));
  // A face at a few metres: brows, the shadow of the eyes, a nose and the line of the mouth.
  for (const s of [-1, 1]) dark.push(boxAt(0.118, 1.715, s * 0.04, 0.02, 0.014, 0.045, -0.15), boxAt(0.12, 1.69, s * 0.038, 0.012, 0.014, 0.03));
  skin.push(boxAt(0.125, 1.665, 0, 0.04, 0.05, 0.026, 0.3));
  dark.push(boxAt(0.112, 1.625, 0, 0.012, 0.008, 0.05));
  // A scarf at the collar on top of the coat.
  dark.push(limb(v(0.0, 1.5, 0), v(0.0, 1.56, 0), 0.115, 0.1));
  return { coat, skin, dark };
}

/** An umbrella held over the head: canopy, ribs' tips and a shaft down to the hand at chest height. */
export function umbrellaParts() {
  const can = new THREE.ConeGeometry(0.55, 0.22, 10, 1, true);
  can.translate(0.08, 2.06, 0);
  const shaft = limb(new THREE.Vector3(0.18, 1.18, 0.12), new THREE.Vector3(0.08, 2.15, 0), 0.012);
  return [can, shaft];
}

export const COATS = ["#1c2026", "#2a2622", "#3a3430", "#14181e", "#4a4038", "#23282a", "#5a3a34", "#2e3440", "#6a5a48"];
export const UMBRELLAS = ["#0c0d10", "#14161a", "#1a1414", "#2a1a1e", "#0f1418", "#3a1016"];

/**
 * `lo`: the phone's low-poly cut (the Plaza rally's 86 standers were 107k triangles at full detail). `exits`: where
 * they run when shooting starts nearby (plan item 57: the same duck, flee, return machine as the street's people).
 */
export function addStandingCrowd(
  scene: THREE.Scene,
  standers: Stander[],
  wrap: (m: THREE.MeshStandardMaterial) => THREE.Material,
  lo = false,
  exits: Array<[number, number]> = [],
) {
  if (!standers.length) return null;
  const parts = standingParts(lo);
  const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
  const hair = [ball(new THREE.Vector3(0.0, 1.72, 0), 0.112, 1.02, 0.9, 0.97)];
  const hatG = [limb(new THREE.Vector3(0.01, 1.74, 0), new THREE.Vector3(0.01, 1.88, 0), 0.115, 0.1), limb(new THREE.Vector3(0.01, 1.74, 0), new THREE.Vector3(0.01, 1.765, 0), 0.22)];
  const phoneG = [boxAt(0.32, 1.86, 0.18, 0.012, 0.15, 0.08)];
  const armUp = [limb(new THREE.Vector3(0, 1.4, 0.22), new THREE.Vector3(0.25, 1.82, 0.19), 0.058, 0.05)];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const c = new THREE.Color();
  const meshes: Array<{ mesh: THREE.InstancedMesh; who: Stander[] }> = [];
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, who: Stander[], palette: string[] | null, salt: number) => {
    if (!who.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, who.length);
    mesh.layers.set(LAYER_NO_REFLECT);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    if (palette) who.forEach((s, i) => mesh.setColorAt(i, c.set(palette[Math.floor(hash(s.phase * 13 + salt) * palette.length)]!)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    meshes.push({ mesh, who });
    return mesh;
  };
  const std = (rough: number, metal = 0) => wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: metal }));
  mk(merge(parts.coat), std(0.55), standers, COATS, 1);
  mk(merge(parts.skin), std(0.6), standers, SKINS, 2);
  mk(merge(parts.dark), std(0.7), standers, ["#0e0f12", "#1a1816", "#22201e"], 3);
  mk(merge(hair), std(0.7), standers.filter((s) => s.kind !== 1), HAIRS, 4);
  mk(merge(hatG), std(0.6), standers.filter((s) => s.kind === 1), ["#121214", "#2a2420", "#1a1c22"], 5);
  const umbMat = std(0.25);
  if ("side" in umbMat) (umbMat as THREE.Material).side = THREE.DoubleSide;
  mk(merge(umbrellaParts()), umbMat, standers.filter((s) => s.kind === 0), UMBRELLAS, 6);
  const filming = standers.filter((s) => s.phone && s.kind !== 0);
  mk(merge(armUp), std(0.55), filming, COATS, 1);
  mk(merge(phoneG), new THREE.MeshBasicMaterial({ color: new THREE.Color("#cfe6ff").multiplyScalar(3) }), filming, null, 7);
  const plan = standerPlan(standers, exits);
  const states = plan.agents.map(initialState);
  const index = new Map(standers.map((s, i) => [s, i]));
  const e = new THREE.Euler();
  let quiet = 1e9;
  const place = (t: number) => {
    for (const { mesh, who } of meshes) {
      who.forEach((s, i) => {
        const st = states[index.get(s)!]!;
        if (!visible(st)) {
          mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
          return;
        }
        const k = 0.93 + hash(s.phase * 7) * 0.12;
        let squash = 1;
        let lean = 0;
        let lift = 0;
        let yaw = st.yaw;
        if (st.mood === "calm") {
          // A slow weight shift and a turn of the shoulders, never in step with the neighbours.
          yaw = s.yaw + Math.sin(t * 0.4 + s.phase * 2) * 0.06;
          p.set(s.x + Math.sin(t * 0.9 + s.phase) * 0.035, s.y, s.z + Math.cos(t * 0.7 + s.phase) * 0.02);
        } else {
          // Ducking: knees bent, head low. Running for an exit, or walking back once it has been quiet a minute.
          const running = st.mood === "flee";
          const ph = t * (running ? 9 : 5.2) + s.phase * 40;
          if (st.mood === "duck") {
            squash = 0.64;
            lean = -0.2;
          } else {
            lift = Math.abs(Math.sin(ph)) * (running ? 0.07 : 0.028);
            lean = running ? -0.26 : -0.04;
            yaw += Math.sin(ph) * (running ? 0.05 : 0.03);
          }
          p.set(st.x, s.y + lift, st.z);
        }
        q.setFromEuler(e.set(0, yaw, lean, "YXZ"));
        sc.set(k, k * squash * (0.95 + hash(s.phase * 3) * 0.1), k);
        mesh.setMatrixAt(i, m.compose(p, q, sc));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  place(0);
  return {
    count: standers.length,
    /** A gunshot at (x, z): the standers in earshot duck, then run. */
    shot(x: number, z: number, suppressed = false) {
      if (!exits.length) return;
      quiet = 0;
      hearShot(plan, states, x, z, suppressed);
    },
    update(dt: number, t: number) {
      quiet += dt;
      if (dt > 0) stepStreet(plan, states, Math.min(dt, 0.1), quiet);
      place(t);
    },
    snapshot() {
      return states.map((st, i) => ({ x: st.x, y: standers[i]!.y, z: st.z, mood: st.mood, role: "rally", umbrella: standers[i]!.kind === 0 }));
    },
  };
}

/** A lathe about the figure's vertical axis through (0, y), from (radius, height) pairs, squashed front to back. */
function lathe(profile: Array<[number, number]>, sx: number, sz: number, n: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);
  g.scale(sx, 1, sz);
  return g;
}

/**
 * Plan item 777: the near passer-by (within `NEAR_M` of the lens), in the standing figure's frame (feet on the floor,
 * facing +x, shoulders along z). Up close the far figure was a pale block; this one has a skull and jaw with ears,
 * nose and eye darks, a hair mass with a fringe and its fall at the nape, hands with a thumb and a fist of fingers,
 * and a coat cut to a waist with lapels, buttons, a belt and a skirt that flares to a hem. `lo` is the phone's cut.
 * The heads keep the far figure's height and centre, so the far hats and hoods sit on them unchanged.
 */
/** Plan item 809: which limb a near-figure vertex hangs from (the `aLimb` attribute; 0 the body), so the shader can
 * swing it about its hip, shoulder or elbow (streetlife.ts NEAR_RIG). */
export const NEAR_LIMB = { body: 0, legL: 1, legR: 2, armL: 3, armR: 4 } as const;

/** Tags every vertex of `gs` as hanging from limb `k` (see NEAR_LIMB). */
function rigged(gs: THREE.BufferGeometry[], k: number): THREE.BufferGeometry[] {
  for (const g of gs) g.setAttribute("aLimb", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(k), 1));
  return gs;
}

export function nearParts(lo = false) {
  const prev = segs;
  segs = lo ? { cyl: 6, sw: 7, sh: 5 } : { cyl: 10, sw: 14, sh: 11 };
  try {
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const n = lo ? 8 : 16;
    const hem = [lathe([[0.31, 0.5], [0.305, 0.53], [0.26, 0.7], [0.2, 0.9], [0.17, 1.03]], 0.78, 1.08, n)];
    const coat: THREE.BufferGeometry[] = [...hem];
    // The bodice: waist up to the chest, then in to the shoulders' line.
    coat.push(lathe([[0.17, 1.02], [0.2, 1.2], [0.21, 1.32], [0.17, 1.43], [0.09, 1.47]], 0.72, 1.12, n));
    // The lapels: two flaps from the collar down to the top button, standing proud of the chest in a V.
    for (const s of [-1, 1]) {
      const lap = new THREE.BoxGeometry(0.018, 0.26, 0.075);
      lap.rotateX(s * 0.32);
      lap.translate(0.155, 1.31, s * 0.05);
      coat.push(lap);
    }
    // A stand-up collar round the neck.
    coat.push(limb(v(-0.02, 1.44, 0), v(-0.02, 1.53, 0), 0.1, 0.095));
    const hands: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const sh = v(0, 1.39, s * 0.205);
      const el = v(0.04, 1.1, s * 0.245);
      const wr = v(0.09, 0.86, s * 0.235);
      const k = s < 0 ? NEAR_LIMB.armL : NEAR_LIMB.armR;
      coat.push(...rigged([ball(sh, 0.068, 1, 0.8, 1), limb(sh, el, 0.066, 0.06), limb(el, wr, 0.058, 0.066)], k));
      // The hand: a palm, a fist of fingers curled under it and a thumb forward.
      hands.push(...rigged([ball(v(0.11, 0.8, s * 0.232), 0.04, 0.75, 1.3, 0.55), dot(v(0.125, 0.745, s * 0.232), 0.032, 0.8, 0.9, 0.6), limb(v(0.12, 0.81, s * 0.215), v(0.15, 0.775, s * 0.205), 0.013, 0.011)], k));
    }
    // The head: skull, jaw and chin, ears, the nose's bridge and tip, on a neck.
    const head: THREE.BufferGeometry[] = [
      limb(v(0, 1.48, 0), v(0.01, 1.6, 0), 0.048, 0.045),
      ball(v(0.0, 1.7, 0), 0.1, 0.98, 1.08, 0.86),
      ball(v(0.035, 1.625, 0), 0.068, 0.95, 0.85, 1.05),
      dot(v(0.07, 1.6, 0), 0.03, 0.9, 0.8, 1.2),
      dot(v(0.0, 1.68, 0.087), 0.02, 0.6, 1.2, 0.5),
      dot(v(0.0, 1.68, -0.087), 0.02, 0.6, 1.2, 0.5),
      boxAt(0.095, 1.672, 0, 0.03, 0.05, 0.022, 0.35),
      dot(v(0.107, 1.648, 0), 0.014, 1, 0.8, 1.1),
    ];
    const skin = [...head, ...hands];
    const dark: THREE.BufferGeometry[] = [];
    // Trousers to a turn-up, and shoes with a toe.
    for (const s of [-1, 1]) {
      dark.push(...rigged([limb(v(0, 0.1, s * 0.095), v(0, 0.6, s * 0.1), 0.058, 0.068), ball(v(0.05, 0.045, s * 0.095), 0.06, 2.1, 0.75, 1)], s < 0 ? NEAR_LIMB.legL : NEAR_LIMB.legR));
    }
    // Eyes: a dark under each brow, the brows, the line of the mouth.
    for (const s of [-1, 1]) {
      dark.push(dot(v(0.087, 1.697, s * 0.036), 0.013, 0.6, 0.8, 1.2));
      dark.push(boxAt(0.092, 1.722, s * 0.038, 0.014, 0.011, 0.04, -0.2));
    }
    dark.push(boxAt(0.096, 1.618, 0, 0.012, 0.007, 0.038));
    // A belt at the waist and three buttons down the front.
    dark.push(lathe([[0.176, 1.0], [0.18, 1.04]], 0.75, 1.1, n));
    for (const y of [0.88, 1.02, 1.16]) dark.push(dot(v(y > 1.1 ? 0.146 : y > 1 ? 0.135 : 0.16, y, 0.035), 0.013));
    // Hair: a cap over the skull to the brow, a fringe, its fall at the nape and its volume at the temples.
    const cap = new THREE.SphereGeometry(0.108, segs.sw, segs.sh, 0, Math.PI * 2, 0, Math.PI * 0.55);
    cap.scale(1.0, 1.0, 0.9).translate(-0.006, 1.712, 0);
    // Volume over the ears, so it isn't a bowl.
    const hair = [cap, ball(v(-0.05, 1.64, 0), 0.085, 0.7, 0.95, 1.05), ball(v(0.062, 1.765, 0), 0.05, 0.6, 0.45, 1.4)];
    for (const s of [-1, 1]) hair.push(ball(v(-0.012, 1.69, s * 0.07), 0.055, 0.9, 1.15, 0.6));
    // Carried things, in the right hand (z +): a tote, a fish by the gills, a lantern by its bail.
    const tote = boxAt(0.12, 0.58, 0.25, 0.27, 0.3, 0.07);
    const toteHandle = new THREE.TorusGeometry(0.06, 0.008, 4, 10, Math.PI);
    toteHandle.translate(0.12, 0.73, 0.25);
    const fishBody = ball(v(0.12, 0.6, 0.24), 0.05, 0.55, 3.2, 0.32);
    const fishTail = new THREE.ConeGeometry(0.05, 0.08, 6);
    fishTail.scale(1, 1, 0.25).rotateZ(Math.PI).translate(0.12, 0.42, 0.24);
    const lanternGlass = boxAt(0.12, 0.6, 0.25, 0.09, 0.13, 0.09);
    const lanternFrame = [limb(v(0.12, 0.535, 0.25), v(0.12, 0.525, 0.25), 0.07), limb(v(0.12, 0.665, 0.25), v(0.12, 0.69, 0.25), 0.06, 0.03), limb(v(0.12, 0.69, 0.25), v(0.12, 0.79, 0.25), 0.006)];
    return {
      coat,
      skin,
      dark,
      hair,
      bag: rigged([tote, toteHandle], NEAR_LIMB.armR),
      fish: rigged([fishBody, fishTail], NEAR_LIMB.armR),
      lantern: { glass: rigged([lanternGlass], NEAR_LIMB.armR), frame: rigged(lanternFrame, NEAR_LIMB.armR) },
      /** Named for the tests: the head, hair, hands and hem. */
      named: { head, hair, hands, hem },
    };
  } finally {
    segs = prev;
  }
}

// ------------------------------------------------------------ the street's far figure (plan item 796)
// Plan item 796: the 15-40 m crowd read as blocky mannequins: a stack of cylinders and balls in one rigid pose. The
// far figure is now a lathed coat in one of three cuts (a long coat, a short jacket over trousers, a wide cape coat),
// shoulders squared front to back, and its arms and legs come off the body into `limbParts`, one instanced mesh
// posed per frame, so walkers stride and swing their arms. Fewer triangles than the cylinder stack it replaces.

/** The far figure's coat cuts: each a distinct silhouette at 30 m. */
export const COAT_CUTS = ["long", "jacket", "cape"] as const;
export type CoatCut = (typeof COAT_CUTS)[number];

/** Coat profiles (radius, height), hem to neck; squashed front to back by the lathe so the shoulders square. */
const CUT_PROFILE: Record<CoatCut, Array<[number, number]>> = {
  // Below the knee, flared from a belted waist.
  long: [[0.29, 0.52], [0.285, 0.56], [0.235, 0.76], [0.18, 1.0], [0.2, 1.2], [0.215, 1.33], [0.17, 1.43], [0.09, 1.5]],
  // To the hip, boxy, the trousers showing from the thigh.
  jacket: [[0.2, 0.84], [0.205, 0.88], [0.19, 1.02], [0.205, 1.2], [0.22, 1.33], [0.175, 1.43], [0.09, 1.5]],
  // An A-line from the shoulders to a wide hem at the shin.
  cape: [[0.37, 0.44], [0.36, 0.48], [0.29, 0.72], [0.235, 1.0], [0.225, 1.22], [0.23, 1.34], [0.17, 1.43], [0.09, 1.5]],
};

/** The far figure's coat in `cut`, with a stand-up collar; `lo` is the phone's cut. */
export function farCoat(cut: CoatCut, lo = false): THREE.BufferGeometry[] {
  const prev = segs;
  segs = lo ? { cyl: 5, sw: 6, sh: 4 } : { cyl: 8, sw: 10, sh: 8 };
  try {
    const body = new THREE.LatheGeometry(CUT_PROFILE[cut].map(([r, y]) => new THREE.Vector2(r, y)), lo ? 7 : 10);
    body.scale(0.74, 1, 1.12);
    return [body, limb(new THREE.Vector3(-0.02, 1.44, 0), new THREE.Vector3(-0.02, 1.55, 0), 0.095, 0.09)];
  } finally {
    segs = prev;
  }
}

/** The far figure's head, neck and face (skin), and its face's darks; no arms, legs or coat. */
export function farHead(lo = false) {
  const prev = segs;
  segs = lo ? { cyl: 5, sw: 6, sh: 4 } : { cyl: 6, sw: 9, sh: 7 };
  try {
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const skin = [limb(v(0, 1.48, 0), v(0.01, 1.6, 0), 0.05), ball(v(0.02, 1.68, 0), 0.105, 1, 1.15, 0.9), boxAt(0.125, 1.665, 0, 0.04, 0.05, 0.026, 0.3)];
    const dark: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) dark.push(boxAt(0.118, 1.715, s * 0.04, 0.02, 0.014, 0.045, -0.15), boxAt(0.12, 1.69, s * 0.038, 0.012, 0.014, 0.03));
    dark.push(boxAt(0.112, 1.625, 0, 0.012, 0.008, 0.05));
    return { skin, dark };
  } finally {
    segs = prev;
  }
}

/**
 * One limb, hanging from its joint at the origin to y = -1 (scaled per instance to an arm or a leg), with its end
 * (a shoe or a gloved hand) stretched forward along +x. Legs and arms share it, so the whole street's limbs are one
 * instanced draw: four instances a person.
 */
export function limbParts(lo = false): THREE.BufferGeometry[] {
  const n = lo ? 5 : 6;
  const shaft = new THREE.CylinderGeometry(0.85, 1, 0.94, n, 1, true);
  shaft.translate(0, -0.47, 0);
  const end = new THREE.SphereGeometry(1, lo ? 5 : 6, lo ? 3 : 4);
  // In the unit frame the instance's (r, len, r) scale would stretch a round end into a post: keep it a flat shoe.
  end.scale(1.7, 0.075, 1).translate(0.5, -0.96, 0);
  return [shaft, end];
}

/** Where a far figure's limbs hang from (its own frame), their length and thickness: legs at the hips, arms at the shoulders. */
export const LIMBS = {
  leg: { y: 0.64, z: 0.1, len: 0.6, r: 0.064 },
  arm: { y: 1.38, z: 0.215, len: 0.56, r: 0.056 },
} as const;
