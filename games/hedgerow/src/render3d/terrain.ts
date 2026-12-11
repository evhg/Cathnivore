// The 3D battlefield's ground: a vertex-coloured heightfield that extends well past the playable grid into
// rolling country, with the lanes carved in as rutted dirt tracks, raised high ground, water, building plots
// (with protected land marked), scenery, the corporate gate at each spawn and the farmhouse. Seeded by the
// level id, so a level always looks the same.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { gateOut, hasTwist, isProtected, laneCellsOf, landmarks, plotKind, sceneryCells, type Level } from "../engine";
import { twistDressing } from "../landmarks";
import { fieldAt, plotLooks, sameField, type PlotLook } from "../plotlook";
import { bedBase } from "../fieldkit";
import { cropOf, type Crop } from "../growth";
import { crayonNextBillboard, drawDecor, isWonLevel, rng } from "../theme";
import { actLight } from "./palette";
import {
  buildBoat,
  buildCrane,
  buildDepot,
  buildFarmhouse,
  buildGate,
  buildHouse,
  buildLighthouse,
  buildOffice,
  buildRock,
  buildScarecrowProp,
  buildTowerKeep,
  buildTree,
  buildWall,
  buildWindmill,
} from "./models";
import { actMood, matte } from "./palette";
import { buildLanes, laneStyle } from "./lanes";
import { laneDistance, vergeScatter } from "./verge";

const MARGIN = 9;

let grain: THREE.Texture | null = null;
/** A soft speckle multiplied over the vertex colours, so the ground has grain up close. */
function grainTexture(): THREE.Texture {
  if (grain) return grain;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(128, 128);
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 128 * 128; i++) {
    const v = 215 + r() * 40;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  grain = new THREE.CanvasTexture(c);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(24, 24);
  grain.colorSpace = THREE.SRGBColorSpace;
  return grain;
}
const RES = 6; // vertices per cell

/** Shared by every swaying plant and the cloud shadows: the renderer advances them in Ground.update. */
const timeU = { value: 0 };
/** Plan item 947: how far the plants lean downwind (+x) on a High wind level; 0 elsewhere. */
const leanU = { value: 0 };
const cloudOff = { value: new THREE.Vector2() };
const cloudAmt = { value: 0.3 };
/** Plan item 486 (tests): the drifting cloud shadows off (or back to `amt`), so a sampled frame is the same each run. */
/** Plan item 584: the 3D depot's scale (its footprint twice item 179's 0.8). */
const DEPOT_3D_SCALE = 1.13;

export function setCloudShadows(amt: number): void {
  cloudAmt.value = amt;
}
let cloudTex: THREE.Texture | null = null;

/** Soft, tileable cloud blobs (white = shadow) that drift over the ground. */
function cloudTexture(): THREE.Texture {
  if (cloudTex) return cloudTex;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, S, S);
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 5; k++) {
    const cx = r() * S;
    const cy = r() * S;
    for (let j = 0; j < 7; j++) {
      const x = cx + (r() - 0.5) * 70;
      const y = cy + (r() - 0.5) * 40;
      const rad = 18 + r() * 30;
      // Draw each puff at every wrap so the texture tiles.
      for (const ox of [-S, 0, S])
        for (const oy of [-S, 0, S]) {
          const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
          g.addColorStop(0, "rgba(255,255,255,0.55)");
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = g;
          ctx.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
        }
    }
  }
  cloudTex = new THREE.CanvasTexture(c);
  cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
  cloudTex.colorSpace = THREE.NoColorSpace;
  return cloudTex;
}

/** The ground's material, darkened in drifting patches where clouds pass over the sun. */
function withCloudShadows(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCloudTex = { value: cloudTexture() };
    sh.uniforms.uCloudOff = cloudOff;
    sh.uniforms.uCloudAmt = cloudAmt;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vCloud;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvCloud = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uCloudTex; uniform vec2 uCloudOff; uniform float uCloudAmt; varying vec2 vCloud;")
      .replace(
        "#include <map_fragment>",
        "#include <map_fragment>\nfloat cl = texture2D(uCloudTex, vCloud * 0.045 + uCloudOff).r;\ndiffuseColor.rgb *= 1.0 - uCloudAmt * smoothstep(0.05, 0.6, cl);",
      );
  };
  mat.customProgramCacheKey = () => "hedgerow-ground-clouds";
  return mat;
}

/**
 * Plan item 469: a bed's texture laid in world space along its grain (the instance's own x axis), so a field's plots
 * and the small squares bridging them read as one continuous ground; mapped per box, the bridges showed the pattern
 * at a third of its scale and every plot's edge a seam.
 */
function withFieldUv(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
      #ifdef USE_INSTANCING
        vec2 bedW = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xz;
        vec2 bedAx = normalize(instanceMatrix[0].xz);
        vec2 bedUv = vec2(dot(bedW, bedAx), dot(bedW, vec2(-bedAx.y, bedAx.x))) / 0.78;
        #ifdef USE_MAP
          vMapUv = bedUv;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = bedUv;
        #endif
      #endif`,
    );
  };
  mat.customProgramCacheKey = () => `hedgerow-bed-fielduv-${mat.normalMap ? 1 : 0}`;
  return mat;
}

/** Plants bend in the breeze: the higher a vertex, the further it sways, each plant out of step. */
export function withSway(mat: THREE.Material, amount: number, key: string): THREE.Material {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = timeU;
    sh.uniforms.uLean = leanU;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uLean;").replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.0);
      #endif
      float sw = sin(uTime * 1.9 + ip.x * 1.3 + ip.z * 0.9) + 0.5 * sin(uTime * 3.7 + ip.x * 2.9);
      transformed.x += sw * ${amount.toFixed(3)} * max(0.0, position.y) * 10.0;
      transformed.z += cos(uTime * 1.6 + ip.z * 1.7) * ${(amount * 0.5).toFixed(3)} * max(0.0, position.y) * 10.0;
      // Plan item 947: a High wind bends every plant downwind, gusting (the sway rides on the lean).
      transformed.x += uLean * (0.75 + 0.25 * sw) * ${(amount * 30).toFixed(3)} * max(0.0, position.y);`,
    );
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

let tuftGeo: THREE.BufferGeometry | null = null;
/** A grass tuft: five blades fanned out, darker at the root and light at the tip, lit from above. Each blade
 * is built both ways round with an upward normal, so neither side renders dark. */
function tuftGeometry(): THREE.BufferGeometry {
  if (tuftGeo) return tuftGeo;
  const pos: number[] = [];
  const col: number[] = [];
  const blades = 5;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + i * 0.7;
    const lean = 0.35 + (i % 3) * 0.15;
    const h = 0.05 + (i % 2) * 0.03;
    const w = 0.02;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const tip = [cx * h * lean, h, cz * h * lean];
    // base left, base right, tip; then the same blade wound the other way.
    pos.push(-cz * w, 0, cx * w, cz * w, 0, -cx * w, ...tip);
    pos.push(cz * w, 0, -cx * w, -cz * w, 0, cx * w, ...tip);
    col.push(0.72, 0.72, 0.72, 0.72, 0.72, 0.72, 1.1, 1.1, 1.1, 0.72, 0.72, 0.72, 0.72, 0.72, 0.72, 1.1, 1.1, 1.1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill([0, 1, 0]).flat(), 3));
  tuftGeo = g;
  return g;
}

let tickTex: THREE.Texture | null = null;
/** ROADMAP 136: glowing corner ticks that mark a plot as buildable. */
function tickTexture(): THREE.Texture {
  if (tickTex) return tickTex;
  const S = 64;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  ctx.strokeStyle = "#ffe08a";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.shadowColor = "#ffcf5a";
  ctx.shadowBlur = 4;
  const a = 5;
  const l = 14;
  for (const [x, y, dx, dy] of [[a, a, 1, 1], [S - a, a, -1, 1], [a, S - a, 1, -1], [S - a, S - a, -1, -1]] as const) {
    ctx.beginPath();
    ctx.moveTo(x + dx * l, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * l);
    ctx.stroke();
  }
  tickTex = new THREE.CanvasTexture(c);
  tickTex.colorSpace = THREE.SRGBColorSpace;
  return tickTex;
}

let cornerTex: THREE.Texture | null = null;
/**
 * Plan item 469: one corner of the buildable ticks (its top-left quarter: the canvas' top-left is the plane's -x -z),
 * laid only at a field's outer corners, so a field reads as one bracketed meadow, not a grid of ticked squares.
 */
function cornerTickTexture(): THREE.Texture {
  if (cornerTex) return cornerTex;
  const S = 32;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(tickTexture().image as HTMLCanvasElement, 0, 0, S, S, 0, 0, S, S);
  cornerTex = new THREE.CanvasTexture(c);
  cornerTex.colorSpace = THREE.SRGBColorSpace;
  return cornerTex;
}

const bedTex = new Map<string, THREE.Texture>();
/**
 * Plan item 52: the top of a soil bed, by what lies under it. Greyscale (the instance colour tints it): furrows for
 * bare earth, rows of cut stalks for stubble, leaf clumps with white heads for clover.
 */
/** Plan item 236: the earth bed's furrows as a normal map (its colour map shades them; this makes them catch the
 *  sun): five ridges across the bed's grain, matching bedTexture's five dark troughs. */
let furrowTex: THREE.Texture | null = null;
function furrowNormals(): THREE.Texture {
  if (furrowTex) return furrowTex;
  const S = 64;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    const v = (y + 0.5) / S - 0.5;
    // the slope of the furrow's height (the trough where bedTexture is darkest), turned to a tangent-space normal
    const slope = -Math.sin(v * Math.PI * 2 * 5) * 0.9;
    const len = Math.hypot(slope, 1);
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      img.data[i] = 128;
      img.data[i + 1] = Math.round(((slope / len) * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  furrowTex = new THREE.CanvasTexture(c);
  furrowTex.wrapS = furrowTex.wrapT = THREE.RepeatWrapping;
  return furrowTex;
}

/** Plan item 236: the stubble bed's standing strip, as the act's crop (growth.ts `cropOf`). */
const STANDING: Record<Crop, { colour: string; s: number; sy: number }> = {
  wheat: { colour: "#e8c25a", s: 1, sy: 1.6 },
  cabbage: { colour: "#6f9a7a", s: 1.35, sy: 0.8 },
  sunflower: { colour: "#f2c230", s: 0.9, sy: 2.3 },
  pumpkin: { colour: "#e08a2e", s: 1.4, sy: 0.7 },
  lavender: { colour: "#9a7fc8", s: 1, sy: 1.4 },
};

/** Plan item 469: Saltmarsh's three beds in 3D (2D's fills in fieldkitart.ts): the texture they borrow and their tint. */
/** Plan item 968: Saltmarsh's beds were lifted (items 469, 627) to stand apart from a lane darker than them; with the
 *  lane a pale gravel road they matched it (l27 road over plots 1.0 at D), so they sit at half. */
const MARSH_DIM = 0.5;
const MARSH_BED = {
  samphire: { base: "sward", tint: "#9cc88a" },
  // Plan item 469: on the fine sward, not the clover blobs (a critique read the plots as blotchy); a mauve grey under
  // its violet sprays, as 2D's lavender pads are; all three lighter and warmer so an empty bed reads as
  // ground to build on, not a dull fill.
  lavender: { base: "sward", tint: "#b4a6b0" },
  saltgrass: { base: "sward", tint: "#94ccb0" },
  // Plan item 627: item 621's two margin beds borrowed from Shingle, on the marsh's pale sward (as clover and stubble
  // in 3D they were the field's darkest beds, and the lane no longer stood out from the plots beside it).
  thrift: { base: "sward", tint: "#b8d0a4" },
  seakale: { base: "sward", tint: "#c6ccc0" },
} as const;

function bedTexture(look: "earth" | "stubble" | "clover" | "sward"): THREE.Texture {
  const hit = bedTex.get(look);
  if (hit) return hit;
  const S = 64;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const r01 = rng(look.length * 977);
  if (look === "earth") {
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const v = (y + 0.5) / S - 0.5;
        const furrow = 0.5 + 0.5 * Math.cos(v * Math.PI * 2 * 5);
        const i = (y * S + x) * 4;
        const shade = 255 - furrow * 90 - r01() * 18;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = shade;
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  } else if (look === "stubble") {
    ctx.fillStyle = "#d8d8d8";
    ctx.fillRect(0, 0, S, S);
    for (let row = 0; row < 6; row++)
      for (let k = 0; k < 9; k++) {
        const x = (k + 0.3 + r01() * 0.4) * (S / 9);
        const y = (row + 0.5) * (S / 6);
        ctx.fillStyle = "#7a7a7a";
        ctx.fillRect(x + 1, y - 1, 2, 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y - 3, 2, 4);
      }
  } else if (look === "sward") {
    // Plan item 469: a close salt sward, fine and even, so a field of several plots reads as one meadow (the stubble
    // and clover patterns tiled into a carpet with seams where the joins scale them down).
    const img = ctx.createImageData(S, S);
    for (let k = 0; k < S * S; k++) {
      const v = 226 + (r01() - 0.5) * 34;
      img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = v;
      img.data[k * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  } else {
    ctx.fillStyle = "#b8b8b8";
    ctx.fillRect(0, 0, S, S);
    for (let k = 0; k < 22; k++) {
      const x = r01() * S;
      const y = r01() * S;
      for (let a = 0; a < 3; a++) {
        const ang = (a / 3) * Math.PI * 2;
        ctx.fillStyle = k % 2 ? "#ffffff" : "#e2e2e2";
        // (drawn on every side too, so the tile wraps: item 469 lays the beds in world space)
        for (const ox of [-S, 0, S])
          for (const oy of [-S, 0, S]) {
            ctx.beginPath();
            ctx.arc(x + ox + Math.cos(ang) * 2.4, y + oy + Math.sin(ang) * 2.4, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  bedTex.set(look, t);
  return t;
}

let waterNormal: THREE.Texture | null = null;
/** A tileable ripple normal map (sums of whole-period sines), scrolled to make the water move. */
export function waterNormalTexture(): THREE.Texture {
  if (waterNormal) return waterNormal;
  const S = 128;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(S, S);
  const waves = [
    [1, 2, 0.0, 1.0],
    [3, -1, 1.3, 0.6],
    [-2, 3, 2.1, 0.5],
    [5, 4, 0.7, 0.25],
    [-6, 5, 3.3, 0.2],
  ] as const;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let dx = 0;
      let dy = 0;
      for (const [kx, ky, ph, a] of waves) {
        const arg = ((kx * x + ky * y) / S) * Math.PI * 2 + ph;
        const d = Math.cos(arg) * a;
        dx += d * kx;
        dy += d * ky;
      }
      const nx = -dx * 0.08;
      const ny = -dy * 0.08;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * S + x) * 4;
      img.data[i] = ((nx / l) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  waterNormal = new THREE.CanvasTexture(c);
  waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.colorSpace = THREE.NoColorSpace;
  return waterNormal;
}

/** Cheap per-cell value noise in [0, 1] (stable across sessions). */
function hash2(c: number, r: number, seed: number): number {
  const s = Math.sin(c * 127.1 + r * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

interface Inst {
  x: number;
  y: number;
  z: number;
  ry: number;
  s: number;
  sy: number;
  color: THREE.Color;
}

/** One instanced mesh for many copies of a small thing (tufts, flowers, stones, hedges): one draw call. */
function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, items: Inst[], shadows = false): THREE.InstancedMesh | null {
  if (!items.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const mx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  items.forEach((it, i) => {
    mx.compose(p.set(it.x, it.y, it.z), q.setFromAxisAngle(up, it.ry), sc.set(it.s, it.s * it.sy, it.s));
    m.setMatrixAt(i, mx);
    m.setColorAt(i, it.color);
  });
  m.castShadow = shadows;
  m.receiveShadow = true;
  return m;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

export interface Ground {
  group: THREE.Group;
  /** Height of the ground at (x, y) in cell units. */
  heightAt: (x: number, y: number) => number;
  farmhouse: THREE.Group;
  water: THREE.Mesh | null;
  /** Lantern positions at night (the renderer hangs a glow on each). */
  lamps: THREE.Vector3[];
  /** Advances the living bits of the ground: swaying grass, drifting cloud shadows, rippling water. */
  update: (t: number, dt: number) => void;
  /** Plan item 506: each plot bed's tint ("c,r"), so the crops' seedlings can keep the bed's value. */
  bedTints: Map<string, THREE.Color>;
  /** Plan item 506: each plot's 2D bed look ("c,r"), so its seedlings flower in the 2D field's colours. */
  bedLooks: Map<string, string>;
}


/** What fences each act's field in: hedgerows in the hills, dry-stone on the moor, driftwood by the sea, reeds
 * on the river, orchard rows at Oakvale, rubble at the Rift, kerbs and railings in town, planters at the Merger. */
type BorderStyle = "hedge" | "dark-hedge" | "wall" | "rubble" | "fence" | "reeds" | "orchard" | "rail" | "planters";
/**
 * Plan item 419: the country beyond the field, per act: three ground colours its land wears in broad patches
 * (Brindle's buttercup meadow, clover and plough; Highmoor's heather, bracken and moor grass; Saltmarsh's sand,
 * samphire and sea lavender ...), so the field no longer sits on one flat olive floor.
 */
export const COUNTRY: readonly (readonly [string, string, string])[] = [
  ["#b4bf5c", "#6f9a48", "#9c7a52"],
  ["#8e6a84", "#a6743e", "#8c9460"],
  ["#c4b07a", "#7e9a5a", "#6b8462"],
  ["#82ac4e", "#d0c45a", "#4f7a5e"],
  ["#4f7a3a", "#8e6a3e", "#6c70b0"],
  ["#c88a9c", "#7c9a5c", "#bcb09a"],
  ["#dcc63e", "#8e7050", "#c2a446"],
  ["#68a046", "#7e5e3c", "#cc88a6"],
  ["#7ac05a", "#d2d6ce", "#5c605e"],
  ["#ac5c4a", "#76a454", "#ccb26e"],
];

/** The country's colour at (x, y) beyond the field and how strongly it shows (0 in the field, rising over the
 *  first cells out): low-frequency patches of the act's three grounds. Pure, for the unit test. */
export function countryTone(act: number, x: number, y: number, out: number, seed: number): { color: THREE.Color; k: number } {
  const pal = COUNTRY[Math.max(0, Math.min(COUNTRY.length - 1, act))]!;
  const a = Math.sin(x * 0.42 + seed * 0.7) * Math.cos(y * 0.37 - seed * 0.3) + 0.5 * Math.sin((x + y) * 0.21 + seed);
  const b = Math.sin(x * 0.29 - y * 0.33 + seed * 1.3);
  const color = new THREE.Color(a > 0.35 ? pal[0] : b > 0.1 ? pal[1] : pal[2]);
  const k = out <= 0.3 ? 0 : 0.8 * smooth(Math.min(1, (out - 0.3) / 0.7));
  return { color, k };
}

/** Scenery beyond the field per act: leaf colours, how many objects, and the share that are trees (the rest rocks). */
const SCENERY_LEAVES: string[][] = [
  ["#4f8a3a", "#5e9a43", "#6ea04c", "#7bb050"],
  ["#3f6a3a", "#467548", "#557f4a", "#6b8c52"],
  ["#6d8a4f", "#7f9a58", "#8aa461", "#6a8a62"],
  ["#5a7a48", "#6a8a50", "#7a9a58", "#889a60"],
  ["#c9742f", "#d6902f", "#b85a2a", "#e0a53a"],
  ["#5f8a5a", "#6f9a68", "#7aa070", "#88a878"],
  ["#7a7a42", "#6d6b3c", "#85803f", "#5f5a38"],
  ["#4c5f45", "#56694c", "#5d6f50", "#46563f"],
  ["#5e7a58", "#6a8864", "#547050", "#75906c"],
  ["#2f3d2c", "#38482f", "#2b3628", "#40503a"],
];
const SCENERY_COUNT = [70, 90, 55, 60, 95, 50, 55, 40, 30, 60];
const SCENERY_TREES = [0.7, 0.75, 0.45, 0.6, 0.9, 0.4, 0.3, 0.5, 0.35, 0.55];
const BORDER_OF_ACT: BorderStyle[] = ["hedge", "wall", "fence", "reeds", "orchard", "fence", "rubble", "rail", "planters", "dark-hedge"];

/** The ring of the field's edge as (x, z, along-x?) segment centres every `step` cells, `off` outside the grid. */
function ringPoints(cols: number, rows: number, off: number, step: number): Array<[number, number, boolean]> {
  const pts: Array<[number, number, boolean]> = [];
  for (let c = -off + step / 2; c < cols + off; c += step) pts.push([c, -off, true], [c, rows + off, true]);
  for (let r = -off + step / 2; r < rows + off; r += step) pts.push([-off, r, false], [cols + off, r, false]);
  return pts;
}

function buildBorder(
  style: BorderStyle,
  level: Level,
  cols: number,
  rows: number,
  heightAt: (x: number, y: number) => number,
  rand: () => number,
  tuftCols: THREE.Color[],
): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const open = (x: number, z: number) => laneDistance(level, x, z) < 0.85;
  const c = (hex: string) => new THREE.Color(hex);
  const shade = (hex: string, k: number) => c(hex).multiplyScalar(k);
  const items: Inst[] = [];
  const push = (geo: THREE.BufferGeometry, mat: THREE.Material, list: Inst[], shadows = true) => {
    const m = instanced(geo, mat, list, shadows);
    if (m) out.push(m);
  };
  if (style === "wall" || style === "rubble") {
    const tones = style === "wall" ? ["#a8a396", "#8f8a7c", "#b9b4a5", "#7d786b"] : ["#8a7a68", "#6e6254", "#9a8a76", "#5a5046"];
    for (const [x, z, alongX] of ringPoints(cols, rows, 0.55, 0.2)) {
      if (open(x, z)) continue;
      if (style === "rubble" && rand() < 0.22) continue;
      for (let course = 0; course < (style === "wall" ? 2 : 1 + Math.floor(rand() * 2)); course++) {
        const jitter = (rand() - 0.5) * 0.04;
        items.push({
          x: x + (alongX ? course * 0.1 : jitter),
          y: heightAt(x, z) + 0.05 + course * 0.1 + (style === "rubble" ? rand() * 0.04 : 0),
          z: z + (alongX ? jitter : course * 0.1),
          ry: (alongX ? 0 : Math.PI / 2) + (style === "rubble" ? (rand() - 0.5) * 0.8 : 0),
          s: 1,
          sy: style === "rubble" ? 0.7 + rand() * 0.9 : 1,
          color: shade(tones[Math.floor(rand() * tones.length)]!, 0.92 + rand() * 0.16),
        });
      }
    }
    push(new THREE.BoxGeometry(0.22, 0.1, 0.15), matte("#ffffff", 0.95), items);
  } else if (style === "fence" || style === "rail") {
    const posts: Inst[] = [];
    const rails: Inst[] = [];
    const wood = style === "fence" ? ["#b9a888", "#a39373", "#c7b898"] : ["#2d3036"];
    for (const [x, z, alongX] of ringPoints(cols, rows, 0.55, 0.5)) {
      if (open(x, z)) continue;
      const h = heightAt(x, z);
      for (const d of [-0.25, 0.25]) {
        const px = alongX ? x + d : x;
        const pz = alongX ? z : z + d;
        posts.push({ x: px, y: h + 0.14, z: pz, ry: 0, s: 1, sy: 1 + (style === "fence" ? (rand() - 0.5) * 0.3 : 0), color: shade(wood[Math.floor(rand() * wood.length)]!, 0.9 + rand() * 0.2) });
      }
      for (const y of style === "fence" ? [0.1, 0.21] : [0.27]) rails.push({ x, y: h + y, z, ry: alongX ? 0 : Math.PI / 2, s: 1, sy: 1, color: shade(wood[0]!, 1) });
      if (style === "rail") items.push({ x, y: h + 0.02, z, ry: alongX ? 0 : Math.PI / 2, s: 1, sy: 1, color: c("#b8b4aa") });
    }
    push(new THREE.CylinderGeometry(0.018, 0.022, 0.3, 5), matte("#ffffff", 0.85), posts);
    push(new THREE.BoxGeometry(0.52, style === "fence" ? 0.035 : 0.02, 0.02), matte("#ffffff", style === "fence" ? 0.9 : 0.4), rails, false);
    push(new THREE.BoxGeometry(0.52, 0.04, 0.1), matte("#ffffff", 0.9), items, false);
  } else if (style === "planters") {
    const plants: Inst[] = [];
    for (const [x, z, alongX] of ringPoints(cols, rows, 0.6, 0.62)) {
      if (open(x, z)) continue;
      const h = heightAt(x, z);
      items.push({ x, y: h + 0.07, z, ry: alongX ? 0 : Math.PI / 2, s: 1, sy: 1, color: shade("#c9ccd0", 0.92 + rand() * 0.12) });
      plants.push({ x, y: h + 0.17, z, ry: rand() * 6, s: 0.1 + rand() * 0.04, sy: 0.8, color: shade("#5f8a52", 0.9 + rand() * 0.25) });
    }
    push(new THREE.BoxGeometry(0.58, 0.14, 0.2), matte("#ffffff", 0.35), items);
    push(new THREE.IcosahedronGeometry(1, 1), matte("#ffffff"), plants);
  } else if (style === "reeds") {
    const reeds: Inst[] = [];
    const cols2 = ["#a7a867", "#8f9a58", "#b9b075"].map((h) => c(h));
    for (let row = 0; row < 3; row++)
      for (const [x, z] of ringPoints(cols, rows, 0.5 + row * 0.16, 0.07)) {
        if (open(x, z) || rand() < 0.25) continue;
        reeds.push({ x: x + (rand() - 0.5) * 0.05, y: heightAt(x, z) - 0.005, z: z + (rand() - 0.5) * 0.05, ry: rand() * 6.3, s: 1.5 + rand() * 0.8, sy: 2.4 + rand() * 1.8, color: cols2[Math.floor(rand() * 3)]!.clone().lerp(tuftCols[0]!, 0.15) });
      }
    push(tuftGeometry(), withSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.02, "hedgerow-reed"), reeds, false);
  } else if (style === "orchard") {
    const trunks: Inst[] = [];
    const crowns: Inst[] = [];
    const fruit: Inst[] = [];
    const leafCols = ["#5f8a3a", "#6c9a40", "#527d34"].map((h) => c(h));
    for (const [x, z] of ringPoints(cols, rows, 0.85, 0.85)) {
      if (laneDistance(level, x, z) < 1.05) continue;
      const h = heightAt(x, z);
      const k = 0.85 + rand() * 0.35;
      trunks.push({ x, y: h + 0.12 * k, z, ry: 0, s: k, sy: 1, color: c("#5a4028") });
      crowns.push({ x, y: h + 0.34 * k, z, ry: rand() * 6, s: 0.22 * k, sy: 0.9, color: leafCols[Math.floor(rand() * 3)]! });
      for (let i = 0; i < 4; i++) {
        const a = rand() * 6.3;
        fruit.push({ x: x + Math.cos(a) * 0.19 * k, y: h + (0.28 + rand() * 0.14) * k, z: z + Math.sin(a) * 0.19 * k, ry: 0, s: 0.028, sy: 1, color: c(rand() < 0.6 ? "#c94a3a" : "#e8c24a") });
      }
    }
    push(new THREE.CylinderGeometry(0.025, 0.04, 0.24, 6), matte("#ffffff", 0.95), trunks);
    push(new THREE.IcosahedronGeometry(1, 1), matte("#ffffff"), crowns);
    push(new THREE.IcosahedronGeometry(1, 0), matte("#ffffff", 0.5), fruit, false);
  }
  return out;
}

/** Tints a field point (x, y in cells) with the act's own ground: mown stripes, heather, dunes, silt, blossom, scorch, rubble, paving. */
/** The small set piece scattered through an act's field: hay, standing stones, buoys, logs, crates... */
function actProp(act: number): { geo: () => THREE.BufferGeometry; colors: string[]; rate: number; size: number } {
  const bale = () => new THREE.CylinderGeometry(0.07, 0.07, 0.11, 10).rotateZ(Math.PI / 2).translate(0, 0.07, 0);
  const stone = () => new THREE.CylinderGeometry(0.025, 0.05, 0.22, 5).translate(0, 0.11, 0);
  const buoy = () => new THREE.SphereGeometry(0.06, 8, 6).translate(0, 0.06, 0);
  const log = () => new THREE.CylinderGeometry(0.03, 0.03, 0.2, 7).rotateZ(Math.PI / 2).translate(0, 0.03, 0);
  const crate = () => new THREE.BoxGeometry(0.11, 0.1, 0.11).translate(0, 0.05, 0);
  const barrel = () => new THREE.CylinderGeometry(0.05, 0.055, 0.12, 8).translate(0, 0.06, 0);
  const slab = () => new THREE.BoxGeometry(0.17, 0.05, 0.1).rotateZ(0.25).translate(0, 0.05, 0);
  const bollard = () => new THREE.CylinderGeometry(0.03, 0.035, 0.12, 8).translate(0, 0.06, 0);
  const topiary = () => new THREE.IcosahedronGeometry(0.07, 1).translate(0, 0.1, 0);
  const ember = () => new THREE.ConeGeometry(0.06, 0.1, 5).translate(0, 0.05, 0);
  switch (act) {
    case 0: return { geo: bale, colors: ["#d9b85a", "#cfa94a", "#e0c070"], rate: 0.16, size: 1.7 };
    case 1: return { geo: stone, colors: ["#8d8a82", "#79766f", "#9a968c"], rate: 0.14, size: 1.7 };
    case 2: return { geo: buoy, colors: ["#d8503c", "#f0e6d0", "#3f78b0"], rate: 0.1, size: 1.7 };
    case 3: return { geo: log, colors: ["#7a5a3a", "#6a4c30", "#8a6a44"], rate: 0.16, size: 1.7 };
    case 4: return { geo: crate, colors: ["#b8864e", "#a8763e", "#c89a5c"], rate: 0.14, size: 1.7 };
    case 5: return { geo: barrel, colors: ["#8c5a34", "#7a4c2a", "#9a6a3e"], rate: 0.12, size: 1.7 };
    case 6: return { geo: slab, colors: ["#8d8b86", "#77756f", "#a09d96"], rate: 0.2, size: 1.7 };
    case 7: return { geo: bollard, colors: ["#d9c24a", "#555b60", "#d9c24a"], rate: 0.14, size: 1.7 };
    case 8: return { geo: topiary, colors: ["#3f7a45", "#4a8a50", "#366a3c"], rate: 0.14, size: 1.7 };
    default: return { geo: ember, colors: ["#3a3230", "#4a3d38", "#5a3a2a"], rate: 0.18, size: 1.7 };
  }
}

function fieldGround(act: number, c: THREE.Color, x: number, y: number, seed: number): void {
  const n = hash2(Math.floor(x * 2), Math.floor(y * 2), seed + 31);
  const wob = Math.sin(x * 1.9 + y * 0.8) * Math.sin(y * 2.3 - x * 0.5);
  const mix = (hex: string, k: number) => c.lerp(new THREE.Color(hex), Math.max(0, Math.min(1, k)));
  switch (act) {
    case 0: // mown stripes
      c.multiplyScalar(Math.floor(y * 1.0) % 2 === 0 ? 1.07 : 0.94);
      break;
    case 1: // heather and bracken on the moor
      mix(wob > 0.15 ? "#8a6a9a" : "#a07a4a", Math.abs(wob) * 0.55 * (0.4 + n));
      break;
    case 2: // pale dune streaks by the sea
      mix("#e2d3a6", Math.max(0, wob + 0.1) * 0.7);
      break;
    case 3: // river silt
      mix("#8a7a52", Math.max(0, -wob + 0.05) * 0.6);
      break;
    case 4: // orchard rows with fallen blossom
      c.multiplyScalar(Math.floor(x * 1.0) % 2 === 0 ? 1.05 : 0.95);
      if (n > 0.9) mix("#f0c8d2", 0.7);
      break;
    case 5: // sun-scorched grass
      mix("#b08a4a", Math.max(0, wob) * 0.55);
      break;
    case 6: // rubble scatter
      mix("#8b8780", n > 0.78 ? 0.7 : Math.max(0, wob) * 0.25);
      break;
    case 7: // town paving slabs
      mix("#aeb0aa", 0.62);
      if (Math.abs((x % 1) - 0.5) > 0.47 || Math.abs((y % 1) - 0.5) > 0.47) c.multiplyScalar(0.82);
      break;
    case 8: // clipped corporate lawn, checkered
      c.multiplyScalar((Math.floor(x) + Math.floor(y)) % 2 === 0 ? 1.06 : 0.93);
      break;
    case 9: // ash and cinders
      mix("#2c2826", Math.max(0, wob) * 0.5 + (n > 0.85 ? 0.3 : 0));
      break;
  }
}

/** Plan item 346: the farmhouse model's scale on the field (1.33 units tall, a little over a farmer). */
export const FARMHOUSE_3D_SCALE = 1.6;

/** Plan item 968: the lane chevrons' resting opacity (they glow to CHEVRON_LIT as a round is called). */
export const CHEVRON_REST = 0.14;
export const CHEVRON_LIT = 0.8;

/** Plan item 486: how an upright phone's lane ribbon is toned per act, apart from its beds (darker where the beds are
 *  light; lighter where they are dark earth). */
const PHONE_LANE: Record<number, number> = {};
/** Plan item 735: an upright phone's bed tint per act (else 1.2): the flat 1.2 left act 1's top-down beds 21% darker
 *  than D's and act 3/4's 21-67% lighter and paler (milky); now within 5% of D at levels 1, 12, 27 and 12% at 34
 *  (plots the canvas shows, not under the HUD; e2e hedgerow-3dframe 'read as light'). Act 2 1.6 (2026-11-27): the
 *  735 fit had sampled the coach bubble's white paper as field at level 12 (the bubble is pointer-events: none), so
 *  its 1.2 read 14% darker than D once the spec looked only at the field. 1.36 (2026-12-04): 1.6 read 8-11% lighter
 *  on the same plots (red E2E on 1811c299). */
/** (Plan item 968: act 3 0.15 -> 0.66 (0.55 read 0.106 here, 0.097 on CI): the 735 fit counted level 34's straight lane cells as plots (the spec read only
 *  the path's corners as lane), so with only plots sampled its phone beds read 0.067 against D's 0.117; act 0 1.75 -> 1.56:
 *  level 1's read 0.357 against 0.318, 12% light; act 2 0.92 -> 0.86 once its marsh beds were dimmed (MARSH_DIM): l27 P
 *  0.177 against D 0.159 on CI.) */
const PHONE_BED: Record<number, number> = { 0: 1.56, 1: 1.36, 2: 0.86, 3: 0.66 };
/** Plan item 486: `phone` (an upright phone's frame, set at build): the lane's packed earth a shade darker and the
 *  beds a shade lighter, so at 390 px the lane reads apart from the plots (lane-to-plot contrast 1.0-1.3 on the
 *  darker acts before; `scripts/hedgerow-486-measure`). */
export function buildGround(level: Level, opts: { phone?: boolean; wet?: boolean } = {}): Ground {
  const phone = !!opts.phone;
  const light = actLight(level.id);
  const rand = rng(level.id * 7919 + 17);
  const group = new THREE.Group();
  const cols = level.cols;
  const rows = level.rows;
  const lane = laneCellsOf(level);
  const high = new Set(
    [...(level.terrain?.high ?? []), ...landmarks(level).flatMap((m) => (m.type === "bank" ? m.cells : []))].map(([c, r]) => `${c},${r}`),
  );
  const bank = new Set(landmarks(level).flatMap((m) => (m.type === "bank" ? m.cells : [])).map(([c, r]) => `${c},${r}`));
  const scenery = sceneryCells(level);
  const wet = new Set((level.terrain?.water ?? []).map(([c, r]) => `${c},${r}`));
  const act = Math.floor((level.id - 1) / 10);
  const mood = actMood(level.id);
  // Decoration has its own seed, so adding it never moves the scenery the level already had.
  const deco = rng(level.id * 104729 + 3);

  // Hills out beyond the field: low noise that rises with distance from the grid.
  const noise = (x: number, y: number) =>
    Math.sin(x * 0.7 + level.id) * Math.cos(y * 0.6 - level.id * 0.3) * 0.5 + Math.sin(x * 0.23 + y * 0.31) * 0.8;
  /** 0 to 1: how far up a raised plot's plinth (x, y) is. */
  const plinth = (x: number, y: number): number => {
    const c = Math.floor(x);
    const r = Math.floor(y);
    if (!high.has(`${c},${r}`)) return 0;
    // A raised bank is one ridge: no dip where two of its cells meet.
    const joined = (dc: number, dr: number) => bank.has(`${c},${r}`) && bank.has(`${c + dc},${r + dr}`);
    const fx = Math.min(joined(-1, 0) ? 1 : x - c, joined(1, 0) ? 1 : c + 1 - x);
    const fy = Math.min(joined(0, -1) ? 1 : y - r, joined(0, 1) ? 1 : r + 1 - y);
    return smooth(Math.min(1, Math.min(fx, fy) / 0.25));
  };
  const heightAt = (x: number, y: number): number => {
    const ox = Math.max(0, -x, x - cols);
    const oy = Math.max(0, -y, y - rows);
    const out = Math.hypot(ox, oy);
    let h = out > 0 ? smooth(Math.min(1, out / 6)) * (1.2 + noise(x, y) * 0.9) : 0;
    // Plan item 66: behind the far edge the country stays low, so the painted backdrop's hills and sky show.
    if (y < 0) h *= 1 - 0.65 * smooth(Math.min(1, -y / 4));
    h += 0.32 * plinth(x, y);
    // Plan item 429: Saltmarsh's dunes are the ground itself, soft sand ridges along the shore band between the beach
    // and the hedge (they were instanced hemispheres that read as boulders).
    if (act === 2 && x < -0.55 && x > -2.6) {
      const across = Math.sin(Math.PI * Math.min(1, Math.max(0, (-0.55 - x) / 2.05)));
      const along = 0.55 + 0.45 * Math.sin(y * 1.9 + level.id) * Math.sin(y * 0.73 + 1.3);
      h += 0.22 * across * across * Math.max(0, along);
    }
    const d = laneDistance(level, x, y);
    if (d < 0.5) h -= 0.035 * smooth(1 - d / 0.5);
    return h;
  };

  const W = cols + MARGIN * 2;
  const H = rows + MARGIN * 2;
  const geo = new THREE.PlaneGeometry(W, H, W * RES, H * RES);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const g0 = new THREE.Color(light.grass[0]);
  const g1 = new THREE.Color(light.grass[1]);
  const g2 = new THREE.Color(light.grass[2]);
  const d0 = new THREE.Color(light.dirt[0]);
  const d1 = new THREE.Color(light.dirt[1]);
  const sand = new THREE.Color("#c9b88a");
  const shingleGround = new THREE.Color("#b9ae99");
  const mudflat = new THREE.Color("#8a7e66");
  const tidePool = new THREE.Color("#6f9aa4");
  const bankTop = new THREE.Color("#d6c77a");
  const plinthWall = new THREE.Color(light.dirt[0]).lerp(new THREE.Color("#cfc5af"), 0.45);
  const tmp = new THREE.Color();
  // Plan item 419: how much of the land past the hedge still wears the field's plain grass (the sandbox reads it).
  let marginLand = 0;
  let marginPlain = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cols / 2;
    const y = pos.getZ(i) + rows / 2;
    const h = heightAt(x, y);
    pos.setY(i, h);
    const n = (Math.sin(x * 3.1 + y * 1.7) + Math.sin(x * 1.3 - y * 2.9) + 2) / 4;
    tmp.copy(g0).lerp(n > 0.5 ? g2 : g1, Math.abs(n - 0.5) * 1.6);
    // Each field cell is a slightly different patch of grass: value noise between the cell centres.
    {
      const fx = x - 0.5;
      const fy = y - 0.5;
      const c0 = Math.floor(fx);
      const r0 = Math.floor(fy);
      const u = smooth(fx - c0);
      const v = smooth(fy - r0);
      const a = hash2(c0, r0, level.id);
      const b = hash2(c0 + 1, r0, level.id);
      const cc = hash2(c0, r0 + 1, level.id);
      const dd = hash2(c0 + 1, r0 + 1, level.id);
      const vn = a + (b - a) * u + (cc - a) * v + (a - b - cc + dd) * u * v;
      tmp.multiplyScalar(0.93 + vn * 0.12);
      tmp.r *= 1 + (vn - 0.5) * 0.06;
    }
    // Each act's field has its own ground in the plots between the lanes.
    if (x > 0 && x < cols && y > 0 && y < rows) fieldGround(act, tmp, x, y, level.id);
    const d = laneDistance(level, x, y);
    if (d < 0.42) {
      // Dirt track with two darker wheel ruts.
      const rut = Math.abs(Math.abs(d) - 0.17) < 0.05 ? 1 : 0;
      tmp.copy(d0).lerp(d1, rut * 0.7 + (Math.sin(x * 9 + y * 7) + 1) * 0.08);
    } else if (d < 0.5) tmp.lerp(d1, 0.7 * (1 - (d - 0.42) / 0.08));
    // A soft, darker verge where the track meets the grass (trodden earth and shade).
    if (d >= 0.42 && d < 0.8) tmp.multiplyScalar(1 - 0.16 * smooth(1 - (d - 0.42) / 0.38));
    if (wet.has(`${Math.floor(x)},${Math.floor(y)}`)) tmp.lerp(sand, 0.6);
    // Plan item 262: Shingle Bay's beach is one pale band of shingle ground under its pebbles (pebbles alone on the
    // grass read as white confetti), fading into the grass along its landward edge.
    if (act === 5 && x < -0.55 && d > 0.75) tmp.lerp(shingleGround, 0.85 * smooth(Math.min(1, (-0.55 - x) / 0.3)) * smooth(Math.min(1, (d - 0.75) / 0.2)));
    // Plan item 429: Saltmarsh's mudflats along the tideline (between the dunes and the sea), wet grey-brown silt
    // with shallow tidal pools where the low noise dips.
    if (act === 2 && x < -1.25 && d > 0.9) {
      const k = smooth(Math.min(1, (-1.25 - x) / 0.35)) * smooth(Math.min(1, (d - 0.9) / 0.3));
      tmp.lerp(mudflat, 0.8 * k);
      const pool = Math.sin(x * 4.3 + y * 2.1 + level.id) * Math.sin(y * 3.7 - x * 1.3) + 0.35 * Math.sin(x * 9.1 - y * 7.7);
      if (pool > 0.55) tmp.lerp(tidePool, k * smooth(Math.min(1, (pool - 0.55) / 0.25)));
    }
    // Raised plots read as a built plinth: pale earthen walls with a lit, mown top.
    const up = plinth(x, y);
    if (up > 0) {
      if (up < 0.97) tmp.lerp(plinthWall, 0.85 * Math.min(1, (1 - up) * 3)).multiplyScalar(1.15);
      else tmp.multiplyScalar(1.1);
      // A raised bank's top is old pasture: paler, sun-dried grass with the odd tussock, so it reads as one rise.
      if (bank.has(`${Math.floor(x)},${Math.floor(y)}`) && up >= 0.97) tmp.lerp(bankTop, 0.4 + (Math.sin(x * 11 + y * 5) + 1) * 0.06);
    }
    // Darken the far hills a touch so the field reads.
    const out = Math.max(0, -x, x - cols, -y, y - rows);
    // Plan item 419: beyond the hedge the act's own country, in broad patches.
    if (out > 0.3) {
      const ct = countryTone(act, x, y, out, level.id);
      tmp.lerp(ct.color, ct.k * (0.85 + n * 0.3));
    }
    if (out > 0) tmp.multiplyScalar(1 - Math.min(0.18, out * 0.03));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
    if (out > 1 && h > -0.05) {
      marginLand++;
      if (Math.max(Math.abs(tmp.r - g0.r), Math.abs(tmp.g - g0.g), Math.abs(tmp.b - g0.b)) * 255 <= 10) marginPlain++;
    }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, withCloudShadows(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, map: grainTexture() })));
  ground.position.set(cols / 2, 0, rows / 2);
  ground.receiveShadow = true;
  group.add(ground);

  // Water on wet plots, and a sea or river along one side in the coastal acts.
  let water: THREE.Mesh | null = null;
  const hasWater = wet.size > 0 || act === 2 || act === 3 || act === 5;
  /** Is (x, y) under water (a wet plot, or the sea beside a coastal field)? */
  const sunk = (x: number, y: number): boolean => {
    if (!hasWater) return false;
    const c = Math.floor(x);
    const r = Math.floor(y);
    // Plan item 198: Saltmarsh's sea comes in close, behind a band of tidal flats (it sat 2.5 cells out, a thin strip).
    const coast = act === 2 ? x < -1.7 : act === 3 ? x > cols + 1.6 : act === 5 ? x < -1.8 : false;
    return wet.has(`${c},${r}`) || (coast && !lane.has(`${c},${r}`) && laneDistance(level, x, y) > 1.2);
  };
  /** Near enough the water's edge that the sloping bank would leave a plant floating. */
  const nearWater = (x: number, y: number, m = 0.22): boolean =>
    hasWater && (sunk(x, y) || sunk(x - m, y) || sunk(x + m, y) || sunk(x, y - m) || sunk(x, y + m));
  const beachSeed = level.id * 0.37;
  const beach = shoreLine(-1.7, beachSeed);
  if (hasWater) {
    // Two ripple layers scroll across each other (the base normal and the clear coat's), so the light on
    // the water never sits still.
    const ripples = waterNormalTexture().clone();
    ripples.repeat.set(W / 2.5, H / 2.5);
    const ripples2 = waterNormalTexture().clone();
    ripples2.repeat.set(W / 4, H / 4);
    ripples2.rotation = 0.6;
    water = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshPhysicalMaterial({
        // Plan item 330: deeper, greener water that mirrors less of the pale sky (with full clearcoat at 82% opacity the
        // ponds read as pale-blue slabs).
        color: "#2f6f86",
        roughness: 0.24,
        metalness: 0.1,
        transparent: true,
        opacity: 0.9,
        clearcoat: 0.3,
        clearcoatRoughness: 0.08,
        normalMap: ripples,
        normalScale: new THREE.Vector2(0.45, 0.45),
        clearcoatNormalMap: ripples2,
        clearcoatNormalScale: new THREE.Vector2(0.6, 0.6),
      }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(cols / 2, -0.09, rows / 2);
    // Plan item 947: in a Drought the ponds have shrunk: the water sits lower in its banks, murky and green.
    if (hasTwist(level, "drought")) water.position.y = -0.15;
    // Plan item 506: no cast shadows on the water: it shows the sky more than its own lit colour, and a pond in the
    // farmhouse's or a depot's shadow read as a dark slab (0.62 of the river's luminance at l34 D; the bar is 0.75).
    water.receiveShadow = false;
    group.add(water);
    // Plan item 419: surf along the coastal acts' shore: a broken line of flat foam patches just off the beach,
    // where the sea meets the land (none where a lane runs into the water).
    const coastX = act === 2 ? -1.7 : act === 3 ? cols + 1.6 : act === 5 ? -1.8 : null;
    if (coastX !== null) {
      const sea = act === 3 ? 1 : -1;
      // Its own stream, so the surf doesn't shift the decoration seed (the pond's pads and reeds stay put).
      const surf = rng(level.id * 15485863 + 11);
      const foam: Inst[] = [];
      const white = new THREE.Color("#e2ece8");
      for (let y = -MARGIN + 0.3; y < rows + MARGIN - 0.3; y += 0.16) {
        const x = coastX + sea * (0.12 + surf() * 0.14);
        if (!sunk(x, y) || laneDistance(level, x, y) < 1.3) continue;
        if (surf() < 0.18) continue;
        const s = 0.07 + surf() * 0.08;
        foam.push({ x, y: -0.075, z: y, ry: surf() * 6.3, s, sy: 0.12, color: white });
        if (surf() < 0.5) foam.push({ x: x + sea * (0.12 + surf() * 0.1), y: -0.078, z: y + (surf() - 0.5) * 0.1, ry: surf() * 6.3, s: s * 0.6, sy: 0.1, color: white });
      }
      const fm = instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62 }), foam);
      if (fm) {
        fm.userData.foam = true;
        group.add(fm);
      }
    }
    // Lower the ground under water areas so the plane shows through.
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + cols / 2;
      const y = pos.getZ(i) + rows / 2;
      if (sunk(x, y)) pos.setY(i, Math.min(pos.getY(i), wet.has(`${Math.floor(x)},${Math.floor(y)}`) ? -0.2 : -0.4));
      // Plan item 469: Saltmarsh's ground steps down under its beach (the dune's grassy top stood through the sand's
      // seaward slope as a green band along the coast).
      else if (act === 2 && x < -1.2 && x > -2.2) {
        const d = x - beach(y);
        if (d < 0.2 && laneDistance(level, beach(y), y) >= 1.25) pos.setY(i, Math.min(pos.getY(i), d <= 0 ? -0.4 : -0.12 + d * 0.5));
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    // Plan item 346: each pond and river a rounded water shape with a sloped bank, not a stepped rectangle. The wet
    // cells' outline is traced into loops, every corner filleted, and a bank ring laid along it: wet mud just above
    // the water 0.17 in from the cell edge (past the ground's step), earth at the edge, grass 0.18 out; inside it a
    // fringe of shallows fades into the water. (Item 269's square shallows band left hard corners.)
    if (wet.size) {
      const banks = pondBanks(wet, heightAt, new THREE.Color(light.grass[0]).lerp(new THREE.Color(light.grass[1]), 0.5), new THREE.Color(light.dirt[1]));
      for (const m of banks) group.add(m);
    }
  }

  // Building plots: a subtle tilled square on every plot; protected land gets a stone marker instead.
  // All of them are instanced (one draw call each), as are the grass, flowers and stones below.
  // Plan item 19: the bed itself carries the plot (stronger soil); the corner ticks are only a quiet hint now.
  // Plan item 52: each plot a soil bed with a timber edge, by what lies under it, so neighbours differ.
  const looks = plotLooks(level);
  const bedLooks = ["earth", "stubble", "clover", "sward"] as const;
  const bedTint: Record<(typeof bedLooks)[number], string> = { earth: "#7a5c38", stubble: "#d2b06a", clover: "#6f9a4e", sward: "#8ccab4" };
  const beds: Record<(typeof bedLooks)[number], Inst[]> = { earth: [], stubble: [], clover: [], sward: [] };
  const boards: Inst[] = [];
  const bedTints = new Map<string, THREE.Color>();
  const plotBedLooks = new Map<string, string>();
  const puddles: Inst[] = [];
  const cloverHeads: Inst[] = [];
  const bedGeo = new THREE.BoxGeometry(0.78, 0.05, 0.78).translate(0, 0.005, 0);
  const boardGeo = new THREE.BoxGeometry(0.86, 0.07, 0.05);
  const timberCols = ["#8a6a44", "#7a5c3a", "#94744c"].map((c) => new THREE.Color(c));
  const standing = STANDING[cropOf(level)];
  const lookOf = (c: number, r: number): PlotLook => looks.get(`${c},${r}`) ?? "earth";
  // Plan item 469: the corner ticks crisp enough to read as "build here" (0.22 was lost on the beds' fill).
  const tickMat = new THREE.MeshBasicMaterial({ map: cornerTickTexture(), transparent: true, opacity: 0.42, depthWrite: false });
  const plotGeo = new THREE.PlaneGeometry(0.4, 0.4).rotateX(-Math.PI / 2);
  const plots: Inst[] = [];
  const markers: Inst[] = [];
  const tufts: Inst[] = [];
  const flowers: Inst[] = [];
  const pads: Inst[] = [];
  const stones: Inst[] = [];
  // Plan item 185: standing dressing per plot by its look (ridges in bare earth, hay stooks on stubble, clover
  // clumps), in the plot's corners and edges so a tower at its centre stands clear; and hedge strips along the lane.
  const ridges: Inst[] = [];
  const stooks: Inst[] = [];
  const clumps: Inst[] = [];
  const laneHedge: Inst[] = [];
  let plotCount = 0;
  let dressedCount = 0;
  const white = new THREE.Color("#ffffff");
  const markerCol = new THREE.Color("#bdb6a6");
  const tuftCols = [light.grass[2], light.grass[0], "#9cc46a", light.grass[1]].map((c) => new THREE.Color(c).multiplyScalar(1.05));
  const flowerCols = mood.flowers.map((c) => new THREE.Color(c));
  const stoneCols = ["#b9b0a0", "#9a9183", "#c8bfae", "#857a6a"].map((c) => new THREE.Color(c));
  const tuft = (x: number, z: number, scale = 1, tall = 1, colour?: THREE.Color) =>
    tufts.push({ x, y: heightAt(x, z) - 0.005, z, ry: deco() * Math.PI * 2, s: scale * (0.75 + deco() * 0.6), sy: tall, color: colour ?? tuftCols[Math.floor(deco() * tuftCols.length)]! });
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (lane.has(`${c},${r}`) || scenery.has(`${c},${r}`)) continue;
      const h = heightAt(c + 0.5, r + 0.5);
      const kind = plotKind(level, c, r);
      if (kind === "water") {
        // Lily pads on the pond, reeds at its edge.
        const n = 1 + Math.floor(deco() * 3);
        for (let i = 0; i < n; i++)
          pads.push({ x: c + 0.2 + deco() * 0.6, y: -0.083, z: r + 0.2 + deco() * 0.6, ry: deco() * 6.3, s: 0.6 + deco() * 0.6, sy: 1, color: tuftCols[i % 2]!.clone().multiplyScalar(0.8) });
        for (let i = 0; i < 4; i++) {
          const side = Math.floor(deco() * 4);
          const t = 0.1 + deco() * 0.8;
          const [x, z] = side === 0 ? [c + t, r + 0.06] : side === 1 ? [c + t, r + 0.94] : side === 2 ? [c + 0.06, r + t] : [c + 0.94, r + t];
          tufts.push({ x, y: -0.1, z, ry: deco() * 6.3, s: 1.1, sy: 2.6, color: tuftCols[3]!.clone().multiplyScalar(0.8) });
        }
        continue;
      }
      if (isProtected(level, c, r)) {
        markers.push({ x: c + 0.5, y: h + 0.11, z: r + 0.5, ry: 0, s: 1, sy: 1, color: markerCol });
        // Protected land grows wild.
        for (let i = 0; i < 6; i++) tuft(c + 0.15 + deco() * 0.7, r + 0.15 + deco() * 0.7, 1.15);
        continue;
      }
      // Plan item 360: a barn's cell is its farmyard (models.ts), not a bed.
      if (level.barns?.some(([bc, br]) => bc === c && br === r)) continue;
      {
        const look = lookOf(c, r);
        // Plan item 469: Saltmarsh's beds are its own (2D's samphire, sea lavender and salt grazing), not Brindle's
        // earth, stubble and clover under a coastal sky (a critique: 'a generic dry farm against 2D's teal marsh').
        const marsh = act === 2 && look in MARSH_BED ? MARSH_BED[look as keyof typeof MARSH_BED] : null;
        const base = marsh ? marsh.base : bedBase(look);
        // Plan item 360: the plot belongs to a field (item 345's blocks, as in 2D): its furrows run the field's long
        // way, its bed reaches across to the field's next plot, and its timber edge stands only where it meets other ground.
        const field = fieldAt(level, c, r);
        const fn = field ? field.c1 - field.c0 + 1 : 1;
        const fm = field ? field.r1 - field.r0 + 1 : 1;
        // Plan item 469: one grain and one tint for the whole field (a square field's plots had turned their furrows
        // and shifted their tint plot by plot, so the field read as a quilt of slabs with seams, not one meadow).
        const fc = field ? field.c0 : c;
        const fr = field ? field.r0 : r;
        const across = fn > fm || (fn === fm && (fc * 31 + fr * 17 + level.id) % 2 === 0);
        const turn = across ? 0 : Math.PI / 2;
        const jitter = deco();
        const fieldJitter = field ? (((fc * 73 + fr * 151 + level.id * 29) % 97) + 0.5) / 97 : jitter;
        const tint = new THREE.Color(marsh ? marsh.tint : bedTint[base]).multiplyScalar((marsh ? MARSH_DIM : 1) * (0.92 + fieldJitter * 0.16) * (phone ? (PHONE_BED[act] ?? 1.2) : 1));
        beds[base].push({ x: c + 0.5, y: h, z: r + 0.5, ry: turn, s: 1, sy: 1, color: tint });
        bedTints.set(`${c},${r}`, tint);
        plotBedLooks.set(`${c},${r}`, look);
        const joins = (dc: number, dr: number) => sameField(level, c, r, c + dc, r + dr);
        // The ticks at the field's outer corners only (each plot's quarter at a corner no plot of its field shares).
        for (const [sx, sz, ry] of [[-1, -1, 0], [1, -1, -Math.PI / 2], [-1, 1, Math.PI / 2], [1, 1, Math.PI]] as const)
          if (!joins(sx, 0) && !joins(0, sz)) plots.push({ x: c + 0.5 + sx * 0.2, y: h + 0.04, z: r + 0.5 + sz * 0.2, ry, s: 1, sy: 1, color: white });
        // The 0.22 gap to the next plot of the field: three small squares of the same bed over it, and a fourth at
        // a corner shared by four plots of the field.
        // (a hair below the beds, so where they overlap the bed's top wins instead of the two z-fighting into a seam)
        const yj = h - 0.003;
        if (joins(1, 0)) for (const o of [-0.265, 0, 0.265]) beds[base].push({ x: c + 1, y: yj, z: r + 0.5 + o, ry: turn, s: 0.36, sy: 1 / 0.36, color: tint });
        if (joins(0, 1)) for (const o of [-0.265, 0, 0.265]) beds[base].push({ x: c + 0.5 + o, y: yj, z: r + 1, ry: turn, s: 0.36, sy: 1 / 0.36, color: tint });
        if (joins(1, 0) && joins(0, 1) && joins(1, 1)) beds[base].push({ x: c + 1, y: yj, z: r + 1, ry: turn, s: 0.36, sy: 1 / 0.36, color: tint });
        const sides: Array<[number, number]> = [[0, -1], [0, 1], [-1, 0], [1, 0]];
        for (const [side, [dc, dr]] of sides.entries()) {
          // (none toward the next plot of its field, the lane, whose hedge edges it, or the field's outer hedge)
          const nc = c + dc;
          const nr = r + dr;
          if (joins(dc, dr) || lane.has(`${nc},${nr}`) || nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
          const along = side < 2;
          const off = (side % 2 ? 1 : -1) * 0.41;
          boards.push({ x: c + 0.5 + (along ? 0 : off), y: h + 0.015, z: r + 0.5 + (along ? off : 0), ry: along ? 0 : Math.PI / 2, s: 1, sy: 1, color: timberCols[Math.floor(deco() * timberCols.length)]! });
        }
        if (look === "puddle") puddles.push({ x: c + 0.3 + deco() * 0.4, y: h + 0.034, z: r + 0.3 + deco() * 0.4, ry: deco() * 6.3, s: 1, sy: 1, color: white });
        plotCount++;
        const corners: Array<[number, number]> = [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]];
        if (marsh) {
          // Kept to the bed's rim, so a tower at its middle stands clear.
          const rim = (): [number, number] => {
            const t = 0.12 + deco() * 0.76;
            const e = 0.12 + deco() * 0.12;
            const side = Math.floor(deco() * 4);
            return side === 0 ? [t, e] : side === 1 ? [t, 1 - e] : side === 2 ? [e, t] : [1 - e, t];
          };
          if (look === "samphire") {
            // Glassy jointed stems in a bright yellow-green flush, a few gone red at the tips.
            for (let k = 0; k < 12; k++) {
              const [dx, dz] = rim();
              const red = deco() < 0.28;
              tufts.push({ x: c + dx, y: h + 0.02, z: r + dz, ry: deco() * 6.3, s: 1.1 + deco() * 0.4, sy: 1.1, color: new THREE.Color(red ? "#c8604c" : "#b6d866").multiplyScalar(0.9 + deco() * 0.2) });
            }
          } else if (look === "lavender") {
            // Grey-green rosettes, each under a spray of mauve flowers.
            for (let k = 0; k < 7; k++) {
              const [dx, dz] = rim();
              clumps.push({ x: c + dx, y: h + 0.02, z: r + dz, ry: deco() * 6.3, s: 1 + deco() * 0.3, sy: 0.6, color: new THREE.Color("#6f8c6c").multiplyScalar(0.9 + deco() * 0.2) });
              for (let j = 0; j < 4; j++)
                cloverHeads.push({ x: c + dx + (deco() - 0.5) * 0.12, y: h + 0.05, z: r + dz + (deco() - 0.5) * 0.12, ry: deco() * 6.3, s: 1.1, sy: 1, color: new THREE.Color(j % 3 ? "#9a7cb8" : "#bca8d2") });
            }
          } else if (look === "thrift") {
            // Cushions of thrift: a green tuft carrying pink pom-poms (2D's thrift bed).
            for (let k = 0; k < 6; k++) {
              const [dx, dz] = rim();
              clumps.push({ x: c + dx, y: h + 0.02, z: r + dz, ry: deco() * 6.3, s: 0.9 + deco() * 0.3, sy: 0.6, color: new THREE.Color("#6e9a5e").multiplyScalar(0.9 + deco() * 0.2) });
              for (let j = 0; j < 3; j++)
                cloverHeads.push({ x: c + dx + (deco() - 0.5) * 0.1, y: h + 0.05, z: r + dz + (deco() - 0.5) * 0.1, ry: deco() * 6.3, s: 1.1, sy: 1, color: new THREE.Color(j % 2 ? "#e88aa8" : "#f4b8c8") });
            }
          } else if (look === "seakale") {
            // Sea kale: broad glaucous grey-blue leaf mounds on the shingle-pale bed.
            for (let k = 0; k < 5; k++) {
              const [dx, dz] = rim();
              clumps.push({ x: c + dx, y: h + 0.02, z: r + dz, ry: deco() * 6.3, s: 1.2 + deco() * 0.4, sy: 0.7, color: new THREE.Color("#8aa6a2").multiplyScalar(0.9 + deco() * 0.2) });
            }
          } else {
            // Short salt sward, the odd white crust of dried salt, and sheep grazing it (as the 2D field has).
            for (let k = 0; k < 7; k++) {
              const [dx, dz] = rim();
              tuft(c + dx, r + dz, 0.8, 0.55, new THREE.Color(k % 2 ? "#6e9c84" : "#b8d4c2"));
            }
            for (let k = 0; k < 2; k++) {
              const [dx, dz] = rim();
              stones.push({ x: c + dx, y: h + 0.03, z: r + dz, ry: deco() * 6.3, s: 0.055, sy: 0.12, color: new THREE.Color("#f4f6f2") });
            }
            if (deco() < 0.6) {
              const [dx, dz] = rim();
              const ry = deco() * 6.3;
              const x = c + dx;
              const z = r + dz;
              // A woolly body (stones' one draw call) and a black face low at its front: she grazes.
              // (two balls along her length, so she reads as an oval fleece, not a white stone)
              for (const o of [-0.035, 0.035])
                stones.push({ x: x + Math.cos(ry) * o, y: h + 0.085, z: z - Math.sin(ry) * o, ry, s: 0.085, sy: 0.72, color: new THREE.Color("#f2efe6") });
              stones.push({ x: x + Math.cos(ry) * 0.12, y: h + 0.07, z: z - Math.sin(ry) * 0.12, ry, s: 0.04, sy: 1, color: new THREE.Color("#2a2622") });
            }
          }
        } else if (base === "earth") {
          // Two ridges either side of the middle, along the bed's grain.
          const soil = new THREE.Color(bedTint.earth).multiplyScalar(0.8);
          // Plan item 236: a planted bed, not a box: four ridges, seedlings coming up along two of them.
          const sprout = new THREE.Color("#7fb84e");
          for (const [k, o] of [-0.27, -0.09, 0.09, 0.27].entries()) {
            ridges.push({ x: c + 0.5 + (turn ? o : 0), y: h + 0.03, z: r + 0.5 + (turn ? 0 : o), ry: turn, s: 1, sy: 1, color: soil });
            // (the outer two, so a tower at the bed's middle stands clear)
            if (k === 0 || k === 3)
              for (const a of [-0.24, 0, 0.24])
                clumps.push({ x: c + 0.5 + (turn ? o : a), y: h + 0.055, z: r + 0.5 + (turn ? a : o), ry: deco() * 6.3, s: 0.55 + deco() * 0.2, sy: 1.2, color: sprout.clone().multiplyScalar(0.88 + deco() * 0.24) });
          }
        } else if (base === "stubble") {
          const hay = new THREE.Color("#d9b45a");
          for (const [dx, dz] of corners.filter(() => deco() < 0.6).slice(0, 3).concat([corners[(c + r) % 4]!]).slice(0, 3))
            stooks.push({ x: c + dx, y: h + 0.02, z: r + dz, ry: deco() * 6.3, s: 0.85 + deco() * 0.35, sy: 1, color: hay.clone().multiplyScalar(0.9 + deco() * 0.2) });
          // Plan item 236: a standing strip of the act's uncut crop along the bed's far edge (the middle kept for a
          // tower): wheat ears, kale, sunflowers, pumpkin vines or lavender, each its own colour and height.
          const ear = new THREE.Color(standing.colour);
          for (let k = 0; k < 5; k++) {
            const a = -0.28 + k * 0.14;
            tufts.push({ x: c + 0.5 + (turn ? 0.3 : a), y: h + 0.03, z: r + 0.5 + (turn ? a : -0.3), ry: deco() * 6.3, s: standing.s, sy: standing.sy, color: ear.clone().multiplyScalar(0.9 + deco() * 0.2) });
          }
        } else {
          const leaf = new THREE.Color("#5f9a3a");
          // Plan item 236: clover thick across the bed, not four lone clumps.
          for (const [dx, dz] of [...corners, [0.5, 0.17], [0.17, 0.5], [0.83, 0.5]] as Array<[number, number]>)
            clumps.push({ x: c + dx + (deco() - 0.5) * 0.06, y: h + 0.03, z: r + dz + (deco() - 0.5) * 0.06, ry: deco() * 6.3, s: 0.9 + deco() * 0.3, sy: 1, color: leaf.clone().multiplyScalar(0.85 + deco() * 0.3) });
        }
        dressedCount++;
        if (base === "clover" && !marsh)
          for (let k = 0; k < 4; k++) cloverHeads.push({ x: c + 0.18 + deco() * 0.64, y: h + 0.02, z: r + 0.18 + deco() * 0.64, ry: deco() * 6.3, s: 0.7, sy: 1, color: new THREE.Color(k % 3 ? "#fffaf0" : "#f0b8d0") });
      }
      // Grass and flowers grow around the plot's edges, clear of where a tower stands.
      const n = 5 + Math.floor(deco() * 5);
      for (let i = 0; i < n; i++) {
        const along = deco() * 0.94 + 0.03;
        const inset = 0.03 + deco() * 0.09;
        const side = Math.floor(deco() * 4);
        const [x, z] = side === 0 ? [c + along, r + inset] : side === 1 ? [c + along, r + 1 - inset] : side === 2 ? [c + inset, r + along] : [c + 1 - inset, r + along];
        if (laneDistance(level, x, z) < 0.5 || nearWater(x, z)) continue;
        // Plan item 469: not along a side the plot shares with the next plot of its field (lines of tufts there drew
        // the field's plot grid back over the one meadow); the rolls are still taken so nothing after moves.
        const [jc, jr] = side === 0 ? [0, -1] : side === 1 ? [0, 1] : side === 2 ? [-1, 0] : [1, 0];
        const inner = sameField(level, c, r, c + jc, r + jr);
        if (deco() < mood.flowerRate) {
          const ry = deco() * 6.3;
          const s = 0.8 + deco() * 0.5;
          const col = flowerCols[Math.floor(deco() * flowerCols.length)]!;
          if (!inner) flowers.push({ x, y: heightAt(x, z), z, ry, s, sy: 1, color: col });
        } else if (inner) {
          deco();
          deco();
          deco();
        } else tuft(x, z);
      }
    }
  // Wilder grass beyond the field's edge, thinning with distance.
  for (let i = 0; i < 520; i++) {
    const x = -4 + deco() * (cols + 8);
    const z = -4 + deco() * (rows + 8);
    if (x > -0.3 && x < cols + 0.3 && z > -0.3 && z < rows + 0.3) continue;
    if (laneDistance(level, x, z) < 0.55 || nearWater(x, z, 0.3)) continue;
    if (deco() < mood.flowerRate * 0.6) flowers.push({ x, y: heightAt(x, z), z, ry: deco() * 6.3, s: 0.9 + deco() * 0.5, sy: 1, color: flowerCols[Math.floor(deco() * flowerCols.length)]! });
    else tuft(x, z, 1.25, 1.2);
  }
  // Plan item 469: Saltmarsh's near margin, between the field's hedge and its fence, in drifts of thrift, sea lavender
  // and sea campion among longer grass, as the 2D margin has (in 3D it was bare mown green). Its own stream, and into
  // the flowers and tufts already drawn, so no draw call is added and nothing placed before moves.
  if (act === 2) {
    const mg = rng(level.id * 2654435 + 7);
    const drift = ["#e48fb2", "#f3eee4", "#a58fd0", "#d77aa0"].map((c) => new THREE.Color(c));
    // Fewer, fuller drifts with grass between (a critique read 150 two-colour clumps as confetti over the meadow): each
    // drift mostly one flower, sometimes edged with a second.
    for (let i = 0; i < 85; i++) {
      const cx = -2 + mg() * (cols + 4);
      const cz = -2 + mg() * (rows + 4);
      const out = Math.max(0, -cx, cx - cols, -cz, cz - rows);
      const near = mg();
      if (out < 0.3 || out > 1.8 || cx < -1.3) continue;
      const second = mg();
      const pair = [drift[Math.floor(near * 4)]!, second < 0.3 ? drift[Math.floor((second / 0.3) * 4)]! : drift[Math.floor(near * 4)]!];
      for (let k = 0; k < 22; k++) {
        const x = cx + (mg() - 0.5) * 0.55;
        const z = cz + (mg() - 0.5) * 0.4;
        const o = Math.max(0, -x, x - cols, -z, z - rows);
        if (o < 0.25 || laneDistance(level, x, z) < 0.6 || nearWater(x, z, 0.25)) continue;
        if (k < 16) flowers.push({ x, y: heightAt(x, z), z, ry: mg() * 6.3, s: 1.9 + mg() * 0.9, sy: 1, color: pair[k % 4 === 3 ? 1 : 0]! });
        else tufts.push({ x, y: heightAt(x, z) - 0.005, z, ry: mg() * 6.3, s: 1.1 + mg() * 0.4, sy: 1.5, color: tuftCols[Math.floor(mg() * 3)]! });
      }
    }
  }
  // Plan item 469: each pond's outer bank dressed, so its edge reads as a bank, not a hard line round flat water
  // (a critique): reed beds in clumps with gaps between, a few stones at the water's lip, tufts of longer grass on the
  // earth band. Its own stream, into the tufts and stones already drawn: no draw call added, nothing placed before moves.
  if (wet.size) {
    const pb = rng(level.id * 7477 + 469);
    const reedCols = [tuftCols[3]!.clone().multiplyScalar(0.8), new THREE.Color("#8f9a52"), new THREE.Color("#b3a564")];
    for (const loop of wetLoops(wet)) {
      const pts = meander(filleted(loop, 0.32));
      // A one-cell pond is all near bank at this scale: its tall beds stood over the water from every side.
      const small = loop.length <= 4;
      let clump = 0;
      for (const [i, p] of pts.entries()) {
        if (i % 2) continue;
        if (laneDistance(level, p.x, p.z) < 0.55) {
          clump = 0;
          continue;
        }
        // reed beds: runs of a few points, then open bank
        if (clump <= 0) clump = pb() < 0.55 ? 2 + Math.floor(pb() * 3) : -(1 + Math.floor(pb() * 2));
        if (clump > 0) {
          clump--;
          // The camera looks from +z: on the near bank (outward normal towards it) tall reeds stood in front of the
          // water and hid a small pond's middle, so the near bank grows short sedge and the tall beds stand behind.
          const near = small || p.nz > 0.35;
          for (let k = 0; k < 3; k++) {
            const o = -0.05 + pb() * 0.12;
            const t = (pb() - 0.5) * 0.12;
            const x = p.x + p.nx * o - p.nz * t;
            const z = p.z + p.nz * o + p.nx * t;
            const tall = 2.6 + pb() * 1.4;
            tufts.push({ x, y: Math.max(-0.09, heightAt(x, z)) - 0.01, z, ry: pb() * 6.3, s: 1.5 + pb() * 0.5, sy: near ? tall * 0.45 : tall, color: reedCols[Math.floor(pb() * 3)]! });
          }
        } else {
          clump++;
          if (pb() < 0.6) {
            const x = p.x - p.nx * 0.04;
            const z = p.z - p.nz * 0.04;
            stones.push({ x, y: -0.075, z, ry: pb() * 6.3, s: 0.07 + pb() * 0.05, sy: 0.5, color: stoneCols[Math.floor(pb() * 4)]! });
          }
          const x = p.x + p.nx * 0.1;
          const z = p.z + p.nz * 0.1;
          tufts.push({ x, y: heightAt(x, z) - 0.005, z, ry: pb() * 6.3, s: 1.1 * (0.75 + pb() * 0.6), sy: 1.4, color: tuftCols[Math.floor(pb() * tuftCols.length)]! });
        }
      }
    }
  }
  // Plan item 66: the verges dressed from the 2D field's set: a flock grazing, pines, wild-flower clumps, a scarecrow.
  const sheepBody: Inst[] = [];
  const sheepHead: Inst[] = [];
  const sheepLegs: Inst[] = [];
  const wool = new THREE.Color("#ece5d6");
  const face = new THREE.Color("#2e2724");
  for (const v of vergeScatter(level)) {
    const h = heightAt(v.x, v.y);
    if (v.kind === "flowers") {
      for (let k = 0; k < 7; k++) {
        const a = deco() * 6.3;
        const r = deco() * 0.16;
        const fx = v.x + Math.cos(a) * r;
        const fz = v.y + Math.sin(a) * r;
        flowers.push({ x: fx, y: heightAt(fx, fz), z: fz, ry: deco() * 6.3, s: (1.5 + deco() * 0.7) * v.s, sy: 1.2, color: flowerCols[Math.floor(deco() * flowerCols.length)]! });
      }
      tuft(v.x, v.y, 1.3, 1.2);
    } else if (v.kind === "sheep") {
      const s = 0.12 * v.s;
      // Plan item 469: on four dark legs, the body a touch higher (a legless fleece read as a white bead, a row of
      // them on Saltmarsh's dune as a sea wall's beads at D).
      sheepBody.push({ x: v.x, y: h + s * 1.08, z: v.y, ry: v.ry, s, sy: 0.78, color: wool });
      sheepLegs.push({ x: v.x, y: h, z: v.y, ry: v.ry, s, sy: 1, color: face });
      // The head leans down to graze, ahead of the body along its facing.
      sheepHead.push({ x: v.x + Math.cos(v.ry) * s * 1.05, y: h + s * 0.62, z: v.y - Math.sin(v.ry) * s * 1.05, ry: v.ry, s: s * 0.42, sy: 1.1, color: face });
    } else if (v.kind === "pine") {
      const t = buildTree("pine", deco, ["#3f6e33", "#355e2c", "#4a7a3a"]);
      t.position.set(v.x, h, v.y);
      t.scale.setScalar(v.s);
      group.add(t);
    } else {
      const sc = buildScarecrowProp();
      sc.position.set(v.x, h, v.y);
      sc.rotation.y = v.ry;
      group.add(sc);
    }
  }
  for (const m of [
    instanced(new THREE.IcosahedronGeometry(1, 1), matte("#ffffff", 0.95), sheepBody, true),
    instanced(new THREE.SphereGeometry(1, 8, 6), matte("#ffffff", 0.8), sheepHead, true),
    instanced(mergeGeometries([-0.5, 0.5].flatMap((lx) => [-0.38, 0.38].map((lz) => new THREE.CylinderGeometry(0.08, 0.07, 0.62, 5).translate(lx, 0.31, lz))))!, matte("#ffffff", 0.9), sheepLegs, true),
  ])
    if (m) group.add(m);
  // The lane's own surface for the act (earth, boardwalk, tarmac, cobbles...).
  const laneAct = Math.max(0, Math.min(9, act));
  for (const m of buildLanes(level, laneAct, heightAt, withCloudShadows, rng(level.id * 6271 + 5)).meshes) {
    // Plan item 486: on a phone the lane's ribbon (its textured surface, drawn first of the see-through things) a shade
    // darker, apart from the beds.
    // Rivermead's beds are dark tilled earth, as dark as its lane: there the lane goes the other way, a pale packed track.
    if (phone && m instanceof THREE.Mesh && m.renderOrder === -1) (m.material as THREE.MeshStandardMaterial).color.multiplyScalar(PHONE_LANE[act] ?? 1);
    // Plan item 947: on a rain level the lane is soaked: darker and glossy, so it catches the grey sky's sheen.
    if (opts.wet && m instanceof THREE.Mesh && m.renderOrder === -1) {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.multiplyScalar(0.68);
      mat.roughness = Math.min(mat.roughness, 0.42);
    }
    group.add(m);
  }
  // Plan item 968: faint chevrons painted down the lane's middle, a cell apart from the gate to the farmhouse, pointing
  // the convoy's way; index.ts lights them for 1.2 s as each round is called. One instanced mesh (one draw call).
  {
    const marks: THREE.Matrix4[] = [];
    for (const path of [level.path, level.path2].filter(Boolean) as Array<Level["path"]>) {
      const cells: Array<[number, number]> = [];
      for (let i = 1; i < path.length; i++) {
        let [c, r] = path[i - 1]!;
        const [bc, br] = path[i]!;
        while (c !== bc || r !== br) {
          cells.push([c, r]);
          c += Math.sign(bc - c);
          r += Math.sign(br - r);
        }
      }
      // (not the gate's cell nor the last before the farmhouse: the vehicles queue and stop there)
      for (let i = 1; i < cells.length - 1; i++) {
        const [c, r] = cells[i]!;
        const [nc, nr] = cells[i + 1]!;
        const x = c + 0.5, z = r + 0.5;
        const th = Math.atan2(-(nc - c), -(nr - r));
        marks.push(new THREE.Matrix4().compose(new THREE.Vector3(x, heightAt(x, z) + 0.03, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), th), new THREE.Vector3(1, 1, 1)));
      }
    }
    if (marks.length) {
      const sh = new THREE.Shape([[-0.13, -0.09], [0, 0.05], [0.13, -0.09], [0.13, -0.02], [0, 0.12], [-0.13, -0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
      const geo = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: "#fff4d6", transparent: true, opacity: CHEVRON_REST, depthWrite: false, toneMapped: false });
      const mesh = new THREE.InstancedMesh(geo, mat, marks.length);
      marks.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.name = "lane-chevrons";
      mesh.renderOrder = 1;
      group.add(mesh);
      group.userData.chevrons = mesh;
    }
  }
  const loose = laneStyle(laneAct).looseStones;
  // Stones and gravel along the lane's verges, a few kicked into the ruts (not on a paved or boarded lane).
  for (const path of [level.path, level.path2].filter(Boolean) as Array<Level["path"]>) {
    const pts = path.map(([c, r]) => [c + 0.5, r + 0.5] as const);
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]!;
      const [bx, by] = pts[i]!;
      const len = Math.hypot(bx - ax, by - ay);
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      for (let t = 0; t < len; t += 0.09) {
        const roll = deco();
        if (roll > 0.55) continue;
        const inLane = roll < 0.08;
        const side = deco() < 0.5 ? -1 : 1;
        const off = inLane ? (deco() - 0.5) * 0.6 : side * (0.42 + deco() * 0.1);
        const x = ax + (bx - ax) * (t / len) + nx * off + (deco() - 0.5) * 0.05;
        const z = ay + (by - ay) * (t / len) + ny * off + (deco() - 0.5) * 0.05;
        if (!inLane && (laneDistance(level, x, z) < 0.4 || nearWater(x, z, 0.12))) continue;
        const sz = inLane ? 0.012 + deco() * 0.01 : 0.018 + deco() * 0.03;
        if (inLane && !loose) continue;
        stones.push({ x, y: heightAt(x, z) + sz * 0.2, z, ry: deco() * 6.3, s: sz, sy: 0.55, color: stoneCols[Math.floor(deco() * stoneCols.length)]! });
        if (!inLane && deco() < 0.35) tuft(x - nx * side * 0.06, z - ny * side * 0.06, 0.9);
        // Plan item 66: wild flowers along the lane's verges.
        else if (!inLane && deco() < mood.flowerRate * 0.7) {
          const fx = x + nx * side * 0.05;
          const fz = z + ny * side * 0.05;
          if (laneDistance(level, fx, fz) > 0.42) flowers.push({ x: fx, y: heightAt(fx, fz), z: fz, ry: deco() * 6.3, s: 1 + deco() * 0.5, sy: 1, color: flowerCols[Math.floor(deco() * flowerCols.length)]! });
        }
      }
    }
  }
  // One kind of prop per act, tucked into plot corners (clear of where a tower stands), so each field has its own set pieces.
  {
    const prop = actProp(act);
    const props: Inst[] = [];
    const pr = rng(level.id * 15485863 + 11);
    const cols3 = prop.colors.map((c) => new THREE.Color(c));
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if (lane.has(`${c},${r}`) || scenery.has(`${c},${r}`) || isProtected(level, c, r) || plotKind(level, c, r) === "water") continue;
        if (pr() > prop.rate) continue;
        const cx = c + (pr() < 0.5 ? 0.14 : 0.86);
        const cz = r + (pr() < 0.5 ? 0.14 : 0.86);
        if (laneDistance(level, cx, cz) < 0.55 || nearWater(cx, cz)) continue;
        props.push({ x: cx, y: heightAt(cx, cz), z: cz, ry: pr() * 6.3, s: prop.size * (0.8 + pr() * 0.4), sy: 1, color: cols3[Math.floor(pr() * cols3.length)]! });
      }
    const m = instanced(prop.geo(), matte("#ffffff", 0.85), props, true);
    if (m) group.add(m);
  }
  const tuftMat = withSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.012, "hedgerow-tuft");
  const flowerGeo = new THREE.IcosahedronGeometry(0.024, 0).scale(1, 0.55, 1).translate(0, 0.075, 0);
  const flowerMat = withSway(new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true, emissive: "#201810" }), 0.01, "hedgerow-flower");
  const stoneMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
  const padGeo = new THREE.CircleGeometry(0.07, 9, 0.35, Math.PI * 2 - 0.35).rotateX(-Math.PI / 2);
  const vergeCover = [instanced(tuftGeometry(), tuftMat, tufts), instanced(flowerGeo, flowerMat, flowers), instanced(new THREE.IcosahedronGeometry(1, 0), stoneMat, stones)];
  for (const m of [
    ...bedLooks.map((l) => instanced(bedGeo, withFieldUv(new THREE.MeshStandardMaterial({ roughness: 1, map: bedTexture(l), ...(l === "earth" ? { normalMap: furrowNormals() } : {}) })), beds[l], false)),
    instanced(boardGeo, new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), boards),
    instanced(new THREE.CircleGeometry(0.15, 14).scale(1, 0.62, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#8fb8d4", roughness: 0.08, metalness: 0.3 }), puddles),
    instanced(flowerGeo, flowerMat, cloverHeads),
    instanced(plotGeo, tickMat, plots.map((p) => ({ ...p, y: p.y + 0.006 }))),
    instanced(new THREE.CylinderGeometry(0.05, 0.07, 0.22, 6), matte("#ffffff", 0.9), markers, true),
    ...vergeCover,
    instanced(padGeo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), pads),
  ])
    if (m) group.add(m);
  // Plan item 469: the verge's loose cover (tufts, flowers, stones), which the renderer clears from under a depot once
  // it has taken its spot (the margin's thrift grew up through the hatched bay on a phone).
  group.userData.verge = vergeCover.filter(Boolean);

  // Plan item 185: a low hedge along every lane edge that borders a plot (on the plot's side of the edge, clear of
  // its centre), so the lane runs between hedgerows as it does in 2D.
  let laneEdges = 0;
  let hedgedEdges = 0;
  // Plan item 469: a living hedgerow, not a row of identical dark beads round every plot (a critique): greens about
  // 15% lighter, now and then a gap, a fuller bush. Its own random stream, so the decoration seed (and everything
  // placed after) doesn't shift. (Flowering bushes were tried: blossom mixed into the green read as grey stones.)
  const laneHedgeCols = ["#4a7d3c", "#578a44", "#3f6c34", "#62914a"].map((c) => new THREE.Color(c));
  const hedgeVar = rng(level.id * 104729 + 17);
  for (const k of lane) {
    const [lc, lr] = k.split(",").map(Number) as [number, number];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const c = lc + dc;
      const r = lr + dr;
      if (c < 0 || r < 0 || c >= cols || r >= rows || lane.has(`${c},${r}`)) continue;
      laneEdges++;
      if (scenery.has(`${c},${r}`) || plotKind(level, c, r) === "water") continue;
      hedgedEdges++;
      // The edge's midpoint, nudged 0.07 into the plot; bushes every 0.16 along it.
      const ex = lc + 0.5 + dc * 0.5 + dc * 0.07;
      const ez = lr + 0.5 + dr * 0.5 + dr * 0.07;
      for (let t = -0.42; t <= 0.42; t += 0.14) {
        const x = ex + (dr ? t : 0);
        const z = ez + (dc ? t : 0);
        const rad0 = 0.065 + deco() * 0.025;
        const ry = deco() * 6.3;
        const sy = 1.15 + deco() * 0.3;
        const color = laneHedgeCols[Math.floor(deco() * laneHedgeCols.length)]!;
        const v = hedgeVar();
        if (v < 0.1) continue;
        const rad = rad0 * (v > 0.85 ? 1.3 : 0.85 + hedgeVar() * 0.25);
        laneHedge.push({ x, y: heightAt(x, z) + rad * 0.85, z, ry, s: rad, sy, color });
      }
    }
  }
  for (const m of [
    instanced(new THREE.BoxGeometry(0.66, 0.05, 0.07).translate(0, 0.0, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), ridges),
    instanced(new THREE.ConeGeometry(0.075, 0.2, 7).translate(0, 0.1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), stooks, true),
    instanced(new THREE.IcosahedronGeometry(0.06, 0).scale(1, 0.7, 1).translate(0, 0.03, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), clumps),
    instanced(new THREE.IcosahedronGeometry(1, 1), matte("#ffffff"), laneHedge, true),
  ])
    if (m) {
      m.userData.dressing = true;
      group.add(m);
    }
  group.userData.dressing = { plots: plotCount, dressed: dressedCount, laneEdges, hedgedEdges, meshes: 4, boards: boards.length };

  // Plan item 198: each act's biome in 3D, from the 2D field's set. Saltmarsh first: tidal flats between the field
  // and the sea, reed beds on them, egrets wading, and boats moored out on the water. Four instanced meshes (the
  // boats are the existing models). Other acts keep their scenery for now.
  let biome = "farm";
  if (act === 2) {
    biome = "saltmarsh";
    const flats: Inst[] = [];
    const reeds: Inst[] = [];
    const egrets: Inst[] = [];
    // Plan item 228: wet silt, grey-sand and silvered, with samphire greens and tide pools among it (the old browns,
    // stacked as pebbles, read as a band of mud at the phone's left edge).
    // Plan item 262: three colours in broad patches (silt, samphire, damp tide-pool grey; item 288: a pale grey read as broken white fragments on a phone), not six speckled cell by cell.
    // Plan item 307: the tide pools hold water (a blue-grey that takes the light), so the flats read as wet marsh, not
    // grey rock.
    // Plan item 469: a deeper silt and samphire under a duller sheen (the pale silt mirrored the sky fill and read as a
    // pale blurred strip down an upright phone's left edge); the pools keep their gloss in colour.
    const [silt, samphire, pool] = ["#8f8766", "#7a9256", "#789aa6"].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color];
    const patchOf = (x: number, z: number): THREE.Color => {
      const v = 0.55 * Math.sin(z * 1.1 + x * 1.7) + 0.45 * Math.sin(z * 0.43 - x * 0.9 + 1.3);
      return v > 0.3 ? samphire : v < -0.5 ? pool : silt;
    };
    const reedCols = ["#aaa65c", "#c4b26a", "#8f9a4c"].map((c) => new THREE.Color(c));
    const white = new THREE.Color("#f6f4ee");
    for (let z = -2.5; z <= rows + 2.5; z += 0.34)
      for (let x = -1.96; x <= -0.45; x += 0.34) {
        const jx = x + (deco() - 0.5) * 0.2;
        const jz = z + (deco() - 0.5) * 0.2;
        if (laneDistance(level, jx, jz) < 0.9) continue;
        // Plan item 307: flat discs a hair over the ground, each a fraction higher than the last, so same-coloured
        // neighbours merge into one wet sheet (a sphere cap's shaded rim outlined every one).
        flats.push({ x: jx, y: heightAt(jx, jz) + 0.012 + deco() * 0.006, z: jz, ry: deco() * 6.3, s: 0.36 + deco() * 0.08, sy: 1, color: patchOf(jx, jz) });
        // Reeds stand in tight clumps (item 262: loose ones read as scattered black sticks from above).
        if (deco() < 0.4)
          for (let k = 0; k < 9; k++)
            reeds.push({ x: jx + (deco() - 0.5) * 0.12, y: heightAt(jx, jz), z: jz + (deco() - 0.5) * 0.12, ry: deco() * 6.3, s: 0.9 + deco() * 0.5, sy: 0.65 + deco() * 0.8, color: reedCols[Math.floor(deco() * reedCols.length)]! });
      }
    for (let i = 0; i < 5; i++) {
      const x = -1.4 + deco() * 0.8;
      const z = deco() * rows;
      if (laneDistance(level, x, z) < 1.1) continue;
      const ry = deco() * 6.3;
      if (laneDistance(level, x * 0.55 - 0.15, z) < 0.8) continue;
      // Plan item 469: a wading bird on legs on the flats, not a white ball on the beach (five floating spheres
      // read as a sea wall's white beads at D). Same draws from the stream, so nothing after it moves.
      egrets.push({ x: x * 0.55 - 0.15, y: heightAt(x * 0.55 - 0.15, z), z, ry, s: 1, sy: 1, color: white });
    }
    // Plan item 290: inland (east, the wide frame's empty side) grazing marsh: drainage ditches ruled through the
    // grass with reeds along them, a few cattle and a line of telegraph poles to the horizon.
    const ditches: Inst[] = [];
    const cattle: Inst[] = [];
    const heads: Inst[] = [];
    const poles: Inst[] = [];
    const ditchCol = new THREE.Color("#6e9aa8");
    const hide = ["#2b2623", "#f1ece2", "#7a4e30"].map((c) => new THREE.Color(c));
    const timberPole = new THREE.Color("#5e4a36");
    for (const dx of [1.15, 2.1, 3.2])
      for (let z = -3; z <= rows + 3; z += 1) {
        // Plan item 437: ruled straight, one unbroken channel (each metre wobbled in x and angle on its own, so the
        // ditch read as a row of slanted teal dashes).
        const x = cols + dx;
        if (laneDistance(level, x, z) < 1.1) continue;
        // Two half-metre lengths, each laid at the higher ground under its ends (a metre-long flat box sank into
        // the marsh's swells at both ends, which cut it into dashes).
        for (const hz of [z - 0.25, z + 0.25])
          ditches.push({ x, y: Math.max(heightAt(x, hz - 0.26), heightAt(x, hz), heightAt(x, hz + 0.26)) + 0.008, z: hz, ry: 0, s: 1, sy: 1, color: ditchCol });
        if (deco() < 0.55)
          for (let k = 0; k < 6; k++)
            reeds.push({ x: x + (deco() < 0.5 ? -0.1 : 0.1) + (deco() - 0.5) * 0.05, y: heightAt(x, z), z: z + (deco() - 0.5) * 0.5, ry: deco() * 6.3, s: 0.8 + deco() * 0.4, sy: 1, color: reedCols[Math.floor(deco() * reedCols.length)]! });
      }
    for (let i = 0; i < 9; i++) {
      const x = cols + 0.9 + deco() * 2.6;
      const z = -1 + deco() * (rows + 2);
      if (laneDistance(level, x, z) < 1.2 || Math.min(...[1.15, 2.1, 3.2].map((d) => Math.abs(x - cols - d))) < 0.25) continue;
      const ry = deco() * 6.3;
      const c = hide[i % 3]!;
      cattle.push({ x, y: heightAt(x, z), z, ry, s: 1, sy: 1, color: c });
      // Grazing: the head low at the front of the body.
      heads.push({ x: x + Math.cos(ry) * 0.12, y: heightAt(x, z) + 0.075, z: z - Math.sin(ry) * 0.12, ry, s: 1, sy: 1, color: c });
    }
    // Plan item 437: a telegraph line, not lone sticks: each pole carries a crossarm, and two wires run from pole
    // to pole (with no line they read as stray dark posts in the marsh).
    const arms: Inst[] = [];
    const wires: Inst[] = [];
    const wireCol = new THREE.Color("#2e2a27");
    let lastZ: number | null = null;
    for (let z = -3; z <= rows + 3; z += 1.6) {
      const x = cols + 2.65;
      if (laneDistance(level, x, z) < 1.1) {
        lastZ = null;
        continue;
      }
      const y = heightAt(x, z);
      poles.push({ x, y, z, ry: 0, s: 1, sy: 1, color: timberPole });
      arms.push({ x, y: y + 0.68, z, ry: 0, s: 1, sy: 1, color: timberPole });
      if (lastZ !== null)
        for (const ox of [-0.075, 0.075]) wires.push({ x: x + ox, y: (y + heightAt(x, lastZ)) / 2 + 0.69, z: (z + lastZ) / 2, ry: 0, s: 1, sy: 1, color: wireCol });
      lastZ = z;
    }
    for (const m of [
      instanced(new THREE.BoxGeometry(0.13, 0.003, 0.53), new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.1 }), ditches),
      // Plan item 469: each beast stands on four legs (a legless box floated over the marsh and the black ones read as
      // stray blobs); one merged geometry, so still one draw call.
      instanced(cowGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.8 }), cattle, true),
      instanced(new THREE.BoxGeometry(0.07, 0.06, 0.06), new THREE.MeshStandardMaterial({ roughness: 0.8 }), heads),
      instanced(new THREE.CylinderGeometry(0.018, 0.024, 0.75, 5).translate(0, 0.375, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 }), poles, true),
      instanced(new THREE.BoxGeometry(0.2, 0.022, 0.03), new THREE.MeshStandardMaterial({ roughness: 0.9 }), arms),
      instanced(new THREE.BoxGeometry(0.006, 0.006, 1.6), new THREE.MeshStandardMaterial({ roughness: 0.6 }), wires),
    ])
      if (m) group.add(m);
    // Plan item 469: a row of painted beach huts on the grazing marsh, as the 2D field has along its east stream (the
    // land east of the field read as plain grass and ditches). Own stream, so nothing placed before them moves; two
    // draw calls (the painted walls tinted per hut, the white roofs and plank decks).
    {
      const hr = rng(level.id * 7919 + 11);
      const paint = ["#3f7fb8", "#2f9a8f", "#c4473f", "#e0b54a", "#6fae8a", "#d97a8e"].map((c) => new THREE.Color(c));
      const walls: Inst[] = [];
      const roofs: Inst[] = [];
      const white = new THREE.Color("#ffffff");
      const x0 = cols + 1.62;
      // In short terraces of three to five, shoulder to shoulder, with wide gaps between (one even row read as a
      // line of beehives).
      let left = 3 + Math.floor(hr() * 3);
      for (let z = -1.2 + hr() * 0.6, k = Math.floor(hr() * paint.length); z < rows + 1.5; ) {
        const x = x0 + (hr() - 0.5) * 0.04;
        z += 0.36;
        if (--left <= 0) {
          left = 3 + Math.floor(hr() * 3);
          z += 1.8 + hr() * 1.6;
        }
        if (laneDistance(level, x, z) < 1.1 || cattle.some((c) => Math.hypot(c.x - x, c.z - z) < 0.4)) continue;
        const y = Math.max(heightAt(x - 0.15, z), heightAt(x + 0.15, z), heightAt(x, z - 0.15), heightAt(x, z + 0.15));
        const ry = -Math.PI / 2 + (hr() - 0.5) * 0.08;
        walls.push({ x, y, z, ry, s: 1, sy: 0.92 + hr() * 0.16, color: paint[k++ % paint.length]! });
        roofs.push({ x, y, z, ry, s: 1, sy: 1, color: white });
      }
      for (const m of [
        instanced(beachHutGeometry("walls"), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), walls, true),
        instanced(beachHutGeometry("roof"), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), roofs, true),
      ])
        if (m) {
          m.userData.beachHuts = true;
          group.add(m);
        }
    }
    // Plan item 469: tidal creeks winding into the flats from the sea, and across the salt meadow behind the field and
    // inland past the telegraph line, holding the sky (the flat margin read as bare lilac-grey ground). Own stream,
    // so nothing placed before them moves.
    {
      const cr = rng(level.id * 31337 + 5);
      const starts: Array<{ x: number; z: number; heading: number; length: number; width: number; seed: number }> = [];
      for (let z = -2 + cr() * 1.2; z < rows + 2.5; z += 1.7 + cr() * 1.2)
        starts.push({ x: -1.8, z, heading: (cr() - 0.5) * 0.6, length: 1.1 + cr() * 0.7, width: 0.06 + cr() * 0.03, seed: cr() * 20 });
      for (let i = 0; i < 3; i++)
        starts.push({ x: -2 + cr() * 3, z: -1.6 - i * 1.3 - cr() * 0.4, heading: (cr() - 0.5) * 0.5, length: cols + 4 + cr() * 3, width: 0.13 + cr() * 0.05, seed: cr() * 20 });
      for (let i = 0; i < 2; i++)
        starts.push({ x: cols + 4 + i * 1.6 + cr() * 0.5, z: -2.5 + cr(), heading: Math.PI / 2 + (cr() - 0.5) * 0.4, length: rows + 4, width: 0.13 + cr() * 0.05, seed: cr() * 20 });
      const skip = (x: number, z: number) =>
        laneDistance(level, x, z) < 0.95 ||
        (x > -0.6 && x < cols + 0.8 && z > -1.05 && z < rows + 0.6) ||
        (x > cols + 0.8 && x < cols + 3.55 && z > -1.05) ||
        sunk(x, z);
      const geo = creekRibbons(starts, heightAt, skip, { top: light.skyTop, bottom: light.skyBottom, bank: "#6f6b55" });
      if (geo) {
        const creeks = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
        creeks.userData.creeks = true;
        group.add(creeks);
      }
      // Sea lavender in flower: drifts of small violet heads over the salt meadow, not a flat lilac floor.
      const heads: Inst[] = [];
      const violet = ["#9b86c8", "#b49fdc", "#7f6aae"].map((c) => new THREE.Color(c));
      for (let i = 0; i < 110 && heads.length < 900; i++) {
        const cx = -MARGIN + cr() * W;
        const cz = -MARGIN + cr() * H;
        const out = Math.max(0, -cx, cx - cols, -cz, cz - rows);
        if (out < 1.2 || out > 6.5 || cx < -0.4) continue;
        // Clear of the grazing marsh's ruled ditches.
        if (cx > cols + 0.8 && Math.min(...[1.15, 2.1, 3.2].map((d) => Math.abs(cx - cols - d))) < 0.45) continue;
        for (let k = 0; k < 14; k++) {
          const x = cx + (cr() - 0.5) * 0.7;
          const z = cz + (cr() - 0.5) * 0.5;
          if (laneDistance(level, x, z) < 1 || nearWater(x, z, 0.2)) continue;
          heads.push({ x, y: heightAt(x, z) + 0.02, z, ry: cr() * 6.3, s: 0.028 + cr() * 0.022, sy: 0.7, color: violet[Math.floor(cr() * 3)]! });
        }
      }
      const hm = instanced(new THREE.IcosahedronGeometry(1, 0), matte("#ffffff"), heads);
      if (hm) group.add(hm);
      // The west coast: a sand beach sloping into the sea and a broken line of surf off it (the flats met the water
      // in the ground's ragged step, with no shore to read).
      const shore = shoreStrip(-1.7, -1, -MARGIN + 0.5, rows + MARGIN - 0.5, heightAt, (x, z) => laneDistance(level, x, z) < 1.25, beachSeed);
      if (shore) {
        const sand = new THREE.Mesh(shore.sand, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
        sand.receiveShadow = true;
        sand.userData.shore = true;
        group.add(sand);
        if (shore.surf) {
          const surfMesh = new THREE.Mesh(shore.surf, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.88 }));
          surfMesh.userData.surf = true;
          group.add(surfMesh);
        }
      }
    }
    // No reeds on the beach (they stood in the sand and the surf), and the flats stop at its landward edge (their
    // discs sat at dune height out over the sea and made the coast a ragged scallop of silt).
    for (let i = reeds.length - 1; i >= 0; i--) if (reeds[i]!.x < -1.42) reeds.splice(i, 1);
    for (let i = flats.length - 1; i >= 0; i--) if (flats[i]!.x - flats[i]!.s < -1.5) flats.splice(i, 1);
    for (const m of [
      // Plan item 307: flat wet patches (sphere caps, faceted, read as broken grey rock at the field's edge).
      instanced(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.06 }), flats),
      // Plan item 469: each reed a tuft of three blades leaning apart, at varied heights (single upright cones of one
      // height read as a bed of nails from the field camera).
      instanced(reedTuft(), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), reeds),
      instanced(egretGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }), egrets, true),
    ])
      if (m) group.add(m);
    // Boats moored off the flats, along the shore. Plan item 228: the renderer settles each wholly into the frame's
    // side or out of it (a wide frame's left edge sliced two into red slabs).
    const moored: THREE.Object3D[] = [];
    group.userData.moored = moored;
    for (let i = 0; i < 4; i++) {
      const b = buildBoat(rand);
      // Plan item 469: dinghies, not yachts: at full size a mast stood as tall as the depot beside them.
      b.scale.setScalar(0.6);
      const z = -0.5 + ((i + 0.5) / 4) * (rows + 1);
      // Plan item 304: clear of the flats (which reach about -2.3 with their spread; the hulls were sliced by them).
      b.position.set(-3.2 - rand() * 1.0, -0.06, z);
      // Plan item 469: bow to the sea, so the sails face the field camera (lying along the shore, every sail stood
      // edge-on to it: a critique read 'masts as thin lines, no sails').
      b.rotation.y = Math.PI + (rand() - 0.5) * 0.7;
      b.userData.home = b.position.x;
      group.add(b);
      moored.push(b);
    }
  }
  if (act === 3) {
    // Rivermead: the river comes in close on the east, its bank lined with weeping willows and reed beds.
    biome = "rivermead";
    const trunks: Inst[] = [];
    const crowns: Inst[] = [];
    const reeds: Inst[] = [];
    const bark = new THREE.Color("#6b5640");
    const leafCols = ["#8fae55", "#a3bb62", "#7f9f4c"].map((c) => new THREE.Color(c));
    const reedCols = ["#8f9a4c", "#a8a45a", "#768540"].map((c) => new THREE.Color(c));
    for (let z = -1.5; z <= rows + 1.5; z += 1.9 + deco() * 0.8) {
      const x = cols + 0.75 + deco() * 0.5;
      if (laneDistance(level, x, z) < 1.2) continue;
      const h = heightAt(x, z);
      const ry = deco() * 6.3;
      trunks.push({ x, y: h, z, ry, s: 1, sy: 1, color: bark });
      crowns.push({ x, y: h + 0.62, z, ry, s: 0.42 + deco() * 0.1, sy: 1, color: leafCols[Math.floor(deco() * leafCols.length)]! });
    }
    for (let z = -2; z <= rows + 2; z += 0.3) {
      if (deco() > 0.55) continue;
      const x = cols + 1.25 + deco() * 0.3;
      if (laneDistance(level, x, z) < 1) continue;
      for (let k = 0; k < 6; k++)
        reeds.push({ x: x + (deco() - 0.5) * 0.2, y: heightAt(x, z), z: z + (deco() - 0.5) * 0.2, ry: deco() * 6.3, s: 0.9 + deco() * 0.5, sy: 1, color: reedCols[Math.floor(deco() * reedCols.length)]! });
    }
    // A willow's crown: a dome whose skirt hangs to the ground (a cone opening downward under a cap).
    const crownGeo = new THREE.LatheGeometry(
      [[0, 0.32], [0.45, 0.24], [0.78, 0.02], [0.92, -0.35], [0.98, -0.75], [0.9, -1.0]].map(([x, y]) => new THREE.Vector2(x!, y!)),
      12,
    );
    for (const m of [
      instanced(new THREE.CylinderGeometry(0.035, 0.05, 0.7, 6).translate(0, 0.35, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), trunks, true),
      instanced(crownGeo, new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true, side: THREE.DoubleSide }), crowns, true),
      // Plan item 469: each reed a tuft of three blades leaning apart, at varied heights (single upright cones of one
      // height read as a bed of nails from the field camera).
      instanced(reedTuft(), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), reeds),
    ])
      if (m) group.add(m);
  }
  // Outside the field and its hedge, clear of the lane and the water: where a biome's set dressing may stand.
  const outside = (x: number, z: number, m = 0.7) =>
    !(x > -m && x < cols + m && z > -m && z < rows + m) && laneDistance(level, x, z) > 1.1 && !nearWater(x, z, 0.35);
  if (act === 1) {
    // Highmoor: open moor round the field, heather and gorse in clumps and granite tors on the skyline.
    biome = "highmoor";
    const heather: Inst[] = [];
    const gorse: Inst[] = [];
    const tors: Inst[] = [];
    const heathCols = ["#8a5a9a", "#9b6fb8", "#7a4f88"].map((c) => new THREE.Color(c));
    const gorseCol = new THREE.Color("#d9b02e");
    const granite = ["#8e8a82", "#a09a90", "#7c786f"].map((c) => new THREE.Color(c));
    // Plan item 262: in clumps of one plant and one colour (single bushes strewn evenly read as purple confetti).
    for (let i = 0; i < 75; i++) {
      const cx = -4 + deco() * (cols + 8);
      const cz = -4 + deco() * (rows + 8);
      const isHeather = deco() < 0.78;
      const col = heathCols[Math.floor(deco() * 3)]!;
      const n = 4 + Math.floor(deco() * 4);
      for (let k = 0; k < n; k++) {
        const x = cx + (deco() - 0.5) * 0.5;
        const z = cz + (deco() - 0.5) * 0.5;
        if (!outside(x, z)) continue;
        const y = heightAt(x, z);
        if (isHeather) heather.push({ x, y: y + 0.02, z, ry: deco() * 6.3, s: 0.11 + deco() * 0.08, sy: 0.55, color: col });
        else gorse.push({ x, y: y + 0.05, z, ry: deco() * 6.3, s: 0.12 + deco() * 0.06, sy: 0.8, color: gorseCol });
      }
    }
    // A few tors: stacked slabs of granite out beyond the hedge.
    for (let t = 0; t < 4; t++) {
      const side = t % 4;
      const x = side === 0 ? -2.8 - deco() : side === 1 ? cols + 2.4 + deco() : deco() * cols;
      const z = side === 2 ? -2.6 - deco() : side === 3 ? rows + 2.4 + deco() : deco() * rows;
      if (!outside(x, z, 1.5)) continue;
      const y = heightAt(x, z);
      for (let k = 0; k < 3; k++)
        tors.push({ x: x + (deco() - 0.5) * 0.3, y: y + 0.12 + k * 0.2, z: z + (deco() - 0.5) * 0.3, ry: deco() * 6.3, s: 0.32 - k * 0.07, sy: 0.55, color: granite[Math.floor(deco() * 3)]! });
    }
    for (const m of [
      instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), heather),
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), gorse),
      instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), tors, true),
    ])
      if (m) group.add(m);
  }
  if (act === 5) {
    // Shingle Bay: the sea in close to the west, behind a shingle beach with wooden groynes running into it.
    biome = "shingle";
    const pebbles: Inst[] = [];
    const posts: Inst[] = [];
    const shingle = ["#c9bfae", "#b2a794", "#d3cab8", "#c9bfae"].map((c) => new THREE.Color(c));
    const timber = new THREE.Color("#6e5a44");
    // (on the west, where the camera looks: the field's south edge sits under the HUD)
    for (let z = -3; z <= rows + 3; z += 0.16)
      for (let x = -1.8; x <= -0.75; x += 0.16) {
        const jx = x + (deco() - 0.5) * 0.12;
        const jz = z + (deco() - 0.5) * 0.12;
        if (laneDistance(level, jx, jz) < 0.9) continue;
        pebbles.push({ x: jx, y: heightAt(jx, jz) + 0.005, z: jz, ry: deco() * 6.3, s: 0.04 + deco() * 0.035, sy: 0.55, color: shingle[Math.floor(deco() * 4)]! });
      }
    for (let z = -1.5; z <= rows + 1.5; z += 2.6) {
      if (laneDistance(level, -1.2, z) < 1.2) continue;
      for (let k = 0; k < 7; k++) {
        const x = -0.95 - k * 0.28;
        posts.push({ x, y: Math.max(-0.1, heightAt(x, z)), z, ry: 0, s: 1, sy: 1, color: timber });
      }
    }
    for (const m of [
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), pebbles),
      instanced(new THREE.CylinderGeometry(0.035, 0.04, 0.32, 6).translate(0, 0.12, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), posts, true),
    ])
      if (m) group.add(m);
  }
  if (act === 4) {
    // Oakvale: the field in a clearing, old oaks round it with bluebells carpeting the ground beneath them.
    biome = "oakvale";
    const trunks: Inst[] = [];
    const crowns: Inst[] = [];
    const bells: Inst[] = [];
    const bark = new THREE.Color("#5e4a36");
    const leaf = ["#4f7f37", "#5e8f41", "#3f6e33", "#6a9a48"].map((c) => new THREE.Color(c));
    const blue = ["#7f8cf0", "#9aa4ff", "#6c78d8"].map((c) => new THREE.Color(c));
    for (let i = 0; i < 60; i++) {
      const x = -4 + deco() * (cols + 8);
      const z = -4 + deco() * (rows + 8);
      if (!outside(x, z, 1.4)) continue;
      const y = heightAt(x, z);
      const k = 0.85 + deco() * 0.5;
      trunks.push({ x, y, z, ry: deco() * 6.3, s: k, sy: 1, color: bark });
      for (let c = 0; c < 3; c++)
        crowns.push({ x: x + (deco() - 0.5) * 0.5 * k, y: y + 0.95 * k + deco() * 0.25, z: z + (deco() - 0.5) * 0.5 * k, ry: deco() * 6.3, s: (0.38 + deco() * 0.16) * k, sy: 0.85, color: leaf[Math.floor(deco() * 4)]! });
      for (let b = 0; b < 14; b++) {
        const bx = x + (deco() - 0.5) * 1.6;
        const bz = z + (deco() - 0.5) * 1.6;
        if (!outside(bx, bz)) continue;
        bells.push({ x: bx, y: heightAt(bx, bz) + 0.02, z: bz, ry: 0, s: 0.03 + deco() * 0.015, sy: 1, color: blue[Math.floor(deco() * 3)]! });
      }
    }
    for (const m of [
      instanced(new THREE.CylinderGeometry(0.07, 0.11, 0.95, 7).translate(0, 0.47, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), trunks, true),
      instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), crowns, true),
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true }), bells),
    ])
      if (m) group.add(m);
  }
  if (act === 6) {
    // The Rift: the land split by the falling-out. A dark fissure zig-zags across the country beyond the hedge, the
    // ground beside it cracked into dry plates, and a few stumps of felled trees.
    biome = "rift";
    const plates: Inst[] = [];
    const crack: Inst[] = [];
    const stumps: Inst[] = [];
    const dry = ["#8a6f4e", "#9a7d58", "#7a6146"].map((c) => new THREE.Color(c));
    const dark = new THREE.Color("#0c0806");
    const wood = new THREE.Color("#6a543c");
    // The fissure: a zig-zag along the field's far (north) side and down its east side.
    const pts: Array<[number, number]> = [];
    for (let x = -3.5; x <= cols + 2.2; x += 0.5) pts.push([x, -1.6 - Math.abs(Math.sin(x * 1.3)) * 0.8]);
    for (let z = -1.2; z <= rows + 3; z += 0.5) pts.push([cols + 1.9 + Math.abs(Math.sin(z * 1.1)) * 0.7, z]);
    for (const [x, z] of pts) {
      if (laneDistance(level, x, z) < 1.1) continue;
      crack.push({ x, y: heightAt(x, z) + 0.012, z, ry: deco() * 6.3, s: 0.36 + deco() * 0.12, sy: 0.04, color: dark });
      for (let k = 0; k < 4; k++) {
        const px = x + (deco() - 0.5) * 1.4;
        const pz = z + (deco() - 0.5) * 1.4;
        if (!outside(px, pz)) continue;
        plates.push({ x: px, y: heightAt(px, pz) + 0.01, z: pz, ry: deco() * 6.3, s: 0.16 + deco() * 0.08, sy: 0.08, color: dry[Math.floor(deco() * 3)]! });
      }
    }
    for (let i = 0; i < 12; i++) {
      const x = -3.5 + deco() * (cols + 7);
      const z = -3.5 + deco() * (rows + 7);
      if (!outside(x, z, 1.2)) continue;
      stumps.push({ x, y: heightAt(x, z), z, ry: deco() * 6.3, s: 1, sy: 0.7 + deco() * 0.6, color: wood });
    }
    for (const m of [
      instanced(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), plates),
      instanced(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshBasicMaterial({ color: "#ffffff" }), crack),
      instanced(new THREE.CylinderGeometry(0.06, 0.08, 0.16, 7).translate(0, 0.08, 0), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), stumps, true),
    ])
      if (m) group.add(m);
  }
  if (act === 7) {
    // The Ballot: polling day. Bunting strung on poles round the field's edge, a poppy-and-cornflower verge.
    biome = "ballot";
    const poles: Inst[] = [];
    const flags: Inst[] = [];
    const blooms: Inst[] = [];
    const pole = new THREE.Color("#6e5a44");
    const flagCols = ["#e8433a", "#f4ede1", "#3f6fb5", "#f2c94c"].map((c) => new THREE.Color(c));
    const bloomCols = ["#e8433a", "#6f8ff0"].map((c) => new THREE.Color(c));
    const ring: Array<[number, number]> = [];
    for (let x = -1; x <= cols + 1; x += 1.6) ring.push([x, -1.1]);
    for (let z = -1; z <= rows + 1; z += 1.6) ring.push([cols + 1.1, z], [-1.1, z]);
    for (const [x, z] of ring) {
      if (laneDistance(level, x, z) < 1) continue;
      poles.push({ x, y: heightAt(x, z), z, ry: 0, s: 1, sy: 1, color: pole });
      for (let k = 0; k < 4; k++) {
        const along = z === -1.1 ? [x + 0.32 * (k + 0.5), z] : [x, z + 0.32 * (k + 0.5)];
        flags.push({ x: along[0]!, y: heightAt(x, z) + 0.5 - Math.sin(((k + 0.5) / 4) * Math.PI) * 0.06, z: along[1]!, ry: z === -1.1 ? 0 : Math.PI / 2, s: 1, sy: 1, color: flagCols[k % 4]! });
      }
    }
    for (let i = 0; i < 300; i++) {
      const x = -4 + deco() * (cols + 8);
      const z = -4 + deco() * (rows + 8);
      if (!outside(x, z)) continue;
      blooms.push({ x, y: heightAt(x, z) + 0.05, z, ry: 0, s: 0.03, sy: 1, color: bloomCols[Math.floor(deco() * 2)]! });
    }
    for (const m of [
      instanced(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 5).translate(0, 0.28, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 }), poles, true),
      instanced(new THREE.ConeGeometry(0.06, 0.12, 3).rotateX(Math.PI).translate(0, -0.06, 0), new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), flags),
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.7 }), blooms),
    ])
      if (m) group.add(m);
  }
  if (act === 7 || act === 8) addAdverts(group, level, cols, rows, heightAt);
  if (act === 8) {
    // The Merger: the corporations moving in. Grey glass office blocks on the skyline, and a chain-link fence of
    // grey posts where the hedge used to run thin.
    biome = "merger";
    const blocks: Inst[] = [];
    const posts: Inst[] = [];
    const glass = ["#8a96a2", "#9fabb6", "#76828e"].map((c) => new THREE.Color(c));
    const steel = new THREE.Color("#9a9a96");
    for (let i = 0; i < 9; i++) {
      const x = -2.5 + (i / 8) * (cols + 5) + (deco() - 0.5) * 0.6;
      const z = -3.2 - deco() * 0.9;
      if (laneDistance(level, x, z) < 1.4) continue;
      blocks.push({ x, y: heightAt(x, z), z, ry: (deco() - 0.5) * 0.2, s: 0.55 + deco() * 0.25, sy: 1.4 + deco() * 1.8, color: glass[Math.floor(deco() * 3)]! });
    }
    for (let x = -1; x <= cols + 1; x += 0.5) {
      const z = -1.05;
      if (laneDistance(level, x, z) < 0.9) continue;
      posts.push({ x, y: heightAt(x, z), z, ry: 0, s: 1, sy: 1, color: steel });
    }
    for (const m of [
      instanced(new THREE.BoxGeometry(1, 1, 0.7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.5 }), blocks, true),
      instanced(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 4).translate(0, 0.17, 0), new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.6 }), posts),
    ])
      if (m) group.add(m);
  }
  if (act === 9) {
    // Kingsmarket: market night. Striped stalls ring the field with their lanterns lit.
    biome = "kingsmarket";
    const stalls: Inst[] = [];
    const roofs: Inst[] = [];
    const lamps: Inst[] = [];
    const wood = new THREE.Color("#6a543c");
    const roofCols = ["#c4433a", "#3f6fb5", "#d9a23a", "#5f8a5a"].map((c) => new THREE.Color(c));
    const lamp = new THREE.Color("#ffd27a");
    for (let i = 0; i < 26; i++) {
      const side = i % 3;
      const x = side === 0 ? -1.7 - deco() * 0.6 : side === 1 ? cols + 1.7 + deco() * 0.6 : -1 + deco() * (cols + 2);
      const z = side === 2 ? -1.8 - deco() * 0.6 : -1 + deco() * (rows + 2);
      if (!outside(x, z, 1.2)) continue;
      const y = heightAt(x, z);
      const ry = deco() * 6.3;
      stalls.push({ x, y, z, ry, s: 1, sy: 1, color: wood });
      roofs.push({ x, y: y + 0.36, z, ry, s: 1, sy: 1, color: roofCols[Math.floor(deco() * 4)]! });
      lamps.push({ x, y: y + 0.3, z, ry: 0, s: 0.035, sy: 1, color: lamp });
    }
    for (const m of [
      instanced(new THREE.BoxGeometry(0.4, 0.3, 0.26).translate(0, 0.15, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 }), stalls, true),
      instanced(new THREE.ConeGeometry(0.33, 0.14, 4).rotateY(Math.PI / 4).translate(0, 0.07, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), roofs, true),
      instanced(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial(), lamps),
    ])
      if (m) group.add(m);
  }
  group.userData.biome = biome;

  // Scenery out beyond the field.
  const leaves = (SCENERY_LEAVES[act] ?? [light.grass[1], "#4f7f37", "#5e8f41", "#6ea04c"]).slice();
  const treeKind = act === 6 ? "dead" : act === 1 || act === 4 ? "pine" : "oak";
  const nDecor = SCENERY_COUNT[act] ?? 70;
  let marginProps = 0;
  const treeShare = SCENERY_TREES[act] ?? 0.7;
  for (let i = 0; i < nDecor; i++) {
    const x = -MARGIN + rand() * W;
    const y = -MARGIN + rand() * H;
    if (x > -0.6 && x < cols + 0.6 && y > -0.6 && y < rows + 0.6) continue;
    if (laneDistance(level, x, y) < 1.1) continue;
    const h = heightAt(x, y);
    if (h < -0.05 || nearWater(x, y, 0.4)) continue;
    const tree = rand() < treeShare;
    const o = tree ? buildTree(rand() < 0.25 ? "pine" : treeKind, rand, leaves) : buildRock(rand);
    // Plan item 429: a salt marsh has no boulders (its low-poly rocks read as rubble on the shore); the rock is
    // still built so the shared random stream, and everything placed after it, doesn't move.
    if (!tree && act === 2) continue;
    o.position.set(x, h, y);
    group.add(o);
    marginProps++;
  }
  // Plan item 419: the country's own growth beyond the hedge, in its three colours (Saltmarsh's sea lavender and
  // samphire on sandy hummocks, Highmoor's heather and bracken, ...): low clumps in one instanced draw call, on the
  // decoration seed so the scenery already placed doesn't move.
  {
    const pal = COUNTRY[Math.max(0, Math.min(COUNTRY.length - 1, act))]!.map((c) => new THREE.Color(c));
    const clumps: Inst[] = [];
    for (let i = 0; i < 160 && clumps.length < 90; i++) {
      const x = -MARGIN + deco() * W;
      const y = -MARGIN + deco() * H;
      const out = Math.max(0, -x, x - cols, -y, y - rows);
      if (out < 0.9 || out > 7) continue;
      if (laneDistance(level, x, y) < 0.9) continue;
      const h = heightAt(x, y);
      if (h < -0.05 || nearWater(x, y, 0.35)) continue;
      // Plan item 437: low tufts a shade deeper than the ground they grow on (at 0.1-0.26 wide, 0.3+ tall and the
      // ground's own colour, they read as pale stones or blobs on the margin).
      const s = 0.07 + deco() * 0.09;
      const color = pal[Math.floor(deco() * 3)]!.clone().multiplyScalar(0.7 + deco() * 0.14);
      clumps.push({ x, y: h - s * 0.05, z: y, ry: deco() * 6.3, s: s * 1.15, sy: 0.24 + deco() * 0.1, color });
    }
    // Plan item 429: smooth low mounds of growth (24 segments round), not faceted lumps that read as rocks.
    const m = instanced(new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), matte("#ffffff"), clumps, true);
    if (m) group.add(m);
    marginProps += clumps.length;
    // Plan item 429: marram grass on Saltmarsh's dunes: tufts of thin pale blades along the shore band (one instanced
    // call, its own random stream so nothing placed before it moves).
    if (act === 2) {
      const mr = rng(level.id * 7919 + 11);
      const blades: Inst[] = [];
      const straw = [new THREE.Color("#b9b47a"), new THREE.Color("#9fa86a"), new THREE.Color("#c8c08a")];
      for (let i = 0; i < 260 && blades.length < 420; i++) {
        const cx = -2.35 + mr() * 1.7;
        const cz = -MARGIN + 0.5 + mr() * (H - 1);
        if (laneDistance(level, cx, cz) < 1.1 || nearWater(cx, cz, 0.3)) continue;
        for (let k = 0; k < 4; k++) {
          const x = cx + (mr() - 0.5) * 0.12;
          const z = cz + (mr() - 0.5) * 0.12;
          blades.push({ x, y: heightAt(x, z), z, ry: mr() * 6.3, s: 0.012, sy: 14 + mr() * 9, color: straw[Math.floor(mr() * 3)]! });
        }
      }
      const bm = instanced(new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), matte("#ffffff"), blades);
      if (bm) group.add(bm);
      marginProps += Math.round(blades.length / 4);
    }
    group.userData.margin = { land: marginLand, plain: marginPlain, props: marginProps };
  }
  // Hedgerows along the field's edge (the game's namesake), broken where the lanes run out.
  // (Instanced: hundreds of bushes in two draw calls instead of one each.)
  const hedgeCols = ["#3f6e33", "#4a7a3a", "#355e2c"].map((c) => new THREE.Color(c));
  const bushes: Inst[] = [];
  const blooms: Inst[] = [];
  const bloomCol = new THREE.Color(mood.blossom);
  // Slow wobble along the ring so hedges swell, thin out and open into gaps (differs per field).
  const ph1 = rand() * 6.3;
  const ph2 = rand() * 6.3;
  const hedgeAt = (x: number, y: number) => {
    if (laneDistance(level, x, y) < 0.85) return;
    const wob = Math.sin((x + y) * 1.7 + ph1) * 0.6 + Math.sin((x - y) * 0.9 + ph2) * 0.4;
    if (wob < -0.72) return; // a gap in the hedge
    const r = (0.13 + rand() * 0.05) * (0.8 + 0.3 * (wob + 1) * 0.5 + (wob > 0.7 ? 0.25 : 0));
    const color = hedgeCols[Math.floor(rand() * 3)]!;
    bushes.push({ x, y: heightAt(x, y) + r * 0.8, z: y, ry: deco() * 6.3, s: r, sy: 0.85 + rand() * 0.3, color });
    if (rand() < 0.15) blooms.push({ x: x + (rand() - 0.5) * 0.1, y: heightAt(x, y) + r * 1.6, z: y + (rand() - 0.5) * 0.1, ry: 0, s: 0.03, sy: 1, color: bloomCol });
  };
  const border = BORDER_OF_ACT[Math.max(0, Math.min(9, act))]!;
  if (border === "hedge" || border === "dark-hedge") {
    if (border === "dark-hedge") hedgeCols.forEach((c) => c.multiplyScalar(0.7));
    for (let c = -0.9; c <= cols + 0.9; c += 0.22)
      for (const r of [-0.62, -0.42, rows + 0.42, rows + 0.62]) hedgeAt(c + (rand() - 0.5) * 0.08, r);
    for (let r = -0.4; r <= rows + 0.4; r += 0.22)
      for (const c of [-0.62, -0.42, cols + 0.42, cols + 0.62]) hedgeAt(c, r + (rand() - 0.5) * 0.08);
  } else {
    for (const m of buildBorder(border, level, cols, rows, heightAt, rand, tuftCols)) group.add(m);
  }
  for (const m of [
    instanced(new THREE.IcosahedronGeometry(1, 1), matte("#ffffff"), bushes, true),
    instanced(new THREE.IcosahedronGeometry(1, 0), matte("#ffffff", 0.6), blooms),
  ])
    if (m) group.add(m);

  // Each act's landmarks along the far horizon (behind the field, where the camera looks).
  const night = act === 9 || hasTwist(level, "night");
  const spin: THREE.Object3D[] = [];
  const back = (x: number, z: number, o: THREE.Object3D, face = 0) => {
    const h = Math.max(0, heightAt(x, z));
    o.position.set(x, h, z);
    o.rotation.y = face;
    o.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    group.add(o);
  };
  // Plan item 201: the far row's houses, which the renderer settles wholly into the frame or out of it (a wide frame's
  // top edge sliced them through the roofs).
  const far: THREE.Object3D[] = [];
  group.userData.far = far;
  const across = (n: number, z0: number, z1: number, make: (i: number) => THREE.Object3D, settle = false) => {
    for (let i = 0; i < n; i++) {
      const x = -3 + ((i + 0.5) / n) * (cols + 6) + (rand() - 0.5) * 1.2;
      const z = z0 + rand() * (z1 - z0);
      if (laneDistance(level, x, z) < 1.5) continue;
      const o = make(i);
      back(x, z, o, (rand() - 0.5) * 0.6);
      if (settle) {
        o.userData.home = z;
        // How near the field it may come: the far side's reserved band (verge.ts), or behind act 9's wall.
        o.userData.near = act === 9 ? -3 : -1.8;
        far.push(o);
      }
    }
  };
  switch (act) {
    case 0:
    case 1: {
      const w = buildWindmill();
      back(cols + 1.8, -2.4, w, -0.4);
      spin.push(w.userData.spin as THREE.Object3D);
      across(3, -3.2, -2.2, () => buildHouse(rand), true);
      break;
    }
    case 2:
    case 5: {
      back(act === 5 ? cols + 2 : -2.2, -2.6, buildLighthouse());
      across(4, -3.8, -2.4, () => buildBoat(rand));
      across(3, -3, -2.2, () => buildHouse(rand), true);
      break;
    }
    case 3:
    case 4:
      across(5, -3.2, -2.2, () => buildHouse(rand, night), true);
      break;
    case 6:
      across(3, -3.6, -2.4, () => buildCrane());
      break;
    case 7:
      across(7, -3.2, -2.2, () => buildHouse(rand, night), true);
      break;
    case 8:
      across(6, -4.2, -2.6, () => buildOffice(rand, true), true);
      break;
    case 9:
      back(cols / 2, -2.2, buildWall(cols + 6));
      across(3, -2.9, -2.6, () => buildTowerKeep());
      across(5, -4, -3.2, () => buildHouse(rand, true), true);
      break;
  }
  group.userData.spin = spin;

  // The corporate gate at each spawn (its sign board is turned to the camera by the renderer).
  const gateSigns: THREE.Object3D[] = [];
  group.userData.gateSigns = gateSigns;
  const depots: THREE.Object3D[] = [];
  group.userData.depots = depots;
  const gateAt = (path: Level["path"]) => {
    const [c, r] = path[0]!;
    const { dx, dy } = gateOut(level, path);
    return { x: c + 0.5 + dx * 1.1, z: r + 0.5 + dy * 1.1 };
  };
  const label = level.id >= 81 ? "HOLLOWCANDOR" : level.id >= 41 && level.id <= 60 ? "CANDOR" : "HOLLOWELL";
  for (const path of [level.path, level.path2].filter(Boolean) as Array<Level["path"]>) {
    const [c, r] = path[0]!;
    const { dx, dy } = gateOut(level, path);
    const gate = buildGate(label);
    gate.position.set(c + 0.5 + dx * 1.1, heightAt(c + 0.5 + dx * 1.1, r + 0.5 + dy * 1.1), r + 0.5 + dy * 1.1);
    gate.rotation.y = dx !== 0 ? 0 : Math.PI / 2;
    group.add(gate);
    const sign = gate.userData.sign as THREE.Object3D;
    // Plan item 103: a lane that starts on the field's own edge column stands its gate on the plots; the renderer
    // keeps such a board off a phone's small field (it grew over the next column) and names the town on the plate.
    sign.userData.inField = gate.position.x > 0 && gate.position.x < level.cols && gate.position.z > 0 && gate.position.z < level.rows;
    sign.userData.town = label;
    gateSigns.push(sign);
    // Plan item 157: Hollowell's depot beside the gate, set back off the field's edge.
    // Plan item 179: its door turned to the camera (the camera looks north, so the fascia, shutter and bay read) and
    // its spot left to the renderer, which knows the framing: these are the spots it may take, nearest the gate first,
    // on the verge just outside the field's west, east and north edges (the south verge stands over the plots on
    // screen), none on a gate.
    const depot = buildDepot();
    // Plan item 179: big enough that the shed itself (not only its bay) reads, about 90 px wide at D.
    // Plan item 584: twice that footprint (0.8 -> 1.13), so Hollowell's building outweighs the farm's sheds.
    depot.scale.setScalar(DEPOT_3D_SCALE);
    depot.userData.baseScale = DEPOT_3D_SCALE;
    depot.rotation.y = -Math.PI / 2;
    const gx = gate.position.x, gz = gate.position.z;
    const spots: Array<{ x: number; z: number; near?: number }> = [];
    // Plan item 391: and hard by the field's west and east edges (0.75 out, its flank on the verge's first strip), for
    // a frame that crops the verge (at D level 1's east depot stood a fifth past the canvas's edge); a cell dearer.
    for (let z = 0.5; z < level.rows; z += 1) spots.push({ x: -1.25, z }, { x: level.cols + 1.25, z }, { x: -1.0, z, near: 1 }, { x: level.cols + 1.0, z, near: 1 }, { x: -0.75, z, near: 1.5 }, { x: level.cols + 0.75, z, near: 1.5 });
    for (let x = -0.5; x <= level.cols + 0.5; x += 1) spots.push({ x, z: -1.9 });
    // Beside the gate or the lane's first six cells, where the round queues (further off, it reads as another
    // lane's), and off every gate.
    const queue: Array<{ x: number; z: number }> = [{ x: gx, z: gz }];
    for (let i = 1, n = 0; i < path.length && n < 6; i++) {
      const [ac, ar] = path[i - 1]!;
      const [bc, br] = path[i]!;
      const steps = Math.max(Math.abs(bc - ac), Math.abs(br - ar));
      for (let k = 0; k < steps && n < 6; k++, n++) queue.push({ x: ac + 0.5 + ((bc - ac) * k) / steps, z: ar + 0.5 + ((br - ar) * k) / steps });
    }
    // The gate itself counts first: a spot by the queue's far end costs a cell more than one by the gate.
    const dist = (sp: { x: number; z: number }) => Math.min(...queue.map((q, i) => Math.hypot(sp.x - q.x, sp.z - q.z) + (i ? 1 : 0)));
    const near = spots
      .filter((sp) => dist(sp) <= 4.6)
      .filter((sp) => [level.path, level.path2].every((p) => !p || Math.hypot(sp.x - gateAt(p).x, sp.z - gateAt(p).z) > 1.3))
      .sort((a, b) => dist(a) + (a.near ?? 0) - dist(b) - (b.near ?? 0));
    depot.userData.spots = near.map((sp) => ({ x: sp.x, z: sp.z, y: heightAt(sp.x, sp.z), d: dist(sp) + (sp.near ?? 0) }));
    const first = near[0] ?? { x: -1.1, z: 0.5 };
    depot.position.set(first.x, heightAt(first.x, first.z), first.z);
    depot.userData.lane = depots.length;
    group.add(depot);
    depots.push(depot);
  }

  // The farmhouse at the end of the lane.
  const [ec, er] = level.path[level.path.length - 1]!;
  const farmhouse = buildFarmhouse();
  // Plan item 346: one scale: the house a storey and a roof over the farm's people (it was 0.83 units, under a
  // farmer's 1.08 at FOLK_3D_SCALE: a doll's house beside them).
  farmhouse.scale.setScalar(FARMHOUSE_3D_SCALE);
  farmhouse.position.set(ec + 0.5, heightAt(ec + 0.5, er + 0.5), er + 0.5);
  const [pc, pr] = level.path[level.path.length - 2]!;
  farmhouse.rotation.y = Math.atan2(pc - ec, pr - er);
  group.add(farmhouse);

  // Lanterns along the lane at night (Kingsmarket, and any night twist).
  // Each lantern's flame flickers (its own material, so no other glow in the scene flickers with it).
  const lamps: THREE.Vector3[] = [];
  const flame = new THREE.MeshStandardMaterial({ color: "#ffb85a", emissive: "#ffb85a", emissiveIntensity: 4, roughness: 0.5 });
  const dress = twistDressing(level, night);
  if (dress.lanterns.length) {
    // A crook post on the verge with the lantern hung over the lane's edge.
    const postGeo = new THREE.CylinderGeometry(0.014, 0.018, 0.42, 6);
    const armGeo = new THREE.BoxGeometry(0.11, 0.014, 0.014);
    const capGeo = new THREE.ConeGeometry(0.04, 0.035, 4);
    const paneGeo = new THREE.BoxGeometry(0.045, 0.06, 0.045);
    const ironMat = matte("#2b2320");
    for (const l of dress.lanterns) {
      const h = heightAt(l.x, l.y);
      const g = new THREE.Group();
      const post = new THREE.Mesh(postGeo, ironMat);
      post.position.set(0, 0.21, 0);
      post.castShadow = true;
      const arm = new THREE.Mesh(armGeo, ironMat);
      arm.position.set(0.045, 0.41, 0);
      const pane = new THREE.Mesh(paneGeo, flame);
      pane.position.set(0.085, 0.36, 0);
      const cap = new THREE.Mesh(capGeo, ironMat);
      cap.position.set(0.085, 0.405, 0);
      cap.rotation.y = Math.PI / 4;
      g.add(post, arm, pane, cap);
      // The arm reaches back over the lane: towards the centre line from the verge.
      // Local +x points from the verge to the lane's centre line, -normal = (-side sin a, side cos a).
      const tx = -l.side * Math.sin(l.angle);
      const tz = l.side * Math.cos(l.angle);
      g.rotation.y = -Math.atan2(tz, tx);
      g.position.set(l.x, h, l.y);
      group.add(g);
      lamps.push(new THREE.Vector3(l.x + tx * 0.085, h + 0.36, l.y + tz * 0.085));
    }
  }
  // Crowd: the crowd's vans parked on the verge by the gate, knots of people with placards down the lane.
  if (dress.vans.length || dress.people.length) {
    const vanCols = ["#e8742c", "#f2efe6", "#c9512b"];
    const bodyGeo = new THREE.BoxGeometry(0.42, 0.2, 0.22);
    const cabGeo = new THREE.BoxGeometry(0.13, 0.15, 0.21);
    const glassGeo = new THREE.BoxGeometry(0.02, 0.07, 0.18);
    const wheelGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.23, 8).rotateX(Math.PI / 2);
    const glassMat = matte("#2f3d4a", 0.3);
    const tyreMat = matte("#1d1b1a");
    for (const [i, v] of dress.vans.entries()) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, matte(vanCols[i % vanCols.length]!));
      body.position.set(-0.04, 0.15, 0);
      body.castShadow = true;
      const cab = new THREE.Mesh(cabGeo, matte(vanCols[i % vanCols.length]!));
      cab.position.set(0.23, 0.12, 0);
      cab.castShadow = true;
      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.set(0.3, 0.15, 0);
      g.add(body, cab, glass);
      for (const wx of [-0.16, 0.2]) {
        const w = new THREE.Mesh(wheelGeo, tyreMat);
        w.position.set(wx, 0.04, 0);
        g.add(w);
      }
      g.rotation.y = -v.angle;
      g.position.set(v.x, heightAt(v.x, v.y), v.y);
      group.add(g);
    }
    const coatCols = ["#4a5a7a", "#7a4a3a", "#3e5a44", "#6a5a8a", "#8a6a3a"];
    const bodyP = new THREE.CapsuleGeometry(0.035, 0.08, 3, 6);
    const headP = new THREE.SphereGeometry(0.028, 8, 6);
    const signGeo = new THREE.BoxGeometry(0.1, 0.06, 0.008);
    const stickGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4);
    const skin = matte("#e0b48c");
    const board = matte("#f4ecd8");
    for (const [k, p] of dress.people.entries()) {
      for (let j = 0; j < 4; j++) {
        // Spread along the verge, a step back from the lane's edge.
        const along = (j - 1.5) * 0.2;
        const back = 0.1 + (j % 2) * 0.1;
        // Outward normal (away from the lane) is (side sin a, -side cos a).
        const nx = p.side * Math.sin(p.angle);
        const ny = -p.side * Math.cos(p.angle);
        const x = p.x + Math.cos(p.angle) * along + nx * back;
        const z = p.y + Math.sin(p.angle) * along + ny * back;
        const h = heightAt(x, z);
        const g = new THREE.Group();
        const b = new THREE.Mesh(bodyP, matte(coatCols[(k * 4 + j) % coatCols.length]!));
        b.position.y = 0.075;
        b.castShadow = true;
        const head = new THREE.Mesh(headP, skin);
        head.position.y = 0.17;
        g.add(b, head);
        if (j % 2 === 0) {
          const stick = new THREE.Mesh(stickGeo, matte("#6b4a2c"));
          stick.position.set(0.045, 0.2, 0);
          const sign = new THREE.Mesh(signGeo, board);
          sign.position.set(0.045, 0.27, 0);
          g.add(stick, sign);
        }
        // Facing the lane.
        g.rotation.y = -Math.atan2(-ny, -nx);
        g.scale.setScalar(1.4);
        g.position.set(x, h, z);
        group.add(g);
      }
    }
  }

  // Cloud shadows: heavy on bright days, faint under overcast, none at night.
  cloudAmt.value = night ? 0 : hasTwist(level, "rain") || hasTwist(level, "fog") ? 0.1 : mood.cloud;
  const windy = hasTwist(level, "wind") ? 3 : 1;
  leanU.value = windy > 1 ? 1 : 0;
  const waterMat = water ? (water.material as THREE.MeshPhysicalMaterial) : null;
  // Plan item 330: the water's breathing colour, deeper and greener (the old pair, #3d7fa6 to #5aa3c4, read pale-blue).
  // Release 2026-11-15: a shade lighter and bluer (were #2b6578 and #3b8299): item 360's day key (less sky fill, a
  // lower sun) left the lit water ΔE 18 darker than the 2D pond (hedgerow-water.spec allows 15).
  // 2026-11-15 22:51: greener, toward the 2D pond's teal (#6da6b0): the sky's reflection on the clear coat adds blue,
  // and the lit water read (97-128, 142-165, 175-201), ΔE 16-17 off the 2D pond on CI.
  // 2026-11-17 (item 469): a step lighter again (were #3a8a92 and #4ea4aa): the pond's middle read L 49-56 against the
  // 2D pond's 65 (ΔE 15-17, at the spec's bound by ripple alone), and a critique saw the ponds as flat navy.
  // 2026-11-20 (lane A): a step bluer (were #4a989f and #5fb1b5): item 568 saturated the 2D field (1.55), which moved
  // the 2D pond to a bluer teal (49,124,141 median); the 3D median read 47,108,103, b under g, ΔE 15-19 on CI.
  const dry = hasTwist(level, "drought");
  const waterBase = new THREE.Color(dry ? "#4f7462" : "#4796ae");
  const waterLight = new THREE.Color(dry ? "#668870" : "#5cafc4");
  const update = (t: number, dt: number) => {
    timeU.value = t * windy;
    cloudOff.value.x -= dt * 0.006 * windy;
    cloudOff.value.y -= dt * 0.0025 * windy;
    if (night) flame.emissiveIntensity = 3.4 + Math.sin(t * 9) * 0.4 + Math.sin(t * 23) * 0.25;
    if (water && waterMat) {
      waterMat.opacity = 0.9 + Math.sin(t * 1.5) * 0.02;
      waterMat.color.copy(waterBase).lerp(waterLight, 0.25 + Math.sin(t * 0.7) * 0.15);
      waterMat.normalMap!.offset.set(t * 0.03, t * 0.017);
      waterMat.clearcoatNormalMap!.offset.set(-t * 0.021, t * 0.026);
      water.position.y = -0.09 + Math.sin(t * 0.8) * 0.006;
    }
  };
  return { group, heightAt, farmhouse, water, lamps, update, bedTints, bedLooks: plotBedLooks };
}

/**
 * Plan item 224: Hollowell's adverts on the far verge of its own acts (the Ballot, the Merger): three boards facing
 * the camera, each a different face, their textures drawn by the 2D field's billboard painter (theme.ts).
 */
function addAdverts(group: THREE.Group, level: Level, cols: number, rows: number, heightAt: (x: number, z: number) => number): void {
  if (typeof document === "undefined") return;
  const W = 300;
  const H = 150;
  let k = 0;
  // On the side verges (the far verge sits past the camera's top edge), turned a little towards the camera.
  const spots: Array<[number, number, number]> = [
    [-1.8, rows * 0.45, 0.5],
    [cols + 1.8, rows * 0.3, -0.5],
    [-1.8, rows * 0.8, 0.5],
    [cols + 1.8, rows * 0.65, -0.5],
  ];
  for (const [x, z, ry] of spots) {
    if (k >= 3) break;
    if (laneDistance(level, x, z) < 1.3) continue;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const pick = (k++ + 0.5) / 4;
    // Bea's crayon on the first board of a level you've won.
    crayonNextBillboard(k === 1 && isWonLevel(level.id));
    drawDecor(ctx, "billboard", W / 2, H - 2, 120, () => pick);
    crayonNextBillboard(false);
    // the drawn panel's extent on the texture (the plane is wider and taller than what's painted on it)
    let [ix0, iy0, ix1, iy1] = [W, H, 0, 0];
    const px = ctx.getImageData(0, 0, W, H).data;
    for (let yy = 0; yy < H; yy += 2)
      for (let xx = 0; xx < W; xx += 2)
        if (px[(yy * W + xx) * 4 + 3]! > 100) [ix0, iy0, ix1, iy1] = [Math.min(ix0, xx), Math.min(iy0, yy), Math.max(ix1, xx), Math.max(iy1, yy)];
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 1.0).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.4, roughness: 0.55, side: THREE.DoubleSide }),
    );
    board.position.set(x, heightAt(x, z), z);
    board.rotation.y = ry;
    board.name = "advert";
    board.userData.advert = pick;
    // the renderer settles it wholly into the fitted view (index.ts settleFar): in toward the field, no nearer than
    // `inner`, or hidden
    board.userData.home = x;
    // the panel's corners in the plane's own units (2 wide, 1 tall, its foot at y 0)
    board.userData.panel = ix1 > ix0 ? [-1 + (2 * ix0) / W, 1 - iy1 / H, -1 + (2 * ix1) / W, 1 - iy0 / H] : [-1, 0, 1, 1];
    board.userData.inner = x < 0 ? -1.25 : cols + 1.25;
    ((group.userData.adverts ??= []) as THREE.Object3D[]).push(board);
    group.add(board);
  }
}

/** A wet region's outline as loops of corner points (cells' outer edges, chained, collinear points merged). */
export function wetLoops(wet: Set<string>): Array<Array<[number, number]>> {
  const next = new Map<string, [number, number]>();
  const add = (a: [number, number], b: [number, number]) => next.set(`${a[0]},${a[1]}`, b);
  for (const key of wet) {
    const [c, r] = key.split(",").map(Number) as [number, number];
    if (!wet.has(`${c},${r - 1}`)) add([c, r], [c + 1, r]);
    if (!wet.has(`${c + 1},${r}`)) add([c + 1, r], [c + 1, r + 1]);
    if (!wet.has(`${c},${r + 1}`)) add([c + 1, r + 1], [c, r + 1]);
    if (!wet.has(`${c - 1},${r}`)) add([c, r + 1], [c, r]);
  }
  const loops: Array<Array<[number, number]>> = [];
  const seen = new Set<string>();
  for (const k0 of next.keys()) {
    if (seen.has(k0)) continue;
    const loop: Array<[number, number]> = [];
    let k = k0;
    while (!seen.has(k) && next.has(k)) {
      seen.add(k);
      const p = k.split(",").map(Number) as [number, number];
      loop.push(p);
      const n = next.get(k)!;
      k = `${n[0]},${n[1]}`;
    }
    // Keep the corners only.
    const corners = loop.filter((p, i) => {
      const a = loop[(i + loop.length - 1) % loop.length]!;
      const b = loop[(i + 1) % loop.length]!;
      return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
    });
    if (corners.length >= 3) loops.push(corners);
  }
  return loops;
}

/** A loop with each corner rounded (radius up to `rad`, at most half each edge), sampled as points with outward normals. */
function filleted(loop: Array<[number, number]>, rad: number): Array<{ x: number; z: number; nx: number; nz: number }> {
  const pts: Array<[number, number]> = [];
  const n = loop.length;
  for (let i = 0; i < n; i++) {
    const v = loop[i]!;
    const a = loop[(i + n - 1) % n]!;
    const b = loop[(i + 1) % n]!;
    const la = Math.hypot(a[0] - v[0], a[1] - v[1]);
    const lb = Math.hypot(b[0] - v[0], b[1] - v[1]);
    const r = Math.min(rad, la / 2, lb / 2);
    const A: [number, number] = [v[0] + ((a[0] - v[0]) / la) * r, v[1] + ((a[1] - v[1]) / la) * r];
    const B: [number, number] = [v[0] + ((b[0] - v[0]) / lb) * r, v[1] + ((b[1] - v[1]) / lb) * r];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const u = 1 - t;
      pts.push([u * u * A[0] + 2 * u * t * v[0] + t * t * B[0], u * u * A[1] + 2 * u * t * v[1] + t * t * B[1]]);
    }
  }
  // Outward normals: the loops run clockwise on screen (x right, z down), so outward is (dz, -dx) of the direction.
  return pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length]!;
    const b = pts[(i + 1) % pts.length]!;
    let dx = b[0] - a[0];
    let dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    return { x: p[0], z: p[1], nx: dz, nz: -dx };
  });
}

/**
 * Plan item 346: the banks round a level's ponds and river: a sloped ring of wet mud, earth and grass along each wet
 * region's rounded outline (one mesh), and a transparent fringe of shallows inside it (one mesh).
 */
/**
 * Plan item 429: a river's banks wander. The filleted outline runs dead straight along each cell edge (a long river
 * read as a box with vertical walls); densified to 0.12 steps, each point is pushed in or out along its normal by a
 * gentle two-wave meander, at most 0.085, inside the bank's 0.35 width so the ground's step under it stays hidden.
 */
export function meander(pts: Array<{ x: number; z: number; nx: number; nz: number }>): Array<{ x: number; z: number; nx: number; nz: number }> {
  const out: Array<{ x: number; z: number; nx: number; nz: number }> = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(len / 0.12));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      let nx = a.nx + (b.nx - a.nx) * t;
      let nz = a.nz + (b.nz - a.nz) * t;
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl;
      nz /= nl;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const w = 0.055 * Math.sin(x * 2.3 + z * 1.7) + 0.03 * Math.sin(x * 5.1 - z * 4.3 + 1.1);
      out.push({ x: x + nx * w, z: z + nz * w, nx, nz });
    }
  }
  return out;
}

function pondBanks(wet: Set<string>, heightAt: (x: number, y: number) => number, grass: THREE.Color, dirt: THREE.Color): THREE.Mesh[] {
  const IN = 0.17;
  const OUT = 0.18;
  // (Plan item 469: wider and fainter, so the bank shelves into the water instead of a hard pale ring round it)
  const FRINGE = 0.22;
  const WATER = -0.085;
  const mud = new THREE.Color("#7d6a4c");
  const earth = grass.clone().lerp(dirt, 0.3);
  const shallow = new THREE.Color("#7fb7a6");
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const fpos: number[] = [];
  const fcol: number[] = [];
  const fidx: number[] = [];
  for (const loop of wetLoops(wet)) {
    const pts = meander(filleted(loop, 0.32));
    const base = pos.length / 3;
    const fbase = fpos.length / 3;
    for (const p of pts) {
      const ix = p.x - p.nx * IN;
      const iz = p.z - p.nz * IN;
      const ox = p.x + p.nx * OUT;
      const oz = p.z + p.nz * OUT;
      pos.push(ix, WATER, iz, p.x, Math.max(WATER, heightAt(p.x, p.z)) + 0.012, p.z, ox, heightAt(ox, oz) + 0.006, oz);
      col.push(mud.r, mud.g, mud.b, earth.r, earth.g, earth.b, grass.r, grass.g, grass.b);
      const fx = ix - p.nx * FRINGE;
      const fz = iz - p.nz * FRINGE;
      fpos.push(fx, WATER - 0.002, fz, ix, WATER - 0.002, iz);
      fcol.push(shallow.r, shallow.g, shallow.b, 0, shallow.r, shallow.g, shallow.b, 0.42);
    }
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (let row = 0; row < 2; row++) {
        const a = base + i * 3 + row;
        const b = base + j * 3 + row;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      const fa = fbase + i * 2;
      const fb = fbase + j * 2;
      fidx.push(fa, fb, fa + 1, fb, fb + 1, fa + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Rows are wound either way round a loop; draw both sides.
  const bank = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
  bank.receiveShadow = true;
  bank.name = "banks";
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute("position", new THREE.Float32BufferAttribute(fpos, 3));
  fgeo.setAttribute("color", new THREE.Float32BufferAttribute(fcol, 4));
  fgeo.setIndex(fidx);
  const fringe = new THREE.Mesh(fgeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  fringe.name = "shallows";
  fringe.renderOrder = 2;
  return [bank, fringe];
}

/**
 * Plan item 346: a wet region as flat shapes with rounded corners, pushed out by `offset` (negative pulls in), for a
 * sheet laid on the field in x-z (rotate the geometry by -90 degrees about x; shape y is -z).
 */
export function regionShapes(wet: Set<string>, offset: number, rad = 0.3): THREE.Shape[] {
  return wetLoops(wet).map((loop) => {
    const pts = filleted(loop, rad).map((p) => new THREE.Vector2(p.x + p.nx * offset, -(p.z + p.nz * offset)));
    return new THREE.Shape(pts);
  });
}

/** Plan item 469: an egret facing +x, feet at the origin: a long body on two dark legs, an S of neck, a yellow bill
 * (one geometry with its own colours, so the flock is one draw call). */
export function egretGeometry(): THREE.BufferGeometry {
  const paint = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const n = g.getAttribute("position").count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    g.deleteAttribute("uv");
    return g.index ? g.toNonIndexed() : g;
  };
  const white = "#eeebe2";
  const parts = [
    // body: an egg drawn out along +x, tail down a touch
    paint(new THREE.SphereGeometry(1, 10, 6).scale(0.07, 0.035, 0.032).rotateZ(0.25).translate(0, 0.12, 0), white),
    // neck rising forward, then the head
    paint(new THREE.CylinderGeometry(0.008, 0.011, 0.08, 5).rotateZ(-0.35).translate(0.06, 0.17, 0), white),
    paint(new THREE.SphereGeometry(0.017, 8, 5).translate(0.075, 0.21, 0), white),
    paint(new THREE.ConeGeometry(0.006, 0.05, 4).rotateZ(-Math.PI / 2).translate(0.11, 0.205, 0), "#d9a72e"),
  ];
  for (const sz of [-0.012, 0.012]) parts.push(paint(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 4).translate(0.005, 0.055, sz), "#2f2b26"));
  return mergeGeometries(parts)!;
}

/** Plan item 469: three reed blades from one root, leaning apart (one geometry, so a marsh of them is one draw call). */
function reedTuft(): THREE.BufferGeometry {
  const blades = [0, 2.1, 4.2].map((a, i) => {
    const b = new THREE.ConeGeometry(0.014, 0.36 - i * 0.06, 4).translate(0, 0.18 - i * 0.03, 0);
    b.rotateZ(0.2 + i * 0.06);
    b.rotateY(a);
    return b;
  });
  return mergeGeometries(blades)!;
}

/**
 * Plan item 469: Saltmarsh's tidal creeks, winding channels that hold the sky. Each creek is a meander (heading
 * wandering on two slow sines, narrowing toward its head) laid as a three-strip ribbon a hair over the ground: a
 * muddy bank colour at its edges and the sky's colour down its middle, brighter where it faces away from the camera,
 * so it reads as still water mirroring the sky (no environment map: unlit vertex colours, one draw call for all).
 * `skip` breaks a creek (lanes, the sea). Pure geometry, so the unit test can count its strips.
 */
export function creekRibbons(
  starts: ReadonlyArray<{ x: number; z: number; heading: number; length: number; width: number; seed: number }>,
  heightAt: (x: number, z: number) => number,
  skip: (x: number, z: number) => boolean,
  sky: { top: string; bottom: string; bank: string },
  lift = 0.022,
): THREE.BufferGeometry | null {
  const top = new THREE.Color(sky.top);
  const bottom = new THREE.Color(sky.bottom);
  const bank = new THREE.Color(sky.bank);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const tmp = new THREE.Color();
  for (const s of starts) {
    let x = s.x;
    let z = s.z;
    let a = s.heading + 0.75 * Math.sin(s.seed) + 0.3 * Math.sin(s.seed * 2.3);
    const step = 0.09;
    const n = Math.max(2, Math.round(s.length / step));
    let prev = -1; // index of the previous cross-section's first vertex, -1 when the ribbon is broken
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // Wide at the mouth, a thread at the head.
      const w = s.width * (1 - 0.75 * t) * (0.85 + 0.15 * Math.sin(i * 0.7 + s.seed));
      if (skip(x, z)) {
        prev = -1;
      } else {
        const nx = -Math.sin(a);
        const nz = Math.cos(a);
        const base = pos.length / 3;
        // Sky down the middle, lighter toward the horizon end of each reach; mud at the banks.
        tmp.copy(bottom).lerp(top, 0.62 + 0.25 * Math.sin(i * 0.11 + s.seed));
        for (const k of [-1, 0, 1]) {
          const px = x + nx * w * k;
          const pz = z + nz * w * k;
          pos.push(px, heightAt(px, pz) + lift, pz);
          const c = k === 0 ? tmp : bank;
          col.push(c.r, c.g, c.b);
        }
        if (prev >= 0) for (const k of [0, 1]) idx.push(prev + k, prev + k + 1, base + k, prev + k + 1, base + k + 1, base + k);
        prev = base;
      }
      // Swings about its course (a running sum of the swing curled it back on itself).
      a = s.heading + 0.75 * Math.sin(i * 0.13 + s.seed) + 0.3 * Math.sin(i * 0.37 + s.seed * 2.3);
      x += Math.cos(a) * step;
      z += Math.sin(a) * step;
    }
  }
  if (!idx.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Plan item 469: the beach's waterline along z (wobbling about `coastX` on two sines). */
export function shoreLine(coastX: number, seed: number): (z: number) => number {
  return (z) => coastX + 0.06 * Math.sin(z * 1.4 + seed) + 0.035 * Math.sin(z * 3.7 + seed * 2.1);
}

/**
 * Plan item 469: a coastal field's shore, a beach laid as a ribbon running along z over the sea's edge: the flats'
 * silt on its landward side, pale dry sand, wet sand at the waterline and a shelf just under the water; and a broken
 * line of surf a little out from it. The line wobbles on two sines so the coast isn't ruled. `sea` is -1 when the sea
 * is toward -x. `skip` breaks both (lanes). Water lies at y = `waterY`. Pure geometry, so the unit test can read it.
 */
export function shoreStrip(
  coastX: number,
  sea: 1 | -1,
  zFrom: number,
  zTo: number,
  heightAt: (x: number, z: number) => number,
  skip: (x: number, z: number) => boolean,
  seed: number,
  waterY = -0.09,
): { sand: THREE.BufferGeometry; surf: THREE.BufferGeometry | null } | null {
  // Across the strip, landward (+) to seaward (-) of the waterline: offset, colour, height (null = on the ground).
  const prof: Array<[number, string, number | null]> = [
    // Plan item 469: warm sand, as 2D's beach is (the grey khaki read as a pale blurred strip down an upright phone's
    // left edge).
    [0.4, "#b2a27a", null],
    [0.24, "#e6d09c", null],
    [0.11, "#dec690", null],
    [0.0, "#bba474", waterY + 0.018],
    [-0.16, "#8d876c", waterY - 0.05],
  ];
  const cols = prof.map(([, c]) => new THREE.Color(c));
  const line = shoreLine(coastX, seed);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const fpos: number[] = [];
  const fcol: number[] = [];
  const fidx: number[] = [];
  // Plan item 469: the surf a sea-tinted white, not paper white (it bloomed into a bright smear down the coast at D).
  const white = new THREE.Color("#dfeae6");
  const spray = new THREE.Color("#b9d2d2");
  let prev = -1;
  let fprev = -1;
  const step = 0.08;
  // Faces up whichever side the sea is on (a down-facing strip is culled from the camera above).
  const quad = (ix: number[], a: number, b: number, c: number, d: number) =>
    sea < 0 ? ix.push(a, c, b, c, d, b) : ix.push(a, b, c, c, b, d);
  for (let z = zFrom; z <= zTo; z += step) {
    const xc = line(z);
    if (skip(xc, z)) {
      prev = fprev = -1;
      continue;
    }
    const base = pos.length / 3;
    prof.forEach(([d, , y], k) => {
      const x = xc - sea * d;
      // The dry sand stays on the dune; the last landward point eases down toward the waterline so the beach slopes.
      const h = y ?? heightAt(x, z) + 0.03;
      const yy = k === 2 ? Math.max(waterY + 0.05, Math.min(h, (heightAt(x, z) + waterY) / 2 + 0.05)) : h;
      pos.push(x, yy, z);
      const c = cols[k]!;
      // A faint grain along the beach, so the sand isn't one flat colour.
      const g = 1 + 0.04 * Math.sin(z * 9.1 + seed) * Math.sin(z * 2.3);
      col.push(c.r * g, c.g * g, c.b * g);
    });
    if (prev >= 0) for (let k = 0; k < prof.length - 1; k++) quad(idx, prev + k, base + k, prev + k + 1, base + k + 1);
    prev = base;
    // Surf: a thin white band a little out, broken into lengths, its width breathing.
    const on = Math.sin(z * 2.2 + seed * 3) + 0.6 * Math.sin(z * 5.3 + seed) > -0.55;
    if (on) {
      const fb = fpos.length / 3;
      const w = 0.035 + 0.025 * (0.5 + 0.5 * Math.sin(z * 4.1 + seed));
      const out = w + 0.03 + 0.03 * (0.5 + 0.5 * Math.sin(z * 1.7 + seed * 0.7));
      for (const [d, c] of [[-out + w, spray], [-out, white], [-out - w, spray]] as const) {
        fpos.push(xc - sea * d, waterY + 0.012, z);
        fcol.push(c.r, c.g, c.b);
      }
      if (fprev >= 0) for (let k = 0; k < 2; k++) quad(fidx, fprev + k, fb + k, fprev + k + 1, fb + k + 1);
      fprev = fb;
    } else fprev = -1;
  }
  if (!idx.length) return null;
  const mk = (p: number[], c: number[], ix: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  };
  return { sand: mk(pos, col, idx), surf: fidx.length ? mk(fpos, fcol, fidx) : null };
}

/** Plan item 469: a grazing cow (facing +x): a body on four legs, standing on y = 0. */
/** Plan item 469: a beach hut, facing +z before its yaw. "walls" (white, tinted per hut) carry a dark door and two
 *  white boards across the front; "roof" is the white gable roof, a plank deck and its stilts (not tinted). */
function beachHutGeometry(part: "walls" | "roof"): THREE.BufferGeometry {
  const paint = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const n = g.getAttribute("position").count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g.index ? g.toNonIndexed() : g;
  };
  const W = 0.24, D = 0.26, H = 0.3, base = 0.07;
  if (part === "walls") {
    return mergeGeometries([
      paint(new THREE.BoxGeometry(W, H, D).translate(0, base + H / 2, 0), "#ffffff"),
      paint(new THREE.BoxGeometry(0.1, 0.2, 0.012).translate(0, base + 0.1, D / 2 + 0.004), "#3b3431"),
      paint(new THREE.BoxGeometry(0.022, H, 0.012).translate(-W / 2 + 0.02, base + H / 2, D / 2 + 0.003), "#ffffff"),
      paint(new THREE.BoxGeometry(0.022, H, 0.012).translate(W / 2 - 0.02, base + H / 2, D / 2 + 0.003), "#ffffff"),
    ])!;
  }
  const slope = Math.hypot(W / 2 + 0.03, 0.12);
  const ang = Math.atan2(0.12, W / 2 + 0.03);
  const left = new THREE.BoxGeometry(slope, 0.025, D + 0.06).rotateZ(ang).translate(-(W / 2 + 0.03) / 2, base + H + 0.06, 0);
  const right = new THREE.BoxGeometry(slope, 0.025, D + 0.06).rotateZ(-ang).translate((W / 2 + 0.03) / 2, base + H + 0.06, 0);
  const tri = new THREE.BufferGeometry();
  const gy = base + H, hw = W / 2;
  tri.setAttribute("position", new THREE.Float32BufferAttribute([-hw, gy, D / 2, hw, gy, D / 2, 0, gy + 0.12, D / 2, hw, gy, -D / 2, -hw, gy, -D / 2, 0, gy + 0.12, -D / 2], 3));
  tri.computeVertexNormals();
  const parts = [
    paint(left, "#f3eee4"),
    paint(right, "#f3eee4"),
    paint(tri, "#f3eee4"),
    paint(new THREE.BoxGeometry(W + 0.08, 0.02, D + 0.16).translate(0, base - 0.01, 0.04), "#8a6c4c"),
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.025, base, 0.025).translate(sx * (W / 2), base / 2 - 0.01, sz * (D / 2)), "#5e4a36"));
  for (const g of parts) g.deleteAttribute("uv");
  return mergeGeometries(parts)!;
}

function cowGeometry(): THREE.BufferGeometry {
  const parts = [new THREE.BoxGeometry(0.2, 0.085, 0.09).translate(0, 0.1, 0)];
  for (const lx of [-0.07, 0.07]) for (const lz of [-0.03, 0.03]) parts.push(new THREE.BoxGeometry(0.026, 0.065, 0.026).translate(lx, 0.0325, lz));
  return mergeGeometries(parts, false)!;
}
