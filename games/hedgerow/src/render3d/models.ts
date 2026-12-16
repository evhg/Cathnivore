// Procedural low-poly models for Hedgerow's 3D battlefield. 1 world unit = 1 cell; y is up. Every builder
// returns a Group whose userData names the parts the renderer animates: `turret` (turns to its target: its
// local +Z is the facing), `sails` (spins about its local Z; also the child named "sails"), `barrel` (the
// cannon's barrel, for recoil), `bees` (orbit), `ducks` (paddle), `arm` (throws), `light` (blinks), `flag`
// (flutters), `shield` (an enemy's breakable shell; also the child named "shield").
//
// Static detail is merged per material at the end of every builder (`bake`), so a richly detailed tower is
// still only a handful of draw calls; anything the renderer animates is left as its own object.

import { ROLE_BASE, towerRole, type TowerRole } from "../towerRole";
import { TIER_SCALE } from "../sprites";
import { underUmbrella, wornOutfit } from "../wardrobe";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { EnemyKind, LandmarkKind, MegaId, TowerKind } from "../engine";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { bubble, C, chrome, duskLamps, glass, gloss, glow, matte, metal, plastic, shoreFade, shoreFoam } from "./palette";

type M = THREE.Material;

// Primitive geometries are shared by every model that uses the same size.
const geoCache = new Map<string, THREE.BufferGeometry>();
function geo<T extends THREE.BufferGeometry>(k: string, make: () => T): T {
  let g = geoCache.get(k) as T | undefined;
  if (!g) {
    g = make();
    geoCache.set(k, g);
  }
  return g;
}

function mesh(g: THREE.BufferGeometry, mat: M, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const boxGeo = (w: number, h: number, d: number) => geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
/** A box standing on y. */
const box = (w: number, h: number, d: number, mat: M, x = 0, y = 0, z = 0) => mesh(boxGeo(w, h, d), mat, x, y + h / 2, z);
/** Plan item 539: a box with rounded edges standing on y, so a van's body catches a highlight along each edge
 * instead of reading as a flat-shaded block from the field camera. */
const rbox = (w: number, h: number, d: number, r: number, mat: M, x = 0, y = 0, z = 0) =>
  mesh(geo(`rbox${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r)), mat, x, y + h / 2, z);
/** Plan item 269: pale shallows fading in from all four edges of a w x d sheet of water whose top is at y. */
let shoreMat: THREE.MeshStandardMaterial | null = null;
/** Plan item 429: a pool of w by d as a flat rounded shape whose edge wanders (24 segments a corner, the long edges
 *  meandering), grown by `grow`, at height `y`: a set piece's water or its mud rim. */
function softPool(w: number, d: number, color: string, grow: number, y: number): THREE.Mesh {
  const hw = w / 2 + grow;
  const hd = d / 2 + grow;
  const r = Math.min(hw, hd) * 0.45;
  const pts: THREE.Vector2[] = [];
  const corners: Array<[number, number, number]> = [
    [hw - r, hd - r, 0],
    [-hw + r, hd - r, Math.PI / 2],
    [-hw + r, -hd + r, Math.PI],
    [hw - r, -hd + r, (3 * Math.PI) / 2],
  ];
  for (const [cx, cz, a0] of corners) for (let k = 0; k <= 24; k++) {
    const a = a0 + (k / 24) * (Math.PI / 2);
    pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cz + Math.sin(a) * r));
  }
  // Densify the straight runs between the corners and let the edge wander along its normal.
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    const steps = Math.max(1, Math.ceil(a.distanceTo(b) / 0.1));
    for (let k = 0; k < steps; k++) {
      const p = a.clone().lerp(b, k / steps);
      const len = Math.hypot(p.x, p.y) || 1;
      const wob = 0.035 * Math.sin(p.x * 7.3 + p.y * 3.1) + 0.02 * Math.sin(p.y * 9.7 - p.x * 2.3);
      out.push(new THREE.Vector2(p.x + (p.x / len) * wob, p.y + (p.y / len) * wob));
    }
  }
  const geo = new THREE.ShapeGeometry(new THREE.Shape(out)).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, matte(color, color === "#2f6f86" ? 0.3 : 0.95));
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

function shallowsRim(w: number, d: number, y: number): THREE.Group {
  shoreMat ??= new THREE.MeshStandardMaterial({ map: shoreFoam(), alphaMap: shoreFade(), opacity: 0.85, transparent: true, roughness: 0.5, depthWrite: false });
  const g = new THREE.Group();
  const sw = Math.min(0.3, w / 2, d / 2);
  for (const [len, turn, x, z] of [
    [w, 0, 0, -d / 2 + sw / 2],
    [w, Math.PI, 0, d / 2 - sw / 2],
    [d, Math.PI / 2, -w / 2 + sw / 2, 0],
    [d, -Math.PI / 2, w / 2 - sw / 2, 0],
  ] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, sw).rotateX(-Math.PI / 2).rotateY(turn), shoreMat);
    m.position.set(x, y + 0.004, z);
    m.renderOrder = 2;
    g.add(m);
  }
  return g;
}
/** A box centred on y (for slabs that get rotated). */
const bx = (w: number, h: number, d: number, mat: M, x = 0, y = 0, z = 0) => mesh(boxGeo(w, h, d), mat, x, y, z);
const cyl = (rt: number, rb: number, h: number, mat: M, x = 0, y = 0, z = 0, seg = 10) =>
  mesh(geo(`cyl${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat, x, y + h / 2, z);
const ball = (r: number, mat: M, x = 0, y = 0, z = 0, detail = 1) =>
  mesh(geo(`ico${r},${detail}`, () => new THREE.IcosahedronGeometry(r, detail)), mat, x, y, z);
const cone = (r: number, h: number, mat: M, x = 0, y = 0, z = 0, seg = 8) =>
  mesh(geo(`cone${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg)), mat, x, y + h / 2, z);
/** A torus in the XY plane (its axis is Z). */
const torus = (r: number, tube: number, mat: M, x = 0, y = 0, z = 0, tubular = 16, radial = 4, arc = Math.PI * 2) =>
  mesh(geo(`tor${r},${tube},${tubular},${radial},${arc}`, () => new THREE.TorusGeometry(r, tube, radial, tubular, arc)), mat, x, y, z);
/** A flat ring lying on the ground plane at height y. */
function ring(r: number, tube: number, mat: M, x = 0, y = 0, z = 0, tubular = 16): THREE.Mesh {
  const t = torus(r, tube, mat, x, y, z, tubular);
  t.rotation.x = Math.PI / 2;
  return t;
}
/** A disc facing +Z (clock faces, logos, portholes). */
function disc(r: number, depth: number, mat: M, x = 0, y = 0, z = 0, seg = 12): THREE.Mesh {
  const d = mesh(geo(`cyl${r},${r},${depth},${seg}`, () => new THREE.CylinderGeometry(r, r, depth, seg)), mat, x, y, z);
  d.rotation.x = Math.PI / 2;
  return d;
}

function group(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  for (const c of children) g.add(c);
  return g;
}
function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}
/** Plan item 647: Hollowell's livery (panels and marks) lies flush on a body that already casts its shadow: these
 * parts cast none, so their merged meshes skip the shadow pass (level 34 had gained about 80 draw calls). */
function livery<T extends THREE.Object3D>(o: T): T {
  o.castShadow = false;
  return o;
}
function rot<T extends THREE.Object3D>(o: T, x: number, y = 0, z = 0): T {
  o.rotation.set(x, y, z);
  return o;
}
function scaled<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.scale.set(x, y, z);
  return o;
}

/** userData keys whose object moves as one rigid piece (its own static detail can be merged inside it). */
const RIGID = new Set(["turret", "sails", "barrel", "shield", "tractor", "arm", "flag", "inner"]);

/**
 * Merge static meshes into one mesh per material. Objects named in `root.userData` (and named objects such as
 * "sails"/"shield") are left in place so the renderer can move them; rigid ones are merged inside themselves.
 */
function bake(root: THREE.Object3D): void {
  const keep = new Set<THREE.Object3D>();
  const rigid: THREE.Object3D[] = [];
  const collect = (o: THREE.Object3D) => {
    for (const [k, v] of Object.entries(o.userData)) {
      if (v instanceof THREE.Object3D) {
        keep.add(v);
        if (RIGID.has(k)) rigid.push(v);
      } else if (Array.isArray(v)) for (const x of v) if (x instanceof THREE.Object3D) keep.add(x);
    }
  };
  root.traverse((o) => {
    collect(o);
    if (o.name && o !== root) {
      keep.add(o);
      rigid.push(o);
    }
  });
  root.updateMatrixWorld(true);
  mergeUnder(root, keep);
  for (const r of new Set(rigid)) if (r !== root) mergeUnder(r, keep);
}

function mergeUnder(root: THREE.Object3D, keep: Set<THREE.Object3D>): void {
  const inv = root.matrixWorld.clone().invert();
  const byMat = new Map<M, THREE.Mesh[]>();
  const walk = (o: THREE.Object3D): void => {
    if (keep.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !Array.isArray(m.material)) {
      const list = byMat.get(m.material) ?? [];
      list.push(m);
      byMat.set(m.material, list);
    }
    for (const c of o.children) walk(c);
  };
  for (const c of root.children) walk(c);
  const rel = new THREE.Matrix4();
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const parts: THREE.BufferGeometry[] = [];
    for (const m of list) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      // Plan item 310: a vertex-coloured material keeps its colours (her hair cap's shine band was dropped here).
      const keepColor = (mat as THREE.Material & { vertexColors?: boolean }).vertexColors && list.every((x) => !!x.geometry.attributes.color);
      for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal" && name !== "uv" && !(keepColor && name === "color")) g.deleteAttribute(name);
      if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2));
      g.clearGroups();
      g.morphAttributes = {};
      rel.multiplyMatrices(inv, m.matrixWorld);
      g.applyMatrix4(rel);
      parts.push(g);
    }
    const merged = mergeGeometries(parts);
    for (const p of parts) p.dispose();
    if (!merged) continue;
    const out = new THREE.Mesh(merged, mat);
    out.castShadow = list.some((m) => m.castShadow);
    out.receiveShadow = list.some((m) => m.receiveShadow);
    for (const m of list) m.removeFromParent();
    root.add(out);
  }
}

// ---- shared props ----

const iron = () => metal("#3b3f44", 0.55);

/** A hanging/standing lantern: iron cap and base around a warm glowing pane. */
function lantern(x: number, y: number, z: number, color = "#ffd27a", s = 1): THREE.Group {
  const g = group(
    box(0.05 * s, 0.012 * s, 0.05 * s, iron(), 0, 0, 0),
    box(0.036 * s, 0.05 * s, 0.036 * s, glow(color, 1.8), 0, 0.012 * s, 0),
    cone(0.034 * s, 0.025 * s, iron(), 0, 0.062 * s, 0, 4),
  );
  return at(g, x, y, z);
}
/** A lamp on a post. */
function lampPost(x: number, z: number, h = 0.32, color = "#ffd98a"): THREE.Group {
  return group(cyl(0.012, 0.016, h, iron(), x, 0, z, 6), lantern(x, h, z, color));
}
/** A pennant on a pole; the flag is returned in `.userData.flag` so callers can hand it to the renderer. */
function pennant(color: string, x: number, y: number, z: number, h = 0.3, w = 0.12): THREE.Group {
  // The flag hangs from a pivot on the pole, so turning it about Y flutters it from the pole.
  const flag = at(group(box(w, w * 0.6, 0.006, matte(color, 0.8), w / 2 + 0.008, 0, 0)), 0, h - w * 0.6, 0);
  const g = group(cyl(0.008, 0.008, h, matte(C.woodDark), 0, 0, 0, 5), ball(0.016, metal(C.gold, 0.3), 0, h + 0.01, 0, 0), flag);
  g.userData.flag = flag;
  return at(g, x, y, z);
}
const BUNTING = ["#c4433a", "#f2c94c", "#3f6fb5", "#f4ede1", "#5f8f3f"];
/** A string of triangular flags along X from x0 to x1 at height y, sagging in the middle. */
function bunting(x0: number, x1: number, y: number, z: number, n = 7, sag = 0.04): THREE.Group {
  const g = new THREE.Group();
  const len = x1 - x0;
  g.add(bx(len, 0.005, 0.005, matte(C.ink), x0 + len / 2, y - sag * 0.6, z));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const fy = y - Math.sin(t * Math.PI) * sag;
    const f = scaled(rot(cone(0.025, 0.05, matte(BUNTING[i % BUNTING.length]!, 0.8), 0, 0, 0, 3), Math.PI), 1, 1, 0.25);
    f.position.set(x0 + t * len, fy - 0.025, z);
    g.add(f);
  }
  return g;
}
/** A wooden crate; `fill` puts produce on top. */
function crate(x: number, z: number, s = 0.1, fill?: string, ry = 0): THREE.Group {
  const g = group(box(s, s * 0.8, s, matte(C.wood)), box(s * 1.02, s * 0.12, s * 1.02, matte(C.woodDark), 0, s * 0.62, 0), box(s * 1.02, s * 0.12, s * 1.02, matte(C.woodDark), 0, s * 0.08, 0));
  if (fill) for (let i = 0; i < 3; i++) g.add(ball(s * 0.22, matte(fill, 0.6), (i - 1) * s * 0.3, s * 0.82, (i % 2) * s * 0.15 - s * 0.07, 0));
  g.rotation.y = ry;
  return at(g, x, 0, z);
}
/** A tied burlap sack. */
function sack(x: number, z: number, s = 1, color = "#b89a6a", lean = 0): THREE.Group {
  const g = group(
    scaled(ball(0.07, matte(color, 0.95), 0, 0.075, 0, 1), 1, 1.15, 0.85),
    cone(0.03, 0.05, matte(color, 0.95), 0, 0.15, 0, 5),
    cyl(0.022, 0.022, 0.012, matte(C.strawDark), 0, 0.15, 0, 6),
  );
  g.scale.setScalar(s);
  g.rotation.z = lean;
  return at(g, x, 0, z);
}
/** A round hay bale lying on its side, axis along Z (rotate the group to turn it). */
function hayBale(x: number, z: number, r = 0.08, ry = 0): THREE.Group {
  const b = rot(cyl(r, r, r * 1.6, matte(C.straw), 0, -r * 0.8, 0, 10), Math.PI / 2);
  const g = group(b, rot(cyl(r * 1.01, r * 1.01, 0.012, matte(C.strawDark), 0, -0.006, 0, 10), Math.PI / 2));
  g.children.forEach((c) => (c.position.y += r));
  g.rotation.y = ry;
  return at(g, x, 0, z);
}
/** A window box of flowers, on the face at z. */
function flowerBox(x: number, y: number, z: number, w = 0.12): THREE.Group {
  const g = group(box(w, 0.03, 0.035, matte(C.woodDark), 0, 0, 0));
  const cols = ["#e8748b", "#f2c94c", "#f4ede1", "#c46ad9"];
  for (let i = 0; i < 4; i++) g.add(ball(0.014, matte(cols[i % 4]!, 0.7), -w / 2 + 0.015 + (i * (w - 0.03)) / 3, 0.036, 0, 0));
  g.add(box(w * 0.95, 0.012, 0.03, matte(C.leaf), 0, 0.03, 0));
  return at(g, x, y, z);
}
/** A little bunch of flowers on stems. */
function flower(x: number, z: number, color: string, h = 0.08): THREE.Group {
  return group(cyl(0.004, 0.004, h, matte(C.leafDark), x, 0, z, 4), ball(0.018, matte(color, 0.7), x, h, z, 0));
}
/** A bulrush clump. */
function reeds(x: number, z: number, n = 3, h = 0.22): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const ox = Math.cos(a) * 0.025;
    const oz = Math.sin(a) * 0.025;
    const hh = h * (0.8 + (i % 3) * 0.12);
    const stalk = cyl(0.004, 0.005, hh, matte(C.leafLight), ox, 0, oz, 4);
    stalk.rotation.z = (i - 1) * 0.12;
    g.add(stalk, cyl(0.011, 0.011, 0.05, matte("#6a4628"), ox - (i - 1) * 0.012 * hh * 5, hh - 0.03, oz, 6));
  }
  return at(g, x, 0, z);
}
/** A lily pad, with a flower on some. */
function lily(x: number, y: number, z: number, r = 0.06, bloom = false): THREE.Group {
  const g = group(cyl(r, r, 0.008, matte(C.leafLight), 0, 0, 0, 8));
  if (bloom) g.add(cone(0.02, 0.025, matte("#f2a8c0", 0.6), 0, 0.008, 0, 5));
  return at(g, x, y, z);
}
/** A hip roof over a w x d rectangle: two pitched slabs, gable triangles and a ridge beam. */
function pitchedRoof(w: number, d: number, rise: number, mat: M, y: number, gableMat?: M, ridgeMat?: M): THREE.Group {
  const g = new THREE.Group();
  const half = d / 2 + 0.03;
  const len = Math.hypot(half, rise) + 0.02;
  const a = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    const slab = bx(w + 0.06, 0.035, len, mat, 0, y + rise / 2, (side * half) / 2);
    slab.rotation.x = side * a;
    g.add(slab);
  }
  const tri = new THREE.Shape();
  tri.moveTo(-d / 2, 0);
  tri.lineTo(0, rise);
  tri.lineTo(d / 2, 0);
  tri.lineTo(-d / 2, 0);
  const gab = mesh(new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false }), gableMat ?? mat, -w / 2, y, 0);
  gab.rotation.y = Math.PI / 2;
  g.add(gab);
  const ridge = rot(cyl(0.02, 0.02, w + 0.1, ridgeMat ?? matte(C.woodDark), 0, -(w + 0.1) / 2, 0, 6), 0, 0, Math.PI / 2);
  ridge.position.set(0, y + rise + 0.012, 0);
  g.add(ridge);
  return g;
}
/** A triangular pediment facing +Z, from z0 back to z0-depth. */
function pediment(w: number, rise: number, depth: number, mat: M, y: number, z0: number): THREE.Mesh {
  const ped = new THREE.Shape();
  ped.moveTo(-w / 2, 0);
  ped.lineTo(0, rise);
  ped.lineTo(w / 2, 0);
  ped.lineTo(-w / 2, 0);
  return mesh(new THREE.ExtrudeGeometry(ped, { depth, bevelEnabled: false }), mat, 0, y, z0 - depth);
}
/** A wooden cart wheel in the YZ plane (axle along X): rim, spokes, hub. */
function cartWheel(r: number, x: number, y: number, z: number, wood = C.wood): THREE.Group {
  const g = new THREE.Group();
  g.add(rot(torus(r, r * 0.12, matte(wood), 0, 0, 0, 14, 4), 0, Math.PI / 2));
  for (let i = 0; i < 3; i++) g.add(rot(bx(0.014, r * 1.9, 0.016, matte(wood), 0, 0, 0), (i * Math.PI) / 3));
  g.add(rot(cyl(r * 0.22, r * 0.22, 0.05, iron(), 0, -0.025, 0, 8), 0, 0, Math.PI / 2));
  return at(g, x, y, z);
}
/** A straw-skep beehive (lathe of coils). */
function skep(r: number, h: number, straw: M, y = 0, x = 0, z = 0): THREE.Group {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push(new THREE.Vector2(r * Math.sin(Math.acos(t * 0.95)) + r * 0.06 * Math.sin(t * 40), t * h));
  }
  const g = group(mesh(geo(`skep${r},${h}`, () => new THREE.LatheGeometry(pts, 14)), straw, 0, 0, 0));
  const band = matte(C.strawDark);
  for (const t of [0.25, 0.5, 0.75]) g.add(ring(r * Math.sin(Math.acos(t * 0.95)) + r * 0.02, r * 0.045, band, 0, t * h, 0, 14));
  g.add(cone(r * 0.22, h * 0.14, band, 0, h * 0.92, 0, 7));
  g.add(cyl(r * 0.17, r * 0.17, 0.02, matte(C.ink), 0, h * 0.12, r * 0.9, 8));
  return at(g, x, y, z);
}
/** A cheerful straw-filled figure (scarecrow crew); faces +Z. */
function strawman(coat: string, hat = C.straw, s = 1): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.02, 0.02, 0.2, matte(C.wood), 0, 0, 0, 5));
  g.add(box(0.16, 0.18, 0.11, matte(coat), 0, 0.16, 0));
  g.add(cone(0.06, 0.06, matte(C.straw), 0, 0.12, 0, 6));
  g.add(box(0.36, 0.04, 0.04, matte(C.wood), 0, 0.29, 0));
  for (const sd of [-1, 1]) g.add(rot(cone(0.022, 0.05, matte(C.straw), sd * 0.2, 0.285, 0, 5), 0, 0, -sd * Math.PI / 2));
  g.add(ball(0.075, matte("#e6cf9a"), 0, 0.42, 0, 1));
  g.add(ball(0.012, matte(C.ink), -0.025, 0.435, 0.068, 0), ball(0.012, matte(C.ink), 0.025, 0.435, 0.068, 0));
  g.add(cyl(0.12, 0.12, 0.015, matte(hat), 0, 0.47, 0, 12), cone(0.065, 0.1, matte(hat), 0, 0.48, 0, 8));
  g.scale.setScalar(s);
  return g;
}

const TIER_RING = ["#8a5a35", "#b9c0c8", "#d4ae58"];
const SPEC_RING = ["#e0503a", "#3f8fe0"];

/** Plan item 469: the plinth's top is a trodden mid stone, not the pale wall stone: a near-white disc was the brightest
 * thing on a plot and on a phone the tower read as a hat on a plate. */
const PLINTH_TOP = "#a3967d";

/** The plinth every tower stands on; its rim shows the tier (wood, silver, gold) or the specialisation (glowing). */
/** Plan item 515: the plinth's top in its tower's role colour, so a built tower says what it does from across the
 * field. Plan item 926: the same roles and colours as the 2D field (`towerRole.ts`: red shoots, blue slows, purple
 * hits an area, gold earns), the plinth's side in the role's dark rim and its top in the lit tone. */
function plinth(tier: number, spec: 0 | 1 | null, role?: TowerRole): THREE.Group {
  const g = group(
    cyl(0.4, 0.44, 0.08, matte(role ? ROLE_BASE[role].rim : C.stoneDark, 0.95), 0, 0, 0, 12),
    cyl(0.37, 0.4, 0.012, matte(role ? ROLE_BASE[role].top : PLINTH_TOP, 0.95), 0, 0.075, 0, 12),
  );
  // Named, so bake() merges it on its own: the renderer lays it first when the tower is built.
  g.name = "plinth";
  const rim =
    tier === 4 && spec !== null ? glow(SPEC_RING[spec]!, 1.6) : tier >= 2 ? metal(TIER_RING[tier - 1]!, 0.3) : matte(TIER_RING[0]!);
  g.add(ring(0.42, 0.03, rim, 0, 0.08, 0, 24));
  // Studs round the rim from silver up.
  if (tier >= 2)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      g.add(ball(0.018, rim, Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42, 0));
    }
  return g;
}

/** Path colours (A, B, C), as the sheet and the 2D pips show them. */
const PATH_RING = ["#e0503a", "#3f8fe0", "#5fb04a"];

/** Which old specialisation body a path tower's tier 3 wears, if any (sprites.ts does the same in 2D). */
function pathSpecLook(kind: TowerKind, path: readonly number[]): 0 | 1 | null {
  const top = path.findIndex((n) => n >= 3);
  if (top < 0) return null;
  const map: Partial<Record<TowerKind, Array<0 | 1 | null>>> = {
    scarecrow: [1, null, null],
    hedgerow: [0, 1, null],
    beehive: [0, 1, null],
    cannon: [0, 1, null],
    mast: [0, null, 1],
  };
  return map[kind]?.[top] ?? null;
}

/** A heap of cut thorn on the lane (a Blackthorn hedge's pile). */
/** A red barn on a plot (H12): walls, a pitched roof and a pale door. */
export function buildBarn(seed = 0): THREE.Group {
  // Plan item 81: boards, not a flat box: battens down each long wall, gable ends under the roof, a white-trimmed
  // door with its cross brace, a hayloft hatch and a ridge cap.
  const wall = matte("#a8402f");
  const batten = matte("#83301f");
  const trim = matte("#efe6d2");
  const roof = matte("#4a4540");
  const g = group(box(0.62, 0.34, 0.5, wall, 0, 0, 0));
  for (const z of [-0.252, 0.252]) for (let x = -0.27; x <= 0.271; x += 0.06) g.add(box(0.014, 0.34, 0.006, batten, x, 0, z));
  const gable = new THREE.Shape([new THREE.Vector2(-0.25, 0), new THREE.Vector2(0, 0.2), new THREE.Vector2(0.25, 0)]);
  const gables = mesh(geo("barnGable", () => new THREE.ExtrudeGeometry(gable, { depth: 0.62, bevelEnabled: false })), wall, -0.31, 0.34, 0);
  gables.rotation.y = Math.PI / 2;
  g.add(gables);
  // The door on the near long wall: a darker leaf, a white frame and the brace across it.
  g.add(box(0.2, 0.22, 0.008, batten, 0, 0, 0.258));
  for (const x of [-0.1, 0.1]) g.add(box(0.016, 0.22, 0.012, trim, x, 0, 0.262));
  g.add(box(0.216, 0.016, 0.012, trim, 0, 0.212, 0.262), box(0.216, 0.016, 0.012, trim, 0, 0.105, 0.262));
  for (const sd of [-1, 1]) {
    const brace = bx(0.012, 0.13, 0.01, trim, 0, 0.16, 0.264);
    brace.rotation.z = sd * 0.75;
    g.add(brace);
  }
  g.add(box(0.09, 0.07, 0.008, matte("#3a2a22"), 0, 0.25, 0.258));
  g.add(box(0.106, 0.012, 0.012, trim, 0, 0.32, 0.262), box(0.106, 0.012, 0.012, trim, 0, 0.245, 0.262));
  const r = rot(box(0.7, 0.04, 0.34, roof, 0, 0, 0), 0.62, 0, 0);
  r.position.set(0, 0.44, 0.1);
  const r2 = rot(box(0.7, 0.04, 0.34, roof, 0, 0, 0), -0.62, 0, 0);
  r2.position.set(0, 0.44, -0.1);
  g.add(r, r2, box(0.72, 0.03, 0.05, matte("#2f2c29"), 0, 0.535, 0));
  // Plan item 360 (as item 345 in 2D): the barn stands at the back of its own farmyard: packed earth over the whole
  // cell, a post-and-rail fence along its front and one side, and a round bale by the gate.
  g.scale.setScalar(0.84);
  g.position.z = -0.13;
  const yard = new THREE.Group();
  yard.add(g);
  const earth = matte("#a8895c");
  const rail = matte("#7a5a3a");
  // The yard's flat earth and ruts take shadows but cast none (a flat slab's shadow is never seen, and each caster
  // is one more draw in the shadow pass: item 360 keeps P's draw calls at item 215's count).
  const flat: THREE.Object3D[] = [box(0.94, 0.012, 0.94, earth, 0, -0.006, 0)];
  for (const z of [0.22, 0.33]) flat.push(box(0.82, 0.004, 0.035, matte("#8d7048"), 0, 0.006, z));
  yard.add(...flat);
  const side = seed % 2 ? -1 : 1;
  for (let i = 0; i <= 4; i++) {
    yard.add(box(0.03, 0.13, 0.03, rail, -0.44 + i * 0.22, 0, 0.44));
    if (i > 0) yard.add(box(0.03, 0.13, 0.03, rail, side * 0.44, 0, 0.44 - i * 0.22));
  }
  for (const y of [0.05, 0.1]) {
    yard.add(box(0.9, 0.016, 0.016, rail, 0, y, 0.44));
    yard.add(box(0.016, 0.016, 0.9, rail, side * 0.44, y, 0));
  }
  const bale = cyl(0.075, 0.075, 0.11, matte("#e0bd68"), -side * 0.3, 0.02, 0.28, 12);
  bale.rotation.z = Math.PI / 2;
  yard.add(bale);
  yard.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = !flat.includes(o);
  });
  bake(yard);
  return yard;
}

/** A fallen oak across a plot (H12): a long trunk with a split stump end and a tangle of leafy boughs. */
export function buildOak(): THREE.Group {
  // Plan item 81: the critique took the dark trunk for a cannon barrel ("bare logs"). A warm, grooved bark, a
  // pale sawn end with its rings, and a full two-tone crown lying across the plot read as a fallen tree.
  const bark = matte("#7a5839");
  const groove = matte("#4e3722");
  const leaf = matte("#4f7d34");
  const leafLight = matte("#6f9a43");
  const trunk = rot(cyl(0.1, 0.13, 0.6, bark, 0.1, 0.12, 0, 10), 0, 0, Math.PI / 2);
  const cut = rot(disc(0.14, 0.02, matte("#d9b783"), 0.4, 0.12, 0, 12), 0, 0, Math.PI / 2);
  const ring = rot(disc(0.075, 0.022, matte("#b48a57"), 0.401, 0.12, 0, 10), 0, 0, Math.PI / 2);
  const g = group(trunk, cut, ring);
  for (const x of [0.02, 0.17, 0.3]) g.add(rot(torus(0.117 + (x - 0.1) * 0.05, 0.008, groove, x, 0.12, 0, 10), 0, Math.PI / 2, 0));
  for (let i = 0; i < 6; i++) {
    const x = -0.4 + (i % 3) * 0.12;
    g.add(ball(0.14 + (i % 3) * 0.03, i % 2 ? leafLight : leaf, x, 0.15 + (i > 2 ? 0.1 : 0), ((i * 7) % 5 - 2) * 0.06, 1));
  }
  g.add(rot(cyl(0.025, 0.045, 0.3, bark, -0.15, 0.2, 0.1, 6), 0.9, 0, 0.3));
  g.add(rot(cyl(0.02, 0.035, 0.22, bark, 0.05, 0.2, -0.08, 6), -0.8, 0, 0.4));
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  bake(g);
  return g;
}

export function buildThornPile(): THREE.Group {
  const g = group(scaled(ball(0.13, matte("#5b4330"), 0, 0.0, 0, 0), 1, 0.4, 1));
  const thorn = matte("#e9e1cf", 0.6);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const c = cone(0.018, 0.12, thorn, Math.cos(a) * 0.08, 0.0, Math.sin(a) * 0.08, 4);
    c.rotation.z = -Math.cos(a) * 0.9;
    c.rotation.x = Math.sin(a) * 0.9;
    g.add(c);
  }
  g.add(cone(0.02, 0.14, thorn, 0, 0.02, 0, 4));
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  bake(g);
  return g;
}

/** Plan item 926: each kind's tier-1 body height (tile units, at scale 1), measured once. */
const TIER_ONE_H = new Map<TowerKind, number>();
const bodyHeight = (body: THREE.Object3D): number => new THREE.Box3().setFromObject(body).max.y - body.position.y;
/**
 * Plan item 926: a tower's tier reads from its height, as in 2D (`TIER_SCALE`: 1, 1.14, 1.3): the body is scaled so it
 * stands that much taller than the same kind's tier 1. The tier models already grow parts of their own (a taller
 * mast, more sails), by 1.1x to 1.6x, so a flat multiplier left a tier-3 Courthouse 1.8x and a Scarecrow 1.1x.
 */
function fitTier(kind: TowerKind, tier: number, body: THREE.Object3D): void {
  const t = Math.min(Math.max(tier, 1), 3);
  const h = bodyHeight(body);
  if (t === 1) {
    if (!TIER_ONE_H.has(kind)) TIER_ONE_H.set(kind, h);
    return;
  }
  if (!TIER_ONE_H.has(kind)) buildTower(kind, 1, null);
  const one = TIER_ONE_H.get(kind);
  if (!one || h <= 0) return;
  body.scale.setScalar(Math.min(1.35, Math.max(0.85, (one * (TIER_SCALE[t - 1] ?? 1)) / h)));
}

export function buildTower(kind: TowerKind, tier: number, specIn: 0 | 1 | null, path?: readonly number[]): THREE.Group {
  const root = new THREE.Group();
  // A path tower (Hedgerow 2 M4): its tier 3 may wear an old specialisation's body; addPathParts adds a part
  // for every tier bought and the tier 3's silhouette.
  const spec = path ? pathSpecLook(kind, path) : specIn;
  root.add(plinth(tier, path ? null : spec, towerRole(kind)));
  const body = new THREE.Group();
  body.position.y = 0.08;
  root.add(body);
  // Plan item 926: the tier's size is set once the body is built (`fitTier`), so every kind's tier 3 stands 1.3x its tier 1.
  const ud = root.userData as Record<string, THREE.Object3D | THREE.Object3D[]>;
  const turret = new THREE.Group();
  ud.turret = turret;
  switch (kind) {
    case "hedgerow": {
      const leaf = spec === 0 ? matte("#2f5a2a") : spec === 1 ? matte("#56743a") : matte(C.leaf);
      const leaf2 = spec === 0 ? matte("#24481f") : matte(C.leafLight);
      const n = 3 + Math.min(tier, 3) + (spec === 1 ? 2 : 0);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = i === 0 ? 0 : 0.2 + (spec === 1 ? 0.06 : 0);
        body.add(ball(0.2 + (i % 2) * 0.04, i % 2 ? leaf : leaf2, Math.cos(a) * r, 0.22 + (i % 3) * 0.05, Math.sin(a) * r, 1));
      }
      // Woody stems at the foot and a crown of smaller leaf clusters.
      for (let i = 0; i < 3; i++) body.add(rot(cyl(0.018, 0.026, 0.14, matte(C.woodDark), Math.cos(i * 2.1) * 0.12, 0, Math.sin(i * 2.1) * 0.12, 5), 0, 0, (i - 1) * 0.3));
      body.add(ball(0.13, leaf2, 0.05, 0.47, -0.04, 1));
      const berry = matte(spec === 1 ? "#5b2a5e" : "#e8748b", 0.6);
      for (let i = 0; i < 4 + tier; i++) {
        const a = i * 2.3;
        body.add(ball(0.035, berry, Math.cos(a) * 0.28, 0.25 + (i % 3) * 0.08, Math.sin(a) * 0.28, 0));
      }
      // Hawthorn blossom from tier 2.
      if (tier >= 2)
        for (let i = 0; i < 6 + tier * 2; i++) {
          const a = i * 1.9;
          const r = 0.1 + (i % 3) * 0.08;
          body.add(ball(0.02, matte("#fbf5ea", 0.6), Math.cos(a) * r, 0.42 - r * 0.35, Math.sin(a) * r, 0));
        }
      // A little stile in front, and a robin on top from tier 3.
      for (const x of [-0.17, 0.17]) body.add(box(0.035, 0.2, 0.035, matte(C.wood), x, 0, 0.37));
      body.add(box(0.38, 0.03, 0.02, matte(C.wood), 0, 0.08, 0.375), box(0.38, 0.03, 0.02, matte(C.wood), 0, 0.15, 0.375));
      if (tier >= 3) {
        const robin = group(ball(0.035, matte("#7a5a3e"), 0, 0, 0, 0), ball(0.024, matte("#d9612b"), 0.012, -0.005, 0.02, 0), cone(0.008, 0.02, matte(C.ink), 0, 0.01, 0.04, 3));
        robin.children[2]!.rotation.x = Math.PI / 2;
        body.add(at(robin, 0.06, 0.62, 0.02));
      }
      if (spec === 0)
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const t = cone(0.025, 0.14, matte("#e9e1cf"), Math.cos(a) * 0.34, 0.2, Math.sin(a) * 0.34, 4);
          t.rotation.z = -Math.cos(a) * 1.2;
          t.rotation.x = Math.sin(a) * 1.2;
          body.add(t);
        }
      break;
    }
    case "scarecrow": {
      body.add(cyl(0.03, 0.035, 0.75, matte(C.wood)));
      // A tuft of grass at the foot, a hay bale and (from tier 2) a pumpkin.
      for (let i = 0; i < 5; i++) body.add(cone(0.03, 0.08, matte(C.leafLight), Math.cos(i * 1.3) * 0.08, 0, Math.sin(i * 1.3) * 0.08, 4));
      body.add(hayBale(0.24, 0.16, 0.07, 0.4));
      if (tier >= 2) body.add(scaled(ball(0.07, matte("#e98a2b"), -0.24, 0.05, 0.18, 1), 1, 0.75, 1), cyl(0.008, 0.01, 0.04, matte(C.leafDark), -0.24, 0.09, 0.18, 4));
      turret.position.y = 0.48;
      body.add(turret);
      const coat = matte(spec === 1 ? "#2f2f3a" : spec === 0 ? "#d9822b" : tier >= 3 ? "#3f6fb5" : "#c4433a");
      turret.add(box(0.3, 0.3, 0.18, coat, 0, -0.18, 0));
      // Straw skirt, a patch, two buttons, a rope belt.
      turret.add(cyl(0.12, 0.17, 0.1, matte(C.straw), 0, -0.26, 0, 7));
      turret.add(box(0.07, 0.07, 0.01, matte(spec === 1 ? "#5a5a6a" : "#e2c06a"), 0.07, -0.12, 0.092));
      turret.add(ball(0.013, matte(C.ink), 0, -0.04, 0.092, 0), ball(0.013, matte(C.ink), 0, -0.1, 0.092, 0));
      turret.add(box(0.31, 0.025, 0.19, matte(C.strawDark), 0, -0.16, 0));
      const arm = new THREE.Group();
      arm.add(box(0.7, 0.05, 0.05, matte(C.wood), 0, -0.02, 0));
      arm.add(box(0.12, 0.08, 0.08, coat, -0.3, -0.04, 0), box(0.12, 0.08, 0.08, coat, 0.3, -0.04, 0));
      for (const sd of [-1, 1]) arm.add(rot(cone(0.035, 0.07, matte(C.straw), sd * 0.38, -0.035, 0, 5), 0, 0, -sd * Math.PI / 2));
      turret.add(arm);
      ud.arm = arm;
      const head = ball(spec === 0 ? 0.15 : 0.12, matte(spec === 0 ? "#e98a2b" : "#e6cf9a"), 0, 0.16, 0, 1);
      turret.add(head);
      // A face, so it reads as a scarecrow from any angle: button eyes, a stitched smile, a straw collar.
      turret.add(ball(0.02, matte(C.ink), -0.045, 0.18, 0.11, 0), ball(0.02, matte(C.ink), 0.045, 0.18, 0.11, 0));
      turret.add(box(0.07, 0.012, 0.01, matte(C.ink), 0, 0.12, 0.112));
      turret.add(cone(0.08, 0.06, matte(C.straw), 0, 0.0, 0, 7));
      const hatMat = matte(spec === 1 ? "#3a3340" : C.straw);
      const brim = cyl(0.2, 0.2, 0.025, hatMat, 0, 0.24, 0, 14);
      turret.add(brim, cone(0.11, 0.16, hatMat, 0, 0.26, 0, 10), cyl(0.112, 0.112, 0.03, matte(spec === 1 ? "#7a1f2a" : "#c4433a"), 0, 0.265, 0, 10));
      if (tier >= 2) turret.add(rot(cone(0.02, 0.08, matte("#f4ede1"), 0.08, 0.3, 0, 4), 0, 0, -0.5));
      if (spec === 1)
        for (const side of [-1, 1]) {
          const crow = group(ball(0.06, matte("#1d1b22"), 0, 0, 0, 0), cone(0.02, 0.06, matte(C.gold), 0.06 * side, 0.01, 0, 4), ball(0.012, glow("#ffd23f", 2), 0.04 * side, 0.03, 0.03, 0));
          crow.position.set(0.32 * side, 0.03, 0);
          turret.add(crow);
        }
      if (tier >= 3) turret.add(box(0.08, 0.04, 0.02, glow("#ffd76a", 0.8), 0, -0.05, 0.1));
      break;
    }
    case "beehive": {
      const straw = matte(spec === 0 ? "#c98a3a" : spec === 1 ? "#e8b13c" : "#d9a649");
      // A plank stand on four legs.
      for (const [x, z] of [
        [-0.2, -0.2],
        [0.2, -0.2],
        [0.2, 0.2],
        [-0.2, 0.2],
      ] as const)
        body.add(box(0.04, 0.08, 0.04, matte(C.woodDark), x, 0, z));
      body.add(box(0.5, 0.04, 0.5, matte(C.wood), 0, 0.06, 0));
      body.add(box(0.52, 0.012, 0.06, matte(C.woodDark), 0, 0.1, 0.22));
      body.add(skep(0.3, 0.55, straw, 0.1));
      if (spec === 0) {
        const crown = new THREE.Group();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          crown.add(cone(0.03, 0.09, metal(C.gold, 0.3), Math.cos(a) * 0.08, 0.68, Math.sin(a) * 0.08, 4));
        }
        crown.add(ring(0.085, 0.015, metal(C.gold, 0.3), 0, 0.68, 0, 12));
        body.add(crown);
      }
      if (spec === 1)
        for (let i = 0; i < 4; i++) {
          const a = i * 1.6;
          body.add(cone(0.035, 0.12, gloss("#f0b429", 0), Math.cos(a) * 0.27, 0.12, Math.sin(a) * 0.27, 6));
        }
      // Wildflowers round the stand; a honey jar from tier 2; a smoker from tier 3.
      const fcol = ["#c46ad9", "#f2c94c", "#f4ede1", "#e8748b", "#7fa0e8"];
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.3;
        body.add(flower(Math.cos(a) * 0.37, Math.sin(a) * 0.37, fcol[i % fcol.length]!, 0.07 + (i % 2) * 0.04));
      }
      if (tier >= 2) body.add(cyl(0.035, 0.035, 0.06, glow("#f2a516", 0.6), 0.19, 0.1, 0.19, 8), cyl(0.038, 0.038, 0.012, matte("#e8d9b8"), 0.19, 0.16, 0.19, 8));
      if (tier >= 3) body.add(cyl(0.03, 0.03, 0.08, metal("#9aa0a6"), -0.19, 0.1, 0.19, 8), cone(0.03, 0.04, metal("#9aa0a6"), -0.19, 0.18, 0.19, 8));
      // Bees: little glowing dots that orbit (animated by the renderer).
      const bees = new THREE.Group();
      for (let i = 0; i < 3 + Math.min(tier, 3); i++) bees.add(ball(0.025, glow("#ffd23f", 1.2), 0, 0, 0, 0));
      bees.position.y = 0.44;
      body.add(bees);
      ud.bees = bees;
      break;
    }
    case "stall": {
      body.add(box(0.62, 0.26, 0.36, matte(C.wood)));
      // Plank lines and a lighter counter top.
      for (const y of [0.08, 0.17]) body.add(box(0.63, 0.012, 0.005, matte(C.woodDark), 0, y, 0.181));
      body.add(box(0.66, 0.025, 0.4, matte("#a87448"), 0, 0.26, 0));
      const goods = spec === 1 ? ["#e8c27a", "#e8c27a", "#e8c27a"] : ["#d4544a", "#f2c94c", "#5f8f3f", "#e98a2b"];
      goods.forEach((g, i) => body.add(ball(0.055, matte(g, 0.5), -0.21 + i * (0.42 / (goods.length - 1)), 0.33, 0.06, 0)));
      // Back posts, front posts.
      for (const x of [-0.29, 0.29]) body.add(box(0.03, 0.62, 0.03, matte(C.wood), x, 0, -0.15));
      for (const x of [-0.29, 0.29]) body.add(box(0.025, 0.52, 0.025, matte(C.wood), x, 0, 0.17));
      const awn = spec === 0 ? "#3f6fb5" : spec === 1 ? "#e98a2b" : "#c4433a";
      for (let i = 0; i < 5; i++) {
        const strip = box(0.14, 0.03, 0.46, matte(i % 2 ? C.cream : awn), -0.28 + i * 0.14, 0.6, 0.02);
        strip.rotation.x = 0.35;
        body.add(strip);
        // Scalloped valance along the front edge.
        body.add(box(0.13, 0.05, 0.008, matte(i % 2 ? awn : C.cream), -0.28 + i * 0.14, 0.49, 0.24));
      }
      body.add(cyl(0.05, 0.05, 0.015, metal(C.gold, 0.25), 0.2, 0.275, 0.12, 12));
      // Crates of produce in front and a chalkboard.
      body.add(crate(-0.18, 0.27, 0.1, "#d4544a", 0.1), crate(0.02, 0.28, 0.09, "#5f8f3f", -0.15));
      const board = group(box(0.1, 0.14, 0.012, matte("#2b2b2b")), box(0.08, 0.004, 0.004, matte("#f4ede1"), 0, 0.09, 0.008), box(0.05, 0.004, 0.004, matte("#f4ede1"), 0, 0.06, 0.008));
      board.rotation.x = -0.2;
      body.add(at(board, 0.25, 0, 0.29));
      if (tier >= 2) body.add(lantern(0, 0.42, 0.17));
      if (tier >= 3) {
        const p = pennant(awn, 0.29, 0.62, -0.15, 0.18, 0.1);
        body.add(p);
        ud.flag = p.userData.flag as THREE.Object3D;
      }
      break;
    }
    case "pond": {
      const wide = spec === 1 ? 1.25 : 1;
      body.add(cyl(0.4 * wide, 0.42 * wide, 0.05, matte(C.stoneDark), 0, 0, 0, 16));
      const water = mesh(new THREE.CylinderGeometry(0.34 * wide, 0.34 * wide, 0.02, 20), gloss(spec === 1 ? "#5f8f7a" : C.water, 0.1), 0, 0.05, 0);
      body.add(water);
      ud.water = water;
      // Edging stones, reeds, lily pads.
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        const s = mesh(geo("rock05", () => new THREE.DodecahedronGeometry(0.05, 0)), matte(i % 2 ? C.stone : "#b3aa97", 0.95), Math.cos(a) * 0.37 * wide, 0.06, Math.sin(a) * 0.37 * wide);
        s.scale.set(1, 0.6, 1);
        s.rotation.y = i;
        body.add(s);
      }
      body.add(reeds(-0.27 * wide, -0.16 * wide, 4), reeds(0.24 * wide, -0.24 * wide, 3, 0.18));
      body.add(lily(-0.12, 0.062, 0.18, 0.06, true), lily(0.16, 0.062, 0.1, 0.05));
      const ducks = new THREE.Group();
      const n = spec === 0 ? 2 : Math.min(tier, 3);
      for (let i = 0; i < n; i++) {
        const d = duck(spec === 0);
        d.userData.phase = i * 2.1;
        ducks.add(d);
      }
      body.add(ducks);
      ud.ducks = ducks;
      // A little jetty from tier 2, a duck house on a post from tier 3.
      if (tier >= 2) for (let i = 0; i < 3; i++) body.add(box(0.07, 0.015, 0.16, matte(i % 2 ? C.wood : "#9a6a40"), 0.3 * wide - i * 0.075, 0.07, 0.22 * wide));
      if (tier >= 3) {
        const house = group(cyl(0.012, 0.012, 0.16, matte(C.woodDark), 0, 0, 0, 5), box(0.1, 0.07, 0.08, matte(C.cream), 0, 0.16, 0), rot(cone(0.085, 0.06, matte(C.red), 0, 0.23, 0, 4), 0, Math.PI / 4), disc(0.018, 0.005, matte(C.ink), 0, 0.195, 0.041, 8));
        body.add(at(house, 0, 0.05, -0.29 * wide));
      }
      if (spec === 1)
        for (let i = 0; i < 3; i++) body.add(cyl(0.07, 0.07, 0.01, matte(C.leafLight), Math.cos(i * 2) * 0.22, 0.065, Math.sin(i * 2) * 0.22, 8));
      break;
    }
    case "barn": {
      const red = matte(spec === 1 ? "#b8863e" : C.red);
      const trim = matte(C.cream);
      body.add(box(0.58, 0.36, 0.44, red));
      // Board lines and white corner trim.
      for (let i = 1; i < 6; i++) body.add(box(0.008, 0.36, 0.006, matte(spec === 1 ? "#9a6e30" : "#9a4230"), -0.29 + i * 0.097, 0, 0.222));
      for (const x of [-0.29, 0.29]) for (const z of [-0.22, 0.22]) body.add(box(0.03, 0.36, 0.03, trim, x, 0, z));
      const roof = new THREE.Shape();
      roof.moveTo(-0.33, 0);
      roof.lineTo(-0.2, 0.2);
      roof.lineTo(0.2, 0.2);
      roof.lineTo(0.33, 0);
      roof.lineTo(-0.33, 0);
      body.add(mesh(new THREE.ExtrudeGeometry(roof, { depth: 0.5, bevelEnabled: false }), matte(C.woodDark), 0, 0.36, -0.25));
      body.add(box(0.42, 0.02, 0.52, matte("#4a2f1a"), 0, 0.56, 0));
      body.add(box(0.68, 0.025, 0.02, trim, 0, 0.35, 0.252));
      // Doors with the white X, a hayloft with hay, a lantern.
      body.add(box(0.2, 0.24, 0.01, matte(C.cream), 0, 0, 0.225));
      const x1 = box(0.27, 0.025, 0.012, matte(C.red), 0, 0.12, 0.232);
      x1.rotation.z = 0.8;
      const x2 = x1.clone();
      x2.rotation.z = -0.8;
      body.add(x1, x2);
      body.add(box(0.11, 0.1, 0.012, matte("#3a2416"), 0, 0.39, 0.252), ball(0.045, matte(C.straw), 0, 0.4, 0.26, 0));
      body.add(lantern(0.15, 0.26, 0.24));
      for (const x of [-0.292, 0.292]) body.add(box(0.008, 0.08, 0.1, glow("#ffd98a", 0.7), x, 0.18, 0));
      // Milk churns.
      for (const [x, z] of [
        [-0.36, 0.2],
        [-0.36, 0.08],
      ] as const)
        body.add(cyl(0.04, 0.045, 0.1, metal("#c7ccd1", 0.35), x, 0, z, 8), cyl(0.025, 0.04, 0.03, metal("#c7ccd1", 0.35), x, 0.1, z, 8));
      // A weather vane from tier 2: a gold cockerel on the ridge.
      if (tier >= 2) {
        const vane = group(
          cyl(0.006, 0.006, 0.16, iron(), 0, 0, 0, 4),
          box(0.12, 0.008, 0.008, iron(), 0, 0.1, 0),
          scaled(ball(0.03, metal(C.gold, 0.25), 0, 0.15, 0, 0), 1.3, 1, 0.4),
          cone(0.012, 0.04, metal(C.gold, 0.25), 0.03, 0.16, 0, 4),
        );
        body.add(at(vane, 0, 0.57, 0));
      }
      if (tier >= 3) body.add(bunting(-0.3, 0.3, 0.34, 0.27, 7, 0.04));
      if (spec === 0) {
        const tractor = group(
          box(0.2, 0.12, 0.14, gloss("#3f8a3d", 0.1), 0, 0.04, 0),
          box(0.08, 0.1, 0.1, glass(), -0.04, 0.16, 0),
          cyl(0.07, 0.07, 0.04, matte(C.ink), 0.06, 0.07, 0.08, 10),
          cyl(0.05, 0.05, 0.04, matte(C.ink), -0.08, 0.05, 0.08, 10),
        );
        tractor.children[2]!.rotation.x = Math.PI / 2;
        tractor.children[3]!.rotation.x = Math.PI / 2;
        tractor.add(cyl(0.012, 0.012, 0.1, iron(), 0.06, 0.16, -0.03, 5), ball(0.015, glow("#fff2b0", 2), 0.1, 0.12, 0.04, 0));
        tractor.position.set(0.42, 0, 0.1);
        body.add(tractor);
        ud.tractor = tractor;
      }
      if (spec === 1)
        for (const x of [-0.38, 0.38]) {
          const bale = cyl(0.1, 0.1, 0.16, matte(C.straw), x, 0.1, 0.12, 12);
          bale.rotation.x = Math.PI / 2;
          body.add(bale);
        }
      break;
    }
    case "silo": {
      const w = spec === 1 ? 0.24 : 0.18;
      const shell = spec === 0 ? metal("#6f9a4a", 0.45) : metal("#c7ccd1", 0.35);
      body.add(cyl(w + 0.045, w + 0.06, 0.06, matte(C.stone, 0.95), 0, 0, 0, 14));
      body.add(cyl(w, w, 0.75, shell, 0, 0, 0, 16));
      for (let i = 1; i < 5; i++) body.add(ring(w + 0.005, 0.012, metal("#7a8086"), 0, i * 0.15, 0, 20));
      const dome = mesh(geo(`dome${w}`, () => new THREE.SphereGeometry(w, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2)), shell, 0, 0.75, 0);
      body.add(dome, cone(0.025, 0.06, iron(), 0, 0.75 + w - 0.01, 0, 6), ball(0.02, metal(C.gold, 0.3), 0, 0.75 + w + 0.06, 0, 0));
      // A ladder up the back-right side.
      const ladder = new THREE.Group();
      for (const x of [-0.035, 0.035]) ladder.add(box(0.01, 0.78, 0.01, iron(), x, 0, 0));
      for (let i = 0; i < 9; i++) ladder.add(box(0.07, 0.008, 0.008, iron(), 0, 0.06 + i * 0.085, 0));
      ladder.position.set(Math.sin(2.4) * (w + 0.02), 0, Math.cos(2.4) * (w + 0.02));
      ladder.rotation.y = 2.4;
      body.add(ladder);
      // A feed trough at the foot.
      body.add(box(0.2, 0.05, 0.08, matte(C.woodDark), -0.22, 0, -0.18), box(0.18, 0.012, 0.06, matte(C.straw), -0.22, 0.045, -0.18));
      turret.position.y = 0.6;
      body.add(turret);
      // The spout faces +Z (the turret's forward), with a funnel mouth and a hopper behind.
      const spout = cyl(0.04, 0.05, 0.2, metal("#8a8f94"), 0, -0.1, 0, 8);
      const spoutArm = group(spout, at(rot(cone(0.06, 0.06, metal("#8a8f94"), 0, -0.03, 0, 8), Math.PI), 0, 0.12, 0));
      spoutArm.rotation.x = Math.PI / 2 + 0.15;
      spoutArm.position.set(0, 0, w + 0.06);
      turret.add(spoutArm, ring(w + 0.02, 0.018, metal("#5f656b"), 0, 0, 0, 20), box(0.08, 0.08, 0.06, metal("#8a8f94"), 0, -0.04, w + 0.01));
      body.add(box(0.06, 0.06, 0.02, glow("#ffd76a", 1), 0, 0.5, w));
      if (tier >= 2) body.add(ring(w + 0.05, 0.01, iron(), 0, 0.74, 0, 16), lantern(-w - 0.02, 0.36, 0.06));
      if (tier >= 3) body.add(ball(0.025, glow("#ff6a3a", 2.5), 0, 0.75 + w + 0.1, 0, 0));
      break;
    }
    case "mast": {
      const lattice = metal("#5a5e63", 0.5);
      for (const [x, z] of [
        [-0.14, -0.14],
        [0.14, -0.14],
        [0.14, 0.14],
        [-0.14, 0.14],
      ] as const)
        // Legs splay from the foot and lean in to the top frame.
        body.add(strut([x, 0, z], [x * 0.3, 1.02, z * 0.3], 0.017, lattice));
      // Square frames at each level, with alternating red/white paint near the top.
      for (let i = 1; i < 5; i++) {
        const s = 0.28 - i * 0.04;
        const m = i >= 3 && tier >= 2 ? (i % 2 ? matte("#c4433a") : matte("#f4ede1")) : lattice;
        body.add(box(s, 0.012, 0.012, m, 0, i * 0.2, s / 2), box(s, 0.012, 0.012, m, 0, i * 0.2, -s / 2));
        body.add(box(0.012, 0.012, s, m, s / 2, i * 0.2, 0), box(0.012, 0.012, s, m, -s / 2, i * 0.2, 0));
        if (i < 4) {
          const dg = box(Math.hypot(s, 0.2), 0.008, 0.008, lattice, 0, i * 0.2 + 0.1, s / 2);
          dg.rotation.z = Math.atan2(0.2, s) * (i % 2 ? 1 : -1);
          dg.position.y = i * 0.2 + 0.1 - 0.004;
          body.add(dg);
        }
      }
      // An equipment hut with a lit window at the foot.
      body.add(box(0.16, 0.14, 0.14, matte("#8f969d", 0.7), 0.25, 0, 0.2), box(0.18, 0.02, 0.16, matte("#5b5f66"), 0.25, 0.14, 0.2));
      body.add(box(0.05, 0.04, 0.005, glow("#bfe8ff", 1.2), 0.25, 0.07, 0.273), box(0.005, 0.1, 0.05, matte("#4a4f55"), 0.331, 0, 0.2));
      if (tier >= 2) body.add(box(0.06, 0.1, 0.02, matte("#eef1f4"), 0.07, 0.7, 0.07), box(0.06, 0.1, 0.02, matte("#eef1f4"), -0.07, 0.7, -0.07));
      if (tier >= 3) body.add(ball(0.02, glow("#ff3b30", 2.5), 0.1, 0.6, 0, 0), ball(0.02, glow("#ff3b30", 2.5), -0.1, 0.6, 0, 0));
      turret.position.y = 1.0;
      body.add(turret);
      const dish = mesh(geo("mastDish", () => new THREE.SphereGeometry(0.12, 12, 4, 0, Math.PI * 2, 0, Math.PI / 3)), metal("#d9dde2", 0.3), 0, 0, 0);
      dish.rotation.x = -Math.PI / 2;
      dish.position.z = 0.04;
      turret.add(dish);
      // Feed arm and horn in front of the dish; a whip aerial above.
      const feed = cyl(0.006, 0.006, 0.12, iron(), 0, -0.06, 0, 4);
      turret.add(at(rot(group(feed), Math.PI / 2), 0, 0, 0.08), ball(0.016, metal("#5a5e63"), 0, 0, 0.14, 0));
      turret.add(cyl(0.004, 0.004, 0.22, lattice, 0, 0.08, -0.03, 4));
      const lamp = ball(0.04, glow(spec === 1 ? "#ff3b30" : "#ff6a3a", 3), 0, 0.12, 0, 1);
      turret.add(lamp);
      ud.light = lamp;
      if (spec === 0) turret.add(box(0.14, 0.09, 0.005, matte(C.ink), 0, 0.22, 0), box(0.12, 0.07, 0.006, glow("#7fd6ff", 1.2), 0, 0.23, 0.003));
      break;
    }
    case "tent": {
      const cloth = matte(spec === 1 ? "#f2e6c8" : "#fffbe6");
      const t = cone(0.38, 0.6, cloth, 0, 0, 0, 4);
      t.rotation.y = Math.PI / 4;
      body.add(t);
      // Seams down the edges, a door flap, a finial; the green cross on the front face.
      body.add(cyl(0.012, 0.012, 0.12, matte(C.woodDark), 0, 0.58, 0, 5), ball(0.02, metal(C.gold, 0.3), 0, 0.71, 0, 0));
      body.add(at(rot(box(0.13, 0.24, 0.012, matte("#4a3e2e")), -0.42), 0, 0.12, 0.222));
      const cross = group(box(0.05, 0.16, 0.01, glow("#3fbf8a", 0.8), 0, -0.08, 0), box(0.16, 0.05, 0.01, glow("#3fbf8a", 0.8), 0, -0.025, 0));
      cross.rotation.x = -0.42;
      body.add(at(cross, 0, 0.36, 0.12));
      // Tent pegs at the corners.
      for (const [x, z] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ] as const) {
        body.add(cyl(0.008, 0.008, 0.04, matte(C.woodDark), x * 0.33, 0, z * 0.33, 4));
      }
      // Supplies: a crate with a cross and a lantern on a post.
      const aid = crate(-0.3, 0.2, 0.1, undefined, 0.3);
      aid.add(box(0.03, 0.06, 0.004, glow("#3fbf8a", 0.6), 0, 0.02, 0.052), box(0.06, 0.02, 0.004, glow("#3fbf8a", 0.6), 0, 0.04, 0.052));
      body.add(aid);
      if (tier >= 2) body.add(lampPost(0.3, 0.26, 0.28, "#ffe6a0"));
      if (tier >= 3) body.add(bunting(-0.25, 0.25, 0.5, 0.06, 6, 0.06));
      if (spec === 1) {
        const urn = group(cyl(0.08, 0.1, 0.22, metal("#b8bcc2"), 0, 0, 0, 12), cyl(0.02, 0.02, 0.05, metal("#8a8f94"), 0.1, 0.06, 0, 6), cone(0.06, 0.05, metal("#b8bcc2"), 0, 0.22, 0, 12));
        urn.position.set(0.32, 0, 0.18);
        body.add(urn);
      }
      if (spec === 0) {
        const p = pennant("#c4433a", 0, 0.6, 0, 0.3, 0.14);
        body.add(p);
        ud.flag = p.userData.flag as THREE.Object3D;
      }
      break;
    }
    case "court": {
      const stone = matte(spec === 0 ? "#e6dcc6" : "#ece6da", 0.7);
      body.add(box(0.72, 0.06, 0.5, matte(C.stoneDark)));
      body.add(box(0.5, 0.03, 0.07, stone, 0, 0, 0.28));
      for (let i = 0; i < 4; i++) {
        const x = -0.27 + i * 0.18;
        body.add(cyl(0.035, 0.04, 0.36, stone, x, 0.06, 0.15, 8), box(0.075, 0.025, 0.075, stone, x, 0.06, 0.15), box(0.08, 0.025, 0.08, stone, x, 0.395, 0.15));
      }
      body.add(box(0.62, 0.36, 0.3, stone, 0, 0.06, -0.08));
      // Door and two lit windows on the back wall.
      body.add(box(0.1, 0.18, 0.01, matte("#5a3a28"), 0, 0.06, 0.072), box(0.06, 0.1, 0.01, glow("#ffe39a", 0.8), -0.18, 0.18, 0.072), box(0.06, 0.1, 0.01, glow("#ffe39a", 0.8), 0.18, 0.18, 0.072));
      body.add(box(0.74, 0.04, 0.5, stone, 0, 0.42, 0));
      body.add(pediment(0.76, 0.18, 0.5, stone, 0.46, 0.25));
      body.add(disc(0.045, 0.01, glow(C.gold, 0.9), 0, 0.53, 0.252, 10));
      turret.position.set(0, 0.56, 0.27);
      body.add(turret);
      turret.add(box(0.2, 0.012, 0.012, metal(C.gold, 0.3)), ball(0.03, metal(C.gold, 0.3), -0.1, -0.03, 0, 0), ball(0.03, metal(C.gold, 0.3), 0.1, -0.03, 0, 0));
      if (tier >= 2) for (const x of [-0.33, 0.33]) body.add(lampPost(x, 0.24, 0.3, "#fff0c0"));
      if (tier >= 3) {
        const p = pennant("#3f6fb5", 0, 0.64, -0.05, 0.26, 0.12);
        body.add(p);
        ud.flag = p.userData.flag as THREE.Object3D;
      }
      if (spec === 1) for (let i = 0; i < 3; i++) body.add(box(0.12, 0.004, 0.16, matte("#fffdf6"), 0.3 + i * 0.02, 0.07 + i * 0.01, 0.2));
      break;
    }
    case "hall": {
      body.add(box(0.66, 0.42, 0.46, matte("#b36a4a")));
      // Stone plinth course and quoins.
      body.add(box(0.68, 0.05, 0.48, matte(C.stone)));
      for (const x of [-0.33, 0.33]) body.add(box(0.035, 0.42, 0.035, matte(C.stone), x, 0, 0.23));
      body.add(pediment(0.76, 0.22, 0.5, matte(C.woodDark), 0.42, 0.25));
      body.add(box(0.74, 0.02, 0.5, matte(C.cream), 0, 0.42, 0));
      // Door with steps and a fanlight; windows with frames and flower boxes.
      body.add(box(0.14, 0.22, 0.01, matte(C.cream), 0, 0.03, 0.235), box(0.1, 0.18, 0.012, matte("#2f5a3a"), 0, 0.03, 0.237));
      body.add(box(0.22, 0.03, 0.08, matte(C.stone), 0, 0, 0.27));
      for (const x of [-0.2, 0.2]) {
        body.add(box(0.12, 0.12, 0.008, matte(C.cream), x, 0.21, 0.232), box(0.1, 0.1, 0.01, glow("#ffe39a", 0.9), x, 0.22, 0.235));
        body.add(flowerBox(x, 0.18, 0.25, 0.12));
      }
      body.add(disc(0.04, 0.01, glow("#ffe39a", 0.9), 0, 0.51, 0.252, 10));
      // A cupola with a clock face.
      body.add(box(0.12, 0.1, 0.12, matte(C.cream), 0, 0.56, 0), rot(cone(0.11, 0.1, matte("#5b5f66"), 0, 0.66, 0, 4), 0, Math.PI / 4), ball(0.015, metal(C.gold, 0.3), 0, 0.77, 0, 0));
      body.add(disc(0.035, 0.008, glow("#fff4d0", 1), 0, 0.61, 0.062, 10));
      body.add(cyl(0.01, 0.01, 0.4, matte(C.ink), 0.26, 0.42, 0.18, 4));
      const banner = box(0.18, 0.12, 0.01, matte(spec === 0 ? "#c4433a" : spec === 1 ? C.gold : "#3f6fb5"), 0.36, 0.7, 0.18);
      body.add(banner);
      ud.flag = banner;
      if (tier >= 2) body.add(bunting(-0.33, 0.33, 0.41, 0.25, 8, 0.05));
      if (tier >= 3) for (const x of [-0.3, 0.3]) body.add(lantern(x, 0.3, 0.26));
      break;
    }
    case "windmill": {
      const lvl = Math.min(tier, 3);
      const H = 0.56 + (lvl - 1) * 0.05;
      const white = matte(C.cream, 0.8);
      const stoneBase = spec === 1;
      const y0 = stoneBase ? 0.14 : 0.06;
      // An octagonal smock tower, turned so a flat face looks forward (+Z).
      for (const m of [
        cyl(0.24, 0.26, y0, matte(C.stone, 0.95), 0, 0, 0, 8),
        cyl(0.13, 0.21, H - y0, white, 0, y0, 0, 8),
        cyl(0.205, 0.215, 0.04, matte("#3a3430"), 0, y0, 0, 8),
      ])
        body.add(rot(m, 0, Math.PI / 8));
      // A door and small lit windows up the tower.
      body.add(box(0.08, 0.14, 0.02, matte(C.woodDark), 0, y0, 0.19), cone(0.045, 0.03, matte(C.woodDark), 0, y0 + 0.14, 0.19, 4));
      const rAt = (h: number) => (0.21 - 0.08 * (h / (H - y0))) * Math.cos(Math.PI / 8);
      for (const [a, h] of [
        [0, 0.28],
        [-Math.PI / 2, 0.16],
        [Math.PI / 2, 0.36],
      ] as const)
        body.add(rot(box(0.035, 0.05, 0.02, glow("#ffd98a", 1), Math.sin(a) * rAt(h + 0.025), y0 + h, Math.cos(a) * rAt(h + 0.025)), 0, a));
      // A reefing stage (gallery) from tier 2.
      if (tier >= 2) {
        const gy = y0 + (H - y0) * 0.3;
        body.add(cyl(0.27, 0.27, 0.02, matte(C.wood), 0, gy, 0, 12), ring(0.26, 0.008, matte(C.woodDark), 0, gy + 0.08, 0, 16));
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          body.add(box(0.012, 0.08, 0.012, matte(C.woodDark), Math.cos(a) * 0.26, gy, Math.sin(a) * 0.26));
        }
        if (tier >= 3) body.add(lantern(0.2, gy + 0.08, 0.17));
      }
      // Flour sacks by the door.
      body.add(sack(-0.17, 0.25, 0.8, "#efe6d2"), sack(-0.25, 0.17, 0.7, "#efe6d2", 0.3));
      if (spec === 1)
        // Millstones leaning on the base and one lying flat.
        for (const [x, z, ry] of [
          [0.27, 0.12, 0.5],
          [0.2, -0.24, -0.8],
        ] as const) {
          const ms = group(rot(cyl(0.11, 0.11, 0.04, matte("#9a958c", 0.95), 0, -0.02, 0, 12), Math.PI / 2), rot(cyl(0.02, 0.02, 0.042, matte(C.ink), 0, -0.021, 0, 6), Math.PI / 2));
          ms.rotation.set(-0.25, ry, 0);
          body.add(at(ms, x, 0.11, z));
        }
      if (spec === 1) body.add(cyl(0.13, 0.13, 0.04, matte("#8f897d", 0.95), -0.27, 0, -0.1, 12));
      // The cap turns into the wind (toward the lane), carrying the sails and a fantail.
      turret.position.y = H;
      body.add(turret);
      turret.add(cyl(0.155, 0.15, 0.06, matte(C.woodDark), 0, 0, 0, 8));
      turret.add(scaled(mesh(geo("millCap", () => new THREE.SphereGeometry(0.16, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)), matte(spec === 0 ? "#3f6fb5" : "#4a5a3a", 0.8), 0, 0.06, 0), 1, 0.9, 1.15));
      turret.add(ball(0.02, metal(C.gold, 0.3), 0, 0.22, 0, 0));
      const tail = group(box(0.012, 0.012, 0.16, matte(C.woodDark), 0, 0, -0.08));
      for (let i = 0; i < 4; i++) {
        const pivot = group(bx(0.006, 0.07, 0.02, matte(C.cream), 0, 0.04, 0));
        pivot.rotation.z = (i * Math.PI) / 2;
        tail.add(at(pivot, 0, 0.006, -0.16));
      }
      turret.add(at(tail, 0, 0.1, -0.12));
      // Sails on a hub: a child named "sails", spinning about its local Z.
      const sails = new THREE.Group();
      sails.name = "sails";
      sails.position.set(0, 0.08, 0.2);
      sails.add(rot(cyl(0.02, 0.025, 0.1, matte(C.woodDark), 0, -0.05, 0, 8), Math.PI / 2), ball(0.035, matte(C.woodDark), 0, 0, 0.03, 0));
      const L = spec === 0 ? 0.37 : 0.28 + (lvl - 1) * 0.025;
      const sw = spec === 0 ? 0.14 : 0.1;
      const frame = matte(C.woodDark);
      const canvas = matte(spec === 0 ? "#f1e6cc" : "#efe4cc", 0.9, false);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        arm.add(box(0.025, L + 0.04, 0.02, frame, 0, -0.02, 0.03));
        arm.add(box(0.01, L - 0.06, 0.012, frame, sw, 0.06, 0.03));
        const bars = spec === 0 ? 3 : 5;
        for (let j = 0; j < bars; j++) arm.add(box(sw, 0.008, 0.01, frame, sw / 2, 0.08 + (j * (L - 0.1)) / (bars - 1), 0.03));
        if (spec === 0) arm.add(box(sw + 0.02, L - 0.04, 0.004, canvas, sw / 2 + 0.005, 0.05, 0.022));
        else if (tier >= 2 && i % 2 === 0) arm.add(box(sw * 0.5, L - 0.1, 0.004, canvas, sw * 0.3, 0.08, 0.022));
        sails.add(arm);
      }
      turret.add(sails);
      ud.sails = sails;
      break;
    }
    case "cannon": {
      const lvl = Math.min(tier, 3);
      const wood = matte(C.wood);
      const dark = matte(C.woodDark);
      const brass = metal("#c9a14a", 0.3);
      // A plank turntable on the plinth.
      body.add(cyl(0.3, 0.32, 0.04, dark, 0, 0, 0, 12));
      for (let i = -2; i <= 2; i++) body.add(box(0.008, 0.005, 0.56 - Math.abs(i) * 0.08, matte("#4a2f1a"), i * 0.11, 0.04, 0));
      // Seed potatoes: sacks and a heap beside the gun (more with each tier).
      body.add(sack(-0.3, 0.18, 1, "#b89a6a", 0.1), sack(-0.33, 0.03, 0.85, "#a88a5a", -0.2));
      if (lvl >= 2) body.add(sack(0.31, -0.2, 0.9, "#b89a6a", 0.15));
      const spud = matte("#b08a5a", 0.9);
      for (let i = 0; i < 4 + lvl * 2; i++) {
        const a = i * 1.7;
        const r = (i % 3) * 0.025;
        body.add(scaled(ball(0.024, spud, -0.22 + Math.cos(a) * r, 0.03 + (i > 5 ? 0.03 : 0), -0.25 + Math.sin(a) * r, 0), 1.2, 0.9, 1));
      }
      if (spec === 0)
        for (const [x, z, s] of [
          [0.3, 0.17, 1],
          [0.33, 0.02, 0.75],
        ] as const)
          body.add(scaled(ball(0.08 * s, matte("#e98a2b", 0.7), x, 0.06 * s, z, 1), 1, 0.72, 1), cyl(0.008, 0.012, 0.04, matte(C.leafDark), x, 0.1 * s, z, 4));
      turret.position.y = 0.04;
      body.add(turret);
      // The carriage: two cheeks, an axle, spoked wheels and a trail to the ground behind.
      for (const sd of [-1, 1]) {
        turret.add(box(0.035, 0.12, 0.3, wood, sd * 0.09, 0.03, -0.02), box(0.036, 0.04, 0.12, wood, sd * 0.09, 0.15, 0.0));
        if (lvl >= 3) turret.add(box(0.04, 0.012, 0.3, iron(), sd * 0.09, 0.1, -0.02));
        turret.add(cartWheel(0.11, sd * 0.155, 0.11, 0.04, C.woodDark));
      }
      turret.add(at(rot(cyl(0.015, 0.015, 0.34, iron(), 0, -0.17, 0, 6), 0, 0, Math.PI / 2), 0, 0.11, 0.04));
      const trail = box(0.1, 0.04, 0.24, dark, 0, 0, -0.2);
      trail.rotation.x = -0.25;
      turret.add(trail);
      // The barrel: a child named "barrel" (elevated, facing +Z).
      const barrel = new THREE.Group();
      barrel.name = "barrel";
      barrel.position.set(0, 0.19, 0.0);
      const barrelMat = spec === 0 ? metal("#4a5a3a", 0.55) : metal("#3b3f44", 0.5);
      const addBarrel = (r: number, len: number, x: number, y: number, flare: boolean) => {
        const lathe = mesh(barrelGeo(r, len, flare), barrelMat, x, y, 0);
        lathe.rotation.x = Math.PI / 2;
        barrel.add(lathe);
        barrel.add(disc(r * 0.6, 0.004, matte(C.ink), x, y, len * 0.31));
        barrel.add(ball(r * 0.35, barrelMat, x, y, -0.12 * len - r * 0.25, 0));
        for (let b = 0; b < (flare ? Math.min(lvl, 2) : lvl); b++) {
          const t = [0.08, 0.45, 0.7][b]!;
          barrel.add(torus(r * (1 - 0.18 * t) + 0.004, 0.009, brass, x, y, t * len, 12));
        }
      };
      if (spec === 0) {
        addBarrel(0.09, 0.2, 0, 0, false);
        barrel.rotation.x = -0.95;
        barrel.add(scaled(ball(0.06, matte("#e98a2b", 0.7), 0, 0, 0.19, 1), 1, 0.75, 1));
      } else if (spec === 1) {
        for (const x of [-0.045, 0.045]) addBarrel(0.032, 0.32, x, 0, true);
        addBarrel(0.032, 0.32, 0, 0.055, true);
        barrel.rotation.x = -0.3;
      } else {
        addBarrel(0.055, 0.32 + (lvl - 1) * 0.02, 0, 0, false);
        barrel.rotation.x = -0.45;
      }
      barrel.add(rot(cyl(0.016, 0.016, 0.2, iron(), 0, -0.1, 0, 6), 0, 0, Math.PI / 2));
      // A glowing fuse at the breech from tier 2.
      if (tier >= 2) barrel.add(ball(0.014, glow("#ff9a3a", 2.5), 0, 0.06, -0.03, 0));
      turret.add(barrel);
      ud.barrel = barrel;
      if (tier >= 3) {
        const p = pennant(spec === 1 ? "#3f6fb5" : "#c4433a", -0.12, 0.08, -0.22, 0.28, 0.1);
        turret.add(p);
        ud.flag = p.userData.flag as THREE.Object3D;
      }
      break;
    }
  }
  if (!turret.parent) body.add(turret);
  if (path) {
    addPathParts(kind, path, body, turret, ud);
    root.add(pathRim(path));
  }
  fitTier(kind, tier, body);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  bake(root);
  return root;
}

/** Round the plinth's front: a stud per tier bought in its path's colour, and a glowing ring for a tier 3. */
function pathRim(path: readonly number[]): THREE.Group {
  const g = new THREE.Group();
  let k = 0;
  const n = path.reduce((a, b) => a + b, 0);
  path.forEach((m, i) => {
    for (let j = 0; j < m; j++, k++) {
      const a = Math.PI / 2 + (k - (n - 1) / 2) * 0.32;
      g.add(ball(j === 2 ? 0.034 : 0.024, glow(PATH_RING[i]!, j === 2 ? 2.2 : 1.2), Math.cos(a) * 0.43, 0.1, Math.sin(a) * 0.43, 0));
    }
  });
  const top = path.findIndex((m) => m >= 3);
  if (top >= 0) g.add(ring(0.45, 0.022, glow(PATH_RING[top]!, 1.6), 0, 0.085, 0, 28));
  return g;
}

/**
 * Hedgerow 2 M4: what each tier bought looks like on the model (crows, a taller hat, bales, flowers, a hopper,
 * a flag...), and each tier 3's new outline (a hawk on a perch, a scythe, a tractor, sunflowers, a wrecking
 * ball, a bell). Parts on the scarecrow's arm swing with it; the rest is static and baked.
 */
function addPathParts(kind: TowerKind, path: readonly number[], body: THREE.Group, turret: THREE.Group, ud: Record<string, THREE.Object3D | THREE.Object3D[]>): void {
  const [a = 0, b = 0, c = 0] = path;
  const crow = (x: number, y: number, z: number, side: number, s = 1, colour = "#1d1b22") =>
    scaled(group(ball(0.06, matte(colour), 0, 0, 0, 0), cone(0.02, 0.06, matte(C.gold), 0.06 * side, 0.01, 0, 4), ball(0.012, glow("#ffd23f", 2), 0.04 * side, 0.03, 0.03, 0)), s, s, s).translateX(x).translateY(y).translateZ(z);
  switch (kind) {
    case "scarecrow": {
      const arm = (ud.arm as THREE.Object3D | undefined) ?? turret;
      // Flock: a crow per tier on the arms; Crow Caller (whose dark coat and arm crows come from the body)
      // adds a big crow on the hat.
      if (a >= 1 && a < 3) turret.add(crow(-0.32, 0.03, 0, -1));
      if (a === 2) turret.add(crow(0.32, 0.03, 0, 1));
      if (a >= 3) turret.add(crow(0, 0.47, 0.02, 1, 1.5));
      // Lookout: a taller hat; lantern eyes and a lantern; Hawk Post's perch with a hawk.
      if (b >= 1) turret.add(cone(0.075, 0.14, matte(C.straw), 0, 0.38, 0, 8));
      if (b >= 2) {
        turret.add(ball(0.024, glow("#ffd23f", 3), -0.045, 0.18, 0.115, 0), ball(0.024, glow("#ffd23f", 3), 0.045, 0.18, 0.115, 0));
        arm.add(lantern(0.33, -0.12, 0.02, "#ffd27a", 1));
      }
      if (b >= 3) {
        body.add(cyl(0.022, 0.03, 1.25, matte(C.woodDark), 0.3, 0, -0.22, 6));
        body.add(box(0.26, 0.03, 0.03, matte(C.woodDark), 0.3, 1.22, -0.22));
        const hawk = group(
          scaled(ball(0.07, matte("#7a4f2a"), 0, 0, 0, 1), 1, 1.25, 1),
          ball(0.045, matte("#f4ede1"), 0, 0.1, 0.02, 0),
          rot(cone(0.016, 0.04, matte(C.gold), 0, 0.09, 0.07, 4), Math.PI / 2),
          rot(box(0.2, 0.012, 0.08, matte("#5c3a1e"), -0.12, 0.02, 0), 0, 0, 0.5),
          rot(box(0.2, 0.012, 0.08, matte("#5c3a1e"), 0.12, 0.02, 0), 0, 0, -0.5),
        );
        body.add(at(hawk, 0.3, 1.34, -0.22));
      }
      // Scythe: straw at the wrists; a turnip in each hand; then a scythe and the ring it sweeps.
      if (c >= 1) for (const sd of [-1, 1]) arm.add(rot(cone(0.05, 0.1, matte(C.straw), sd * 0.42, -0.04, 0, 5), 0, 0, -sd * Math.PI / 2));
      if (c === 2) for (const sd of [-1, 1]) arm.add(ball(0.05, matte("#efe2f0"), sd * 0.4, 0.02, 0.05, 1), ball(0.035, matte("#8e4a93"), sd * 0.4, -0.01, 0.06, 0));
      if (c >= 3) {
        const scythe = group(rot(cyl(0.014, 0.014, 0.8, matte(C.woodDark), 0, -0.4, 0, 6), 0, 0, 0.0));
        const blade = mesh(geo("scytheBlade", () => new THREE.TorusGeometry(0.2, 0.025, 3, 12, Math.PI * 0.7)), metal("#c9d1d8", 0.25), 0.18, 0.38, 0);
        blade.rotation.z = Math.PI * 0.35;
        scythe.add(blade);
        scythe.rotation.z = -0.9;
        arm.add(at(scythe, 0.36, 0, 0.06));
        body.add(ring(0.52, 0.012, glow("#e2c06a", 0.8), 0, 0.03, 0, 32));
      }
      break;
    }
    case "hedgerow": {
      const thorn = matte("#e9e1cf", 0.6);
      if (a >= 1 && a < 3)
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + 0.3;
          const t = cone(0.02, 0.12, thorn, Math.cos(ang) * 0.32, 0.25, Math.sin(ang) * 0.32, 4);
          t.rotation.z = -Math.cos(ang) * 1.2;
          t.rotation.x = Math.sin(ang) * 1.2;
          body.add(t);
        }
      if (a >= 2) body.add(at(scaled(buildThornPile(), 0.8, 0.8, 0.8), 0.3, 0.02, 0.3));
      if (a >= 3) for (let i = 0; i < 7; i++) body.add(cone(0.03, 0.34 + (i % 2) * 0.1, thorn, Math.cos(i * 0.9) * 0.16, 0.5, Math.sin(i * 0.9) * 0.16, 4));
      if (b >= 1) for (let i = 0; i < 6; i++) body.add(ball(0.03, matte("#5b2a5e", 0.6), Math.cos(i * 1.7) * 0.3, 0.3 + (i % 3) * 0.06, Math.sin(i * 1.7) * 0.3, 0));
      if (b >= 2) for (const sd of [-1, 1]) body.add(ball(0.17, matte("#3f6e33"), sd * 0.36, 0.16, 0, 1));
      if (b >= 3) {
        const wall = matte("#2f5a2a");
        body.add(box(0.36, 0.18, 0.08, wall, -0.2, 0, 0.42), box(0.08, 0.18, 0.3, wall, -0.4, 0, 0.3), box(0.36, 0.18, 0.08, wall, 0.2, 0, -0.42), box(0.08, 0.18, 0.3, wall, 0.4, 0, -0.3));
      }
      if (c >= 1) body.add(box(0.2, 0.12, 0.13, matte(C.straw), -0.36, 0, 0.18), box(0.21, 0.015, 0.135, matte(C.strawDark), -0.36, 0.06, 0.18));
      if (c >= 2) body.add(hayBale(0.36, 0.2, 0.1, 0.4));
      if (c >= 3) {
        const red = matte("#c4433a");
        const tractor = group(
          box(0.26, 0.11, 0.14, red, 0, 0.06, 0),
          box(0.12, 0.14, 0.13, red, -0.06, 0.17, 0),
          box(0.1, 0.09, 0.135, glass("#bfe8ff"), -0.06, 0.19, 0),
          cyl(0.012, 0.012, 0.12, iron(), 0.08, 0.17, 0.03, 5),
        );
        for (const sd of [-1, 1]) tractor.add(at(rot(cyl(0.085, 0.085, 0.04, matte(C.ink), 0, -0.02, 0, 10), Math.PI / 2), -0.08, 0.085, sd * 0.09), at(rot(cyl(0.05, 0.05, 0.03, matte(C.ink), 0, -0.015, 0, 8), Math.PI / 2), 0.1, 0.05, sd * 0.08));
        body.add(at(tractor, 0.05, 0, 0.4));
      }
      break;
    }
    case "beehive": {
      if (a >= 1) body.add(ring(0.27, 0.025, matte("#c4433a"), 0, 0.35, 0, 16));
      if (a >= 2) body.add(cyl(0.03, 0.03, 0.07, glow("#7fe06a", 1.2), 0.19, 0.1, -0.19, 8));
      if (a >= 3) for (let i = 0; i < 4; i++) body.add(ball(0.026, glow("#ff5a4a", 1.6), Math.cos(i * 1.6) * 0.36, 0.5 + (i % 2) * 0.15, Math.sin(i * 1.6) * 0.36, 0));
      if (b >= 1) body.add(flower(-0.3, 0.32, "#c46ad9", 0.1), flower(0.32, -0.3, "#f2c94c", 0.09));
      if (b === 2) for (let i = 0; i < 3; i++) body.add(cone(0.03, 0.1, gloss("#f0b429", 0), Math.cos(i * 2.1) * 0.27, 0.14, Math.sin(i * 2.1) * 0.27, 6));
      if (b >= 3) body.add(at(scaled(cyl(0.5, 0.5, 0.02, gloss("#f0b429", 0), 0, 0, 0, 20), 1, 1, 1), 0, 0.0, 0));
      if (c >= 1) for (const sd of [-1, 1]) body.add(scaled(ball(0.08, matte("#ffffff", 0.3), sd * 0.3, 0.5, 0, 1), 1, 0.25, 0.6));
      if (c >= 2) for (let i = 0; i < 4; i++) body.add(flower(Math.cos(i * 1.5 + 0.8) * 0.4, Math.sin(i * 1.5 + 0.8) * 0.4, "#9a7fe8", 0.12));
      if (c >= 3)
        for (const sd of [-1, 1]) {
          body.add(cyl(0.015, 0.02, 0.9, matte(C.leafDark), sd * 0.38, 0, -0.2, 5));
          const head = group(rot(cyl(0.11, 0.11, 0.02, matte("#f2c94c"), 0, 0, 0, 12), Math.PI / 2), rot(cyl(0.06, 0.06, 0.03, matte("#6b4a2b"), 0, 0, 0, 10), Math.PI / 2));
          body.add(at(head, sd * 0.38, 0.92, -0.17));
        }
      break;
    }
    case "cannon": {
      const barrel = ud.barrel as THREE.Object3D | undefined;
      if (a >= 1) turret.add(ring(0.12, 0.012, metal("#c9a14a", 0.3), 0, 0.2, 0.0, 14));
      if (a >= 2) for (const [x, y, z] of [[0.3, 0.04, 0.2], [0.36, 0.04, 0.12], [0.33, 0.1, 0.16]] as const) body.add(ball(0.045, matte(a >= 3 ? "#e98a2b" : "#b08a5a"), x, y, z, 1));
      if (b >= 1) turret.add(box(0.12, 0.1, 0.12, matte(C.wood), 0, 0.24, -0.14), cone(0.07, 0.06, matte(C.woodDark), 0, 0.34, -0.14, 4));
      if (b >= 2) {
        const aa = rot(cyl(0.025, 0.025, 0.28, metal("#5c6066", 0.5), 0, 0, 0, 8), -0.25);
        turret.add(at(aa, -0.16, 0.12, 0.02));
      }
      if (c >= 1 && barrel) barrel.add(rot(cyl(0.05, 0.05, 0.14, metal("#3b3f44", 0.5), 0, 0, 0, 10), Math.PI / 2).translateY(0.0).translateZ(0.38));
      if (c >= 2 && barrel) for (const z of [0.12, 0.26]) barrel.add(torus(0.065, 0.012, iron(), 0, 0, z, 12));
      if (c >= 3) {
        const brass = metal("#c9a14a", 0.35);
        body.add(cyl(0.025, 0.03, 0.95, brass, -0.32, 0, -0.26, 6));
        body.add(at(rot(cyl(0.02, 0.02, 0.5, brass, 0, -0.25, 0, 6), 0, 0, Math.PI / 2), -0.08, 0.93, -0.26));
        body.add(cyl(0.006, 0.006, 0.32, iron(), 0.14, 0.6, -0.26, 4));
        body.add(ball(0.09, metal("#3b3f44", 0.3), 0.14, 0.55, -0.26, 1));
      }
      break;
    }
    case "mast": {
      if (a >= 1) turret.add(cyl(0.005, 0.005, 0.45, metal("#5a5e63", 0.5), 0.04, 0.1, 0, 4), ball(0.02, glow("#ff6a3a", 2), 0.04, 0.56, 0, 0));
      if (a >= 2) body.add(pennant("#1d1b22", 0.16, 0.6, 0.16, 0.3, 0.14), ball(0.02, matte("#f4ede1"), 0.25, 0.83, 0.16, 0));
      if (a >= 3) {
        const big = mesh(geo("bigDish", () => new THREE.SphereGeometry(0.22, 14, 4, 0, Math.PI * 2, 0, Math.PI / 3)), metal("#d9dde2", 0.3), 0, 0, 0);
        big.rotation.x = -Math.PI / 2;
        body.add(at(group(big, ball(0.03, glow("#ff3b30", 2.5), 0, 0, 0.12, 0)), 0, 0.62, 0.16));
      }
      if (b >= 1) {
        const flag = group(box(0.16, 0.1, 0.006, matte("#ffffff"), 0.09, 0, 0), box(0.03, 0.08, 0.008, matte("#d9433a"), 0.09, 0, 0), box(0.08, 0.03, 0.008, matte("#d9433a"), 0.09, 0, 0));
        body.add(at(group(cyl(0.007, 0.007, 0.3, matte(C.woodDark), 0, 0, 0, 5), at(flag, 0, 0.25, 0)), -0.18, 0.3, 0.12));
      }
      if (b >= 2) body.add(cone(0.14, 0.2, matte("#fffbe6"), -0.3, 0, 0.26, 4));
      if (b >= 3) body.add(cone(0.18, 0.26, matte("#fffbe6"), 0.3, 0, -0.28, 4), ball(0.035, glow("#ff3b30", 2), 0.3, 0.3, -0.28, 0));
      if (c >= 1) turret.add(rot(cone(0.05, 0.12, metal("#9aa0a6", 0.4), 0, -0.06, 0.1, 8), -Math.PI / 2));
      if (c >= 2) turret.add(ball(0.03, glow("#3f7fd0", 3), -0.08, 0.05, 0, 0));
      if (c >= 3) {
        const wood = matte(C.woodDark);
        turret.add(cyl(0.012, 0.012, 0.22, wood, -0.12, 0.2, 0, 5), cyl(0.012, 0.012, 0.22, wood, 0.12, 0.2, 0, 5), box(0.28, 0.025, 0.025, wood, 0, 0.42, 0));
        const bell = mesh(geo("bell", () => new THREE.CylinderGeometry(0.035, 0.075, 0.1, 12, 1, true)), metal(C.gold, 0.25), 0, 0.33, 0);
        turret.add(bell, ball(0.022, glow("#3f7fd0", 2.5), 0.16, 0.3, 0, 0), ball(0.022, glow("#ff3b30", 2.5), -0.16, 0.3, 0, 0));
      }
      break;
    }
    default:
      break;
  }
}

// ---- enemies ----

export function enemyScale(kind: EnemyKind): number {
  switch (kind) {
    case "drone":
      return 0.75;
    case "rival":
      return 1.1;
    case "lawyer":
    case "lobbyist":
    case "influencer":
      return 0.85;
    case "wrapped":
      return 1.05;
    case "boss":
    case "convoy":
    case "megadozer":
    case "clinic":
    case "blimp":
      return 1.6;
    case "ship":
    case "swarm":
    case "bus":
    case "board":
      return 1.75;
    case "hollowcandor":
      return 2.2;
    case "candor":
      return 1.5;
    case "director":
    case "remnant":
      return 1.1;
    default:
      return 1;
  }
}

export function enemyLift(kind: EnemyKind): number {
  return kind === "drone" || kind === "quad" ? 0.55 : kind === "carrier" ? 0.6 : kind === "blimp" ? 0.9 : kind === "candor" || kind === "hollowcandor" ? 0.2 : 0;
}

interface VehicleOpts {
  len: number;
  h: number;
  w?: number;
  body: string;
  cab?: string;
  stripe?: string;
  wheels?: number;
  matteBody?: boolean;
  /** A glowing logo on the roof (defaults to the stripe colour). */
  logo?: string | null;
}

/** A wheel (axle along Z) that spins about its own local Y: tyre, chrome hubcap, a spoke so the spin shows. */
function wheel(r: number, x: number, z: number): THREE.Group {
  const w = new THREE.Group();
  const tyre = cyl(r, r, 0.05, matte("#1d1b1b", 0.9, false), 0, -0.025, 0, 12);
  // Plan item 539 (tests): the tyre is tagged, so a scene-graph check can count a vehicle's wheels.
  tyre.userData.tyre = true;
  w.add(tyre);
  w.add(cyl(r * 0.55, r * 0.55, 0.056, chrome("#c9d0d8"), 0, -0.028, 0, 6));
  w.add(box(r * 0.9, 0.058, 0.012, metal("#5a5e63"), 0, -0.029, 0));
  w.rotation.x = Math.PI / 2;
  w.position.set(x, r, z);
  // Plan item 815: tagged with its radius, so the instanced Fleet can roll it about its axle (rungs.ts).
  w.userData.wheel = r;
  return w;
}

/** A vehicle facing +x, wheels on the ground. */
function vehicle(o: VehicleOpts): THREE.Group {
  const g = new THREE.Group();
  const w = o.w ?? 0.3;
  const bodyMat = o.matteBody ? matte(o.body, 0.7, false) : plastic(o.body);
  const wr = 0.07;
  const cabMat = o.cab ? plastic(o.cab) : bodyMat;
  g.add(rbox(o.len * 0.72, o.h, w, 0.035, bodyMat, -o.len * 0.14, wr, 0));
  g.add(rbox(o.len * 0.26, o.h * 0.78, w * 0.96, 0.04, cabMat, o.len * 0.36, wr, 0));
  // One dark for the chassis, the cab/box split, the seam and the arches: each material is a draw call per van
  // once baked, and a packed round queues a few dozen (plan item 757: its three darks had cost 3 calls a van).
  const dark = matte("#26282d", 0.6, false);
  // Skirt under the body, so the wheels sit in arches rather than floating beside a box.
  g.add(box(o.len * 0.98, 0.04, w * 0.9, dark, 0, wr - 0.03, 0));
  // Windscreen, side windows (lit from inside), a grille, bumpers, mirrors, head- and tail-lights.
  g.add(box(o.len * 0.02, o.h * 0.34, w * 0.82, glass(), o.len * 0.495, wr + o.h * 0.38, 0));
  // Plan item 757: what the field camera sees from above, so a van reads as a van and not a brick: the windscreen
  // carried over the cab's roof edge in sky-tinted glass (item 469's tint: near-black glass read as a hole), a dark
  // split between the cab and the box, a door seam on each side of the cab, and dark arches round the wheels.
  g.add(box(o.len * 0.11, 0.008, w * 0.84, glass("#5f86a8"), o.len * 0.425, wr + o.h * 0.78, 0));
  g.add(box(0.012, o.h * 0.8, w * 0.99, dark, o.len * 0.225, wr, 0));
  g.add(box(0.03, 0.006, w * 0.99, dark, o.len * 0.225 - 0.012, wr + o.h - 0.004, 0));
  g.add(box(0.006, o.h * 0.5, w * 0.99, dark, o.len * 0.27, wr + o.h * 0.06, 0));
  for (const side of [-1, 1]) {
    g.add(box(o.len * 0.18, o.h * 0.28, 0.005, glass(), o.len * 0.36, wr + o.h * 0.42, (side * w * 0.965) / 2));
    g.add(box(o.len * 0.16, o.h * 0.05, 0.004, glow("#cfe8ff", 0.5), o.len * 0.36, wr + o.h * 0.42, (side * (w * 0.965 + 0.004)) / 2));
    g.add(box(0.025, 0.03, 0.04, cabMat, o.len * 0.47, wr + o.h * 0.5, side * (w / 2 + 0.02)));
    g.add(box(0.012, 0.035, 0.035, glow("#ff2a2a", 1.8), -o.len * 0.5 - 0.004, wr + o.h * 0.25, side * w * 0.36));
  }
  if (o.stripe) for (const side of [-1, 1]) g.add(box(o.len * 0.7, o.h * 0.14, 0.006, glow(o.stripe, 0.6), -o.len * 0.14, wr + o.h * 0.35, (side * (w + 0.004)) / 2));
  for (const side of [-1, 1]) g.add(ball(0.025, glow("#fff2b0", 2.5), o.len * 0.5, wr + o.h * 0.18, side * w * 0.33, 0));
  g.add(box(0.008, o.h * 0.16, w * 0.4, chrome(), o.len * 0.5 + 0.003, wr + o.h * 0.08, 0));
  g.add(box(0.03, 0.035, w * 1.02, metal("#3a3d42", 0.5), o.len * 0.5, wr - 0.02, 0), box(0.03, 0.035, w * 1.02, metal("#3a3d42", 0.5), -o.len * 0.5, wr - 0.02, 0));
  const logo = o.logo === undefined ? o.stripe : o.logo;
  // Plan item 647: Hollowell's branded side: a pale panel above the stripe with the company's ring mark on it, so a
  // van reads as the fleet's, not a plain box. Each part runs through the body and shows on both flanks (three
  // meshes, not six: classic levels clone a van per enemy). `cyl` stands on y, so the discs drop half their length.
  if (logo) {
    const px = -o.len * 0.2;
    const py = wr + o.h * 0.68;
    const r = o.h * 0.2;
    g.add(livery(box(o.len * 0.46, o.h * 0.42, w + 0.008, matte("#fbf7ee", 0.45), px, py - o.h * 0.21, 0)));
    g.add(livery(rot(cyl(r, r, w + 0.014, glow(logo, 2), px - o.len * 0.1, py - (w + 0.014) / 2, 0, 14), Math.PI / 2)));
    g.add(livery(rot(cyl(r * 0.55, r * 0.55, w + 0.018, matte("#fbf7ee", 0.45), px - o.len * 0.1, py - (w + 0.018) / 2, 0, 12), Math.PI / 2)));
    // The same mark on the back doors, which the field camera sees in the gate's queue. Lit (glow 2): the doors face
    // away from the sun, and the fleet's instanced rungs bake a glow as 0.4 x its intensity of the way from black,
    // so plain paint or a dim glow read as a hole.
    // (lane B: a thin box, not a rotated cylinder: the cylinder's turned cap baked dark as a porthole)
    g.add(livery(box(0.008, o.h * 0.4, w * 0.42, matte("#fbf7ee", 0.45), -o.len * 0.5 - 0.004, wr + o.h * 0.42, 0)));
    g.add(livery(box(0.012, o.h * 0.22, w * 0.22, glow(logo, 2), -o.len * 0.5 - 0.006, wr + o.h * 0.51, 0)));
  }
  if (logo) g.add(cyl(0.05, 0.05, 0.012, glow(logo, 1.4), -o.len * 0.14, wr + o.h, 0, 10), cyl(0.056, 0.056, 0.008, chrome(), -o.len * 0.14, wr + o.h, 0, 10));
  const n = o.wheels ?? 2;
  const wheels: THREE.Object3D[] = [];
  for (let i = 0; i < n; i++)
    for (const side of [-1, 1]) {
      const wx = -o.len * 0.32 + (i * o.len * 0.66) / Math.max(1, n - 1);
      const wh = wheel(wr, wx, side * (w / 2 + 0.012));
      if (side === 1) g.add(box(wr * 2.6, wr * 1.25, w + 0.008, dark, wx, wr * 0.55, 0));
      g.add(wh);
      wheels.push(wh);
    }
  g.userData.wheels = wheels;
  return g;
}

/** Plan item 81: a small hatchback facing +x: a body below the beltline, a glass greenhouse with a raked screen
 * and a sloped hatch, a roof, head- and tail-lights, and four wheels (about 0.46 long, 0.26 wide). */
function hatchback(body: string, trim: string): THREE.Group {
  const g = new THREE.Group();
  const w = 0.26;
  const wr = 0.07;
  const extrude = (key: string, pts: Array<[number, number]>, depth: number) =>
    geo(key, () => {
      const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      const e = new THREE.ExtrudeGeometry(sh, { depth, curveSegments: 1, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 });
      e.translate(0, 0, -depth / 2);
      return e;
    });
  const bodyMat = plastic(body);
  g.add(mesh(extrude("hatchBody", [[-0.215, 0.04], [0.215, 0.04], [0.225, 0.12], [0.12, 0.16], [-0.2, 0.2], [-0.222, 0.18]], w - 0.024), bodyMat, 0, 0, 0));
  // Plan item 469: tinted glass that holds a little sky (the near-black glass read as a hole from the field camera,
  // which sees the queue's rears, so each car was a pink block with a black slot).
  g.add(mesh(extrude("hatchGlass", [[0.11, 0.165], [0.015, 0.255], [-0.15, 0.255], [-0.19, 0.198]], w - 0.05), glass("#3d5c78"), 0, 0, 0));
  // Plan item 410: the roof in the livery's second colour (the 2D sprite's stripe), so from the field camera, which
  // sees roofs, each car is two-tone glossy plastic rather than one pink lozenge.
  g.add(box(0.17, 0.018, w - 0.03, plastic(trim), -0.065, 0.268, 0));
  // Plan item 280: a dark glass roof panel, so from the field camera (which sees roofs) it reads as a car, not a box.
  // Plan item 410: now a small sunroof, so the roof's livery colour shows round it.
  g.add(box(0.07, 0.006, w - 0.12, glass(), -0.06, 0.286, 0));
  // A trim line along each flank, the pillars between screen and side glass, and the lights.
  for (const side of [-1, 1]) {
    g.add(box(0.4, 0.016, 0.004, glow(trim, 0.6), -0.005, 0.12, side * (w / 2 + 0.001)));
    // Plan item 469: tail-light clusters wide enough to read from the field camera, and the livery's ring decal
    // on each door.
    g.add(box(0.012, 0.03, 0.05, glow("#ff2a2a", 1.8), -0.226, 0.13, side * w * 0.33));
    g.add(rot(cyl(0.032, 0.032, 0.004, matte("#fff6fa", 0.5), 0.01, 0.1, side * (w / 2 + 0.003), 12), Math.PI / 2));
    g.add(rot(cyl(0.018, 0.018, 0.005, plastic(body), 0.01, 0.1, side * (w / 2 + 0.003), 12), Math.PI / 2));
    g.add(ball(0.022, glow("#fff2b0", 2.5), 0.226, 0.1, side * w * 0.32, 0));
  }
  g.add(box(0.03, 0.03, w * 1.02, metal("#3a3d42", 0.5), 0.23, 0.05, 0), box(0.03, 0.03, w * 1.02, metal("#3a3d42", 0.5), -0.23, 0.05, 0));
  // A number plate on the hatch, so its rear reads as a car's.
  g.add(box(0.004, 0.026, 0.08, matte("#f4f0e2", 0.5), -0.232, 0.09, 0));
  const wheels: THREE.Object3D[] = [];
  // Plan item 410: the tyres stand a little proud of the body, so from above a black edge marks each wheel.
  for (const x of [-0.14, 0.14])
    for (const side of [-1, 1]) {
      const wh = wheel(wr, x, side * (w / 2 + 0.014));
      g.add(wh);
      wheels.push(wh);
    }
  g.userData.wheels = wheels;
  return g;
}

function crown(y: number, w: number): THREE.Group {
  const g = new THREE.Group();
  const gold = metal(C.gold, 0.25);
  const ring = mesh(new THREE.TorusGeometry(w, w * 0.18, 6, 16), gold, 0, y, 0);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(cone(w * 0.22, w * 0.6, gold, Math.cos(a) * w, y, Math.sin(a) * w, 4));
    g.add(ball(w * 0.12, glow("#ff4a6a", 2), Math.cos(a) * w * 1.05, y + w * 0.15, Math.sin(a) * w * 1.05, 0));
  }
  return g;
}

/** A Crown on a tower (M5): a floating gold crown over a gold glow ring on the ground. */
export function crownTopper(): THREE.Group {
  const g = new THREE.Group();
  g.add(crown(1.05, 0.17));
  const ring = mesh(new THREE.TorusGeometry(0.42, 0.025, 6, 32), glow("#ffd35a", 1.4), 0, 0.04, 0);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  return g;
}

/** A suited figure facing +x: legs (animated), torso with arms, a tie, a head with neat hair. */
function person(suit: string, head = "#efd6c4", tie = "#c4433a", hair = "#3a2a24"): THREE.Group {
  const g = new THREE.Group();
  const legs = new THREE.Group();
  for (const z of [-0.04, 0.04]) legs.add(box(0.05, 0.2, 0.05, matte("#2b2b30"), 0, 0, z));
  g.add(legs);
  g.add(box(0.16, 0.24, 0.2, matte(suit, 0.6), 0, 0.2, 0));
  for (const z of [-0.12, 0.12]) g.add(box(0.05, 0.2, 0.045, matte(suit, 0.6), 0, 0.22, z), ball(0.025, matte(head, 0.6), 0, 0.21, z, 0));
  g.add(box(0.004, 0.12, 0.05, matte("#f4f6f8", 0.5), 0.081, 0.31, 0), box(0.006, 0.11, 0.025, matte(tie, 0.5), 0.084, 0.31, 0));
  g.add(ball(0.075, matte(head, 0.6), 0, 0.52, 0, 1));
  g.add(scaled(ball(0.078, matte(hair, 0.6), -0.012, 0.55, 0, 0), 1, 0.7, 1));
  g.userData.legs = legs;
  return g;
}

/** Bubble wrap round a box of size (l, h, w) centred at (x, y, 0): a translucent shell studded with bubbles. */
function bubbleWrap(l: number, h: number, w: number, x: number, y: number): THREE.Group {
  const shell = new THREE.Group();
  shell.name = "shield";
  const film = bubble("#dff3ff", 0.32);
  const pop = bubble("#ffffff", 0.55);
  shell.add(bx(l, h, w, film, x, y, 0));
  const r = 0.022;
  const nx = 5;
  for (let i = 0; i < nx; i++) {
    const bxp = x - l / 2 + ((i + 0.5) * l) / nx;
    for (let j = 0; j < 3; j++) shell.add(ball(r, pop, bxp, y + h / 2 + r * 0.4, -w / 2 + ((j + 0.5) * w) / 3, 0));
    for (const side of [-1, 1]) for (let j = 0; j < 2; j++) shell.add(ball(r, pop, bxp, y - h / 4 + (j * h) / 2, side * (w / 2 + r * 0.4), 0));
  }
  for (const side of [-1, 1]) for (let j = 0; j < 2; j++) shell.add(ball(r, pop, x + side * (l / 2 + r * 0.4), y - h / 4 + (j * h) / 2, (j - 0.5) * w * 0.5, 0));
  // Brown parcel tape round the middle and a FRAGILE label.
  const tape = matte("#c9a86a", 0.5, false);
  shell.add(bx(0.05, h + 0.012, w + 0.012, tape, x, y, 0), bx(l + 0.012, h + 0.012, 0.05, tape, x, y, 0));
  for (const side of [-1, 1]) shell.add(bx(0.12, 0.05, 0.004, glow("#ff4a3a", 0.9), x - l * 0.25, y + h * 0.1, side * (w / 2 + 0.008)));
  return shell;
}

/**
 * The Fleet's rungs (Hedgerow 2 M2): small, chunky silhouettes that read at a glance, one colour per rung so
 * a pop (the model swapping to the next rung down) is obvious even when hundreds are on the lane.
 */
/** Plan item 539: a lorry's cab facing +x, its front at `x`: a rounded shell, a windscreen and side windows, a grille
 * and bumper, two headlights, mirrors; `len` long, `h` tall, `w` wide, standing on y = 0.07 (the axle line). */
function truckCab(x: number, len: number, h: number, w: number, paint: M): THREE.Group {
  const g = new THREE.Group();
  const cx = x - len / 2;
  const y0 = 0.07;
  g.add(rbox(len, h, w, 0.035, paint, cx, y0, 0));
  g.add(box(0.006, h * 0.36, w * 0.82, glass("#3d5c78"), x + 0.002, y0 + h * 0.52, 0));
  // Plan item 757: the screen carried over the roof's front edge, so the field camera sees glass from above.
  g.add(box(len * 0.26, 0.008, w * 0.84, glass("#5f86a8"), x - len * 0.15, y0 + h, 0));
  for (const side of [-1, 1]) {
    g.add(box(len * 0.5, h * 0.3, 0.005, glass("#3d5c78"), cx + len * 0.12, y0 + h * 0.54, side * (w / 2 + 0.002)));
    g.add(ball(0.022, glow("#fff2b0", 2.5), x + 0.004, y0 + h * 0.2, side * w * 0.34, 0));
    g.add(box(0.02, 0.04, 0.012, metal("#3a3d42", 0.5), x - 0.02, y0 + h * 0.62, side * (w / 2 + 0.018)));
  }
  g.add(box(0.008, h * 0.18, w * 0.42, chrome(), x + 0.003, y0 + h * 0.12, 0));
  g.add(box(0.03, 0.035, w * 1.02, metal("#3a3d42", 0.5), x, y0 - 0.02, 0));
  return g;
}

/** Plan item 539: a pair of red tail-lights on a box's back at `x`. */
function tailLights(x: number, y: number, w: number): THREE.Object3D[] {
  return [-1, 1].map((side) => box(0.012, 0.03, 0.04, glow("#ff2a2a", 1.8), x - 0.004, y, side * w * 0.36));
}

export function buildRung(kind: EnemyKind): THREE.Group | null {
  switch (kind) {
    case "courier": {
      // An e-scooter: deck, stem, bars, a rider in teal with a parcel box on the back.
      const g = new THREE.Group();
      g.add(box(0.32, 0.03, 0.08, matte("#2b2b30"), 0, 0.04, 0));
      g.add(cyl(0.015, 0.015, 0.26, chrome(), 0.14, 0.06, 0, 6), box(0.02, 0.02, 0.16, chrome(), 0.14, 0.31, 0));
      for (const x of [-0.13, 0.14]) {
        const wh = rot(cyl(0.045, 0.045, 0.04, matte("#1d1b1b", 0.9, false), x, 0.0, -0.02, 10), Math.PI / 2);
        wh.userData.wheel = 0.045;
        g.add(wh);
      }
      g.add(box(0.1, 0.18, 0.12, matte("#5ec0a8", 0.6), 0, 0.07, 0), ball(0.06, matte("#efd6c4", 0.6), 0.01, 0.33, 0, 1));
      g.add(scaled(ball(0.065, gloss("#5ec0a8"), 0.0, 0.36, 0, 1), 1, 0.6, 1));
      g.add(box(0.12, 0.12, 0.14, matte("#c79a62"), -0.1, 0.18, 0));
      return g;
    }
    case "hatchback": {
      // Plan item 81: the same hatchback body as the Influencer's (it was a van body with a box on top).
      return hatchback("#e8b23a", "#2b2b30");
    }
    case "influencer": {
      // The Influencer (fleet.ts): a pink hatchback with a ring light on a pole through the sunroof. Baked into
      // the instanced rungs, so the ring is a vertex colour, not a light, and a parade costs one draw call.
      // Plan item 81: a real hatchback's profile (bonnet, raked screen, roof, sloped hatch) like its 2D icon; it
      // was a van body with a box on top and read as stacked pink cubes.
      const g = hatchback("#ff86bd", "#ffd6ea");
      g.add(cyl(0.01, 0.01, 0.14, metal("#5a5e63"), -0.07, 0.35, 0, 5));
      // Plan item 469: a thinner, dimmer lamp, so under bloom it reads as a ring light on its pole, not a halo
      // floating over a pink block (a dark housing behind it was tried: it read as a black hoop).
      const ring = mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 16), glow("#ffd6ea", 0.55), -0.07, 0.46, 0);
      ring.rotation.y = Math.PI / 2;
      g.add(ring);
      return g;
    }
    case "pickup": {
      const g = vehicle({ len: 0.6, h: 0.18, w: 0.3, body: "#4f9a3c", stripe: "#f4f6f8", logo: null });
      g.add(box(0.22, 0.12, 0.28, gloss("#4f9a3c"), 0.12, 0.25, 0), box(0.006, 0.08, 0.24, glass(), 0.231, 0.27, 0));
      for (const side of [-1, 1]) g.add(box(0.3, 0.06, 0.02, gloss("#3d7e2e"), -0.16, 0.25, side * 0.14));
      g.add(box(0.12, 0.08, 0.12, matte("#c79a62"), -0.18, 0.25, 0));
      return g;
    }
    case "sprinter": {
      // Plan item 730: a redder violet (was #8a4fd0, hue 267), so on screen it stands 40 degrees+ off the lorries' blue
      // (they sampled 38 apart at l27, and a sealed round read as one fleet of purple boxes).
      const g = vehicle({ len: 0.66, h: 0.34, body: "#a040d0", stripe: "#ffd23f", logo: "#ffd23f" });
      for (const side of [-1, 1]) g.add(box(0.22, 0.05, 0.005, glow("#ffffff", 0.9), -0.14, 0.24, side * 0.153));
      // Plan item 905: the rush van's rear spoiler, as in 2D: a wing across the tail on two struts, its tips past
      // both flanks, so from above its outline parts from the pickup's.
      for (const side of [-1, 1]) g.add(box(0.025, 0.05, 0.02, metal("#3a3d42", 0.5), -0.3, 0.41, side * 0.1));
      g.add(box(0.12, 0.022, 0.48, gloss("#6d3aa8"), -0.32, 0.46, 0), box(0.03, 0.006, 0.46, glow("#ffd23f", 0.9), -0.28, 0.482, 0));
      for (const side of [-1, 1]) g.add(box(0.13, 0.07, 0.008, gloss("#6d3aa8"), -0.32, 0.42, side * 0.24));
      // Plan item 999: a Same-Day yellow stripe down the roof, what the camera sees of it from above.
      g.add(livery(box(0.4, 0.006, 0.07, gloss("#ffd23f"), -0.02, 0.41, 0)));
      return g;
    }
    case "lorry": {
      const g = new THREE.Group();
      // Plan item 730: Hollowell's blue, brighter and bluer than the old navy (#24345e), which went near black and
      // purple beside the Same-Day vans under the warm grade.
      g.add(rbox(0.62, 0.36, 0.34, 0.03, plastic("#1f4a92"), -0.1, 0.1, 0), ...tailLights(-0.41, 0.16, 0.34));
      g.add(truckCab(0.43, 0.2, 0.28, 0.32, gloss("#e9ecef")));
      // Plan item 905: the box runs out over the cab roof (a Luton peak), so side-on it parts from the plated lorry.
      g.add(rbox(0.16, 0.1, 0.34, 0.03, plastic("#1f4a92"), 0.29, 0.36, 0));
      for (const side of [-1, 1]) g.add(box(0.5, 0.05, 0.005, glow("#5ab0ff", 0.7), -0.1, 0.36, side * 0.172));
      // Plan item 647: Hollowell's mark on the box, as on the vans: a pale panel with the lit ring through both flanks
      // (one mesh each, through the box), and the mark on the back doors the gate's queue shows.
      const cream = matte("#fbf7ee", 0.45);
      g.add(livery(box(0.3, 0.15, 0.35, cream, -0.12, 0.18, 0)));
      g.add(livery(rot(cyl(0.05, 0.05, 0.356, glow("#5ab0ff", 2), -0.2, 0.255 - 0.178, 0, 14), Math.PI / 2)));
      g.add(livery(rot(cyl(0.028, 0.028, 0.36, cream, -0.2, 0.255 - 0.18, 0, 12), Math.PI / 2)));
      g.add(livery(box(0.008, 0.15, 0.16, cream, -0.414, 0.2, 0)), livery(box(0.012, 0.07, 0.07, glow("#5ab0ff", 2), -0.416, 0.24, 0)));
      // Plan item 999: the game's camera looks down on the fleet, so the mark goes on the box's roof too: a cream panel
      // with Hollowell's lit ring, which is what a player sees of a lorry (its flanks are edge-on from above).
      g.add(livery(box(0.42, 0.006, 0.26, cream, -0.12, 0.46, 0)));
      g.add(livery(cyl(0.078, 0.078, 0.008, glow("#5ab0ff", 2), -0.12, 0.466, 0, 18)));
      g.add(livery(cyl(0.044, 0.044, 0.01, cream, -0.12, 0.468, 0, 14)));
      for (const x of [-0.3, -0.12, 0.33]) for (const side of [-1, 1]) g.add(wheel(0.07, x, side * 0.16));
      g.add(box(0.7, 0.04, 0.3, matte("#26282d", 0.6, false), 0.02, 0.04, 0));
      return g;
    }
    case "steel": {
      // The Plated Lorry: a riveted steel box on the lorry's chassis.
      const g = new THREE.Group();
      g.add(rbox(0.66, 0.38, 0.36, 0.025, metal("#7d8894", 0.28), -0.1, 0.11, 0), ...tailLights(-0.43, 0.17, 0.36));
      for (const x of [-0.38, -0.24, -0.1, 0.04, 0.18]) for (const side of [-1, 1]) g.add(ball(0.014, chrome(), x, 0.42, side * 0.182, 0));
      for (const side of [-1, 1]) g.add(box(0.62, 0.03, 0.006, metal("#5a636d", 0.4), -0.1, 0.26, side * 0.182));
      g.add(truckCab(0.45, 0.2, 0.28, 0.32, metal("#5a636d", 0.4)));
      // Plan item 905: its armour stands out of its outline, as in 2D (the artic's box and its overlapped 0.91 at a
      // 24 px cell): three raked skirt plates jut past each flank, a plough wedge ahead of the cab, a stepped plate
      // on the box's roof.
      const plate = metal("#5f6973", 0.35);
      for (const side of [-1, 1])
        for (const x of [-0.33, -0.1, 0.13]) g.add(rot(box(0.19, 0.17, 0.02, plate, x, 0.1, side * 0.225), side * 0.38));
      for (const side of [-1, 1]) g.add(rot(box(0.02, 0.24, 0.24, plate, 0.53, 0.04, side * 0.085), 0, -side * 0.62, 0));
      g.add(box(0.5, 0.05, 0.3, plate, -0.14, 0.49, 0), box(0.3, 0.06, 0.22, metal("#7d8894", 0.3), -0.18, 0.54, 0));
      // Plan item 999: what the field camera sees of it is that roof, so it carries the hazard marks of an armoured
      // truck: a yellow edge down each side of the lower plate, and dark seams across the upper one.
      for (const side of [-1, 1]) g.add(livery(box(0.48, 0.006, 0.03, gloss("#f2c230"), -0.14, 0.54, side * 0.13)));
      for (const x of [-0.26, -0.18, -0.1]) g.add(livery(box(0.008, 0.004, 0.22, matte("#3a4048", 0.5), x, 0.6, 0)));
      for (const x of [-0.32, -0.12, 0.35]) for (const side of [-1, 1]) g.add(wheel(0.075, x, side * 0.17));
      g.add(box(0.74, 0.04, 0.3, matte("#26282d", 0.6, false), 0.02, 0.04, 0));
      return g;
    }
    case "artic": {
      // The Artic: a bubble-wrapped cab pulling a frost-box trailer.
      const g = new THREE.Group();
      // Plan item 905: a longer trailer and a narrower tractor cab with the coupling showing between them (its
      // outline overlapped the box lorry's by 0.87 from above): an artic reads as two parts.
      g.add(rbox(0.8, 0.36, 0.34, 0.03, gloss("#dfe9f2", 0.2), -0.3, 0.12, 0), ...tailLights(-0.7, 0.18, 0.34));
      for (const side of [-1, 1]) g.add(box(0.74, 0.05, 0.006, glow("#6fd0f0", 0.9), -0.3, 0.4, side * 0.172));
      g.add(box(0.16, 0.06, 0.3, matte("#9fb6c8", 0.6), -0.3, 0.5, 0));
      g.add(truckCab(0.43, 0.22, 0.3, 0.24, gloss("#9fd3ff", 0.1)));
      for (const x of [-0.62, -0.46, 0.0, 0.32]) for (const side of [-1, 1]) g.add(wheel(0.07, x, side * (x < -0.3 ? 0.16 : 0.12)));
      g.add(box(0.26, 0.04, 0.3, matte("#26282d", 0.6, false), -0.56, 0.04, 0), box(0.58, 0.04, 0.12, matte("#26282d", 0.6, false), 0.12, 0.04, 0));
      g.add(cyl(0.05, 0.05, 0.03, metal("#3b3f44", 0.5), 0.12, 0.08, 0, 10));
      return g;
    }
    case "skip": {
      // A skip lorry: amber cab, a deep steel skip on a flatbed.
      const g = new THREE.Group();
      g.add(truckCab(0.46, 0.2, 0.3, 0.34, gloss("#e0a82e")));
      g.add(box(0.7, 0.04, 0.34, metal("#3b3f44", 0.5), -0.1, 0.1, 0));
      g.add(box(0.56, 0.28, 0.32, metal("#b9831a", 0.3), -0.1, 0.26, 0), box(0.58, 0.03, 0.34, metal("#8a5f0e", 0.3), -0.1, 0.42, 0));
      for (const x of [-0.4, -0.2, 0.34]) for (const side of [-1, 1]) g.add(wheel(0.07, x, side * 0.17));
      return g;
    }
    case "crane": {
      // A mobile crane: yellow carrier, cab, and a lattice boom with a hook.
      const g = new THREE.Group();
      g.add(box(0.8, 0.14, 0.34, gloss("#d9a21b"), -0.05, 0.14, 0), box(0.2, 0.22, 0.3, gloss("#2a2b31", 0.3), 0.3, 0.3, 0));
      g.add(rot(box(0.9, 0.04, 0.05, metal("#8a96a3", 0.4), -0.1, 0.55, 0), 0.5));
      g.add(box(0.012, 0.3, 0.012, metal("#3b3f44"), 0.3, 0.55, 0));
      for (const x of [-0.4, -0.15, 0.1, 0.34]) for (const side of [-1, 1]) g.add(wheel(0.07, x, side * 0.18));
      return g;
    }
    case "execcar": {
      // An Exec Car: a long black limousine with a gold stripe.
      const g = new THREE.Group();
      g.add(rbox(0.9, 0.16, 0.3, 0.04, gloss("#15171c", 0.2), 0, 0.07, 0), rbox(0.42, 0.12, 0.26, 0.04, gloss("#15171c", 0.2), -0.05, 0.21, 0));
      for (const side of [-1, 1]) g.add(box(0.36, 0.07, 0.005, glass("#3d5c78"), -0.05, 0.245, side * 0.131), ball(0.022, glow("#fff2b0", 2.5), 0.45, 0.15, side * 0.1, 0), ...tailLights(-0.45, 0.15, 0.3));
      for (const side of [-1, 1]) g.add(box(0.8, 0.02, 0.006, glow("#d4ae58", 0.9), 0, 0.17, side * 0.153));
      g.add(box(0.005, 0.07, 0.22, glass("#3d5c78"), 0.165, 0.235, 0));
      // Plan item 999: the field camera sees its black roof, so the gold pinstripes run over it too.
      for (const side of [-1, 1]) g.add(livery(box(0.36, 0.004, 0.012, glow("#d4ae58", 0.9), -0.05, 0.33, side * 0.08)));
      for (const x of [-0.3, 0.3]) for (const side of [-1, 1]) g.add(wheel(0.07, x, side * 0.15));
      return g;
    }
    case "borer": {
      // A Tunnel Borer: a segmented drum with a red cutter head.
      const g = new THREE.Group();
      g.add(rot(cyl(0.22, 0.22, 0.7, metal("#7a828c", 0.3), -0.1, 0.25, 0, 14), Math.PI / 2));
      g.add(rot(cyl(0.26, 0.04, 0.18, metal("#c43b2f", 0.4), 0.34, 0.25, 0, 14), Math.PI / 2));
      for (const side of [-1, 1]) g.add(box(0.8, 0.1, 0.1, matte("#1d1b1b", 0.9, false), 0, 0.05, side * 0.2));
      return g;
    }
    case "plantdozer": {
      // A Bulldozer: yellow body on tracks, a cab, and a steel blade out front.
      const g = new THREE.Group();
      g.add(box(0.7, 0.22, 0.36, gloss("#f2c230"), -0.02, 0.16, 0), box(0.28, 0.24, 0.3, gloss("#2a2b31", 0.3), -0.1, 0.38, 0), box(0.006, 0.14, 0.24, glass(), 0.045, 0.4, 0));
      for (const side of [-1, 1]) g.add(box(0.8, 0.14, 0.1, matte("#1d1b1b", 0.9, false), 0, 0.07, side * 0.24));
      g.add(box(0.06, 0.34, 0.62, metal("#8a96a3", 0.4), 0.46, 0.2, 0));
      for (const side of [-1, 1]) g.add(box(0.14, 0.04, 0.04, metal("#5a5e63"), 0.4, 0.12, side * 0.18));
      return g;
    }
    case "transporter": {
      // The Car Transporter: a red cab and two open decks with cars on board.
      const g = new THREE.Group();
      g.add(truckCab(0.51, 0.22, 0.3, 0.32, gloss("#b23a3a")));
      // Plan item 905: each deck two side rails and a few cross bars, not a solid plate, so from above the cars on
      // board stand apart with the road between them and its outline parts from the box lorries'.
      for (const y of [0.14, 0.36]) {
        for (const side of [-1, 1]) g.add(box(0.8, 0.03, 0.03, metal("#3b3f44", 0.5), -0.14, y, side * 0.15));
        for (const x of [-0.52, -0.14, 0.24]) g.add(box(0.03, 0.03, 0.3, metal("#3b3f44", 0.5), x, y, 0));
      }
      for (const x of [-0.5, -0.14, 0.22]) for (const side of [-1, 1]) g.add(box(0.02, 0.24, 0.02, metal("#3b3f44", 0.5), x, 0.26, side * 0.15));
      for (const [x, y, c] of [[-0.36, 0.2, "#e8b23a"], [0.06, 0.2, "#4f9a3c"], [-0.36, 0.42, "#f4f6f8"], [0.06, 0.42, "#e8b23a"]] as const) g.add(rbox(0.3, 0.09, 0.22, 0.03, gloss(c), x, y, 0), box(0.12, 0.05, 0.2, glass("#3d5c78"), x - 0.02, y + 0.07, 0));
      for (const x of [-0.46, -0.3, 0.4]) for (const side of [-1, 1]) g.add(wheel(0.07, x, side * 0.16));
      return g;
    }
    case "quad": {
      const g = new THREE.Group();
      g.add(box(0.3, 0.08, 0.3, gloss("#f08a3c", 0.3), 0, 0, 0));
      for (const [x, z] of [[0.2, 0.2], [-0.2, 0.2], [0.2, -0.2], [-0.2, -0.2]] as const) {
        g.add(cyl(0.03, 0.03, 0.04, metal("#3b3f44"), x, 0.05, z, 8));
        // Plan item 657: the rotors a dark blur, a little smaller: pale full discs read as a pile of plates, not drones.
        g.add(mesh(geo("quadrotor", () => new THREE.CylinderGeometry(0.09, 0.09, 0.005, 12)), matte("#5d666e", 0.5), x, 0.1, z));
      }
      g.add(box(0.2, 0.14, 0.2, matte("#c79a62"), 0, -0.2, 0), box(0.21, 0.03, 0.03, matte("#e0c48a"), 0, -0.13, 0));
      // Plan item 999: Hollowell's ring on top, as on the box lorry's roof: from the field camera the quad is its top.
      g.add(livery(cyl(0.085, 0.085, 0.006, matte("#fbf7ee", 0.45), 0, 0.08, 0, 16)));
      g.add(livery(cyl(0.062, 0.062, 0.008, glow("#5ab0ff", 2), 0, 0.083, 0, 16)));
      g.add(livery(cyl(0.034, 0.034, 0.01, matte("#fbf7ee", 0.45), 0, 0.085, 0, 12)));
      return g;
    }
    default:
      return null;
  }
}

export function buildEnemy(kind: EnemyKind): THREE.Group {
  let g: THREE.Group;
  switch (kind) {
    case "courier":
    case "hatchback":
    case "pickup":
    case "sprinter":
    case "lorry":
    case "quad":
    case "steel":
    case "artic":
    case "transporter":
    case "skip":
    case "plantdozer":
    case "crane":
    case "execcar":
    case "borer":
      g = buildRung(kind)!;
      break;
    case "van":
      g = vehicle({ len: 0.62, h: 0.3, body: "#f4f6f8", stripe: C.teal });
      g.add(box(0.3, 0.015, 0.22, metal("#5a5e63"), -0.12, 0.38, 0));
      break;
    case "wrapped": {
      g = vehicle({ len: 0.62, h: 0.3, body: "#f4f6f8", stripe: C.teal });
      const shield = bubbleWrap(0.7, 0.36, 0.38, -0.005, 0.07 + 0.17);
      g.add(shield);
      g.userData.shield = shield;
      break;
    }
    case "phantom":
      g = vehicle({ len: 0.62, h: 0.3, body: "#2a2b30", cab: "#202126", matteBody: true, logo: null });
      for (const side of [-1, 1]) g.add(ball(0.025, glow("#ff3b30", 3), 0.31, 0.2, side * 0.1, 0));
      break;
    case "truck":
      g = vehicle({ len: 0.78, h: 0.36, body: "#d93a2f", stripe: "#ffe66b", wheels: 3 });
      for (const side of [-1, 1]) g.add(cyl(0.015, 0.015, 0.22, chrome(), 0.17, 0.2, side * 0.13, 6));
      break;
    case "tender":
      g = vehicle({ len: 0.7, h: 0.24, body: "#8fb8d6", cab: "#d9e6ef", stripe: "#2f5a7a" });
      g.add(box(0.1, 0.03, 0.18, glow("#5ab0ff", 2), 0.25, 0.27, 0));
      break;
    case "director":
      g = vehicle({ len: 0.82, h: 0.22, body: "#16181d", cab: "#16181d", stripe: C.gold });
      for (const side of [-1, 1]) g.add(cyl(0.004, 0.004, 0.08, chrome(), 0.38, 0.22, side * 0.12, 4), box(0.05, 0.03, 0.003, glow(C.gold, 1.2), 0.405, 0.27, side * 0.12));
      break;
    case "clinic":
      g = vehicle({ len: 0.72, h: 0.36, body: "#f7fbfa", stripe: "#7fd1b9", wheels: 3 });
      g.add(box(0.06, 0.16, 0.005, glow("#2fd19c", 2), -0.1, 0.18, 0.16), box(0.16, 0.06, 0.005, glow("#2fd19c", 2), -0.1, 0.23, 0.16));
      g.add(box(0.06, 0.16, 0.005, glow("#2fd19c", 2), -0.1, 0.18, -0.16), box(0.16, 0.06, 0.005, glow("#2fd19c", 2), -0.1, 0.23, -0.16));
      g.add(box(0.12, 0.03, 0.2, glow("#5ab0ff", 2), 0.26, 0.35, 0));
      break;
    case "boss":
      g = vehicle({ len: 0.72, h: 0.36, body: "#16171c", cab: "#22232a", stripe: C.gold, wheels: 3 });
      g.add(crown(0.5, 0.09));
      g.add(box(0.012, 0.12, 0.24, chrome("#e8d9a8"), 0.365, 0.08, 0));
      break;
    case "convoy":
      g = vehicle({ len: 0.84, h: 0.38, body: "#d93a2f", stripe: "#ffe66b", wheels: 4 });
      g.add(crown(0.52, 0.09));
      for (const side of [-1, 1]) g.add(cyl(0.015, 0.015, 0.24, chrome(), 0.19, 0.22, side * 0.13, 6));
      break;
    case "bus":
      g = vehicle({ len: 0.9, h: 0.4, body: "#f2f4f7", stripe: "#d93a2f", wheels: 3, logo: "#2a6fd9" });
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) g.add(box(0.08, 0.09, 0.005, glow("#bfe0ff", 1.1), -0.4 + i * 0.1, 0.3, side * 0.155));
      g.add(box(0.005, 0.05, 0.2, glow("#ffb02a", 1.6), 0.452, 0.4, 0));
      break;
    case "board":
      g = vehicle({ len: 0.96, h: 0.24, body: "#16181d", cab: "#16181d", stripe: C.gold, wheels: 3 });
      for (let i = 0; i < 4; i++) g.add(ball(0.045, matte("#e9d7c7"), -0.3 + i * 0.13, 0.38, 0, 1), box(0.06, 0.06, 0.08, matte("#2b2b30"), -0.3 + i * 0.13, 0.3, 0));
      g.add(crown(0.48, 0.08));
      break;
    case "ship": {
      g = new THREE.Group();
      const hull = new THREE.Shape();
      hull.moveTo(-0.45, 0.24);
      hull.lineTo(0.48, 0.24);
      hull.lineTo(0.38, 0.06);
      hull.lineTo(-0.42, 0.06);
      hull.lineTo(-0.45, 0.24);
      const h = mesh(new THREE.ExtrudeGeometry(hull, { depth: 0.3, bevelEnabled: false }), gloss("#2f5a7a"), 0, 0, -0.15);
      g.add(h);
      g.add(box(0.94, 0.03, 0.31, gloss("#d93a2f"), 0.01, 0.06, 0));
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) g.add(disc(0.018, 0.006, glow("#ffe6a0", 1.4), -0.3 + i * 0.15, 0.17, side * 0.152, 8));
      const cols = ["#d93a2f", C.teal, "#f2c94c", "#5b6f8a"];
      for (let i = 0; i < 6; i++) g.add(box(0.17, 0.11, 0.26, matte(cols[i % 4]!, 0.6), -0.32 + (i % 3) * 0.18, 0.24 + Math.floor(i / 3) * 0.11, 0));
      g.add(box(0.14, 0.26, 0.24, gloss("#f4f6f8"), 0.3, 0.24, 0));
      g.add(box(0.12, 0.04, 0.005, glow("#bfe8ff", 1.5), 0.3, 0.42, 0.122));
      g.add(cyl(0.035, 0.04, 0.12, gloss("#16181d"), 0.3, 0.5, 0, 8), cyl(0.041, 0.041, 0.025, glow(C.teal, 1.5), 0.3, 0.58, 0, 8));
      const wheels: THREE.Object3D[] = [];
      for (let i = 0; i < 4; i++)
        for (const side of [-1, 1]) {
          const wh = wheel(0.06, -0.33 + i * 0.22, side * 0.15);
          g.add(wh);
          wheels.push(wh);
        }
      g.userData.wheels = wheels;
      break;
    }
    case "bulldozer":
    case "megadozer": {
      g = new THREE.Group();
      g.add(box(0.5, 0.12, 0.34, matte("#2f2f2f", 0.9), -0.04, 0, 0));
      // Track rollers along both sides.
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) g.add(at(rot(cyl(0.04, 0.04, 0.02, metal("#5a5e63"), 0, -0.01, 0, 8), Math.PI / 2), -0.22 + i * 0.12, 0.06, side * 0.175));
      g.add(box(0.38, 0.22, 0.28, gloss("#f2b51f", 0.15), -0.06, 0.12, 0));
      g.add(box(0.2, 0.2, 0.22, gloss("#f2b51f", 0.15), -0.12, 0.34, 0));
      g.add(box(0.21, 0.1, 0.18, glass(), -0.12, 0.42, 0));
      g.add(box(0.05, 0.22, 0.42, metal("#9aa0a6", 0.35), 0.28, 0.02, 0));
      for (let i = 0; i < 5; i++) g.add(cone(0.02, 0.04, metal("#9aa0a6", 0.35), 0.31, 0, -0.17 + i * 0.085, 4));
      for (const side of [-1, 1]) g.add(rot(box(0.18, 0.025, 0.025, metal("#5a5e63"), 0.18, 0.1, side * 0.15), 0, 0, -0.3));
      g.add(cyl(0.018, 0.018, 0.2, iron(), 0.04, 0.34, 0.08, 6), box(0.14, 0.04, 0.2, gloss("#16181d"), -0.12, 0.54, 0));
      g.add(box(0.15, 0.025, 0.006, glow(C.teal, 1.2), -0.06, 0.24, 0.142), box(0.15, 0.025, 0.006, glow(C.teal, 1.2), -0.06, 0.24, -0.142));
      if (kind === "megadozer") g.add(crown(0.62, 0.08));
      g.add(ball(0.025, glow("#ff9a1a", 3), -0.12, 0.6, 0, 0));
      break;
    }
    case "carrier":
    case "drone": {
      g = new THREE.Group();
      g.add(box(0.26, 0.07, 0.26, gloss("#e6eaee", 0.2), 0, 0, 0));
      g.add(scaled(ball(0.1, gloss("#e6eaee", 0.2), 0, 0.07, 0, 1), 1, 0.45, 1));
      const rotors: THREE.Object3D[] = [];
      for (const [x, z] of [
        [0.18, 0.18],
        [-0.18, 0.18],
        [0.18, -0.18],
        [-0.18, -0.18],
      ] as const) {
        g.add(box(0.2, 0.02, 0.02, metal("#5a5e63"), x / 2, 0.04, z / 2).rotateY(Math.atan2(z, x)));
        g.add(cyl(0.025, 0.025, 0.04, metal("#3b3f44"), x, 0.04, z, 8));
        const r = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.005, 12), new THREE.MeshBasicMaterial({ color: "#cfd6dc", transparent: true, opacity: 0.35 }), x, 0.08, z);
        g.add(r);
        rotors.push(r);
      }
      g.userData.rotors = rotors;
      g.add(ball(0.02, glow("#ff3b30", 3), 0.13, 0.03, 0, 0));
      g.add(ball(0.025, gloss("#16181d", 0.2), 0.12, -0.02, 0, 0), ball(0.012, glow("#7fd6ff", 2.5), 0.14, -0.02, 0, 0));
      g.add(box(0.14, 0.11, 0.14, matte("#c79a62"), 0, -0.16, 0));
      g.add(box(0.145, 0.02, 0.145, glow(C.teal, 0.6), 0, -0.12, 0));
      for (const x of [-0.06, 0.06]) g.add(box(0.006, 0.12, 0.006, metal("#5a5e63"), x, -0.08, 0));
      if (kind === "carrier") g.scale.setScalar(1.7);
      break;
    }
    case "influencer": {
      g = new THREE.Group();
      g.add(box(0.36, 0.02, 0.08, metal("#5a5e63"), 0, 0.06, 0));
      for (const x of [-0.16, 0.16]) {
        const w = cyl(0.05, 0.05, 0.03, matte("#1d1b1b"), x, 0.05, 0, 10);
        w.rotation.x = Math.PI / 2;
        w.position.y = 0.05;
        g.add(w);
      }
      g.add(cyl(0.012, 0.012, 0.4, metal("#5a5e63"), 0.15, 0.06, 0, 5));
      const p = person("#f27ab0", "#f3d2c1", "#ffd6ea", "#e8c27a");
      p.position.y = 0.08;
      g.add(p);
      const ring = mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 20), glow("#ffd6ea", 3), 0.16, 0.8, 0);
      ring.rotation.y = Math.PI / 2;
      g.add(ring);
      g.add(box(0.012, 0.09, 0.05, glow("#bfe8ff", 2), 0.16, 0.76, 0));
      g.userData.legs = p.userData.legs;
      break;
    }
    case "blimp": {
      g = new THREE.Group();
      const env = mesh(new THREE.SphereGeometry(0.42, 20, 12), gloss("#f27ab0", 0.1), 0, 0.3, 0);
      env.scale.set(1, 0.48, 0.48);
      g.add(env);
      for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const fin = box(0.14, 0.12, 0.01, gloss("#e05a98", 0.1), -0.42, 0.24, 0);
        fin.rotation.x = r;
        g.add(fin);
      }
      g.add(box(0.36, 0.18, 0.005, glow("#ffffff", 1.6), 0, 0.28, 0.2), box(0.36, 0.18, 0.005, glow("#ffffff", 1.6), 0, 0.28, -0.2));
      g.add(box(0.2, 0.07, 0.1, gloss("#f4f6f8"), 0, 0.06, 0));
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) g.add(box(0.04, 0.03, 0.004, glow("#bfe8ff", 1.4), -0.06 + i * 0.06, 0.09, side * 0.052));
      for (const x of [-0.06, 0.06]) g.add(cyl(0.004, 0.004, 0.1, metal("#5a5e63"), x, 0.12, 0, 4));
      g.add(crown(0.56, 0.08));
      break;
    }
    case "lawyer":
      g = person("#4a5260", "#efd6c4", "#7a1f2a", "#9a9aa0");
      g.add(box(0.12, 0.09, 0.03, matte("#3a2a24"), 0.02, 0.1, 0.13), box(0.04, 0.012, 0.012, metal(C.gold, 0.3), 0.02, 0.19, 0.13));
      break;
    case "rival":
      g = vehicle({ len: 0.5, h: 0.24, body: "#c9a227", stripe: "#7a5a12" });
      g.add(box(0.06, 0.2, 0.2, gloss("#2a2b30"), 0.12, 0.28, 0), box(0.08, 0.025, 0.3, metal("#9aa0a6", 0.3), 0.18, 0.4, 0));
      break;
    case "lobbyist":
      g = person("#2f4a3c", "#efd6c4", "#d4b24a", "#9a9aa0");
      g.add(box(0.12, 0.09, 0.03, matte("#8a5a2a"), 0.02, 0.1, 0.13), box(0.04, 0.012, 0.012, metal(C.gold, 0.3), 0.02, 0.19, 0.13));
      break;
    case "swarm": {
      g = new THREE.Group();
      const legsAll: THREE.Object3D[] = [];
      for (let i = 0; i < 5; i++) {
        const p = person("#2f343c", "#efd6c4", i % 2 ? C.teal : "#c4433a");
        p.position.set((i % 3) * 0.17 - 0.17, 0, Math.floor(i / 3) * 0.2 - 0.1);
        p.scale.setScalar(0.8);
        g.add(p);
        legsAll.push(p.userData.legs as THREE.Object3D);
      }
      g.add(crown(0.56, 0.07));
      g.userData.legsAll = legsAll;
      break;
    }
    case "hollowcandor":
    case "candor":
    case "remnant": {
      g = new THREE.Group();
      const R = kind === "hollowcandor" ? 0.32 : kind === "candor" ? 0.26 : 0.17;
      const core =
        kind === "remnant"
          ? mesh(new THREE.OctahedronGeometry(R, 0), chrome("#9aa3b5"), 0, R, 0)
          : mesh(new THREE.SphereGeometry(R, 24, 16), chrome(kind === "hollowcandor" ? "#c8ccd8" : "#e4e8f0"), 0, R, 0);
      g.add(core);
      const eye = mesh(new THREE.SphereGeometry(R * 0.3, 16, 10), glow(kind === "hollowcandor" ? "#ff2a2a" : "#2ae0d0", 4), R * 0.82, R * 1.05, 0);
      eye.scale.set(0.5, 1, 1);
      g.add(eye);
      // A seam round the equator and a little pedestal of light under it.
      g.add(ring(R * 1.005, 0.008, glow(kind === "hollowcandor" ? "#ff5a3a" : "#5ae0f0", 1), 0, R, 0, 32));
      g.add(cyl(R * 0.5, R * 0.7, 0.02, glow(kind === "hollowcandor" ? "#ff5a3a" : "#5ae0f0", 0.8), 0, 0, 0, 16));
      if (kind !== "remnant") {
        const rings = new THREE.Group();
        for (let i = 0; i < (kind === "hollowcandor" ? 3 : 2); i++) {
          const ring = mesh(new THREE.TorusGeometry(R * (1.25 + i * 0.18), 0.012, 6, 40), glow(kind === "hollowcandor" ? "#ff5a3a" : "#5ae0f0", 1.5), 0, R, 0);
          ring.rotation.x = Math.PI / 2 + i * 0.5;
          rings.add(ring);
        }
        g.add(rings);
        g.userData.rings = rings;
      }
      if (kind === "hollowcandor") g.add(crown(R * 2.15, 0.12));
      break;
    }
  }
  bake(g);
  const root = new THREE.Group();
  g.scale.multiplyScalar(enemyScale(kind));
  root.add(g);
  root.userData.inner = g;
  root.userData.kind = kind;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return root;
}

// ---- Cath ----

/** Plan item 208: her figure's heights (model units, feet at 0): the hip, the shoulders and her head's centre. */
export const CATH_HIP_Y = 0.46;
export const CATH_SHOULDER_Y = 0.77;
export const CATH_HEAD_Y = 1.03;
const CATH_HEAD_SCALE = 0.84;
/** Plan item 310: her face sphere's radius, before cathFaceGeo shapes it (the painted features are laid out on it). */
const FACE_R = 0.13;

// Her hair, from OWNER.md and the shared Cath art (shared/cath/cath.ts): deep brown-black with a warm shine band.
const HAIR = { deep: "#1A110E", base: "#2E211C", mid: "#4A362D", shine: "#7E5D4D", glint: "#B48C76" };
const SKIN = "#F7DCCB";

/**
 * A lock of long hair hanging down from y = 0: a tapered, flattened tube (x is its thickness, z its width) with
 * soft waves along its length and a gentle outward curl at the tips. Vertex colours shade it from the crown
 * down to darker ends, with a light shine band near the top, so the layers read without extra materials.
 * Plan item 904: the waves are her bible's long waves, not a ripple: the lock snakes sideways (z) as well as in and
 * out, so its outline scallops against the field, and every wave's crest catches a warm glint (the 2D art's
 * glint strokes), so the hair reads as waved strands, not one dark block. `waves` is how many along its length.
 */
function hairLock(len: number, width: number, thick: number, wave: number, curl: number, shine = 0.22, waves = 2.3, sway = 0): THREE.BufferGeometry {
  return geo(`hairlock904${len},${width},${thick},${wave},${curl},${shine},${waves},${sway}`, () => {
    // A lathe profile: rounded over the crown, full through the length, tapering to a soft tip.
    const prof: THREE.Vector2[] = [];
    // Plan item 904: 11 rows of 6 sides (item 310's 6 rows of 5 could not carry a wave and its crest band).
    const ROWS = 11;
    for (let i = 0; i <= ROWS; i++) {
      const k = i / ROWS;
      const r = k < 0.1 ? Math.sqrt(Math.max(0.0001, k / 0.1)) : k > 0.93 ? 0.45 * Math.sqrt(Math.max(0, (1 - k) / 0.07)) : 1 - 0.5 * ((k - 0.1) / 0.83);
      prof.push(new THREE.Vector2(Math.max(0.001, r), -k * len));
    }
    const g = new THREE.LatheGeometry(prof.reverse(), 6);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const base = new THREE.Color(HAIR.base);
    const deep = new THREE.Color(HAIR.deep);
    const mid = new THREE.Color(HAIR.mid);
    const sh = new THREE.Color(HAIR.shine);
    const glint = new THREE.Color(HAIR.glint);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = -pos.getY(i) / len; // 0 at the crown, 1 at the tips
      const sx = pos.getX(i);
      const sz = pos.getZ(i);
      const ph = k * Math.PI * 2 * waves;
      // Flatten into a curtain, slightly thicker in the middle of its width.
      let x = sx * thick * (0.75 + 0.25 * Math.cos(sz * 1.4));
      // The waves grow from the crown (straight at the root, full by a third of the way down).
      const grow = Math.min(1, k * 3);
      let z = sz * width * (1 + 0.12 * Math.sin(ph + 1.2) * grow);
      x += Math.sin(ph + sz * 1.7) * wave * grow + -curl * k * k;
      z += Math.sin(ph) * (sway || wave * 0.9) * grow;
      pos.setXYZ(i, x, pos.getY(i), z);
      c.copy(mid).lerp(base, Math.min(1, k * 1.6)).lerp(deep, Math.max(0, k - 0.45) * 1.4);
      // The shine band runs across the outer face (the back, -x) a little below the crown.
      const band = Math.max(0, 1 - Math.abs(k - shine) / 0.07) * Math.max(0, -sx);
      c.lerp(sh, band * 0.85);
      // Each wave's crest (where the lock bulges out toward the light) a warm glint, its trough a shade deeper.
      const crest = Math.cos(ph - 0.5);
      const face = 0.55 + 0.45 * Math.abs(sx);
      if (crest > 0) c.lerp(k < 0.75 ? glint : sh, Math.pow(crest, 3) * 0.62 * face * grow);
      else c.lerp(deep, -crest * 0.45 * grow);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  });
}

let hairMat: THREE.MeshStandardMaterial | null = null;
/** Glossy hair: smooth-shaded so the sun leaves a soft highlight along each layer. */
function hairMaterial(): THREE.MeshStandardMaterial {
  hairMat ??= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }), { shared: true });
  return hairMat;
}

/** The pasture-green leaf clip she wears in her hair (VISION: "a cute touch"): a cupped leaf with a pale midrib. */
function leafClip(): THREE.Group {
  const leaf = scaled(ball(1, gloss("#5B7F3A", 0.05), 0, 0, 0, 0), 0.012, 0.042, 0.022);
  const rib = scaled(ball(1, matte("#86AC5B", 0.6), 0.006, 0, 0, 0), 0.005, 0.034, 0.004);
  return group(leaf, rib);
}

/** An arm hanging from the shoulder: the upper sleeve, an elbow joint, a rolled-up forearm and a hand. */
function cathArm(sleeveM: M, cuffM: M, skinM: M): { shoulder: THREE.Group; elbow: THREE.Group; hand: THREE.Group } {
  const shoulder = new THREE.Group();
  shoulder.add(mesh(geo("cathShoulder310", () => new THREE.SphereGeometry(0.03, 7, 4)), sleeveM, 0, -0.005, 0));
  // Plan item 208: a longer upper arm, for her taller figure.
  shoulder.add(cyl(0.026, 0.023, 0.17, sleeveM, 0, -0.17, 0, 6));
  const elbow = new THREE.Group();
  elbow.position.y = -0.17;
  elbow.add(ball(0.023, sleeveM, 0, 0, 0, 0));
  // The sleeve is rolled to just below the elbow: a cuff, then her forearm.
  elbow.add(cyl(0.023, 0.022, 0.04, sleeveM, 0, -0.04, 0, 6));
  elbow.add(cyl(0.027, 0.027, 0.022, cuffM, 0, -0.052, 0, 6));
  elbow.add(cyl(0.017, 0.014, 0.075, skinM, 0, -0.112, 0, 6));
  const hand = new THREE.Group();
  hand.position.y = -0.115;
  // Plan item 310: a slim hand, not a ball: a flat palm tapering to the fingers, and a thumb set forward.
  hand.add(scaled(mesh(geo("cathPalm310", () => new THREE.SphereGeometry(0.02, 6, 5)), skinM, 0, -0.016, 0), 0.62, 1.45, 1));
  const thumb = scaled(mesh(geo("cathThumb310", () => new THREE.OctahedronGeometry(0.009)), skinM, 0.011, -0.01, 0), 0.9, 1.7, 0.9);
  thumb.rotation.z = 0.5;
  hand.add(thumb);
  elbow.add(hand);
  shoulder.add(elbow);
  return { shoulder, elbow, hand };
}

/**
 * Cath: an olive field jacket over a cream blouse, slim trousers, boots, a rolling pin; her head is her
 * portrait. She faces +X. The renderer animates `arm`/`elbow`/`wrist` (the rolling-pin arm), `arm2`/`elbow2`
 * (the free arm, which throws the pies; `pie` is the one in its hand), `legs`, `hair` (layers of her long back hair, each on its own pivot
 * so they sway out of step) and `locks` (the front locks framing her face).
 */
export function buildCath(faceTexture: THREE.Texture | null): THREE.Group {
  const root = new THREE.Group();
  const fig = new THREE.Group();
  root.add(fig);
  const legs: THREE.Object3D[] = [];
  const o = wornOutfit();
  // Plan item 284: smooth-shaded cloth (flat facets read as a boxy mannequin at the field camera).
  const trousersM = matte(o.trousers, 0.7, false).clone();
  const bootsM = matte(o.boots, 0.5).clone();
  const jacketM = matte(o.jacket, 0.7, false).clone();
  const blouseM = matte(o.blouse, 0.5).clone();
  const sleeveM = matte(o.sleeve, 0.7, false).clone();
  const skinM = matte(SKIN, 0.6, false);
  // Plan item 102: her parts are named (the materials survive the merges and her lift), so tests and shots can find them.
  jacketM.name = "jacket";
  sleeveM.name = "sleeve";
  blouseM.name = "blouse";
  root.userData.dress = { id: o.id, mats: { trousers: trousersM, boots: bootsM, jacket: jacketM, blouse: blouseM, sleeve: sleeveM } };
  // Plan item 208: her figure to the character bible, about five heads tall (it was a chibi, the head a third of
  // her height): long legs from the hip, a fitted jacket to the hip with its collar up, a cream blouse, pearls.
  for (const z of [-0.045, 0.045]) {
    const leg = new THREE.Group();
    leg.position.set(0, CATH_HIP_Y, z);
    // Plan item 310: tailored, full at the thigh and narrowing to the ankle (they widened downward, like poles).
    leg.add(cyl(0.036, 0.025, CATH_HIP_Y - 0.04, trousersM, 0, -CATH_HIP_Y + 0.04, 0, 7));
    leg.add(box(0.075, 0.045, 0.06, bootsM, 0.014, -CATH_HIP_Y, 0));
    fig.add(leg);
    legs.push(leg);
  }
  // Jacket: fitted, flaring a little over the hip, nipped at the waist, square at the shoulder.
  const pts = [
    new THREE.Vector2(0.105, 0),
    new THREE.Vector2(0.095, 0.08),
    new THREE.Vector2(0.082, 0.16),
    new THREE.Vector2(0.094, 0.26),
    new THREE.Vector2(0.108, 0.32),
    new THREE.Vector2(0.05, 0.36),
  ];
  const jacket = mesh(geo("cathJacket2", () => new THREE.LatheGeometry(pts, 14)), jacketM, 0, CATH_HIP_Y - 0.06, 0);
  fig.add(jacket);
  // The collar, turned up round her neck and open at the front.
  const collar = mesh(geo("cathCollar2", () => new THREE.CylinderGeometry(0.05, 0.068, 0.11, 12, 1, true, Math.PI * 0.25, Math.PI * 1.5)), jacketM, 0, CATH_SHOULDER_Y + 0.06, 0);
  collar.rotation.y = Math.PI / 2;
  (collar.material as THREE.Material).side = THREE.DoubleSide;
  fig.add(collar);
  // Plan item 284: the jacket tailored, not a tube: notched lapels a shade darker rolling from the collar to the
  // waist, two pocket flaps at the hip, and a leather belt with a brass buckle nipping the waist. One mesh per
  // material, none casting shadows (+3 draw calls).
  const lapelM = jacketM.clone();
  lapelM.name = "lapel";
  lapelM.color.multiplyScalar(0.6);
  lapelM.side = THREE.DoubleSide;
  const tailoring = mesh(geo("cathTailoring284", () => cathTailoringGeo(pts, CATH_HIP_Y - 0.06)), lapelM, 0, 0, 0);
  const beltM = matte("#4a3226", 0.55, false);
  const belt = mesh(geo("cathBelt284", () => new THREE.CylinderGeometry(0.0855, 0.0855, 0.02, 16, 1, true)), beltM, 0, CATH_HIP_Y + 0.1, 0);
  const buckle = bx(0.008, 0.026, 0.03, matte("#d6b25a", 0.3, false), 0.087, CATH_HIP_Y + 0.1, 0);
  fig.add(tailoring, belt, buckle);
  // Her neck, from the collar up to her head (which rides on it, and moves with her lean).
  fig.add(cyl(0.028, 0.032, 0.14, skinM, 0, CATH_SHOULDER_Y, 0, 8));
  // The blouse in the jacket's open front, and a short string of pearls at her neckline.
  fig.add(box(0.02, 0.14, 0.07, blouseM, 0.086, CATH_SHOULDER_Y - 0.15, 0));
  const pearlM = matte("#fbf3e4", 0.25, false);
  // Plan item 310: each pearl an octahedron (8 triangles): at the field camera it is a point of light.
  for (let i = -2; i <= 2; i++) fig.add(mesh(geo("cathPearl310", () => new THREE.OctahedronGeometry(0.0085)), pearlM, 0.1 - Math.abs(i) * 0.004, CATH_SHOULDER_Y - 0.004 - (2 - Math.abs(i)) * 0.006, i * 0.013));
  // Arms from the shoulders. The near one (+Z) holds the rolling pin by one handle, like a club.
  const right = cathArm(sleeveM, jacketM, skinM);
  right.shoulder.position.set(0, CATH_SHOULDER_Y, 0.11);
  const wood = matte("#d9b384", 0.6, false);
  const handle = matte("#b98a5a", 0.6, false);
  const pin = group(cyl(0.011, 0.011, 0.06, handle, 0, -0.03, 0, 5), cyl(0.028, 0.028, 0.17, wood, 0, -0.2, 0, 8), cyl(0.011, 0.011, 0.05, handle, 0, -0.25, 0, 5));
  pin.position.y = 0.02;
  right.hand.add(pin);
  fig.add(right.shoulder);
  const left = cathArm(sleeveM, jacketM, skinM);
  left.shoulder.position.set(0, CATH_SHOULDER_Y, -0.11);
  fig.add(left.shoulder);
  // The pie in her free hand, shown while she winds up to throw it.
  const pie = group(cyl(0.05, 0.042, 0.022, matte("#e0b26a", 0.7), 0, 0, 0, 7), scaled(ball(0.04, matte("#fff6e0", 0.5, false), 0, 0.02, 0, 0), 1, 0.55, 1));
  pie.position.set(0, -0.035, 0);
  pie.rotation.x = Math.PI / 2;
  pie.visible = false;
  left.hand.add(pie);
  // Long, centre-parted hair falling down her back in three layers, each hung from its own pivot at the nape
  // so they sway out of step; the top layer carries the leaf clip.
  const hair: THREE.Group[] = [];
  const layer = (x: number, y: number, g: THREE.BufferGeometry, ox: number): THREE.Group => {
    const p = new THREE.Group();
    p.position.set(x, y, 0);
    const m = mesh(g, hairMaterial(), ox, 0, 0);
    p.add(m);
    fig.add(p);
    hair.push(p);
    return p;
  };
  const nape = CATH_HEAD_Y - 0.1;
  layer(-0.09, nape, hairLock(0.44, 0.095, 0.055, 0.02, 0.02, 0.18, 2.4, 0.022), -0.04);
  layer(-0.1, nape + 0.01, hairLock(0.4, 0.084, 0.046, 0.022, 0.035, 0.2, 2.2, 0.02), -0.058);
  const top = layer(-0.11, nape + 0.02, hairLock(0.33, 0.072, 0.038, 0.018, 0.045, 0.24, 2, 0.016), -0.076);
  const clip = leafClip();
  // The clip gathers the top layer low on her back, on the side the camera sees.
  clip.position.set(-0.08, -0.2, 0.06);
  clip.rotation.set(0, Math.PI / 2, 0.35);
  top.add(clip);
  // Front locks: they fall from under her portrait over her shoulders, framing her face. Plan item 208: each is two
  // flat, layered locks lying on her jacket (they were round tubes hanging free, like two bunches), the outer one
  // longer and turned out over the shoulder.
  const locks: THREE.Group[] = [];
  for (const z of [-1, 1]) {
    const p = new THREE.Group();
    // Plan item 284: out over the shoulders (they were at 0.065 and lay across her chest as a dark bib, hiding the
    // lapels and the pearls).
    p.position.set(0.085, CATH_HEAD_Y - 0.11, z * 0.088);
    // Plan item 310: one wider lock a side (the inner one cost 60 triangles and hid under the outer at the field camera).
    const both = geo(`cathFrontLocks310${z}`, () => {
      const outer = hairLock(0.23, 0.058, 0.02, 0.014, -0.03, 0.26, 1.7, z * 0.014).clone();
      outer.applyMatrix4(new THREE.Matrix4().makeRotationX(z * 0.1).setPosition(0, 0, z * 0.004));
      return outer;
    });
    p.add(mesh(both, hairMaterial(), 0, 0, 0));
    fig.add(p);
    locks.push(p);
  }
  // Plan item 52: her head modelled (it was a portrait sprite always turned to the camera). Low-poly, from the
  // bible: an oval face turned three-quarters to the lens, centre-parted deep brown-black hair over the crown and
  // the back, warm brown eyes under soft brows, rosy cheeks and a small smile. The sync turns and mirrors it.
  const head = cathHead(skinM, faceTexture);
  head.position.set(0, CATH_HEAD_Y, 0);
  root.add(head);
  root.userData.head = head;
  fig.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  for (const m of [tailoring, belt, buckle]) m.castShadow = false;
  (root.userData.dress as { lapel?: THREE.MeshStandardMaterial }).lapel = lapelM;
  // Merge each limb segment's static pieces per material (fewer draw calls), keeping the joints movable.
  root.updateMatrixWorld(true);
  for (const a of [right, left]) {
    mergeUnder(a.shoulder, new Set([a.elbow]));
    mergeUnder(a.elbow, new Set([a.hand]));
    mergeUnder(a.hand, new Set([pie]));
  }
  mergeUnder(pin, new Set());
  mergeUnder(head, new Set());
  // Plan item 947: her claret umbrella, over her head on her free (left) side; shown on rain levels (dressCath).
  // Parented only while shown: a hidden child still counts in Box3.setFromObject, which sizes her figure's box
  // (her line's dock, the tests' probes) on every level.
  const umbrella = cathUmbrella();
  if (underUmbrella()) fig.add(umbrella);
  Object.assign(root.userData, {
    umbrella,
    legs,
    fig,
    arm: right.shoulder,
    elbow: right.elbow,
    wrist: right.hand,
    arm2: left.shoulder,
    elbow2: left.elbow,
    hair,
    hairVel: hair.map(() => 0),
    locks,
    pie,
  });
  return root;
}

/**
 * Plan item 284: the lapels and pocket flaps, laid on the jacket's lathe surface (`pts`, from `y0`) just proud of it.
 * The lathe has 14 segments, so its front (+x) is a flat face at cos(pi/14) of the profile radius.
 */
function cathTailoringGeo(pts: readonly THREE.Vector2[], y0: number): THREE.BufferGeometry {
  const radius = (y: number): number => {
    const h = y - y0;
    for (let i = 1; i < pts.length; i++)
      if (h <= pts[i]!.y) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        return a.x + ((b.x - a.x) * (h - a.y)) / (b.y - a.y);
      }
    return pts[pts.length - 1]!.x;
  };
  const onJacket = (y: number, z: number, lift = 0.004): [number, number, number] => {
    const r = radius(y) * Math.cos(Math.PI / 14);
    return [Math.sqrt(Math.max(0, r * r - z * z)) + lift, y, z];
  };
  const parts: THREE.BufferGeometry[] = [];
  const N = 8;
  const top = CATH_SHOULDER_Y - 0.03;
  const bottom = CATH_HIP_Y + 0.11;
  for (const side of [-1, 1]) {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const y = top + (bottom - top) * t;
      const zIn = 0.006 + 0.016 * (1 - t);
      // The outer edge: out from the collar to the lapel's point a quarter of the way down, then back to the waist.
      const zOut = t < 0.25 ? 0.046 + 0.026 * (t / 0.25) : 0.072 - 0.066 * ((t - 0.25) / 0.75);
      position.push(...onJacket(y, side * zIn), ...onJacket(y, side * Math.max(zOut, zIn + 0.002)));
      uv.push(0, t, 1, t);
      if (i > 0) {
        const a = (i - 1) * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    parts.push(g.toNonIndexed());
    // A pocket flap on each hip, turned to follow the jacket round.
    const th = side * 0.75;
    const y = CATH_HIP_Y + 0.0;
    const r = radius(y) * Math.cos(Math.PI / 14) + 0.004;
    const flap = new THREE.BoxGeometry(0.007, 0.022, 0.05).toNonIndexed();
    flap.applyMatrix4(new THREE.Matrix4().makeRotationY(-th).setPosition(r * Math.cos(th), y, r * Math.sin(th)));
    parts.push(flap);
  }
  return mergeGeometries(parts)!;
}

/** Plan item 284: her face, an oval that narrows below the eyes to a soft, pointed chin and flattens a little at the front. */
function cathFaceGeo(): THREE.BufferGeometry {
  return geo("cathFace310", () => {
    const g = new THREE.SphereGeometry(FACE_R, 12, 9);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) * 0.95;
      let y = pos.getY(i) * 1.1;
      let z = pos.getZ(i) * 0.95;
      const t = Math.max(0, -y / 0.143); // 0 at the eyes, 1 at the chin
      z *= 1 - 0.32 * t * t;
      x *= 1 - 0.12 * t * t;
      if (x > 0) x *= 0.9;
      y -= 0.012 * t * t;
      pos.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  });
}

/**
 * Plan item 310: where a point on her finished face (the head's `turn` frame: +x out of the face, y up, z across)
 * lands on the face texture, in canvas pixels. It undoes cathFaceGeo's stretch, then reads the sphere's own UVs
 * (u round from -x, v down from the crown; the canvas is drawn top-down and flipped on upload).
 */
function faceCanvasPoint(z: number, y: number, w: number, h: number): [number, number] {
  const yo = y / 1.1;
  const zo = z / 0.95;
  const xo = Math.sqrt(Math.max(0, FACE_R * FACE_R - yo * yo - zo * zo));
  const theta = Math.acos(Math.max(-1, Math.min(1, yo / FACE_R)));
  let phi = Math.atan2(zo, -xo);
  if (phi < 0) phi += Math.PI * 2;
  return [(phi / (Math.PI * 2)) * w, (theta / Math.PI) * h];
}

/**
 * Plan item 310: the shared bible's face painted onto her 3D head (it was some twenty tiny meshes: a flat pale ball
 * with a dark smear for a mouth at the field camera). Almond eyes with a warm brown iris, a pupil and two
 * catchlights under a crisp winged liner; soft brows, her right one a touch higher; rosy cheeks; rose lips with a
 * gloss. Drawn on the skin, so the texture also carries a little shading round the jaw. Needs a DOM.
 */
export function cathFaceTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const P = (z: number, y: number) => faceCanvasPoint(z, y, W, H);
  // Pixels per model unit across (z) and down (y) at the front of the face.
  const [cx, cy] = P(0, 0);
  const sz = Math.abs(P(0.01, 0)[0] - cx) / 0.01;
  const sy = Math.abs(P(0, -0.01)[1] - cy) / 0.01;
  ctx.fillStyle = SKIN;
  ctx.fillRect(0, 0, W, H);
  // A soft warm shade under the jaw line and toward the sides, so the face isn't one flat colour.
  const jaw = ctx.createRadialGradient(cx, cy - 0.01 * sy, 0.05 * sz, cx, cy, 0.16 * sz);
  jaw.addColorStop(0, "rgba(247,220,203,0)");
  jaw.addColorStop(1, "rgba(214,150,126,0.7)");
  ctx.fillStyle = jaw;
  ctx.fillRect(0, 0, W, H);
  const ell = (z: number, y: number, rz: number, ry: number, fill: string | CanvasGradient, rot = 0) => {
    const [x, yy] = P(z, y);
    ctx.beginPath();
    ctx.ellipse(x, yy, rz * sz, ry * sy, rot, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  for (const s of [-1, 1]) {
    // Cheeks: a soft blush.
    const [bx, by] = P(s * 0.068, -0.034);
    // Plan item 904: a fuller, warmer blush (her face read paper-white on the field).
    const blush = ctx.createRadialGradient(bx, by, 0, bx, by, 0.03 * sz);
    blush.addColorStop(0, "rgba(236,128,124,0.85)");
    blush.addColorStop(1, "rgba(236,138,134,0)");
    ctx.fillStyle = blush;
    ctx.fillRect(bx - 0.03 * sz, by - 0.03 * sy, 0.06 * sz, 0.06 * sy);
    // The eye: an almond white, clipped so the iris sits under the lid.
    // Big almond eyes, as the bible draws them (the field camera sees her face about 40 px tall at D).
    const [ex, ey] = P(s * 0.05, 0.002);
    const rw = 0.034 * sz;
    const rh = 0.021 * sy;
    ctx.save();
    ctx.beginPath();
    // Almond: a fuller upper arc and a flatter lower one, the outer corner a little higher.
    const outer = ex - s * rw; // z grows toward smaller canvas x
    const inner = ex + s * rw;
    ctx.moveTo(inner, ey + rh * 0.15);
    // Plan item 904: a rounder, more open upper arc (1.55 -> 1.8): at the field camera the old lid read half-closed,
    // a bored look the bible's warm, bright-eyed Cath never has.
    ctx.quadraticCurveTo(ex, ey - rh * 1.8, outer, ey - rh * 0.3);
    ctx.quadraticCurveTo(ex, ey + rh * 1.25, inner, ey + rh * 0.15);
    ctx.closePath();
    ctx.fillStyle = "#fbf6f1";
    ctx.fill();
    ctx.clip();
    const iris = ctx.createRadialGradient(ex, ey - rh * 0.1, 0, ex, ey, rh * 1.15);
    // Plan item 821: a deeper iris, so the eye reads as a dark shape at the field camera (mipmaps averaged the
    // warm brown into the white and the eye vanished under 20 px).
    iris.addColorStop(0, "#7a4a2a");
    iris.addColorStop(0.7, "#4a2c1c");
    iris.addColorStop(1, "#24140e");
    ctx.beginPath();
    ctx.ellipse(ex, ey - rh * 0.12, rh * 1.05, rh * 1.15, 0, 0, Math.PI * 2);
    ctx.fillStyle = iris;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ex, ey - rh * 0.12, rh * 0.5, rh * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#160d0a";
    ctx.fill();
    // The upper lid's shadow on the eye.
    ctx.fillStyle = "rgba(60,30,20,0.14)";
    ctx.fillRect(ex - rw * 1.2, ey - rh * 1.8, rw * 2.4, rh * 0.55);
    ctx.restore();
    ell(s * 0.05 + s * 0.007, 0.012, 0.0085, 0.0085, "#ffffff");
    ell(s * 0.05 - s * 0.007, -0.008, 0.0035, 0.0035, "rgba(255,255,255,0.85)");
    // The liner: a crisp stroke along the upper lid, flicked up and out into a wing.
    ctx.beginPath();
    ctx.moveTo(inner, ey + rh * 0.1);
    ctx.quadraticCurveTo(ex, ey - rh * 1.85, outer, ey - rh * 0.35);
    const [wx, wy] = P(s * 0.092, 0.03);
    ctx.lineTo(wx, wy);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#120c0a";
    // Plan item 821: a bolder liner (0.0075 -> 0.011), the 2D bible's dark lid line, which survives the mipmaps.
    ctx.lineWidth = 0.011 * sy;
    ctx.stroke();
    // A fine lower lash line toward the outer corner.
    ctx.beginPath();
    ctx.moveTo(ex, ey + rh * 1.05);
    ctx.quadraticCurveTo(outer + s * rw * 0.2, ey + rh * 0.6, outer, ey - rh * 0.2);
    ctx.strokeStyle = "rgba(42,26,20,0.55)";
    ctx.lineWidth = 0.0022 * sy;
    ctx.stroke();
    // Brows: tapered arcs, her right (+z) one higher and more arched (sharp, not just sweet).
    const raised = s > 0;
    const by0 = raised ? 0.066 : 0.058;
    const [b1x, b1y] = P(s * 0.02, by0 - 0.004);
    const [b2x, b2y] = P(s * 0.052, by0 + (raised ? 0.008 : 0.004));
    const [b3x, b3y] = P(s * 0.086, by0 - 0.006);
    ctx.beginPath();
    ctx.moveTo(b1x, b1y);
    // Plan item 821: fuller brows (as the 2D art draws them), so her expression carries at the field camera.
    ctx.quadraticCurveTo(b2x, b2y - 0.009 * sy, b3x, b3y);
    ctx.quadraticCurveTo(b2x, b2y + 0.004 * sy, b1x, b1y + 0.009 * sy);
    ctx.closePath();
    ctx.fillStyle = "#1e120e";
    ctx.fill();
  }
  // The nose: only a soft shadow under its tip (the tip itself is modelled).
  ell(0, -0.036, 0.009, 0.003, "rgba(190,120,100,0.45)");
  // Lips: a rose upper lip with a Cupid's bow, a fuller lower lip, corners lifted in a small smile, and a gloss.
  const [lx, ly] = P(0, -0.064);
  // Plan item 821: a touch fuller (0.026 x 0.0075 -> 0.029 x 0.009) and a deeper rose below, so her lips read.
  const lw = 0.029 * sz;
  const lh = 0.009 * sy;
  ctx.beginPath();
  ctx.moveTo(lx - lw, ly - lh * 0.4);
  ctx.quadraticCurveTo(lx - lw * 0.5, ly - lh * 1.5, lx - lw * 0.12, ly - lh * 1.1);
  ctx.lineTo(lx, ly - lh * 0.8);
  ctx.lineTo(lx + lw * 0.12, ly - lh * 1.1);
  ctx.quadraticCurveTo(lx + lw * 0.5, ly - lh * 1.5, lx + lw, ly - lh * 0.4);
  ctx.quadraticCurveTo(lx, ly + lh * 2, lx - lw, ly - lh * 0.4);
  ctx.closePath();
  ctx.fillStyle = "#b8344f";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(lx - lw * 0.95, ly - lh * 0.35);
  ctx.quadraticCurveTo(lx, ly + lh * 0.25, lx + lw * 0.95, ly - lh * 0.35);
  ctx.strokeStyle = "#7a2436";
  ctx.lineWidth = 0.0018 * sy;
  ctx.stroke();
  ell(0.006, -0.06, 0.006, 0.0022, "rgba(255,225,230,0.8)");
  // Plan item 904: her smile carried past the lips' corners, a short upturned crease each side, so it reads at the
  // field camera (the closed lips alone read as a straight, flat mouth).
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(lx + s * lw * 0.9, ly - lh * 0.3);
    ctx.quadraticCurveTo(lx + s * lw * 1.15, ly - lh * 0.5, lx + s * lw * 1.28, ly - lh * 1.5);
    ctx.strokeStyle = "rgba(122,36,54,0.8)";
    ctx.lineWidth = 0.0026 * sy;
    ctx.lineCap = "round";
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Cath's head (plan item 52), facing +x and turned three-quarters toward the camera (+z). Plan item 310: her
 * features are painted on the face (`faceMap`, from cathFaceTexture; null in tests, which have no DOM), the hair
 * cap carries the shared art's shine band, and the whole head is about 700 triangles of her 2,000.
 */
function cathHead(skinM: M, faceMap: THREE.Texture | null): THREE.Group {
  const g = new THREE.Group();
  const yaw = new THREE.Group();
  yaw.rotation.y = -1.05;
  // Plan item 208: smaller against her taller figure (1.18), about a fifth of her height.
  yaw.scale.setScalar(CATH_HEAD_SCALE);
  g.add(yaw);
  // Tipped up toward the camera, which looks down on the field.
  const turn = new THREE.Group();
  // Plan item 162: less tipped back (0.38 showed the camera her crown, not her face).
  turn.rotation.z = 0.24;
  yaw.add(turn);
  const hairM = matte(HAIR.base, 0.42, false).clone();
  hairM.name = "hair";
  const faceM = (skinM as THREE.MeshStandardMaterial).clone();
  faceM.name = "face";
  // Plan item 162: her face lit from within a little, so it reads lighter than the hair round it in any act's light.
  faceM.emissive = new THREE.Color("#f2c2a4").multiplyScalar(0.3);
  if (faceMap) {
    // Plan item 310: the glow follows the painted face, so her eyes, liner and lips stay dark in it.
    faceM.map = faceMap;
    faceM.emissiveMap = faceMap;
    faceM.color.set("#ffffff");
    // Less than the plain face's 0.3: on the painted skin that blew out to near white and flattened her.
    faceM.emissive.set("#ffffff").multiplyScalar(0.14);
  }
  // The face: a slightly long oval that narrows to a soft chin (plan item 284: it was a plain ball, a mannequin's head).
  turn.add(mesh(cathFaceGeo(), faceM, 0, 0, 0));
  // Plan item 208: a short neck; her collar stands up round the rest of it.
  turn.add(cyl(0.035, 0.04, 0.06, skinM, 0, -0.15, 0, 7));
  // Hair: a cap over the crown and back, parted in the middle, with two side curtains framing the face.
  // Plan item 310: the cap shaded from the part down to the nape, with the shared art's warm shine band across the
  // crown (it was one flat dark colour with an ink rim: a helmet).
  const capM = Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.05 }), { name: "hairCap" });
  const cap = mesh(geo("cathHairCap310", () => shinyCap(new THREE.SphereGeometry(0.144, 11, 6, Math.PI * 1.28, Math.PI * 1.44, 0, Math.PI * 0.5))), capM, -0.012, 0.012, 0);
  turn.add(cap);
  turn.add(mesh(geo("cathHairFront310", () => shinyCap(new THREE.SphereGeometry(0.146, 6, 3, Math.PI * 0.7, Math.PI * 0.6, 0, Math.PI * 0.34))), capM, -0.012, 0.012, 0));
  turn.add(scaled(mesh(geo("cathHairBack310", () => new THREE.SphereGeometry(0.14, 7, 5)), hairM, -0.075, -0.03, 0), 0.72, 0.95, 1));
  // Plan item 162: hair over each temple, where the wider face opening showed the skin of her head's side.
  for (const z of [-1, 1]) turn.add(scaled(ball(0.06, hairM, -0.005, 0.03, z * 0.112, 0), 0.9, 1.25, 0.6));
  for (const z of [-1, 1]) {
    // A sweep from the part down over each temple, and a curtain past the cheek.
    const sweep = scaled(ball(0.05, hairM, 0.03, 0.125, z * 0.075, 0), 0.5, 0.32, 0.9);
    sweep.rotation.x = z * 0.5;
    turn.add(sweep);
    // Plan item 904: the curtain past each cheek is a waved lock with glinting crests (it was a dark flattened ball,
    // the "solid block" either side of her face), swinging out toward the shoulder.
    turn.add(mesh(hairLock(0.25, 0.03, 0.04, 0.006, -0.012, 0.12, 1.6, z * 0.012), capM, 0.0, 0.065, z * 0.124));
  }
  // A small nose: a soft ridge and tip, a shade warmer than the face so the light finds it; pearl studs at her ears.
  const pearlM = matte("#fbf3e4", 0.2, false);
  const noseM = matte("#e9b9a2", 0.6, false);
  turn.add(scaled(ball(0.016, noseM, 0.124, -0.026, 0, 0), 0.7, 1.1, 0.75));
  for (const z of [-1, 1]) turn.add(ball(0.009, pearlM, -0.005, -0.04, z * 0.124, 0));
  // Only the face and the hair cast shadows: the small parts are too small to shadow anything.
  const casters = new Set<THREE.Material>([faceM, hairM, capM, skinM as THREE.Material]);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = casters.has(m.material as THREE.Material);
  });
  return g;
}

/** Plan item 310: vertex colours for her hair cap: her hair's base colour, deep toward the nape, a narrow warm shine band across the crown. */
function shinyCap(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const deep = new THREE.Color(HAIR.deep);
  const base = new THREE.Color(HAIR.base);
  const sh = new THREE.Color(HAIR.shine);
  const c = new THREE.Color();
  const r = 0.145;
  for (let i = 0; i < pos.count; i++) {
    const k = 1 - Math.max(0, Math.min(1, pos.getY(i) / r)); // 0 at the crown, 1 at the cap's rim
    c.copy(base).lerp(deep, Math.max(0, k - 0.5) * 1.6);
    // The band: a little below the crown, brightest toward the front (+x, where the light and the camera are).
    const band = Math.max(0, 1 - Math.abs(k - 0.3) / 0.07) * (0.55 + 0.45 * Math.max(0, pos.getX(i) / r + 0.3));
    c.lerp(sh, Math.min(0.85, band));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** Plan item 947: a claret umbrella (eight flat panels, cream tip, a crook handle), its shaft at her left hand. */
function cathUmbrella(): THREE.Group {
  const g = new THREE.Group();
  g.name = "umbrella";
  const cloth = matte("#7a2433", 0.6).clone();
  cloth.side = THREE.DoubleSide;
  cloth.emissive.set("#7a2433").multiplyScalar(0.25);
  const wood = matte("#3a2a22", 0.5);
  const canopy = mesh(geo("cathUmbrella947", () => new THREE.ConeGeometry(0.31, 0.13, 8, 1, true)), cloth, 0, 1.44, 0);
  const tip = mesh(geo("cathUmbrellaTip947", () => new THREE.CylinderGeometry(0.008, 0.012, 0.06, 6)), matte("#efe4cc", 0.5), 0, 1.53, 0);
  const shaft = mesh(geo("cathUmbrellaShaft947", () => new THREE.CylinderGeometry(0.008, 0.008, 0.9, 6)), wood, 0, 0.99, 0);
  const crook = mesh(geo("cathUmbrellaCrook947", () => new THREE.TorusGeometry(0.03, 0.008, 4, 8, Math.PI)), wood, 0.03, 0.54, 0);
  crook.rotation.z = Math.PI;
  g.add(canopy, tip, shaft, crook);
  g.traverse((o) => (o.castShadow = true));
  // over her left shoulder, tipped back a little against the weather
  g.position.set(0.02, 0, -0.17);
  g.rotation.set(0.12, 0, 0.1);
  return g;
}

/** Re-colours Cath's 3D model when the wardrobe's worn outfit changes. Cheap when nothing changed. */
export function dressCath(root: THREE.Group): void {
  const o = wornOutfit();
  const umb = root.userData.umbrella as THREE.Object3D | undefined;
  const fig = root.userData.fig as THREE.Object3D | undefined;
  if (umb && fig && underUmbrella() !== (umb.parent === fig)) {
    if (underUmbrella()) fig.add(umb);
    else fig.remove(umb);
  }
  const d = root.userData.dress as { id: string; mats: Record<"trousers" | "boots" | "jacket" | "blouse" | "sleeve", THREE.MeshStandardMaterial> } | undefined;
  if (!d || d.id === o.id) return;
  d.id = o.id;
  for (const k of Object.keys(d.mats) as Array<keyof typeof d.mats>) {
    d.mats[k].color.set(o[k]);
    liftColour(d.mats[k].emissive.set(o[k]));
    deepen(d.mats[k]);
  }
  const lapel = (d as { lapel?: THREE.MeshStandardMaterial }).lapel;
  if (lapel) {
    liftColour(lapel.emissive.copy(lapel.color.set(o.jacket).multiplyScalar(0.6)));
    deepen(lapel);
  }
}

/** Plan item 66: how much of her own colour Cath gives off, so her dark jacket never reads as a blob on the grass. */
const CATH_LIFT = 0.42;
/** Plan item 647: her olive cloth (jacket, lapels, sleeves) lit at this share of the lift: at the full lift it washed to
 * the grass's own pale green and she sank into the field; the warm rim (`rimCloth`) now carries her outline instead. */
const CLOTH_LIFT = 0.45;
const DEEP_CLOTH = new Set(["jacket", "lapel", "sleeve"]);
/** Plan item 647: the warm cream back-light on her olive cloth, strongest where the cloth turns from the lens. */
const CLOTH_RIM = new THREE.Color("#ffe2b0").multiplyScalar(0.7);
/** and the cloth itself a half-tone deeper on the field (the sun lit #6e7c4b to the grass's own sage) */
const CLOTH_TONE = 0.62;
function deepen(m: THREE.MeshStandardMaterial): void {
  if (!DEEP_CLOTH.has(m.name)) return;
  m.emissive.multiplyScalar(CLOTH_LIFT);
  m.color.multiplyScalar(CLOTH_TONE);
}
/** Plan item 647: a fresnel rim added to the cloth's emission (her outline against the green field, any outfit). */
function rimCloth(m: THREE.MeshStandardMaterial): void {
  if (m.userData.rim) return;
  m.userData.rim = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uClothRim = { value: CLOTH_RIM };
    sh.fragmentShader = sh.fragmentShader
      .replace("void main() {", "uniform vec3 uClothRim;\nvoid main() {")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n  float clothRim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);\n  totalEmissiveRadiance += uClothRim * smoothstep(0.6, 0.97, clothRim);",
      );
  };
  m.customProgramCacheKey = () => "cath-cloth-rim";
}
/** Plan item 81: light colours (her skin, her blouse collar) already read; lit at the full lift they blew out to
 * white and her lower face read as a beard, so the lift fades as a colour gets lighter. */
function liftColour(c: THREE.Color): THREE.Color {
  return c.multiplyScalar(CATH_LIFT * (1 - 0.75 * c.getHSL({ h: 0, s: 0, l: 0 }).l));
}

/**
 * Plan item 66: Cath's figure lit from within a little (each material's own colour as a soft emission), so she
 * always reads against the field. Shared, cached materials are cloned first so nothing else on the field glows.
 */
export function liftCath(root: THREE.Group): void {
  const dress = root.userData.dress as { mats: Record<string, THREE.Material>; lapel?: THREE.Material } | undefined;
  const own = new Set([...Object.values(dress?.mats ?? {}), ...(dress?.lapel ? [dress.lapel] : [])]);
  const done = new Map<THREE.Material, THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat.isMeshStandardMaterial || mat.map || mat.emissiveIntensity * mat.emissive.getHSL({ h: 0, s: 0, l: 0 }).l > 0.05) return;
    let next = done.get(mat) as THREE.MeshStandardMaterial | undefined;
    if (!next) {
      next = own.has(mat) ? mat : mat.clone();
      // Plan item 84: a vertex-coloured material (her hair) is white at heart; three.js doesn't tint the
      // emission by the vertex colours, so lift it by the colour it actually shows.
      liftColour(next.emissive.copy(next.vertexColors ? new THREE.Color(HAIR.base) : next.color));
      deepen(next);
      if (DEEP_CLOTH.has(next.name)) rimCloth(next);
      next.emissiveIntensity = 1;
      done.set(mat, next);
    }
    m.material = next;
  });
}

// ---- landmarks ----

/** Plan item 771: a canvas texture drawn once and shared under `key` (an empty key draws a fresh one each call, for
 *  type that may not have loaded yet), or null without a 2D context, as under a unit test. */
const texCache = new Map<string, THREE.CanvasTexture | null>();
function paintedTexture(key: string, w: number, h: number, paint: (cx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture | null {
  if (key && texCache.has(key)) return texCache.get(key)!;
  let t: THREE.CanvasTexture | null = null;
  const c = typeof document === "undefined" ? null : document.createElement("canvas");
  const cx = c?.getContext("2d");
  if (c && cx) {
    c.width = w;
    c.height = h;
    paint(cx, w, h);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
  }
  if (key) texCache.set(key, t);
  return t;
}
/** A seeded 0..1 noise for the painted textures (the same tiles every load). */
function texRand(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
}
/** Plan item 771: clay pantiles, row on row, each a slightly different terracotta, shaded at its lower lip, with
 *  lichen and moss on a few: the field camera mostly sees the farmhouse's roof (it read as a striped red sheet). */
function clayTiles(): THREE.Material {
  const tex = paintedTexture("clay", 512, 256, (cx, w, h) => {
    const r = texRand(771);
    cx.fillStyle = "#6e2f22";
    cx.fillRect(0, 0, w, h);
    const cols = 16, rows = 8, tw = w / cols, th = h / rows;
    for (let y = 0; y < rows; y++) for (let x = -1; x < cols + 1; x++) {
      const ox = x * tw + (y % 2 ? tw / 2 : 0);
      const l = 40 + r() * 12, hue = 10 + r() * 8;
      const g = cx.createLinearGradient(0, y * th, 0, (y + 1) * th);
      g.addColorStop(0, `hsl(${hue} 52% ${l + 8}%)`);
      g.addColorStop(0.75, `hsl(${hue} 55% ${l}%)`);
      g.addColorStop(1, `hsl(${hue} 50% ${l - 16}%)`);
      cx.fillStyle = g;
      cx.beginPath();
      cx.roundRect(ox + 1.5, y * th + 1, tw - 3, th - 2, [2, 2, 7, 7]);
      cx.fill();
      // A highlight down the tile's roll.
      cx.fillStyle = "rgba(255,226,200,0.16)";
      cx.fillRect(ox + tw * 0.3, y * th + 3, tw * 0.16, th - 8);
      if (r() < 0.12) {
        cx.fillStyle = r() < 0.5 ? "rgba(150,160,90,0.55)" : "rgba(214,206,160,0.5)";
        cx.beginPath();
        cx.ellipse(ox + tw * (0.3 + r() * 0.4), y * th + th * (0.3 + r() * 0.4), 3 + r() * 5, 2 + r() * 3, 0, 0, Math.PI * 2);
        cx.fill();
      }
    }
  });
  return tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0 }) : matte(C.red, 0.7);
}

/** Plan item 771: the farmhouse timber-framed: a stone plinth, cream render between dark oak posts, rails and
 *  braces, a pantiled roof with a ridge and barge boards, a brick chimney with pots (its smoke rises from
 *  `userData.chimney`), shuttered windows, a porch over the green door with a lamp, and roses by the porch. The
 *  house (`userData.body`) sits in an outer group so the doorstep's parcels can hang on it without counting as it. */
export function buildFarmhouse(): THREE.Group {
  const g = new THREE.Group();
  const oak = matte("#4a3324", 0.8);
  const render = matte(C.cream, 0.8);
  // A low stone plinth, then the rendered walls.
  g.add(box(0.8, 0.06, 0.62, matte("#a59c8b", 0.9), 0, 0, 0));
  g.add(box(0.74, 0.46, 0.56, render, 0, 0, 0));
  // The timber frame: corner posts, a sill rail and a wall plate on every face, and braces in the front's bays and
  // the gable ends (all proud of the render by a hair).
  for (const x of [-0.37, 0.37]) for (const z of [-0.28, 0.28]) g.add(box(0.035, 0.46, 0.035, oak, x, 0.02, z));
  for (const z of [-0.285, 0.285]) {
    g.add(box(0.76, 0.03, 0.012, oak, 0, 0.06, z), box(0.76, 0.035, 0.012, oak, 0, 0.43, z));
    for (const x of [-0.13, 0.13]) g.add(box(0.026, 0.38, 0.012, oak, x, 0.06, z));
  }
  for (const x of [-0.375, 0.375]) {
    g.add(box(0.012, 0.03, 0.58, oak, x, 0.06, 0), box(0.012, 0.035, 0.58, oak, x, 0.43, 0));
    g.add(box(0.012, 0.38, 0.026, oak, x, 0.06, 0));
  }
  // Braces: a diagonal in each outer front bay and each gable bay.
  const brace = (len: number, x: number, z: number, ry: number, tilt: number) => {
    const m = bx(0.022, len, 0.012, oak, x, 0.25, z);
    m.rotation.set(0, ry, tilt);
    g.add(m);
  };
  for (const sz of [-1, 1]) for (const x of [-0.31, 0.31]) brace(0.36, x, sz * 0.287, 0, x > 0 ? 0.62 : -0.62);
  for (const sx of [-1, 1]) for (const z of [-0.14, 0.14]) brace(0.36, sx * 0.377, z, Math.PI / 2, z > 0 ? 0.62 : -0.62);
  // The roof: two pantiled slopes, a ridge of half-round tiles and dark barge boards up each gable.
  const roofMat = clayTiles();
  for (const side of [-1, 1]) {
    const slab = box(0.86, 0.04, 0.4, roofMat, 0, 0, 0);
    slab.position.set(0, 0.6, side * 0.155);
    slab.rotation.x = side * 0.72;
    g.add(slab);
    // Eaves: a dark fascia board along the slope's lower edge.
    slab.add(bx(0.88, 0.05, 0.02, oak, 0, -0.005, side * 0.2));
    for (const x of [-0.435, 0.435]) slab.add(bx(0.022, 0.06, 0.42, oak, x, 0.005, 0));
  }
  const ridge = new THREE.Mesh(geo("ridge771", () => new THREE.CylinderGeometry(0.03, 0.03, 0.88, 8, 1, false, 0, Math.PI)), matte("#7a3324", 0.75));
  ridge.rotation.set(0, 0, Math.PI / 2);
  ridge.position.set(0, 0.735, 0);
  g.add(ridge);
  const gable = new THREE.Shape();
  gable.moveTo(-0.28, 0);
  gable.lineTo(0, 0.26);
  gable.lineTo(0.28, 0);
  gable.lineTo(-0.28, 0);
  const gableGeo = new THREE.ExtrudeGeometry(gable, { depth: 0.72, bevelEnabled: false });
  const gables = mesh(gableGeo, render, -0.36, 0.46, 0);
  gables.rotation.y = Math.PI / 2;
  g.add(gables);
  // A king post and two struts in each gable.
  for (const sx of [-1, 1]) {
    g.add(box(0.012, 0.24, 0.026, oak, sx * 0.362, 0.46, 0));
    for (const sz of [-1, 1]) {
      const st = bx(0.012, 0.2, 0.022, oak, sx * 0.362, 0.55, sz * 0.09);
      st.rotation.x = sz * -0.9;
      g.add(st);
    }
  }
  // The brick chimney through the back slope, with a stone cap and two pots.
  const brick = matte("#8c4a36", 0.9);
  g.add(box(0.11, 0.32, 0.11, brick, 0.2, 0.52, -0.1));
  for (const y of [0.62, 0.7, 0.78]) g.add(box(0.114, 0.008, 0.114, matte("#6e3a2b", 0.9), 0.2, y, -0.1));
  g.add(box(0.13, 0.025, 0.13, matte("#b9b0a0", 0.85), 0.2, 0.84, -0.1));
  for (const dz of [-0.025, 0.025]) g.add(cyl(0.017, 0.02, 0.05, matte("#b5603e", 0.8), 0.2, 0.865, -0.1 + dz, 8));
  // The green door under a porch: two oak posts, a little pitched roof of the same tiles, a lamp beside the door.
  g.add(box(0.14, 0.26, 0.01, matte(C.leaf), 0, 0, 0.285));
  g.add(box(0.02, 0.02, 0.012, matte("#d8b25a", 0.4), 0.045, 0.13, 0.292));
  g.add(box(0.18, 0.02, 0.06, matte("#b8ad98"), 0, 0, 0.3));
  for (const x of [-0.11, 0.11]) g.add(box(0.022, 0.3, 0.022, oak, x, 0.02, 0.4));
  for (const side of [-1, 1]) {
    const p = box(0.15, 0.018, 0.16, roofMat, side * 0.06, 0, 0.35);
    p.position.y = 0.34;
    p.rotation.z = side * -0.55;
    g.add(p);
  }
  g.add(box(0.26, 0.02, 0.012, oak, 0, 0.31, 0.4));
  g.add(box(0.03, 0.05, 0.03, matte("#2f2a26", 0.6), 0.1, 0.3, 0.3), box(0.022, 0.032, 0.022, duskLamps.windows, 0.1, 0.305, 0.3));
  // Roses up the porch posts: pink heads over dark leaves.
  const roseLeaf = matte(C.leafDark, 0.9);
  const rose = matte("#e8748b", 0.6);
  for (const x of [-0.11, 0.11]) for (let k = 0; k < 3; k++) {
    g.add(ball(0.035, roseLeaf, x + (k % 2 ? 0.02 : -0.02), 0.06 + k * 0.09, 0.4, 0));
    g.add(ball(0.016, rose, x + (k % 2 ? 0.035 : -0.03), 0.08 + k * 0.09, 0.425, 0));
  }
  // Windows: lit panes in white frames with glazing bars, sage shutters and a window box of flowers.
  const fr = matte("#f6f1e6");
  const shutter = matte("#6f8f6a", 0.7);
  for (const x of [-0.24, 0.24]) {
    g.add(box(0.12, 0.12, 0.01, duskLamps.windows, x, 0.22, 0.285));
    g.add(box(0.14, 0.014, 0.014, fr, x, 0.34, 0.29), box(0.014, 0.12, 0.014, fr, x - 0.063, 0.22, 0.29), box(0.014, 0.12, 0.014, fr, x + 0.063, 0.22, 0.29));
    g.add(box(0.008, 0.12, 0.012, fr, x, 0.22, 0.292), box(0.12, 0.008, 0.012, fr, x, 0.276, 0.292));
    for (const sx of [-1, 1]) g.add(box(0.05, 0.13, 0.01, shutter, x + sx * 0.1, 0.215, 0.292));
    g.add(box(0.14, 0.04, 0.05, matte("#8a5a35"), x, 0.17, 0.3));
    for (const dx of [-0.045, 0, 0.045]) g.add(ball(0.022, rose, x + dx, 0.215, 0.305, 0));
  }
  // A window in each gable end too: from the field's camera the side wall is often the one in view.
  for (const sd of [-1, 1]) {
    const x = sd * 0.375;
    g.add(box(0.01, 0.12, 0.12, duskLamps.windows, x, 0.22, 0));
    g.add(box(0.014, 0.014, 0.14, fr, x + sd * 0.004, 0.34, 0), box(0.014, 0.12, 0.014, fr, x + sd * 0.004, 0.22, -0.063), box(0.014, 0.12, 0.014, fr, x + sd * 0.004, 0.22, 0.063));
    g.add(box(0.012, 0.12, 0.008, fr, x + sd * 0.006, 0.22, 0), box(0.012, 0.008, 0.12, fr, x + sd * 0.006, 0.276, 0));
    for (const sz of [-1, 1]) g.add(box(0.01, 0.13, 0.05, shutter, x + sd * 0.008, 0.215, sz * 0.1));
    g.add(box(0.05, 0.04, 0.14, matte("#8a5a35"), x + sd * 0.02, 0.14, 0));
    for (const dz of [-0.045, 0, 0.045]) g.add(ball(0.022, rose, x + sd * 0.025, 0.185, dz, 0));
  }
  // A water butt at the back corner and a log pile against the far gable.
  g.add(cyl(0.05, 0.05, 0.12, matte("#3f5a4a", 0.6), -0.32, 0, -0.33, 10));
  for (let k = 0; k < 5; k++) {
    const log = cyl(0.022, 0.022, 0.16, matte(k % 2 ? "#9a6a42" : "#7d5434", 0.9), 0.42, 0, -0.18 + (k % 3) * 0.045, 7);
    log.rotation.x = Math.PI / 2;
    log.position.y = 0.025 + Math.floor(k / 3) * 0.04;
    log.position.z = -0.12 + ((k % 3) - 1) * 0.045;
    g.add(log);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  bake(g);
  const outer = new THREE.Group();
  outer.add(g);
  outer.userData.chimney = new THREE.Vector3(0.2, 0.9, -0.1);
  outer.userData.body = g;
  return outer;
}

/** Plan item 157: Hollowell's depot by the gate, facing +x (the renderer turns it to face the lane). About 1.6 x 1.1
 * x 1.4 world units before its scale.
 * Plan item 179: Hollowell's glossy shed, so it reads at a glance as theirs: white plastic walls, a teal fascia
 * over a ribbed rolling shutter (its own part, `userData.shutter`, so a round can raise it), a floodlight on a pole
 * and a painted loading bay in front of the door, striped where the vans pull in.
 * Plan item 391: a flat white roof with plant, skylights and the logotype (was a pitched orange roof). */
export function buildDepot(): THREE.Group {
  const g = new THREE.Group();
  const white = plastic("#f3f5f7", 0.22);
  // Plan item 336: the canopy band and fascia in Hollowell's lit orange, as the 2D megastore's (it was teal like the
  // roof, so from the camera the depot read as one flat teal box); the roof stays teal.
  const orange = duskLamps.neon;
  // The shed, on a low grey plinth.
  g.add(box(1.5, 0.06, 1.7, matte("#9aa3ab"), 0, 0, 0));
  g.add(box(1.4, 0.86, 1.6, white, 0, 0.06, 0));
  // Plan item 391: a fulfilment centre's flat roof, not a pitched orange one (from the camera, which mostly sees roof,
  // the depot read as an orange box): a white membrane inside a chrome parapet, two grey plant units, lit skylight
  // strips and Hollowell's logotype painted large and backlit across the roof, so it reads as their building from above.
  // Plan item 410: a glossy white membrane (it was matte and read as a grey box from the field camera).
  // Plan item 771: the membrane laid in pale grey sheets with welded seams, a yellow-lined walkway to the plant and
  // drain outlets (from the field camera it read as one flat white slab).
  const roofTex = paintedTexture("depot-roof", 256, 256, (cx, w, h) => {
    const r = texRand(1771);
    cx.fillStyle = "#e4e9ee";
    cx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      cx.fillStyle = `rgba(${150 + r() * 30},${160 + r() * 30},${172 + r() * 30},${0.12 + r() * 0.1})`;
      cx.fillRect(0, i * 32, w, 32);
    }
    cx.strokeStyle = "rgba(120,132,145,0.55)";
    cx.lineWidth = 1.5;
    for (let i = 1; i < 8; i++) { cx.beginPath(); cx.moveTo(0, i * 32); cx.lineTo(w, i * 32); cx.stroke(); }
    cx.strokeStyle = "#e0b62c";
    cx.lineWidth = 3;
    cx.strokeRect(150, 10, 26, h - 20);
    cx.fillStyle = "#5a636c";
    for (const [x, y] of [[30, 40], [30, 216], [226, 128]] as const) { cx.beginPath(); cx.arc(x, y, 5, 0, Math.PI * 2); cx.fill(); }
  });
  g.add(box(1.46, 0.05, 1.66, roofTex ? new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.35 }) : plastic("#eef2f5", 0.18), 0, 0.92, 0));
  // Plan item 771: the walls in grey-jointed cladding panels with a dark glazed band under the brand stripe.
  const joint = matte("#a9b3bd", 0.5);
  for (const sz of [-1, 1]) {
    for (let k = -3; k <= 3; k++) g.add(box(0.012, 0.5, 0.008, joint, k * 0.2, 0.06, sz * 0.803));
    g.add(box(1.38, 0.012, 0.008, joint, 0, 0.3, sz * 0.803));
  }
  for (const sx of [-1]) for (let k = -3; k <= 3; k++) g.add(box(0.008, 0.5, 0.012, joint, sx * 0.703, 0.06, k * 0.22));
  const ribbon = glass("#1d2d3b");
  for (const sz of [-1, 1]) g.add(box(1.2, 0.1, 0.012, ribbon, 0, 0.42, sz * 0.806));
  g.add(box(0.012, 0.1, 1.4, ribbon, -0.706, 0.42, 0));
  const chrome = gloss("#cfd6dc", 0.6);
  for (const x of [-0.72, 0.72]) g.add(box(0.04, 0.08, 1.66, chrome, x, 0.95, 0));
  for (const z of [-0.81, 0.81]) g.add(box(1.46, 0.08, 0.04, chrome, 0, 0.95, z));
  const plant = matte("#8d969f", 0.6);
  for (const z of [-0.52, 0.52]) {
    g.add(box(0.34, 0.14, 0.26, plant, -0.42, 0.97, z));
    g.add(cyl(0.08, 0.08, 0.02, matte("#3b4148"), -0.42, 1.11, z));
  }
  for (const z of [-0.55, 0.55]) g.add(box(0.2, 0.025, 0.1, glow("#dff1ff", 0.6), -0.1, 0.97, z));
  // Plan item 771: a solar array on the roof's free middle (two rows of three dark-blue panels on grey racks, tilted
  // to the sun) and a glazed atrium strip down the roof's front edge, so the roof the camera sees isn't a pale slab.
  const cell = glass("#1f3c6e");
  const rack = matte("#7d8791", 0.5);
  for (const x of [-0.56, -0.28]) for (const z of [-0.24, 0, 0.24]) {
    const p = bx(0.2, 0.016, 0.22, cell, x, 1.0, z);
    p.rotation.z = 0.32;
    g.add(p, box(0.02, 0.05, 0.2, rack, x + 0.07, 0.945, z));
    for (const dx of [-0.05, 0.05]) {
      const line = bx(0.006, 0.019, 0.215, rack, x + dx * Math.cos(0.32), 1.0 + dx * Math.sin(0.32), z);
      line.rotation.z = 0.32;
      g.add(line);
    }
  }
  g.add(box(0.12, 0.03, 1.3, glass("#7fb3d6"), 0.12, 0.94, 0));
  for (let k = -4; k <= 4; k++) g.add(box(0.13, 0.034, 0.012, chrome, 0.12, 0.94, k * 0.15));
  // Plan item 771: drawn through paintedTexture, so the model also builds where there is no canvas (unit tests).
  const logoTex = paintedTexture("", 512, 160, (lc) => {
    lc.fillStyle = "#ef7a2a";
    lc.beginPath();
    lc.roundRect(6, 6, 500, 148, 22);
    lc.fill();
    lc.fillStyle = "rgba(255,255,255,0.35)";
    lc.fillRect(22, 16, 468, 14);
    lc.fillStyle = "#fff6d6";
    lc.font = "800 96px 'Hedgerow UI', system-ui, sans-serif";
    lc.textAlign = "center";
    lc.textBaseline = "middle";
    lc.fillText("HOLLOWELL", 256, 88, 470);
  });
  const roofLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.4),
    new THREE.MeshStandardMaterial({ map: logoTex, emissive: "#ffffff", emissiveMap: logoTex, emissiveIntensity: logoTex ? 0.35 : 0, transparent: true }),
  );
  roofLogo.rotation.x = -Math.PI / 2;
  roofLogo.rotation.z = Math.PI / 2;
  roofLogo.position.set(0.4, 0.952, 0);
  g.add(roofLogo);
  // Plan item 410: the logotype backlit on the brand band's two long sides too (the camera sees a side and the
  // roof), so the depot reads as Hollowell's lit fascia, not a plain box with an orange stripe.
  const sideMat = new THREE.MeshStandardMaterial({ map: logoTex, emissive: "#ffffff", emissiveMap: logoTex, emissiveIntensity: logoTex ? 0.9 : 0, roughness: 0.25, transparent: true });
  for (const side of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.19), sideMat);
    sign.position.set(-0.05, 0.7, side * 0.823);
    if (side < 0) sign.rotation.y = Math.PI;
    g.add(sign);
  }
  // The orange fascia across the front and a brand stripe round the walls under the eaves.
  g.add(box(0.07, 0.24, 1.72, orange, 0.73, 0.7, 0));
  // Plan item 179: the band runs round all four walls (the camera mostly sees a side and the roof, not the door).
  g.add(box(1.44, 0.2, 1.64, orange, 0, 0.6, 0));
  // The door's frame, dark, and the shutter in it: ribbed slats that roll up into the fascia.
  g.add(box(0.05, 0.64, 1.06, matte("#3b4148"), 0.71, 0.06, 0));
  const shutter = new THREE.Group();
  shutter.add(box(0.03, 0.6, 0.96, matte("#d7dce1", 0.5), 0, 0, 0));
  for (let i = 0; i < 6; i++) shutter.add(box(0.035, 0.018, 0.96, matte("#a7afb7", 0.5), 0.008, 0.06 + i * 0.09, 0));
  shutter.position.set(0.735, 0.08, 0);
  g.add(shutter);
  g.userData.shutter = shutter;
  // The loading bay: dark tarmac in front of the door, yellow lines down its sides and chevrons where vans stop.
  const tarmac = matte("#40464d", 0.9);
  const paint = matte("#f2c230", 0.6);
  g.add(box(1.0, 0.012, 1.3, tarmac, 1.25, 0, 0));
  for (const z of [-0.6, 0.6]) g.add(box(1.0, 0.016, 0.05, paint, 1.25, 0, z));
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      const c = box(0.06, 0.016, 0.34, paint, 0.95 + i * 0.22, 0, side * 0.15);
      c.rotation.y = side * 0.75;
      g.add(c);
    }
  }
  // The floodlight: a pole at the bay's corner, its lamp angled down onto the door.
  g.add(cyl(0.025, 0.03, 1.35, matte("#59616a"), 0.85, 0, 0.82));
  const lamp = box(0.16, 0.08, 0.12, matte("#2f353b"), 0, 0, 0);
  lamp.position.set(0.82, 1.32, 0.76);
  lamp.rotation.x = -0.5;
  g.add(lamp);
  g.add(box(0.13, 0.012, 0.09, glow("#fff1c2", 0.7), 0.82, 1.3, 0.735));
  // Plan item 336: a lit strip along the canopy's top edge, an amber LED board on the fascia (where the count docks),
  // and glass shop windows either side of the shutter, so the front reads as a lit megastore.
  g.add(box(0.02, 0.035, 1.64, glow("#ffd59a", 0.8), 0.78, 0.9, 0));
  g.add(box(0.02, 0.12, 0.92, glow("#ffb547", 0.9), 0.775, 0.74, 0));
  const pane = gloss("#5f9fc8", 0.3);
  for (const z of [-0.67, 0.67]) {
    g.add(box(0.02, 0.38, 0.2, matte("#c3ccd5", 0.4), 0.715, 0.12, z));
    g.add(box(0.025, 0.34, 0.16, pane, 0.72, 0.14, z));
  }
  // Plan item 771: the bay's gate: a guard booth with a lit window, and a barrier arm striped red and white across
  // the bay's mouth on a yellow post; bollards along the bay's sides and a totem bearing the logotype. All of it
  // inside the shed's own depth (|z| <= 0.86), so the depot's box doesn't grow over the field (e2e hedgerow-depot3d).
  const booth = matte("#dfe4e9", 0.4);
  g.add(box(0.2, 0.3, 0.2, booth, 1.62, 0, -0.75));
  g.add(box(0.012, 0.13, 0.16, glass("#2b4a5e"), 1.725, 0.13, -0.75));
  g.add(box(0.24, 0.03, 0.2, duskLamps.neon, 1.62, 0.3, -0.75));
  g.add(box(0.06, 0.24, 0.06, matte("#f2c230", 0.5), 1.7, 0, -0.6));
  const arm = new THREE.Group();
  for (let k = 0; k < 8; k++) arm.add(bx(0.03, 0.03, 0.14, k % 2 ? matte("#f6f6f4", 0.4) : matte("#d23a2e", 0.45), 0, 0, 0.07 + k * 0.14));
  arm.position.set(1.7, 0.2, -0.6);
  g.add(arm);
  g.userData.barrier = arm;
  const bollard = matte("#f2c230", 0.5);
  for (const z of [-0.72, 0.72]) for (const x of [0.95, 1.25]) g.add(cyl(0.022, 0.022, 0.09, bollard, x, 0, z, 8));
  g.add(box(0.06, 0.62, 0.2, gloss("#2e3a44", 0.5), 1.68, 0, 0.75));
  const totem = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.062), sideMat);
  totem.rotation.y = Math.PI / 2;
  totem.position.set(1.712, 0.52, 0.75);
  g.add(totem);
  g.add(box(0.062, 0.04, 0.2, duskLamps.neon, 1.68, 0.62, 0.75));
  g.userData.depot = true;
  // Where the round's count docks: the fascia's top edge, in the depot's own frame.
  g.userData.fascia = new THREE.Vector3(0.77, 0.94, 0);
  return g;
}

export function buildGate(label: string): THREE.Group {
  const g = new THREE.Group();
  for (const z of [-0.55, 0.55]) g.add(box(0.12, 0.9, 0.12, gloss("#cfd6dc", 0.6), 0, 0, z));
  const bar = box(0.1, 0.22, 1.2, gloss(C.teal, 0.2), 0, 0.9, 0);
  g.add(bar);
  // Plan item 253: the crossbar stands down with the board (alone, from a phone's high camera, it read as a stray teal bar).
  g.userData.bar = bar;
  // Plan item 98: the town's name read about 9 px at D. The board is taller (0.2 -> 0.34) and a little wider than the
  // crossbar, and the word is fitted to its width, so the letters stand about twice as tall.
  const W = 1.34, H = 0.34;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = Math.round((512 * H) / W);
  const ctx = c.getContext("2d");
  let capFrac = 0.5;
  if (ctx) {
    // Plan item 336: a lit corporate board, not a flat label: a glossy teal gradient lit from above, a chrome frame,
    // a white sheen across its top, and the orange brand stripe of the depot along its foot.
    const gr = ctx.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, "#2fb0ac");
    gr.addColorStop(0.55, "#1f8a8a");
    gr.addColorStop(1, "#14605f");
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(10, 10, c.width - 20, c.height * 0.18);
    ctx.fillStyle = "#ef7a2a";
    ctx.fillRect(10, c.height - 22, c.width - 20, 12);
    ctx.strokeStyle = "#dfe5ea";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
    ctx.strokeStyle = "#8e9aa6";
    ctx.lineWidth = 2;
    ctx.strokeRect(9, 9, c.width - 18, c.height - 18);
    ctx.fillStyle = "#f4fbfb";
    let size = Math.round(c.height * 0.66);
    ctx.font = `bold ${size}px 'Hedgerow UI', system-ui, sans-serif`;
    const fit = (c.width - 44) / Math.max(1, ctx.measureText(label).width);
    if (fit < 1) {
      size = Math.floor(size * fit);
      ctx.font = `bold ${size}px 'Hedgerow UI', system-ui, sans-serif`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, c.width / 2, c.height / 2 + 3);
    capFrac = (size * 0.72) / c.height;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: tex, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.3, fog: false }));
  // It reads as a label: drawn over the verge's pines and the gate's own bar rather than hidden by them.
  const signMat = sign.material as THREE.MeshStandardMaterial;
  signMat.depthTest = false;
  // In the transparent pass, last, so the lane's translucent set pieces and water don't paint over it.
  signMat.transparent = true;
  sign.renderOrder = 10;
  sign.castShadow = false;
  sign.position.set(0.055, 1.01 + (H - 0.2) / 2, 0);
  sign.rotation.y = Math.PI / 2;
  // The renderer turns the board to face the camera each frame (a phone looks almost straight down on it, edge on);
  // the letters' cap height in world units is kept for `gateSigns()`, which projects it to CSS px for tests.
  sign.userData.gateSignCap = capFrac * H;
  g.add(sign);
  g.userData.sign = sign;
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== sign) o.castShadow = true;
  });
  return g;
}

export function buildTree(kind: "oak" | "pine" | "dead", rand: () => number, leafColors: string[]): THREE.Group {
  const g = new THREE.Group();
  if (kind === "pine") {
    g.add(cyl(0.05, 0.07, 0.3, matte(C.woodDark)));
    for (let i = 0; i < 3; i++) g.add(cone(0.42 - i * 0.1, 0.5, matte(i % 2 ? "#3f6a3a" : "#467548"), 0, 0.25 + i * 0.28, 0, 7));
  } else if (kind === "dead") {
    g.add(cyl(0.04, 0.07, 0.8, matte("#5b4636")));
    const b = cyl(0.02, 0.03, 0.4, matte("#5b4636"), 0.1, 0.5, 0);
    b.rotation.z = -0.8;
    g.add(b);
  } else {
    g.add(cyl(0.06, 0.09, 0.45, matte(C.woodDark)));
    for (let i = 0; i < 4; i++) {
      const a = rand() * Math.PI * 2;
      const r = i === 0 ? 0 : 0.18;
      g.add(ball(0.26 + rand() * 0.1, matte(leafColors[Math.floor(rand() * leafColors.length)]!), Math.cos(a) * r, 0.62 + rand() * 0.2, Math.sin(a) * r, 1));
    }
  }
  const s = 0.8 + rand() * 0.5;
  g.scale.setScalar(s);
  g.rotation.y = rand() * Math.PI * 2;
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** Plan item 66: an old scarecrow out on the verge (scenery, not the tower: no hat brim, a sack head, a tilt). */
export function buildScarecrowProp(): THREE.Group {
  // Plan item 539: a dressed scarecrow, not sticks: a patched coat with straw at its cuffs and hem, a stitched sack
  // face and a wide-brimmed hat.
  const wood = matte("#8a6a44", 0.8);
  const coat = matte("#b5523b", 0.85);
  const patch = matte("#6f8a4e", 0.9);
  const patch2 = matte("#d9b56a", 0.9);
  const sack = matte("#d8c08a", 0.9);
  const straw = matte("#e6c768", 0.9);
  const hat = matte("#7a5a36", 0.85);
  const band = matte("#3a3a52", 0.7);
  const ink = matte(C.ink, 0.6);
  const g = group(
    cyl(0.014, 0.016, 0.5, wood, 0, 0, 0, 6),
    box(0.34, 0.02, 0.02, wood, 0, 0.36, 0),
    // the coat: a body, two sleeves along the crossbar, a straw tuft under the hem
    rbox(0.13, 0.15, 0.07, 0.015, coat, 0, 0.24, 0),
    rbox(0.24, 0.045, 0.05, 0.012, coat, 0, 0.345, 0),
    rot(cone(0.06, 0.06, straw, 0, 0.19, 0, 7), Math.PI),
    // patches sewn on the front and a sleeve
    box(0.04, 0.04, 0.004, patch, -0.03, 0.27, 0.036),
    box(0.035, 0.03, 0.004, patch2, 0.035, 0.31, 0.036),
    box(0.04, 0.03, 0.004, patch, 0.09, 0.352, 0.026),
    // the stitched sack head: eyes and a mouth line
    ball(0.045, sack, 0, 0.42, 0, 1),
    ball(0.008, ink, -0.016, 0.43, 0.04, 0),
    ball(0.008, ink, 0.016, 0.43, 0.04, 0),
    box(0.03, 0.004, 0.004, ink, 0, 0.403, 0.04),
    // the hat: a wide brim, a crown and its band
    cyl(0.085, 0.085, 0.012, hat, 0, 0.452, 0, 12),
    cyl(0.04, 0.048, 0.06, hat, 0, 0.46, 0, 10),
    cyl(0.049, 0.049, 0.014, band, 0, 0.464, 0, 10),
  );
  // straw bursting from each cuff
  for (const sd of [-1, 1]) g.add(rot(cone(0.022, 0.05, straw, sd * 0.14, 0.3425, 0, 6), 0, 0, (-sd * Math.PI) / 2));
  g.rotation.z = 0.08;
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

export function buildRock(rand: () => number): THREE.Mesh {
  const m = mesh(new THREE.DodecahedronGeometry(0.16 + rand() * 0.14, 0), matte(rand() > 0.5 ? "#a9a296" : "#8f897d", 0.95));
  m.scale.set(1, 0.6 + rand() * 0.3, 1);
  m.rotation.set(rand(), rand() * 6, rand());
  return m;
}

// ---- landmarks on the horizon, one set per act ----

export function buildWindmill(): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.35, 0.5, 1.6, matte(C.cream, 0.85), 0, 0, 0, 10));
  g.add(cone(0.42, 0.45, matte(C.red, 0.7), 0, 1.6, 0, 10));
  const sails = new THREE.Group();
  sails.position.set(0, 1.45, 0.45);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(box(0.06, 0.9, 0.02, matte(C.woodDark), 0, 0.05, 0), box(0.24, 0.7, 0.01, matte("#e9e1cf", 0.9), 0.12, 0.2, 0));
    sails.add(arm);
  }
  g.add(sails);
  g.userData.spin = sails;
  return g;
}

export function buildHouse(rand: () => number, lit = false): THREE.Group {
  const g = new THREE.Group();
  const w = 0.7 + rand() * 0.4;
  const walls = ["#f4ede1", "#e9d9c0", "#d9c4a4", "#efe2c8"][Math.floor(rand() * 4)]!;
  g.add(box(w, 0.55, 0.6, matte(walls, 0.85)));
  for (const side of [-1, 1]) {
    const slab = box(w + 0.1, 0.04, 0.42, matte(rand() > 0.5 ? C.red : "#5b5f66", 0.7));
    slab.position.set(0, 0.68, side * 0.16);
    slab.rotation.x = side * 0.75;
    g.add(slab);
  }
  for (const x of [-w / 4, w / 4]) g.add(box(0.12, 0.12, 0.01, lit ? glow("#ffcf7a", 1.4) : matte("#5a7894", 0.3), x, 0.28, 0.305));
  return g;
}

export function buildOffice(rand: () => number, lit: boolean): THREE.Group {
  const g = new THREE.Group();
  const h = 2.2 + rand() * 2.5;
  const w = 0.8 + rand() * 0.6;
  g.add(box(w, h, w, glass("#3a4f66")));
  const win = lit ? glow("#cfe8ff", 1.3) : matte("#9fb6cc", 0.2);
  for (let y = 0.3; y < h - 0.2; y += 0.32)
    for (let x = -w / 2 + 0.12; x < w / 2 - 0.1; x += 0.2) if (rand() > 0.3) g.add(box(0.1, 0.14, 0.01, win, x + 0.05, y, w / 2 + 0.005));
  g.add(box(w * 0.6, 0.12, 0.01, glow(C.teal, 2), 0, h - 0.25, w / 2 + 0.01));
  return g;
}

export function buildLighthouse(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) g.add(cyl(0.3 - i * 0.04, 0.34 - i * 0.04, 0.5, matte(i % 2 ? "#c4433a" : C.cream, 0.7), 0, i * 0.5, 0, 12));
  g.add(cyl(0.22, 0.22, 0.25, glass("#cfe8ff"), 0, 2, 0, 12));
  const lamp = ball(0.14, glow("#fff1b0", 5), 0, 2.13, 0, 1);
  g.add(lamp, cone(0.26, 0.25, matte("#3a3a3a"), 0, 2.25, 0, 12));
  g.userData.light = lamp;
  return g;
}

export function buildBoat(rand: () => number): THREE.Group {
  const g = new THREE.Group();
  g.add(box(0.8, 0.18, 0.3, matte(["#c4433a", "#3f6fb5", "#f2c94c"][Math.floor(rand() * 3)]!, 0.6)));
  // Plan item 259: a mast that holds the sail (it stopped short of it), and a triangular mainsail with a jib turned
  // across it in one mesh, so the rig reads as a boat from any heading (a lone plane edge-on left a red block).
  g.add(cyl(0.018, 0.018, 0.85, matte(C.woodDark), 0, 0.5, 0, 4));
  const sails = geo("boat-sails", () => {
    const b = new THREE.BufferGeometry();
    const jx = Math.cos(1.1) * 0.32;
    const jz = Math.sin(1.1) * 0.32;
    // mainsail: luff up the mast, foot along the boom aft; jib: from the masthead down to the bow, swung across.
    b.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.15, 0, 0, 0.9, 0, 0.38, 0.17, 0, 0, 0.82, 0, 0, 0.2, 0, -jx, 0.16, jz], 3));
    b.computeVertexNormals();
    return b;
  });
  const sail = new THREE.Mesh(sails, matte("#f4ede1", 0.8, false));
  (sail.material as THREE.Material).side = THREE.DoubleSide;
  g.add(sail);
  return g;
}

export function buildCrane(): THREE.Group {
  const g = new THREE.Group();
  const yellow = gloss("#f2b51f", 0.3);
  g.add(box(0.16, 3, 0.16, yellow));
  const jib = box(2.4, 0.1, 0.12, yellow, 0.7, 2.95, 0);
  g.add(jib, box(0.4, 0.3, 0.3, gloss("#3a3a3a", 0.3), -0.4, 2.8, 0));
  g.add(ball(0.06, glow("#ff3b30", 4), 1.85, 3.1, 0, 0));
  return g;
}

export function buildWall(len: number): THREE.Group {
  const g = new THREE.Group();
  const stone = matte("#b8ad96", 0.95);
  g.add(box(len, 0.9, 0.35, stone));
  for (let x = -len / 2 + 0.15; x < len / 2; x += 0.35) g.add(box(0.18, 0.18, 0.35, stone, x, 0.9, 0));
  return g;
}

export function buildTowerKeep(): THREE.Group {
  const g = new THREE.Group();
  const stone = matte("#b8ad96", 0.95);
  g.add(cyl(0.45, 0.5, 2, stone, 0, 0, 0, 10), cone(0.55, 0.7, matte("#5b5f66"), 0, 2, 0, 10));
  g.add(box(0.12, 0.2, 0.01, glow("#ffb85a", 2), 0, 1.3, 0.48));
  return g;
}

// ---- shared tower parts (also used by the megastructures) ----

/** A hollow cannon barrel along +Y (rotate x by PI/2 to point it along +Z): breech, taper, muzzle lip, bore. */
function barrelGeo(r: number, len: number, flare: boolean): THREE.BufferGeometry {
  return geo(`barrel${r},${len},${flare}`, () => {
    const prof = flare
      ? [
          [0, -0.1 * len],
          [r * 0.95, -0.1 * len],
          [r * 1.05, -0.04 * len],
          [r * 0.9, 0.2 * len],
          [r * 0.8, 0.7 * len],
          [r * 1.45, len],
          [r * 1.3, len],
          [r * 0.6, 0.8 * len],
          [r * 0.55, 0.3 * len],
        ]
      : [
          [0, -0.12 * len],
          [r * 0.95, -0.12 * len],
          [r * 1.05, -0.06 * len],
          [r, 0],
          [r * 0.82, len * 0.85],
          [r * 1.08, len * 0.9],
          [r * 1.08, len],
          [r * 0.62, len],
          [r * 0.62, len * 0.3],
        ];
    return new THREE.LatheGeometry(
      prof.map(([a, b]) => new THREE.Vector2(a, b)),
      12,
    );
  });
}

/** A duck (or goose) facing +x, sitting on the water at y=0. */
function duck(goose: boolean): THREE.Group {
  const d = group(
    ball(goose ? 0.08 : 0.065, matte(goose ? "#f4f1ea" : "#f2c94c"), 0, 0.09, 0, 1),
    ball(goose ? 0.04 : 0.035, matte(goose ? "#f4f1ea" : "#3f7a4a"), 0.06, goose ? 0.2 : 0.15, 0, 1),
    rot(cone(0.02, 0.05, matte("#e98a2b"), 0.1, goose ? 0.19 : 0.14, 0, 4), 0, 0, -Math.PI / 2),
    rot(cone(0.03, 0.05, matte(goose ? "#e4ddd0" : "#e0b23c"), -0.07, 0.1, 0, 4), 0, 0, Math.PI / 2 + 0.4),
  );
  return d;
}

const UP = new THREE.Vector3(0, 1, 0);
/** A round strut from a to b (lattice members, braces, chutes, ropes). */
function strut(a: [number, number, number], b: [number, number, number], r: number, mat: M, seg = 5): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(va);
  const len = d.length();
  const m = mesh(geo(`strut${r},${seg}`, () => new THREE.CylinderGeometry(r, r, 1, seg)), mat);
  m.scale.y = len;
  m.position.copy(va).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}

// ---- megastructures ----

/** The long plinth under every megastructure: stone, a coloured top, glowing gold trim and a lantern at each corner. */
function megaBase(top: string): THREE.Group {
  const g = group(box(1.9, 0.07, 0.96, matte(C.stoneDark, 0.95)), box(1.84, 0.02, 0.9, matte(top, 0.9), 0, 0.07, 0));
  for (const z of [-0.482, 0.482]) g.add(box(1.86, 0.018, 0.012, glow(C.gold, 1.1), 0, 0.03, z));
  for (const x of [-0.952, 0.952]) g.add(box(0.012, 0.018, 0.94, glow(C.gold, 1.1), x, 0.03, 0));
  for (const x of [-0.88, 0.88]) for (const z of [-0.43, 0.43]) g.add(box(0.06, 0.1, 0.06, matte(C.stone, 0.95), x, 0.07, z), lantern(x, 0.17, z));
  return g;
}

/** Leafy wall segment along X at depth z, with thorns facing out (sign of z) and blossom. */
function hedgeRun(x0: number, x1: number, z: number, y: number, r = 0.1): THREE.Group {
  const g = new THREE.Group();
  const n = Math.max(2, Math.round((x1 - x0) / (r * 1.1)));
  const out = Math.sign(z) || 1;
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
    g.add(ball(r * (1 + (i % 2) * 0.15), matte(i % 2 ? C.leaf : C.leafDark), x, y + r, z, 1));
    if (i % 2 === 0) g.add(ball(r * 0.18, matte("#fbf5ea", 0.6), x + r * 0.3, y + r * 1.9, z + out * r * 0.4, 0));
    const th = cone(0.018, 0.08, matte("#e9e1cf"), x, 0, z + out * r * 1.05, 4);
    th.rotation.x = (out * Math.PI) / 2;
    th.position.y = y + r * 0.8;
    g.add(th);
  }
  return g;
}

/**
 * A megastructure: two grown towers merged into one. Built centred on the origin, spanning about x = -0.95..0.95
 * (the axis through the two cells) and z = -0.48..0.48, standing on y = 0, facing +Z. Place it at the midpoint of
 * the two cells and rotate about Y so +X runs from one cell to the other. userData: `turret` (aim, local +Z; its
 * rotation.y is relative to the mega's own rotation), `sails` (spin about local Z), `barrel`, `bees`, `ducks`,
 * `arm`, `light`, `flag` as for towers.
 */
export function buildMega(id: MegaId): THREE.Group {
  const root = new THREE.Group();
  const ud = root.userData as Record<string, THREE.Object3D | THREE.Object3D[]>;
  const Y = 0.09;
  const add = (...o: THREE.Object3D[]) => root.add(...o);
  /** Lift a ground prop (built standing on y = 0) onto the plinth. */
  const onY = <T extends THREE.Object3D>(o: T): T => {
    o.position.y += Y;
    return o;
  };
  switch (id) {
    case "harvester": {
      add(megaBase("#8a7a4a"));
      // The silo, at -x.
      const sx = -0.45;
      const sw = 0.28;
      const sh = 1.08;
      const shell = metal("#c7ccd1", 0.35);
      add(cyl(sw + 0.05, sw + 0.06, 0.08, matte(C.stone, 0.95), sx, Y, 0, 16), cyl(sw, sw, sh, shell, sx, Y, 0, 16));
      for (let i = 1; i < 7; i++) add(ring(sw + 0.006, 0.014, metal("#7a8086"), sx, Y + (i * sh) / 7, 0, 24));
      add(mesh(geo(`dome${sw}`, () => new THREE.SphereGeometry(sw, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2)), shell, sx, Y + sh, 0));
      for (const y of [0.45, 0.8]) add(box(0.07, 0.09, 0.03, glow("#ffd76a", 1.4), sx, Y + y, sw - 0.005));
      add(box(0.3, 0.03, 0.006, glow("#e0503a", 1.2), sx, Y + 0.25, sw + 0.002));
      const ladder = new THREE.Group();
      for (const x of [-0.04, 0.04]) ladder.add(box(0.012, sh, 0.012, iron(), x, 0, 0));
      for (let i = 0; i < 12; i++) ladder.add(box(0.08, 0.01, 0.01, iron(), 0, 0.08 + i * 0.09, 0));
      ladder.rotation.y = -Math.PI / 2;
      add(at(ladder, sx - sw - 0.02, Y, 0));
      // The combine, at +x: body, cab, big and small wheels, header and the spinning reel.
      const red = matte("#c4433a");
      add(box(0.5, 0.3, 0.46, red, 0.3, Y + 0.12, 0), box(0.52, 0.03, 0.48, matte("#e0b23c"), 0.3, Y + 0.42, 0));
      add(box(0.2, 0.2, 0.26, glass("#2a3a4a"), 0.36, Y + 0.45, 0), box(0.22, 0.03, 0.28, red, 0.36, Y + 0.65, 0), box(0.12, 0.08, 0.2, glow("#ffe6a0", 0.6), 0.36, Y + 0.5, 0));
      for (const z of [-0.25, 0.25]) {
        add(at(rot(group(cyl(0.16, 0.16, 0.08, matte("#1d1b1b", 0.9), 0, -0.04, 0, 12), cyl(0.09, 0.09, 0.085, matte("#e0b23c"), 0, -0.0425, 0, 8)), Math.PI / 2), 0.18, Y + 0.16, z));
        add(at(rot(group(cyl(0.1, 0.1, 0.06, matte("#1d1b1b", 0.9), 0, -0.03, 0, 10), cyl(0.06, 0.06, 0.065, matte("#e0b23c"), 0, -0.0325, 0, 8)), Math.PI / 2), 0.48, Y + 0.1, z));
      }
      for (const z of [-0.12, 0.12]) add(ball(0.03, glow("#fff2b0", 2.5), 0.56, Y + 0.32, z, 0));
      add(box(0.14, 0.07, 0.86, matte("#e0b23c"), 0.76, Y + 0.02, 0));
      for (let i = 0; i < 9; i++) add(rot(cone(0.018, 0.08, metal("#9aa0a6", 0.35), 0.86, Y + 0.02, -0.4 + i * 0.1, 4), 0, 0, -Math.PI / 2));
      for (const z of [-0.4, 0.4]) add(strut([0.5, Y + 0.35, z * 0.6], [0.78, Y + 0.24, z], 0.012, iron()));
      const reel = new THREE.Group();
      reel.name = "sails";
      reel.position.set(0.78, Y + 0.24, 0);
      reel.add(rot(cyl(0.02, 0.02, 0.84, iron(), 0, -0.42, 0, 6), Math.PI / 2));
      for (const z of [-0.36, 0.36]) reel.add(torus(0.12, 0.01, matte("#e0b23c"), 0, 0, z, 10));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        reel.add(bx(0.025, 0.025, 0.8, matte("#e0b23c"), Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0));
        for (const z of [-0.36, 0.36]) reel.add(rot(bx(0.012, 0.12, 0.012, iron(), Math.cos(a) * 0.06, Math.sin(a) * 0.06, z), 0, 0, a - Math.PI / 2));
      }
      add(reel);
      ud.sails = reel;
      // A grain chute from the silo's shoulder down to the combine.
      add(strut([sx + 0.22, Y + 1.05, 0.05], [0.24, Y + 0.6, 0.05], 0.035, metal("#8a8f94"), 8));
      add(onY(hayBale(-0.84, 0.2, 0.07, 0.3)), onY(hayBale(-0.82, -0.05, 0.07, -0.2)), onY(sack(-0.15, 0.32, 1)), onY(sack(-0.05, 0.36, 0.85)));
      // The scarecrow rides the silo dome, scythe raised; it turns to the lane.
      const turret = new THREE.Group();
      turret.position.set(sx, Y + sh + sw - 0.05, 0);
      turret.add(strawman("#c4433a", C.straw, 1.1));
      const arm = new THREE.Group();
      arm.position.set(0.21, 0.32, 0.02);
      arm.add(cyl(0.012, 0.012, 0.6, matte(C.wood), 0, -0.15, 0, 5));
      const blade = rot(torus(0.17, 0.014, metal("#d9dde2", 0.25), 0, 0, 0, 10, 4, Math.PI * 0.55), 0, Math.PI / 2, 0);
      arm.add(at(group(blade), 0, 0.42, 0.17));
      arm.children[arm.children.length - 1]!.rotation.x = Math.PI;
      turret.add(arm);
      ud.arm = arm;
      const beacon = ball(0.035, glow("#ff6a3a", 3), 0, 0.68, 0, 1);
      turret.add(beacon);
      ud.light = beacon;
      add(turret);
      ud.turret = turret;
      break;
    }
    case "honeymarsh": {
      add(megaBase("#5f6b3a"));
      add(scaled(cyl(0.45, 0.47, 0.04, matte(C.stoneDark, 0.95), 0, Y, 0, 20), 1.95, 1, 0.98));
      add(scaled(cyl(0.41, 0.41, 0.02, gloss("#8f7f3a", 0.05), 0, Y + 0.035, 0, 20), 1.95, 1, 0.98));
      for (const [x, z, r] of [
        [-0.55, 0.18, 0.09],
        [0.5, -0.2, 0.07],
        [0.3, 0.3, 0.05],
      ] as const)
        add(cyl(r, r, 0.006, glow("#f2a516", 0.7), x, Y + 0.055, z, 10));
      for (const r of [reeds(-0.78, -0.12, 4), reeds(0.8, 0.12, 4, 0.2), reeds(-0.35, -0.36, 3), reeds(0.4, 0.36, 3, 0.18)]) add(onY(r));
      add(lily(-0.4, Y + 0.056, 0.22, 0.06, true), lily(0.55, Y + 0.056, 0.05, 0.05), lily(0.2, Y + 0.056, -0.32, 0.055, true));
      // Stilted platform with a tower of stacked skeps, crowned by a honey lantern.
      for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) add(box(0.04, 0.42, 0.04, matte(C.woodDark), x, Y, z));
      for (const z of [-0.2, 0.2]) add(strut([-0.2, Y + 0.05, z], [0.2, Y + 0.38, z], 0.01, matte(C.woodDark)));
      add(box(0.54, 0.04, 0.54, matte(C.wood), 0, Y + 0.42, 0));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        add(at(rot(cone(0.016, 0.05, glow("#f2a516", 1.2), 0, -0.025, 0, 5), Math.PI), Math.cos(a) * 0.25, Y + 0.395, Math.sin(a) * 0.25));
      }
      const straw = matte("#d9a649");
      add(skep(0.26, 0.42, straw, Y + 0.46), skep(0.2, 0.33, straw, Y + 0.84), skep(0.14, 0.25, straw, Y + 1.14));
      add(cyl(0.035, 0.035, 0.07, glow("#ffb829", 3), 0, Y + 1.38, 0, 8), cone(0.05, 0.05, iron(), 0, Y + 1.45, 0, 6), ball(0.02, metal(C.gold, 0.3), 0, Y + 1.52, 0, 0));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(cone(0.02, 0.06, metal(C.gold, 0.3), Math.cos(a) * 0.05, Y + 1.36, Math.sin(a) * 0.05, 4));
      }
      // A plank walk from the front edge to the platform.
      for (let i = 0; i < 4; i++) add(box(0.14, 0.015, 0.05, matte(i % 2 ? C.wood : "#9a6a40"), 0, Y + 0.05 + i * 0.1, 0.42 - i * 0.05));
      // Two lesser hives on posts in the marsh, with jars of honey.
      for (const sd of [-1, 1]) {
        const x = sd * 0.62;
        add(cyl(0.02, 0.02, 0.22, matte(C.woodDark), x, Y, -0.08, 5), box(0.22, 0.03, 0.22, matte(C.wood), x, Y + 0.22, -0.08));
        add(skep(0.12, 0.22, straw, Y + 0.25, x, -0.08));
        add(cyl(0.025, 0.025, 0.05, glow("#f2a516", 0.8), x + 0.08 * sd, Y + 0.25, 0.0, 8));
      }
      const bees = new THREE.Group();
      for (let i = 0; i < 8; i++) bees.add(ball(0.025, glow("#ffd23f", 1.2), 0, 0, 0, 0));
      bees.position.set(0, Y + 0.95, 0);
      add(bees);
      ud.bees = bees;
      break;
    }
    case "fortress": {
      add(megaBase("#6b7a45"));
      const red = matte(C.red);
      const trim = matte(C.cream);
      add(box(1.0, 0.5, 0.56, red, 0, Y, 0));
      for (let i = 1; i < 10; i++) add(box(0.008, 0.5, 0.006, matte("#9a4230"), -0.5 + i * 0.1, Y, 0.281));
      for (const x of [-0.5, 0.5]) for (const z of [-0.28, 0.28]) add(box(0.035, 0.5, 0.035, trim, x, Y, z));
      add(pitchedRoof(1.0, 0.56, 0.3, matte(C.woodDark), Y + 0.5, red));
      add(box(1.04, 0.025, 0.02, trim, 0, Y + 0.49, 0.29));
      // Great doors with the white X; lanterns either side.
      add(box(0.32, 0.38, 0.012, trim, 0, Y, 0.285), box(0.005, 0.38, 0.014, matte(C.ink), 0, Y, 0.286));
      for (const sd of [-1, 1]) {
        const x1 = box(0.22, 0.025, 0.014, red, sd * 0.08, Y + 0.18, 0.29);
        x1.rotation.z = 1.05 * sd;
        const x2 = box(0.22, 0.025, 0.014, red, sd * 0.08, Y + 0.18, 0.29);
        x2.rotation.z = -1.05 * sd;
        add(x1, x2, lantern(sd * 0.22, Y + 0.3, 0.3));
      }
      for (const x of [-0.36, 0.36]) add(box(0.1, 0.1, 0.01, trim, x, Y + 0.24, 0.282), box(0.08, 0.08, 0.012, glow("#ffd98a", 1.1), x, Y + 0.25, 0.283));
      // The hayloft tower on the ridge, with a cupola and a gold cockerel.
      add(box(0.3, 0.38, 0.3, red, 0, Y + 0.6, 0), box(0.12, 0.14, 0.012, glow("#ffd98a", 1.3), 0, Y + 0.76, 0.152), ball(0.05, matte(C.straw), 0, Y + 0.72, 0.16, 0));
      add(pitchedRoof(0.3, 0.3, 0.16, matte(C.woodDark), Y + 0.98, red));
      add(box(0.12, 0.14, 0.12, trim, 0, Y + 1.12, 0), rot(cone(0.11, 0.16, matte("#5b5f66"), 0, Y + 1.26, 0, 4), 0, Math.PI / 4));
      add(cyl(0.006, 0.006, 0.18, iron(), 0, Y + 1.42, 0, 4), scaled(ball(0.035, metal(C.gold, 0.25), 0, Y + 1.6, 0, 0), 1.4, 1, 0.4), cone(0.014, 0.05, metal(C.gold, 0.25), 0.04, Y + 1.6, 0, 4));
      // Hedge walls front (broken by the doors) and back, thorned; two hedge towers at the ends.
      add(hedgeRun(-0.74, -0.24, 0.36, Y), hedgeRun(0.24, 0.74, 0.36, Y), hedgeRun(-0.74, 0.74, -0.36, Y));
      for (const sd of [-1, 1]) {
        const x = sd * 0.73;
        add(cyl(0.16, 0.19, 0.12, matte(C.stone, 0.95), x, Y, 0, 10));
        add(ball(0.19, matte(C.leafDark), x, Y + 0.28, 0, 1), ball(0.16, matte(C.leaf), x, Y + 0.56, 0, 1), ball(0.12, matte(C.leafLight), x, Y + 0.8, 0, 1));
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const yy = Y + 0.3 + (i % 3) * 0.22;
          const r = 0.19 - (i % 3) * 0.035;
          const t = cone(0.02, 0.09, matte("#e9e1cf"), x + Math.cos(a) * r, yy, Math.sin(a) * r, 4);
          t.rotation.set(Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4);
          add(t);
        }
        for (let i = 0; i < 6; i++) add(ball(0.025, matte("#e8748b", 0.6), x + Math.cos(i * 2.3) * 0.17, Y + 0.35 + (i % 3) * 0.2, Math.sin(i * 2.3) * 0.17, 0));
        const p = pennant(sd < 0 ? "#c4433a" : "#3f6fb5", x, Y + 0.9, 0, 0.36, 0.16);
        add(p);
        if (sd > 0) ud.flag = p.userData.flag as THREE.Object3D;
      }
      // Farmhands with shovels at the doors.
      for (const sd of [-1, 1]) {
        const f = person(sd < 0 ? "#5d7a3a" : "#7a5a3a", "#efd6c4", "#e2c06a", "#5a3a28");
        f.add(cyl(0.008, 0.008, 0.4, matte(C.wood), 0.05, 0, 0.13, 4), box(0.06, 0.08, 0.01, metal("#9aa0a6"), 0.05, 0, 0.13));
        f.scale.setScalar(0.55);
        f.rotation.y = -Math.PI / 2;
        add(at(f, sd * 0.3, Y, 0.36));
      }
      break;
    }
    case "grandmarket": {
      add(megaBase("#a89a7a"));
      const brick = matte("#b36a4a");
      const cream = matte(C.cream);
      // Arcaded ground floor: back wall with lit shop windows, a row of columns.
      add(box(1.2, 0.36, 0.36, brick, 0, Y, -0.1));
      for (let i = 0; i < 4; i++) add(box(0.18, 0.18, 0.01, glow("#ffe39a", 1), -0.45 + i * 0.3, Y + 0.08, 0.081));
      for (let i = 0; i < 6; i++) {
        const x = -0.55 + i * 0.22;
        add(cyl(0.035, 0.04, 0.36, cream, x, Y, 0.2, 8), box(0.08, 0.025, 0.08, cream, x, Y + 0.335, 0.2));
      }
      // Upper hall with a row of tall lit windows and flower boxes; cornice; slate roof.
      add(box(1.3, 0.36, 0.62, brick, 0, Y + 0.36, -0.02), box(1.34, 0.03, 0.66, cream, 0, Y + 0.36, -0.02), box(1.36, 0.03, 0.66, cream, 0, Y + 0.72, -0.02));
      for (let i = 0; i < 5; i++) {
        const x = -0.5 + i * 0.25;
        add(box(0.12, 0.2, 0.008, cream, x, Y + 0.44, 0.29), box(0.09, 0.17, 0.01, glow("#ffe39a", 1.1), x, Y + 0.455, 0.292), flowerBox(x, Y + 0.42, 0.31, 0.13));
      }
      add(at(pitchedRoof(1.3, 0.62, 0.22, matte("#5b5f66"), Y + 0.75, brick), 0, 0, -0.02));
      // The clock tower: two lit clock faces, an open belfry with a gold bell, a spire and the town banner.
      add(box(0.26, 0.5, 0.26, cream, 0, Y + 0.8, 0));
      for (const z of [-1, 1]) add(disc(0.08, 0.01, glow("#fff4d0", 1.4), 0, Y + 1.14, z * 0.132, 14), disc(0.09, 0.008, metal(C.gold, 0.3), 0, Y + 1.14, z * 0.128, 14));
      add(box(0.006, 0.06, 0.004, matte(C.ink), 0, Y + 1.16, 0.139), box(0.04, 0.006, 0.004, matte(C.ink), 0.02, Y + 1.14, 0.139));
      for (const x of [-0.11, 0.11]) for (const z of [-0.11, 0.11]) add(box(0.035, 0.18, 0.035, cream, x, Y + 1.3, z));
      add(ball(0.05, metal(C.gold, 0.25), 0, Y + 1.38, 0, 1), box(0.28, 0.03, 0.28, cream, 0, Y + 1.48, 0));
      add(rot(cone(0.2, 0.3, matte("#5b5f66"), 0, Y + 1.51, 0, 4), 0, Math.PI / 4), ball(0.025, metal(C.gold, 0.25), 0, Y + 1.83, 0, 0));
      const p = pennant("#3f6fb5", 0, Y + 1.83, 0, 0.24, 0.16);
      add(p);
      ud.flag = p.userData.flag as THREE.Object3D;
      // Market stalls at both ends; bunting along the arcade; crates of produce.
      for (const sd of [-1, 1]) {
        const x = sd * 0.8;
        const awn = sd < 0 ? "#c4433a" : "#3f6fb5";
        add(box(0.24, 0.14, 0.18, matte(C.wood), x, Y, 0.12));
        for (const [i, c] of ["#d4544a", "#f2c94c", "#5f8f3f"].entries()) add(ball(0.035, matte(c, 0.5), x - 0.07 + i * 0.07, Y + 0.17, 0.14, 0));
        for (const xx of [-0.11, 0.11]) add(box(0.02, 0.36, 0.02, matte(C.wood), x + xx, Y, 0.03));
        for (let i = 0; i < 4; i++) {
          const strip = box(0.07, 0.02, 0.26, matte(i % 2 ? C.cream : awn), x - 0.105 + i * 0.07, Y + 0.36, 0.1);
          strip.rotation.x = 0.35;
          add(strip, box(0.065, 0.04, 0.006, matte(i % 2 ? awn : C.cream), x - 0.105 + i * 0.07, Y + 0.27, 0.235));
        }
      }
      add(bunting(-0.6, 0.6, Y + 0.355, 0.25, 12, 0.05));
      add(onY(crate(-0.35, 0.36, 0.09, "#e98a2b", 0.2)), onY(crate(0.4, 0.37, 0.09, "#5f8f3f", -0.2)), lantern(0, Y + 0.25, 0.2));
      break;
    }
    case "tribunal": {
      add(megaBase("#9a9183"));
      const stone = matte("#ece6da", 0.7);
      const cx = -0.22;
      add(box(1.24, 0.06, 0.76, stone, cx, Y, 0), box(1.0, 0.03, 0.08, stone, cx, Y, 0.42));
      add(box(1.06, 0.5, 0.4, stone, cx, Y + 0.06, -0.12));
      add(box(0.14, 0.26, 0.01, matte("#5a3a28"), cx, Y + 0.06, 0.081), box(0.16, 0.03, 0.012, metal(C.gold, 0.3), cx, Y + 0.32, 0.082));
      for (const dx of [-0.3, 0.3]) add(box(0.1, 0.16, 0.01, glow("#ffe39a", 1), cx + dx, Y + 0.2, 0.081));
      for (let i = 0; i < 6; i++) {
        const x = cx - 0.5 + i * 0.2;
        add(cyl(0.04, 0.045, 0.48, stone, x, Y + 0.06, 0.26, 10), box(0.09, 0.03, 0.09, stone, x, Y + 0.06, 0.26), box(0.1, 0.03, 0.1, stone, x, Y + 0.51, 0.26));
      }
      add(box(1.24, 0.06, 0.72, stone, cx, Y + 0.54, 0), box(1.1, 0.02, 0.006, glow(C.gold, 1), cx, Y + 0.56, 0.362));
      add(at(pediment(1.26, 0.26, 0.72, stone, Y + 0.6, 0.36), cx, Y + 0.6, -0.36));
      add(disc(0.07, 0.01, glow(C.gold, 1.2), cx, Y + 0.7, 0.362, 12));
      // Justice on the apex: a robed figure, blindfolded, holding the scales.
      const j = group(
        cyl(0.03, 0.06, 0.16, stone, 0, 0, 0, 8),
        ball(0.035, stone, 0, 0.2, 0, 1),
        box(0.075, 0.012, 0.03, matte(C.ink), 0, 0.2, 0.012),
        box(0.18, 0.008, 0.008, metal(C.gold, 0.25), 0, 0.24, 0),
        cyl(0.03, 0.02, 0.012, metal(C.gold, 0.25), -0.09, 0.19, 0, 8),
        cyl(0.03, 0.02, 0.012, metal(C.gold, 0.25), 0.09, 0.19, 0, 8),
        cyl(0.005, 0.005, 0.24, metal(C.gold, 0.25), 0, 0.04, 0.03, 4),
      );
      add(at(j, cx, Y + 0.86, 0.1));
      // The broadcast mast behind: tapering lattice, painted bands, an ON AIR sign, the dish (aims) and a beacon.
      const mx = 0.66;
      const mz = -0.2;
      const top = Y + 1.78;
      const lattice = metal("#5a5e63", 0.5);
      const corner = (sx: number, sz: number, y: number): [number, number, number] => {
        const s = 0.15 - ((y - Y) / (top - Y)) * 0.11;
        return [mx + sx * s, y, mz + sz * s];
      };
      const cs: Array<[number, number]> = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      for (const [sx, sz] of cs) add(strut(corner(sx, sz, Y), corner(sx, sz, top), 0.014, lattice));
      for (let k = 1; k <= 7; k++) {
        const y = Y + k * 0.25;
        const m = k >= 5 ? (k % 2 ? matte("#c4433a") : matte("#f4ede1")) : lattice;
        for (let e = 0; e < 4; e++) {
          const [ax, az] = cs[e]!;
          const [bx2, bz] = cs[(e + 1) % 4]!;
          add(strut(corner(ax, az, y), corner(bx2, bz, y), 0.008, m, 4));
          if (k < 7) add(strut(corner(ax, az, y), corner(bx2, bz, y + 0.25), 0.005, lattice, 4));
        }
      }
      add(box(0.24, 0.09, 0.02, matte(C.ink), mx, Y + 1.0, mz + 0.105), box(0.2, 0.06, 0.006, glow("#ff3b30", 2.2), mx, Y + 1.015, mz + 0.117));
      add(box(0.14, 0.14, 0.12, matte("#8f969d", 0.7), mx, Y, mz - 0.02), box(0.04, 0.03, 0.005, glow("#bfe8ff", 1.2), mx, Y + 0.08, mz + 0.042));
      add(strut([mx - 0.08, Y + 1.2, mz], [cx + 0.4, Y + 0.7, -0.1], 0.006, matte(C.ink), 4));
      const turret = new THREE.Group();
      turret.position.set(mx, top, mz);
      const dish = mesh(geo("megaDish", () => new THREE.SphereGeometry(0.2, 14, 4, 0, Math.PI * 2, 0, Math.PI / 3)), metal("#d9dde2", 0.3), 0, 0, 0);
      dish.rotation.x = -Math.PI / 2;
      dish.position.z = 0.06;
      turret.add(dish, at(rot(cyl(0.008, 0.008, 0.2, iron(), 0, -0.1, 0, 4), Math.PI / 2), 0, 0, 0.12), ball(0.025, metal("#5a5e63"), 0, 0, 0.22, 0));
      turret.add(cyl(0.005, 0.005, 0.3, lattice, 0, 0.05, -0.04, 4));
      const lamp = ball(0.045, glow("#ff3b30", 3), 0, 0.14, -0.04, 1);
      turret.add(lamp);
      ud.light = lamp;
      add(turret);
      ud.turret = turret;
      break;
    }
    case "stormhive": {
      add(megaBase("#7a8a4a"));
      const white = matte(C.cream, 0.8);
      const H = 1.22;
      for (const m of [cyl(0.36, 0.38, 0.12, matte(C.stone, 0.95), 0, Y, 0, 8), cyl(0.2, 0.33, H - 0.12, white, 0, Y + 0.12, 0, 8), cyl(0.33, 0.34, 0.05, matte("#3a3430"), 0, Y + 0.12, 0, 8)])
        add(rot(m, 0, Math.PI / 8));
      add(box(0.12, 0.2, 0.02, matte(C.woodDark), 0, Y + 0.12, 0.31), cone(0.07, 0.05, matte(C.woodDark), 0, Y + 0.32, 0.31, 4));
      const rAt = (h: number) => (0.33 - 0.13 * ((h - 0.12) / (H - 0.12))) * Math.cos(Math.PI / 8);
      for (const [a, h] of [
        [0, 0.62],
        [0, 0.92],
        [Math.PI / 2, 0.75],
        [-Math.PI / 2, 0.5],
      ] as const)
        add(rot(box(0.05, 0.07, 0.02, glow("#ffd98a", 1.2), Math.sin(a) * rAt(h + 0.035), Y + h, Math.cos(a) * rAt(h + 0.035)), 0, a));
      // The gallery, with lanterns.
      const gy = Y + 0.38;
      add(cyl(0.44, 0.44, 0.025, matte(C.wood), 0, gy, 0, 16), ring(0.43, 0.009, matte(C.woodDark), 0, gy + 0.1, 0, 20));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        add(box(0.014, 0.1, 0.014, matte(C.woodDark), Math.cos(a) * 0.43, gy, Math.sin(a) * 0.43));
      }
      add(lantern(0.3, gy + 0.1, 0.3), lantern(-0.3, gy + 0.1, 0.3));
      // Hives on stands either side, honey jars, flowers.
      const straw = matte("#d9a649");
      for (const sd of [-1, 1]) {
        const x = sd * 0.7;
        for (const dx of [-0.1, 0.1]) for (const dz of [-0.1, 0.1]) add(box(0.03, 0.1, 0.03, matte(C.woodDark), x + dx, Y, dz));
        add(box(0.28, 0.03, 0.28, matte(C.wood), x, Y + 0.1, 0));
        add(skep(0.16, 0.3, straw, Y + 0.13, x, 0));
        add(cyl(0.025, 0.025, 0.05, glow("#f2a516", 0.9), x + 0.1, Y + 0.13, 0.1, 8));
        for (let i = 0; i < 4; i++) add(onY(flower(x - 0.12 + i * 0.08, 0.3, BUNTING[i % BUNTING.length]!, 0.07)));
      }
      // The cap turns to the lane, carrying the honey-canvas sails (named "sails", spinning about local Z).
      const turret = new THREE.Group();
      turret.position.y = Y + H;
      turret.add(cyl(0.23, 0.22, 0.07, matte(C.woodDark), 0, 0, 0, 10));
      turret.add(scaled(mesh(geo("megaMillCap", () => new THREE.SphereGeometry(0.23, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2)), matte("#e0a83a", 0.8), 0, 0.07, 0), 1, 0.9, 1.15));
      turret.add(ball(0.03, metal(C.gold, 0.3), 0, 0.29, 0, 0));
      const tail = group(box(0.016, 0.016, 0.24, matte(C.woodDark), 0, 0, -0.12));
      for (let i = 0; i < 6; i++) {
        const pivot = group(bx(0.008, 0.1, 0.03, matte(i % 2 ? C.cream : "#e0a83a"), 0, 0.055, 0));
        pivot.rotation.z = (i * Math.PI) / 3;
        tail.add(at(pivot, 0, 0.008, -0.24));
      }
      turret.add(at(tail, 0, 0.12, -0.18));
      const sails = new THREE.Group();
      sails.name = "sails";
      sails.position.set(0, 0.1, 0.3);
      sails.add(rot(cyl(0.03, 0.035, 0.14, matte(C.woodDark), 0, -0.07, 0, 8), Math.PI / 2), disc(0.07, 0.03, glow("#ffb829", 1.6), 0, 0, 0.07, 6));
      const L = 0.74;
      const sw = 0.19;
      const frame = matte(C.woodDark);
      const honey = matte("#f2d27a", 0.9, false);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        arm.add(box(0.035, L + 0.06, 0.03, frame, 0, -0.03, 0.04), box(0.014, L - 0.08, 0.016, frame, sw, 0.08, 0.04));
        for (let k = 0; k < 6; k++) arm.add(box(sw, 0.01, 0.012, frame, sw / 2, 0.1 + (k * (L - 0.12)) / 5, 0.04));
        arm.add(box(sw + 0.02, L - 0.08, 0.004, honey, sw / 2 + 0.005, 0.08, 0.03));
        arm.add(box(sw + 0.022, 0.04, 0.005, matte("#2b2320"), sw / 2 + 0.005, 0.3, 0.03), box(sw + 0.022, 0.04, 0.005, matte("#2b2320"), sw / 2 + 0.005, 0.55, 0.03));
        sails.add(arm);
      }
      turret.add(sails);
      ud.sails = sails;
      add(turret);
      ud.turret = turret;
      const bees = new THREE.Group();
      for (let i = 0; i < 8; i++) bees.add(ball(0.025, glow("#ffd23f", 1.2), 0, 0, 0, 0));
      bees.position.set(0, Y + 0.8, 0.12);
      add(bees);
      ud.bees = bees;
      break;
    }
    case "barrage": {
      add(megaBase("#6b5a3a"));
      add(box(1.8, 0.06, 0.86, matte(C.wood), 0, Y, 0));
      for (let i = 1; i < 7; i++) add(box(1.8, 0.004, 0.006, matte(C.woodDark), 0, Y + 0.06, -0.43 + i * 0.123));
      // A palisade of sharpened logs along the back.
      for (let i = 0; i < 17; i++) {
        const x = -0.82 + i * 0.1025;
        const h = 0.28 + (i % 3) * 0.04;
        add(cyl(0.04, 0.042, h, matte(i % 2 ? C.wood : "#7a4e2c"), x, Y + 0.06, -0.41, 7), cone(0.04, 0.07, matte("#c9a274"), x, Y + 0.06 + h, -0.41, 7));
      }
      add(box(1.74, 0.03, 0.02, matte(C.woodDark), 0, Y + 0.2, -0.37));
      // The battery: three cannons on a turntable (aims), a scarecrow crew behind.
      const bx0 = -0.32;
      add(cyl(0.38, 0.4, 0.05, matte(C.woodDark), bx0, Y + 0.06, 0.02, 14), ring(0.39, 0.012, iron(), bx0, Y + 0.11, 0.02, 24));
      const turret = new THREE.Group();
      turret.position.set(bx0, Y + 0.11, 0.02);
      turret.add(box(0.52, 0.08, 0.36, matte(C.wood), 0, 0, 0), box(0.54, 0.015, 0.38, iron(), 0, 0.08, 0));
      for (const sd of [-1, 1]) turret.add(cartWheel(0.12, sd * 0.29, 0.1, 0.06, C.woodDark));
      const barrel = new THREE.Group();
      barrel.name = "barrel";
      barrel.position.set(0, 0.17, 0.02);
      barrel.rotation.x = -0.5;
      const iron2 = metal("#3b3f44", 0.5);
      const brass = metal("#c9a14a", 0.3);
      for (const x of [-0.16, 0, 0.16]) {
        const l = mesh(barrelGeo(0.06, 0.42, false), iron2, x, 0, 0);
        l.rotation.x = Math.PI / 2;
        barrel.add(l, disc(0.036, 0.004, matte(C.ink), x, 0, 0.13), ball(0.022, iron2, x, 0, -0.065, 0));
        for (const t of [0.1, 0.45, 0.72]) barrel.add(torus(0.06 * (1 - 0.18 * t) + 0.004, 0.01, brass, x, 0, t * 0.42, 12));
        barrel.add(ball(0.016, glow("#ff9a3a", 2.5), x, 0.065, -0.03, 0));
        turret.add(box(0.03, 0.12, 0.1, matte(C.wood), x - 0.065, 0.06, 0.02), box(0.03, 0.12, 0.1, matte(C.wood), x + 0.065, 0.06, 0.02));
      }
      barrel.add(rot(cyl(0.016, 0.016, 0.48, iron(), 0, -0.24, 0, 6), 0, 0, Math.PI / 2));
      turret.add(barrel);
      ud.barrel = barrel;
      for (const sd of [-1, 1]) turret.add(at(strawman(sd < 0 ? "#c4433a" : "#3f6fb5", C.straw, 0.62), sd * 0.16, 0.08, -0.24));
      add(turret);
      ud.turret = turret;
      // A watchtower with a scarecrow lookout, a lantern and the battery's flag.
      const tx = 0.62;
      const tz = -0.06;
      const pr = 0.15;
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const)
        add(box(0.045, 1.4, 0.045, matte(C.woodDark), tx + sx * pr, Y + 0.06, tz + sz * pr));
      for (const sz of [-1, 1]) {
        add(strut([tx - pr, Y + 0.1, tz + sz * pr], [tx + pr, Y + 0.6, tz + sz * pr], 0.012, matte(C.wood)));
        add(strut([tx + pr, Y + 0.6, tz + sz * pr], [tx - pr, Y + 1.05, tz + sz * pr], 0.012, matte(C.wood)));
      }
      add(box(0.42, 0.04, 0.42, matte(C.wood), tx, Y + 1.06, tz));
      for (const sz of [-1, 1]) add(box(0.42, 0.02, 0.02, matte(C.woodDark), tx, Y + 1.18, tz + sz * 0.2), box(0.02, 0.02, 0.42, matte(C.woodDark), tx + sz * 0.2, Y + 1.18, tz));
      add(rot(cone(0.32, 0.26, matte("#7a4e2c"), tx, Y + 1.46, tz, 4), 0, Math.PI / 4));
      // Ladder up the front.
      for (const dx of [-0.05, 0.05]) add(box(0.014, 1.06, 0.014, matte(C.wood), tx + dx, Y + 0.06, tz + pr + 0.03));
      for (let i = 0; i < 9; i++) add(box(0.1, 0.012, 0.012, matte(C.wood), tx, Y + 0.14 + i * 0.11, tz + pr + 0.03));
      const look = strawman("#5d7a3a", C.straw, 0.6);
      look.add(rot(cyl(0.014, 0.02, 0.12, metal("#c9a14a", 0.3), 0.06, 0.38, 0.0, 6), Math.PI / 2 - 0.2));
      add(at(look, tx - 0.06, Y + 1.1, tz));
      add(lantern(tx + 0.12, Y + 1.25, tz + 0.12, "#ffcf6a", 1.3));
      const p = pennant("#c4433a", tx, Y + 1.72, tz, 0.3, 0.16);
      add(p);
      ud.flag = p.userData.flag as THREE.Object3D;
      // Ammunition: sacks of seed potatoes, a heap of spuds, a crate of turnips.
      for (const sk of [sack(0.18, 0.3, 1.1, "#b89a6a", 0.1), sack(0.3, 0.33, 0.95, "#a88a5a", -0.15), sack(0.06, 0.34, 0.9)]) add(sk);
      root.children.slice(-3).forEach((c) => (c.position.y = Y + 0.06));
      const spud = matte("#b08a5a", 0.9);
      for (let i = 0; i < 9; i++) {
        const a = i * 1.7;
        const r = (i % 3) * 0.03;
        add(scaled(ball(0.026, spud, 0.25 + Math.cos(a) * r, Y + 0.085 + (i > 5 ? 0.035 : 0), 0.12 + Math.sin(a) * r, 0), 1.2, 0.9, 1));
      }
      add(at(crate(0, 0, 0.11, "#d8c8e8", 0.3), 0.82, Y + 0.06, 0.25));
      break;
    }
    case "sanctuary": {
      add(megaBase("#7a9a6a"));
      // The pond, on the +x side, with ducks, lilies and reeds.
      const px = 0.5;
      add(cyl(0.42, 0.44, 0.05, matte(C.stoneDark, 0.95), px, Y, 0, 18), cyl(0.37, 0.37, 0.02, gloss(C.water, 0.1), px, Y + 0.04, 0, 20));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const s = mesh(geo("rock05", () => new THREE.DodecahedronGeometry(0.05, 0)), matte(i % 2 ? C.stone : "#b3aa97", 0.95), px + Math.cos(a) * 0.4, Y + 0.06, Math.sin(a) * 0.4);
        s.scale.set(1, 0.6, 1);
        s.rotation.y = i;
        add(s);
      }
      add(onY(reeds(px + 0.28, -0.22, 4)), onY(reeds(px + 0.3, 0.2, 3, 0.18)));
      add(lily(px - 0.1, Y + 0.062, 0.22, 0.06, true), lily(px + 0.18, Y + 0.062, -0.05, 0.05, true), lily(px - 0.05, Y + 0.062, -0.24, 0.055));
      const ducks = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const d = duck(i === 0);
        d.userData.phase = i * 2.1;
        ducks.add(d);
      }
      ducks.position.set(px, Y + 0.02, 0);
      add(ducks);
      ud.ducks = ducks;
      // A jetty from the hospital into the water.
      for (let i = 0; i < 4; i++) add(box(0.075, 0.016, 0.18, matte(i % 2 ? C.wood : "#9a6a40"), 0.02 + i * 0.08, Y + 0.07, 0.25));
      for (const x of [0.06, 0.26]) add(cyl(0.012, 0.012, 0.1, matte(C.woodDark), x, Y, 0.33, 5));
      // The field hospital marquee, on the -x side: walls, a pitched canvas roof, two peaks on poles.
      const tx = -0.45;
      const canvas = matte("#fffbe6");
      const canvas2 = matte("#f2e6c8");
      add(box(0.8, 0.3, 0.66, canvas, tx, Y, 0));
      add(at(pitchedRoof(0.8, 0.66, 0.26, canvas2, Y + 0.3, canvas, matte(C.woodDark)), tx, 0, 0));
      for (let i = 0; i < 8; i++) add(box(0.1, 0.05, 0.008, matte(i % 2 ? "#3fbf8a" : C.cream), tx - 0.35 + i * 0.1, Y + 0.25, 0.36));
      for (const dx of [-0.24, 0.24]) {
        add(cone(0.11, 0.24, canvas2, tx + dx, Y + 0.5, 0, 8), pennant(dx < 0 ? "#3fbf8a" : C.cream, tx + dx, Y + 0.72, 0, 0.45, 0.12));
      }
      add(box(0.18, 0.24, 0.01, matte("#4a3e2e"), tx, Y, 0.332));
      add(box(0.05, 0.16, 0.01, glow("#3fbf8a", 1.6), tx, Y + 0.32, 0.25), box(0.16, 0.05, 0.01, glow("#3fbf8a", 1.6), tx, Y + 0.375, 0.25));
      for (const dx of [-0.26, 0.26]) add(box(0.1, 0.08, 0.008, glow("#ffe6a0", 1), tx + dx, Y + 0.12, 0.332));
      add(onY(lampPost(tx - 0.15, 0.42, 0.3, "#ffe6a0")), onY(lampPost(tx + 0.15, 0.42, 0.3, "#ffe6a0")));
      // Supplies and a herb garden behind the tent.
      const aid = crate(-0.86, 0.15, 0.1, undefined, 0.2);
      aid.add(box(0.03, 0.06, 0.004, glow("#3fbf8a", 0.8), 0, 0.02, 0.052), box(0.06, 0.02, 0.004, glow("#3fbf8a", 0.8), 0, 0.04, 0.052));
      add(at(aid, -0.86, Y, 0.15));
      for (let i = 0; i < 6; i++) add(ball(0.035, matte(i % 2 ? C.leafLight : C.leaf), -0.75 + i * 0.12, Y + 0.03, -0.4, 0));
      // The flagpole with the green-cross banner.
      add(cyl(0.015, 0.02, 1.7, matte("#f4ede1"), 0.05, Y, -0.36, 6), ball(0.03, metal(C.gold, 0.25), 0.05, Y + 1.72, -0.36, 0));
      const flag = group(box(0.3, 0.2, 0.01, matte(C.cream, 0.8), 0.16, -0.1, 0), box(0.05, 0.14, 0.012, glow("#3fbf8a", 1.4), 0.16, -0.07, 0), box(0.14, 0.05, 0.012, glow("#3fbf8a", 1.4), 0.16, -0.025, 0));
      add(at(flag, 0.05, Y + 1.66, -0.36));
      ud.flag = flag;
      break;
    }
  }
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  bake(root);
  root.userData.mega = id;
  return root;
}

/**
 * A landmark (plan item 43) on its footprint, `w` cells across (x) by `d` deep (z), centred on the origin with the
 * ground at y = 0. Baked like the towers; a windmill's sails are left loose (userData.sails) so they can turn.
 */
export function buildLandmark(kind: LandmarkKind, w: number, d: number, seed = 1): THREE.Group {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rand = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
  const g = new THREE.Group();
  const pad = (color: string, inset = 0.08, h = 0.03) => g.add(box(w - inset * 2, h, d - inset * 2, matte(color), 0, 0, 0));
  const tree = (x: number, z: number, r: number, leaf: string, fruit?: string) => {
    g.add(cyl(r * 0.18, r * 0.24, r * 1.2, matte("#6b4a2c"), x, 0, z, 6));
    g.add(ball(r, matte(leaf), x, r * 1.5, z, 1));
    if (fruit) for (let i = 0; i < 4; i++) g.add(ball(r * 0.14, matte(fruit, 0.6), x + (rand() - 0.5) * r * 1.4, r * (1.2 + rand() * 0.7), z + (rand() - 0.5) * r * 1.4, 0));
  };
  const long = w >= d;
  switch (kind) {
    case "green": {
      // Plan item 262: a kept village green, not a flat pad: mown stripes, a low white rail with a gap, flowers.
      {
        const iw = w - 0.16;
        const id = d - 0.16;
        const n = Math.max(4, Math.round((long ? iw : id) * 4));
        const stripe = [matte("#8fc566"), matte("#a2d277")];
        for (let k = 0; k < n; k++) {
          const t = -(long ? iw : id) / 2 + ((k + 0.5) * (long ? iw : id)) / n;
          const sw = (long ? iw : id) / n;
          g.add(long ? box(sw, 0.03, id, stripe[k % 2]!, t, 0, 0) : box(iw, 0.03, sw, stripe[k % 2]!, 0, 0, t));
        }
        const rail = matte("#efe9dc");
        const hw = iw / 2 - 0.03;
        const hd = id / 2 - 0.03;
        for (const [ax, az, bx2, bz] of [
          [-hw, -hd, hw, -hd],
          [-hw, hd, -0.2, hd],
          [0.2, hd, hw, hd],
          [-hw, -hd, -hw, hd],
          [hw, -hd, hw, hd],
        ] as const) {
          const len = Math.hypot(bx2 - ax, bz - az);
          const along = Math.abs(bx2 - ax) > Math.abs(bz - az);
          g.add(box(along ? len : 0.025, 0.025, along ? 0.025 : len, rail, (ax + bx2) / 2, 0.11, (az + bz) / 2));
          const posts = Math.max(2, Math.round(len / 0.3));
          for (let k = 0; k <= posts; k++) g.add(box(0.035, 0.14, 0.035, rail, ax + ((bx2 - ax) * k) / posts, 0.02, az + ((bz - az) * k) / posts));
        }
        const bloom = ["#f2c94c", "#e8e4f2", "#d9667a"];
        for (let k = 0; k < 7; k++) {
          const fx = (rand() - 0.5) * (iw - 0.4);
          const fz = (rand() - 0.5) * (id - 0.4);
          if (Math.hypot(fx, fz) < 0.35) continue;
          g.add(ball(0.045, matte(bloom[k % 3]!), fx, 0.05, fz, 0));
        }
        tree(-w * 0.32, -d * 0.28, 0.14, "#4f8f3c");
      }
      const wellStone = matte("#bdb3a2");
      g.add(cyl(0.2, 0.22, 0.2, wellStone, 0, 0.03, 0, 12));
      g.add(cyl(0.15, 0.15, 0.02, matte("#24343c", 0.2), 0, 0.22, 0, 12));
      g.add(box(0.03, 0.4, 0.03, matte("#5b4330"), -0.18, 0.2, 0), box(0.03, 0.4, 0.03, matte("#5b4330"), 0.18, 0.2, 0));
      g.add(rot(bx(0.46, 0.03, 0.22, matte("#a8402f"), 0, 0.66, 0.08), 0.6, 0, 0), rot(bx(0.46, 0.03, 0.22, matte("#a8402f"), 0, 0.66, -0.08), -0.6, 0, 0));
      g.add(box(0.36, 0.05, 0.1, matte("#7a5534"), -w * 0.3, 0.12, d * 0.32));
      tree(w * 0.33, -d * 0.3, 0.16, "#5c9a42");
      break;
    }
    case "orchard": {
      pad("#7fb35a");
      const n = Math.round((long ? w : d) * 2);
      for (let k = 0; k < n; k++)
        for (const lane of [-0.22, 0.22]) {
          const t = -(long ? w : d) / 2 + ((k + 0.5) * (long ? w : d)) / n;
          tree(long ? t : lane * w, long ? lane * d : t, 0.15, k % 2 ? "#4f8a3a" : "#5c9a42", "#d0442f");
        }
      break;
    }
    case "quarry": {
      // A rim, then benches stepping down (built as rings of slabs above a dark floor).
      pad("#d8ccb0", 0.05, 0.06);
      const steps = ["#c6b893", "#b3a37c", "#9c8c67"];
      steps.forEach((c, k) => g.add(box(w - 0.3 - k * 0.3, 0.03, d - 0.3 - k * 0.3, matte(c), 0, 0.06 + k * 0.005, 0)));
      g.add(box(0.5, 0.01, 0.3, matte("#5a96aa", 0.15), 0.1, 0.08, 0.1));
      for (let k = 0; k < 5; k++) g.add(box(0.12, 0.08, 0.09, matte("#e6dcc4"), (rand() - 0.5) * (w - 0.6), 0.06, (rand() - 0.5) * (d - 0.6)));
      g.add(box(0.24, 0.18, 0.16, matte("#6d6a5f"), w / 2 - 0.25, 0.06, -d / 2 + 0.18));
      break;
    }
    case "farmyard": {
      pad("#c7a979");
      const rail = matte("#7a5534");
      g.add(box(w - 0.2, 0.03, 0.03, rail, 0, 0.16, -d / 2 + 0.1), box(w - 0.2, 0.03, 0.03, rail, 0, 0.16, d / 2 - 0.1));
      g.add(box(0.03, 0.03, d - 0.2, rail, -w / 2 + 0.1, 0.16, 0), box(0.03, 0.03, d - 0.2, rail, w / 2 - 0.1, 0.16, 0));
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.add(box(0.05, 0.22, 0.05, matte("#5b4330"), x * (w / 2 - 0.1), 0, z * (d / 2 - 0.1)));
      for (let k = 0; k < 3; k++) g.add(rot(cyl(0.11, 0.11, 0.16, matte("#e2bf5f"), -w * 0.25 + k * 0.26, 0.11, -d * 0.2, 12), 0, 0, Math.PI / 2));
      g.add(box(0.42, 0.14, 0.26, matte("#a8402f"), w * 0.15, 0.1, d * 0.18));
      for (const x of [-0.13, 0.13]) g.add(disc(0.08, 0.03, matte("#3b3029"), w * 0.15 + x, 0.1, d * 0.18 + 0.15, 10));
      for (let k = 0; k < 4; k++) g.add(ball(0.04, matte("#fbf6ea"), (rand() - 0.5) * w * 0.6, 0.07, d * 0.05 + rand() * d * 0.3, 0));
      break;
    }
    case "churchyard": {
      pad("#86b860");
      const wall = matte("#a59c8b");
      g.add(box(w - 0.1, 0.16, 0.08, wall, 0, 0, -d / 2 + 0.06));
      g.add(box(0.08, 0.16, d - 0.1, wall, -w / 2 + 0.06, 0, 0), box(0.08, 0.16, d - 0.1, wall, w / 2 - 0.06, 0, 0));
      g.add(box(w / 2 - 0.2, 0.16, 0.08, wall, -w / 4 - 0.05, 0, d / 2 - 0.06), box(w / 2 - 0.2, 0.16, 0.08, wall, w / 4 + 0.05, 0, d / 2 - 0.06));
      tree(w * 0.25, -d * 0.22, Math.min(w, d) * 0.17, "#2f5a33");
      const cols = Math.max(2, Math.round(w * 2));
      for (let row = 0; row < 2; row++)
        for (let k = 0; k < cols; k++) {
          if (row === 0 && k >= cols - Math.ceil(cols / 3)) continue;
          g.add(rot(box(0.1, 0.16, 0.035, matte("#cfc8ba"), -w / 2 + 0.25 + (k * (w - 0.5)) / Math.max(1, cols - 1), 0.03, -d * 0.1 + row * d * 0.3), 0, 0, (rand() - 0.5) * 0.2));
        }
      break;
    }
    case "market": {
      pad("#c9bda5", 0.05);
      const awn = ["#d93a2f", "#3c7fb1", "#3f8a52", "#e0a32e"];
      const spots: Array<[number, number]> = [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]];
      spots.forEach(([fx, fz], k) => {
        if ((w < 1.5 || d < 1.5) && k % 2) return;
        const x = fx * w;
        const z = fz * d;
        for (const [px, pz] of [[-0.16, -0.1], [0.16, -0.1], [-0.16, 0.1], [0.16, 0.1]] as const) g.add(box(0.025, 0.3, 0.025, matte("#5b4330"), x + px, 0.03, z + pz));
        g.add(box(0.34, 0.08, 0.22, matte("#8a6a40"), x, 0.13, z));
        g.add(rot(bx(0.4, 0.02, 0.28, matte(awn[k % awn.length]!), x, 0.36, z), 0.25, 0, 0));
        for (let j = 0; j < 3; j++) g.add(ball(0.035, matte(["#e5533b", "#f2c94c", "#7fb35a"][j]!), x - 0.1 + j * 0.1, 0.24, z, 0));
      });
      g.add(box(0.06, 0.32, 0.06, matte("#bdb3a2"), 0, 0.03, 0), box(0.18, 0.05, 0.05, matte("#bdb3a2"), 0, 0.26, 0));
      break;
    }
    case "reeds": {
      // Plan item 429: a rounded, wandering pool on a mud rim, not a flat box with straight edges.
      // Plan item 469: the shelf between the mud and the water is a wet teal, not a near-white band (#cfe2dc read as a
      // pale ring round the pool at D), and the rim the pond banks' damp earth rather than a near-black outline.
      // Plan item 506: the water the field's own lit teal (the old #2f6f86 was item 330's first water colour, read
      // matte here without the shared water's sky gloss: a near-black sheet at luminance 47 beside the river's 110).
      g.add(softPool(w - 0.12, d - 0.12, "#6b5a3e", 0.06, 0.004), softPool(w - 0.16, d - 0.16, "#77b0a6", 0.02, 0.012), softPool(w - 0.2, d - 0.2, "#79bcc0", 0, 0.02));
      const reed = [matte("#5d8a3a"), matte("#7aa84a")];
      const n = Math.round(w * d * 9);
      for (let k = 0; k < n; k++) {
        const x = (rand() - 0.5) * (w - 0.3);
        const z = (rand() - 0.5) * (d - 0.3);
        const h = 0.22 + rand() * 0.16;
        g.add(rot(box(0.015, h, 0.015, reed[k % 2]!, x, 0, z), (rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3));
        if (k % 3 === 0) g.add(box(0.03, 0.07, 0.03, matte("#6b4227"), x, h, z));
      }
      // A heron standing in the shallows.
      g.add(box(0.012, 0.14, 0.012, matte("#d9d4c6"), w * 0.25, 0, 0), ball(0.05, matte("#e9e6dc"), w * 0.25, 0.18, 0, 0), ball(0.025, matte("#e9e6dc"), w * 0.25 + 0.03, 0.27, 0, 0));
      break;
    }
    case "windmill": {
      g.add(scaled(ball(0.5, matte("#8cb45a"), 0, -0.3, 0, 2), w * 0.9, 0.8, d * 0.9));
      g.add(cyl(0.16, 0.24, 0.7, matte("#efe6d2"), 0, 0.05, 0, 10));
      g.add(cone(0.2, 0.2, matte("#4a4540"), 0, 0.75, 0, 10));
      g.add(box(0.1, 0.16, 0.02, matte("#5b4330"), 0, 0.05, 0.22));
      const sails = new THREE.Group();
      sails.name = "sails";
      sails.position.set(0, 0.72, 0.22);
      for (let k = 0; k < 4; k++) {
        const arm = new THREE.Group();
        arm.rotation.z = (k * Math.PI) / 2 + Math.PI / 4;
        arm.add(box(0.07, 0.42, 0.01, matte("#f0e8d6"), 0.03, 0.05, 0));
        arm.add(box(0.015, 0.47, 0.015, matte("#5b4330"), 0, 0, 0));
        sails.add(arm);
      }
      g.add(sails);
      g.userData.sails = sails;
      break;
    }
    case "lock": {
      pad("#cbbf9f", 0.08, 0.05);
      const cw = long ? w - 0.16 : (w - 0.16) * 0.55;
      const cd = long ? (d - 0.16) * 0.55 : d - 0.16;
      g.add(box(cw, 0.01, cd, matte("#3f7f9c", 0.12), 0, 0.045, 0));
      for (const f of [-0.33, 0.33]) {
        const gx = long ? f * w : 0;
        const gz = long ? 0 : f * d;
        g.add(box(long ? 0.06 : cw, 0.14, long ? cd : 0.06, matte("#1f1b19"), gx, 0.04, gz));
        g.add(box(long ? 0.04 : 0.32, 0.04, long ? 0.32 : 0.04, matte("#f4efe2"), gx + (long ? 0 : 0.3), 0.18, gz + (long ? 0.3 : 0)));
      }
      break;
    }
    case "sandbags": {
      // Plan item 982: two staggered courses of hessian sacks along the cells' long way (sized up 1.5x: in the stills
      // they read as pebbles at the field's far edge).
      g.add(box(w - 0.16, 0.02, d - 0.16, matte("#7a6446"), 0, 0, 0));
      const across = w >= d;
      const len = (across ? w : d) - 0.3;
      const n = Math.max(3, Math.round(len * 2.2));
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < n - (row % 2); k++) {
          const t = -len / 2 + ((k + 0.5 + (row % 2) * 0.5) * len) / n;
          const sack = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), matte(row % 2 ? "#c9b48a" : "#d6c39a"));
          sack.scale.set(across ? 1.4 : 0.9, 0.7, across ? 0.9 : 1.4);
          sack.position.set(across ? t : 0, 0.09 + row * 0.15, across ? 0 : t);
          g.add(sack);
        }
      break;
    }
    case "dozer": {
      // Plan item 982: Hollowell's yellow dozer parked, blade down, on a mud scrape (sized up 1.5x for the stills).
      g.add(box(w - 0.16, 0.02, d - 0.16, matte("#7a6446"), 0, 0, 0));
      for (const z of [-0.24, 0.24]) g.add(box(0.84, 0.18, 0.15, matte("#3b3029"), 0, 0.02, z));
      g.add(box(0.63, 0.27, 0.45, matte("#f2b630"), -0.06, 0.2, 0));
      g.add(box(0.3, 0.3, 0.36, matte("#2b2f36"), -0.15, 0.47, 0));
      g.add(box(0.07, 0.24, 0.7, matte("#c99a26"), 0.5, 0.02, 0));
      break;
    }
    case "billboard": {
      // Plan item 982: Hollowell's hoarding on two posts, its face to the camera: white board, the orange band and slash.
      g.add(box(w - 0.16, 0.02, d - 0.16, matte("#8a8273"), 0, 0, 0));
      const bw = Math.min(w - 0.3, 1.5);
      for (const fx of [-0.36, 0.36]) g.add(box(0.06, 0.62, 0.06, matte("#5b4330"), fx * bw, 0.02, 0));
      g.add(box(bw, 0.42, 0.04, matte("#f4f1ea"), 0, 0.5, 0.02));
      g.add(box(bw - 0.04, 0.08, 0.045, matte("#d9772f"), 0, 0.56, 0.02));
      g.add(rot(box(0.05, 0.26, 0.05, matte("#d9772f"), 0, 0.66, 0.03), 0, 0, -0.6));
      break;
    }
    case "silo": {
      g.add(box(w - 0.16, 0.02, d - 0.16, matte("#8a8273"), 0, 0, 0));
      const r = Math.min(w, d) * 0.3;
      g.add(cyl(r, r, 0.9, metal("#d7dcdf"), 0, 0.02, 0, 16));
      g.add(cone(r * 1.02, 0.18, metal("#9aa1a5"), 0, 0.92, 0, 16));
      g.add(cyl(r * 1.01, r * 1.01, 0.08, matte("#d9772f"), 0, 0.55, 0, 16));
      g.add(box(0.06, 0.9, 0.02, matte("#3b3029"), r + 0.02, 0.02, 0));
      break;
    }
    case "ford": {
      g.add(box(w - 0.2, 0.015, d - 0.2, matte("#2f6f86", 0.3), 0, 0, 0), shallowsRim(w - 0.2, d - 0.2, 0.015));
      const n = Math.max(1, Math.round(w * d));
      for (let k = 0; k < n; k++) {
        const x = -w / 2 + ((k + 0.5) * w) / n;
        g.add(cyl(0.04, 0.06, 0.35, matte("#6b4a2c"), x, 0, 0, 6));
        for (let j = 0; j < 8; j++) {
          const a = (j / 8) * Math.PI * 2;
          g.add(rot(box(0.02, 0.3, 0.02, matte("#7ea84e"), x + Math.cos(a) * 0.14, 0.1, Math.sin(a) * 0.14), Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35));
        }
        g.add(ball(0.16, matte("#7ea84e"), x, 0.42, 0, 1));
      }
      break;
    }
    case "bank":
      break;
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  bake(g);
  return g;
}
