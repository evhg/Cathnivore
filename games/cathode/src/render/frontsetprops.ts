// Plan item 498: each class's set dressed with its own props in 3D, round her on the pick's stage, so the set reads
// as a place (the critique saw a grey box with a tripod, a bottle and a crate). The stoop's one prop per class (item
// 338) stays; these add three more each (plan item 767: and two more,
// so six each):
//   Ghost: a wet parapet ledge, a rooftop gooseneck vent and a rifle case leaning on the ledge.
//   Butcher: an overhead rail of hooks with sides on them, a steel locker and a chopping block with its cleaver.
//   Gunslinger: a card table (cards, chips) under a hanging green-shaded lamp, and a bentwood chair.
//   Wirewitch: cable runs (overhead and on the floor), a terminal on a crate, a server rack with its lights.
//   Fixer: a workbench under a pegboard, a bundle of charges with a lit timer on it, and two jerrycans.
// Built as pure geometry (testable without a canvas): per class one lit body (vertex-coloured) and one glowing part
// (HDR vertex colours, unlit), so a class costs two draw calls; only one class shows at a time. Coordinates are the
// stoop's local frame (x across, y up, z toward the lens; she stands at the origin, the door 2.1 m behind her). The
// test-fire crate stands at (0.42, -0.6) (upright at (0.42, -0.9)), so nothing here stands in x 0.1-0.8 near her.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export interface SetPropsBuild {
  /** The props' names, for the pick's checks (`data-set-props`). */
  names: string[];
  /** Each prop's local box (the stoop's frame), for its projected box on the pick. */
  boxes: Record<string, THREE.Box3>;
  body: THREE.BufferGeometry;
  glow: THREE.BufferGeometry | null;
}

/** The stoop's own prop per class (item 338), counted with these. */
export const STOOP_PROP: Record<string, string> = {
  ghost: "spotting-scope",
  butcher: "meat-hook",
  gunslinger: "wanted-bill",
  wirewitch: "junction-box",
  fixer: "cash-case",
};

class Kit {
  readonly body: THREE.BufferGeometry[] = [];
  readonly glow: THREE.BufferGeometry[] = [];
  private readonly c = new THREE.Color();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  readonly boxes: Record<string, THREE.Box3> = {};
  private cur = "";
  /** The parts added from here on belong to prop `name`. */
  begin(name: string): this {
    this.cur = name;
    return this;
  }

  /** Adds `g` coloured `hex` (sRGB; `gain` scales it past 1 for the glowing parts), rotated (x, y, z) then moved. */
  add(g: THREE.BufferGeometry, hex: number, at: [number, number, number], rot: [number, number, number] = [0, 0, 0], glow = 0): this {
    this.q.setFromEuler(this.e.set(rot[0], rot[1], rot[2]));
    this.m.compose(new THREE.Vector3(...at), this.q, new THREE.Vector3(1, 1, 1));
    const geo = g;
    geo.applyMatrix4(this.m);
    this.c.setHex(hex);
    if (glow) this.c.multiplyScalar(glow);
    const n = geo.getAttribute("position").count;
    const col = new Float32Array(n * 3);
    // Plan item 767: the lit parts bake a key from above and in front into their colour (tops full, fronts 0.8,
    // sides and undersides down to 0.45), so a box reads as a solid with a lit top edge, not a flat grey cut-out.
    const nor = glow ? null : geo.getAttribute("normal");
    for (let i = 0; i < n; i++) {
      const f = nor ? Math.min(1, 0.45 + 0.55 * Math.max(0, nor.getY(i)) + 0.35 * Math.max(0, nor.getZ(i))) : 1;
      col[i * 3] = this.c.r * f;
      col[i * 3 + 1] = this.c.g * f;
      col[i * 3 + 2] = this.c.b * f;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    (glow ? this.glow : this.body).push(geo);
    geo.computeBoundingBox();
    if (this.cur && geo.boundingBox) (this.boxes[this.cur] ??= new THREE.Box3()).union(geo.boundingBox);
    return this;
  }
  /** Plan item 538: every box with a small rounded bevel (a tenth of its thinnest side, up to 2 cm), so its edges catch
   * the pick's key as a line of light instead of meeting in a hard corner: the critique read the plain boxes as a
   * blockout. Thin glowing strips (a sheen, a screen) stay sharp boxes. */
  box(w: number, h: number, d: number, hex: number, at: [number, number, number], rot?: [number, number, number], glow = 0): this {
    const r = Math.min(0.02, Math.min(w, h, d) * 0.1);
    const g = glow || r < 0.004 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, r);
    return this.add(g, hex, at, rot, glow);
  }
  cyl(rt: number, rb: number, h: number, hex: number, at: [number, number, number], rot?: [number, number, number], seg = 12, glow = 0): this {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), hex, at, rot, glow);
  }
  /** A tube along `pts`. */
  tube(pts: Array<[number, number, number]>, r: number, hex: number, glow = 0): this {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(curve, Math.max(8, pts.length * 6), r, 6), hex, [0, 0, 0], [0, 0, 0], glow);
  }
}

/** Merges a list (indexed and non-indexed alike), keeping position, normal and colour only. */
function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!list.length) return null;
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
    return n;
  });
  const out = mergeGeometries(flat, false);
  for (const g of list) g.dispose();
  for (const g of flat) g.dispose();
  return out;
}

const CONCRETE = 0x5d6266;
const WET = 0x8a9399;
const STEEL = 0x8c9196;
const DARK = 0x1b1c1f;

const OLIVE = 0x56553a;
const OLIVE_DARK = 0x2c2b1c;
// Plan item 854: the foam is one charcoal with a faint per-cell variance; the two tones alternated cell by cell
// (0x4a4e53 / 0x34373b) read from the pick's lens as a grey checkerboard, a missing texture, not foam.
const FOAM = [0x3e4247, 0x34373b] as const;
export const foamTone = (i: number, j: number): number => {
  const h = ((i * 73856093) ^ (j * 19349663)) >>> 0;
  const t = (h % 997) / 997;
  const c = (a: number, b: number, sh: number) => Math.round(((a >> sh) & 255) * (1 - t * 0.12) + ((b >> sh) & 255) * t * 0.12);
  return (c(FOAM[0], FOAM[1], 16) << 16) | (c(FOAM[0], FOAM[1], 8) << 8) | c(FOAM[0], FOAM[1], 0);
};
const CUT = 0x0b0c0d;

/** Plan item 826: a box placed in a frame `f` (a local offset and turn, then `f`), for parts built in a prop's own axes. */
function framed(k: Kit, f: THREE.Matrix4, g: THREE.BufferGeometry, hex: number, at: [number, number, number], rot: [number, number, number] = [0, 0, 0], glow = 0): void {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
  g.applyMatrix4(f);
  k.add(g, hex, [0, 0, 0], [0, 0, 0], glow);
}

/** Egg-crate foam: a grid of four-sided pyramids over w x h, facing +z from z, skipping cells `skip` says are cut. */
function eggCrate(k: Kit, f: THREE.Matrix4, w: number, h: number, z: number, skip: (x: number, y: number) => boolean): void {
  const cell = 0.04;
  const nx = Math.floor(w / cell);
  const ny = Math.floor(h / cell);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const x = -w / 2 + (i + 0.5) * cell;
      const y = -h / 2 + (j + 0.5) * cell;
      if (skip(x, y)) continue;
      framed(k, f, new THREE.ConeGeometry(cell * 0.68, 0.016, 4, 1), foamTone(i, j), [x, y, z + 0.008], [Math.PI / 2, Math.PI / 4, 0]);
    }
}

/** The Ghost's open rifle case (plan item 826), in its frame `f`: base 0.3 x 1.15 x 0.09, its face at z 0.045. */
function rifleCase(k: Kit, f: THREE.Matrix4): void {
  const W = 0.3;
  const H = 1.15;
  // The shell and its darker moulded rim, ribbed across its sides.
  framed(k, f, new RoundedBoxGeometry(W, H, 0.09, 2, 0.02), OLIVE, [0, 0, 0]);
  for (const x of [-W / 2 + 0.01, W / 2 - 0.01]) framed(k, f, new THREE.BoxGeometry(0.022, H, 0.022), OLIVE_DARK, [x, 0, 0.044]);
  for (const y of [-H / 2 + 0.01, H / 2 - 0.01]) framed(k, f, new THREE.BoxGeometry(W, 0.022, 0.022), OLIVE_DARK, [0, y, 0.044]);
  // Steel corner caps and three latches down its right edge, catching the key.
  for (const y of [-H / 2 + 0.03, H / 2 - 0.03]) framed(k, f, new THREE.BoxGeometry(W + 0.02, 0.05, 0.1), 0xb8c0c6, [0, y, 0]);
  for (const y of [-0.32, 0, 0.32]) framed(k, f, new THREE.BoxGeometry(0.03, 0.07, 0.05), 0xe8eef2, [W / 2 + 0.012, y, 0.02]);
  // The rifle's cut-out in the bed (stock at the foot, barrel up the case), a dark empty shape in the foam.
  const cuts: Array<[number, number, number, number]> = [
    // [x, y, w, h] in the case's face
    [0.02, -0.38, 0.11, 0.26], // stock
    [-0.025, -0.22, 0.05, 0.08], // grip
    [0.015, -0.08, 0.065, 0.28], // receiver
    [0.055, -0.06, 0.06, 0.06], // magazine
    [-0.04, -0.02, 0.04, 0.22], // scope
    [0.015, 0.33, 0.026, 0.46], // barrel
  ];
  const inCut = (x: number, y: number) => cuts.some(([cx, cy, cw, ch]) => Math.abs(x - cx) < cw / 2 + 0.012 && Math.abs(y - cy) < ch / 2 + 0.012);
  // five rounds in a row of slots by the stock
  const rounds = [-0.47, -0.44, -0.41, -0.38, -0.35].map((y) => [-0.095, y] as const);
  const inRound = (x: number, y: number) => Math.abs(x + 0.095) < 0.03 && y > -0.5 && y < -0.32;
  framed(k, f, new THREE.BoxGeometry(W - 0.08, H - 0.08, 0.01), FOAM[1], [0, 0, 0.046]);
  eggCrate(k, f, W - 0.08, H - 0.1, 0.051, (x, y) => inCut(x, y) || inRound(x, y));
  for (const [cx, cy, cw, ch] of cuts) framed(k, f, new THREE.BoxGeometry(cw, ch, 0.004), CUT, [cx, cy, 0.052]);
  framed(k, f, new THREE.BoxGeometry(0.05, 0.19, 0.004), CUT, [-0.095, -0.41, 0.052]);
  for (const [x, y] of rounds) framed(k, f, new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6), 0xc8a050, [x, y, 0.058], [0, 0, Math.PI / 2]);
  // The lid on its hinge down the left edge, swung out toward the lens, its own foam (no cut) facing her.
  const lid = new THREE.Matrix4()
    .makeTranslation(-W / 2, 0, 0.045)
    .multiply(new THREE.Matrix4().makeRotationY(-1.95))
    .multiply(new THREE.Matrix4().makeTranslation(W / 2, 0, 0.035));
  const lf = f.clone().multiply(lid);
  framed(k, lf, new RoundedBoxGeometry(W, H, 0.07, 2, 0.02), OLIVE, [0, 0, 0]);
  // its outside: a stencilled band and a red FRAGILE sticker (seen edge-on from the lens, lit on the hinge side)
  framed(k, lf, new THREE.BoxGeometry(0.2, 0.06, 0.006), 0xd8c890, [0, 0.3, 0.036]);
  framed(k, lf, new THREE.BoxGeometry(0.12, 0.08, 0.006), 0xb83a28, [0, -0.1, 0.036]);
  // (inset 4 cm, so the olive shell frames the foam and the lid reads as a case's, not a dark panel: item 854)
  framed(k, lf, new THREE.BoxGeometry(W - 0.08, H - 0.08, 0.01), FOAM[1], [0, 0, -0.036]);
  eggCrate(k, new THREE.Matrix4().multiplyMatrices(lf, new THREE.Matrix4().makeRotationY(Math.PI)), W - 0.08, H - 0.1, 0.041, () => false);
  // a strip of the city's cyan along the shell's lit edge
  framed(k, f, new THREE.BoxGeometry(0.006, H - 0.06, 0.006), 0x5fd6ee, [W / 2 - 0.004, 0, 0.05], [0, 0, 0], 1.4);
}

/** Plan item 826: the Ghost's pinned map, propped on the parapet behind the case: a cork board, the district's street
 * plan on it (a river, blocks, streets), three photographs, red pins and the red string between them. Frame `f`: x
 * across, y up, the board's face at z 0. */
function pinnedMap(k: Kit, f: THREE.Matrix4): void {
  framed(k, f, new RoundedBoxGeometry(0.66, 0.5, 0.03, 2, 0.008), 0x6a4a2a, [0, 0, -0.015]);
  framed(k, f, new THREE.BoxGeometry(0.58, 0.42, 0.004), 0xcfc6a8, [-0.01, 0, 0.002]);
  // blocks between the streets, each its own buff, and the river crossing them
  const r = (() => {
    let x = 826;
    return () => ((x = (x * 16807) % 2147483647) / 2147483647);
  })();
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++) {
      const x = -0.27 + i * 0.09 + 0.04;
      const y = -0.18 + j * 0.1 + 0.045;
      if (Math.abs(y + 0.35 * x - 0.02) < 0.05) continue;
      framed(k, f, new THREE.BoxGeometry(0.075, 0.082, 0.002), r() < 0.2 ? 0x8fa27a : [0xb8ae90, 0xa89e82, 0xc2b89a][Math.floor(r() * 3)]!, [x, y, 0.005]);
    }
  framed(k, f, new THREE.BoxGeometry(0.66, 0.05, 0.002), 0x5f86a0, [-0.01, 0.02, 0.005], [0, 0, -0.34]);
  // three photographs pinned over it, a white border round a dark print
  const photos: Array<[number, number, number]> = [
    [-0.19, 0.12, 0.08],
    [0.16, 0.1, -0.06],
    [0.05, -0.13, 0.04],
  ];
  for (const [x, y, a] of photos) {
    framed(k, f, new THREE.BoxGeometry(0.1, 0.12, 0.003), 0xece8dc, [x, y, 0.009], [0, 0, a]);
    framed(k, f, new THREE.BoxGeometry(0.08, 0.08, 0.002), 0x2a3036, [x, y + 0.012, 0.011], [0, 0, a]);
  }
  // the red string from pin to pin, and the pins
  const pins = [...photos.map(([x, y]) => [x, y + 0.05] as const), [-0.08, -0.05] as const];
  for (let i = 0; i < pins.length; i++) {
    const [x0, y0] = pins[i]!;
    const [x1, y1] = pins[(i + 1) % pins.length]!;
    const len = Math.hypot(x1 - x0, y1 - y0);
    framed(k, f, new THREE.BoxGeometry(len, 0.005, 0.003), 0xd8262e, [(x0 + x1) / 2, (y0 + y1) / 2, 0.015], [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
  }
  for (const [x, y] of pins) framed(k, f, new THREE.SphereGeometry(0.012, 8, 6), 0xff3a40, [x, y, 0.02], [0, 0, 0], 2.2);
}

/** Plan item 826, slice 2: each class's wall piece hangs on the bare wall right of her head, in front of the painted
 * flat (z > -1.29), x 0.3-0.6 (further right is behind the D file card), like the Ghost's map. Frame `f`: x across, y
 * up, its face at z 0. Each is merged into its class's two draw calls. */
const WALL_AT = (x: number, y: number, s = 0.8, tilt = -0.03): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, -1.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, tilt)), new THREE.Vector3(s, s, s));

/** The Butcher's chalkboard of cuts: a slate in a pine frame, a chalk side of beef divided into its cuts, prices down
 * its right, and a magnetic strip under it with four knives hanging, their blades catching the key. */
function cutsBoard(k: Kit, f: THREE.Matrix4): void {
  framed(k, f, new RoundedBoxGeometry(0.6, 0.46, 0.03, 2, 0.008), 0x9a7448, [0, 0, -0.015]);
  framed(k, f, new THREE.BoxGeometry(0.54, 0.4, 0.004), 0x23272a, [0, 0, 0.002]);
  // the chalk beef: an outline of strokes, then the lines between its cuts
  const outline: Array<[number, number]> = [
    [-0.22, 0.02], [-0.17, 0.09], [-0.05, 0.11], [0.08, 0.1], [0.14, 0.12], [0.17, 0.08], [0.15, 0.0],
    [0.12, -0.08], [0.02, -0.1], [-0.1, -0.09], [-0.19, -0.06], [-0.22, 0.02],
  ];
  const stroke = (x0: number, y0: number, x1: number, y1: number, hex = 0xe4e2da, w = 0.007) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    framed(k, f, new THREE.BoxGeometry(len + w, w, 0.002), hex, [(x0 + x1) / 2 - 0.06, (y0 + y1) / 2 + 0.03, 0.006], [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
  };
  for (let i = 0; i < outline.length - 1; i++) stroke(...outline[i]!, ...outline[i + 1]!);
  for (const [x0, y0, x1, y1] of [
    [-0.1, 0.11, -0.12, -0.09],
    [0.0, 0.11, 0.01, -0.1],
    [0.08, 0.1, 0.07, -0.09],
    [-0.12, 0.0, 0.07, 0.0],
  ] as const)
    stroke(x0, y0, x1, y1, 0xc8c4b8, 0.005);
  // one cut chalked in red, the day's special
  framed(k, f, new THREE.BoxGeometry(0.085, 0.095, 0.002), 0xb83a30, [-0.11, 0.083, 0.004]);
  // prices down the right, in chalk dashes
  for (let r = 0; r < 5; r++) {
    framed(k, f, new THREE.BoxGeometry(0.05, 0.008, 0.002), 0xe4e2da, [0.17, 0.14 - r * 0.06, 0.006]);
    framed(k, f, new THREE.BoxGeometry(0.03, 0.008, 0.002), r === 1 ? 0xd8c050 : 0xe4e2da, [0.225, 0.14 - r * 0.06, 0.006]);
  }
  // the knife strip under the board, four knives hanging point down
  framed(k, f, new THREE.BoxGeometry(0.5, 0.035, 0.02), 0x2a2c30, [0, -0.3, 0.0]);
  for (const [x, len, w] of [
    [-0.18, 0.2, 0.045],
    [-0.07, 0.24, 0.06],
    [0.05, 0.16, 0.035],
    [0.16, 0.22, 0.09],
  ] as const) {
    framed(k, f, new THREE.BoxGeometry(w * 0.55, 0.09, 0.022), 0x2a1810, [x, -0.3 + 0.02 + 0.045, 0.016]);
    framed(k, f, new THREE.BoxGeometry(w, len, 0.004), 0xd6dce2, [x, -0.3 - len / 2 + 0.01, 0.014]);
    framed(k, f, new THREE.BoxGeometry(0.004, len - 0.02, 0.006), 0xffffff, [x + w / 2 - 0.004, -0.3 - len / 2 + 0.01, 0.016]);
  }
}

/** The Gunslinger's gun belt hung on a peg: tooled leather with a row of brass rounds in its loops, a silver buckle, the
 * holster hanging empty (she wears the gun). (A framed tintype above it read with the belt's curve as a face.) */
function gunBelt(k: Kit, f: THREE.Matrix4): void {
  framed(k, f, new THREE.CylinderGeometry(0.018, 0.018, 0.06, 8), 0x8a6a40, [0, 0.12, 0.03], [Math.PI / 2, 0, 0]);
  // the belt hangs from the peg as a loop: two sides down and its curve at the bottom
  const loop = new THREE.TorusGeometry(0.17, 0.022, 6, 24, Math.PI);
  loop.scale(1, 1.25, 0.6);
  framed(k, f, loop, 0x6a3e1c, [0, -0.1, 0.02], [0, 0, Math.PI]);
  // each side from the peg down to the loop's end (a strap's foot at x +-0.17, y -0.1)
  for (const x of [-0.17, 0.17]) framed(k, f, new THREE.BoxGeometry(0.044, Math.hypot(0.17, 0.22) + 0.02, 0.02), 0x6a3e1c, [x / 2, 0.01, 0.02], [0, 0, Math.atan2(x, 0.22)]);
  // rounds in their loops round the curve
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.15 + (0.7 * i) / 8);
    const x = Math.cos(a) * 0.17;
    const y = -0.1 - Math.sin(a) * 0.17 * 1.25;
    framed(k, f, new THREE.CylinderGeometry(0.007, 0.007, 0.045, 6), 0xd8a848, [x, y, 0.036], [0, 0, a - Math.PI / 2]);
  }
  framed(k, f, new THREE.BoxGeometry(0.07, 0.06, 0.012), 0xdfe4e8, [0.15, -0.16, 0.04], [0, 0, 0.9]);
  // the holster, empty, hanging off the loop's right
  framed(k, f, new RoundedBoxGeometry(0.09, 0.2, 0.04, 2, 0.012), 0x4a2a12, [0.13, -0.38, 0.035], [0, 0, 0.18]);
  framed(k, f, new THREE.BoxGeometry(0.07, 0.012, 0.042), 0xc89a58, [0.115, -0.29, 0.04], [0, 0, 0.18]);
}

/** The Wirewitch's patch panel: a rack-mount strip of ports, each lit in the city's colours, patch cords looping out of
 * them in a droop, and a hand-written label tape. */
function patchPanel(k: Kit, f: THREE.Matrix4): void {
  framed(k, f, new RoundedBoxGeometry(0.62, 0.22, 0.05, 2, 0.008), 0x2c3038, [0, 0, -0.025]);
  framed(k, f, new THREE.BoxGeometry(0.58, 0.035, 0.004), 0xe8e4d4, [0, 0.085, 0.002]);
  const lights = [0x5ff6e8, 0xe05cff, 0x40ff70, 0xff9a30];
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 12; c++) {
      const x = -0.26 + c * 0.047;
      const y = 0.025 - r * 0.07;
      framed(k, f, new THREE.BoxGeometry(0.03, 0.028, 0.004), 0x0c0e10, [x, y, 0.002]);
      if ((c * 5 + r * 3) % 4 !== 0) framed(k, f, new THREE.BoxGeometry(0.008, 0.006, 0.003), lights[(c + r) % 4]!, [x + 0.01, y + 0.018, 0.004], [0, 0, 0], 4);
    }
  // patch cords: drooping loops from port to port, each its own colour
  for (const [c0, r0, c1, r1, hex, sag] of [
    [1, 0, 5, 1, 0x2a6ae0, 0.12],
    [3, 1, 8, 0, 0xe0c020, 0.16],
    [6, 0, 10, 1, 0xd8262e, 0.1],
    [9, 1, 11, 0, 0xe8e8e8, 0.07],
  ] as const) {
    const a = new THREE.Vector3(-0.26 + c0 * 0.047, 0.025 - r0 * 0.07, 0.02).applyMatrix4(f);
    const b = new THREE.Vector3(-0.26 + c1 * 0.047, 0.025 - r1 * 0.07, 0.02).applyMatrix4(f);
    const m = a.clone().lerp(b, 0.5);
    m.y -= sag;
    m.z += 0.05;
    k.tube([a.toArray() as [number, number, number], m.toArray() as [number, number, number], b.toArray() as [number, number, number]], 0.006, hex);
  }
}

/** The Fixer's blueprint, pinned on ply: a blue sheet with a charge drawn in white (a cylinder in elevation, its fuse, a
 * section through it, dimension lines) and a title block; four steel pins. */
function blueprint(k: Kit, f: THREE.Matrix4): void {
  framed(k, f, new THREE.BoxGeometry(0.68, 0.52, 0.018), 0x8a7458, [0, 0, -0.03]);
  framed(k, f, new THREE.BoxGeometry(0.6, 0.44, 0.004), 0x1f4f8a, [0, 0, 0.002]);
  const line = (x0: number, y0: number, x1: number, y1: number, w = 0.006) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    framed(k, f, new THREE.BoxGeometry(len + w, w, 0.002), 0xe6f0ff, [(x0 + x1) / 2, (y0 + y1) / 2, 0.006], [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
  };
  // the charge in elevation: a capsule's sides and ends, its bands, the fuse curling off its top
  line(-0.2, -0.12, -0.2, 0.08);
  line(-0.08, -0.12, -0.08, 0.08);
  line(-0.2, -0.12, -0.08, -0.12);
  line(-0.2, 0.08, -0.08, 0.08);
  for (const y of [-0.06, 0.02]) line(-0.2, y, -0.08, y, 0.004);
  line(-0.14, 0.08, -0.12, 0.14, 0.004);
  line(-0.12, 0.14, -0.07, 0.16, 0.004);
  // the section: a circle of strokes with its core
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2;
    const a1 = ((i + 1) / 16) * Math.PI * 2;
    line(0.08 + Math.cos(a0) * 0.07, 0.02 + Math.sin(a0) * 0.07, 0.08 + Math.cos(a1) * 0.07, 0.02 + Math.sin(a1) * 0.07);
  }
  framed(k, f, new THREE.CircleGeometry(0.025, 12), 0xe6f0ff, [0.08, 0.02, 0.006]);
  // dimension lines and the title block
  line(-0.23, -0.12, -0.23, 0.08, 0.003);
  line(0.01, -0.07, 0.15, -0.07, 0.003);
  framed(k, f, new THREE.BoxGeometry(0.16, 0.07, 0.002), 0x2a64a8, [0.19, -0.16, 0.005]);
  for (let r = 0; r < 3; r++) line(0.13, -0.14 - r * 0.018, 0.13 + 0.12 - r * 0.03, -0.14 - r * 0.018, 0.004);
  for (const [x, y] of [
    [-0.28, 0.2],
    [0.28, 0.2],
    [-0.28, -0.2],
    [0.28, -0.2],
  ] as const)
    framed(k, f, new THREE.SphereGeometry(0.01, 6, 5), 0xd8dde2, [x, y, 0.012]);
}

function ghost(k: Kit): string[] {
  k.begin("parapet-ledge");
  // The parapet she stands inside: a low wall each side, its coping a lighter wet stone.
  for (const [x0, x1] of [
    [-2.8, -0.55],
    [0.75, 2.8],
  ] as const) {
    const w = x1 - x0;
    const z = x0 < 0 ? -1.5 : -1.75;
    k.box(w, 0.62, 0.3, CONCRETE, [(x0 + x1) / 2, 0.31, z]);
    k.box(w + 0.06, 0.06, 0.38, WET, [(x0 + x1) / 2, 0.65, z]);
    // Puddles' sheen along the coping, catching the city's cyan.
    k.box(w * 0.6, 0.006, 0.14, 0x5fd6ee, [(x0 + x1) / 2, 0.684, z + 0.04], [0, 0, 0], 1.6);
  }
  k.begin("gooseneck-vent");
  // A rooftop gooseneck vent behind the right wall: a pipe and its hooded bend.
  const vx = 0.42;
  const vz = -2.0;
  k.cyl(0.11, 0.11, 1.6, STEEL, [vx, 0.8, vz]);
  k.add(new THREE.TorusGeometry(0.16, 0.11, 8, 12, Math.PI), STEEL, [vx + 0.16, 1.6, vz]);
  k.cyl(0.13, 0.15, 0.12, DARK, [vx + 0.32, 1.54, vz]);
  // A red aircraft lamp on the vent's crown.
  k.add(new THREE.SphereGeometry(0.035, 8, 6), 0xff3040, [vx + 0.16, 1.8, vz], [0, 0, 0], 6);
  k.begin("rifle-case");
  // Plan item 826: the rifle case open against the left wall (it read as a flat green slab with white rectangles): a
  // moulded olive shell with a dark rim, its bed of charcoal egg-crate foam with the rifle's shape cut out of it and
  // empty (she carries the rifle), five rounds in their own slots, steel latches down its edge, and the lid swung out
  // toward the lens on its hinge, its own foam facing her. Built in the case's frame (x across, y along, z out of its
  // face) and placed leaning as before. (Plan item 977: 0.3 m nearer her, x -1.0 (was -1.3): at 1440x900 it stood behind
  // the class list's Wirewitch and Fixer rows, 380-470 px, and read through their icons.)
  rifleCase(k, new THREE.Matrix4().compose(new THREE.Vector3(-1.0, 0.56, -1.24), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.2, 0.22)), new THREE.Vector3(1, 1, 1)));
  // Plan item 767: two more, so the roof reads as a place: a tarped stack of crates at her left and a TV aerial on its
  // mast at her right with a lamp on its crown.
  k.begin("tarp-crates");
  k.box(0.6, 0.45, 0.5, 0x4a3a28, [-1.75, 0.225, -1.95], [0, 0.15, 0]);
  k.box(0.5, 0.4, 0.45, 0x5a4630, [-1.7, 0.65, -1.95], [0, -0.1, 0]);
  k.box(0.66, 0.05, 0.56, 0x1f4a52, [-1.72, 0.88, -1.95], [0.04, 0, 0.06]);
  k.box(0.04, 0.6, 0.5, 0x1f4a52, [-2.05, 0.6, -1.95], [0, 0, 0.12]);
  k.box(0.5, 0.012, 0.012, 0xc8b070, [-1.72, 0.7, -1.69]);
  k.begin("aerial-mast");
  k.cyl(0.025, 0.03, 2.6, STEEL, [1.6, 1.3, -2.25], [0, 0, 0], 8);
  for (const [y, w] of [
    [2.35, 0.9],
    [2.15, 0.7],
    [1.95, 0.5],
  ] as const)
    k.box(w, 0.018, 0.018, STEEL, [1.6, y, -2.25], [0, 0.5, 0]);
  k.add(new THREE.SphereGeometry(0.03, 8, 6), 0xff3040, [1.6, 2.62, -2.25], [0, 0, 0], 6);
  k.begin("pinned-map");
  // (on a sheet of ply hung on the wall right of her, over the crate: left of her the case's lid hid it at D and the
  // list covers the wall beyond; in front of the painted flat at z -1.29, which hides what stands behind it)
  // (x 0.42: further right it sat behind the pick's file card at D; 1.62 up: lower, the upright pick's bottles stood over it)
  const mapAt = new THREE.Matrix4().compose(new THREE.Vector3(0.42, 1.62, -1.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.04)), new THREE.Vector3(0.8, 0.8, 0.8));
  framed(k, mapAt, new THREE.BoxGeometry(0.74, 0.62, 0.018), 0x8a7458, [0, -0.02, -0.04]);
  pinnedMap(k, mapAt);
  return ["parapet-ledge", "gooseneck-vent", "rifle-case", "tarp-crates", "aerial-mast", "pinned-map"];
}

function butcher(k: Kit): string[] {
  k.begin("hook-rail");
  // The rail overhead, across the locker, and its hooks; sides of meat on the far ones.
  k.box(5.2, 0.06, 0.06, STEEL, [0, 2.5, -1.35]);
  for (const x of [-1.9, -1.3, 0.85, 1.35, 1.9]) {
    k.cyl(0.008, 0.008, 0.3, STEEL, [x, 2.33, -1.35], [0, 0, 0], 5);
    k.add(new THREE.TorusGeometry(0.06, 0.011, 6, 12, Math.PI * 1.4), STEEL, [x, 2.13, -1.35], [0, 0, Math.PI * 0.8]);
  }
  for (const x of [-1.3, 0.85]) {
    const side = new THREE.SphereGeometry(0.22, 12, 10);
    side.scale(1, 2.4, 0.45);
    // A deeper red (at D the side, a smooth ellipsoid, read as a pale pink disc under the key), its ribs across it.
    k.add(side, 0x6a1c18, [x, 1.55, -1.35]);
    // Plan item 767, slice 4: the fat was a pale oval half the side's width, and at P and D it read as a flat pale
    // slab: now a narrow cream edge down the side's outer curve, and the ribs in pale bars across the red.
    const fat = new THREE.SphereGeometry(0.2, 10, 8);
    fat.scale(0.2, 2.1, 0.5);
    k.add(fat, 0xc8ae96, [x + 0.13, 1.55, -1.33]);
    for (const [dy, w] of [
      [0.3, 0.2],
      [0.15, 0.27],
      [0.0, 0.3],
      [-0.15, 0.28],
      [-0.3, 0.22],
    ] as const)
      k.box(w, 0.022, 0.03, 0xd2b4a0, [x + 0.01, 1.55 + dy, -1.26], [0, 0, 0.22]);
  }
  k.begin("steel-locker");
  // A tall steel locker right of the door, two doors, vents, a padlock.
  const lx = 0.5;
  const lz = -1.95;
  k.box(0.7, 1.9, 0.45, 0x8a9298, [lx, 0.95, lz]);
  k.box(0.01, 1.84, 0.01, DARK, [lx, 0.95, lz + 0.23]);
  for (let i = 0; i < 4; i++) for (const dx of [-0.17, 0.17]) k.box(0.22, 0.02, 0.01, DARK, [lx + dx, 1.7 - i * 0.06, lz + 0.23]);
  k.box(0.05, 0.07, 0.03, 0xc8a040, [lx + 0.05, 1.05, lz + 0.24]);
  k.begin("chopping-block");
  // The chopping block left of her, a cleaver bitten into it.
  const cx = -0.8;
  const cz = -1.4;
  k.cyl(0.24, 0.27, 0.72, 0x6a4428, [cx, 0.36, cz], [0, 0, 0], 16);
  k.cyl(0.235, 0.235, 0.02, 0xb07a50, [cx, 0.73, cz], [0, 0, 0], 16);
  k.box(0.26, 0.15, 0.012, 0xd0d6dc, [cx + 0.05, 0.81, cz], [0, 0.4, -0.15]);
  k.box(0.14, 0.03, 0.03, 0x2a1810, [cx + 0.22, 0.89, cz + 0.08], [0, 0.4, -0.15]);
  // Plan item 767: a hanging scale from the rail, its dial lit, and steel ice tubs at her right. (Slice 6: at her
  // left, x -2.1, it hung behind the D list's icons and over the painted EXIT sign once the props drew over the
  // flat: now on the rail at her right, its lit dial against the locker's grey, in frame at P and D.)
  k.begin("hanging-scale");
  const sx = 0.32;
  const sz = -1.42;
  k.cyl(0.006, 0.006, 0.4, STEEL, [sx, 2.3, sz], [0, 0, 0], 4);
  k.cyl(0.16, 0.16, 0.06, 0xd8dde0, [sx, 1.98, sz], [Math.PI / 2, 0, 0], 20);
  k.cyl(0.13, 0.13, 0.005, 0xfff2e0, [sx, 1.98, sz + 0.035], [Math.PI / 2, 0, 0], 20, 1.6);
  k.add(new THREE.TorusGeometry(0.05, 0.01, 6, 10), STEEL, [sx, 1.75, sz]);
  k.cyl(0.006, 0.006, 0.25, STEEL, [sx, 1.6, sz], [0, 0, 0], 4);
  k.cyl(0.22, 0.18, 0.04, STEEL, [sx, 1.47, sz], [0, 0, 0], 16);
  k.begin("ice-tubs");
  for (const [x, z] of [
    [1.45, -1.7],
    [1.95, -1.85],
  ] as const) {
    k.box(0.5, 0.42, 0.4, 0x9aa2a8, [x, 0.21, z]);
    k.box(0.44, 0.03, 0.34, 0xdff4ff, [x, 0.41, z], [0, 0, 0], 1.4);
  }
  k.begin("cuts-board");
  cutsBoard(k, WALL_AT(0.45, 1.28, 0.75));
  return ["hook-rail", "steel-locker", "chopping-block", "hanging-scale", "ice-tubs", "cuts-board"];
}

function gunslinger(k: Kit): string[] {
  k.begin("card-table");
  // The card table: a round baize top on a pedestal, a hand of cards and a stack of chips.
  const tx = 0.55;
  const tz = -1.85;
  k.cyl(0.5, 0.5, 0.05, 0x1f5a34, [tx, 0.76, tz], [0, 0, 0], 24);
  k.cyl(0.52, 0.52, 0.03, 0x4a2a16, [tx, 0.73, tz], [0, 0, 0], 24);
  k.cyl(0.05, 0.07, 0.7, 0x3a2010, [tx, 0.36, tz]);
  k.cyl(0.28, 0.3, 0.03, 0x3a2010, [tx, 0.015, tz]);
  for (let i = 0; i < 5; i++) k.box(0.07, 0.003, 0.1, 0xf4ecd8, [tx - 0.2 + i * 0.05, 0.79, tz + 0.15], [0, 0.25 * (i - 2), 0]);
  for (const [dx, dz, n, hex] of [
    [0.15, -0.05, 6, 0xc02028],
    [0.24, 0.05, 4, 0x1a1a1a],
    [0.08, 0.12, 3, 0xe8e0d0],
  ] as const)
    for (let i = 0; i < n; i++) k.cyl(0.03, 0.03, 0.012, hex, [tx + dx, 0.795 + i * 0.013, tz + dz], [0, 0, 0], 10);
  // A whisky bottle.
  k.cyl(0.035, 0.04, 0.2, 0x6a3a10, [tx - 0.25, 0.88, tz - 0.12]);
  k.cyl(0.012, 0.02, 0.07, 0x6a3a10, [tx - 0.25, 1.0, tz - 0.12]);
  k.begin("bentwood-chair");
  // A bentwood chair at her left, turned toward the table. Plan item 574: a step further out (it was at -0.85),
  // so its lamp's glow sits clear of the wall beside her face at D (the band left of her head read 25.6, 13.4 unlit).
  const cx = -1.3;
  const cz = -1.3;
  k.cyl(0.21, 0.21, 0.04, 0x5a3418, [cx, 0.46, cz], [0, 0, 0], 16);
  for (const [dx, dz] of [
    [-0.15, -0.15],
    [0.15, -0.15],
    [-0.15, 0.15],
    [0.15, 0.15],
  ] as const)
    k.cyl(0.015, 0.02, 0.46, 0x3a2010, [cx + dx * 1.05, 0.23, cz + dz * 1.05], [dz * 0.4, 0, -dx * 0.4], 6);
  k.add(new THREE.TorusGeometry(0.19, 0.018, 6, 16, Math.PI), 0x3a2010, [cx, 0.68, cz - 0.18], [0, 0, 0]);
  k.cyl(0.015, 0.015, 0.24, 0x3a2010, [cx - 0.19, 0.58, cz - 0.18], [0, 0, 0], 6);
  k.cyl(0.015, 0.015, 0.24, 0x3a2010, [cx + 0.19, 0.58, cz - 0.18], [0, 0, 0], 6);
  k.begin("hanging-lamp");
  // A lamp on its cord over the chair: a green glass shade, the bulb under it glowing, its pool on the seat.
  k.cyl(0.006, 0.006, 0.9, DARK, [cx, 2.35, cz], [0, 0, 0], 4);
  k.add(new THREE.ConeGeometry(0.24, 0.15, 18, 1, true), 0x2a9a50, [cx, 1.85, cz]);
  k.add(new THREE.SphereGeometry(0.05, 10, 8), 0xffd890, [cx, 1.78, cz], [0, 0, 0], 8);
  k.cyl(0.2, 0.2, 0.003, 0xffc860, [cx, 0.483, cz], [0, 0, 0], 20, 0.45);
  // Plan item 767: a back-bar shelf of bottles at her right, lit gold from below, and a coat stand at her far left
  // with a hat and a coat on it.
  k.begin("bottle-shelf");
  const sx = 1.65;
  const sz = -2.2;
  for (const y of [1.25, 1.65]) {
    k.box(1.1, 0.03, 0.22, 0x4a2a16, [sx, y, sz]);
    k.box(1.0, 0.006, 0.02, 0xffc060, [sx, y + 0.02, sz + 0.1], [0, 0, 0], 2.4);
    for (let i = 0; i < 7; i++) {
      const hex = [0x6a3a10, 0x1f5a34, 0x8a6a20, 0x3a1a10][i % 4] ?? 0x6a3a10;
      const bh = 0.2 + ((i * 5) % 3) * 0.04;
      k.cyl(0.03, 0.035, bh, hex, [sx - 0.45 + i * 0.15, y + 0.015 + bh / 2, sz], [0, 0, 0], 8);
      k.cyl(0.01, 0.015, 0.06, hex, [sx - 0.45 + i * 0.15, y + bh + 0.045, sz], [0, 0, 0], 6);
    }
  }
  k.begin("coat-stand");
  const hx = -2.1;
  const hz = -1.7;
  k.cyl(0.02, 0.025, 1.8, 0x3a2010, [hx, 0.9, hz], [0, 0, 0], 8);
  for (const a of [0, 2.1, 4.2]) k.cyl(0.015, 0.015, 0.35, 0x3a2010, [hx + Math.cos(a) * 0.12, 0.08, hz + Math.sin(a) * 0.12], [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2], 6);
  const coat = new THREE.CylinderGeometry(0.12, 0.26, 1.0, 12, 1, true);
  k.add(coat, 0x2a1c14, [hx + 0.05, 1.2, hz + 0.05]);
  k.cyl(0.13, 0.2, 0.02, 0x4a3420, [hx, 1.84, hz], [0, 0, 0.2], 14);
  k.cyl(0.08, 0.09, 0.1, 0x4a3420, [hx, 1.9, hz], [0, 0, 0.2], 12);
  k.begin("gun-belt");
  gunBelt(k, WALL_AT(0.46, 1.62, 0.9, 0));
  return ["card-table", "bentwood-chair", "hanging-lamp", "bottle-shelf", "coat-stand", "gun-belt"];
}

function wirewitch(k: Kit): string[] {
  k.begin("cable-runs");
  // Cable runs: three sagging overhead and a bundle snaking over the floor to the terminal.
  for (const [y, hex] of [
    [2.55, 0x111316],
    [2.4, 0x23262a],
    [2.7, 0x111316],
  ] as const)
    k.tube(
      [
        [-2.8, y, -1.6],
        [-1.2, y - 0.35, -1.5],
        [0, y - 0.45, -1.5],
        [1.2, y - 0.3, -1.5],
        [2.8, y + 0.05, -1.6],
      ],
      0.018,
      hex,
    );
  k.tube(
    [
      [-2.2, 0.03, -1.6],
      [-1.4, 0.03, -1.3],
      [-0.9, 0.03, -1.45],
      [0.2, 0.03, -1.6],
      [0.85, 0.03, -1.75],
      [0.78, 0.5, -2.0],
      [0.85, 0.96, -2.0],
    ],
    0.03,
    0x16181b,
  );
  // One lit run: a data line pulsing magenta along the floor bundle.
  k.tube(
    [
      [-2.2, 0.06, -1.55],
      [-1.4, 0.06, -1.25],
      [-0.9, 0.06, -1.4],
      [0.2, 0.06, -1.55],
      [1.0, 0.06, -1.35],
    ],
    0.008,
    0xe05cff,
    3,
  );
  k.begin("crt-terminal");
  // The terminal on a wall shelf at her right, over the crate: a beige CRT, its screen lit green.
  const tx = 0.45;
  const tz = -1.9;
  k.box(0.7, 0.04, 0.45, 0x3a3226, [tx, 0.98, tz]);
  k.box(0.04, 0.3, 0.04, 0x222222, [tx - 0.3, 0.83, tz - 0.18]);
  k.box(0.04, 0.3, 0.04, 0x222222, [tx + 0.3, 0.83, tz - 0.18]);
  k.box(0.46, 0.4, 0.42, 0xa89c84, [tx, 1.21, tz], [0, -0.3, 0]);
  k.box(0.36, 0.28, 0.01, 0x30ff9a, [tx + Math.sin(-0.3) * 0.215, 1.22, tz + Math.cos(-0.3) * 0.215], [0, -0.3, 0], 2.2);
  // Slice 5: at D it read as a dark cube: rows of text across the screen, and the casing's top edge catching the key.
  for (let r = 0; r < 5; r++) {
    const w = 0.12 + ((r * 37) % 17) / 100;
    const ox = -0.15 + w / 2;
    k.box(w, 0.022, 0.01, 0xe8fff0, [tx + Math.sin(-0.3) * 0.226 + Math.cos(-0.3) * ox, 1.32 - r * 0.045, tz + Math.cos(-0.3) * 0.226 - Math.sin(-0.3) * ox], [0, -0.3, 0], 2.5);
  }
  k.box(0.46, 0.012, 0.012, 0xd8ccff, [tx + Math.sin(-0.3) * 0.21, 1.41, tz + Math.cos(-0.3) * 0.21], [0, -0.3, 0], 1.6);
  k.begin("server-rack");
  // A server rack at the left: a tall black cabinet with rows of status lights.
  // Plan item 767, slice 7: at P this is the left band's whole dressing, and in near-black (0x24272c) with 3 cm LEDs
  // it read as a void (self-light x3 lifted the band's luma 0.079 -> 0.089 only): a gunmetal cabinet, a lit edge of
  // the room's violet down each upright, pale server faces in its bays and bigger lights.
  k.box(0.6, 2.0, 0.6, 0x3a3f48, [-1.25, 1.0, -1.85]);
  for (const x of [-1.535, -0.965]) k.box(0.012, 1.9, 0.012, 0xb48cff, [x, 1.0, -1.545], [0, 0, 0], 1.8);
  for (let r = 0; r < 9; r++) {
    k.box(0.5, 0.12, 0.012, r % 3 === 1 ? 0x6a707a : 0x50565e, [-1.25, 0.4 + r * 0.17, -1.548]);
    for (let c = 0; c < 4; c++) {
      const lit = (r * 7 + c * 3) % 5;
      if (lit > 2) continue;
      k.box(0.05, 0.03, 0.01, lit === 0 ? 0x5ff6e8 : lit === 1 ? 0x40ff70 : 0xff9a30, [-1.45 + c * 0.1, 0.4 + r * 0.17, -1.538], [0, 0, 0], 6);
    }
  }
  // Plan item 767: a stack of monitors at the rack's foot, their screens glowing, and a satellite dish bracketed high
  // on the wall at her right. (Slice 6: once the props drew over the painted flat, the stack at x -2.05..-1.75 stood
  // behind the D list's gun icons as two lit squares: moved in front of the rack, clear of the list.)
  k.begin("monitor-stack");
  const mz = -1.38;
  for (const [x, y, ry, hex] of [
    [-1.3, 0.19, 0.2, 0x40ffd0],
    [-0.98, 0.19, -0.1, 0xe05cff],
    [-1.14, 0.57, 0.05, 0x5ff6e8],
  ] as const) {
    k.box(0.36, 0.36, 0.32, 0x2a2c30, [x, y, mz], [0, ry, 0]);
    // In front of the flat the 1.8x screens read as flat pastel slabs: dimmer, with dark scan rows of text on them.
    const at = (d: number, ox = 0, oy = 0): [number, number, number] => [x + Math.sin(ry) * d + Math.cos(ry) * ox, y + 0.01 + oy, mz + Math.cos(ry) * d - Math.sin(ry) * ox];
    k.box(0.28, 0.22, 0.01, hex, at(0.165), [0, ry, 0], 1.0);
    for (let r = 0; r < 5; r++) {
      const w = 0.08 + ((r * 37 + Math.round(x * 100)) % 11) * 0.012;
      k.box(w, 0.014, 0.004, 0x0c1418, at(0.172, -0.11 + w / 2, 0.075 - r * 0.036), [0, ry, 0]);
    }
  }
  k.begin("satellite-dish");
  const dish = new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, 0.7);
  k.add(dish, 0xb8bcc0, [1.75, 2.25, -2.1], [Math.PI / 2 + 0.5, 0, 0.4]);
  k.cyl(0.012, 0.012, 0.4, STEEL, [1.75, 2.25, -1.9], [Math.PI / 2 + 0.5, 0, 0.4], 6);
  k.box(0.06, 0.4, 0.06, DARK, [1.75, 1.95, -2.25]);
  k.begin("patch-panel");
  patchPanel(k, WALL_AT(0.45, 1.82, 0.8, 0));
  return ["cable-runs", "crt-terminal", "server-rack", "monitor-stack", "satellite-dish", "patch-panel"];
}

function fixer(k: Kit): string[] {
  k.begin("workbench");
  // The workbench at her right, a pegboard of tools over it.
  const bx = 0.6;
  const bz = -1.8;
  k.box(1.2, 0.07, 0.6, 0x8a6440, [bx, 0.9, bz]);
  for (const dx of [-0.54, 0.54]) for (const dz of [-0.24, 0.24]) k.box(0.06, 0.88, 0.06, 0x4a3420, [bx + dx, 0.44, bz + dz]);
  k.box(1.1, 0.04, 0.5, 0x4a3420, [bx, 0.25, bz]);
  k.box(1.3, 0.85, 0.03, 0x9a8a68, [bx, 1.55, bz - 0.32]);
  for (const [dx, dy, w, h, hex] of [
    [-0.4, 0.15, 0.04, 0.38, STEEL],
    [-0.25, 0.1, 0.22, 0.05, 0xc02020],
    [0.05, 0.2, 0.05, 0.3, STEEL],
    [0.3, 0.05, 0.28, 0.1, 0x2a2a2a],
    [-0.1, -0.2, 0.3, 0.04, 0xc8a040],
  ] as const)
    k.box(w, h, 0.03, hex, [bx + dx, 1.55 + dy, bz - 0.29]);
  // A vice on the bench's end.
  k.box(0.14, 0.12, 0.16, 0x3a5a70, [bx + 0.5, 1.0, bz + 0.15]);
  k.begin("charges");
  // The charges: three red sticks taped together, a timer strapped on, its digits lit.
  for (const dx of [-0.05, 0, 0.05]) k.cyl(0.026, 0.026, 0.32, 0xb8221c, [bx - 0.2 + dx, 0.96, bz + 0.1], [0, 0, Math.PI / 2], 10);
  k.box(0.04, 0.09, 0.09, 0x222222, [bx - 0.28, 0.96, bz + 0.1]);
  k.box(0.04, 0.09, 0.09, 0x222222, [bx - 0.12, 0.96, bz + 0.1]);
  k.box(0.12, 0.07, 0.03, 0x111111, [bx - 0.2, 1.0, bz + 0.15]);
  k.box(0.09, 0.035, 0.005, 0xff2a20, [bx - 0.2, 1.0, bz + 0.167], [0, 0, 0], 5);
  k.begin("jerrycans");
  // Two jerrycans at her left.
  for (const [x, z, ry] of [
    [-0.8, -1.2, 0.3],
    // (slice 9: the second can moved from (-1.1, -1.45), the tool chest's spot)
    [-0.5, -1.55, -0.2],
  ] as const) {
    k.box(0.3, 0.45, 0.16, 0x9a2018, [x, 0.225, z], [0, ry, 0]);
    k.box(0.16, 0.04, 0.05, 0x2a2a2a, [x, 0.47, z], [0, ry, 0]);
    k.cyl(0.03, 0.03, 0.06, 0xc8b040, [x + 0.08, 0.48, z], [0, ry, 0], 8);
  }
  // Plan item 767: gas cylinders chained at her far left and an oil drum at her right with a work lamp on it.
  k.begin("gas-cylinders");
  for (const [x, hex] of [
    // Slice 6: 0.35 m nearer her (were -2.15/-1.85), clear of the D list's icons.
    [-1.8, 0x2a6a3a],
    [-1.5, 0x8a8f94],
  ] as const) {
    k.cyl(0.11, 0.11, 1.1, hex, [x, 0.55, -2.05], [0, 0, 0], 14);
    k.add(new THREE.SphereGeometry(0.11, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), hex, [x, 1.1, -2.05]);
    k.cyl(0.03, 0.03, 0.12, 0xc8a040, [x, 1.25, -2.05], [0, 0, 0], 8);
  }
  k.tube(
    [
      [-1.95, 0.8, -1.95],
      [-1.65, 0.76, -1.92],
      [-1.35, 0.8, -1.95],
    ],
    0.012,
    STEEL,
  );
  k.begin("oil-drum");
  k.cyl(0.29, 0.29, 0.88, 0x2a4a7a, [1.6, 0.44, -1.7], [0, 0, 0], 18);
  for (const y of [0.2, 0.68]) k.cyl(0.3, 0.3, 0.03, 0x1a2a40, [1.6, y, -1.7], [0, 0, 0], 18);
  k.cyl(0.08, 0.1, 0.12, 0x2a2a2a, [1.6, 0.94, -1.7], [0, 0, 0], 10);
  k.add(new THREE.SphereGeometry(0.05, 10, 8), 0xfff0c0, [1.6, 1.02, -1.66], [0, 0, 0], 6);
  // Slice 9: the phone's left band (set x -1.5..-0.8, y 0.5-1.9) was near-void for the Fixer: a red rolling tool chest
  // with chrome drawer pulls, a radio on its lid, and a caged work lamp hung over it, glowing.
  k.begin("tool-chest");
  // (z -1.45: at -1.85 a wall of the street behind the set cut it off, as it does the gas cylinders on a phone)
  const tx = -1.15;
  const tz = -1.45;
  k.box(0.5, 0.9, 0.42, 0xa82a1c, [tx, 0.5, tz]);
  k.box(0.54, 0.04, 0.46, 0x3a3a3c, [tx, 0.97, tz]);
  for (let i = 0; i < 5; i++) {
    const y = 0.2 + i * 0.16;
    k.box(0.48, 0.012, 0.01, 0x4a100a, [tx, y + 0.075, tz + 0.212]);
    k.box(0.32, 0.018, 0.02, 0xd8dde2, [tx, y, tz + 0.22]);
  }
  for (const dx of [-0.2, 0.2]) k.cyl(0.04, 0.04, 0.03, 0x1b1c1f, [tx + dx, 0.04, tz + 0.15], [Math.PI / 2, 0, 0], 10);
  k.box(0.24, 0.16, 0.1, 0x3a4a38, [tx + 0.08, 1.07, tz]);
  k.cyl(0.04, 0.04, 0.012, 0xc8a040, [tx + 0.02, 1.07, tz + 0.055], [Math.PI / 2, 0, 0], 12);
  k.box(0.01, 0.3, 0.01, STEEL, [tx + 0.2, 1.3, tz], [0, 0, -0.3]);
  // the work lamp: a cord, its cage, and the bulb inside lit warm
  k.box(0.008, 0.5, 0.008, 0x1b1c1f, [tx - 0.12, 1.85, tz + 0.05]);
  k.cyl(0.07, 0.05, 0.16, 0x2a2a2a, [tx - 0.12, 1.55, tz + 0.05], [0, 0, 0], 10);
  for (const ry of [0, Math.PI / 2]) k.box(0.13, 0.008, 0.008, 0x2a2a2a, [tx - 0.12, 1.47, tz + 0.05], [0, ry, 0]);
  k.add(new THREE.SphereGeometry(0.045, 10, 8), 0xffd890, [tx - 0.12, 1.47, tz + 0.05], [0, 0, 0], 7);
  k.begin("blueprint");
  blueprint(k, WALL_AT(0.42, 1.62, 0.8));
  return ["workbench", "charges", "jerrycans", "gas-cylinders", "oil-drum", "tool-chest", "blueprint"];
}

const BUILD: Record<string, (k: Kit) => string[]> = { ghost, butcher, gunslinger, wirewitch, fixer };

export function buildSetProps(cls: string): SetPropsBuild {
  const k = new Kit();
  const names = BUILD[cls]?.(k) ?? [];
  const body = merge(k.body) ?? new THREE.BufferGeometry();
  return { names: [STOOP_PROP[cls] ?? "", ...names].filter(Boolean), boxes: k.boxes, body, glow: merge(k.glow) };
}
