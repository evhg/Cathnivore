// C13 (docs/design/cathode-combat.md S9.2): Cath on the title, in 3D. Silhouette first, lit from behind: a
// belted charcoal trench with a 12-particle Verlet hem in the wind, dark hair up in a low knot (CATHODE's noir
// look, docs/design/cathode.md section 2), heeled boots, black gloves, a black umbrella (a lathe canopy on 8 ribs,
// rain running off the rib tips) and a cigarette whose ember breathes and puffs smoke every 14 s. Idle: breathing at
// 0.25 Hz and a weight shift every 7 to 11 s. Built once from lathes and tubes (about 14k triangles), 4 materials.
//
// Feet on y = 0 at the group's origin, facing +z, +x her left. The group is placed by render/frontscene.ts.

import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import { CATH_HERO } from "../game/armdress";
import { LAYER_NO_REFLECT } from "./reflection";
import { buildGunDisplay } from "../game/viewmodel";

/** Plan item 140: the painted face's expressions (the title's smirk, the class pick's). */
/** Plan item 957: worried, delighted and wince for the HUD's baked faces (the barks' moods; wince when she's hit). */
export type FaceExpression = "smirk" | "determined" | "wink" | "worried" | "delighted" | "wince";
/** Plan item 422: what her posing hand holds on the pick (each class's signature gun). */
export type HeldProp = "rifle" | "shotgun" | "revolver" | "smg" | "launcher";

export interface FrontCath {
  readonly group: THREE.Group;
  /** World-space points the scene lights and frames from. */
  readonly head: THREE.Object3D;
  readonly ember: THREE.Object3D;
  readonly umbrellaTop: THREE.Object3D;
  update(dt: number, t: number, wind: { x: number; z: number }): void;
  /** The back light's direction in view space (toward the light), for the rim. */
  setRim(viewDir: THREE.Vector3): void;
  /**
   * C14 (S9.5): a 1.2 s class idle, from the next update (or held at `u`, 0..1, for screenshots): ghost glances over
   * her shoulder, butcher rolls her neck, gunslinger squares up, wirewitch twirls the umbrella, fixer checks her cuff.
   */
  play(kind: string, u?: number, seconds?: number): void;
  /**
   * Plan item 180: the class's signature pose, held while she wears it (the audition's pose, kept): a change of class
   * lets the old one go and takes up the new over 300 ms (plan item 278); `instant` cuts (reduced motion, screenshots). null: none.
   */
  stance(kind: string | null, instant?: boolean): void;
  /** Plan item 180: the stance she holds now, its weight (0..1; 1 once the blend is done), how long the last blend took (loop s) and her posing hand. */
  readonly poseState: { kind: string | null; w: number; blendS: number; hand: [number, number, number]; prop: HeldProp | null; gap: number | null; strap: number | null; holster: number | null; joints: string; ready: number; drone: boolean };
  /** Plan item 136: the class idle playing now, how far through it is (0..1) and the gun in her hand, or null. */
  readonly clipState: { kind: string; u: number; prop: HeldProp | null } | null;
  /**
   * Plan item 449: how deep (m) the deepest visible weapon vertex sits inside her coat (rays cast in to the coat's axis
   * from outside it), and which weapon; 0 when none goes in. A check, not drawn: sampled every few vertices.
   */
  weaponInCoat(): { depth: number; gun: string | null; at?: number[] | null };
  /**
   * Plan item 727: how deep (m) the deepest long-hair vertex (sheet and locks) sits inside her coat, and how many of
   * the vertices checked sit more than 4 mm inside it. The collar opening, where the hair tucks in, is skipped.
   */
  hairInCoat(): { depth: number; count: number; verts: number; at: number[] | null };
  /** Plan item 790: with the Ghost's hood up, the drawn hair vertices outside the hood and cowl (bar the face opening). */
  hairOutsideHood(): { depth: number; count: number; verts: number; at: number[] | null };
  /**
   * Plan item 790: hood down, how far (m) each of the sheet's locks stands out over the sheet under it as drawn now
   * (out from the head's axis, at the lock vertex's grid spot), over the vertices on her shoulders and back: the share
   * under 1 mm (a lock lying in the sheet z-fights into flat stepped cards), and the median.
   */
  hairLockLift(): { verts: number; flat: number; median: number };
  /**
   * Plan item 449: the pick's commit: whatever is left of the audition plays out in 350 ms (so she ends on her carry:
   * the shotgun shouldered, the rifle slung, the revolver holstered) and she squares up to the lens, chin up. `yaw`
   * is the lens's bearing in her frame (rad, 0 straight ahead of her; turned toward by up to 0.6).
   */
  ready(yaw?: number): void;
  /** Plan item 449: the world position of the gun in her hand (its group's origin) into `out`; false with none in hand. */
  propWorld(out: THREE.Vector3): boolean;
  /**
   * Plan item 187: where she looks, -1..1 down the title menu (the menu sits to her right of frame): her head turns
   * toward it and tips to the focused row, easing there in about 150 ms (`instant` cuts). `gaze` is the target now.
   */
  look(v: number | null, instant?: boolean): void;
  /** Plan item 872: a glance down (The List scrolled under her): her head tips down and back over GLANCE_S; a call
   *  while one plays is ignored. */
  glance(): void;
  readonly gaze: number;
  /** C14: pulls her rim from the street's pink toward `c` by `w` (0..1): the wardrobe's class colour. */
  /** `keyGain` scales the face key (plan item 505: the landscape title's brighter face). */
  tint(c: THREE.Color, w: number, keyGain?: number): void;
  /** Plan item 16: indoors the umbrella is furled and hangs from her fist, and no rain runs off it. */
  indoors(on: boolean): void;
  /** Plan item 42: the coat's cloth colour (the class pick's outfit swap); null puts her black trench back. */
  coat(c: THREE.Color | null): void;
  /** Plan item 434: the coat's cloth materials (body, sleeves, skirt, collar), for the pick's coat-colour check. */
  readonly coatMats: readonly THREE.Material[];
  /** Plan item 112: the class's kit over the coat (ghost's rifle sling, butcher's apron, gunslinger's holster,
   *  wirewitch's wire rig, fixer's tie); null takes it off. One kit shows at a time. */
  kit(cls: string | null): void;
  /** Plan item 136: every kit shown at once (true) or back to the one she wears, so the warm-up compiles their
   *  shaders before the first class change (one compiled mid-pick stalled the frame). */
  showAllKits(on: boolean): void;
  /** The kit she's wearing (null for none). */
  readonly wearing: string | null;
  /** Plan item 140: repaints her face with this expression (a no-op when it's already showing). Plan item 275:
   *  each expression's map is painted once and kept; `keepBlink` leaves the blink frame as it is (the title's turn). */
  expression(e: FaceExpression, keepBlink?: boolean): void;
  /** Plan item 275: the title's two faces and the blink, for the scene to upload up front. */
  faceMaps(): THREE.Texture[];
  readonly expressionNow: FaceExpression;
  /** Plan item 175: the idle loop now: breath (-1..1), the weight shift (-1..1), the umbrella's sway (rad), blinks so
   *  far and whether the lids are shut this frame. */
  readonly idle: { breath: number; weight: number; sway: number; blinks: number; blinking: boolean; glance: number };
  /** Plan item 175: the shut-eyed face, for the scene to upload up front (not on her first blink). */
  readonly blinkMap: THREE.Texture;
  dispose(): void;
  readonly triangles: number;
  /** Plan item 254: how many of her parts carry the ink line. */
  readonly inkParts: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A lathe from (radius, height) pairs, squashed front to back (a torso is not round). */
function lathe(profile: Array<[number, number]>, segs: number, depth = 0.74): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segs,
  );
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  return g;
}

/** A tapered tube between two points (a limb), capped with spheres at both ends. */
function limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, segs = 12): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(rb, ra, len, segs, 3, true);
  g.translate(0, len / 2, 0);
  const capA = new THREE.SphereGeometry(ra, segs, 6);
  const capB = new THREE.SphereGeometry(rb, segs, 6);
  capB.translate(0, len, 0);
  const merged = mergeGeos([g, capA, capB]);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  merged.applyQuaternion(q);
  merged.translate(a.x, a.y, a.z);
  return merged;
}

/**
 * Plan item 319 slice 38: one smooth tube through `pts` whose radius eases through `rad` (one per point), rounded
 * at the tip. A finger built as capsules chained joint to joint showed every cap as a bead under a gloss line.
 */
function taperTube(pts: THREE.Vector3[], rad: number[], segs: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts);
  const n = 12;
  const g = new THREE.TubeGeometry(curve, n, 1, segs, false);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    curve.getPointAt(u, c);
    const f = u * (rad.length - 1);
    const k = Math.min(rad.length - 2, Math.floor(f));
    const r = rad[k]! + (rad[k + 1]! - rad[k]!) * (f - k);
    for (let j = 0; j <= segs; j++) {
      const idx = i * (segs + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  const tip = new THREE.SphereGeometry(rad[rad.length - 1]!, segs, 6);
  const end = pts[pts.length - 1]!;
  tip.translate(end.x, end.y, end.z);
  const base = new THREE.SphereGeometry(rad[0]!, segs, 6);
  base.translate(pts[0]!.x, pts[0]!.y, pts[0]!.z);
  const out = mergeGeos([g, tip, base]);
  g.dispose(); tip.dispose(); base.dispose();
  return out;
}

/**
 * A body part turned along a→b with a radius profile (t from 0 at a to 1 at b), squashed to `depth` front to back
 * around `up` (a thigh is wider than deep). Closed at both ends.
 */
function turned(a: THREE.Vector3, b: THREE.Vector3, profile: Array<[number, number]>, segs: number, depth = 1, twist = 0): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const pts = [new THREE.Vector2(0.0005, 0)];
  for (const [t, r] of profile) pts.push(new THREE.Vector2(r, t * len));
  pts.push(new THREE.Vector2(0.0005, len));
  const g = new THREE.LatheGeometry(pts, segs);
  g.scale(1, 1, depth);
  if (twist) g.rotateY(twist);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  g.computeVertexNormals();
  return g;
}

/** The radius of a `turned` profile at t (linear between its points). */
function profR(profile: ReadonlyArray<readonly [number, number]>, t: number): number {
  for (let i = 0; i < profile.length - 1; i++) {
    const [t0, r0] = profile[i]!;
    const [t1, r1] = profile[i + 1]!;
    if (t <= t1) return r0 + ((r1 - r0) * (t - t0)) / (t1 - t0 || 1);
  }
  return profile[profile.length - 1]![1];
}

/**
 * Plan item 319: a cuff strap, a 1.4 cm leather band 2.5 mm proud of a sleeve of radius `r` (squashed to `depth`
 * like the sleeve's `turned`), centred on `at` along `dir`, its edges eased in.
 */
function cuffBand(at: THREE.Vector3, dir: THREE.Vector3, r: number, depth: number, segs: number): THREE.BufferGeometry {
  const h = 0.007;
  const a = at.clone().addScaledVector(dir, -h);
  const b = at.clone().addScaledVector(dir, h);
  return turned(a, b, [[0, r + 0.0006], [0.15, r + 0.0025], [0.85, r + 0.0025], [1, r + 0.0006]], segs, depth);
}

/** Plan item 227: the baked wool normal maps, by name and size (null where there is no 2D canvas). */
const WOOL_CACHE = new Map<string, THREE.CanvasTexture | null>();

/**
 * Plan item 319 slice 24: the face's lids and lips as smooth bumps on the unit skull (amp, cx, cy, rx, ry, mirrored
 * to both sides), shared by the skull's displacement and the face shader's relief shade, so the two never drift.
 */
const FACE_RELIEF: ReadonlyArray<readonly [number, number, number, number, number, boolean]> = [
  // The upper lid between the lash line (the painted eye's top, y 0.165) and the crease: a fold whose lower half,
  // turned down toward the lashes, lies in shade, then the crease itself, then the brow bone catching the light.
  [0.03, 0.4, 0.2, 0.24, 0.06, true],
  [-0.014, 0.41, 0.255, 0.22, 0.032, true],
  // The mouth's corners tuck in.
  [-0.012, 0.235, -0.47, 0.07, 0.06, true],
  // The upper lip leans out at its top (the philtrum's foot) and turns down into the mouth's line.
  [0.03, 0, -0.415, 0.28, 0.07, false],
  // The mouth's line.
  [-0.014, 0, -0.475, 0.26, 0.03, false],
  // The lower lip, fuller, its top turned up to the light.
  [0.04, 0, -0.53, 0.25, 0.08, false],
  // The hollow under the lower lip. Plan item 319 slice 33: half as deep (-0.02), since with the lip's underside and
  // the painted shade it drew a grey patch under her mouth like a goatee.
  [-0.01, 0, -0.63, 0.2, 0.065, false],
];
/** How strongly the relief's slope (a soft top light) and its dips (cavity) shade the face. */
const RELIEF_SLOPE = 0.75;
const RELIEF_CAVITY = 2.2;
/**
 * Plan item 319 slice 95: the nose's key shade. The key comes from the lens's left (her right, -x on the skull), so
 * the nose's +x flank and its underside turn from it. `NOSE_KEY_X` is the skull's z/x scale (its slopes in metres).
 */
const NOSE_KEY_X = 0.088 / 0.072;
const NOSE_SHADE = 0.5;
/** Plan item 319 slice 100: the nose ridge's reach above its centre (skull units; was 0.26, up to the brows). */
const NOSE_UP = 0.17;
const NOSE_LIGHT = 0.12;
/** The nose's cast shadow: its depth, and the key's climb (height per unit across the skull) it is marched along. */
const NOSE_CAST = 0.24;
// A lower climb than the key's own (0.75 / 0.67 / NOSE_KEY_X): at the key's height the shadow hid under the tip.
const NOSE_CAST_SLOPE = 0.45;
/** Plan item 319 slice 74: the side-swept fringe's line on the forehead (skull metres, x her left), parting to temple. */
const FRINGE: ReadonlyArray<readonly [number, number]> = [[-0.008, 0.062], [-0.036, 0.053], [-0.058, 0.036]];
/** Plan item 319 slice 96: its shadow on the forehead: how far below its centre line (m: the lock is about 3 cm wide, so
 * its lower edge lies 13-16 mm below), its widest stroke, its depth. */
const FRINGE_SHADE = { drop: 0.017, width: 0.012, alpha: 0.26 };
/** Plan item 872: the face's own key (view space: from her right, a little above, half toward the lens), and its split:
 * the shade side's light, the lit side's, and where along n.l the turn starts and ends. */
const FACE_KEY = "-0.8, 0.1, 0.5";
const FACE_SPLIT = ["0.42", "1.1", "-0.05", "0.8"] as const;
/** Plan item 872: the rain's cool rim on the far cheek's edge (linear RGB, added). */
const FACE_RAIN_RIM = "vec3( 0.05, 0.09, 0.15 )";
/** Plan item 872: the painted ink (liner, lashes, pupil: albedo luminance under 0.1) a step deeper, and deeper again in
 * the shade, so each eye keeps its 3:1 on the cheek beside it once the split darkens the far cheek. */
const FACE_INK = "0.78";
/** Plan item 872: how far the split's normal leans to the skull's smooth ellipsoid (vEllN, set on the face material): the
 * phone's coarser skull turned the split into a hard seam down the chin. */
const FACE_SMOOTH = "0.85";

/** Merges non-indexed copies of geometries that share position and normal attributes. */
function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const p of parts) n += p.attributes.position!.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  // Plan item 319 slice 91: a colour attribute (the hood's fold shade) survives the merge; parts without one are white.
  const col = parts.some((p) => p.attributes.color) ? new Float32Array(n * 3).fill(1) : null;
  let o = 0;
  for (const p of parts) {
    if (!p.attributes.normal) p.computeVertexNormals();
    pos.set(p.attributes.position!.array as Float32Array, o * 3);
    nor.set(p.attributes.normal!.array as Float32Array, o * 3);
    if (col && p.attributes.color) col.set(p.attributes.color.array as Float32Array, o * 3);
    o += p.attributes.position!.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  if (col) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/**
 * Plan item 254: the toon ramp. Three flats (shadow, mid, light) with a soft edge a few hundredths wide, so the band
 * lines are drawn, not stair-stepped, at any size.
 */
const INK_BAND = /* glsl */ `
float inkBand( float x ) {
  return mix( 0.4 * smoothstep( 0.08, 0.14, x ), 0.9, smoothstep( 0.45, 0.52, x ) );
}
// Plan item 319: wool's flats, the same levels with wide shoulders. Its weave and nap live in the normal map, and
// the hard steps above cut that noise into hard dark dashes all over the coat (the critique's plastic streaks).
float inkBandWool( float x ) {
  return mix( 0.4 * smoothstep( 0.0, 0.3, x ), 0.9, smoothstep( 0.32, 0.7, x ) );
}`;
const TOON_PHYSICAL = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  "float dotNL = saturate( dot( geometryNormal, directLight.direction ) );",
  "float dotNL = inkBand( saturate( dot( geometryNormal, directLight.direction ) ) );",
);
const TOON_WOOL = TOON_PHYSICAL.replace("inkBand(", "inkBandWool(");
/**
 * Plan item 319 slice 97: skin wraps the street's direct light (light scatters under it), so a light from her side no
 * longer draws its terminator as a hard line down the middle of her lower face: the chin's front is nearly flat to the
 * lens, so a side light's n.l changed sign across its midline (a lit half and a shaded half split at the nose's tip at
 * the D pick). The wrap moves the turn round past the face's side, where the planes and the far jaw take it.
 */
const SKIN_WRAP = 0.6;
const SKIN_PHYSICAL = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  "float dotNL = saturate( dot( geometryNormal, directLight.direction ) );",
  `float dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + ${SKIN_WRAP.toFixed(2)} ) / ${(1 + SKIN_WRAP).toFixed(2)} );`,
);

/**
 * Plan item 254: the ink line, an inverted hull. Each outlined part draws once more, back faces only, pushed out
 * along its normal by a fixed width in screen pixels (in clip space, so it is the same line at any distance), in
 * near-black ink. Where her arm crosses her coat the hull shows between them too: the drawn contour of a figure.
 */
const INK_VERT = /* glsl */ `
uniform vec2 uInk;
attribute vec3 inkNormal;
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  // Plan item 319 slice 64: the hull sits 6 mm behind its part, so it shows only where the part ends against
  // something farther (its silhouette), not in a crease inside it: the nose's far flank pushed its back faces out
  // over the near cheek as a dotted dark line beside the nose (the critique's 'slash' at P).
  mv.xyz += normalize( mv.xyz ) * 0.006;
  vec4 clip = projectionMatrix * mv;
  vec2 d = ( projectionMatrix * vec4( normalize( normalMatrix * inkNormal ), 0.0 ) ).xy;
  float l = length( d );
  clip.xy += ( l > 1e-5 ? d / l : vec2( 0.0 ) ) * uInk * clip.w;
  gl_Position = clip;
}`;
const INK_FRAG = /* glsl */ `
uniform vec3 uInkColor;
void main() {
  gl_FragColor = vec4( uInkColor, 1.0 );
}`;
/** The line's width in CSS pixels at a 900 px tall view (1.5 px at D, as the plan asks), scaled with the view. */
const INK_PX = 1.5;
/** Plan item 319 slice 102: the line on skin (her face, neck and hands' skin parts): warm sepia, and its width.
 *  Slice 104: a deeper sepia (#9a6250 -> #6a4032), about the neck's shade under her jaw: where the jaw's hull crossed
 *  her throat the lighter sepia broke into a dotted pale line, read as a gold chain under her chin at the D title. */
const INK_SKIN = 0x6a4032;
const INK_SKIN_W = 0.8;
/** Plan item 543: the long hair's strand-aligned gloss (times the face key). */
const HAIR_ANISO = 0.5;
/** Plan item 254: the hair shine band's strength (times the face key and the strands' colour). */
// Plan item 289: 2.4 -> 1.6, the crown's band a gloss line rather than a pale patch by the parting.
const HAIR_SHINE = 1.6;
/** The outlined parts: her largest body meshes, at most this many (the draw-call budget: +12). */
const INK_MAX = 12;

/**
 * Plan item 319: the hull's push direction, one normal per point in space. Where a part's normals split (a lapel's
 * bevel, a hair lock's edge, the hood's rim, every seam of a lathe) each copy of a vertex was pushed its own way, so
 * the hull tore open there and the lit body and the street showed through as white specks and notches along the
 * line (critique, 11-12 13:40). Every copy at one position now takes the average of their normals.
 */
function inkNormals(g: THREE.BufferGeometry): void {
  if (g.attributes.inkNormal) return;
  const pos = g.attributes.position!;
  const nor = g.attributes.normal!;
  const q = (v: number) => Math.round(v * 2e4);
  const sum = new Map<string, [number, number, number]>();
  const keys: string[] = [];
  for (let i = 0; i < pos.count; i++) {
    const k = `${q(pos.getX(i))},${q(pos.getY(i))},${q(pos.getZ(i))}`;
    keys.push(k);
    const a = sum.get(k) ?? [0, 0, 0];
    a[0] += nor.getX(i);
    a[1] += nor.getY(i);
    a[2] += nor.getZ(i);
    sum.set(k, a);
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const a = sum.get(keys[i]!)!;
    const l = Math.hypot(a[0], a[1], a[2]);
    // A knife edge whose two sides cancel (a card's front and back) keeps its own normal.
    if (l < 1e-4) {
      out[i * 3] = nor.getX(i);
      out[i * 3 + 1] = nor.getY(i);
      out[i * 3 + 2] = nor.getZ(i);
    } else {
      out[i * 3] = a[0] / l;
      out[i * 3 + 1] = a[1] / l;
      out[i * 3 + 2] = a[2] / l;
    }
  }
  g.setAttribute("inkNormal", new THREE.BufferAttribute(out, 3));
}

/**
 * Plan item 363: the coat's key and satin. Wool lit by the street alone read as a black hole under her lit face
 * (her coat's albedo is near black, so the street's lamps barely touch it). A warm, wide key from the lens's upper
 * left lifts the cloth by its own colour, and a satin sheen (a soft half-vector highlight on the weave's broad
 * normal, not its fine nap) catches the crests of the folds, the belt's roll and the shoulders that face that key.
 * The skirt's fold shade (its vertex colours) darkens it again in the folds' troughs, so the folds read.
 */
/** Plan item 456: the coat key's strength on the title (item 427's pick still eases it to 0.15). */
const COAT_KEY_TITLE = 0.25;

const COAT_KEY = `{
  vec3 cn = normalize( mix( nonPerturbedNormal, normal, 0.35 ) );
  vec3 kd = normalize( vec3( -0.8, 0.25, 0.4 ) );
  float kw = pow( saturate( dot( cn, kd ) * 0.75 + 0.25 ), 1.4 );
  float sat = smoothstep( 0.8, 0.97, dot( cn, normalize( kd + vec3( 0.0, 0.0, 1.0 ) ) ) );
  totalEmissiveRadiance += uCoatKey * ( 5.0 * kw * diffuseColor.rgb * vec3( 1.0, 0.9, 0.8 ) + 0.1 * sat * vec3( 1.0, 0.93, 0.86 ) );
}`

/**
 * Plan item 427: the coat as cloth, not clay. Wool lit evenly read as one flat grey: real cloth in rain is uneven.
 * Its nap catches light in soft patches (two octaves of value noise in the part's own space, so the pattern rides
 * on the cloth as she moves, 9-21 cycles a metre: coarse enough not to shimmer the way item 227's fine rib did),
 * the hem is darker where the rain has wicked up from the street to an uneven tide line about 0.65 m up, with wet fingers reaching higher (wet wool
 * is darker and glossier), and the tops of her shoulders catch the street's top light as a soft sheen.
 * `vClothH` is height above her feet in her own frame; `uClothInv` is her group's inverse world matrix.
 */
const CLOTH_VERT_PARS = /* glsl */ `
uniform mat4 uClothInv;
varying vec3 vClothP;
varying float vClothH;`;
const CLOTH_VERT = /* glsl */ `
vClothP = position;
vClothH = ( uClothInv * modelMatrix * vec4( transformed, 1.0 ) ).y;`;
const CLOTH_FRAG_PARS = /* glsl */ `
uniform float uCloth;
varying vec3 vClothP;
varying float vClothH;
float clothHash( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
float clothNoise( vec3 p ) {
  vec3 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( mix( clothHash( i ), clothHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( clothHash( i + vec3( 0, 1, 0 ) ), clothHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( clothHash( i + vec3( 0, 0, 1 ) ), clothHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( clothHash( i + vec3( 0, 1, 1 ) ), clothHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ),
    f.z );
}`;
const CLOTH_FRAG = /* glsl */ `
float clothWet = 0.0;
float clothShade = 1.0;
{
  // Soft patches of nap, contrast-stretched (raw value noise sits near its middle).
  float mott = smoothstep( 0.2, 0.8, clothNoise( vClothP * 8.0 ) * 0.65 + clothNoise( vClothP * 19.0 + 7.1 ) * 0.35 );
  // Rain wicking up from the street: an uneven tide line with wet fingers reaching up the skirt.
  float finger = smoothstep( 0.45, 0.9, clothNoise( vClothP * vec3( 30.0, 2.2, 30.0 ) + 3.3 ) );
  float tide = 0.64 + ( clothNoise( vClothP * vec3( 12.0, 2.0, 12.0 ) ) - 0.5 ) * 0.14 + finger * 0.3;
  clothWet = 1.0 - smoothstep( tide - 0.1, tide + 0.02, vClothH );
  float shade = mix( 0.6, 1.35, mott ) * mix( 1.0, 0.36, clothWet );
  #ifdef CLOTH_SKIRT
  {
    // Topstitched panel seams down the skirt (the lathe's axis is her spine): the back and side seams and two
    // princess seams in front, each a soft groove with a stitch line of short dashes a few millimetres beside it.
    float ang = atan( vClothP.x, vClothP.z );
    float r = length( vClothP.xz );
    float best = 9.0;
    for ( int i = 0; i < 5; i++ ) {
      float sa = i == 0 ? 3.14159 : i == 1 ? 1.62 : i == 2 ? -1.62 : i == 3 ? 0.52 : -0.52;
      float d = abs( mod( ang - sa + 3.14159, 6.28318 ) - 3.14159 ) * r;
      best = min( best, d );
    }
    float aa = max( fwidth( best ), 1e-4 );
    float groove = 1.0 - smoothstep( 0.0015, 0.0015 + aa * 1.5, best );
    float stitchLine = 1.0 - smoothstep( 0.0008, 0.0008 + aa * 1.5, abs( best - 0.006 ) );
    float dash = step( 0.45, fract( vClothP.y * 160.0 ) );
    float below = 1.0 - smoothstep( 0.02, 0.05, vClothP.y );
    shade *= 1.0 - below * ( 0.45 * groove - 0.35 * stitchLine * dash );
  }
  #endif
  clothShade = mix( 1.0, shade, uCloth );
}`;
/** The coat's albedo is near black: its look is the sheen, rim and key, so the cloth scales all of its light. */
const CLOTH_OUT = "outgoingLight *= clothShade;\n#include <opaque_fragment>";
/** Plan item 427: wet wool's gloss on the hem and the shoulders' top light, added with the coat's key. */
const CLOTH_SHEEN = `{
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  vec3 cn2 = normalize( mix( nonPerturbedNormal, normal, 0.5 ) );
  float top = smoothstep( 0.3, 0.85, dot( cn2, upV ) ) * smoothstep( 1.22, 1.38, vClothH );
  float gl = smoothstep( 0.55, 0.95, dot( cn2, normalize( normalize( vViewPosition ) + upV ) ) );
  totalEmissiveRadiance += uCloth * ( 0.16 * top * vec3( 1.0, 0.95, 0.88 ) + 0.12 * clothWet * gl * vec3( 0.9, 0.93, 1.0 ) );
}`;

/** Plan item 319: each coat part's value against the class colour (the body 1). */
/** Plan item 319 slice 102: where a sleeve's wool rim band begins (the coat's own is 0.06). */
export const SLEEVE_WOOL_FROM = 0.45;

export const COAT_TONE = { sleeve: 0.8, collar: 0.48, facing: 0.42 } as const;

export function buildFrontCath(phone: boolean): FrontCath {
  const group = new THREE.Group();
  group.name = "front-cath";
  const S = phone ? 0.6 : 1; // segment scale on phone
  const seg = (n: number) => Math.max(6, Math.round(n * S));

  // ---- materials (4) ----
  // Plan item 227: wool, not plastic. Matte (roughness 0.86), a low sheen and only a light clearcoat for the rain
  // (the old 0.85 clearcoat over 0.6 roughness lit the trench like a moulded shell).
  const coatMat = phone
    ? new THREE.MeshStandardMaterial({ color: 0x24262c, roughness: 0.84, metalness: 0 })
    : new THREE.MeshPhysicalMaterial({ color: CATH_HERO.trench, roughness: 0.86, metalness: 0, clearcoat: 0.22, clearcoatRoughness: 0.5, sheen: 0.2, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x6a7080) }); // item 456: sheen 0.32 -> 0.2, charcoal not satin
  // Plan item 227: the cloth baked once into a normal map, untiled, laid on the lathe's (around, up) UV: a gabardine
  // twill and wool's uneven nap everywhere, and the folds a real coat has where it is held, gathered under the belt,
  // creased at the elbow, turned at the hem. `bands` is the fold height at (u, v) on top of the weave.
  const woolNormal = (W: number, bands: (u: number, v: number) => number, seed: number) => {
    const H = W;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    if (!g) return null;
    let sd = seed;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    // Value noise on a wrapping lattice, three octaves: the nap.
    const lat = (n: number) => {
      const a = new Float32Array(n * n);
      for (let i = 0; i < a.length; i++) a[i] = rnd();
      return (x: number, y: number) => {
        const fx = x * n;
        const fy = y * n;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const v = (i: number, j: number) => a[(((j % n) + n) % n) * n + (((i % n) + n) % n)]!;
        const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx;
        const bot = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
        return top + (bot - top) * sy;
      };
    };
    const n1 = lat(24);
    const n2 = lat(64);
    const n3 = lat(160);
    const h = new Float32Array(W * H);
    // Plan item 319 slice 31: a rib every 8 px at a third of its old depth. At 4 px and 0.35 the twill beat against
    // the screen's pixels into broad diagonal moiré across the coat at D (critique, 11-12 08:35); the nap and the
    // soft wool bands now carry the cloth, and the rib only a fine grain up close.
    const twill = W / 8;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const v = y / H;
        const nap = n1(u, v) * 0.9 + n2(u, v) * 0.55 + n3(u, v) * 0.35;
        const rib = 0.5 + 0.5 * Math.sin(((x + y * 0.6) / W) * Math.PI * 2 * twill);
        h[y * W + x] = rib * 0.12 + nap * 1.1 + bands(u, v) * 6;
      }
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const at = (xx: number, yy: number) => h[Math.min(H - 1, Math.max(0, yy)) * W + ((xx + W) % W)]!;
        const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5;
        const dy = (at(x, y + 1) - at(x, y - 1)) * 0.5;
        const il = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const o = (y * W + x) * 4;
        img.data[o] = (-dx * il * 0.5 + 0.5) * 255;
        img.data[o + 1] = (-dy * il * 0.5 + 0.5) * 255;
        img.data[o + 2] = (il * 0.5 + 0.5) * 255;
        img.data[o + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  // Baked once a page (the title, the pick and the warm-up build her more than once).
  const woolCached = (key: string, W: number, bands: (u: number, v: number) => number, seed: number) => {
    const k = `${key}:${W}`;
    if (!WOOL_CACHE.has(k)) WOOL_CACHE.set(k, woolNormal(W, bands, seed));
    return WOOL_CACHE.get(k) ?? null;
  };
  const bump = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
  // The coat's lathe runs hem (v 0) to collar (v 1) over 15 profile rows: the belt is row 6, the hem fold row 1.
  const BELT_V = 6 / 14;
  const HEM_V = 1 / 14;
  const coatBands = (u: number, v: number) => {
    const a = u * Math.PI * 2;
    // Gathered under the belt: short vertical ridges above and below it, fading out from the belt.
    // Irregular (two beating frequencies), and only a hand's width either side, so they read as cloth, not ribs.
    const gather = (Math.sin(a * 31 + Math.sin(a * 7) * 2.2) * 0.6 + Math.sin(a * 53 + 1.1) * 0.4) * bump(v - BELT_V, 0.03) * (1 - bump(v - BELT_V, 0.01));
    // Drape: long soft folds falling from the belt, wider and deeper toward the hem.
    const below = Math.max(0, Math.min(1, (BELT_V - v) / BELT_V));
    const drape = Math.sin(a * 9 + 1.7 + Math.sin(a * 3 + v * 5) * 0.9) * below * below * 0.8;
    // Drag lines across the back and chest above the belt (the cloth pulled to the shoulders).
    const drag = v > BELT_V ? Math.sin(a * 5 + v * 26) * bump(v - 0.7, 0.12) * 0.25 : 0;
    // The turned hem: a ridge at the fold and its stitch line a finger above.
    const hem = bump(v - HEM_V, 0.012) * 0.9 - bump(v - (HEM_V + 0.03), 0.004) * 0.35;
    return gather * 0.45 + drape * 2.2 + drag + hem;
  };
  // A sleeve's UV runs shoulder (v 0) to cuff (v 1) with the elbow at v 0.5, whether it is one tube (her umbrella
  // arm) or two bones (her left): creases bunch at the elbow, a seam turns the cuff back.
  const sleeveBands = (u: number, v: number) => {
    const a = u * Math.PI * 2;
    // Elbow creases: rings that wander, deepest on the inside of the bend and fading round the outside.
    const inner = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.cos(a - Math.PI), 2);
    const crease = (Math.sin(v * 90 + Math.sin(a * 2) * 1.8) * 0.5 + 0.5) * bump(v - 0.5, 0.08) * inner;
    // Drag lines from the elbow down the forearm, and the cuff's turn-back seam.
    const drag = Math.sin(a * 3 + v * 30) * bump(v - 0.68, 0.08) * 0.3;
    const seam = -bump(v - 0.93, 0.006) * 0.5;
    return crease * 1.4 + drag + seam;
  };
  const clothNormal = woolCached("coat", phone ? 256 : 512, coatBands, 11);
  const sleeveNormal = woolCached("sleeve", phone ? 128 : 256, sleeveBands, 29);
  if (clothNormal) {
    coatMat.normalMap = clothNormal;
    coatMat.normalScale.set(0.75, 0.75);
  }
  // Gloves, boots, hair and the umbrella: near-black with a wet sheen.
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.32, metalness: 0.05 });
  // Plan item 319: her gloves are soft kid leather, a touch warmer and less glossy than the belt and umbrella, so the
  // fingers read as a hand in leather, not black clumps of patent (the critique's 'black-clump gloves').
  // Slice 88: oxblood kid, not near-black (the 11-18 17:10 critique: each glove a black lump that merged into the
  // charcoal sleeve, so neither hand read as fingers); the game's one red accent, deep enough to stay noir.
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x5a1820, roughness: 0.46, metalness: 0.03 });
  // Hair: combed-back strands as a streaked colour and roughness map (a shine band reads as hair, not a helmet).
  const strands = (() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 128;
    const g = c.getContext("2d");
    if (g) {
      g.fillStyle = "#2a1c17";
      g.fillRect(0, 0, 64, 128);
      let sd = 7;
      const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 90; i++) {
        const x = rnd() * 64;
        const l = 40 + rnd() * 30;
        g.fillStyle = `rgba(${rnd() < 0.5 ? "90,64,52" : "10,6,5"},${0.25 + rnd() * 0.35})`;
        g.fillRect(x, 0, 0.6 + rnd() * 1.2, 128);
        void l;
      }
      // Plan item 140: a shine band across the strands, a third of the way down (the crown on the cap, the
      // shoulders on the long hair), broken by the strands so it reads as glossy hair, not a painted stripe.
      // Plan item 289: a narrow, cool gloss line (a 40-texel beige wash read as a blonde streak down her coat).
      const band = g.createLinearGradient(0, 36, 0, 52);
      band.addColorStop(0, "rgba(196,170,164,0)");
      band.addColorStop(0.5, "rgba(196,170,164,0.5)");
      band.addColorStop(1, "rgba(196,170,164,0)");
      g.fillStyle = band;
      for (let x = 0; x < 64; x += 1) {
        const w = 0.45 + 0.55 * rnd();
        const dy = (rnd() - 0.5) * 5;
        g.globalAlpha = w;
        g.fillRect(x, 36 + dy, 1, 16);
      }
      g.globalAlpha = 1;
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
    return t;
  })();
  const hairMat = new THREE.MeshPhysicalMaterial({ color: 0x9a8678, map: strands, roughness: 0.38, metalness: 0, sheen: 0.6, sheenRoughness: 0.3, sheenColor: new THREE.Color(0x7a5a48) });
  const skinMat = new THREE.MeshStandardMaterial({ color: CATH_HERO.skin, roughness: 0.55, metalness: 0 });
  const mats: THREE.Material[] = [coatMat, blackMat, gloveMat, hairMat, skinMat];
  // Plan item 427: the coat's hardware is polished gunmetal, not more black leather: the buttons and the belt buckle
  // catch the street's light as small metal glints, dark enough to hold on the title's lit grey coat (pale nickel sank into it).
  const hardwareMat = new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.2, metalness: 0.9 });
  mats.push(hardwareMat);
  const coatMats: (THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial)[] = [coatMat];
  const coat0 = coatMat.color.clone();
  // Plan item 319 (critique 2026-11-18: 'a one-tone grey coat, wants 3+ tones'): a tailored trench reads by its
  // facings, so each part of the coat takes the class colour at its own value: the body (skirt) full, the sleeves a
  // step down, the collar's undercollar and the lapels' facing (with the epaulettes, on coatMat) a clear step darker,
  // so the lapels' break and the collar read as shapes against the chest. The belt stays black leather.
  const coatTone = new Map<THREE.Material, number>([[coatMat, COAT_TONE.facing]]);
  const toneCoat = (c: THREE.Color | null) => {
    for (const m of coatMats) m.color.copy(c ?? coat0).multiplyScalar(coatTone.get(m) ?? 1);
  };
  // The back light's rim (S9.2 "lit from behind"): a Fresnel edge in --neon-pink, strongest on the side facing
  // the light, with a cool cyan edge on the far side. The street's real lights add to it; the rim is what
  // makes her read as a silhouette against the neon at any framing.
  // Plan item 319 slice 46: the hair's rim under a hood (1 bare-headed): the hood blocks the back light, so the
  // hair's outline lit a pale line against the hood's dark lining.
  const hairRimU = { uHairRim: { value: 1 }, uHairHood: { value: 0 } };
  const rimU = {
    uRimDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
    // Plan item 82: a stronger rim on a phone, where she stands small in the lower half under the menu.
    // Plan item 89: stronger at D too, so her hair and profile read against the street (1.1 left a silhouette).
    uRimA: { value: new THREE.Color(1.0, 0.3, 0.52).multiplyScalar(phone ? 1.5 : 1.45) },
    uRimB: { value: new THREE.Color(0.1, 0.55, 0.8).multiplyScalar(phone ? 0.45 : 0.4) },
    // Plan item 140: a warm face key from the lens's upper left (view space, so it follows every framing), on her
    // skin and face only: the street's pink washed her face to a flat oval. A soft wrap keeps the far cheek modelled.
    uKeyDir: { value: new THREE.Vector3(-0.45, 0.5, 0.75).normalize() },
    // Plan item 148: a step brighter, the noir poster's lit face (mean luminance 0.22 -> 0.25 at D).
    uKey: { value: new THREE.Color(1.0, 0.86, 0.74).multiplyScalar(phone ? 1.45 : 1.3) },
    // Plan item 363: the coat's own key, a warm low light on the wool from the lens's left and a satin sheen on the
    // folds that face it, so her shoulders, arms, belt and hem read against the night instead of one black mass.
    // Plan item 456: 0.25 on the title (at 1 it lifted the charcoal trench to a pale grey satin, the brightest thing
    // on a noir street; cathode.md 2 asks for a charcoal trench): the folds still catch it, the cloth reads dark.
    uCoatKey: { value: COAT_KEY_TITLE },
    // Plan item 427: the cloth's nap, wet hem and shoulder sheen (0 turns it off), and her frame for its heights.
    uCloth: { value: 1 },
    uClothInv: { value: new THREE.Matrix4() },
  };
  const rimA0 = rimU.uRimA.value.clone();
  const key0 = rimU.uKey.value.clone();
  const tmpC = new THREE.Color();
  const rimify = (m: THREE.MeshStandardMaterial, gain: number, key = 0, glint = 0, shine = 0, hair = false, skin = 0, edge: "flat" | "wool" | "leather" = "flat", inside = 1, woolFrom = 0.06) => {
    // Plan item 275: on the face (the material with catch-lights) the key falls in planes, as a portrait's light does:
    // the planes turned from it (under the cheekbone, the far cheek, the jaw's side) step down to a little over half,
    // so the face is modelled by the mesh's planes rather than lit as one smooth oval.
    // Plan item 319: a softer step (0.4-0.62 -> 0.3-0.68) on the denser skull, whose finer curves the hard step cut
    // into dark bands beside the mouth. Slice 9: wider again (0.1-0.85): the step still drew the jaw as a polygon.
    // Plan item 319 slice 105: the steps follow the skull's smooth ellipsoid as much as item 872's split does
    // (`FACE_SMOOTH`): on the raw normal the nose and chin ridges cut the phone title's frontal face into a lit half
    // and a shaded half down the centre line (the 12-10 critique: 'a hard light/dark edge down the nose').
    const planes = glint > 0 ? ` * ( 0.45 + 0.55 * smoothstep( 0.1, 0.85, dot( normalize( mix( normal, normalize( vEllN ), ${FACE_SMOOTH} ) ), uKeyDir ) ) )` : "";
    // Plan item 319 slice 13: on the face the key wraps further round (a skin's soft light: 0.5 + 0.5 * n.l, power 1.2),
    // so the cheek and jaw turned from it fall to a warm half-light instead of nothing, which drew a dirty brown band
    // down the far cheek in three-quarter view. The rest of her keeps the narrower wrap.
    const wrap = glint > 0 ? "pow( saturate( dot( normal, uKeyDir ) * 0.5 + 0.5 ), 1.2 )" : "pow( saturate( dot( normal, uKeyDir ) * 0.7 + 0.3 ), 1.5 )";
    let keyTerm = key > 0 ? `totalEmissiveRadiance += ${key.toFixed(2)} * uKey * diffuseColor.rgb * ${wrap}${planes};` : "";
    // The face's catch-lights (#fffaf4, the only texels this white in linear: the sclera is 0.75) mirror the key, so
    // the eyes hold a bright point under the street's grade.
    if (glint > 0) keyTerm += `\ntotalEmissiveRadiance += ${glint.toFixed(2)} * uKey * smoothstep( 0.86, 0.9, min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ) );`;
    // Plan item 254: the hair's shine band, an illustrator's highlight: a hard-edged band across the crown where the
    // hair turns to face the lens and the key (view-space normal half way up), broken by the strands' own map, so
    // her hair reads as glossy dark hair under the flats rather than a matte brown shell.
    // Plan item 319: the band is the strands' own colour brightened (it was that plus a flat grey, which where the
    // cap shows between the front locks drew a smooth pale-grey arc by the parting), so it reads as warm brown gloss.
    if (shine > 0)
      keyTerm += `\n{ float up = dot( normal, normalize( vec3( uKeyDir.x * 0.4, 0.62, 0.78 ) ) ); float ring = smoothstep( 0.82, 0.85, up ) * ( 1.0 - smoothstep( 0.89, 0.92, up ) ); totalEmissiveRadiance += ${shine.toFixed(2)} * ring * uKey * diffuseColor.rgb * 2.2; }`;
    // Plan item 543: the long hair's gloss runs along its strands (Kajiya-Kay, as hair shading does): the strand's
    // direction is the surface's d(position)/dv (the locks' and the sheet's v runs root to tip), and the highlight is
    // where that direction sits square to the half-vector between the key and the lens: a thin warm line across each lock
    // that moves as the locks sway, broken by the strands' own map. The crown band (above) stays the cap's alone: a
    // stronger band there drew grey patches by the parting (findings, 2026-11-20).
    // Plan item 790 slice 4: the narrow glint takes the strand map's light strands only (tone cubed): on the long, near
    // straight locks over her shoulders the strand sits square to the half-vector along their whole length, so the
    // glint lit each lock end to end as a pale grey card (the 'stacked cards'; the lock geometry, the rim and the push
    // off the coat were ruled out by turning each off). Broken by the map it reads as glossy streaks in dark hair.
    if (hair && shine === 0)
      keyTerm += `\n{ vec3 p = -vViewPosition; vec3 dp1 = dFdx( p ); vec3 dp2 = dFdy( p ); vec2 du1 = dFdx( vMapUv ); vec2 du2 = dFdy( vMapUv );
        vec3 strand = cross( dp2, normal ) * du1.y + cross( normal, dp1 ) * du2.y;
        if ( dot( strand, strand ) > 1e-12 ) {
          strand = normalize( strand );
          vec3 hv = normalize( uKeyDir + normalize( vViewPosition ) );
          float t1 = dot( normalize( strand + normal * 0.12 ), hv ); float t2 = dot( normalize( strand - normal * 0.1 ), hv );
          float lit = smoothstep( -0.1, 0.35, dot( normal, uKeyDir ) );
          float tone = saturate( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) * 4.0 );
          totalEmissiveRadiance += ${HAIR_ANISO.toFixed(2)} * lit * uKey * ( pow( sqrt( max( 0.0, 1.0 - t1 * t1 ) ), 90.0 ) * vec3( 1.0, 0.86, 0.7 ) * 0.6 * tone * tone * tone + pow( sqrt( max( 0.0, 1.0 - t2 * t2 ) ), 24.0 ) * diffuseColor.rgb * 1.6 ) * ( 0.45 + 0.55 * tone );
        } }`;
    // Plan item 289: a narrower, cooler band (the wide warm one lit a pale blotch beside the parting at the title).
    // Plan item 306: the face is lit by the street's brightness, not its colour: its light is rebuilt as the skin's own
    // albedo times the light's luminance (the pick's ice key and the cyan sign tinted her a cold blue-white), its
    // saturation is raised by the share the noir grade drains from midtones (post.ts keeps 55%), so she grades to warm
    // skin rather than grey, and its brightness rolls off with a soft knee so skin never clips and the painted eyes,
    // liner and lips keep their contrast. Only the face (the material with catch-lights); the coat keeps the street.
    // Plan item 306 slice 2: the neck and ears (skin) take the same warm, colour-free light at \`skin\` of the face's
    // brightness, so the throat sits in the jaw's shade under the face instead of a grey-teal band below a warm face.
    const skinTone = glint > 0 ? 1 : skin;
    // Plan item 319 slice 52: on the face the knee squeezed the key's planes to almost nothing (a 2:1 key read 1.5:1),
    // so the face read as one even peach mask (critiques 11:00 and 13:40); the turn from the key now shades it after
    // the knee, down to 0.64 where it faces away (0.58 cost her far eye its 3:1 on the cheek), a little warmer in the shade (skin's subsurface red).
    // Plan item 319 slice 39: the light rebuilt from the albedo's luminance cancels a grey vertex shade, so the neck's
    // jaw shadow (its vertex colours) is applied again after it, as a brightness.
    // Plan item 319 slice 84: after the knee and shades, the catch-light texels (#fffaf4) are set bright again: the
    // knee had pressed them to within a few percent of the sclera, so at pick distance the eyes held no light.
    // Plan item 319 slice 101: the sclera texels (the only ones past 0.58 in every channel but the catch-lights; skin
    // and its highlights stay under 0.5) are lifted 1.4x and cooled toward neutral after the knee: the knee pressed the
    // whites to the cheek's level, so the 11-22 critique read them as grey (a brighter paint alone didn't show).
    // Plan item 319 slice 68: after it, the face's very edge (grazing the lens) falls to 0.8, so the cheek turns into
    // the hair and hood instead of ending at them as a pale plate's rim (critique 11-13 03:35, point 1). Narrow, so the
    // far cheek beside the eye keeps its light (the eyes' 3:1); a jaw-underside shade tried with it cost that too.
        // Plan item 872: a noir lead's face light. The street's key (uKeyDir) sits near the lens, so both cheeks faced it
    // alike and the face read as one even peach mask (live title D: the cheeks 6 L* apart). The face's planes now turn
    // from a key low on the shop sign's side (her right, the viewer's left): the cheek toward it warm and a touch over
    // full, the far cheek down to about 0.4 (FACE_SPLIT: shade, lit, the turn's start and end along n.l), and that far
    // cheek's edge picks up the rain's cool rim (FACE_RAIN_RIM, linear RGB). The eyes' catch-lights and whites are set
    // after this, so they keep their light in the shade; the painted ink deepens with the shade (FACE_INK). The neck
    // and ears turn from the same key, more gently (to 0.5), so the throat doesn't glow beside a shaded jaw.
const skinLight =
      skinTone > 0
        ? `{
            const vec3 W = vec3( 0.2126, 0.7152, 0.0722 );
            float la = max( dot( diffuseColor.rgb, W ), 1e-4 );
            float l = dot( outgoingLight, W );
            vec3 c = mix( outgoingLight, diffuseColor.rgb * ( l / la ), 0.8 );
            float lc = dot( c, W );
            c = max( vec3( 0.0 ), mix( vec3( lc ), c, 1.7 ) ) * vec3( 1.05, 1.0, 0.93 );
            float l2 = lc / ( 1.0 + lc / 1.4 );
            outgoingLight = c * ( lc > 1e-4 ? l2 / lc : 1.0 ) * ${skinTone.toFixed(2)};
            ${glint > 0 ? `{ float kd = dot( normalize( mix( normal, normalize( vEllN ), ${FACE_SMOOTH} ) ), normalize( vec3( ${FACE_KEY} ) ) ); float ks = mix( ${FACE_SPLIT[0]}, ${FACE_SPLIT[1]}, smoothstep( ${FACE_SPLIT[2]}, ${FACE_SPLIT[3]}, kd ) ); outgoingLight *= ks * ( ks > 1.0 ? vec3( 1.0, 0.97, 0.9 ) : vec3( 1.0, 1.0 - 0.12 * ( 1.0 - ks ), 1.0 - 0.24 * ( 1.0 - ks ) ) ); float fe = saturate( dot( normal, normalize( vViewPosition ) ) ); float sh = mix( 0.8, 1.0, smoothstep( 0.02, 0.22, fe ) ); outgoingLight *= sh * vec3( 1.0, 1.0 - 0.1 * ( 1.0 - sh ), 1.0 - 0.2 * ( 1.0 - sh ) ); outgoingLight += ${FACE_RAIN_RIM} * ( 1.0 - smoothstep( 0.04, 0.3, fe ) ) * ( 1.0 - smoothstep( -0.05, 0.3, kd ) ) * smoothstep( 0.25, 0.6, normal.x ) * smoothstep( -0.3, -0.05, normal.y ); float ink = 1.0 - smoothstep( 0.02, 0.1, la ); outgoingLight *= mix( 1.0, ${FACE_INK} * min( 1.0, ks + 0.25 ), ink ); float cl = smoothstep( 0.86, 0.9, min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ) ); outgoingLight = mix( outgoingLight, max( outgoingLight * 1.9, vec3( 1.25, 1.22, 1.18 ) ), cl ); float sc = smoothstep( 0.58, 0.64, min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ) ) * ( 1.0 - cl ); float sl = dot( outgoingLight, W ); outgoingLight = mix( outgoingLight, mix( vec3( sl ), outgoingLight, 0.6 ) * 1.4, sc ); }` : ""}
            ${glint > 0 ? "" : "#ifdef USE_COLOR\n            outgoingLight *= dot( vColor.rgb, W );\n            #endif"}
            ${glint > 0 ? "" : `{ float ns = mix( 0.5, 1.0, smoothstep( ${FACE_SPLIT[2]}, ${FACE_SPLIT[3]}, dot( normal, normalize( vec3( ${FACE_KEY} ) ) ) ) ); outgoingLight *= ns * vec3( 1.0, 1.0 - 0.1 * ( 1.0 - ns ), 1.0 - 0.2 * ( 1.0 - ns ) ); }`}
          }
          #include <opaque_fragment>`
        : "#include <opaque_fragment>";
    // Plan item 319 slice 46: a two-sided shell's inside (the Ghost's hood) sits in its own shade: lit like the
    // outside, the strip of lining between her hair and the brim drew a pale fringe round her face.
    const insideShade = inside < 1 ? `if ( !gl_FrontFacing ) outgoingLight *= ${inside.toFixed(2)};\n` : "";
    // Plan item 319 slice 62: under the Ghost's hood her hair takes the street's light only through the face opening,
    // so it keeps its own warm brown: the gloss and sheen of the cyan sign behind her drew a teal streak down the
    // hair's outline between her cheek and the hood's lining. Hooded, the hair's light goes to its luminance in a warm
    // brown (a quarter of the hue kept) and a step darker, the hood's shade.
    const hoodShade = hair
      ? "{ float hl = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ); outgoingLight = mix( outgoingLight, mix( vec3( hl ) * vec3( 1.06, 0.95, 0.82 ), outgoingLight, 0.25 ) * 0.8, uHairHood ); }\n"
      : "";
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, rimU, hair ? hairRimU : {});
      if (edge === "wool") {
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\n" + CLOTH_VERT_PARS)
          .replace("#include <project_vertex>", "#include <project_vertex>\n" + CLOTH_VERT);
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", "#include <common>\n" + CLOTH_FRAG_PARS)
          .replace("#include <map_fragment>", "#include <map_fragment>\n" + CLOTH_FRAG)
          .replace("#include <opaque_fragment>", CLOTH_OUT);
      }
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <opaque_fragment>", insideShade + hoodShade + skinLight)
        .replace("#include <common>", "#include <common>\nuniform vec3 uRimDir;\nuniform vec3 uRimA;\nuniform vec3 uRimB;\nuniform vec3 uKeyDir;\nuniform vec3 uKey;\nuniform float uCoatKey;\n" + (hair ? "uniform float uHairRim;\nuniform float uHairHood;\n" : "") + INK_BAND)
        // Plan item 254: the street's direct lights fall on her in three bands (an inked illustration's flats), not
        // a smooth Lambert falloff; the ambient and the reflections stay smooth, so the dark band still models.
        // Plan item 319: not on the face (the material with catch-lights): banded, the street's light cut her jaw and
        // cheek into flat triangles with a hard dark wedge under the jaw (critique 17:15); the face takes it smooth.
        // Slice 18: nor on the rest of her skin (neck, ears): banded, the neck's turn drew a hard vertical seam under
        // the smoothly lit jaw.
        .replace("#include <lights_physical_pars_fragment>", glint > 0 || skin > 0 ? SKIN_PHYSICAL : edge === "wool" ? TOON_WOOL : TOON_PHYSICAL)
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          {
            // Plan item 319: wool's rim follows the cloth's own turn, with only a quarter of the weave's normal: at
            // the grazing edge the full weave flipped texels in and out of the rim, a fringe of pale flecks down the
            // sleeves' edges.
            ${edge === "wool" ? "vec3 rimN = normalize( mix( nonPerturbedNormal, normal, 0.25 ) );" : "vec3 rimN = normal;"}
            float facing = saturate( dot( rimN, normalize( vViewPosition ) ) );
            // A wide, soft Fresnel (C13 review: the narrow pow-4 edge drew as one-pixel pink stair-steps).
            float fr0 = pow( 1.0 - facing, 2.2 );
            // Plan item 254: most of the rim is a hard-edged flat (an inked illustration's back-light shape), a
            // little of the soft falloff kept so the band's edge is drawn, not stair-stepped.
            float fr = mix( smoothstep( 0.0, 1.0, fr0 ), smoothstep( 0.26, 0.34, fr0 ), 0.7 );
            // Plan item 289: hair is thin locks whose surfaces mostly turn from the lens, so the wide flat lit whole
            // strands pink-white (a pale ribbon down her coat, a lavender helmet): on hair the rim keeps to the outer
            // edge, and a two-sided sheet's inside keeps little of it, so her hair reads dark and glossy.
            // Plan item 319 slice 56: a softer, dimmer band (0.5-0.62 at full -> 0.42-0.82 at 0.45): the thin locks' turned
            // edges flipped pixels in and out of the hard band, a jagged pale fringe down every lock at 4x.
            // Slice 108: 0.45 -> 0.3: a pale line down both edges of every lock drew each one as a separate rope.
            ${hair ? "fr = smoothstep( 0.42, 0.82, fr0 ) * 0.3 * ( gl_FrontFacing ? 1.0 : 0.25 ) * uHairRim;" : ""}
            // Plan item 319: the coat is wool, which takes a back light as a soft, dim bloom along its turn, not item
            // 254's hard flat (a bright white band down the coat's edge read as vinyl); its own weave normal breaks it.
            // Plan item 319 slice 102: a sleeve is a thin cylinder, so most of what the lens sees of it is turned and fell in
            // that wide band: both arms drew pale grey against the charcoal coat, and showed as pale strips between the
            // locks over her shoulder. A sleeve's band starts further out (\`woolFrom\`), keeping its outer edge.
            ${edge === "wool" ? `fr = smoothstep( ${woolFrom.toFixed(2)}, 0.9, fr0 ) * 0.5;` : ""}
            // Plan item 319: gloves, belt and umbrella are thin black leather: the flat lit whole fingers pale (the
            // umbrella fist read as a skeleton's bones), so leather keeps a narrow gloss line on its outer edge only.
            // Slice 109: the narrow 0.46-0.6 line sat inside the last pixel of every glove finger, the umbrella's
            // shaft and crook, the belt and the baton, and broke into a dashed pink-and-cyan outline at P and D
            // (the 'dotted rim'): a wider, dimmer ramp reads as soft gloss rolling round the leather, no line.
            ${edge === "leather" ? "fr = smoothstep( 0.22, 0.9, fr0 ) * 0.45;" : ""}
            float side = dot( rimN, uRimDir );
            vec3 rimC = uRimA * smoothstep( -0.2, 0.7, side ) + uRimB * smoothstep( 0.1, -0.8, side );
            // Plan item 463: the coat's far edge (from the pink sign) sat in the gap between the two terms and the cyan
            // fill's 0.4, so only one side of her silhouette lit (scripts/cathode-rimprofile.mjs): wool takes more
            // of the cyan, reaching nearer the turn, and the pink reaches nearer it too (the phone's near edge read 3.5).
            ${edge === "wool" ? "rimC += uRimB * 1.6 * smoothstep( 0.2, -0.4, side ) + uRimA * 0.5 * smoothstep( -0.25, 0.25, side );" : ""}
            // Plan item 319 slice 11: wool scatters the street's neon, so its rim keeps half the sign's colour and less
            // of its strength (the critique read a pink and cyan sheen down the coat as vinyl).
            ${edge === "wool" ? "rimC = mix( vec3( dot( rimC, vec3( 0.2126, 0.7152, 0.0722 ) ) ), rimC, 0.5 ) * 0.75;" : ""}
            // Plan item 319 slice 22: dark hair lights at its edge in its own warm brown-gold, with only a trace of the
            // signs' hue (the critique read the locks' pink and cyan edges as plastic cards, not hair).
            ${hair ? "rimC = mix( vec3( dot( rimC, vec3( 0.2126, 0.7152, 0.0722 ) ) ) * vec3( 1.0, 0.8, 0.6 ), rimC, 0.3 ) * 0.8;" : ""}
            // Plan item 319 slice 46: a two-sided shell's inside (the Ghost's hood) takes no rim.
            ${inside < 1 ? "fr *= gl_FrontFacing ? 1.0 : 0.0;" : ""}
            totalEmissiveRadiance += ${gain.toFixed(2)} * fr * rimC;
            ${edge === "wool" ? COAT_KEY + CLOTH_SHEEN : ""}
            ${keyTerm}
          }`,
        );
    };
    m.customProgramCacheKey = () => `front-rim-${gain}-${key}-${glint}-${shine}-${hair}-${edge}-${inside}-${woolFrom}`;
  };
  rimify(coatMat, 1, 0, 0, 0, false, 0, "wool");
  // Plan item 227: the sleeves' own cloth, creased at the elbow and seamed at the cuff.
  const sleeveMat = coatMat.clone();
  if (sleeveNormal) sleeveMat.normalMap = sleeveNormal;
  coatMats.push(sleeveMat);
  coatTone.set(sleeveMat, COAT_TONE.sleeve);
  rimify(sleeveMat, 1, 0, 0, 0, false, 0, "wool", 1, SLEEVE_WOOL_FROM);
  mats.push(sleeveMat);
  // Plan item 271: the coat itself (its skirt carries the fold shade as vertex colours; the lapels and epaulettes,
  // merged with no colour attribute, stay on coatMat).
  const skirtMat = coatMat.clone();
  skirtMat.vertexColors = true;
  coatMats.push(skirtMat);
  rimify(skirtMat, 1, 0, 0, 0, false, 0, "wool");
  {
    // The coat reads by its sheen and rim more than its dark diffuse, so the shade darkens all of its light, once.
    const rimOnly = skirtMat.onBeforeCompile;
    skirtMat.onBeforeCompile = (sh, r) => {
      rimOnly.call(skirtMat, sh, r);
      sh.fragmentShader = "#define CLOTH_SKIRT\n" + sh.fragmentShader
        .replace("#include <color_fragment>", "")
        .replace("#include <opaque_fragment>", "outgoingLight *= vColor.rgb;\n#include <opaque_fragment>");
    };
    skirtMat.customProgramCacheKey = () => "front-rim-skirt";
  }
  mats.push(skirtMat);
  rimify(blackMat, 0.8, 0, 0, 0, false, 0, "leather");
  rimify(gloveMat, 0.8, 0, 0, 0, false, 0, "leather");
  rimify(hairMat, 1.2, 0, 0, HAIR_SHINE, true);
  rimify(skinMat, 0.35, 0.8, 0, 0, false, 0.72);

  let tris = 0;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    tris += (geo.index ? geo.index.count : geo.attributes.position!.count) / 3;
    return m;
  };
  // Plan item 247: parts that never move against their bone and are never touched again (no name, no live
  // geometry) are added with addS and merged per bone and material once she is built: 68 meshes were 68 draw calls
  // (twice over with her shadow), most of them small pieces of black leather riding the same bone.
  const statics: THREE.Mesh[] = [];
  const addS = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = group): void => {
    statics.push(add(geo, mat, parent));
  };

  // A pelvis pivot carries the body above the legs (the weight shift sways it); the chest carries breathing.
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  group.add(pelvis);
  const chest = new THREE.Group();
  chest.position.set(0, 0.24, 0);
  pelvis.add(chest);

  // ---- legs and heeled boots (in the group: the feet stay planted) ----
  // Contrapposto: her weight on the right leg, the left a half step forward, turned out, its knee bent. Plan item
  // 271: dark sheer tights to the ankle (a warm skin under charcoal, with a sheen down the shin that shapes the knee
  // and calf), then heeled ankle boots in glossy leather on a lighter sole and a stacked heel, so the foot reads as
  // a boot with a heel and a sole at the class pick, not as two black tubes on spikes.
  const tightsMat = phone
    ? new THREE.MeshStandardMaterial({ color: 0x33231f, roughness: 0.38, metalness: 0 })
    : new THREE.MeshPhysicalMaterial({ color: 0x33231f, roughness: 0.42, metalness: 0, sheen: 0.6, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x8a6050) });
  mats.push(tightsMat);
  rimify(tightsMat, 0.8);
  const bootMat = phone
    ? new THREE.MeshStandardMaterial({ color: 0x120e0d, roughness: 0.22, metalness: 0.08 })
    : new THREE.MeshPhysicalMaterial({ color: 0x120e0d, roughness: 0.3, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.18 });
  mats.push(bootMat);
  rimify(bootMat, 1);
  // The sole's edge and the stacked heel: a dark worn leather, a step lighter than the upper (item 427: the tan edge
  // read as a slipper's rim from the front).
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x2c221d, roughness: 0.6, metalness: 0 });
  mats.push(soleMat);
  rimify(soleMat, 0.7);
  // Plan item 247: both legs' tights are one mesh (one draw call, not two).
  const thighs: THREE.BufferGeometry[] = [];
  const legs: THREE.Mesh[] = [];
  for (const side of [1, -1]) {
    const free = side > 0; // her left leg: forward, the knee bent
    const fwd = free ? 0.05 : 0;
    const hip = V(0.078 * side, 0.92, 0.0);
    const knee = V(0.068 * side, 0.5, 0.012 + fwd * 0.6 + (free ? 0.03 : 0));
    const ankle = V(0.075 * side + (free ? 0.012 : 0), 0.105, -0.005 + fwd);
    // Thigh: full at the top, slim to the knee.
    thighs.push(turned(hip, knee, [[0, 0.066], [0.15, 0.068], [0.45, 0.06], [0.8, 0.047], [1, 0.042]], seg(14), 0.92));
    // The knee cap and the shin: a knee that swells a little, a full calf high on the back, a slim ankle. Plan item
    // 319 slice 69: a fuller calf and ankle (0.05/0.025 -> 0.055/0.029), so below the hem at P she stands on legs
    // with a shape, not two straight sticks.
    thighs.push(turned(knee.clone().add(V(0, 0.02, 0)), ankle.clone().add(V(0, 0.04, 0)), [[0, 0.044], [0.06, 0.046], [0.14, 0.043], [0.3, 0.055], [0.46, 0.052], [0.7, 0.038], [0.88, 0.031], [1, 0.029]], seg(14), 0.9));
    // The ankle boot: a shaft from above the ankle bone with a turned cuff, the instep down to the ball, a pointed
    // toe box flat on the ground.
    // The free foot turns out about 25 degrees, so its heel and the sole's arch show in profile to the camera.
    const out = free ? 0.42 : 0.08;
    const along = (d: number, y: number) => V(ankle.x + Math.sin(out) * d * side, y, ankle.z + Math.cos(out) * d);
    const ball = along(0.1, 0.03);
    const toe = along(0.165, 0.016);
    // Plan item 427: a mid-calf boot, its shaft following the shin up to a turned cuff (the ankle-high shaft over a
    // pale sole read from the front as a clog under bare tights).
    const cuff = ankle.clone().lerp(knee, (0.3 - ankle.y) / (knee.y - ankle.y));
    addS(turned(V(cuff.x, 0.3, cuff.z - 0.002), V(ankle.x, 0.08, ankle.z - 0.01), [[0, 0.054], [0.05, 0.054], [0.08, 0.05], [0.45, 0.038], [0.72, 0.031], [1, 0.034]], seg(12), 0.95), bootMat);
    addS(turned(along(-0.03, 0.1), ball, [[0, 0.034], [0.4, 0.034], [1, 0.03]], seg(10), 0.7, Math.PI / 2), bootMat);
    addS(turned(ball, toe, [[0, 0.03], [0.5, 0.026], [0.85, 0.014], [1, 0.004]], seg(10), 0.55, Math.PI / 2), bootMat);
    // The sole: a lighter slab under the toe box, its edge standing proud of the upper, and the arch's welt rising
    // from the ball to the heel's top.
    addS(turned(along(0.05, 0.009), along(0.17, 0.007), [[0, 0.031], [0.4, 0.035], [0.85, 0.02], [1, 0.007]], seg(10), 0.32), soleMat);
    addS(turned(along(0.06, 0.02), along(-0.045, 0.08), [[0, 0.026], [1, 0.024]], seg(8), 0.22), soleMat);
    // The stacked heel: a tapered block, 7 cm, under the back of the boot.
    const heel = new THREE.CylinderGeometry(0.016, 0.011, 0.075, 8);
    heel.scale(1, 1, 1.3);
    heel.rotateY(out * side);
    const hp = along(-0.04, 0.0375);
    heel.translate(hp.x, hp.y, hp.z);
    addS(heel, soleMat);
  }
  legs.push(add(mergeGeometries(thighs)!, tightsMat));

  // A contact shadow under her: soft, darkest under the boots (ambient occlusion the street's lights can't give).
  const shadowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    if (g) {
      const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      grd.addColorStop(0, "rgba(0,0,0,0.85)");
      grd.addColorStop(0.45, "rgba(0,0,0,0.5)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c);
    return t;
  })();
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
  mats.push(shadowMat);
  // The contact shadow and the two shoe blobs, baked into one mesh (plan item 247: one draw call, not three); the
  // blobs come after the pool in the index, so they still darken over it.
  const shadowGeo = mergeGeometries([
    new THREE.PlaneGeometry(0.62, 0.5).rotateX(-Math.PI / 2).translate(0.005, 0.004, 0.04),
    ...[1, -1].map((side) => new THREE.PlaneGeometry(0.13, 0.26).rotateX(-Math.PI / 2).translate(0.08 * side, 0.005, 0.06 + (side > 0 ? 0.05 : 0))),
  ]);
  const contact = new THREE.Mesh(shadowGeo!, shadowMat);
  contact.renderOrder = -1;
  group.add(contact);

  // ---- the trench: body lathe from collar to hem (belted waist), hem rows driven by the Verlet ring ----
  // Profile in the pelvis frame (y up from the pelvis pivot at 0.92 m).
  const coatProfile: Array<[number, number]> = [
    [0.001, 0.555],
    [0.07, 0.55],
    // Plan item 147: a tailored line, not a box: the shoulders slope and round off (no square corner), the
    // chest and back taper to a cinched waist, and below the belt the skirt flares to the hem.
    [0.105, 0.53], // collar base
    // Plan item 319 slice 73: 7 mm narrower at the shoulder (the 11-13 critique: wide boxy shoulders under a small head).
    [0.151, 0.505], // shoulder slope
    [0.168, 0.47], // the rounded shoulder
    [0.164, 0.42],
    [0.158, 0.34], // chest
    [0.136, 0.24],
    [0.113, 0.152], // plan item 427: a row each side of the belt, for its gathers
    [0.106, 0.12], // the belted waist
    [0.115, 0.088],
    [0.132, 0.05],
    [0.174, -0.05], // hips
    [0.202, -0.19],
    [0.232, -0.33],
    [0.266, -0.46], // the hem, just below the knee: the skirt flares from the belt
    [0.262, -0.475],
  ];
  const HEM_FROM = 12; // profile rows from here down follow the hem particles
  const coatSegs = seg(48); // plan item 271: enough segments to carry the skirt's folds in the silhouette
  // LatheGeometry faces outward when the profile climbs: hem first.
  coatProfile.reverse();
  const HEM_ROWS = coatProfile.length - HEM_FROM;
  const coatGeo = lathe(coatProfile, coatSegs, 0.7);
  {
    // Folds: the skirt falls in soft pleats below the belt (more at the hem), a back vent and a front overlap.
    const p = coatGeo.attributes.position as THREE.BufferAttribute;
    // Plan item 271: each fold's trough in its own shade (an illustrator's fold shadow: the street's flats alone left
    // crest and trough within 1.3:1), and the back pleat's split a dark line.
    const shade = new Float32Array(p.count * 3).fill(1);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      // Plan item 427: the belt gathers the cloth: short pleats bunch out of it above and below at her sides and back
      // (the waist was a smooth turned neck), the double-breasted front left flat under its lapels and buttons.
      const nearBelt = Math.abs(y - 0.12);
      if (nearBelt > 0.004 && nearBelt < 0.11) {
        const gx = p.getX(i);
        const gz = p.getZ(i);
        const ga = Math.atan2(gz / 0.7, gx);
        // Clear of the closure: the buttons stand 0.06 m off centre (about 0.55 rad round from the front).
        const fromFront = Math.abs(Math.atan2(Math.cos(ga), Math.sin(ga)));
        const g = (1 - nearBelt / 0.11) * THREE.MathUtils.smoothstep(fromFront, 0.62, 0.95);
        const pleat = Math.sin(ga * 11 + 0.4) * 0.6 + Math.sin(ga * 17 + 1.7) * 0.4;
        const gk = 1 + 0.065 * g * pleat;
        p.setXYZ(i, gx * gk, y, gz * gk);
        if (y > 0.08) {
          shade.fill(Math.max(0.5, 1 + 0.5 * g * pleat), i * 3, i * 3 + 3);
          continue;
        }
      }
      if (y > 0.08) continue;
      const x = p.getX(i);
      const z = p.getZ(i);
      const r = Math.hypot(x, z / 0.7);
      if (r < 1e-4) continue;
      const a = Math.atan2(z / 0.7, x);
      const depth = Math.min(1, (0.08 - y) / 0.5);
      // Deep, irregular drape folds (a turned cone reads as a mannequin): two families plus a sharper crease.
      const fold = Math.sin(a * 7 + 0.6) * 0.5 + Math.sin(a * 13 + 2.1) * 0.3 + Math.pow(Math.abs(Math.sin(a * 5 + 1.3)), 6) * 0.55;
      // A back vent: the two skirts part a little at the back below the hips.
      const vent = Math.max(0, 1 - Math.abs(Math.atan2(x, -z / 0.7)) / 0.18) * Math.max(0, (-0.12 - y) / 0.35);
      // Plan item 271: deeper at the hem, and a pinched trough between crests so each fold casts its own shade.
      const trough = -Math.pow(Math.max(0, -Math.sin(a * 7 + 0.6)), 3) * 0.6;
      const k = 1 + (fold + trough) * 0.2 * depth * depth - vent * 0.05;
      // Plan item 247: the hem was a flat ring (one height all round). Cloth hangs lower at a fold's crest and rides
      // up in its trough, the front overlap drops a little past the skirt and the vent lifts where it parts.
      const hemK = THREE.MathUtils.smoothstep(-y, 0.33, 0.46);
      const front = Math.max(0, Math.sin(a));
      const dy = hemK * (-0.014 * fold - 0.016 * front * front * front + 0.03 * vent);
      p.setXYZ(i, x * k, y + dy, z * k);
      const lit = THREE.MathUtils.smoothstep(fold + trough, -0.75, 0.55);
      const fade = Math.min(1, (0.08 - y) / 0.14);
      const c = 1 + fade * (0.5 * lit - 0.68 * (1 - lit) - 0.5 * vent);
      shade.fill(Math.max(0.3, c), i * 3, i * 3 + 3);
    }
    coatGeo.setAttribute("color", new THREE.BufferAttribute(shade, 3));
    coatGeo.computeVertexNormals();
  }
  const coat = add(coatGeo, skirtMat, pelvis);
  coat.name = "coat";
  const coatRest = (coatGeo.attributes.position!.array as Float32Array).slice();
  // Plan item 727: the coat's radius (x; z is 0.7 of it, the lathe's depth) at a height in its own frame, from the
  // profile (ascending y after the reverse above), so the long hair can be kept off its shoulders and back.
  const coatUp = coatProfile.slice();
  const coatR = (y: number): number => {
    for (let i = 1; i < coatUp.length; i++) {
      const [r1, y1] = coatUp[i]!;
      if (y <= y1) {
        const [r0, y0] = coatUp[i - 1]!;
        // The most the folds below swell it there: the belt's gathers (6.5% at the belt) and the skirt's drape.
        const nearBelt = Math.abs(y - 0.12);
        const depth = Math.min(1, Math.max(0, (0.08 - y) / 0.5));
        const swell = 1 + (nearBelt < 0.11 ? 0.065 * (1 - nearBelt / 0.11) : 0) + 0.3 * depth * depth;
        return (r0 + ((r1 - r0) * (y - y0)) / (y1 - y0 || 1)) * swell;
      }
    }
    return 0;
  };
  const hairToCoat = new THREE.Matrix4();
  const coatToHair = new THREE.Matrix4();
  const hv = new THREE.Vector3();
  /** Pushes head-frame hair positions in `a` out of the coat above the skirt's swinging rows; true when any moved. */
  const keepOffCoat = (a: Float32Array): boolean => {
    let moved = false;
    for (let i = 0; i < a.length; i += 3) {
      hv.set(a[i]!, a[i + 1]!, a[i + 2]!).applyMatrix4(hairToCoat);
      // From the hips (the skirt's Verlet rows start below -0.19) to the shoulders' top.
      if (hv.y < -0.17 || hv.y > 0.55) continue;
      const rad = Math.hypot(hv.x, hv.z);
      // The collar opening: there the hair tucks in by design.
      if (hv.y > 0.47 && rad < 0.115) continue;
      const R = coatR(hv.y);
      if (R <= 0) continue;
      const e = Math.hypot(hv.x / R, hv.z / (0.7 * R));
      const want = (R + 0.006) / R;
      // Plan item 790: a soft push that keeps the layers' order (was a snap to 6 mm over the coat, which laid every
      // pushed vertex, sheet and locks alike, on the one shell, where they z-fight). Within `band` of the shell a
      // vertex's height d goes to band * e^(d/band - 1): monotonic, always outside the shell, unchanged at d = band.
      const band = 0.012;
      const d = (e - want) * R;
      if (d >= band || e < 1e-4) continue;
      const k = (want + (band * Math.exp(d / band - 1)) / R) / e;
      hv.x *= k;
      hv.z *= k;
      hv.applyMatrix4(coatToHair);
      a[i] = hv.x;
      a[i + 1] = hv.y;
      a[i + 2] = hv.z;
      moved = true;
    }
    return moved;
  };
  /**
   * Plan items 449 and 727: how deep (m) the deepest visible vertex of `objs` sits inside the coat: from 1 m out on
   * the vertex's side of the coat's axis, a ray in toward it; the first hit is the coat's outside there. `skip` drops
   * vertices by their coat-local position and radius; `tol` is the depth that counts a vertex as inside.
   */
  const coatDepth = (objs: THREE.Object3D[], maxPerMesh: number, skip?: (local: THREE.Vector3, r: number) => boolean, tol = 0) => {
    const ray = new THREE.Raycaster();
    const hits: THREE.Intersection[] = [];
    const axis = new THREE.Vector3();
    const local = new THREE.Vector3();
    const w = new THREE.Vector3();
    const from = new THREE.Vector3();
    const dir = new THREE.Vector3();
    coatGeo.computeBoundingBox();
    coatGeo.computeBoundingSphere();
    const box = coatGeo.boundingBox!;
    let depth = 0;
    let name: string | null = null;
    let at: number[] | null = null;
    let count = 0;
    let verts = 0;
    for (const g of objs) {
      let shown = true;
      for (let o: THREE.Object3D | null = g; o; o = o.parent) if (!o.visible) shown = false;
      if (!shown) continue;
      g.traverseVisible((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const pos = m.geometry.attributes.position as THREE.BufferAttribute;
        const step = Math.max(1, Math.floor(pos.count / maxPerMesh));
        for (let i = 0; i < pos.count; i += step) {
          w.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          local.copy(w);
          coat.worldToLocal(local);
          if (local.y < box.min.y || local.y > box.max.y) continue;
          const r = Math.hypot(local.x, local.z);
          if (r < 1e-4 || skip?.(local, r)) continue;
          verts++;
          axis.set(0, local.y, 0);
          coat.localToWorld(axis);
          from.set(local.x / r, 0, local.z / r).multiplyScalar(1).setY(local.y);
          coat.localToWorld(from);
          dir.copy(axis).sub(from).normalize();
          ray.set(from, dir);
          ray.far = from.distanceTo(axis);
          hits.length = 0;
          coat.raycast(ray, hits);
          if (!hits.length) continue;
          const surf = hits.reduce((a, b) => (b.distance < a.distance ? b : a)).point.distanceTo(axis);
          const d = surf - w.distanceTo(axis);
          if (d > tol) count++;
          if (d > depth) {
            depth = d;
            name = g.name || "mesh";
            at = [local.x, local.y, local.z].map((n) => Math.round(n * 1000) / 1000);
          }
        }
      });
    }
    return { depth: Math.round(depth * 1000) / 1000, name, at, count, verts };
  };
  // The belt and its buckle, and a popped collar.
  const belt = new THREE.TorusGeometry(0.112, 0.015, 6, seg(28));
  belt.rotateX(Math.PI / 2);
  belt.scale(1, 1, 0.72);
  belt.translate(0, 0.12, 0);
  addS(belt, blackMat, pelvis);
  // The popped collar: open at the throat (a gap at the front), flaring out as it rises, and the notched lapels
  // folded back over the chest; double-breasted buttons; epaulettes on the shoulders; a buckle on the belt.
  {
    const open = 1.15; // radians left open at the front
    // Plan item 319: a lower stand (it rose to her chin, a lone slab beside the jaw in three-quarter view) that
    // folds over at the top and falls outward, so the collar shows a rolled edge of cloth, not a cut sheet.
    const pts = [
      // Slice 44: the stand 1.6 cm lower and the fold rounder, so in three-quarter view the far side lies as a soft
      // roll on the shoulder (it stood 5 cm over it, a slab with a flat top beside her neck at D).
      [0.1, 0.495],
      [0.104, 0.525],
      [0.11, 0.55],
      [0.117, 0.56],
      [0.123, 0.558],
      // Plan item 319 slice 20: rounder (22 -> 32 sides). Slice 21: the fall slopes down onto the shoulder (it ended
      // at y 0.542, hanging 3 cm over the coat's shoulder slope, so in three-quarter view the far side stood as a
      // level slab with air under it); now it lies on the cloth like a turned-down collar.
      [0.129, 0.548],
      [0.135, 0.535],
      [0.141, 0.524],
      [0.147, 0.515],
    ].map(([r, y]) => new THREE.Vector2(r!, y!));
    // Lathe angle 0 faces +x; +z (her front) is at π/2 in three's lathe (x = sin, z = cos): start past the gap.
    const collar = new THREE.LatheGeometry(pts, Math.max(24, seg(32)), open / 2, Math.PI * 2 - open);
    {
      // Plan item 9: a collar that stands tallest at the back and falls toward the front, its stand rolling out
      // over the top (it read as a uniform funnel round her neck), so her jaw and hair show at the sides.
      const p = collar.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const r = Math.hypot(x, z) || 1;
        const front = Math.max(0, z / r);
        const up = Math.min(1, (y - 0.495) / 0.06);
        // The front corners fall onto the lapels' tops (the gorge), joining collar and lapel.
        // Slice 44: the back stands a fifth lower and the fall's outer edge curls down onto the coat, so in
        // three-quarter view the far side reads as a rolled collar, not a slab with a flat top over the shoulder.
        const back = Math.max(0, -z / r);
        const ny = 0.495 + (y - 0.495) * (1 - 0.5 * front * front - 0.2 * back);
        const roll = 1 + 0.02 * up * up * (1 - front);
        p.setXYZ(i, x * roll, ny, z * roll);
      }
    }
    // Slice 44: squashed front to back nearer the coat's own 0.7 (0.82 stood it off the coat's back and front).
    collar.scale(1, 1, 0.76);
    collar.computeVertexNormals();
    // Its own material: the collar is seen from inside too, the coat is not (no shadow acne). Plan item 319: the
    // inside is its own back-faced mesh, a dark under-collar: drawn with the outside's material (double-sided), the
    // inside of the roll faced the sky and the key, and read as a pale flat slab over her far shoulder at the title.
    const collarMat = coatMat.clone();
    collarMat.side = THREE.FrontSide;
    const underCollarMat = new THREE.MeshStandardMaterial({ color: 0x121216, roughness: 0.95, metalness: 0, side: THREE.BackSide });
    mats.push(underCollarMat);
    const underCollar = add(collar, underCollarMat, pelvis);
    underCollar.name = "undercollar";
    underCollar.castShadow = false;
    statics.push(underCollar);
    coatMats.push(collarMat);
    coatTone.set(collarMat, COAT_TONE.collar);
    rimify(collarMat, 1, 0, 0, 0, false, 0, "wool");
    mats.push(collarMat);
    const collarMesh = add(collar, collarMat, pelvis);
    collarMesh.name = "collar";
    statics.push(collarMesh);
  }
  // The coat's radius at a height in the pelvis frame, from its profile (for laying things on its surface).
  const rAtCoat = (y: number) => {
    for (let i = 0; i < coatProfile.length - 1; i++) {
      const [r0, y0] = coatProfile[i]!;
      const [r1, y1] = coatProfile[i + 1]!;
      if ((y - y0) * (y - y1) <= 0 && y0 !== y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
    return 0.15;
  };
  for (const side of [1, -1]) {
    // A lapel. Plan item 147: a notched lapel with a bevelled edge, laid on the chest's curve (it was one flat
    // triangle pair, which caught the light as a pale wedge and showed on one side only): from the collar's
    // corner it widens to the notch under the shoulder, a pointed peak, then narrows down to the top button.
    // Plan item 319: the lapels open into a V over her cream silk blouse (VISION's bible), their inner edges
    // meeting low at the top button (they ran straight down at x 0.04 over a closed front, two pale-edged flaps).
    const outline: Array<[number, number]> = [
      [0.036, 0.505],
      [0.1, 0.462],
      [0.112, 0.425], // the notch
      [0.098, 0.418],
      [0.138, 0.398], // the peak
      [0.118, 0.35],
      [0.078, 0.296],
      [0.03, 0.268],
      [0.004, 0.276],
    ];
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * side, y)));
    // Plan item 319: tessellated before it is laid on the chest (the extrusion's face was only its nine outline
    // points, so between them it stayed a flat card), its face welded so it shades as one rolled cloth surface.
    const lap = mergeVertices(
      new TessellateModifier(phone ? 0.02 : 0.011, 6).modify(
        new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0035, bevelSegments: 2, curveSegments: 1 }),
      ),
      1e-5,
    );
    {
      // Lay it on the coat: the lathe's front surface is z = 0.7 * sqrt(r(y)^2 - x^2), r from the profile. The
      // inner edge stands a touch prouder than the outer, as a lapel rolls.
      const rAt = rAtCoat;
      const p = lap.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const r = rAt(y);
        const surf = 0.7 * Math.sqrt(Math.max(0, r * r - x * x));
        // The roll: the cloth turns over along a line from the collar's corner to the top button, standing proudest
        // just outside it and easing down to lie flat on the chest toward the outer edge (it was linear in x).
        const rollX = 0.036 + ((y - 0.505) / (0.268 - 0.505)) * (0.004 - 0.036);
        const d = Math.max(0, Math.abs(x) - Math.abs(rollX));
        // Slice 43: a fuller roll (0.007 -> 0.012 proud, narrower), so the turned edge catches the light as a soft ridge.
        const roll = 0.001 + 0.012 * Math.exp(-Math.pow((d - 0.01) / 0.024, 2));
        p.setZ(i, surf + 0.0055 + roll + p.getZ(i));
      }
      lap.computeVertexNormals();
      // Plan item 319 slice 34: the lapel's bevelled edge faces the lens like its face. Its sides turned edge-on, so
      // the wool rim lit them full: a pale line round each lapel and down the V read as white flecks on the ink edge
      // (critique, 11-12 08:35); the ink hull still draws the contour. (Moving the lapels onto skirtMat for a vertex
      // shade cost 4 draw calls in a phone firefight, at its budget.)
      const nr = lap.attributes.normal as THREE.BufferAttribute;
      const v = new THREE.Vector3();
      for (let i = 0; i < nr.count; i++) {
        v.fromBufferAttribute(nr, i);
        // Slice 43: only the edge-on bevel turns (z under 0.55); the face keeps the chest's curve and the roll, which
        // the old 0.6-0.93 window flattened to face the lens, so each lapel lit as one flat paper card.
        const k = 1 - THREE.MathUtils.smoothstep(v.z, 0.25, 0.55);
        if (k < 1) {
          // Slice 43: the face turns as rolled cloth: up and in along the roll line (it catches the light), and away
          // toward the outer edge and the peak (into shade), so the lapel reads with a lit roll and a shaded fall.
          const px = Math.abs(p.getX(i));
          const py = p.getY(i);
          const rollX = Math.abs(0.036 + ((py - 0.505) / (0.268 - 0.505)) * (0.004 - 0.036));
          const out = THREE.MathUtils.smoothstep(px - rollX, 0.01, 0.09);
          const ridge = Math.exp(-Math.pow((px - rollX - 0.006) / 0.014, 2));
          v.x += side * (0.55 * out - 0.25 * ridge) * (1 - k);
          v.y += (0.3 * ridge - 0.15 * out) * (1 - k);
          v.normalize();
          nr.setXYZ(i, v.x, v.y, v.z);
        }
        if (k > 0) {
          v.set(v.x * (1 - k), v.y * (1 - k), v.z + (1 - v.z) * k).normalize();
          nr.setXYZ(i, v.x, v.y, v.z);
        }
      }
    }
    addS(lap, coatMat, pelvis);
    // Buttons: two columns of three down the front.
    for (let i = 0; i < 3; i++) {
      const bt = new THREE.SphereGeometry(0.009, 8, 6);
      bt.scale(1, 1, 0.5);
      // On the chest's surface (they stood about 2 cm proud of it).
      const by = 0.25 - i * 0.075;
      const br = rAtCoat(by);
      bt.translate(0.06 * side, by, 0.7 * Math.sqrt(Math.max(0, br * br - 0.0036)) + 0.004);
      addS(bt, hardwareMat, pelvis);
    }
    // Epaulette: a flat strap across the shoulder to the collar.
    const ep = new THREE.BoxGeometry(0.1, 0.012, 0.045);
    ep.rotateZ(-0.38 * side);
    ep.translate(0.129 * side, 0.488, -0.004);
    const epMesh = add(ep, coatMat, pelvis);
    epMesh.name = "epaulette";
    statics.push(epMesh);
  }
  {
    // Plan item 319: the cream silk blouse in the lapels' V, and the fine gold chain with its small leaf pendant
    // (VISION's character bible), laid on the coat's front surface.
    const onCoat = (x: number, y: number, lift: number) => {
      const r = rAtCoat(y);
      return 0.7 * Math.sqrt(Math.max(0, r * r - x * x)) + lift;
    };
    const blouse = new THREE.BufferGeometry();
    {
      // Subdivide down the V so the panel follows the chest's curve, then lay each vertex on the surface. The rows
      // include the coat profile's own heights: a chord across its widest row (0.47) dipped under the coat.
      // Its top runs up over the coat's shoulder line to the throat (a band of coat showed under her neck).
      const TOP = 0.542;
      const ys = [...Array.from({ length: 14 }, (_, j) => TOP - ((TOP - 0.272) * j) / 13), ...coatProfile.map(([, y]) => y).filter((y) => y < TOP && y > 0.272)];
      ys.sort((a, b) => b - a);
      const verts: number[] = [];
      for (let j = 0; j < ys.length - 1; j++) {
        const y0 = ys[j]!;
        const y1 = ys[j + 1]!;
        // Plan item 319: no wider than the lapels' inner corners (x 0.036) above them, less their roll, so no pale wedge of silk
        // shows between a lapel's top edge and the collar (the 'white gaps at the lapels').
        const w0 = Math.min(0.03, (0.052 * (y0 - 0.272)) / 0.248);
        const w1 = Math.min(0.03, (0.052 * (y1 - 0.272)) / 0.248);
        const q = [[-w0, y0], [w1, y1], [w0, y0], [-w0, y0], [-w1, y1], [w1, y1]];
        for (const [x, y] of q) verts.push(x!, y!, onCoat(x!, y!, 0.0035));
      }
      blouse.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
      blouse.computeVertexNormals();
    }
    const silkMat = new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.42, metalness: 0, emissive: 0x2c241c });
    rimify(silkMat, 0.5);
    mats.push(silkMat);
    addS(blouse, silkMat, pelvis);
    // Under her chin and the collar the V fell into shadow as dark as the coat; silk keeps its own soft light.
    statics[statics.length - 1]!.receiveShadow = false;
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd8b25c, roughness: 0.3, metalness: 0.35, emissive: 0x3a2a0c });
    mats.push(goldMat);
    const chainPts = [[-0.034, 0.512], [-0.02, 0.468], [0, 0.444], [0.02, 0.468], [0.034, 0.512]].map(
      ([x, y]) => new THREE.Vector3(x!, y!, onCoat(x!, y!, 0.006)),
    );
    addS(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts), seg(20), 0.0016, 4, false), goldMat, pelvis);
    const leaf = new THREE.SphereGeometry(1, 8, 6);
    leaf.scale(0.0065, 0.012, 0.0025);
    leaf.rotateZ(0.35);
    leaf.translate(0.002, 0.432, onCoat(0, 0.432, 0.007));
    addS(leaf, goldMat, pelvis);
  }
  const buckle = new THREE.TorusGeometry(0.022, 0.005, 4, 4);
  buckle.rotateZ(Math.PI / 4);
  buckle.scale(1.3, 1, 1);
  buckle.translate(0.0, 0.12, 0.09);
  addS(buckle, hardwareMat, pelvis);
  // Belt tails hanging at her right hip.
  addS(limb(V(-0.1, 0.1, 0.09), V(-0.115, -0.08, 0.1), 0.012, 0.01, 6), blackMat, pelvis);

  // ---- neck, head, the low knot ----
  // Plan item 9: a neck with a shape (slimmer under the jaw, flaring into the shoulders, set a little forward and
  // narrower front to back), not a plain cylinder.
  // Plan item 289: shorter and tapered (the same-person check: a long tube under the head read as a lollipop).
  // Plan item 319 slice 23: slimmer under the jaw (0.035 -> 0.031; the 11-12 05:20 critique read it as wide as the jaw).
  // Slice 73: a touch fuller again (0.031 -> 0.0335) now the head is 1.14: a thin neck under it read as a doll's.
  const neck = turned(V(0, 0.27, -0.004), V(0, 0.41, 0.01), [[0, 0.049], [0.3, 0.0395], [0.7, 0.034], [1, 0.0335]], Math.max(28, seg(32)), 0.86);
  // Plan item 319: the neck in the jaw's shadow, darkest just under it and lit toward the collar (a bright, evenly
  // lit pipe made the head float); vertex colours, so the neck and ears stay one merged draw per bone.
  {
    const p = neck.attributes.position as THREE.BufferAttribute;
    const shade = new Float32Array(p.count * 3);
    // Slice 39: deeper and closer under the jaw (0.58 -> 0.42 over the top third, was a ramp over the whole neck that
    // left the throat as bright as the cheek, so the jaw read only as an outline), and warmer in the shade, as skin is.
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      // Slice 57: the sides turn away too (the critique: a wide, straight-sided, evenly lit neck read as a cylinder
      // plugged into the collar): the throat's front stays lit and the sides fall off past half the radius, most
      // under the jaw, so the neck rounds and narrows to the eye.
      const zc = THREE.MathUtils.lerp(-0.004, 0.01, THREE.MathUtils.clamp((y - 0.27) / 0.14, 0, 1));
      const x = p.getX(i), z = (p.getZ(i) - zc) / 0.86;
      const side = THREE.MathUtils.smoothstep(Math.abs(x) / Math.max(1e-5, Math.hypot(x, z)), 0.2, 0.97);
      // Slice 76: the jaw's shadow starts lower (0.33..0.395 -> 0.3..0.385): since slice 72 lowered the head, its jaw
      // hid the shaded top and the bare neck under the chin lit as bright as the cheek (a pale pipe at the title).
      const jaw = 0.58 * THREE.MathUtils.smoothstep(y, 0.3, 0.385);
      const d = Math.min(0.72, jaw + side * (0.36 + 0.14 * THREE.MathUtils.smoothstep(y, 0.3, 0.38)) * (1 - jaw * 0.5));
      shade[i * 3] = 1 - d * 0.9;
      shade[i * 3 + 1] = 1 - d;
      shade[i * 3 + 2] = 1 - d * 1.05;
    }
    neck.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  }
  skinMat.vertexColors = true;
  addS(neck, skinMat, chest);
  const headPivot = new THREE.Group();
  // Plan item 289: the head a step larger (1.08) and set lower, so the neck shows ~30% less above the collar.
  // Plan item 319 slice 40: 4 mm lower (0.428 -> 0.424), since the jaw line's rise toward the ear bared that much
  // more neck under it.
  // Plan item 319 slice 72: a step larger again (1.08 -> 1.14) and 6 mm lower: the 11-13 critique read a small head
  // on a long thin neck over wide shoulders, a doll's head on a mannequin.
  headPivot.position.set(0, 0.418, 0.014);
  headPivot.scale.setScalar(1.14);
  chest.add(headPivot);
  // The head: an egg with a jaw. The lower front narrows to a chin, the cheekbones sit high, a small nose; C14 (S9.5,
  // the wardrobe sees her from the front): shallow eye sockets under a soft brow, full cheekbones, a lip line.
  // Plan item 319: dense enough that the jaw, chin and cheek planes hold their own curves (40x28, and 24x17 on a
  // phone, drew the jaw as straight facets at a 70 px+ face); a phone keeps 64x44 however low its segment scale.
  const skull = new THREE.SphereGeometry(1, Math.max(64, seg(80)), Math.max(44, seg(56)));
  // Plan item 319 slice 24: the skull's lids and lips also shade it. The face's key wraps wide (slice 13), so the
  // modelled lids and lips barely turned from it and the face read as a decal on a smooth egg (critique, 11-12
  // 05:20). The same relief that displaces the skull is evaluated per pixel from the face's UVs (a phone's skull has
  // rows 0.07 apart, wider than the lid's crease): a soft top light from its slope (the lid fold's underside and the
  // upper lip turned down go darker, the lid's top and the lower lip catch it) and a little cavity where it dips.
  {
    const p = skull.attributes.position as THREE.BufferAttribute;
    // Plan item 319 slice 25: smooth bumps ((1 - r^2)^2), not cones: a cone's slope breaks at its rim and its peak,
    // and the cheek's rim drew a corner in the jaw's silhouette.
    const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => {
      const q = 1 - Math.min(1, ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
      return q * q;
    };
    const shadeRelief = (x: number, y: number): number => {
      let r = 0;
      for (const [amp, cx, cy, rx, ry, mirror] of FACE_RELIEF) {
        const sb = (bx: number) => {
          const q = 1 - Math.min(1, ((x - bx) / rx) ** 2 + ((y - cy) / ry) ** 2);
          return q * q;
        };
        r += amp * (mirror ? sb(cx) + sb(-cx) : sb(cx));
      }
      return r;
    };
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i);
      let y = p.getY(i);
      let z = p.getZ(i);
      const front = Math.max(0, z);
      // Sockets, brow, cheekbones and lips, on the front only (normalised head units).
      let dz = shadeRelief(x, y);
      for (const sx of [-1, 1]) {
        dz -= 0.07 * Math.pow(bump(x, y, 0.36 * sx, 0.06, 0.2, 0.13), 1.5);
        // Plan item 319 slice 2: the brow ridge under the painted brow (it sat a brow's width below it, so the brow
        // was painted on a slope), carried out to the brow's tail.
        dz += 0.04 * bump(x, y, 0.38 * sx, 0.29, 0.3, 0.09);
        // Plan item 319 slice 2: the eye modelled in its socket: a rounded ball under the painted almond, and the upper
        // lid a fold above it, so the eye catches the key along the lid and turns away at the corners.
        dz += 0.032 * bump(x, y, 0.39 * sx, 0.055, 0.22, 0.12);
        // Plan item 319 slice 25: the cheek's fullness lower and broader (0.05 at y -0.2, 0.26x0.2 -> 0.038 at -0.17,
        // 0.32x0.3), so it runs into the jaw's taper instead of bulging out and turning a corner at the jaw.
        // Slice 40: higher and shorter (-0.17, 0.3 tall -> -0.13, 0.25), so its foot no longer widens the jaw's side.
        dz += 0.038 * bump(x, y, 0.5 * sx, -0.13, 0.32, 0.25);
        // Plan item 275: the cheek planes: a ridge along the cheekbone and a hollow below it, angled down toward the
        // mouth's corner, so the side of the face turns away from the key in a plane, not a smooth curve.
        dz += 0.03 * bump(x, y, 0.52 * sx, -0.08, 0.2, 0.07);
        // Plan item 319: shallower (0.045 -> 0.015) now the denser skull resolves it: at full depth it lit as a
        // grey smudge beside each corner of her mouth.
        dz -= 0.015 * Math.pow(bump(x, y, 0.5 * sx, -0.4, 0.17, 0.13), 1.2);
      }
      // Plan item 319 slice 2: the lips modelled, not one blob: the upper lip a forward band along the painted bow, the
      // lower lip fuller under it, and the hollow between the lower lip and the chin, so the mouth has a lit lower lip
      // and a shaded upper one from the mesh, as the paint has.
      // Slice 24: the lids and lips now live in shadeRelief (deeper, and shading as well as displacing).
      // Plan item 319 slice 40: the chin modelled forward. Below the mouth the egg turned down in one broad plane
      // from the lip to the jaw's edge (view normal.y < -0.45 all the way), so the lower face read as a flat,
      // heavy underside. A soft mound under the lip's hollow brings the chin's front up to face the lens, and its
      // underside turns away in a shorter, quicker curve.
      // Slice 99: broader (0.3 -> 0.4 wide), so the chin's front is one rounded pad, not a ridge to a point.
      dz += 0.085 * bump(x, y, 0, -0.8, 0.4, 0.24);
      z += dz * front;
      // Jaw: below the cheekbones the sides draw in, the chin comes forward.
      if (y < 0) {
        const k = -y;
        // Plan item 260: a heart-shaped face, not an egg: the cheeks draw in sooner (k^1.5, so no crease at the
        // cheekbone line) to a narrower, pointed chin.
        // Plan item 275: a softer point and a shorter chin (the long V read as a mannequin's at title distance).
        // Plan item 289: 0.42 -> 0.48, a narrower chin (the shorter face read wide at the jaw).
        // Plan item 319 slice 15: 0.48 -> 0.54 (the critique, 11-12, read the jaw wide and the lower face long).
        // Plan item 319 slice 25: the jaw starts without a kink: `ks` eases in over the cheekbone line (k < 0.15) so
        // the chin's push and the face's shortening don't crease the face at eye level, and the front's push forward
        // and the back's draw-in blend across the side (z -0.25..0.25), where the two branches met in a step that
        // drew a hard corner at the jaw in three-quarter view.
        const ks = k < 0.15 ? (k * k) / 0.3 : k - 0.075;
        // Slice 25: drawn in more gradually (0.54 k^1.6 -> 0.5 k^1.25), so the jaw's angle is a curve, not a corner.
        // Slice 40: the taper starts sooner and ends narrower (0.5 k^1.25 -> 0.56 k^1.1), so the jaw runs in a long
        // convex curve from the cheekbone to a small chin, not straight down the cheek and round a corner.
        // Slice 79: the taper's slope eases off toward the chin (1.25 k^1.1 - 0.25 k^3: the same 0.56 at the chin, a
        // little narrower mid-jaw), so the jaw line rounds into the chin instead of meeting it in a square corner on the
        // far side at the D title.
        // Slice 99: the tip rounder (the critique read a pointed wedge): over the last stretch (k 0.7-1) the taper
        // backs off by up to 0.12, so the chin ends in a small U; the jaw above keeps its width.
        // Slice 107: the back-off larger and from mid-jaw (0.12 over k 0.7-1 -> 0.2 over 0.5-1): the 12-10 critique still
        // read the jaw as a sharp V, two straight lines from the ear to a point; now the lower jaw bows out into the chin.
        x *= 1 - 0.56 * (1.25 * Math.pow(k, 1.1) - 0.25 * k * k * k - 0.2 * THREE.MathUtils.smoothstep(k, 0.5, 1));
        // Slice 40: the jaw line rises from the chin toward the ear: the lower head's sides and back lift (up to 0.11
        // at the side, none at the chin's front), so its underside slopes up and back instead of lying as one flat
        // shelf whose edge met the cheek in a corner.
        // Slice 67: under the chin (k > 0.6) the lift is 0.14 and fades only at the chin's front (z 0.3-0.95): the
        // underside behind the chin hung below it as a pale lump under the near cheek at the D pick. The cheek above
        // keeps 0.11 over z 0-0.8 (lifting it too turned the cheek beside the eye and lost the eyes' 3:1 contrast).
        // Slice 98: the chin's lift fades sooner (z 0.3-0.95 -> 0.25-0.7): fading across the chin's front tilted it
        // down and away from the key, a grey patch beside the chin at the Fixer pick D; now the tilt sits on the jaw's side.
        const ss = THREE.MathUtils.smoothstep;
        const lift = ks * THREE.MathUtils.lerp(0.11 * (1 - ss(z, 0.0, 0.8)), 0.14 * (1 - ss(z, 0.25, 0.7)), ss(k, 0.6, 0.9));
        z = THREE.MathUtils.lerp(z * (1 - 0.45 * ks), z * (1 - 0.1 * ks) + 0.06 * ks, THREE.MathUtils.smoothstep(z, -0.25, 0.25));
        // Plan item 289: the lower face shorter (0.95 -> 0.86), a rounder face, not a long flat egg.
        // Plan item 319 slice 15: shorter again (0.86 -> 0.8), so the chin sits closer under her mouth.
        y = -k + 0.2 * ks + lift;
      }
      // Nose: a small, straight ridge from between the eyes, its tip a little above the lip.
      // Plan item 319 slice 19: a rounded profile ((1 - r^2)^2.6, flat-topped with soft sides), not a cone: the cone's
      // sharp apex lit one flank and shaded the other as a hard-edged wedge once the face's key went smooth.
      // Below the tip it falls gently (0.34, not 0.26), so the underside doesn't turn from the key into a dark dot at P.
      // Plan item 319 slice 100: the ridge rises only to mid-eye (0.26 -> 0.17), a small nose with no long bridge
      // (the 11-22 critique: a seam from the brows to the tip); `noseH` in the shader matches.
      const nr = Math.hypot(x / 0.12, (y + 0.2) / (y < -0.2 ? 0.34 : NOSE_UP));
      const nose = nr < 1 ? Math.pow(1 - nr * nr, 2.6) * front : 0;
      z += nose * 0.13;
      p.setXYZ(i, x, y, z);
    }
  }
  skull.scale(0.072, 0.098, 0.088);
  skull.translate(0, 0.0, 0.01);
  skull.computeVertexNormals();
  // The cap's shape before its scale and tilt: `v` 0..1 from the crown to the hairline, `az` 0 at her front.
  // Plan item 175: shared with the locks laid over it.
  // Plan item 319 slice 50: f^2.2 (was 3.2): the hairline falls from the parting to the temples on a rounder curve,
  // so the forehead is a soft arch rather than flat across the top with a corner where it dropped to the temple.
  // Slice 60: the front reaches a little further (0.43 -> 0.415), so the forehead is shorter and the cap's edge sits
  // lower on the skull, not a skull-cap above a tall, bare brow.
  const capReach = (az: number) => {
    const f = Math.max(0, Math.cos(az));
    const peak = Math.exp(-(az * az) / 0.04) * 0.045;
    return Math.PI * (0.8 - 0.415 * Math.pow(f, 2.2)) + peak * Math.PI;
  };
  const capShape = (v: number, az: number, out = 0) => {
    const polar = v * capReach(az);
    let x = Math.sin(polar) * Math.sin(az);
    let y = Math.cos(polar);
    let z = Math.sin(polar) * Math.cos(az);
    const part = Math.max(0, 1 - Math.abs(x) / 0.1) * Math.max(0, z) * Math.max(0, y) * 0.05;
    const crown = (1 + Math.max(0, y) * Math.max(0, -z) * 0.08 + 0.05 * (1 - Math.max(0, y)) * (1 - Math.max(0, z))) * (1 + out);
    x *= crown;
    z *= crown;
    y = y * crown - part;
    return V(x, y, z);
  };
  const capPlace = new THREE.Matrix4().makeTranslation(0, 0.012, -0.004).multiply(new THREE.Matrix4().makeRotationX(-0.2)).multiply(new THREE.Matrix4().makeScale(0.081, 0.104, 0.1));
  // C14: her face, painted (VISION: large bright eyes with a neat winged liner and two highlights, soft brows with
  // the right one a touch raised, a little colour on the cheeks, rose lips in a half-smile). Painted on the skull's
  // own UVs in metres: u = 0.25 is her front, +x her left (the viewer's right), the canvas top is her crown.
  // Plan item 140: painted per expression (smirk on the title, determined, a wink), repainted on a change.
  // Plan item 319 slice 49: the hair cap's front edge in the face's paint coordinates (metres, as paintFace draws),
  // projected from the skull's centre: under it the paint lays a soft shade and fine hairs, so the forehead meets the
  // hair in a feathered hairline instead of the cap's hard cut (the top-left of her forehead in three-quarter view).
  const hairline: Array<[number, number]> = [];
  for (let a = -1.5; a <= 1.5001; a += 0.025) {
    const q = capShape(1, a).applyMatrix4(capPlace);
    const n = V(q.x / 0.072, q.y / 0.098, (q.z - 0.01) / 0.088).normalize();
    const phi = Math.atan2(n.z, -n.x);
    hairline.push([0.072 * (phi - Math.PI / 2), 0.098 * (Math.PI / 2 - Math.acos(THREE.MathUtils.clamp(n.y, -1, 1)))]);
  }
  const hairLayer = document.createElement("canvas");
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = 2048;
  faceCanvas.height = 1024;
  // Plan item 175: a second face with both eyes shut, the blink's frame (swapped in as the map for ~130 ms, so the
  // material keeps its shader; repainted with the open face on an expression change).
  const blinkCanvas = document.createElement("canvas");
  blinkCanvas.width = faceCanvas.width;
  blinkCanvas.height = faceCanvas.height;
  const paintFace = (expr: FaceExpression, shut = false, into?: HTMLCanvasElement): void => {
    const canvas = into ?? (shut ? blinkCanvas : faceCanvas);
    const W = canvas.width;
    const H = canvas.height;
    const g = canvas.getContext("2d");
    if (g) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = "#d9ad98";
      g.fillRect(0, 0, W, H);
      // Metres on the face -> canvas: 1 normalised unit is H/π pixels, x in units of 0.072 m, y of 0.098 m.
      const k = H / Math.PI;
      g.setTransform(k / 0.072, 0, 0, -k / 0.098, W / 4, H / 2);
      const blob = (x: number, y: number, rx: number, ry: number, col: string, a: number) => {
        g.save();
        g.translate(x, y);
        g.scale(rx, ry);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, col.replace("A", String(a)));
        gr.addColorStop(1, col.replace("A", "0"));
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, 1, 0, Math.PI * 2);
        g.fill();
        g.restore();
      };
      // Shading: warm cheeks, a cooler shadow under the cheekbones and the brow, the lids a touch smoky.
      for (const sx of [-1, 1]) {
        // Plan item 289: more cheek warmth, so the face isn't a pale flat oval at title distance.
        // Plan item 289: the blush higher, on the apples of the cheeks.
        // Plan item 319: softer, warmer and wider (0.74 rose in a 2x1.3 cm oval): after the skin light's saturation
        // lift, the far cheek's blush in a three-quarter view read as a red blotch (a bruise on the class pick).
        // Plan item 752: the near cheek (her right, sx -1, the side the title's three-quarter view turns to the lens)
        // read +5.7 a* over the forehead against the far cheek's +8.4: a little more rose on that apple, a touch wider.
        blob(0.039 * sx, -0.01, sx < 0 ? 0.027 : 0.025, sx < 0 ? 0.017 : 0.016, "rgba(228,124,124,A)", sx < 0 ? 0.74 : 0.5);
        blob(0.045 * sx, -0.034, 0.016, 0.01, "rgba(120,70,62,A)", 0.22);
        blob(0.026 * sx, 0.011, 0.016, 0.009, "rgba(92,58,62,A)", 0.45);
      }
      // Plan item 9: modelling painted in, so the face holds its shape under a flat light: a contour down each side
      // of the face to the jaw, a highlight down the bridge of the nose and on the brow bone and chin, soft shadow
      // either side of the nose and under the jaw line.
      // Plan item 319 slice 13: the dense skull (slice 1) models its own sides and jaw, so the painted contours there
      // are lighter (0.42/0.3 -> 0.2/0.15): doubled with the real shade they drew a dark band down the far cheek.
      for (const sx of [-1, 1]) {
        blob(0.062 * sx, -0.02, 0.016, 0.05, "rgba(150,88,78,A)", 0.2); // the side planes of the face
        // Plan item 319 slice 65: the hanging hair's shadow on the face's outer edge, temple to jaw, so the cheek
        // turns into the hair rather than ending at it as a hard pale edge (the critique: 'a plate').
        blob(0.074 * sx, -0.012, 0.01, 0.048, "rgba(112,64,58,A)", 0.34);
        blob(0.05 * sx, -0.068, 0.02, 0.012, "rgba(130,76,68,A)", 0.06); // along the jaw (slice 75: 0.15 -> 0.06)
        // Plan item 319 slice 93: the face's planes at title distance (the critique's 'flat mask'): the shade either
        // side of the nose deeper where it meets the eye's inner corner, and the cheekbone's light a ridge that runs
        // up and out toward the temple, with the cheek's hollow under it, so the face turns at the cheekbone.
        blob(0.009 * sx, -0.006, 0.0055, 0.017, "rgba(146,86,74,A)", 0.4); // either side of the nose
        blob(0.011 * sx, 0.006, 0.0045, 0.007, "rgba(140,84,74,A)", 0.34); // the eye's inner corner, by the bridge
        blob(0.026 * sx, 0.027, 0.016, 0.005, "rgba(255,226,210,A)", 0.3); // the brow bone
        blob(0.034 * sx, -0.006, 0.012, 0.006, "rgba(255,232,216,A)", 0.44); // top of the cheekbone
        blob(0.046 * sx, 0.0, 0.012, 0.006, "rgba(255,234,218,A)", 0.38); // the cheekbone's ridge, toward the temple
        blob(0.044 * sx, -0.025, 0.018, 0.008, "rgba(140,76,66,A)", 0.3); // the hollow under it
      }
      // Plan item 319 slice 100: the lit bridge and its shadow stroke only on the nose's lower half (the bridge was
      // 0.0 +- 0.02 and the stroke began at the brows): side by side they drew one long seam from the brows to the tip,
      // splitting the face into two planes (the 11-22 critique); the bible's nose is small, a soft tip and no bridge line.
      blob(0, -0.01, 0.0042, 0.01, "rgba(255,232,218,A)", 0.3); // the bridge of the nose
      blob(0, 0.05, 0.02, 0.016, "rgba(255,230,214,A)", 0.22); // the forehead
      blob(0, -0.074, 0.01, 0.006, "rgba(255,228,212,A)", 0.3); // the chin
      // Plan item 260: the underside of the jaw in shadow, so the chin ends in a turned edge, not a pale flat.
      // Plan item 319 slice 75: wider (0.07x0.02 -> 0.095x0.026), so it reaches the near jaw's underside, which the
      // pick's low fill lit as a pale step under a painted jaw band (the 'mask' seam at the D pick).
      blob(0, -0.1, 0.095, 0.026, "rgba(120,66,58,A)", 0.55);
      blob(0, -0.024, 0.008, 0.004, "rgba(110,62,54,A)", 0.26); // under the nose
      blob(0, -0.06, 0.016, 0.006, "rgba(120,72,62,A)", 0.12); // under the lip (slice 33: 0.25 -> 0.12)
      // Plan item 260: a drawn nose (the shadow side of the bridge, a lit tip and two small nostrils) and a deeper
      // contour under the cheekbones, so the face has planes at title distance rather than reading as a smooth egg.
      // Plan item 275: the shadow side of the bridge darker and wider, and a shadow under the tip, so the nose holds.
      // Plan item 319 slice 64: on a phone the shadow side is softer and wider (0.45 -> 0.28) and its stroke starts
      // below the eyes' line at two-thirds strength: at a 57 px face both read as one dark slash between the eyes.
      blob(-0.0062, -0.014, phone ? 0.0045 : 0.004, phone ? 0.009 : 0.01, "rgba(132,74,62,A)", phone ? 0.26 : 0.36);
      // Plan item 319 slice 19: the tip's shadow and the nostrils lighter (0.5/0.7 -> 0.32/0.42): at P they merged into
      // one dark dot under a nose the rounded ridge now models.
      blob(0, -0.0225, 0.0085, 0.0032, "rgba(104,56,48,A)", 0.32);
      g.strokeStyle = phone ? "rgba(118,62,52,0.5)" : "rgba(118,62,52,0.8)";
      g.lineCap = "round";
      g.lineWidth = 0.0022;
      g.beginPath();
      g.moveTo(-0.0058, -0.01);
      g.quadraticCurveTo(-0.0075, -0.012, -0.0068, -0.02);
      g.stroke();
      // Plan item 319 slice 48: the shadow line turns under the tip into the nostril's wing, an illustrator's nose
      // (the critique read a lone faint stroke as a smudge at title distance), thinner as it turns.
      g.lineWidth = 0.0017;
      g.beginPath();
      g.moveTo(-0.0068, -0.02);
      g.quadraticCurveTo(-0.0066, -0.0252, -0.0018, -0.0262);
      g.stroke();
      blob(0.001, -0.019, 0.006, 0.004, "rgba(255,236,222,A)", 0.45);
      g.fillStyle = "rgba(96,48,42,0.42)";
      for (const sx of [-1, 1]) {
        g.beginPath();
        g.ellipse(0.0045 * sx, -0.0245, 0.0022, 0.0011, -0.3 * sx, 0, Math.PI * 2);
        g.fill();
        blob(0.052 * sx, -0.04, 0.012, 0.02, "rgba(140,78,70,A)", 0.24); // slice 13: 0.42 -> 0.24, as above
      }
      // Plan item 319 slice 49: the feathered hairline. A soft warm shade a few millimetres deep under the cap's edge
      // (the hair's own shadow on the forehead), then fine hairs combed back into it, denser at the edge, so the skin
      // fades into the hair rather than ending at the cap's line.
      {
        // Drawn on a layer, then faded out below the brows (y 0.012 -> 0.03 m), so the forehead and temples take it
        // and the cheeks beside the hanging locks don't.
        hairLayer.width = W;
        hairLayer.height = H;
        const h = hairLayer.getContext("2d");
        if (h) {
          h.setTransform(g.getTransform());
          h.lineJoin = "round";
          h.lineCap = "round";
          const path = (dy: number) => {
            h.beginPath();
            hairline.forEach(([x, y], i) => (i ? h.lineTo(x, y + dy) : h.moveTo(x, y + dy)));
          };
          // Slice 60: a deeper shade (0.09/0.13 -> 0.14/0.2), so the edge reads as hair's shadow at D, not a cut.
          // Layered strokes, widest and faintest first, rather than a canvas blur filter (Safari's 2D canvas ignores it).
          for (let w = 0.014; w > 0.0015; w -= 0.0015) {
            h.strokeStyle = w > 0.006 ? "rgba(110,60,50,0.14)" : "rgba(56,32,26,0.2)";
            h.lineWidth = w;
            path(w > 0.006 ? -0.002 : 0);
            h.stroke();
          }
          // Fine hairs: deterministic, 1.1 mm apart, each 1.5-4.5 mm long, leaning away from the face's centre line.
          let seed = 7;
          const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
          for (let i = 1; i < hairline.length; i++) {
            const [x0, y0] = hairline[i - 1]!;
            const [x1, y1] = hairline[i]!;
            const len = Math.hypot(x1 - x0, y1 - y0);
            for (let t = 0; t < len; t += 0.0011) {
              const x = x0 + ((x1 - x0) * t) / len;
              const y = y0 + ((y1 - y0) * t) / len;
              const l = 0.0015 + rnd() * 0.003;
              const lean = Math.sign(x) * (0.25 + rnd() * 0.35);
              h.strokeStyle = `rgba(40,24,20,${(0.35 + rnd() * 0.35).toFixed(2)})`;
              h.lineWidth = 0.0005 + rnd() * 0.0004;
              h.beginPath();
              h.moveTo(x, y + 0.0008);
              h.quadraticCurveTo(x + lean * l * 0.2, y - l * 0.5, x + lean * l * 0.5, y - l);
              h.stroke();
            }
          }
          // Plan item 319 slice 96: the side-swept fringe (slice 74, `FRINGE`) casts its shadow on the forehead: it
          // rides 5 mm off the skin, and the bare forehead under it lit right up to its edge, so the lock read as
          // pasted on (the 11-19 16:55 critique: 'the forehead ends in a hard edge against the hair'). A soft warm
          // shade a few millimetres under its line, deepest at the parting where it lies flattest.
          {
            const fr = FRINGE.map(([x, y]) => {
              const nx = x / 0.072;
              const ny = y / 0.098;
              const n = V(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))).normalize();
              return [0.072 * (Math.atan2(n.z, -n.x) - Math.PI / 2), 0.098 * Math.asin(n.y)] as const;
            });
            for (let w = FRINGE_SHADE.width; w > 0.0015; w -= 0.0015) {
              h.strokeStyle = `rgba(92,52,44,${(FRINGE_SHADE.alpha * (1 - w / FRINGE_SHADE.width) + 0.03).toFixed(3)})`;
              h.lineWidth = w;
              h.beginPath();
              fr.forEach(([x, y], i) => (i ? h.lineTo(x, y - FRINGE_SHADE.drop) : h.moveTo(x, y - FRINGE_SHADE.drop)));
              h.stroke();
            }
          }
          h.globalCompositeOperation = "destination-in";
          const fade = h.createLinearGradient(0, 0.012, 0, 0.03);
          fade.addColorStop(0, "rgba(0,0,0,0)");
          fade.addColorStop(1, "rgba(0,0,0,1)");
          h.fillStyle = fade;
          h.fillRect(-0.2, -0.2, 0.4, 0.4);
          h.globalCompositeOperation = "source-over";
          g.save();
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.drawImage(hairLayer, 0, 0);
          g.restore();
        }
      }
      // The eyes: almond whites, a hazel iris, the pupil, two highlights, a winged liner and a lower lash line.
      for (const sx of [-1, 1]) {
        // Plan item 140: at title distance (a 120 px face) item 9's eyes read as two dots; 1.3x again, set a little
        // wider, every part of the eye scaled with them (E), the catch-lights larger still.
        // Plan item 289: larger again (1.3 -> 1.5): small eyes under heavy brows read stern.
        const E = 1.5;
        const ex = 0.0285 * sx;
        const ey = 0.006;
        // Plan item 9: larger, brighter eyes (the bible's "large bright eyes"), about a fifth up on C14's.
        const hw = 0.0135 * E;
        const hh = 0.0069 * E;
        // A wink closes her left eye (the viewer's right) to a lashed curve, the wing still out past it; a blink
        // (plan item 175) closes both.
        if (shut || (expr === "wink" && sx > 0)) {
          g.strokeStyle = "#120a08";
          g.lineCap = "round";
          g.lineWidth = 0.0024 * E;
          g.beginPath();
          g.moveTo(ex - hw * sx, ey + hh * 0.2);
          g.quadraticCurveTo(ex, ey - hh * 1.1, ex + hw * sx, ey + hh * 0.5);
          g.lineTo(ex + (hw + 0.0058 * E) * sx, ey + hh * 1.3);
          g.stroke();
          g.strokeStyle = "rgba(110,64,58,0.55)";
          g.lineWidth = 0.001 * E;
          g.beginPath();
          g.moveTo(ex - hw * 0.8 * sx, ey + hh * 1.2);
          g.quadraticCurveTo(ex, ey + hh * 2.2, ex + hw * sx, ey + hh * 1.4);
          g.stroke();
        } else {
        const almond = () => {
          g.beginPath();
          g.moveTo(ex - hw, ey);
          g.bezierCurveTo(ex - hw * 0.5, ey + hh * 1.5, ex + hw * 0.5, ey + hh * 1.6, ex + hw, ey + hh * 0.2);
          g.bezierCurveTo(ex + hw * 0.5, ey - hh * 1.3, ex - hw * 0.5, ey - hh * 1.25, ex - hw, ey);
          g.closePath();
        };
        // Plan item 319 slice 10: a soft warm taupe on the lid under the brow, so the liner sits in make-up, not on bare
        // skin (the critique read a black band over a doll's eye).
        blob(ex + hw * 0.2 * sx, ey + hh * 1.9, hw * 1.15, hh * 1.25, "rgba(118,72,66,A)", 0.34);
        // Plan item 319 slice 32: the open eye a sixth narrower (the lids, liner and lashes squashed about the eye's
        // line; the iris stays round, so the lids cover its top and foot), and the irises turned in a touch rather
        // than out: wide whites round both irises, each set outward, read as a blank, startled stare off camera
        // (critique, 11-12 08:35), not the bible's knowing smirk.
        // Plan item 727: the determined look narrows her eyes (0.84 -> 0.74), a set, focused gaze: with the brows alone it
        // changed 1.1% of the title head's pixels against the smirk and read as the same face.
        // Plan item 957: the wince screws both eyes nearly shut (0.4), the lids pressed, not closed.
        const lidK = expr === "determined" ? 0.74 : expr === "worried" ? 0.92 : expr === "delighted" ? 0.8 : expr === "wince" ? 0.4 : 0.84;
        const squash = () => {
          g.translate(0, ey);
          g.scale(1, lidK);
          g.translate(0, -ey);
        };
        g.save();
        g.save();
        squash();
        almond();
        g.restore();
        // Plan item 260: a warmer white (a pure white read as a doll's stare under the toon key).
        // Plan item 319 slice 101: a step brighter (#e4d4cb -> #ece0d6; still under the catch-light key's 0.86 floor):
        // the 11-22 critique read the whites as grey at the title.
        g.fillStyle = "#ece0d6";
        g.fill();
        g.clip();
        // Plan item 319 slice 106: the inner corner is flesh (the caruncle), not white. The whites reached to 8 mm of
        // the centre line, so in the title's three-quarter view the far eye's inner corner showed beside the bridge as
        // a pale grey dot on her nose (the sclera's lift caught it; the 12-10 critique's 'dots on the centre line').
        {
          const cx = ex - hw * sx;
          const car = g.createRadialGradient(cx, ey, 0, cx, ey, hw * 0.55);
          car.addColorStop(0, "rgba(196,124,114,1)");
          car.addColorStop(0.55, "rgba(214,160,146,0.9)");
          car.addColorStop(1, "rgba(214,160,146,0)");
          g.fillStyle = car;
          g.fillRect(cx - hw, ey - hh * 2, hw * 2, hh * 4);
        }
        const ix = ex - 0.0005 * E * sx;
        // A hazel iris: a warm amber ring round the pupil, darkening to a limbal ring at the edge.
        // Plan item 260: a larger iris, less white round it (the bible's "large bright eyes" are the iris).
        const ir = 0.0082 * E;
        const iris = g.createRadialGradient(ix, ey + 0.0004, 0, ix, ey + 0.0004, ir);
        // Plan item 205: a deeper hazel, so the eye holds as a dark shape at title distance (3:1 on the cheek).
        // Plan item 260: a warm amber core, so the iris reads hazel under the toon flats rather than grey.
        // Plan item 289: a brighter amber core (the same-person check read the iris as dull grey-brown).
        iris.addColorStop(0, "#8a561c");
        iris.addColorStop(0.45, "#9a6424");
        iris.addColorStop(0.8, "#32200f");
        iris.addColorStop(1, "#1e120a");
        g.fillStyle = iris;
        g.beginPath();
        g.ellipse(ix, ey + 0.0004, ir, ir * (0.072 / 0.098) * 1.36, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#2e1c10";
        g.beginPath();
        g.ellipse(ix, ey + 0.0004, ir, ir * (0.072 / 0.098) * 1.36, 0, 0, Math.PI * 2);
        g.lineWidth = 0.0012 * E;
        g.strokeStyle = "#24160c";
        g.stroke();
        g.beginPath();
        g.ellipse(ix, ey + 0.0004, 0.0046 * E, 0.0046 * E, 0, 0, Math.PI * 2);
        g.fill();
        // The lid's shadow across the top of the iris.
        // Plan item 275: a heavier lid: its shadow lies across the top third of the iris, so the look is hers, not a
        // doll's stare.
        // Plan item 319 slice 10: lighter (0.78 -> 0.55), so the iris's top reads as shaded hazel, not a black bar.
        g.fillStyle = "rgba(40,20,16,0.55)";
        g.fillRect(ex - hw, ey + hh * 0.45, hw * 2, hh * 1.3);
        g.fillStyle = "#fffaf4";
        g.beginPath();
        // Plan item 275: two small, sharp catchlights (item 9's broad ones washed the iris to grey at title distance).
        // Plan item 752: half as large again (0.0019 -> 0.0028, the second 0.0009 -> 0.0018): on the 1440 poster each
        // read as a 1 px speck, so the eyes held no light; now 2-3 px each, still clear of the pupil's centre.
        g.ellipse(ix - 0.0028 * E, ey + 0.0026 * E, 0.0028 * E, 0.0024 * E, 0, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.ellipse(ix + 0.003 * E, ey - 0.0026 * E, 0.0018 * E, 0.0015 * E, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.save();
        squash();
        // The liner: heavier on the upper lid, out to a wing that lifts past the outer corner.
        g.fillStyle = "#120a08";
        const ox = ex + hw * sx;
        g.beginPath();
        g.moveTo(ex - hw * sx * 1.02, ey - 0.0002);
        g.bezierCurveTo(ex - hw * 0.5 * sx, ey + hh * 1.55, ex + hw * 0.5 * sx, ey + hh * 1.65, ox, ey + hh * 0.25);
        // Plan item 205: a heavier upper line and a longer wing (the liner is what reads at title distance).
        // Plan item 319 slice 10: a slim line that thickens outward to a sharp, lifted wing (the critique: a heavy band
        // over the lid, no visible wing). The line is about two-thirds of item 205's depth; the wing runs further out and up.
        // Plan item 319 slice 101: the wing longer and fuller at its root (0.0118 -> 0.0136 out, 2.45 -> 2.6 up, its
        // underside from 1.0 -> 1.2): the 11-22 critique read the liner as barely there at the title.
        // Plan item 752: a bolder wing again (0.0136 -> 0.0164 out, 2.6 -> 2.95 up, its root 1.2 -> 1.45 deep): the
        // critique still read the liner as faint at title D; the wing is what carries a made-up eye at 70 px.
        g.lineTo(ox + 0.0164 * E * sx, ey + hh * 2.95);
        g.lineTo(ox - 0.0016 * E * sx, ey + hh * 1.45);
        // Plan item 752: the line itself a fifth deeper over the lid (3.0/2.2 -> 3.4/2.5), so it holds as black at 70 px
        // rather than filtering to a brown hairline.
        g.bezierCurveTo(ex + hw * 0.45 * sx, ey + hh * 3.4, ex - hw * 0.5 * sx, ey + hh * 2.5, ex - hw * sx * 1.02, ey - 0.0002);
        g.closePath();
        g.fill();
        // Plan item 260: three lashes flicked out from the outer half of the lid, so the liner reads as lashes too.
        g.strokeStyle = "#120a08";
        g.lineCap = "round";
        g.lineWidth = 0.0016 * E;
        for (const [f, l] of [[0.25, 0.0042], [0.55, 0.0052], [0.82, 0.0058]] as const) {
          const lx = ex + hw * (f * 2 - 1) * 0.9 * sx;
          const ly = ey + hh * (1.9 - 0.9 * f * f);
          g.beginPath();
          g.moveTo(lx, ly);
          g.quadraticCurveTo(lx + l * 0.35 * sx, ly + l * 0.8, lx + l * 0.9 * sx, ly + l * 0.95);
          g.stroke();
        }
        g.strokeStyle = "rgba(30,16,12,0.9)";
        g.lineWidth = 0.002 * E;
        g.beginPath();
        g.moveTo(ex - hw * 0.7 * sx, ey - hh * 0.95);
        g.quadraticCurveTo(ex + hw * 0.3 * sx, ey - hh * 1.35, ex + hw * sx, ey + hh * 0.1);
        g.stroke();
        // The lid crease.
        g.strokeStyle = "rgba(110,64,58,0.55)";
        g.lineWidth = 0.001 * E;
        g.beginPath();
        g.moveTo(ex - hw * 0.8 * sx, ey + hh * 2.1);
        g.quadraticCurveTo(ex + hw * 0.1 * sx, ey + hh * 3.3, ex + hw * 1.05 * sx, ey + hh * 1.9);
        g.stroke();
        g.restore();
        }
        // Soft brows, her right (sx -1) a touch higher at the arch.
        // Plan item 140: higher over the larger eyes, a little fuller and longer.
        // Determined: both level, drawn down at the inner ends. A wink lowers the winking side's brow.
        // Plan item 275: the bible's raised right brow, there in every look (most in the smirk), and clear at title distance.
        // Plan item 319 slice 85: the determined look's raise 0.0026 -> 0.004 (the critique read the Ghost's pick brows as
        // a level pair).
        const raise = sx < 0 ? (expr === "smirk" ? 0.0068 : expr === "wink" ? 0.0042 : 0.004) : 0;
        // Plan item 289: set higher over the larger eyes, lighter and arched.
        // Plan item 727: determined sets both brows lower (0.0022) and draws their inner heads down further (-0.0034 ->
        // -0.0058), so the knit reads at title distance.
        // Plan item 957: worried lifts both brows' inner heads (the tails stay), delighted lifts both brows a little.
        // The wince sets both brows low (0.0028) and knits their inner heads hard down (-0.0066).
        const by = 0.0315 + raise - (expr === "wink" && sx > 0 ? 0.0018 : 0) - (expr === "determined" ? 0.0022 : expr === "wince" ? 0.0028 : 0) + (expr === "worried" ? 0.0012 : expr === "delighted" ? 0.0024 : 0);
        const inner = expr === "determined" ? -0.0058 : expr === "worried" ? 0.0056 : expr === "delighted" ? 0.001 : expr === "wince" ? -0.0066 : 0;
        // Plan item 205: a fuller, darker brow, so it holds as a stroke at title distance.
        // Plan item 275: fuller at the head, tapering to the tail, peaking two-thirds out.
        // Plan item 319 slice 9: a dark warm brown, not near-black, and a fifth slimmer at the head (the critique
        // read thick dark bars), still a stroke at title distance.
        // Plan item 319 slice 57: a third deeper again, its lower edge bowed further and the head fuller, and a
        // shade darker, so the brows hold as strokes on a 57 px phone face (the critique: brows gone at P).
        g.fillStyle = "#1e0f08";
        g.beginPath();
        g.moveTo(0.0085 * sx, by - 0.0012 + inner);
        // Plan item 319 slice 42: the raised brow also arches (its peak lifts by most of the raise again, its head and
        // tail don't), so it reads as one quizzical brow, not a level pair set at two heights (the critique: level
        // brows, a flat expression).
        const arch = raise * 0.8;
        g.quadraticCurveTo(0.03 * sx, by + 0.0102 + arch, 0.0475 * sx, by - 0.0036 - arch * 0.3);
        // Plan item 289: a deeper brow body (the lower edge bowed down), so the brows hold as strokes at title distance.
        g.quadraticCurveTo(0.03 * sx, by + 0.0002 + arch, 0.0085 * sx, by - 0.0084 + inner);
        g.closePath();
        g.fill();
      }
      // Rose lips in a half-smile: her left corner lifts a little.
      // Plan item 140: fuller (1.3x) and a deeper, more saturated rose, so they read as lips at title distance.
      const my = -0.047;
      g.save();
      g.translate(0, my);
      // The corners: the smirk lifts her left (the viewer's right), a wink both, determined presses them level.
      // Plan item 319 slice 9: the smirk's lifted corner higher (0.0038 -> 0.0056): it read as a neutral line.
      // Slice 89: both corners up a touch more (0.0018/0.0056 -> 0.0032/0.0078): still read blank and sombre.
      // Plan item 319 slice 85: determined keeps a trace of her half-smile (her left corner 0.0008 -> 0.0026): level
      // corners read sullen on the Ghost's and Butcher's picks (the bible's default is a confident half-smile).
      // Plan item 319 slice 104: determined lifts both corners (0.0006/0.0026 -> 0.0036/0.0054; her right, the corner the
      // pick's turned head shows, as much as the smirk's) and its lips fuller (y 1.18 ->
      // 1.3), with a fainter crease: the acceptance critique read the Ghost's pick face as a blank stare (no half-smile).
      // Plan item 957: worried turns both corners down; delighted lifts both high.
      // The wince pulls them back and down, her right lower (a grimace through set teeth).
      const [lc, rc] = expr === "determined" ? [0.0036, 0.0054] : expr === "wink" ? [0.0028, 0.004] : expr === "worried" ? [-0.0018, -0.0008] : expr === "delighted" ? [0.0102, 0.0114] : expr === "wince" ? [-0.0024, 0.0004] : [0.0032, 0.0078];
      // Plan item 289: a little wider again (1.3 -> 1.42), so the rose mouth carries at title distance.
      // Slice 89: the smirk wider still (1.42 -> 1.56): at title distance the mouth was a dot under the nose.
      g.scale(expr === "smirk" ? 1.56 : expr === "delighted" ? 1.62 : expr === "worried" ? 1.3 : expr === "wince" ? 1.58 : 1.42, expr === "determined" || expr === "worried" ? 1.3 : expr === "delighted" ? 1.5 : expr === "wince" ? 1.12 : 1.45);
      // Plan item 319 slice 104: the line between the lips dips at its middle (the upper lip's foot with it), so the
      // corners turn up from it: with the line nearly straight the lifted corners read as a pout at the title and pick.
      const dip = expr === "wink" ? 0.0012 : expr === "worried" || expr === "wince" ? 0.0006 : expr === "delighted" ? 0.0034 : 0.0018;
      g.translate(0, -my);
      // Slice 89: a lighter, glossier rose (#b02a4c -> #c8405e, the upper #86203c -> #a02c48): item 306's skin light
      // is rebuilt from the paint's luminance, so the darker rose drew as a brown smudge (the 11-18 17:10 critique).
      g.fillStyle = "#c8405e";
      g.beginPath();
      g.moveTo(-0.0165, my + lc);
      g.bezierCurveTo(-0.009, my + 0.0058, -0.003, my + 0.0072, 0, my + 0.0048);
      g.bezierCurveTo(0.003, my + 0.0072, 0.009, my + 0.0062, 0.0168, my + rc);
      g.bezierCurveTo(0.009, my - 0.0072, -0.009, my - 0.0078, -0.0165, my + lc);
      g.closePath();
      g.fill();
      // Plan item 319 slice 102: the mouth shaded as a form (the critique's point 5: one flat rose read as a sticker):
      // the lower lip's middle fuller and lighter, the colour deepening into the corners where the lips turn in.
      g.save();
      g.clip();
      const lipShade = g.createRadialGradient(0.0015, my - 0.0034, 0.0015, 0.0015, my - 0.0014, 0.0185);
      lipShade.addColorStop(0, "rgba(236,104,128,0.55)");
      lipShade.addColorStop(0.5, "rgba(200,64,94,0)");
      lipShade.addColorStop(1, "rgba(92,20,38,0.75)");
      g.fillStyle = lipShade;
      g.fillRect(-0.02, my - 0.01, 0.04, 0.02);
      g.restore();
      // Plan item 275: the upper lip turned from the light (deeper rose) under a lit edge along the cupid's bow.
      g.fillStyle = "#a02c48";
      g.beginPath();
      g.moveTo(-0.0165, my + lc);
      g.bezierCurveTo(-0.009, my + 0.0058, -0.003, my + 0.0072, 0, my + 0.0048);
      g.bezierCurveTo(0.003, my + 0.0072, 0.009, my + 0.0062, 0.0168, my + rc);
      g.bezierCurveTo(0.008, my + 0.0018 - dip, -0.008, my + 0.0012 - dip, -0.0165, my + lc);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(255,226,214,0.75)";
      g.lineWidth = 0.0009;
      g.beginPath();
      g.moveTo(-0.012, my + 0.0058);
      g.bezierCurveTo(-0.006, my + 0.0084, -0.0025, my + 0.0088, 0, my + 0.0064);
      g.bezierCurveTo(0.0025, my + 0.0088, 0.006, my + 0.0086, 0.0124, my + 0.0062);
      g.stroke();
      g.strokeStyle = "#5e1e28";
      g.lineWidth = 0.0011;
      g.beginPath();
      g.moveTo(-0.0165, my + lc);
      g.bezierCurveTo(-0.008, my + 0.0012 - dip, 0.008, my + 0.0018 - dip, 0.0168, my + rc);
      g.stroke();
      // Plan item 319 slice 59: the smirk's lifted corner tucks into a short soft crease that curls up past it (the
      // critique read the lifted corner alone as a blank look; the bible's default is a confident half-smile).
      if (expr === "smirk" || expr === "wink" || expr === "determined" || expr === "delighted") {
        g.strokeStyle = expr === "determined" ? "rgba(94,30,40,0.4)" : "rgba(94,30,40,0.6)";
        g.lineWidth = 0.0012;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(0.0158, my + rc - 0.0006);
        g.quadraticCurveTo(0.0196, my + rc + 0.0004, 0.0204, my + rc + 0.0034);
        g.stroke();
      }
      // Plan item 957: the wince shows her set teeth, an ivory band along the lips' line.
      if (expr === "wince") {
        g.strokeStyle = "#efe4da";
        g.lineWidth = 0.0034;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(-0.0118, my + lc * 0.7 + 0.0004);
        g.bezierCurveTo(-0.006, my + 0.0008 - dip, 0.006, my + 0.0012 - dip, 0.012, my + rc * 0.7 + 0.0004);
        g.stroke();
      }
      // The gloss on the lower lip.
      // Plan item 319 slice 107: a rose sheen (was near-white at 0.95), and the glint below a thin streak (3.6x1.2 ->
      // 2.2x0.55 mm) on the lip's upper fullness: at the P title the white oval read as a tooth under her lip.
      blob(0.003, my - 0.0028, 0.0068, 0.0017, "rgba(255,196,208,A)", 0.7);
      // Plan item 752: the gloss's hot core, a catch-light-white texel (#fffaf4, which the face's shader keys as a
      // specular point) so the lower lip holds one wet glint under the key instead of a matte rose.
      g.fillStyle = "#fffaf4";
      g.beginPath();
      g.ellipse(0.0034, my - 0.0026, 0.0022, 0.00055, -0.08, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  };
  let faceExpr: FaceExpression = "smirk";
  paintFace(faceExpr);
  paintFace(faceExpr, true);
  let faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 4;
  // Plan item 275: one open-faced map per expression, painted once and kept, so the title's turn between two looks
  // swaps a map instead of repainting and re-uploading 2048x1024 every 10 s (a frame hitch on a phone).
  const faceTexes = new Map<FaceExpression, THREE.CanvasTexture>([[faceExpr, faceTex]]);
  const faceMap = (e: FaceExpression): THREE.CanvasTexture => {
    let tex = faceTexes.get(e);
    if (!tex) {
      const c = document.createElement("canvas");
      c.width = faceCanvas.width;
      c.height = faceCanvas.height;
      paintFace(e, false, c);
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      faceTexes.set(e, tex);
    }
    return tex;
  };
  const blinkTex = new THREE.CanvasTexture(blinkCanvas);
  blinkTex.colorSpace = THREE.SRGBColorSpace;
  blinkTex.anisotropy = 4;
  // Plan item 306: matte skin (0.5 laid a broad white sheen over the face under the pick's strong key).
  const faceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: faceTex, roughness: 0.82, metalness: 0, fog: false });
  rimify(faceMat, 0.25, 1, 4);
  // Plan item 319 slice 24: the relief's shade multiplies the face's final light (after item 306's skin light, which
  // rebuilds the light from the albedo's luminance and so would cancel it as an albedo or vertex colour). A touch
  // warmer in the shade (skin's subsurface red), so the crease and the mouth's line read as skin, not grime.
  // Slice 33: warmer again (green and blue 0.05/0.1 -> 0.14/0.26 of the shade), so the lip's underside reads rose.
  {
    const rim = faceMat.onBeforeCompile.bind(faceMat);
    const f = (n: number) => n.toFixed(4);
    const terms = FACE_RELIEF.map(([amp, cx, cy, rx, ry, mirror]) =>
      mirror
        ? `r += ${f(amp)} * ( rb( p, vec2( ${f(cx)}, ${f(cy)} ), vec2( ${f(rx)}, ${f(ry)} ) ) + rb( p, vec2( ${f(-cx)}, ${f(cy)} ), vec2( ${f(rx)}, ${f(ry)} ) ) );`
        : `r += ${f(amp)} * rb( p, vec2( ${f(cx)}, ${f(cy)} ), vec2( ${f(rx)}, ${f(ry)} ) );`,
    ).join("\n");
    const fn = `float rb( vec2 p, vec2 c, vec2 r ) { vec2 d = ( p - c ) / r; float q = 1.0 - min( 1.0, dot( d, d ) ); return q * q; }
float faceRelief( vec2 p ) { float r = 0.0; ${terms} return r; }
float noseH( vec2 p ) {
  vec2 q = p;
  if ( q.y < 0.0 ) {
    float k = -q.y;
    float ks = k < 0.15 ? k * k / 0.3 : k - 0.075;
    q.x *= 1.0 - 0.56 * ( 1.25 * pow( k, 1.1 ) - 0.25 * k * k * k );
    q.y = -k + 0.2 * ks;
  }
  float nr2 = dot( vec2( q.x / 0.12, ( q.y + 0.2 ) / ( q.y < -0.2 ? 0.34 : ${f(NOSE_UP)} ) ), vec2( q.x / 0.12, ( q.y + 0.2 ) / ( q.y < -0.2 ? 0.34 : ${f(NOSE_UP)} ) ) );
  return nr2 < 1.0 ? 0.13 * pow( 1.0 - nr2, 2.6 ) : 0.0;
}
float reliefShade( vec2 uv ) {
  float th = ( 1.0 - uv.y ) * PI, ph = uv.x * PI2;
  float st = sin( th );
  vec2 p = vec2( -cos( ph ) * st, cos( th ) );
  float front = max( 0.0, sin( ph ) * st );
  const float e = 0.004;
  float fy = ( faceRelief( p + vec2( 0.0, e ) ) - faceRelief( p - vec2( 0.0, e ) ) ) / ( 2.0 * e );
  float s = 1.0 - ${f(RELIEF_SLOPE)} * clamp( fy, -0.6, 0.8 ) + ${f(RELIEF_CAVITY)} * min( 0.0, faceRelief( p ) );
  // Plan item 319 slice 95: the nose's planes. Its ridge is only two or three of the skull's columns wide, so its
  // normals barely turned from the key and it read as a painted line on a flat mask; its slope is evaluated here
  // (the skull's own nose and jaw formulas) and lit by the key: the flank away from it and the underside go into shade.
  vec2 gx = vec2( e, 0.0 ), gy = vec2( 0.0, e );
  float nx = ( noseH( p + gx ) - noseH( p - gx ) ) / ( 2.0 * e );
  float ny = ( noseH( p + gy ) - noseH( p - gy ) ) / ( 2.0 * e );
  float nl = 0.45 * nx * ${f(NOSE_KEY_X)} - 0.5 * ny;
  s *= 1.0 + ${f(NOSE_SHADE)} * clamp( nl, -0.6, 0.0 ) + ${f(NOSE_LIGHT)} * clamp( nl, 0.0, 0.5 );
  // Its cast shadow, a portrait's loop light: marched toward the key over the nose's height field, a soft shade falls
  // below and beside the nose on the side away from the key.
  float h0 = noseH( p ), occ = 0.0;
  for ( int i = 1; i <= 6; i++ ) {
    float t = 0.03 * float( i );
    occ = max( occ, noseH( p + t * vec2( -0.67, 0.74 ) ) - h0 - t * ${f(NOSE_CAST_SLOPE)} );
  }
  s *= 1.0 - ${f(NOSE_CAST)} * smoothstep( 0.0, 0.025, occ );
  return mix( 1.0, clamp( s, 0.74, 1.15 ), front );
}`;
    faceMat.onBeforeCompile = (sh, r) => {
      rim(sh, r);
      // Plan item 872: the skull's smooth ellipsoid normal (its scale and centre, `skull.scale`/`translate`), for the split.
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vEllN;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvEllN = normalMatrix * ( ( position - vec3( 0.0, 0.0, 0.01 ) ) / vec3( 0.005184, 0.009604, 0.007744 ) );");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vEllN;\n${fn}`)
        .replace(
          "#include <opaque_fragment>",
          "{ float rs = reliefShade( vMapUv ); outgoingLight *= rs * vec3( 1.0, 1.0 - 0.14 * max( 0.0, 1.0 - rs ), 1.0 - 0.26 * max( 0.0, 1.0 - rs ) ); }\n#include <opaque_fragment>",
        );
    };
    const key = faceMat.customProgramCacheKey.bind(faceMat);
    faceMat.customProgramCacheKey = () => `${key()}-relief`;
  }
  mats.push(faceMat);
  addS(skull, faceMat, headPivot);
  // Hair: a glossy shell over the crown, swept back from a centre parting, full at the sides over the tops of the
  // ears, gathered at the nape into a low twisted knot (CATHODE's work look).
  // Plan item 9: the cap's rows are laid out between the crown and a hairline that depends on the azimuth (high at the
  // forehead with a soft peak at the centre parting, sweeping down past the temples, low over the ears and the nape),
  // so its front edge is one smooth curve instead of a deformed sphere's saw-tooth.
  const cap = new THREE.SphereGeometry(1, seg(96), seg(22), 0, Math.PI * 2, 0, 1);
  {
    const p = cap.attributes.position as THREE.BufferAttribute;
    // az 0 = her front (+z), the hairline's polar reach (`capReach`, shared with the locks and the painted hairline).
    const reach = capReach;
    for (let i = 0; i < p.count; i++) {
      const x0 = p.getX(i);
      const y0 = p.getY(i);
      const z0 = p.getZ(i);
      const v = Math.acos(THREE.MathUtils.clamp(y0, -1, 1)); // 0..1 rad: the row's share of the way down
      const az = Math.atan2(x0, z0);
      const polar = v * reach(az);
      let x = Math.sin(polar) * Math.sin(az);
      let y = Math.cos(polar);
      let z = Math.sin(polar) * Math.cos(az);
      // The parting: a shallow groove down the middle at the front; volume at the crown; soft waves at the sides.
      const part = Math.max(0, 1 - Math.abs(x) / 0.1) * Math.max(0, z) * Math.max(0, y) * 0.05;
      const crown = 1 + Math.max(0, y) * Math.max(0, -z) * 0.08 + 0.05 * (1 - Math.max(0, y)) * (1 - Math.max(0, z));
      // Combed strands from the parting: ridges that run down and back, catching the back light.
      const ridge = 1 + 0.006 * Math.sin(az * 34 + polar * 3) * (0.4 + 0.6 * Math.max(0, y));
      x *= crown * ridge;
      z *= crown * ridge;
      y = y * crown - part;
      void x0;
      p.setXYZ(i, x, y, z);
    }
  }
  cap.scale(0.081, 0.104, 0.1);
  cap.rotateX(-0.2);
  cap.translate(0, 0.012, -0.004);
  cap.computeVertexNormals();
  addS(cap, hairMat, headPivot);
  // Plan item 147: the long hair's rest positions, so the update can sway its lower lengths in the wind.
  let hairRest: Float32Array | null = null;
  let hairGeo: THREE.BufferGeometry | null = null;
  let hairCols = 0;
  let hairRows = 0;
  let lockGeo: THREE.BufferGeometry | null = null;
  // Plan item 319: the index count of the sheet's locks alone, before the face-framing wisps and curtains: under the
  // Ghost's hood the draw range stops there, so the hood holds her hair back off her face.
  let lockSheetIdx = Infinity;
  let lockRest: Float32Array | null = null;
  // Per lock vertex: its place on the sheet's grid (column, row), so it sways with the sheet under it.
  let lockAt: Float32Array | null = null;
  // Plan item 790: the sheet's 34 locks come first in the lock mesh; they ride the sheet's own push off the coat.
  let sheetLockVerts = 0;
  let sheetPush: Float32Array | null = null;
  // Plan item 319: under the Ghost's hood the long hair is tucked in: the rest positions pulled inside the hood and
  // the cowl and gathered at its hem, so no sheet of hair hangs out over the coat behind her shoulder. `kit` swaps
  // the rest arrays (the sway still runs on whichever is current).
  let hairRestOpen: Float32Array | null = null;
  let hairRestTuck: Float32Array | null = null;
  let lockRestOpen: Float32Array | null = null;
  let lockRestTuck: Float32Array | null = null;
  const tuckHair = (src: Float32Array): Float32Array => {
    // The cowl's inner wall (its lathe profile less its deepest fold and the sway), about the sheet's own axis.
    const wall: Array<[number, number]> = [[0.09, -0.04], [0.082, -0.07], [0.086, -0.105], [0.098, -0.145], [0.114, -0.185], [0.13, -0.215]];
    const R = (y: number): number => {
      if (y >= wall[0]![1]) return Infinity;
      for (let i = 1; i < wall.length; i++) {
        const [r1, y1] = wall[i]!;
        const [r0, y0] = wall[i - 1]!;
        if (y >= y1) return r0 + ((r1 - r0) * (y0 - y)) / (y0 - y1);
      }
      return wall[wall.length - 1]![0];
    };
    const out = new Float32Array(src);
    for (let i = 0; i < out.length; i += 3) {
      let y = out[i + 1]!;
      if (y >= -0.04) continue;
      // Gathered at the hem: the lengths below the cowl's foot fold up inside it.
      if (y < -0.2) y = -0.2 + (y + 0.2) * 0.06;
      const x = out[i]!;
      const z = out[i + 2]! + 0.02;
      const r = Math.hypot(x, z);
      const lim = R(y);
      const k = r > lim ? lim / r : 1;
      out[i] = x * k;
      out[i + 1] = y;
      out[i + 2] = z * k - 0.02;
    }
    return out;
  };
  // The long hair (VISION's character bible: very long, glossy, centre-parted, falling in soft waves): one draped
  // sheet from under the cap, out over the collar and down her back to the shoulder blades, waved, with uneven ends.
  {
    const cols = seg(40);
    const rows = seg(24);
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    // Down the sheet: [radius out from the head's axis (m), height (m), how far round the front it reaches (rad)].
    const prof: Array<[number, number, number]> = [
      [0.084, -0.0, 1.45],
      [0.098, -0.06, 1.35],
      [0.135, -0.13, 1.25],
      [0.172, -0.19, 1.18],
      // Plan item 319 slice 108: the lower lengths sit further round her back (1.1/1.02/0.95 -> 1.16/1.2/1.22 rad from
      // her front), so the sheet's front edge falls behind her arms, not as loose strings down the umbrella sleeve.
      [0.19, -0.3, 1.16],
      [0.188, -0.44, 1.2],
      [0.18, -0.56, 1.22],
    ];
    const at = (t: number) => {
      const k = Math.min(prof.length - 2, Math.floor(t * (prof.length - 1)));
      const f = t * (prof.length - 1) - k;
      const a = prof[k]!;
      const b = prof[k + 1]!;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f] as const;
    };
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      const [rad, y, open] = at(t);
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        // From her right side round the back to her left: az from π - (π - open) .. π + (π - open).
        const az = Math.PI + (u * 2 - 1) * (Math.PI - open);
        const wave = 1 + (0.03 + 0.05 * t) * Math.sin(u * 22 + t * 9) + 0.02 * Math.sin(u * 61);
        const ends = r === rows ? 0.035 * Math.sin(u * 37) + 0.02 * Math.sin(u * 13) : 0;
        pos.push(Math.sin(az) * rad * wave, y + ends, Math.cos(az) * rad * wave * 0.86 - 0.02);
        uv.push(u * 3, 1 - t);
      }
    }
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c;
        const b = a + cols + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const sheet = new THREE.BufferGeometry();
    sheet.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    hairRest = hairRestOpen = new Float32Array(pos);
    hairRestTuck = tuckHair(hairRestOpen);
    hairGeo = sheet;
    hairCols = cols;
    hairRows = rows;
    sheet.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    sheet.setIndex(idx);
    sheet.computeVertexNormals();
    const hairSheetMat = hairMat.clone();
    hairSheetMat.side = THREE.DoubleSide;
    // Plan item 289: no shine ring on the long hair: its locks lie over her chest facing up to the lens, so the ring lit
    // a whole lock as a pale ribbon; the street lights' own gloss (the sheen) carries it there.
    // Plan item 319 slice 61: the sheet's inside (the curtain's side toward her neck and cheek) sits in its own shade,
    // as the hood's lining does: lit like the outside it drew grey, jagged strands beside her far cheek.
    rimify(hairSheetMat, 1.2, 0, 0, 0, true, 0, "flat", 0.4);
    mats.push(hairSheetMat);
    add(sheet, hairSheetMat, headPivot).name = "cath-hair-sheet";

    // Plan item 175: locks laid over the sheet, so the hair reads as layered strands rather than one shell: each
    // a rounded ribbon a few centimetres wide that follows the sheet's waves just outside it, emerging under the
    // cap and tapering to a point past the sheet's ends, its shine band shifted a little so the band breaks from
    // lock to lock. One merged mesh on the sheet's material; it sways with the sheet's own formula (`lockAt`).
    const lp: number[] = [];
    const luv: number[] = [];
    const lidx: number[] = [];
    const lockAtArr: number[] = [];

    let sd = 11;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    // Plan item 319 slice 83: 34 finer locks, each five vertices across on a rounded section, in two layers (the
    // under layer closer to the sheet), not 18 wide three-vertex ribbons: those read as a few flat slabs of hair
    // (critique 2026-11-18). The cap locks below keep their own count and section.
    const LOCKS = 34;
    const ALONG = 14;
    const LC = 5;
    for (let i = 0; i < LOCKS; i++) {
      const under = i % 2 === 1;
      const uc = i === 0 ? 0.02 : i === LOCKS - 1 ? 0.98 : (i + 0.5) / LOCKS + (rnd() - 0.5) * 0.02;
      const du = (under ? 0.03 : 0.022) + rnd() * 0.014;
      const t0 = 0.04 + rnd() * 0.12;
      const t1 = (under ? 0.86 : 0.8) + rnd() * 0.24;
      const lift = (under ? 0.002 : 0.0055) + rnd() * 0.004;
      const dv = (rnd() - 0.5) * 0.08;
      const curl = (rnd() - 0.5) * 0.03;
      const base = lp.length / 3;
      for (let a = 0; a <= ALONG; a++) {
        const s = a / ALONG;
        const t = t0 + (t1 - t0) * s;
        const tc = Math.min(1, t);
        const [rad0, y0, open] = at(tc);
        const yExtra = t > 1 ? -(t - 1) * 0.6 : 0;
        // Narrow where it emerges, full through the length, then to a point.
        const w = du * (0.55 + 0.45 * Math.min(1, s / 0.2)) * (1 - 0.92 * Math.pow(s, 3));
        const uMid = uc + curl * Math.sin(s * Math.PI);
        for (let j = 0; j < LC; j++) {
          const x = (j / (LC - 1)) * 2 - 1;
          const u = THREE.MathUtils.clamp(uMid + x * w * 0.5, 0, 1);
          const az = Math.PI + (u * 2 - 1) * (Math.PI - open);
          const wave = 1 + (0.03 + 0.05 * tc) * Math.sin(u * 22 + tc * 9) + 0.02 * Math.sin(u * 61);
          // Rounded across: a half-round section, proudest down its middle.
          const rad = rad0 * wave + lift + 0.005 * Math.sqrt(Math.max(0, 1 - x * x)) * (1 - s * 0.6);
          lp.push(Math.sin(az) * rad, y0 + yExtra, Math.cos(az) * rad * 0.86 - 0.02);
          luv.push(uMid * 3 + x * 0.12, 1 - t + dv);
          lockAtArr.push(u * cols, Math.min(1, t) * rows);
        }
      }
      for (let a = 0; a < ALONG; a++)
        for (let j = 0; j < LC - 1; j++) {
          const p0 = base + a * LC + j;
          const p1 = p0 + LC;
          lidx.push(p0, p1, p0 + 1, p1, p1 + 1, p0 + 1);
        }
    }
    sheetLockVerts = lp.length / 3;
    // Locks over the cap, combed back from the centre parting and down past the temples to the hairline, each a
    // little proud of the shell (they don't sway: the cap holds them).
    const CAP_LOCKS = 26;
    for (let i = 0; i < CAP_LOCKS; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const n = Math.floor(i / 2) / (CAP_LOCKS / 2 - 1);
      const az0 = side * (0.06 + rnd() * 0.05);
      const az1 = side * (0.55 + n * 2.3 + (rnd() - 0.5) * 0.15);
      const v0 = 0.04 + rnd() * 0.05;
      const v1 = 0.9 + rnd() * 0.12;
      // Plan item 319: laid close and wide (was 0.025-0.045 proud, 0.09-0.14 wide, a 1.8% ridge), so the locks
      // overlap into combed hair instead of standing off the cap as stepped cards.
      const w0 = 0.13 + rnd() * 0.05;
      const out = 0.008 + rnd() * 0.008;
      const dv = (rnd() - 0.5) * 0.06;
      const base = lp.length / 3;
      for (let a = 0; a <= ALONG; a++) {
        const s = a / ALONG;
        const v = v0 + (v1 - v0) * s;
        // Swept: it leaves the parting heading back, then turns down over the side of the head.
        const az = az0 + (az1 - az0) * Math.pow(s, 0.7);
        const w = w0 * (0.5 + 0.5 * Math.min(1, s / 0.25)) * (1 - 0.85 * Math.pow(s, 4));
        for (let j = 0; j < 3; j++) {
          const pt = capShape(Math.min(1.02, v), az + (j - 1) * w * 0.5, out + (j === 1 ? 0.007 : 0)).applyMatrix4(capPlace);
          lp.push(pt.x, pt.y, pt.z);
          luv.push(0.4 + i * 0.37 + (j - 1) * 0.16, 1 - (0.08 + v * 0.42) + dv);
          lockAtArr.push(0, 0);
        }
      }
      for (let a = 0; a < ALONG; a++)
        for (let j = 0; j < 2; j++) {
          const p0 = base + a * 3 + j;
          const p1 = p0 + 3;
          lidx.push(p0, p1, p0 + 1, p1, p1 + 1, p0 + 1);
        }
    }
    // Plan item 260: two curtains framing her face from the centre parting, over the temples, down past the cheeks
    // and the jaw to the front of her shoulders, waved, so the hair reads as long soft waves round the face (the
    // bible's look) rather than a cap behind it. Kept just off the skull (`skullZ`); the lower lengths sway.
    const skullZ = (x: number, y: number): number => {
      // The skull's jaw (plan item 275: 0.42 k^1.6, the chin at 0.95).
      const k = y < 0 ? Math.min(1, -y / 0.098 / 0.86) : 0;
      const xn = x / 0.072 / (1 - 0.48 * Math.pow(k, 1.6));
      const yn = y / (y < 0 ? 0.098 * 0.86 : 0.098);
      const r = 1 - xn * xn - yn * yn;
      return r > 0 ? 0.01 + 0.088 * Math.sqrt(r) : -1;
    };
    // Plan item 275: one waved strand of the given width (wk) and wave (wa) along `keys`; the curtains, and the loose
    // wisps at the temples, all in the one lock mesh (no draw call).
    const STRAND_COLS = 5;
    const strand = (keys: THREE.Vector3[], sx: number, wk: number, wa: number, sway: boolean, phase = 0, widen = 1): void => {
      const curve = new THREE.CatmullRomCurve3(keys, false, "centripetal");
      const N = 40;
      const base = lp.length / 3;
      const tan = new THREE.Vector3();
      const nrm = new THREE.Vector3();
      const side = new THREE.Vector3();
      for (let a = 0; a <= N; a++) {
        const s = a / N;
        const c = curve.getPoint(s);
        curve.getTangent(s, tan);
        nrm.set(c.x, c.y > 0 ? c.y * 0.6 : 0, c.z - 0.0).normalize();
        side.crossVectors(tan, nrm).normalize();
        // Narrow at the parting, full past the cheek, then to a point; a soft wave across the lower length.
        // Plan item 319: the ends blunt (to 45%, not 10%) and the wave long and shallow (1.4 cycles, 6 mm; was 2.5
        // cycles of 8 mm to a point), so a lock over the coat reads as a soft wave of hair, not a flame.
        const w = wk * (0.008 + 0.02 * Math.min(1, s / 0.35)) * (1 - 0.55 * Math.pow(Math.max(0, (s - 0.7) / 0.3), 1.5))
          // `widen` grows the lock only below the jaw (s 0.62 -> 0.76), so a fuller lock over the coat leaves her cheek alone.
          * (1 + (widen - 1) * THREE.MathUtils.smoothstep(s, 0.62, 0.76));
        const wave = s > 0.4 ? Math.sin((s - 0.4) * 15 + phase * THREE.MathUtils.smoothstep(s, 0.62, 0.85)) * 0.006 * wa * Math.min(1, (s - 0.4) / 0.15) : 0;
        // Plan item 319 slice 41: five columns in a rounded arch whose edges sink back (was three in a shallow tent
        // with the edges level with the base), so a lock over the coat turns round its width like a bundle of hair,
        // with soft edges, not a flat card with a crease down it.
        for (let j = 0; j < STRAND_COLS; j++) {
          const t = (j - (STRAND_COLS - 1) / 2) / ((STRAND_COLS - 1) / 2);
          const arch = 1 - t * t;
          const q = c.clone().addScaledVector(side, t * w * 0.5);
          q.x += wave * sx;
          q.addScaledVector(nrm, 0.0045 * wk * arch - 0.0015 * wk * t * t);
          if (q.y < 0.04 && q.y > -0.11) q.z = Math.max(q.z, skullZ(q.x, q.y) + 0.005 + 0.003 * arch);
          lp.push(q.x, q.y, q.z);
          luv.push(0.2 + (sx + 1) * 0.6 + t * 0.16 * wk, 1 - (0.06 + s * 0.7));
          const r = sway ? Math.max(0, (s - 0.45) / 0.55) * hairRows * 0.8 : 0;
          lockAtArr.push(sway ? (sx > 0 ? cols : 0) : 0, r);
        }
      }
      for (let a = 0; a < N; a++)
        for (let j = 0; j < STRAND_COLS - 1; j++) {
          const p0 = base + a * STRAND_COLS + j;
          const p1 = p0 + STRAND_COLS;
          // Plan item 319: wound to face out (they faced the skull, so the lens saw their insides, with a quarter rim).
          lidx.push(p0, p0 + 1, p1, p1, p0 + 1, p1 + 1);
        }
    };
    // Plan item 319 slice 86: built before the sheet's cut, so it stays under the Ghost's hood (cut with the curtains,
    // the cap met her forehead in a flat line with a notch at the pick).
    // Plan item 319 slice 74: a soft side-swept fringe from the parting across the top of her forehead to her right
    // temple (the side toward the lens), where it tucks into the curtain: the cap's edge met bare skin in one hard curve (the 11-13 critique's
    // 'skull-cap hairline'). Kept above the brows (y 0.03+ until the temple) and just off the skull (`skullZ`).
    {
      const sk = (x: number, y: number, lift: number) => V(x, y, Math.max(skullZ(x, Math.min(y, 0.05)), 0.04) + lift);
      strand([
        capShape(0.84, 0.05, 0.02).applyMatrix4(capPlace),
        ...FRINGE.map(([x, y]) => sk(x, y, 0.005)),
        V(-0.073, 0.006, 0.05),
      ], -1, 1.15, 0.25, false);
    }
    // Plan item 790: the hood-up variant's two front locks. Under the Ghost's hood the face-framing curtains are cut
    // (one lay over her far eye as a dark blob), which left her face in a bare black frame; the bible's look keeps two
    // soft locks out of the hood's opening at the temples, past the cheekbones and the jaw, into the cowl's V. They
    // sit in the hood's draw range, so the hood-down rest folds them to a speck inside her head (`hoodLockRange`).
    const hoodLock0 = lp.length / 3;
    for (const sx of [-1, 1])
      strand([
        capShape(0.8, 0.44 * sx, 0.03).applyMatrix4(capPlace),
        V(0.074 * sx, 0.004, 0.048),
        V(0.077 * sx, -0.04, 0.042),
        V(0.066 * sx, -0.08, 0.064),
        V(0.05 * sx, -0.115, 0.09),
        V(0.044 * sx, -0.16, 0.104),
        V(0.042 * sx, -0.2, 0.11),
      ], sx, 0.7, 0.35, false, sx > 0 ? 0.9 : 2.3);
    const hoodLockRange = [hoodLock0, lp.length / 3] as const;
    lockSheetIdx = lidx.length;
    for (const sx of [-1, 1]) {
      // Plan item 275: two loose wisps per side, out of the hairline at the temple, down past the outer eye to the
      // jaw, so the face is framed by strands, not the shell's edge.
      for (const [dz, dx, len] of [[0, 0, 1], [0.004, 0.008, 0.8]] as const)
        strand([
          capShape(0.78, (0.42 + dx * 4) * sx, 0.05).applyMatrix4(capPlace),
          // Plan item 319: outside the cheekbone (was 0.066, 0.068, 0.06, 0.064), so the far wisp edges her face.
          V((0.072 + dx) * sx, 0.012, 0.046 + dz),
          V((0.076 + dx) * sx, -0.03 * len, 0.04 + dz),
          V((0.072 + dx) * sx, -0.07 * len, 0.036 + dz),
          V((0.074 + dx) * sx, -0.1 * len, 0.034 + dz),
        ], sx, 0.28, 0.5, false);
      const keys = [
        capShape(0.1, 0.1 * sx, 0.04).applyMatrix4(capPlace),
        capShape(0.55, 0.36 * sx, 0.05).applyMatrix4(capPlace),
        capShape(0.97, 0.62 * sx, 0.045).applyMatrix4(capPlace),
        // Plan item 319: past the cheekbone (was 0.07, 0.064, 0.074 at z 0.036-0.03), so in three-quarter view the
        // far curtain frames her cheek instead of lying across it as a dark slab.
        V(0.079 * sx, -0.012, 0.03),
        V(0.077 * sx, -0.07, 0.022),
        V(0.086 * sx, -0.122, 0.046),
        // Plan item 319 slice 26: below the jaw the curtain falls onto the front of the shoulder, outside the collar
        // and the lapel (it ran down the chest at x 0.104-0.11, through the lapel's roll, to the belt).
        V(0.11 * sx, -0.17, 0.09),
        V(0.134 * sx, -0.23, 0.104),
        V(0.143 * sx, -0.3, 0.096),
        V(0.147 * sx, -0.37, 0.09),
      ];
      // Plan item 319 slice 18: the curtain splits below the jaw into three thinner locks that fan apart and end at
      // different lengths (one 3.5 cm ribbon hung straight down the lapel and read as a plank on the coat front).
      // They share the face-framing top, so round the face it still reads as one curtain.
      // Plan item 319 slice 70: the three lie closer (spread 0.016/-0.012 -> 0.008/-0.006) and fuller (x1.2), so over
      // the coat they read as one waved curtain parting at its ends, not three thin strings ('stringy ribbons').
      for (const [k, spread, cut, wk, ph] of [[0, 0, 0, 0.74, 0], [1, 0.008, 1, 0.6, 1.7], [2, -0.006, 2, 0.55, 3.1]] as const) {
        // Same key count for each (dropping keys re-timed each lock's wave, braiding them at the cheek); a shorter
        // lock pulls its last key up toward the one before.
        const ks = keys.map((q, n) => {
          if (n === keys.length - 1 && cut > 0) q = q.clone().lerp(keys[n - 1]!, 0.45 * cut);
          const f = Math.max(0, (n - 5) / 4);
          return V(q.x + spread * f * sx, q.y + (k === 0 ? 0 : 0.01 * f), q.z + Math.abs(spread) * f * 0.6 + k * 0.002);
        });
        // Slice 108: 1.25 -> 1.7 wide, so the three overlap into one mass of hair over the shoulder (the 12-10
        // critique: 'dark ropes'), the coat no longer showing between them.
        // Slice 110: 1.7 below the jaw only; round the face they keep 1.25, as the full width laid the far curtain over
        // her cheek's edge and hid the far brow's and mouth's change between faces (cathode-expressions D).
        strand(ks, sx, 1.25 * wk, 1, true, ph, 1.7 / 1.25);
      }
    }
    const locks = new THREE.BufferGeometry();
    locks.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
    locks.setAttribute("uv", new THREE.Float32BufferAttribute(luv, 2));
    locks.setIndex(lidx);
    locks.computeVertexNormals();
    lockGeo = locks;
    lockRest = lockRestOpen = new Float32Array(lp);
    lockRestTuck = tuckHair(lockRestOpen);
    // Plan item 790: the hood's front locks hang as built under the hood (not tucked); bare-headed they shrink to a
    // speck about a point inside her skull (shape kept, so their normals stay valid).
    for (let i = hoodLockRange[0] * 3; i < hoodLockRange[1] * 3; i += 3) {
      lockRestTuck.set([lp[i]!, lp[i + 1]!, lp[i + 2]!], i);
      lockRestOpen.set([lp[i]! * 0.001, 0.02 + (lp[i + 1]! - 0.02) * 0.001, -0.02 + (lp[i + 2]! + 0.02) * 0.001], i);
    }
    (locks.attributes.position!.array as Float32Array).set(lockRestOpen);
    locks.computeVertexNormals();
    lockAt = new Float32Array(lockAtArr);
    add(locks, hairSheetMat, headPivot).name = "cath-hair-locks";
  }
  // Ears: small shells under the hair's side sweep, a pearl stud in each lobe.
  for (const side of [1, -1]) {
    const ear = new THREE.SphereGeometry(1, seg(10), seg(8));
    ear.scale(0.008, 0.02, 0.013);
    ear.rotateY(side * 0.35);
    ear.translate(0.07 * side, -0.012, -0.004);
    ear.setAttribute("color", new THREE.BufferAttribute(new Float32Array(ear.attributes.position!.count * 3).fill(1), 3));
    addS(ear, skinMat, headPivot);
  }
  // Pearl studs catch the back light.
  // Plan item 319 slice 51: a stud's size (8 mm across, was 15) and a warmer, dimmer pearl: since slice 40's jaw rose
  // toward the ear, the big white bead stood alone between her cheek and the locks, a pale lump at D.
  const pearlMat = new THREE.MeshStandardMaterial({ color: 0xd8cec2, roughness: 0.3, metalness: 0.1, emissive: 0x161210 });
  mats.push(pearlMat);
  for (const side of [1, -1]) {
    const p = new THREE.SphereGeometry(0.004, 8, 6);
    p.translate(0.074 * side, -0.03, 0.0);
    addS(p, pearlMat, headPivot);
  }
  // Plan item 319 slice 90: the bible's cute touch, a pasture-green enamel leaf clip in her hair beside the parting,
  // over her left temple (the side turned to the lens), the leaf swept along the hair's fall on a fine gold bar (the 17:10 critique: 'no cute touch').
  // One mesh in a group that hides under the Ghost's hood and the Gunslinger's hat; the bar shares the pearls' material.
  const leafClip = new THREE.Group();
  leafClip.name = "cath-leaf-clip";
  headPivot.add(leafClip);
  {
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4f9a34, roughness: 0.28, metalness: 0.1, emissive: 0x18400c, side: THREE.DoubleSide });
    mats.push(leafMat);
    rimify(leafMat, 0.9);
    // The blade: a pointed oval, 4 cm by 1.8, its halves folded a touch up from the midrib.
    const s = new THREE.Shape();
    const L = 0.02;
    const W = 0.0088;
    s.moveTo(-L, 0);
    s.bezierCurveTo(-L * 0.45, W * 1.25, L * 0.4, W * 1.05, L, 0);
    s.bezierCurveTo(L * 0.4, -W * 1.05, -L * 0.45, -W * 1.25, -L, 0);
    const blade = new THREE.ShapeGeometry(s, seg(10));
    {
      const p = blade.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        // folded along the midrib and curled toward the tip, so the light breaks across its two halves
        p.setZ(i, Math.abs(y) * 0.35 + ((x + L) / (2 * L)) ** 2 * 0.0025);
      }
      blade.computeVertexNormals();
    }
    // A short stalk at the base.
    const stalk = new THREE.CylinderGeometry(0.0009, 0.0011, 0.006, 5);
    stalk.rotateZ(Math.PI / 2);
    stalk.translate(-L - 0.0025, 0, 0.0005);
    const leafGeo = mergeGeos([blade, stalk]);
    leafGeo.rotateZ(0.35); // the tip swept down and back, along the hair's fall from the parting
    // Laid on the crown beside the parting, over her left temple, its face tipped up and out to the lens (lower, the
    // face-framing locks covered it; on her far side it stood off the silhouette).
    leafGeo.rotateX(-0.6);
    leafGeo.rotateY(0.5);
    leafGeo.translate(0.05, 0.072, 0.07);
    add(leafGeo, leafMat, leafClip);
    const bar = new THREE.CylinderGeometry(0.0012, 0.0012, 0.022, 6);
    bar.rotateZ(Math.PI / 2 + 0.35);
    bar.rotateX(-0.6);
    bar.rotateY(0.5);
    bar.translate(0.051, 0.07, 0.067);
    add(bar, pearlMat, leafClip);
  }
  const head = new THREE.Object3D();
  headPivot.add(head);

  // ---- arms: her right holds the umbrella up, her left hangs with the cigarette ----
  // Set-in sleeves: full at the shoulder seam (inside the coat's shoulder line, so no ball shows), easing to the
  // elbow, flaring a touch at the cuff with a strap; black leather gloves with a thumb.
  // Plan item 319 slice 73: the shoulder joints 7 mm in, with the coat's narrower shoulder line.
  const shoulderR = V(-0.143, 0.25, -0.005);
  const elbowR = V(-0.192, 0.0, 0.07);
  const handR = V(-0.085, 0.12, 0.185);
  const wristR = handR.clone().add(V(-0.012, -0.045, -0.03));
  // Plan item 227: her umbrella arm never moves against her chest, so it is one sleeve: a single tube along a curve
  // through shoulder, elbow and wrist (the elbow a soft bend, not a ball between two cylinders), full at the
  // shoulder, easing to the elbow, then a turned-back cuff over the glove.
  {
    const curve = new THREE.CatmullRomCurve3([shoulderR, shoulderR.clone().lerp(elbowR, 0.55), elbowR, elbowR.clone().lerp(wristR, 0.5), wristR], false, "centripetal");
    const T = seg(28);
    // Plan item 319 slice 14: 24 sides round (was 12), so the cuff's open end and its ink line are round, not an
    // octagon beside the umbrella fist at D; the sleeves, elbow ball and cuff straps likewise.
    const R = seg(24);
    const tube = new THREE.TubeGeometry(curve, T, 1, R, false);
    const upLen = shoulderR.distanceTo(elbowR);
    const sE = upLen / (upLen + elbowR.distanceTo(wristR));
    const prof = (x: number, pts: Array<[number, number]>) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [t0, r0] = pts[i]!;
        const [t1, r1] = pts[i + 1]!;
        if (x <= t1) return r0 + ((r1 - r0) * (x - t0)) / (t1 - t0 || 1);
      }
      return pts[pts.length - 1]![1];
    };
    const radius = (s: number) =>
      s < sE
        ? prof(s / sE, [[0, 0.052], [0.3, 0.05], [0.8, 0.043], [1, 0.0415]])
        : // Plan item 319 slice 77: the forearm tapers to the wrist under a slim cuff (it flared to 0.0465, a bell).
          prof((s - sE) / (1 - sE), [[0, 0.0415], [0.2, 0.0395], [0.5, 0.0362], [0.78, 0.0345], [0.85, 0.0375], [0.93, 0.038], [0.96, 0.036], [1, 0.028]]);
    const pos = tube.attributes.position as THREE.BufferAttribute;
    const uv = tube.attributes.uv as THREE.BufferAttribute;
    const c = new THREE.Vector3();
    for (let i = 0; i <= T; i++) {
      const s = i / T;
      curve.getPointAt(s, c);
      const r = radius(s);
      const v = s < sE ? (0.5 * s) / sE : 0.5 + (0.5 * (s - sE)) / (1 - sE);
      for (let j = 0; j <= R; j++) {
        const o = i * (R + 1) + j;
        pos.setXYZ(o, c.x + (pos.getX(o) - c.x) * r, c.y + (pos.getY(o) - c.y) * r, c.z + (pos.getZ(o) - c.z) * r);
        uv.setXY(o, j / R, v);
      }
    }
    tube.computeVertexNormals();
    add(tube, sleeveMat, chest).name = "cath-sleeve-r";
    // The cuff strap, on the turn-back.
    // Plan item 319: a flat band on the sleeve (see the left arm's).
    addS(cuffBand(curve.getPointAt(0.9), curve.getTangentAt(0.9), radius(0.9), 1, seg(24)), coatMat, chest);
  }
  // Plan item 147: her right hand is a gloved fist round the umbrella's shaft, not a mitt: the back of the hand
  // outside the shaft, four fingers curling round its front (index highest, the little finger smallest), the
  // thumb over the index. Built round the shaft's rest axis in the chest frame (the umbrella twirls in its own
  // group; her grip stays).
  {
    const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.05, 0, 0.06));
    const at = (v: THREE.Vector3) => v.applyQuaternion(rest).add(handR);
    // Toward the wrist, across the shaft: where the back of her hand sits.
    const back = wristR.clone().sub(handR).setY(0).normalize();
    const tb = Math.atan2(back.z, back.x);
    const parts: THREE.BufferGeometry[] = [];
    // The back of the hand: a flattened pad outside the shaft, knuckles up.
    const pad = new THREE.SphereGeometry(1, seg(10), seg(8));
    pad.scale(0.016, 0.044, 0.03);
    pad.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), back));
    const padAt = at(back.clone().multiplyScalar(0.02).add(V(0, -0.002, 0)));
    pad.translate(padAt.x, padAt.y, padAt.z);
    parts.push(pad);
    // Four fingers: each a tube from the knuckle round the shaft's front, ending curled in toward the palm.
    // Plan item 319 slice 11: the fingers press together (a fifth fuller, set 13.5 mm apart, was 14-15) and each runs
    // down the shaft as it wraps, so the fist reads as one gloved grip, not ribs with dark gaps between them.
    const fingers: Array<[number, number, number]> = [
      [0.02, 0.0096, 1.45],
      [0.0065, 0.0099, 1.5],
      [-0.007, 0.0094, 1.45],
      [-0.0198, 0.0082, 1.3],
    ];
    // Plan item 319 slice 2: each finger three tapering bones with knuckles between them, not one smooth tube (four
    // equal rings round the shaft read as a stack of washers close up). The joints stand out from the shaft so the
    // straight bones clear it, the knuckles of the fist proud; the index wraps furthest and each finger sits a little
    // further round than the one below, so the grip reads as a hand.
    for (const [fi, [y, r, wrap]] of fingers.entries()) {
      const R = 0.0075 + r + 0.0008;
      const a0 = -0.55 + fi * 0.06;
      const a1 = Math.PI * wrap - 0.55;
      const joint = (u: number, out: number) => {
        const a = tb + a0 + (a1 - a0) * u;
        return at(V(Math.cos(a) * R * out, y - u * 0.011, Math.sin(a) * R * out));
      };
      // Plan item 319 slice 38: the knuckles stand only a little proud (1.3 -> 1.14) and each bone is fuller, so
      // neighbouring fingers overlap into one gloved grip; proud joints caught the leather gloss as a string of beads.
      const pts = [joint(0, 1.06), joint(0.37, 1.14), joint(0.7, 1.12), joint(1, 1.02)];
      const rad = [r * 1.18, r * 1.12, r * 1.04, r * 0.9];
      parts.push(taperTube(pts, rad, seg(8)));
    }
    // Plan item 319: the grip's mass under the fingers (the palm and the fingers' inner flesh), so the fist reads
    // as one gloved hand with knuckle ridges, not four rings stacked on the shaft with dark gaps between them.
    const grip = new THREE.SphereGeometry(1, seg(14), seg(10));
    grip.scale(0.0285, 0.031, 0.0285);
    grip.applyQuaternion(rest);
    const gripAt = at(V(0, -0.005, 0));
    grip.translate(gripAt.x, gripAt.y, gripAt.z);
    parts.push(grip);
    // The thumb: from the base of the palm, across over the index finger's middle joint.
    const thumbA = at(V(Math.cos(tb - 1.2) * 0.022, -0.006, Math.sin(tb - 1.2) * 0.022));
    const thumbB = at(V(Math.cos(tb - 2.1) * 0.02, 0.026, Math.sin(tb - 2.1) * 0.02));
    parts.push(limb(thumbA, thumbB, 0.0105, 0.0085, seg(8)));
    const thumbTip = new THREE.SphereGeometry(0.0086, seg(6), seg(5));
    thumbTip.translate(thumbB.x, thumbB.y, thumbB.z);
    parts.push(thumbTip);
    // The wrist, from the cuff into the hand.
    parts.push(turned(wristR.clone(), padAt.clone().lerp(handR, 0.3), [[0, 0.024], [1, 0.022]], seg(8), 0.8));
    const fist = mergeGeos(parts);
    for (const g of parts) g.dispose();
    const fistMesh = add(fist, gloveMat, chest);
    fistMesh.name = "cath-fist-r";
    statics.push(fistMesh); // merged with its strap; the merged mesh keeps the name
  }

  const shoulderL = V(0.143, 0.25, -0.005);
  // Plan item 319 slice 55: a relaxed hang, not a straight drop: the elbow eases back and out, the forearm turns in
  // and forward so the gloved hand rests by the front of her thigh (the front view showed one stiff line to the hip).
  const elbowL = V(0.208, -0.012, -0.05);
  const handL = V(0.158, -0.25, 0.078);
  const wristL = handL.clone().add(V(0, 0.04, -0.012));
  // C14: her left arm is two bones (the class idles reach with it: a draw on the cigarette, the collar, the hip).
  // Each bone is a group whose matrix moves its rest geometry; armIK() solves them toward a wrist target.
  const upperL = new THREE.Group();
  const foreL = new THREE.Group();
  upperL.matrixAutoUpdate = false;
  foreL.matrixAutoUpdate = false;
  chest.add(upperL, foreL);
  // Plan item 319 slice 82: her left sleeve is one tube bent through shoulder, elbow and wrist (like the umbrella
  // arm's), rebuilt whenever the IK moves the arm, not two tubes on two bones with a ball between them: the ball and
  // the forearm's start read as a ball-joint seam at the elbow (critique 2026-11-18). The cuff strap rides the
  // forearm bone with the hand.
  const sleeveL = (() => {
    const upProf: Array<[number, number]> = [[0, 0.014], [0.025, 0.036], [0.06, 0.047], [0.12, 0.052], [0.3, 0.05], [0.8, 0.0425], [0.93, 0.0405], [1, 0.0395]];
    // Slice 91: the cuff's turn-back stands 5 mm proud with a clean ledge (it rose over 7% of the forearm, so at the
    // title the sleeve ran straight into the glove).
    const foProf: Array<[number, number]> = [[0, 0.0395], [0.2, 0.037], [0.5, 0.0355], [0.8, 0.0335], [0.825, 0.0338], [0.845, 0.0385], [0.96, 0.0382], [1, 0.029]];
    const upLen = shoulderL.distanceTo(elbowL);
    const sE = upLen / (upLen + elbowL.distanceTo(wristL));
    // Rings: an even run plus every profile key, so the sleeve head's dome and the cuff's turn-back keep their shape.
    const ss = new Set<number>();
    const N = seg(32);
    for (let i = 0; i <= N; i++) ss.add(Math.round((i / N) * 1e4) / 1e4);
    for (const [t] of upProf) ss.add(Math.round(t * sE * 1e4) / 1e4);
    for (const [t] of foProf) ss.add(Math.round((sE + t * (1 - sE)) * 1e4) / 1e4);
    // Slice 91: dense rings over the elbow, where the folds bunch (at the even run's spacing they aliased away).
    for (let t = -0.18; t <= 0.34; t += 0.009) ss.add(Math.round(THREE.MathUtils.clamp(sE + t, 0, 1) * 1e4) / 1e4);
    const rings = [...ss].sort((a, b) => a - b);
    const radius = (s: number) => (s < sE ? profR(upProf, s / sE) : profR(foProf, (s - sE) / (1 - sE)));
    const R = seg(24);
    const T = rings.length;
    const pos = new Float32Array(T * (R + 1) * 3);
    const nor = new Float32Array(T * (R + 1) * 3);
    const uvs = new Float32Array(T * (R + 1) * 2);
    const idx: number[] = [];
    for (let i = 0; i < T; i++) {
      const s = rings[i]!;
      const v = s < sE ? (0.5 * s) / sE : 0.5 + (0.5 * (s - sE)) / (1 - sE);
      for (let j = 0; j <= R; j++) {
        uvs[(i * (R + 1) + j) * 2] = j / R;
        uvs[(i * (R + 1) + j) * 2 + 1] = v;
        if (i < T - 1 && j < R) {
          const a = i * (R + 1) + j;
          const b = a + R + 1;
          idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const pts = [shoulderL.clone(), shoulderL.clone(), elbowL.clone(), elbowL.clone(), wristL.clone()];
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const c = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const n = new THREE.Vector3();
    const b = new THREE.Vector3();
    const o = new THREE.Vector3();
    const bend = (sh: THREE.Vector3, el: THREE.Vector3, wr: THREE.Vector3) => {
      pts[0]!.copy(sh);
      pts[1]!.copy(sh).lerp(el, 0.55);
      pts[2]!.copy(el);
      pts[3]!.copy(el).lerp(wr, 0.5);
      pts[4]!.copy(wr);
      curve.updateArcLengths();
      n.set(0, 0, 1);
      for (let i = 0; i < T; i++) {
        const s = rings[i]!;
        curve.getPointAt(s, c);
        curve.getTangentAt(s, tan);
        // Parallel transport: the ring's frame turns with the sleeve, so the cloth's weave never twists.
        n.addScaledVector(tan, -n.dot(tan)).normalize();
        b.crossVectors(tan, n);
        const r0 = radius(s);
        // Plan item 319 slice 91 (critique 11-18 17:10, point 3: 'a flat panel with no elbow'): the cloth, not a
        // pipe. Ring angle 0 faces front, pi/2 her body. Folds bunch in the crook of the elbow (front and inside),
        // the sleeve pulls taut to a point over the elbow (back and outside), and drag lines run down the forearm.
        const dE = (s - sE) / 0.2;
        const nearE = Math.exp(-dE * dE);
        const drag = THREE.MathUtils.smoothstep(s, sE, sE + 0.06) * (1 - THREE.MathUtils.smoothstep(s, sE + 0.16, sE + 0.34));
        for (let j = 0; j <= R; j++) {
          const a = (j / R) * Math.PI * 2;
          const crook = Math.max(0, Math.cos(a - Math.PI * 0.3));
          const point = Math.max(0, -Math.cos(a - Math.PI * 0.35));
          const bunch = Math.pow(Math.abs(Math.sin((s - sE) * 90 + 0.6 * Math.cos(a))), 0.5);
          const r = r0 * (1 + nearE * (0.15 * crook * bunch + 0.06 * point * point) + drag * 0.06 * Math.pow(Math.abs(Math.sin(a * 2.5 + (s - sE) * 26)), 0.6));
          o.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
          const k = (i * (R + 1) + j) * 3;
          pos[k] = c.x + o.x * r;
          pos[k + 1] = c.y + o.y * r;
          pos[k + 2] = c.z + o.z * r;
        }
      }
      geo.computeVertexNormals();
      // The ring's first and last columns are one seam: share their normal, so no line runs down the sleeve.
      for (let i = 0; i < T; i++) {
        const k0 = i * (R + 1) * 3;
        const k1 = (i * (R + 1) + R) * 3;
        for (let q = 0; q < 3; q++) nor[k0 + q] = nor[k1 + q] = (nor[k0 + q]! + nor[k1 + q]!) * 0.5;
      }
      (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (geo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
      geo.computeBoundingSphere();
    };
    bend(shoulderL, elbowL, wristL);
    const mesh = add(geo, sleeveMat, chest);
    mesh.name = "cath-sleeve-l";
    return { bend, fore: foProf };
  })();
  {
    // The cuff strap: a flat band on the sleeve in the coat's cloth (slice 81), on the forearm bone with the hand.
    const d = wristL.clone().sub(elbowL).normalize();
    const tAt = 1 - 0.04 / elbowL.distanceTo(wristL);
    addS(cuffBand(wristL.clone().addScaledVector(d, -0.04), d, profR(sleeveL.fore, tAt), 0.9, seg(24)), coatMat, foreL);
  }
  let sleeveBent = false;
  // Plan item 147: her left hand hangs relaxed with the cigarette between two fingers, not a mitt: the back of the
  // hand outward, the index above the cigarette's end and the middle finger under it, the ring and little fingers
  // curled in toward the palm, the thumb along the index. Built in the chest frame on the forearm bone, so the
  // class idles' IK carries it.
  // Plan item 319 slice 87: a second hand for her poses (the pick's hand on her hip, at the sling, on a grip), where
  // the cigarette is palmed: the cigarette hand's curled stubs read there as a claw round nothing (critique 11-18,
  // pf-ghost-D). The posing hand's fingers lie side by side, about 6-7 cm long against a 7.6 cm back of the hand, each
  // curling gently toward the palm, the thumb along the index. One mesh; its geometry (and its ink hull's) is swapped
  // when the cigarette is palmed, so no draw call is added.
  let handMesh: THREE.Mesh | null = null;
  let handRestGeo: THREE.BufferGeometry | null = null;
  let handPoseGeo: THREE.BufferGeometry | null = null;
  // Plan item 859: a third hand, closed round a strap: the Ghost's hand on her sling read as an open palm in the air.
  let handGripGeo: THREE.BufferGeometry | null = null;
  // The middle of that grip's curl (foreL frame): where the strap runs through her fingers.
  const gripPt = new THREE.Vector3();
  {
    const dir = V(0, -1, 0.15).normalize();
    const buildHand = (fingerSet: Array<[THREE.Vector3[], number]>, padX: number) => {
      const parts: THREE.BufferGeometry[] = [];
      const pad = new THREE.SphereGeometry(1, seg(10), seg(8));
      // Plan item 319 slice 78: the back of the hand 7.6 cm long, not 8.4 (a paddle from the cuff: 'mittens'), its
      // knuckle end where it was.
      pad.scale(padX, 0.038, 0.028);
      pad.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir));
      const padAt = wristL.clone().addScaledVector(dir, 0.049);
      pad.translate(padAt.x, padAt.y, padAt.z);
      parts.push(pad);
      parts.push(turned(wristL.clone().addScaledVector(dir, -0.01), wristL.clone().addScaledVector(dir, 0.03), [[0, 0.024], [1, 0.026]], seg(8), 0.8));
      // Plan item 319 slice 2: jointed like the umbrella fist: a tapering bone between each pair of joints, rounded
      // knuckles between, the tip narrowest (one even tube read as a rubber finger close up).
      // Plan item 319 slice 78: each finger one smooth tapering tube through its joints (a capsule per bone overlapped
      // at every knuckle, and each overlap drew its own ink crease: the curled fingers read as a chain's links).
      for (const [pts, r] of fingerSet) {
        const n = pts.length - 1;
        parts.push(taperTube(pts, pts.map((_, k) => r * (1.06 - (0.26 * k) / n)), seg(8)));
      }
      const hand = mergeGeos(parts);
      for (const g of parts) g.dispose();
      return hand;
    };
    handRestGeo = buildHand([
      [[V(0.175, -0.292, 0.062), V(0.178, -0.304, 0.068), V(0.181, -0.311, 0.078), V(0.183, -0.318, 0.09)], 0.0078],
      [[V(0.175, -0.294, 0.05), V(0.179, -0.314, 0.058), V(0.182, -0.327, 0.068), V(0.184, -0.334, 0.08)], 0.008],
      [[V(0.175, -0.292, 0.039), V(0.171, -0.314, 0.042), V(0.164, -0.32, 0.051), V(0.159, -0.309, 0.055)], 0.0076],
      [[V(0.174, -0.286, 0.028), V(0.17, -0.304, 0.03), V(0.164, -0.309, 0.038), V(0.16, -0.3, 0.041)], 0.0066],
      [[V(0.166, -0.258, 0.06), V(0.167, -0.276, 0.072), V(0.171, -0.293, 0.079)], 0.0088],
    ], 0.016);
    // The posing hand: from a knuckle line across the back of the hand's lower end, each finger three bones (45%, 32%,
    // 23% of its length) bending 12, 16 and 18 degrees toward the palm (-x), fanned a touch apart at the tips.
    const down = dir.clone();
    const palm = V(-1, 0, 0);
    const poseFinger = (z: number, len: number, fan: number, y0: number, bends: readonly [number, number, number] = [12, 16, 18]): THREE.Vector3[] => {
      const pts = [V(0.163, y0, z)];
      let ang = 0;
      for (const [frac, bend] of [[0.45, bends[0]], [0.32, bends[1]], [0.23, bends[2]]] as const) {
        ang += (bend * Math.PI) / 180;
        const step = down.clone().multiplyScalar(Math.cos(ang)).addScaledVector(palm, Math.sin(ang));
        step.z += fan;
        pts.push(pts[pts.length - 1]!.clone().addScaledVector(step.normalize(), len * frac));
      }
      return pts;
    };
    handPoseGeo = buildHand([
      [poseFinger(0.091, 0.062, 0.05, -0.29), 0.0074],
      [poseFinger(0.077, 0.068, 0.0, -0.293), 0.0077],
      [poseFinger(0.063, 0.063, -0.04, -0.291), 0.0072],
      [poseFinger(0.05, 0.05, -0.09, -0.286), 0.0063],
      // The thumb from the base of the palm, along the index side, its tip toward the palm.
      [[V(0.152, -0.252, 0.097), V(0.148, -0.274, 0.108), V(0.142, -0.293, 0.106)], 0.0084],
    ], 0.0145);
    // Plan item 859: the grip: each finger bent 30, 32 and 26 degrees a joint (about 90 in all) round a 1.5 cm strap,
    // the fingers drawn together (no fan), the thumb's tip across toward the index's middle bone.
    const curl = [30, 32, 26] as const;
    const gripFingers: Array<[THREE.Vector3[], number]> = [
      [poseFinger(0.089, 0.06, 0.01, -0.29, curl), 0.0076],
      [poseFinger(0.076, 0.066, 0.0, -0.293, curl), 0.0079],
      [poseFinger(0.063, 0.062, -0.01, -0.291, curl), 0.0074],
      [poseFinger(0.051, 0.05, -0.02, -0.286, curl), 0.0065],
    ];
    handGripGeo = buildHand([
      ...gripFingers,
      [[V(0.152, -0.252, 0.097), V(0.143, -0.276, 0.1), V(0.13, -0.296, 0.088)], 0.0086],
    ], 0.0145);
    {
      // The curl's middle: the mean of each finger's knuckle-to-tip span, halfway in toward the palm.
      let n = 0;
      for (const [pts] of gripFingers) for (const q of pts.slice(1)) {
        gripPt.add(q);
        n++;
      }
      gripPt.divideScalar(n).addScaledVector(palm, -0.004);
    }
    handMesh = add(handRestGeo, gloveMat, foreL);
    handMesh.name = "cath-hand-l";
    statics.push(handMesh); // alone on its bone in glove leather (the cuff strap is coat cloth), so it stays unmerged
  }
  // The cigarette between two fingers, the ember at its tip.
  const cig = new THREE.CylinderGeometry(0.0035, 0.0035, 0.075, 6);
  cig.rotateX(Math.PI / 2 - 0.3);
  cig.translate(handL.x + 0.008, handL.y - 0.05, handL.z + 0.05);
  const cigMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.8 });
  mats.push(cigMat);
  const cigMesh = add(cig, cigMat, foreL);
  const emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.1, 0.25), toneMapped: false });
  mats.push(emberMat);
  const emberMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), emberMat);
  emberMesh.position.set(handL.x + 0.008, handL.y - 0.039, handL.z + 0.087);
  foreL.add(emberMesh);
  const ember = emberMesh;
  const L1 = shoulderL.distanceTo(elbowL);
  const L2 = elbowL.distanceTo(wristL);
  const restU = elbowL.clone().sub(shoulderL).normalize();
  const restF = wristL.clone().sub(elbowL).normalize();
  const ikT = new THREE.Vector3();
  const ikE = new THREE.Vector3();
  const ikAx = new THREE.Vector3();
  const ikPerp = new THREE.Vector3();
  const ikQ = new THREE.Quaternion();
  const ikQ2 = new THREE.Quaternion();
  const ikM = new THREE.Matrix4();
  const ikM2 = new THREE.Matrix4();
  /**
   * Two-bone IK for her left arm, in the chest frame: the wrist toward `target`, the elbow bent toward `pole`, the
   * hand turned `roll` radians about the forearm. A target at the rest wrist leaves the arm exactly as modelled.
   */
  function armIK(target: THREE.Vector3, pole: THREE.Vector3, roll: number): void {
    ikAx.copy(target).sub(shoulderL);
    const d = THREE.MathUtils.clamp(ikAx.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
    ikAx.normalize();
    ikT.copy(shoulderL).addScaledVector(ikAx, d);
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    ikPerp.copy(pole).addScaledVector(ikAx, -pole.dot(ikAx)).normalize();
    ikE.copy(shoulderL).addScaledVector(ikAx, a).addScaledVector(ikPerp, h);
    // The upper arm: rest direction onto shoulder -> elbow, about the shoulder.
    ikQ.setFromUnitVectors(restU, ikE.clone().sub(shoulderL).normalize());
    upperL.matrix.makeTranslation(shoulderL.x, shoulderL.y, shoulderL.z).multiply(ikM.makeRotationFromQuaternion(ikQ)).multiply(ikM2.makeTranslation(-shoulderL.x, -shoulderL.y, -shoulderL.z));
    // The forearm: carried by the upper arm's turn, then onto elbow -> wrist, then the roll.
    const carried = restF.clone().applyQuaternion(ikQ);
    const want = ikT.clone().sub(ikE).normalize();
    ikQ2.setFromUnitVectors(carried, want).multiply(ikQ);
    ikQ2.premultiply(new THREE.Quaternion().setFromAxisAngle(want, roll));
    foreL.matrix.makeTranslation(ikE.x, ikE.y, ikE.z).multiply(ikM.makeRotationFromQuaternion(ikQ2)).multiply(ikM2.makeTranslation(-elbowL.x, -elbowL.y, -elbowL.z));
    upperL.matrixWorldNeedsUpdate = true;
    foreL.matrixWorldNeedsUpdate = true;
    sleeveL.bend(shoulderL, ikE, ikT);
    sleeveBent = true;
  }

  // ---- the umbrella: shaft from her right fist up and a little back, the canopy on 8 ribs ----
  const umb = new THREE.Group();
  umb.position.set(handR.x, handR.y, handR.z);
  umb.rotation.set(-0.05, 0, 0.06);
  chest.add(umb);
  const shaft = new THREE.CylinderGeometry(0.0075, 0.0075, 0.82, 8);
  shaft.translate(0, 0.41, 0);
  addS(shaft, blackMat, umb);
  const crook = new THREE.TorusGeometry(0.035, 0.009, 6, 12, Math.PI);
  crook.rotateZ(Math.PI);
  crook.translate(0.035, -0.04, 0);
  addS(crook, blackMat, umb);
  // The canopy: a lathe whose rim scallops between the 8 ribs (the cloth sags up between them).
  const R = 0.5;
  const canopyProfile: Array<[number, number]> = [];
  const rows = 9;
  for (let i = 0; i <= rows; i++) {
    const u = i / rows;
    canopyProfile.push([0.006 + R * Math.sin(u * Math.PI * 0.46) / Math.sin(Math.PI * 0.46), 0.86 - 0.31 * (1 - Math.cos(u * Math.PI * 0.46)) / (1 - Math.cos(Math.PI * 0.46))]);
  }
  const canopySegs = 8 * Math.max(4, Math.round(6 * S));
  canopyProfile.reverse();
  const canopy = new THREE.LatheGeometry(
    canopyProfile.map(([r, y]) => new THREE.Vector2(r, y)),
    canopySegs,
  );
  {
    const p = canopy.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const r = Math.hypot(x, z);
      if (r < 1e-4) continue;
      const a = Math.atan2(z, x);
      const between = Math.abs(Math.sin(a * 4)); // 0 on a rib, 1 between two
      const k = Math.pow(r / R, 2.2);
      const rr = r * (1 - 0.06 * between * k);
      p.setXYZ(i, (x / r) * rr, p.getY(i) + 0.05 * between * k, (z / r) * rr);
    }
    canopy.computeVertexNormals();
  }
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.22, metalness: 0.0, side: THREE.DoubleSide });
  mats.push(canopyMat);
  addS(canopy, canopyMat, umb);
  // Ribs and their tips.
  const tips: THREE.Vector3[] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const tip = V(Math.cos(a) * R * 1.005, 0.55 - 0.004, Math.sin(a) * R * 1.005);
    tips.push(tip);
    const mid = V(Math.cos(a) * R * 0.6, 0.78, Math.sin(a) * R * 0.6);
    addS(limb(mid, tip, 0.0035, 0.004, 5), blackMat, umb);
    const ferrule = new THREE.SphereGeometry(0.008, 6, 4);
    ferrule.translate(tip.x, tip.y - 0.004, tip.z);
    addS(ferrule, blackMat, umb);
  }
  const finial = new THREE.CylinderGeometry(0.004, 0.009, 0.07, 8);
  finial.translate(0, 0.89, 0);
  addS(finial, blackMat, umb);
  const umbrellaTop = new THREE.Object3D();
  umbrellaTop.position.set(0, 0.88, 0);
  umb.add(umbrellaTop);

  // ---- plan item 16: the umbrella furled, for indoors: crook in her fist, the wrapped canopy hanging tip down ----
  const furled = new THREE.Group();
  furled.position.set(handR.x, handR.y, handR.z);
  furled.rotation.set(0.1, 0, -0.1);
  furled.visible = false;
  chest.add(furled);
  {
    const fShaft = new THREE.CylinderGeometry(0.0075, 0.0075, 0.86, 8);
    fShaft.translate(0, -0.4, 0);
    addS(fShaft, blackMat, furled);
    const fCrook = new THREE.TorusGeometry(0.035, 0.009, 6, 12, Math.PI);
    fCrook.translate(0.035, 0.035, 0);
    addS(fCrook, blackMat, furled);
    // The wrapped cloth: full under the runner, tapering to the ferrule, with a few soft folds.
    const prof: Array<[number, number]> = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      prof.push([0.008 + 0.024 * Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (1 - u * 0.75), -0.84 + 0.62 * (1 - u)]);
    }
    const cloth = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 16);
    const cp = cloth.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i);
      const z = cp.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + 0.12 * Math.sin(a * 4 + cp.getY(i) * 9);
      cp.setXYZ(i, x * k, cp.getY(i), z * k);
    }
    cloth.computeVertexNormals();
    addS(cloth, canopyMat, furled);
    const strapF = new THREE.TorusGeometry(0.027, 0.004, 4, 14);
    strapF.rotateX(Math.PI / 2);
    strapF.translate(0, -0.5, 0);
    addS(strapF, blackMat, furled);
    const tipF = new THREE.CylinderGeometry(0.009, 0.004, 0.06, 8);
    tipF.translate(0, -0.87, 0);
    addS(tipF, blackMat, furled);
  }

  // ---- rain running off the rib tips: short falling streaks (Points would be square; thin quads read as water) ----
  const DROPS = phone ? 16 : 32;
  const dropGeo = new THREE.BufferGeometry();
  const dropPos = new Float32Array(DROPS * 2 * 3);
  dropGeo.setAttribute("position", new THREE.BufferAttribute(dropPos, 3));
  const dropMat = new THREE.LineBasicMaterial({ color: new THREE.Color(0.55, 0.62, 0.75), transparent: true, opacity: 0.55, depthWrite: false });
  mats.push(dropMat);
  const dropLines = new THREE.LineSegments(dropGeo, dropMat);
  dropLines.frustumCulled = false;
  group.add(dropLines);
  const drops = Array.from({ length: DROPS }, (_, i) => ({ tip: i % 8, y: 0, vy: 0, wait: (i * 0.137) % 1.1, x: 0, z: 0 }));
  const tipW = new THREE.Vector3();

  // ---- smoke: a soft billboard that rises from the ember every 14 s ----
  const smokeTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    if (g) {
      const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      grd.addColorStop(0, "rgba(220,220,230,0.55)");
      grd.addColorStop(1, "rgba(220,220,230,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const smokeMat = new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false, color: 0xb8bcc8 });
  mats.push(smokeMat);
  const smoke = new THREE.Sprite(smokeMat);
  smoke.scale.setScalar(0.12);
  group.add(smoke);
  const emberW = new THREE.Vector3();

  // ---- the hem: 12 particles round the hem, each pulled back to its rest by a spring, pushed by wind ----
  const HEM = 12;
  const hem = Array.from({ length: HEM }, () => ({ x: 0, z: 0, px: 0, pz: 0 }));

  // Weight shift: 7 to 11 s apart, deterministic.
  let shiftAt = 7;
  let hemHipX = 0;
  let hemT = -1;
  let shiftFrom = 0;
  let shiftTo = 1;
  let shiftT0 = 0;
  let n = 0;
  const legRest = legs.map((l) => l.rotation.z);
  const CLIP_S = 1.2;
  let clip: { kind: string; t0: number | null; held?: number; dur: number; u: number } | null = null;
  // Plan item 180: the held stance (the kind she holds now, the one wanted, and its weight).
  let stanceNow: string | null = null;
  let stanceWant: string | null = null;
  let stanceW = 0;
  // How long the running blend has taken (loop seconds), and how long the last one took to settle.
  let blendClock = 0;
  let blendS = 0;
  // Plan item 136: the Wirewitch's rig flares through her audition (its base colour, scaled up and back).
  let rigMat: THREE.MeshBasicMaterial | null = null;
  const rigBase = new THREE.Color(0.55, 0.16, 1.25);
  let clipDraw = 0;
  const tgt = new THREE.Vector3();
  // Plan item 180: where her posing hand is now (her own frame, metres): the pose's signature for the checks.
  const handNow = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const restPole = elbowL.clone().sub(shoulderL).normalize();

  const BLINK_S = 0.13;
  let blinkAt = 2.2;
  let blinkT0 = -1;
  let blinks = 0;
  const idleNow = { breath: 0, weight: 0, sway: 0, blinks: 0, blinking: false, glance: 0 };
  // Plan item 872: the glance down (loop time it began; pending until the next update reads the clock).
  const GLANCE_S = 1.6;
  let glanceT0 = -100;
  let glancePending = false;
  // Plan item 187: the menu gaze (null: none, the head's idle drift alone), eased at a 60 ms time constant.
  let gazeWant: number | null = null;
  let gazeNow = 0;
  let gazeW = 0;
  // Plan item 449: the commit's squaring up (loop time it began, -1 none) and its weight now.
  let readyT0: number | null = null;
  let readyWant = false;
  let readyK = 0;
  let readyYaw = 0;
  const READY_S = 0.35;
  function update(dt: number, t: number, wind: { x: number; z: number }): void {
    const step = Math.min(dt, 1 / 20);
    // Plan item 427: the cloth's heights in her own frame (last frame's matrix is near enough).
    rimU.uClothInv.value.copy(group.matrixWorld).invert();
    const gk = 1 - Math.exp(-dt / 0.06);
    gazeNow += ((gazeWant ?? 0) - gazeNow) * gk;
    gazeW += ((gazeWant === null ? 0 : 1) - gazeW) * gk;
    // Breathing at 0.25 Hz.
    const br = Math.sin(t * Math.PI * 2 * 0.25);
    chest.scale.set(1 + br * 0.008, 1 + br * 0.004, 1 + br * 0.014);
    chest.position.y = 0.24 + br * 0.003;
    headPivot.rotation.x = -0.05 + br * 0.012;
    // The weight shift: the hips slide over the standing leg and the body counters.
    if (t >= shiftAt) {
      n++;
      shiftFrom = shiftTo;
      shiftTo = shiftTo > 0 ? -1 : 1;
      shiftT0 = t;
      shiftAt = t + 7 + ((n * 2.618) % 4);
    }
    const u = Math.min(1, (t - shiftT0) / 1.4);
    const e = u * u * (3 - 2 * u);
    const w = shiftFrom + (shiftTo - shiftFrom) * e;
    // Plan item 271: her weight sits on one hip: the hips held over the standing leg (her right, -x), its side
    // raised and the free knee's side dropped, the chest countering; the idle's shift sways a quarter either way.
    const hipW = -0.75 + 0.25 * w;
    // The tilt carries the stance. The hips don't slide out over the standing leg: tilted, the hem's low corner
    // already swings 2 cm out that way, and the phone title's menu sits just beside it; they move 6 mm in the idle.
    pelvis.position.x = 0.004 + w * 0.006;
    pelvis.rotation.z = hipW * 0.055;
    chest.rotation.z = -hipW * 0.07;
    // Her head stays level over the countered chest (pelvis and chest rolls cancel to hipW * -0.015 at the neck).
    headPivot.rotation.z = -w * 0.03 + Math.sin(t * 0.31) * 0.015 + hipW * 0.015;
    headPivot.rotation.y = Math.sin(t * 0.17) * 0.12 * (1 - 0.6 * gazeW);
    // Plan item 187: toward the menu (her right, +y turns her head that way as she faces the lens) and down its rows.
    headPivot.rotation.y += gazeW * 0.22;
    headPivot.rotation.x += gazeW * (0.04 + gazeNow * 0.09);
    // Plan item 872: the glance down at The List: in over a fifth, held, back over the last 30%.
    if (t < glanceT0 - 2) glanceT0 = -100; // time ran backwards (a held clock), past a stepped replay
    if (glancePending) {
      if (t - glanceT0 > GLANCE_S) glanceT0 = t;
      glancePending = false;
    }
    {
      const gu = (t - glanceT0) / GLANCE_S;
      const sm = (x: number) => x * x * (3 - 2 * x);
      const gw = gu < 0 || gu > 1 ? 0 : gu < 0.2 ? sm(gu / 0.2) : gu > 0.7 ? sm((1 - gu) / 0.3) : 1;
      headPivot.rotation.x += gw * 0.16;
      idleNow.glance = gw;
    }
    legs.forEach((l, i) => (l.rotation.z = legRest[i]! + w * 0.01));
    // The umbrella sways a touch in the wind.
    umb.rotation.z = 0.06 + Math.sin(t * 0.9) * 0.015 + wind.x * 0.004;
    // Plan item 175: a blink every 4 to 6 s (item 872; was 3 to 5), the lids shut for 130 ms (the shut face swapped in as the map).
    if (t < blinkAt - 6) {
      // Time ran backwards (a screenshot's held clock): start over.
      blinkAt = t + 1.5;
      blinkT0 = -1;
    }
    if (t >= blinkAt) {
      blinks++;
      blinkT0 = t;
      blinkAt = t + 4 + ((blinks * 1.618) % 2);
    }
    // Plan item 205: a frame that outlasts the blink (a slow renderer, 90 ms+) keeps her eyes open: held for a whole
    // slow frame, a blink reads as eyes closed, not a blink.
    const shutNow = blinkT0 >= 0 && t >= blinkT0 && t - blinkT0 < BLINK_S && dt < 0.09;
    if ((faceMat.map === blinkTex) !== shutNow) faceMat.map = shutNow ? blinkTex : faceTex;
    idleNow.breath = br;
    idleNow.weight = w;
    idleNow.sway = umb.rotation.z;
    idleNow.blinks = blinks;
    idleNow.blinking = shutNow;
    chest.rotation.x = 0;
    chest.rotation.y = 0;
    umb.rotation.y = 0;
    furled.rotation.y = 0;
    pelvis.rotation.y = 0;
    // C14 (S9.5): the class idle on top, a posed 1.2 s clip: in over the first quarter, held, out over the last
    // fifth, so it starts and ends on the breathing idle (and a held screenshot at 0.5 shows the pose itself).
    // Her left arm reaches by two-bone IK; the head turns to the lens (the wardrobe sees her from the front).
    clipDraw = 0;
    droneK = 0;
    let armOn = false;
    // Plan item 422: the Fixer shoulders her launcher now; the case stays on the street.
    const carryNow = false;
    let gunInHand: HeldProp | null = null;
    let gripping = false;
    tdAim = null;
    let glint = 0;
    let rack = 0;
    let shellU = -1;
    // Plan item 180: the stance lets go of the old class and takes up the new; plan item 278: 150 ms each, a 300 ms
    // cut between operatives rather than a drift.
    if (stanceNow !== stanceWant || (stanceNow && stanceW < 1)) blendClock += step;
    if (stanceNow !== stanceWant) {
      stanceW = Math.max(0, stanceW - step / 0.15);
      if (stanceW === 0) stanceNow = stanceWant;
    } else if (stanceNow && stanceW < 1) {
      stanceW = Math.min(1, stanceW + step / 0.15);
      if (stanceW === 1) blendS = blendClock;
    }
    let cu = 0;
    if (readyWant) {
      readyWant = false;
      readyT0 = t;
      // The audition's remainder runs out over READY_S, so it ends where it would have (on the carry), only sooner.
      if (clip && clip.held === undefined && clip.t0 !== null) {
        const u0 = Math.min(1, Math.max(0, (t - clip.t0) / clip.dur));
        if (u0 < 1) {
          clip.dur = Math.min(clip.dur, READY_S / (1 - u0));
          clip.t0 = t - u0 * clip.dur;
        }
      }
    }
    if (readyT0 !== null && t < readyT0) readyT0 = t;
    readyK = readyT0 === null ? 0 : THREE.MathUtils.smootherstep(t - readyT0, 0, READY_S);
    if (clip) {
      if (clip.t0 === null) clip.t0 = t;
      cu = clip.held ?? (t - clip.t0) / clip.dur;
      clip.u = Math.max(0, cu);
      if (cu >= 1 || cu < 0) clip = null;
    }
    // The pose to draw: the audition while one plays (held at its middle once it gets there when it is the stance's
    // own class, so it settles into the stance rather than back to rest), else the stance at its weight.
    const posing = clip ? { kind: clip.kind, held: clip.held } : stanceNow && stanceW > 0 ? { kind: stanceNow, held: 0.5 } : null;
    // The rack's snap and the flying shell run on the audition's own clock (none while she only holds the stance).
    const cuR = clip ? cu : -1;
    // Settled into the stance (its own audition past the middle, or none playing): a held pose, so the Ghost's glint
    // catches the light every few seconds instead of staying lit.
    let settled = !clip;
    // Plan item 449: the Ghost's audition plays to its end (she slings the rifle again and takes the sling), so her
    // stance is the carry, not the rifle held.
    // The Butcher's and the Gunslinger's likewise: she shoulders the shotgun, holsters the revolver.
    const carryRun = !!clip && (clip.kind === "ghost" || clip.kind === "butcher" || clip.kind === "gunslinger") && clip.held === undefined;
    const ghostRun = carryRun && clip!.kind === "ghost" && stanceNow === "ghost";
    if (clip && clip.kind === stanceNow && cu > 0.5 && !carryRun) {
      cu = 0.5;
      settled = true;
    }
    if (!clip) cu = 0.5;
    if (posing) {
      {
        const clipE = clip ? THREE.MathUtils.smootherstep(cu, 0, 0.26) * (1 - THREE.MathUtils.smootherstep(cu, 0.8, 1)) : 0;
        const ease = stanceW * stanceW * (3 - 2 * stanceW);
        const e = clip && clip.kind !== stanceNow ? clipE : Math.max(clipE, ease);
        const clip_ = { kind: posing.kind, held: settled ? 0.5 : posing.held, dur: clip?.dur ?? CLIP_S };
        const reach = (x: number, y: number, z: number, px: number, py: number, pz: number, roll: number) => {
          tgt.copy(wristL).lerp(tmpV.set(x, y, z), e);
          pole.copy(restPole).lerp(tmpV.set(px, py, pz).normalize(), e);
          armIK(tgt, pole, roll * e);
          armOn = true;
        };
        switch (clip_.kind) {
          case "ghost": {
            // Plan item 136: she unslings the rifle from over her left shoulder and stands it beside her face, the
            // scope at her eye and a glint off its lens, then slings it again: rest -> shoulder -> hold, and back.
            // Plan item 449: at rest (no audition, or the stance's held frame) the rifle rides slung on her back and her
            // hand holds the sling at her chest: one long gun, on its strap; the audition unslings it, shows it and
            // slings it again, its tail easing her hand from the shoulder down to the sling.
            const slung = !clip || clip.held === 0.5 || (ghostRun && cu >= 0.89);
            const sh = (cu < 0.5 ? THREE.MathUtils.smoothstep(cu, 0, 0.13) - THREE.MathUtils.smoothstep(cu, 0.13, 0.28) : THREE.MathUtils.smoothstep(cu, 0.78, 0.89) - THREE.MathUtils.smoothstep(cu, 0.89, 1));
            tgt.copy(wristL).lerp(slung ? GHOST_SLING : GHOST_HOLD, e).lerp(GHOST_GRAB, slung && !clip ? 0 : sh);
            pole.copy(restPole).lerp(tmpV.set(1, -0.8, -0.3).normalize(), Math.max(e, sh));
            armIK(tgt, pole, (slung ? GHOST_SLING_ROLL : -0.4) * e);
            armOn = true;
            gunInHand = !slung && cu > 0.13 && cu < 0.89 && e > 0.3 ? "rifle" : null;
            // Plan item 859: her hand closes round the sling once it's there.
            gripping = slung && e > 0.5;
            headPivot.rotation.y += 0.1 * e;
            headPivot.rotation.z -= 0.08 * e;
            chest.rotation.y -= 0.06 * e;
            // Plan item 235: turned side-on, the rifle's shoulder to the lens and her face back to it.
            pelvis.rotation.y -= 0.42 * e;
            headPivot.rotation.y += 0.3 * e;
            // One glint mid-audition; held (the pick's first frame), it catches the light every few seconds.
            glint = clip_.held !== undefined ? Math.max(0, Math.sin(t * 1.4)) ** 12 : THREE.MathUtils.smoothstep(cu, 0.4, 0.47) * (1 - THREE.MathUtils.smoothstep(cu, 0.5, 0.62));
            break;
          }
          case "butcher": {
            // The neck roll: chin down, over to the side, up; shoulders drop. Plan item 136: her free hand draws the
            // shotgun off her hip, muzzle up past her shoulder, and racks it one-handed with a snap; a shell flies.
            const ph = Math.PI * 2 * cu + Math.PI / 2;
            headPivot.rotation.z += 0.34 * Math.sin(ph) * e;
            headPivot.rotation.x += (0.12 + 0.16 * Math.cos(ph)) * e;
            headPivot.rotation.y += 0.18 * e;
            // Plan item 235: squared and low, hunched over the gun, shoulders square to the lens.
            chest.rotation.x += 0.16 * e;
            chest.position.y -= 0.03 * e;
            headPivot.rotation.x += 0.08 * e;
            const snap = THREE.MathUtils.smoothstep(cuR, 0.42, 0.46) * (1 - THREE.MathUtils.smoothstep(cuR, 0.47, 0.54));
            // Plan item 449: her carry is the shotgun on her shoulder, the barrel back over it and her hand on the grip
            // at her chest; the audition brings it down to her hip, racks it and shoulders it again.
            const sk = BUTCHER_SHOULDER_K * (!clip || clip.held !== undefined || settled ? 1 : 1 - THREE.MathUtils.smoothstep(cu, 0.06, 0.24) + THREE.MathUtils.smoothstep(cu, 0.74, 0.92));
            shotK = sk;
            tgt.copy(wristL).lerp(gsHover.copy(BUTCHER_HOLD).lerp(BUTCHER_SHOULDER, sk), e);
            tgt.y -= 0.07 * snap;
            pole.copy(restPole).lerp(tmpV.set(1, 0.2 - 0.9 * sk, -0.8 + 0.4 * sk).normalize(), e);
            armIK(tgt, pole, (0.5 - 0.3 * sk) * e);
            armOn = true;
            gunInHand = e > 0.3 ? "shotgun" : null;
            rack = snap;
            shellU = cuR >= 0.46 && cuR < 0.8 ? (cuR - 0.46) * clip_.dur : -1;
            break;
          }
          case "gunslinger":
            // Squares up to the lens, the umbrella back on her shoulder, a hand on her hip.
            chest.rotation.y += 0.26 * e;
            headPivot.rotation.y += 0.12 * e;
            headPivot.rotation.x -= 0.06 * e;
            // Plan item 767: tipped only a little to the lens (was 0.32): further, the canopy's unlit underside faced the
            // camera as a dark disc behind her head over the pick's set; now it reads as a ribbed dome over her, like the Butcher's.
            umb.rotation.x -= 0.08 * e;
            umb.rotation.z += 0.3 * e;
            // Plan item 235: hip-shot, her weight thrown onto the holster side.
            pelvis.rotation.z -= 0.06 * e;
            pelvis.position.x += 0.025 * e;
            chest.rotation.z += 0.09 * e;
            {
              // Plan item 449: her carry is the revolver holstered, her hand hanging over its grip; the audition draws
              // it (plan item 422's hold, hanging at her hip a little out from the coat), spins it on her finger and
              // holsters it again.
              // Plan item 932: a clip held off its middle (a spec's frame) shows the draw too; 0.5 is the pick's still.
              const run = !!clip && clip.held !== 0.5 && !settled;
              const draw = run ? THREE.MathUtils.smoothstep(cu, 0.1, 0.26) - THREE.MathUtils.smoothstep(cu, 0.76, 0.9) : 0;
              const grab = run ? THREE.MathUtils.smoothstep(cu, 0.02, 0.1) * (1 - THREE.MathUtils.smoothstep(cu, 0.9, 0.98)) : 0;
              // The grip, from the pelvis frame into the chest's (the chest turns and leans over the hips).
              pelvis.updateMatrix();
              chest.updateMatrix();
              const grip = tmpV.copy(holsterGrip).applyMatrix4(chestInv.copy(chest.matrix).invert());
              const hand = gsHover.copy(grip).add(GS_HOVER).lerp(grip.add(GS_GRAB), grab).lerp(GS_SHOW, draw);
              tgt.copy(wristL).lerp(hand, e);
              pole.copy(restPole).lerp(tmpV.set(1, 0.2, -0.6).normalize(), e);
              armIK(tgt, pole, 0.5 * e * Math.max(draw, 0.4));
              armOn = true;
              gunInHand = draw > 0.2 && e > 0.3 ? "revolver" : null;
              // Plan item 932: the spin follows the draw at once (0.8-1.5 s; it waited until 1.1-1.9 s).
              revSpin = run ? Math.PI * 4 * THREE.MathUtils.smootherstep(cu, 0.27, 0.5) : 0;
            }
            break;
          case "wirewitch": {
            const sp = cu * cu * (3 - 2 * cu);
            umb.rotation.y += Math.PI * 2 * sp;
            // Plan item 781: furled indoors, the twirl spins the furled umbrella on its crook, like a cane.
            furled.rotation.y = Math.PI * 2 * sp;
            headPivot.rotation.z += 0.18 * e;
            headPivot.rotation.y += 0.28 * e;
            // Plan item 235: her free hand raised high into the rig's light, palm up, the halo's glow on it.
            // Plan item 422: the raised hand, at her shoulder now (it was over her head, under the canopy), holds her
            // smart SMG up into the halo's light, clear of the umbrella's shaft.
            reach(0.33, 0.22, 0.22, 1, -0.5, -0.2, 1.2);
            gunInHand = e > 0.3 ? "smg" : null;
            droneK = e;
            headPivot.rotation.x -= 0.12 * e;
            chest.rotation.z -= 0.05 * e;
            // The umbrella tipped back off her raised arm, so the halo and the hand stand clear of the canopy.
            umb.rotation.z += 0.16 * e;
            break;
          }
          case "td-strike":
          case "td-shot":
          case "td-choke": {
            // Plan item 948: the takedown cutaway's held poses (chest frame: +x her left, +z toward him). Held only,
            // so no clip runs them: `stance(kind, true)` then one update, and the figure is baked.
            // td-strike, the blunt finishers (the baton, a knee, the wall): the follow-through, her fist driven down and
            // across her body, the chest turned with it and bent over him, chin down to where he drops.
            // td-shot, the pistol finishers: her arm out level at him, the pistol along it, her left shoulder forward.
            // td-choke, the choke-down: forearm locked across the front of her at his collar (he is on his knees), leaning back on it.
            const kind = clip_.kind;
            if (kind === "td-strike") {
              reach(-0.06, -0.08, 0.34, 1, 0.4, -0.3, -0.6);
              chest.rotation.y += 0.34 * e;
              chest.rotation.x += 0.2 * e;
              pelvis.rotation.y += 0.12 * e;
              headPivot.rotation.x += 0.16 * e;
              headPivot.rotation.y -= 0.12 * e;
              gripping = true;
            } else if (kind === "td-shot") {
              reach(0.06, 0.2, 0.46, 1, -1, 0, -1.4);
              chest.rotation.y -= 0.26 * e;
              pelvis.rotation.y -= 0.1 * e;
              headPivot.rotation.y += 0.2 * e;
              headPivot.rotation.x += 0.08 * e;
              gunInHand = e > 0.3 ? "revolver" : null;
              tdAim = TD_AIM;
              gripping = true;
            } else {
              reach(-0.03, 0.03, 0.34, 1, 0.1, 0.4, -1.2);
              chest.rotation.x -= 0.07 * e;
              chest.rotation.y += 0.12 * e;
              headPivot.rotation.z += 0.1 * e;
              headPivot.rotation.x += 0.12 * e;
              gripping = true;
            }
            break;
          }
          default:
            {
              // The fixer straightens her collar, eyes down to it; plan item 235: then, holding her stance, she
              // carries her briefcase at her side, arm straight, chin up (the audition's tail lowers the arm to it).
              // A held audition (the pick's first frame, screenshots) shows the stance it settles into.
              // Plan item 932: the kit-up. The launcher is in her hand within 800 ms of the pick (it came up only at
              // 2.7 s, after the collar), then she weighs it: two dips of her arm, her chin down to it, and holds.
              const own = clip?.kind === "fixer" && stanceWant === "fixer";
              const k = !clip ? 1 : !own ? 0 : clip.held !== undefined ? 1 : THREE.MathUtils.smoothstep(clip.u, 0.04, 0.2);
              const c = 1 - k;
              const wu = clip && own && clip.held === undefined ? clip.u : -1;
              const weigh = wu < 0.24 || wu > 0.62 ? 0 : Math.sin(((wu - 0.24) / 0.38) * Math.PI * 4) ** 2 * Math.sin(((wu - 0.24) / 0.38) * Math.PI);
              // Plan item 422: holding her stance she carries the launcher, the briefcase on the street beside her.
              // Plan item 579: carried low at her side, her arm long and the muzzle to the street (shouldered across
              // her chest it read as the Butcher's pose with a different gun).
              reach(0.02 * c + 0.31 * k, 0.31 * c - 0.2 * k - 0.045 * weigh, 0.15 * c + 0.1 * k + 0.02 * weigh, 1 * c + 0.3 * k, -0.7 * c, -0.1 * c - 1 * k, -1.2 * c);
              headPivot.rotation.x += (0.2 * c - 0.05 * k + 0.1 * weigh) * e;
              headPivot.rotation.y += (0.22 * c + 0.1 * k) * e;
              chest.rotation.z += (0.04 * c + 0.03 * k) * e;
              if (k > 0.5 && e > 0.3) gunInHand = "launcher";
            }
        }
      }
    }
    // Only the Ghost's draw and the Fixer's collar keep the cigarette in hand: in a fist (the Butcher), on the hip or
    // flung out with the umbrella it read as a loose stick by her hip (C14 review), so it is palmed away.
    if (readyK > 0) {
      // Plan item 449: squared up to the lens for the walk-in: the class's turn of the hips, chest and head eases out
      // and her chin comes up.
      const k = 1 - 0.85 * readyK;
      pelvis.rotation.y = pelvis.rotation.y * k + readyYaw * 0.7 * readyK;
      chest.rotation.y = chest.rotation.y * k + readyYaw * 0.2 * readyK;
      headPivot.rotation.y = headPivot.rotation.y * k + readyYaw * 0.1 * readyK;
      headPivot.rotation.x -= 0.08 * readyK;
    }
    handNow.copy(armOn ? tgt : wristL);
    carrying = carryNow;
    if (caseUp && caseDown && wearing === "fixer") {
      caseUp.position.copy(handNow).add(tmpV.set(0.01, -0.3, 0.01));
      caseUp.visible = carrying;
      caseDown.visible = !carrying;
    }
    const palmed = armOn && !!posing && posing.kind !== "fixer";
    poseProps(gunInHand, glint, rack, shellU);
    // Plan item 932: the drone lifts off her palm as her hand comes up, and hovers out from it, bobbing, its rotors a
    // blur (beside the SMG's muzzle, over her shoulder, so neither hides the other).
    drone.visible = wearing === "wirewitch" && droneK > 0.05 && !!handMesh;
    if (drone.visible) {
      const p = drone.parent!;
      handMesh!.updateWorldMatrix(true, false);
      handMesh!.getWorldPosition(droneAt);
      p.updateWorldMatrix(true, false);
      p.worldToLocal(droneAt);
      const k = droneK * droneK * (3 - 2 * droneK);
      drone.position.copy(droneAt).add(tmpV.set(0.1 * k, 0.04 + 0.26 * k + 0.012 * Math.sin(t * 3.4) * k, 0.1 * k));
      // Tipped to the lens so its X of arms and four rotor discs read from the front (level, it was a 2 px stick).
      drone.rotation.set(0.62 + 0.1 * Math.sin(t * 1.7) * k, 0.4 + 0.25 * Math.sin(t * 0.9) * k, -0.15 * k);
      drone.scale.setScalar(0.6 + 1.1 * k);
      for (let i = 0; i < rotors.length; i++) rotors[i]!.rotation.y = t * 40 * (i % 2 ? 1 : -1);
    }
    cigMesh.visible = !palmed;
    // Plan item 319 slice 87: the posing hand (its fingers side by side) while the cigarette is palmed.
    {
      const want = palmed ? (gripping ? handGripGeo : handPoseGeo) : handRestGeo;
      if (handMesh?.parent && want && handMesh.geometry !== want) {
        handMesh.geometry = want;
        for (const c of handMesh.children) if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).geometry = want;
      }
    }
    if (rigMat) {
      const held = stanceNow === "wirewitch" ? stanceW * 0.6 : 0;
      const on = Math.max(held, clip?.kind === "wirewitch" ? THREE.MathUtils.smoothstep(clip.u, 0.15, 0.35) * (1 - THREE.MathUtils.smoothstep(clip.u, 0.75, 0.95)) : 0);
      // Two pulses down the cables as the rig powers up, then a steady glow that settles.
      const pulse = on * (1.4 + 0.6 * Math.sin(clip ? clip.u * Math.PI * 8 : 0));
      rigMat.color.copy(rigBase).multiplyScalar(1 + pulse);
    }
    ember.visible = !palmed;
    if (!armOn) {
      upperL.matrix.identity();
      foreL.matrix.identity();
      upperL.matrixWorldNeedsUpdate = true;
      foreL.matrixWorldNeedsUpdate = true;
      if (sleeveBent) sleeveL.bend(shoulderL, elbowL, wristL);
      sleeveBent = false;
    }

    // The hem: Verlet with a spring home, wind and a gust that comes and goes.
    const gust = 0.5 + 0.5 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
    const wx = (wind.x * 0.004 + 0.012) * gust;
    const wz = (wind.z * 0.004 + 0.006) * gust;
    const k = 1 - Math.exp(-step * 9);
    // Plan item 271: the hem lags the hips (it hangs from them), so a weight shift swings it and it settles back.
    // A held screenshot clock (a jump of more than a frame) only re-seats it.
    const hipDx = Math.abs(t - hemT) < 0.25 ? pelvis.position.x - hemHipX : 0;
    hemHipX = pelvis.position.x;
    hemT = t;
    for (let i = 0; i < HEM; i++) {
      const p = hem[i]!;
      p.x -= hipDx * 0.9;
      p.px -= hipDx * 0.9;
      const vx = (p.x - p.px) * 0.94;
      const vz = (p.z - p.pz) * 0.94;
      p.px = p.x;
      p.pz = p.z;
      const flutter = Math.sin(t * 3.1 + i * 1.7) * 0.004 * gust;
      p.x += vx + (wx + flutter - p.x * 6) * k;
      p.z += vz + (wz - p.z * 6) * k;
    }
    // Neighbours hold each other (a soft ring).
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < HEM; i++) {
        const a = hem[i]!;
        const b = hem[(i + 1) % HEM]!;
        const mx = (a.x + b.x) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        a.x += (mx - a.x) * 0.15;
        a.z += (mz - a.z) * 0.15;
        b.x += (mx - b.x) * 0.15;
        b.z += (mz - b.z) * 0.15;
      }
    }
    // Write the coat's lower rows from the ring (weighted down the skirt).
    const pos = coatGeo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const nRows = coatProfile.length;
    for (let s = 0; s <= coatSegs; s++) {
      const ang = (s / coatSegs) * HEM;
      const i0 = Math.floor(ang) % HEM;
      const i1 = (i0 + 1) % HEM;
      const f = ang - Math.floor(ang);
      const ox = hem[i0]!.x * (1 - f) + hem[i1]!.x * f;
      const oz = hem[i0]!.z * (1 - f) + hem[i1]!.z * f;
      for (let r = 0; r < HEM_ROWS; r++) {
        const wgt = Math.pow((HEM_ROWS - r) / HEM_ROWS, 1.6);
        const vi = (s * nRows + r) * 3;
        arr[vi] = coatRest[vi]! + ox * wgt;
        arr[vi + 2] = coatRest[vi + 2]! + oz * wgt;
      }
    }
    pos.needsUpdate = true;

    // Plan item 147: the long hair lifts and sways a little in the wind, more toward its ends (still under
    // reduced motion, where the frame loop holds t).
    // Plan item 790: not under the Ghost's hood. The hood and cowl hold the tucked hair (`kit` sets it to its tucked
    // rest), and the sway pushed up to 22 vertices 7 mm out through the cowl's side by the hem (`hairOutsideHood`).
    if (hairGeo && hairRest && hairRest === hairRestOpen) {
      const hp = hairGeo.attributes.position as THREE.BufferAttribute;
      const ha = hp.array as Float32Array;
      const gust = 0.6 + 0.4 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1.1);
      for (let r = 1; r <= hairRows; r++) {
        const k = Math.pow(r / hairRows, 2);
        for (let c = 0; c <= hairCols; c++) {
          const vi = (r * (hairCols + 1) + c) * 3;
          const ph = t * 1.4 + c * 0.35 + r * 0.22;
          ha[vi] = hairRest[vi]! + k * (0.012 * Math.sin(ph) * gust + wind.x * 0.004);
          ha[vi + 1] = hairRest[vi + 1]! + k * 0.004 * Math.sin(ph * 0.8 + 0.5);
          ha[vi + 2] = hairRest[vi + 2]! + k * (0.008 * Math.cos(ph * 0.9) * gust - 0.006 * gust + wind.z * 0.004);
        }
      }
      hp.needsUpdate = true;
      if (lockGeo && lockRest && lockAt) {
        const lpos = lockGeo.attributes.position as THREE.BufferAttribute;
        const la = lpos.array as Float32Array;
        for (let i = 0; i < lpos.count; i++) {
          const c = lockAt[i * 2]!;
          const r = lockAt[i * 2 + 1]!;
          const k = Math.pow(r / hairRows, 2);
          const ph = t * 1.4 + c * 0.35 + r * 0.22;
          const vi = i * 3;
          la[vi] = lockRest[vi]! + k * (0.012 * Math.sin(ph) * gust + wind.x * 0.004);
          la[vi + 1] = lockRest[vi + 1]! + k * 0.004 * Math.sin(ph * 0.8 + 0.5);
          la[vi + 2] = lockRest[vi + 2]! + k * (0.008 * Math.cos(ph * 0.9) * gust - 0.006 * gust + wind.z * 0.004);
        }
        lpos.needsUpdate = true;
      }
      // Plan item 727: no strand inside the coat: any hair vertex (hood down) that the sway or the head's turn has put
      // inside the coat's shoulders or back is pushed out to 6 mm over it (the critique's strands through the coat).
      if (hairRest === hairRestOpen) {
        headPivot.updateWorldMatrix(true, false);
        coat.updateWorldMatrix(true, false);
        hairToCoat.copy(coat.matrixWorld).invert().multiply(headPivot.matrixWorld);
        coatToHair.copy(hairToCoat).invert();
        // Plan item 790: the sheet's locks move with the sheet under them (bilinear in its grid), so each keeps its
        // lift over the sheet where the sheet is pushed off her shoulders (title t 8: 1.5% of them lay within 1 mm of
        // the sheet, 0.3% now: `hairLockLift`); the soft push then only takes what is still inside.
        if (!sheetPush || sheetPush.length !== ha.length) sheetPush = new Float32Array(ha.length);
        sheetPush.set(ha);
        const sheetMoved = keepOffCoat(ha);
        if (sheetMoved) hp.needsUpdate = true;
        if (lockGeo && lockAt) {
          const la = lockGeo.attributes.position!.array as Float32Array;
          if (sheetMoved) {
            for (let i = 0; i < ha.length; i++) sheetPush[i] = ha[i]! - sheetPush[i]!;
            const W = hairCols + 1;
            for (let i = 0; i < sheetLockVerts; i++) {
              const c = Math.min(hairCols - 1e-4, Math.max(0, lockAt[i * 2]!));
              const r = Math.min(hairRows - 1e-4, Math.max(0, lockAt[i * 2 + 1]!));
              const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0;
              const a00 = (r0 * W + c0) * 3, a01 = a00 + 3, a10 = a00 + W * 3, a11 = a10 + 3;
              for (let k = 0; k < 3; k++)
                la[i * 3 + k] = la[i * 3 + k]! + (sheetPush[a00 + k]! * (1 - fc) + sheetPush[a01 + k]! * fc) * (1 - fr) + (sheetPush[a10 + k]! * (1 - fc) + sheetPush[a11 + k]! * fc) * fr;
            }
            lockGeo.attributes.position!.needsUpdate = true;
          }
          if (keepOffCoat(la)) lockGeo.attributes.position!.needsUpdate = true;
        }
      }
    }

    // The ember breathes; every 14 s she draws on it (brighter) and a curl of smoke rises.
    const cyc = t % 14;
    const draw = cyc > 1 && cyc < 2.2 ? Math.sin(((cyc - 1) / 1.2) * Math.PI) : 0;
    const glow = 0.75 + 0.25 * Math.sin(t * 2.3) + Math.max(draw, clipDraw) * 1.8;
    emberMat.color.setRGB(4 * glow, 1.1 * glow, 0.25 * glow);
    ember.getWorldPosition(emberW);
    const st = cyc - 2.2;
    if (st > 0 && st < 4) {
      const v = st / 4;
      smoke.position.set(emberW.x + wx * 20 * v, emberW.y + 0.05 + v * 0.55, emberW.z + wz * 20 * v);
      smoke.position.sub(group.position);
      smoke.position.applyQuaternion(group.quaternion.clone().invert());
      smoke.scale.setScalar(0.08 + v * 0.34);
      smokeMat.opacity = Math.sin(v * Math.PI) * 0.32;
      smokeMat.rotation = v * 1.2;
    } else smokeMat.opacity = 0;

    // Rain off the rib tips: each drop waits, then falls from a tip.
    umb.updateWorldMatrix(true, false);
    group.updateWorldMatrix(true, false);
    const inv = group.matrixWorld.clone().invert();
    for (let i = 0; i < DROPS; i++) {
      const d = drops[i]!;
      if (d.wait > 0) {
        d.wait -= step;
        if (d.wait <= 0) {
          tipW.copy(tips[d.tip]!).applyMatrix4(umb.matrixWorld).applyMatrix4(inv);
          d.x = tipW.x;
          d.y = tipW.y;
          d.z = tipW.z;
          d.vy = 0;
        }
        dropPos.fill(0, i * 6, i * 6 + 6);
        continue;
      }
      d.vy -= 9.8 * step;
      d.y += d.vy * step;
      d.x += wx * 2 * step * 10;
      if (d.y < 0.02) {
        d.wait = 0.25 + ((i * 0.37 + t) % 0.9);
        d.tip = (d.tip + 3) % 8;
      }
      const len = Math.min(0.12, 0.02 - d.vy * 0.025);
      dropPos[i * 6] = d.x;
      dropPos[i * 6 + 1] = d.y;
      dropPos[i * 6 + 2] = d.z;
      dropPos[i * 6 + 3] = d.x;
      dropPos[i * 6 + 4] = d.y + len;
      dropPos[i * 6 + 5] = d.z;
    }
    (dropGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  // ---- plan item 112: the class kits, in the pelvis frame (the coat's front surface sits at about 0.7 x its
  // profile radius). Each kit is one or two merged meshes; only the worn one is visible, so it costs at most two
  // draw calls (and their shadows). ----
  const tube = (pts: Array<[number, number, number]>, r: number, segs = 24) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z))), segs, r, 6, false);
  // Plan item 319 slice 53: a flat strap laid on the coat's lathe surface. `path` is (angle from the front, toward
  // her left; height in the pelvis frame) points, smoothed; the strap stands just proud of what lies under it (the
  // lapels on her chest, the belt at the waist) and is `w` wide and 4 mm thick, its faces along the coat's normal.
  // Plan item 881: `raise` (m) lifts it further over her front (full where it faces the lens, none round her sides):
  // the Ghost's sling rides over the scarf's tails, which stand 2 cm proud of the coat.
  const coatStrap = (path: Array<[number, number]>, w: number, samples = 64, raise = 0): THREE.BufferGeometry => {
    const curve = new THREE.CatmullRomCurve3(path.map(([a, y]) => V(a, y, 0)), false, "centripetal");
    const onSurf = (a: number, y: number, lift: number) => {
      const r = rAtCoat(y);
      // The outward normal of the squashed lathe at (a, y): across the ellipse, tipped by the profile's slope.
      const dr = (rAtCoat(y + 0.005) - rAtCoat(y - 0.005)) / 0.01;
      const n = V(Math.sin(a) * 0.7, -dr * 0.7, Math.cos(a)).normalize();
      return { p: V(r * Math.sin(a), y, 0.7 * r * Math.cos(a)).addScaledVector(n, lift), n };
    };
    const liftAt = (a: number, y: number) => {
      const front = Math.max(0, Math.cos(a));
      // The belt (1.5 cm tube) and the lapels' roll over the chest stand off the coat; the strap rides over them.
      const belt = 0.018 * Math.exp(-((y - 0.12) ** 2) / 0.03 ** 2);
      const lapel = 0.015 * front * Math.max(0, Math.min(1, (y - 0.16) / 0.06));
      return 0.004 + Math.max(belt, lapel) + raise * THREE.MathUtils.smoothstep(Math.cos(a), 0.3, 0.75);
    };
    const pos: number[] = [];
    const nrm: number[] = [];
    const idx: number[] = [];
    const t = 0.004;
    const pts = Array.from({ length: samples + 1 }, (_, i) => {
      const c = curve.getPoint(i / samples);
      return onSurf(c.x, c.y, liftAt(c.x, c.y));
    });
    for (let i = 0; i <= samples; i++) {
      const { p, n } = pts[i]!;
      const tan = pts[Math.min(samples, i + 1)]!.p.clone().sub(pts[Math.max(0, i - 1)]!.p).normalize();
      const side = tan.clone().cross(n).normalize();
      const nn = side.clone().cross(tan).normalize();
      // Eight vertices a ring: the outer face, the inner face and the two edges, each pair with its own normal.
      const o = p.clone().addScaledVector(nn, t);
      const corners: Array<[THREE.Vector3, THREE.Vector3]> = [
        [o.clone().addScaledVector(side, -w / 2), nn],
        [o.clone().addScaledVector(side, w / 2), nn],
        [p.clone().addScaledVector(side, w / 2), nn.clone().negate()],
        [p.clone().addScaledVector(side, -w / 2), nn.clone().negate()],
        [o.clone().addScaledVector(side, w / 2), side],
        [p.clone().addScaledVector(side, w / 2), side],
        [p.clone().addScaledVector(side, -w / 2), side.clone().negate()],
        [o.clone().addScaledVector(side, -w / 2), side.clone().negate()],
      ];
      for (const [v, nv] of corners) {
        pos.push(v.x, v.y, v.z);
        nrm.push(nv.x, nv.y, nv.z);
      }
      if (i === samples) break;
      const b = i * 8;
      for (const [a0, a1] of [[0, 1], [2, 3], [4, 5], [6, 7]] as const) {
        idx.push(b + a0, b + 8 + a0, b + a1, b + a1, b + 8 + a0, b + 8 + a1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    g.setIndex(idx);
    return g;
  };
  const kits = new Map<string, THREE.Group>();
  const kitExtras = new Map<string, THREE.Group>();
  let caseDown: THREE.Group | null = null;
  let caseUp: THREE.Group | null = null;
  let carrying = false;
  const kitMats: THREE.Material[] = [];
  const kitMat = (m: THREE.Material) => (kitMats.push(m), m);
  // Plan item 449: the Gunslinger's holstered revolver and its grip point (pelvis frame), for the carry and the draw.
  let holsterRev: THREE.Object3D | null = null;
  const holsterGrip = new THREE.Vector3();
  const drone = new THREE.Group();
  const rotors: THREE.Object3D[] = [];
  let droneK = 0;
  const kitGroup = (cls: string, parts: Array<[THREE.BufferGeometry[], THREE.Material]>) => {
    const g = new THREE.Group();
    g.name = `kit-${cls}`;
    g.visible = false;
    for (const [geos, mat] of parts) add(mergeGeos(geos), mat, g);
    pelvis.add(g);
    kits.set(cls, g);
  };
  {
    // Ghost: the rifle's sling across her chest, the scoped barrel standing over her left shoulder.
    // Plan item 319 slice 53: the sling is flat webbing laid on the coat (`coatStrap`), not a round tube: the tube's
    // spline stood 3-5 cm off the coat and bowed out past her arm, so at the pick it read as a hose looping in front.
    kitGroup("ghost", [
      [
        [
          coatStrap(
            [
              [2.2, 0.5], // behind her left shoulder
              [1.62, 0.522], // over its top, beside the collar
              [0.95, 0.47],
              [0.42, 0.32], // across the chest
              [-0.25, 0.17],
              [-0.95, 0.04], // her right hip
              [-1.6, -0.02],
              [-2.4, 0.03], // round to the rifle's butt at her back
            ],
            0.034,
            64,
            0.036,
          ),
        ],
        kitMat(new THREE.MeshStandardMaterial({ color: 0x5f4632, roughness: 0.68, metalness: 0.02 })),
      ],
      // Plan item 739: a long knitted scarf out from under the cowl, its two tails down her chest over the sling (the
      // Ghost was the same grey coat with a hood): deep crimson against the grey (a slate green, then a wine, washed to
      // grey and lavender under the stage key), the right tail to the hip, the left one shorter, each ending in a fringe.
      [
        [
          // Laid on the coat's lathe they sank under the lapels' roll and the bust (only the fringes showed), so
          // each tail stands 3 cm proud of the lathe, as a scarf hangs off the chest (item 881: 2 cm stepped through the lapels' roll).
          ...[
            coatStrap([[-0.24, 0.47], [-0.34, 0.36], [-0.4, 0.2], [-0.42, 0.06], [-0.43, 0.0]], 0.066),
            coatStrap([[0.26, 0.47], [0.36, 0.36], [0.42, 0.24], [0.44, 0.14]], 0.06),
          ].map((g) => {
            const p = g.attributes.position as THREE.BufferAttribute;
            for (let i = 0; i < p.count; i++) {
              const n = V(p.getX(i) * 0.7, 0, p.getZ(i) / 0.7).normalize();
              p.setXYZ(i, p.getX(i) + n.x * 0.03, p.getY(i), p.getZ(i) + n.z * 0.03);
            }
            return g;
          }),
          ...([[-0.43, 0.0, 0.066], [0.44, 0.14, 0.06]] as const).flatMap(([a, y, w]) =>
            Array.from({ length: 6 }, (_, k) => {
              const f = new THREE.BoxGeometry(0.006, 0.03, 0.006);
              const r = rAtCoat(y - 0.02) + 0.04;
              const x = (k / 5 - 0.5) * (w - 0.01);
              f.translate(x, -0.012, 0);
              f.rotateY(Math.atan2(Math.sin(a) * 0.7, Math.cos(a)));
              f.translate(r * Math.sin(a), y - 0.012, 0.7 * r * Math.cos(a));
              return f;
            }),
          ),
        ],
        kitMat(new THREE.MeshStandardMaterial({ color: 0x5e0a1a, roughness: 0.9, metalness: 0 })),
      ],
    ]);
    // Plan item 362: the rifle slung on her back is the inspect's own model too (it was three rods). It lies along the
    // old line, butt at her right hip, muzzle and scope clear of her hair over the left shoulder, its top (the scope)
    // facing out from her back. Kept as the kit's second child: the pick hides it while the rifle is in her hand.
    {
      const sling = buildGunDisplay("sniper", phone);
      sling.name = "kit-ghost-back-rifle";
      // Plan item 498: leaned 6 cm further out over her left shoulder and 3 cm lower: the barrel stood against the
      // hood's edge at the pick (critique 11-18, 'the sniper through her hood'); `slungBox().gap` keeps it clear.
      const muzzle = V(0.378, 1.03, -0.122);
      const along = V(0.37, 0.99, -0.124).sub(V(0.02, 0.05, -0.19)).normalize();
      const zAxis = along.clone().negate(); // the model's muzzle runs -z
      const yAxis = V(0, 0, -1).addScaledVector(zAxis, zAxis.z).normalize(); // its top, out from her back
      const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis);
      sling.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
      // the model's muzzle sits 0.74 m along -z from its origin
      sling.position.copy(muzzle).addScaledVector(along, -0.74);
      // Plan item 449: 4 cm further out from her back: once the coat's cloth settles on the pick its butt sank 2.7 cm
      // into the coat at her hip (`weaponInCoat`).
      sling.position.z -= 0.04;
      sling.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3;
      });
      kits.get("ghost")!.add(sling);
    }
    // Butcher: a heavy leather apron from the chest to below the knee, on a neck strap.
    kitGroup("butcher", [
      [
        [
          tube([[-0.065, 0.36, 0.12], [-0.06, 0.47, 0.11], [0, 0.545, 0.06], [0.06, 0.47, 0.11], [0.065, 0.36, 0.12]], 0.007, 16),
        ],
        kitMat(new THREE.MeshStandardMaterial({ color: 0x4a2418, roughness: 0.36, metalness: 0.08, side: THREE.DoubleSide })),
      ],
    ]);
    // Gunslinger: a gunbelt slung low on her hips and the holstered revolver on her left.
    const gunbelt = new THREE.TorusGeometry(0.19, 0.016, 6, seg(28));
    gunbelt.rotateX(Math.PI / 2);
    gunbelt.scale(1, 1, 0.74);
    // Plan item 449: low on her left, the holster on the side her free hand draws from (it hung on her right, under
    // the umbrella's hand, so the pick showed it holstered and a second revolver drawn in her other hand).
    gunbelt.rotateZ(-0.12);
    gunbelt.translate(0, -0.08, 0);
    const holster = new THREE.BoxGeometry(0.06, 0.17, 0.045);
    holster.rotateZ(0.12);
    holster.translate(0.215, -0.19, 0.03);
    // Plan item 739: the duster's shoulder cape, so the Gunslinger reads as a drover at a glance (she had the hat and
    // gunbelt over the same charcoal coat): a waxed-cotton capelet from the collar over both shoulders to mid-chest,
    // open at the front over the lapels and at the back (the hair falls there), its cloth in soft folds.
    const CAPE_FRONT = 0.5; // half the front opening, radians
    const CAPE_BACK = 0.75; // half the back opening
    const capeProfile: Array<[number, number]> = [[0.235, 0.335], [0.232, 0.37], [0.224, 0.41], [0.208, 0.452], [0.184, 0.49], [0.152, 0.518], [0.118, 0.536]];
    const capes = [
      [CAPE_FRONT, Math.PI - CAPE_BACK - CAPE_FRONT],
      [Math.PI + CAPE_BACK, Math.PI - CAPE_BACK - CAPE_FRONT],
    ].map(([from, len]) => {
      const g = new THREE.LatheGeometry(capeProfile.map(([r, y]) => new THREE.Vector2(r, y)), seg(24), from, len);
      const p = g.attributes.position as THREE.BufferAttribute;
      const top = capeProfile[capeProfile.length - 1]![1];
      const span = top - capeProfile[0]![1];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const t = (top - y) / span; // 0 at the collar, 1 at the hem
        const phi = Math.atan2(x, z);
        const fold = 1 + (0.05 * Math.sin(phi * 9 + 0.4) + 0.03 * Math.sin(phi * 14 + 1.7)) * t;
        // The front corners hang a little lower, as a cape's do over the chest.
        const front = Math.max(0, Math.cos(phi));
        p.setXYZ(i, x * fold, y - 0.035 * front * t, z * fold * 0.74);
      }
      g.computeVertexNormals();
      return g;
    });
    const capeMat = kitMat(new THREE.MeshStandardMaterial({ color: 0x5c3f27, roughness: 0.62, metalness: 0, side: THREE.DoubleSide }));
    rimify(capeMat as THREE.MeshStandardMaterial, 0.3); // shares the hat's program
    kitGroup("gunslinger", [
      [[gunbelt, holster], kitMat(new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.48, metalness: 0.04 }))],
      [capes, capeMat],
    ]);
    // Plan item 362: the revolver in the holster is the inspect's own (it was a grip box and a stub): muzzle down in
    // the leather, its grip, hammer and cylinder standing out of the top, the grip to her back, leaning with the holster.
    {
      const rev = buildGunDisplay("revolver", phone);
      rev.name = "kit-gunslinger-revolver";
      // the model's muzzle runs -z and its top +y: muzzle down (-y), grip to her back (-z), at the holster's lean
      rev.rotation.set(-Math.PI / 2, Math.PI, 0.12, "ZYX");
      rev.position.set(0.222, -0.075, 0.03);
      rev.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3;
      });
      // Plan item 449: the grip's top (the gun stands muzzle down), in the pelvis frame: where her hand rests and draws.
      rev.updateMatrixWorld(true);
      const gb = new THREE.Box3().setFromObject(rev);
      holsterGrip.set((gb.min.x + gb.max.x) / 2, gb.max.y - 0.025, (gb.min.z + gb.max.z) / 2);
      holsterRev = rev;
      kits.get("gunslinger")!.add(rev);
    }
    // Wirewitch: lit cables from her spine over both shoulders, down the coat's front to a deck on her belt.
    const deck = new THREE.BoxGeometry(0.07, 0.045, 0.022);
    deck.translate(0.06, 0.1, 0.098);
    kitGroup("wirewitch", [
      [
        [
          tube([[-0.04, 0.5, -0.11], [-0.15, 0.53, -0.01], [-0.155, 0.42, 0.105], [-0.11, 0.24, 0.105], [0.03, 0.11, 0.1]], 0.0042),
          tube([[0.04, 0.5, -0.11], [0.15, 0.53, -0.01], [0.15, 0.4, 0.11], [0.09, 0.18, 0.1], [0.07, 0.12, 0.1]], 0.0042),
          deck,
        ],
        kitMat((rigMat = new THREE.MeshBasicMaterial({ color: rigBase.clone(), toneMapped: false }))),
      ],
    ]);
    // Plan item 932: the Wirewitch's drone, a palm-sized quad (a dark body, four arms, a lit eye in the rig's light and
    // four blurred rotor discs), docked out of sight on her deck; her kit-up raises it off her palm to hover by her.
    {
      const body = new THREE.BoxGeometry(0.05, 0.016, 0.05);
      const arms: THREE.BufferGeometry[] = [body];
      for (const a of [0.785, 2.356]) {
        const arm = new THREE.BoxGeometry(0.12, 0.006, 0.008);
        arm.rotateY(a);
        arms.push(arm);
      }
      const eye = new THREE.SphereGeometry(0.008, 8, 6);
      eye.translate(0, -0.006, 0.026);
      drone.name = "kit-wirewitch-drone";
      add(mergeGeos(arms), kitMat(new THREE.MeshStandardMaterial({ color: 0x17181d, metalness: 0.55, roughness: 0.38 })), drone);
      add(eye, rigMat!, drone);
      const blur = kitMat(new THREE.MeshBasicMaterial({ color: 0xd4dce6, transparent: true, opacity: 0.42, depthWrite: false }));
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const r = add(new THREE.CylinderGeometry(0.026, 0.026, 0.0015, 14), blur, drone);
        r.position.set(x * 0.0424, 0.006, z * 0.0424);
        rotors.push(r);
      }
      drone.visible = false;
      kits.get("wirewitch")!.add(drone);
    }
    // Fixer: a claret tie down the open collar and a white pocket square.
    // Plan item 319 slice 54: a flat silk tie, its knot under the collar and the blade widening to a point, laid on
    // her chest's curve: a 2.4 cm round tube read as a sausage down her front at the pick.
    const tieOn = (g: THREE.BufferGeometry, lift: number) => {
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        const r = rAtCoat(y);
        p.setZ(i, p.getZ(i) + 0.7 * Math.sqrt(Math.max(0, r * r - p.getX(i) ** 2)) + lift);
      }
      g.computeVertexNormals();
      return g;
    };
    const tieShape = new THREE.Shape();
    tieShape.moveTo(-0.009, 0.503);
    tieShape.bezierCurveTo(-0.014, 0.44, -0.022, 0.36, -0.023, 0.318);
    tieShape.lineTo(0, 0.294);
    tieShape.lineTo(0.023, 0.318);
    tieShape.bezierCurveTo(0.022, 0.36, 0.014, 0.44, 0.009, 0.503);
    tieShape.closePath();
    const knotShape = new THREE.Shape();
    knotShape.moveTo(-0.014, 0.532);
    knotShape.lineTo(0.014, 0.532);
    knotShape.lineTo(0.009, 0.5);
    knotShape.lineTo(-0.009, 0.5);
    knotShape.closePath();
    const extrude = (sh: THREE.Shape, depth: number, curve = 6) =>
      new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: 0.0015, bevelSegments: 2, curveSegments: curve, steps: 1 });
    // The blade in rows down its length, so it bends with the chest instead of lying as one flat card.
    const blade = extrude(tieShape, 0.0025, 12);
    const knot = extrude(knotShape, 0.007, 4);
    // Slice 54: the pocket square folded into three peaks over the breast pocket, on the coat (a box stood 2 cm off it).
    const sqShape = new THREE.Shape();
    sqShape.moveTo(-0.022, 0);
    sqShape.lineTo(-0.019, 0.016);
    sqShape.lineTo(-0.011, 0.024);
    sqShape.lineTo(-0.004, 0.015);
    sqShape.lineTo(0.004, 0.029);
    sqShape.lineTo(0.012, 0.016);
    sqShape.lineTo(0.019, 0.022);
    sqShape.lineTo(0.022, 0);
    sqShape.closePath();
    const square = extrude(sqShape, 0.004, 2);
    square.rotateZ(0.12);
    square.translate(0.1, 0.36, 0);
    // Plan item 739: the demolition rig over the coat, so the Fixer reads as explosives and gadgets at a glance (she
    // had only the tie and square, and her booking photo sat closest to the Butcher's): webbing braces from her back
    // over both shoulders down to the belt, utility pouches round the belt, and two grenades clipped on her left brace.
    const onCoat = (g: THREE.BufferGeometry, a: number, y: number, lift: number) => {
      const r = rAtCoat(y);
      g.rotateY(Math.atan2(Math.sin(a) * 0.7, Math.cos(a)));
      g.translate(r * Math.sin(a), y, 0.7 * r * Math.cos(a));
      const n = V(Math.sin(a) * 0.7, 0, Math.cos(a)).normalize();
      g.translate(n.x * lift, 0, n.z * lift);
      return g;
    };
    const braces = [1, -1].map((s) =>
      coatStrap(
        [
          [s * 2.75, 0.14], // the belt at her back
          [s * 2.3, 0.42],
          [s * 1.75, 0.52], // over the shoulder beside the collar
          [s * 1.0, 0.49],
          [s * 0.62, 0.36],
          [s * 0.55, 0.12], // down to the belt at the front
        ],
        0.03,
      ),
    );
    const POUCHES: Array<[number, number, number, number]> = [
      [0.62, 0.075, 0.05, 0.062],
      [-0.62, 0.075, 0.05, 0.062],
      [1.25, 0.07, 0.058, 0.07],
      [-1.25, 0.07, 0.058, 0.07],
    ];
    const pouches = POUCHES.map(([a, y, w, h]) => onCoat(new THREE.BoxGeometry(w, h, 0.032), a, y, 0.034));
    const flaps = POUCHES.map(([a, y, w, h]) => {
      const f = new THREE.BoxGeometry(w + 0.006, 0.02, 0.036);
      f.translate(0, h / 2 - 0.008, 0.002);
      return onCoat(f, a, y, 0.034);
    });
    const grenades: THREE.BufferGeometry[] = [];
    const pins: THREE.BufferGeometry[] = [];
    for (const [a, y] of [[0.66, 0.33], [0.6, 0.25]] as const) {
      const body = new THREE.SphereGeometry(0.021, 10, 8);
      body.scale(1, 1.25, 1);
      grenades.push(onCoat(body, a, y, 0.04));
      const cap = new THREE.CylinderGeometry(0.009, 0.011, 0.014, 8);
      cap.translate(0, 0.029, 0);
      pins.push(onCoat(cap, a, y, 0.04));
      const ring = new THREE.TorusGeometry(0.009, 0.0022, 5, 12);
      ring.rotateY(Math.PI / 2);
      ring.translate(0.012, 0.034, 0);
      pins.push(onCoat(ring, a, y, 0.04));
    }
    kitGroup("fixer", [
      [[tieOn(blade, 0.004), tieOn(knot, 0.003)], kitMat(new THREE.MeshStandardMaterial({ color: 0x6e1f33, roughness: 0.35, metalness: 0.1 }))],
      [[tieOn(square, 0.013)], kitMat(new THREE.MeshStandardMaterial({ color: 0xf2ece2, roughness: 0.6, metalness: 0 }))],
      [[...braces, ...pouches, ...flaps], kitMat(new THREE.MeshStandardMaterial({ color: 0x55522f, roughness: 0.78, metalness: 0.02 }))],
      [[...grenades], kitMat(new THREE.MeshStandardMaterial({ color: 0x3c4a2a, roughness: 0.5, metalness: 0.35 }))],
      [[...pins], kitMat(new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.3, metalness: 0.85 }))],
    ]);
  }
  // ---- plan item 136: the auditions' guns in her left hand, in the chest frame. Each is a group built along +y from
  // the grip (muzzle up), its top (the scope, the rib) along +z; poseProps() stands it in her palm each frame. ----
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    return g;
  };
  const rod = (r: number, y0: number, y1: number, z = 0, n = 10) => {
    const g = new THREE.CylinderGeometry(r, r, y1 - y0, n);
    g.translate(0, (y0 + y1) / 2, z);
    return g;
  };
  const RIFLE_HOLD = 0.15;
  const rifle = new THREE.Group();
  rifle.name = "prop-rifle";
  // Plan item 362: the rifle she carries is the inspect's own (the case table and the rack shoot `buildGunDisplay`),
  // not a hand-built stand-in (a grey plank with a box for a scope beside the lit inspect rifle). The display model
  // runs muzzle -z, top +y, at true scale; a quarter turn about x stands it muzzle up, its top (the scope) to +z.
  {
    const gun = buildGunDisplay("sniper", phone);
    gun.rotation.x = Math.PI / 2;
    gun.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      const g = m.geometry;
      tris += (g.index ? g.index.count : g.attributes.position!.count) / 3;
    });
    rifle.add(gun);
  }
  // The glint: a four-point star off the scope's lens, always to the lens of the camera.
  const glintTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.15, "rgba(255,240,220,0.8)");
    g.addColorStop(1, "rgba(255,240,220,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = "rgba(255,255,255,0.9)";
    x.fillRect(31, 0, 2, 64);
    x.fillRect(0, 31, 64, 2);
    return new THREE.CanvasTexture(c);
  })();
  const glintMat = new THREE.SpriteMaterial({ map: glintTex, color: new THREE.Color(3, 2.6, 2.2), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, transparent: true });
  mats.push(glintMat);
  const glintSprite = new THREE.Sprite(glintMat);
  glintSprite.position.set(0, 0.36, 0.045);
  glintSprite.scale.setScalar(0.001);
  rifle.add(glintSprite);
  // Plan item 300: she carries it by the fore-end, not the pistol grip, so the muzzle stands 0.15 m lower and clears
  // the sign and the frame's top on the pick.
  for (const c of rifle.children) c.position.y -= RIFLE_HOLD;
  rifle.visible = false;
  chest.add(rifle);

  // Plan item 362: the Butcher's shotgun, in her hand and on her hip, is the inspect's own model (it was boxes and
  // rods), stood muzzle up like the rifle. Its pump is the model's own `pump` group, which the rack slides back.
  const shotgunGeo = (parent: THREE.Object3D) => {
    const gun = buildGunDisplay("shotgun", phone);
    gun.rotation.x = Math.PI / 2;
    gun.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3;
    });
    parent.add(gun);
    return gun.getObjectByName("pump") ?? new THREE.Group();
  };
  const shotgun = new THREE.Group();
  shotgun.name = "prop-shotgun";
  const forend = shotgunGeo(shotgun);
  const forendZ = forend.position.z;
  shotgun.visible = false;
  chest.add(shotgun);
  // The shell: a red hull on a brass head, flung from the port.
  const shell = new THREE.Group();
  addS(rod(0.0075, 0, 0.05, 0, 8), kitMat(new THREE.MeshStandardMaterial({ color: 0x9a1c1c, roughness: 0.5 })), shell);
  addS(rod(0.008, -0.008, 0.002, 0, 8), kitMat(new THREE.MeshStandardMaterial({ color: 0xc9a050, roughness: 0.3, metalness: 0.8 })), shell);
  shell.visible = false;
  chest.add(shell);
  // The Butcher's shotgun on her left hip (the pelvis frame), muzzle down, until she draws it.
  const hipGun = new THREE.Group();
  hipGun.name = "kit-butcher-gun";
  shotgunGeo(hipGun);
  hipGun.position.set(0.245, -0.04, 0.05);
  hipGun.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.05, -1, 0.06).normalize());
  kits.get("butcher")!.add(hipGun);
  const backRifle = kits.get("ghost")!.children[1]!;
  // Plan item 422: the other three classes' signature guns (the sheet's: CLASS_SIGNATURE) in her posing hand, the
  // inspect's own meshes stood muzzle up from the grip like the rifle: the Gunslinger's revolver, the Wirewitch's
  // smart SMG, the Fixer's launcher.
  const sideGuns = new Map<"revolver" | "smg" | "launcher", THREE.Group>();
  for (const k of ["revolver", "smg", "launcher"] as const) {
    const g = new THREE.Group();
    g.name = `prop-${k}`;
    const gun = buildGunDisplay(k, phone);
    gun.rotation.x = Math.PI / 2;
    gun.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count) / 3;
    });
    g.add(gun);
    // Seated in her palm: the gun slides so its nearest point to the grip point sits 1 cm off it (the smart SMG's
    // origin was 3 cm off its grip, so the hand read as hovering).
    {
      gun.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      const near = new THREE.Vector3();
      let best = Infinity;
      gun.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const pos = m.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          const d = v.length();
          if (d < best) {
            best = d;
            near.copy(v);
          }
        }
      });
      if (best > 0.01) gun.position.addScaledVector(near, -(best - 0.01) / best);
    }
    g.visible = false;
    chest.add(g);
    sideGuns.set(k, g);
  }

  // ---- plan item 235: one large silhouette piece per class, so the five read apart at a glance on the class pick
  // (a critique read them as one figure with a different gun). Head pieces ride the head, the Fixer's case stands on
  // the street; each shows and hides with its kit. ----
  const extra = (cls: string, parent: THREE.Object3D, parts: Array<[THREE.BufferGeometry[], THREE.Material]>) => {
    const g = new THREE.Group();
    g.name = `kit-${cls}-extra`;
    for (const [geos, mat] of parts) add(mergeGeos(geos), mat, g);
    parent.add(g);
    kitExtras.set(cls, g);
    g.visible = false;
    return g;
  };
  {
    // Plan item 434: the Gunslinger's duster has a cape: a short caped yoke from the collar over both shoulders to
    // the upper arm, open at the front so the lapels show, in the coat's own cloth (it takes the class colour). With
    // only a hat and a gunbelt she had the Wirewitch's and the Fixer's outline (figure-mask IoU 0.70 and 0.69).
    const capeProfile: Array<[number, number]> = [
      [0.248, 0.335], // the hem, over the upper arm
      [0.244, 0.36],
      [0.232, 0.41],
      [0.21, 0.455],
      [0.182, 0.492],
      [0.146, 0.518],
      [0.114, 0.536], // under the collar
    ];
    const open = 0.95; // half the front opening (rad), so the lapels and the face-framing locks stay outside it
    const cape = new THREE.LatheGeometry(capeProfile.map(([r, y]) => new THREE.Vector2(r, y)), seg(40), open, Math.PI * 2 - 2 * open);
    cape.scale(1, 1, 0.8);
    {
      // Soft folds falling from the shoulders, deeper toward the hem.
      const p = cape.attributes.position as THREE.BufferAttribute;
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const drop = THREE.MathUtils.clamp((0.536 - v.y) / 0.2, 0, 1);
        const a = Math.atan2(v.x, v.z);
        const k = 1 + 0.05 * drop * drop * Math.sin(a * 9);
        p.setXYZ(i, v.x * k, v.y, v.z * k);
      }
      cape.computeVertexNormals();
    }
    const capeMat = coatMat.clone();
    capeMat.side = THREE.DoubleSide;
    coatMats.push(capeMat);
    rimify(capeMat, 1, 0, 0, 0, false, 0, "wool", 0.35);
    mats.push(capeMat);
    extra("gunslinger-cape", pelvis, [[[cape], capeMat]]);
  }
  {
    // Ghost: the hood up, a deep cowl round the back and top of her head, open at the face, falling to the collar.
    const hood = new THREE.SphereGeometry(1, seg(44), seg(26), Math.PI - 0.62, Math.PI + 1.24, 0, 2.5);
    // Plan item 260: cloth, not a shell (it read as a space helmet): folds fall from the crown and deepen toward the
    // collar, the back rises to a soft point, and the front edge sags a little off the brow.
    // Plan item 319 slice 91 (critique 11-18 17:10, point 5: 'the hood a smooth helmet shell'): the folds were 4.5%
    // of the radius and squared toward the hem, so above the ears the shell stayed smooth. Now cloth hangs from the
    // crown: a centre seam ridge from brow to nape, broad folds radiating from the crown that open by the temples
    // (soft ridges, narrow creases), and the lower hood bells out over the jaw where the weight pulls it.
    // Outward only, so no fold cuts into the hair beneath.
    {
      const p = hood.attributes.position as THREE.BufferAttribute;
      const uv = hood.attributes.uv as THREE.BufferAttribute;
      const shade = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const polar = Math.acos(THREE.MathUtils.clamp(y, -1, 1)); // 0 at the crown
        const az = Math.atan2(x, z); // 0 at her front (the opening), ±π at the back
        const front = Math.max(0, Math.cos(az));
        // The face opening's edges stay on the sphere, where the rolled brim sits.
        const edge = THREE.MathUtils.smoothstep(Math.min(uv.getX(i), 1 - uv.getX(i)), 0, 0.14);
        const open = THREE.MathUtils.smoothstep(polar, 0.3, 1.5); // the folds open out from the crown
        const crease = Math.pow(Math.abs(Math.sin(az * 3 + polar * 0.7 + 0.5)), 0.45); // 0 in a crease, ~1 on a ridge
        const fine = Math.pow(Math.abs(Math.sin(az * 6.5 - polar * 0.9 + 1.7)), 0.6);
        const bell = THREE.MathUtils.smoothstep(polar, 1.3, 2.5) * (1 - 0.6 * front);
        const seam = Math.exp(-Math.pow(x / 0.05, 2)) * THREE.MathUtils.smoothstep(polar, 0.15, 0.5) * 0.018;
        const fold = 1 + (open * (0.075 * crease + 0.03 * fine) * (1 - 0.5 * front) + bell * 0.07 + seam) * edge;
        // The creases sit in their own shade (the dark wool hid the folds' relief under the street's soft light).
        const ao = 1 - open * edge * ((1 - crease) * 0.62 + (1 - fine) * 0.2) * (1 - 0.3 * front);
        shade[i * 3] = shade[i * 3 + 1] = shade[i * 3 + 2] = ao;
        const back = Math.max(0, -Math.cos(az));
        const point = Math.exp(-Math.pow((polar - 0.75) / 0.35, 2)) * back * 0.14;
        const sag = front * Math.exp(-Math.pow((polar - 0.5) / 0.4, 2)) * 0.05;
        p.setXYZ(i, x * fold, y * fold + point * 0.5 - sag, z * fold - point * 0.7 + sag * 0.6);
      }
      hood.setAttribute("color", new THREE.BufferAttribute(shade, 3));
      hood.computeVertexNormals();
    }
    hood.scale(0.112, 0.13, 0.118);
    // Plan item 319 slice 27: the crown lies closer over her head (2.6 cm of air over the hair cap read as a helmet
    // shell); the lower edge stays put (lifting it bared the back hair at her nape). The brim follows the same map.
    const hoodCrown = (v: THREE.Vector3): THREE.Vector3 => {
      const u = Math.max(0, (v.y - 0.012) / 0.13);
      return v.set(v.x * (1 - 0.05 * u), 0.012 + (v.y - 0.012) * (1 - 0.075 * u), (v.z + 0.01) * (1 - 0.05 * u) - 0.01);
    };
    hood.translate(0, 0.012, -0.01);
    {
      const p = hood.attributes.position as THREE.BufferAttribute;
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        hoodCrown(v.fromBufferAttribute(p, i));
        p.setXYZ(i, v.x, v.y, v.z);
      }
      hood.computeVertexNormals();
    }
    // Plan item 247: the cowl was an open cylinder whose gap faced her left side, so a closed tube stood in front of
    // her chin (the "bucket"). Now a draped lathe: snug under the jaw, rounding out over the collar, open at the
    // front (+z) in a V that widens toward the chin, with soft folds that deepen as the cloth falls.
    const GAP = 0.62; // half the front opening at the top, radians
    const cowlProfile: Array<[number, number]> = [[0.098, -0.07], [0.104, -0.105], [0.118, -0.145], [0.14, -0.185], [0.16, -0.22], [0.17, -0.245]];
    const cowl = new THREE.LatheGeometry(cowlProfile.map(([r, y]) => new THREE.Vector2(r, y)), seg(28), GAP, Math.PI * 2 - GAP * 2);
    {
      const p = cowl.attributes.position as THREE.BufferAttribute;
      const top = cowlProfile[0]![1];
      const span = top - cowlProfile[cowlProfile.length - 1]![1];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const t = (top - y) / span; // 0 at the jaw, 1 at the hem
        const phi = Math.atan2(x, z);
        // Folds: two beating frequencies so they read as cloth, deeper toward the hem.
        const fold = 1 + (0.06 * Math.sin(phi * 7 + 0.8) + 0.035 * Math.sin(phi * 11 + 2.1)) * (0.25 + t);
        // The front edges hang lower than the back (the cowl drapes forward over the chest).
        const front = Math.max(0, Math.cos(phi));
        p.setXYZ(i, x * fold, y - 0.03 * front * t, z * fold);
      }
      cowl.computeVertexNormals();
    }
    cowl.translate(0, 0, -0.025);
    const hoodMat = kitMat(new THREE.MeshStandardMaterial({ color: 0x3a3c46, roughness: 0.85, metalness: 0, side: THREE.DoubleSide, vertexColors: true }));
    rimify(hoodMat as THREE.MeshStandardMaterial, 0.9, 0, 0, 0, false, 0, "wool", 0.35);
    // Plan item 247: a rolled brim round the face opening (the hood's cut edge read as a paper shell): a soft tube
    // down one edge of the opening, over the brow and down the other, a little proud of the cloth.
    const rimPts: THREE.Vector3[] = [];
    const onHood = (phi: number, theta: number) =>
      hoodCrown(new THREE.Vector3(-Math.cos(phi) * Math.sin(theta) * 0.112, Math.cos(theta) * 0.13 + 0.012, Math.sin(phi) * Math.sin(theta) * 0.118 - 0.01).multiplyScalar(1.03));
    for (let i = 0; i <= 8; i++) rimPts.push(onHood(Math.PI - 0.62, 2.45 - (i / 8) * 2.2));
    for (let i = 0; i <= 8; i++) rimPts.push(onHood(0.62, 0.25 + (i / 8) * 2.2));
    const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts), seg(40), 0.012, 8, false); // slice 91: a fuller roll (was 0.009)
    extra("ghost", headPivot, [[[hood, cowl, rim], hoodMat]]);
    // Gunslinger: a wide-brimmed hat, the brim curled up at the sides and the crown pinched, tipped forward.
    // Plan item 319 slice 93: built smooth. The brim was a five-ring lathe with a knife edge (on a phone 19 sides,
    // its outline a polygon at the pick) and the crown a two-row cylinder pinched into a hard V. Now the brim's
    // profile is eleven rings ending in a bound edge that rolls over, and the crown a domed lathe with a soft
    // centre dent and two pinches; the lathe's seam column shares one normal, so no line runs down her front.
    const latheSmooth = (geo: THREE.BufferGeometry, rows: number) => {
      geo.computeVertexNormals();
      const n = geo.attributes.normal as THREE.BufferAttribute;
      const cols = n.count / rows;
      for (let j = 0; j < rows; j++) {
        const a = j;
        const b = (cols - 1) * rows + j;
        const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
        n.setXYZ(a, v.x, v.y, v.z);
        n.setXYZ(b, v.x, v.y, v.z);
      }
      n.needsUpdate = true;
    };
    // [radius, the brim's rise before the side curl, a lift that the curl doesn't scale (the bound edge's roll)]
    const brimProfile: Array<[number, number, number]> = [
      [0.07, 0, 0], [0.085, 0.0008, 0], [0.1, 0.0016, 0], [0.115, 0.0024, 0], [0.13, 0.0032, 0], [0.145, 0.0042, 0],
      [0.16, 0.0062, 0], [0.172, 0.0095, 0], [0.181, 0.0145, 0], [0.187, 0.021, 0], [0.191, 0.027, 0],
      [0.1935, 0.03, 0.0025], [0.193, 0.03, 0.0055], [0.1895, 0.03, 0.0068], [0.186, 0.029, 0.005],
    ];
    const brim = new THREE.LatheGeometry(brimProfile.map(([r, y]) => new THREE.Vector2(r, y)), seg(64));
    {
      // The sides curl up more than the front and back.
      const p = brim.attributes.position as THREE.BufferAttribute;
      const rows = brimProfile.length;
      for (let i = 0; i < p.count; i++) {
        const [r, y, lift] = brimProfile[i % rows]!;
        const x = p.getX(i);
        const z = p.getZ(i);
        const side = (x / Math.max(Math.hypot(x, z), 1e-6)) ** 2;
        p.setY(i, y * (0.2 + 1.6 * side) + Math.max(0, r - 0.12) * 0.25 * side + lift);
        p.setZ(i, z * 0.92);
      }
      latheSmooth(brim, rows);
    }
    // The crown: a soft taper to a domed top, then a long dent down the middle and a pinch either side at the front.
    const crownProfile: Array<[number, number]> = [
      [0.088, 0], [0.086, 0.015], [0.083, 0.03], [0.08, 0.045], [0.077, 0.06], [0.074, 0.072], [0.07, 0.082],
      [0.063, 0.09], [0.052, 0.096], [0.038, 0.1], [0.022, 0.102], [0.001, 0.103],
    ];
    const crown = new THREE.LatheGeometry(crownProfile.map(([r, y]) => new THREE.Vector2(r, y)), seg(48));
    {
      const p = crown.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        const z = p.getZ(i);
        const up = Math.max(0, (y - 0.05) / 0.053) ** 1.5;
        // The centre dent, front to back, deepest a little forward of the middle.
        const dent = Math.exp(-((x / 0.026) ** 2)) * (0.85 + 0.15 * Math.tanh(z / 0.04)) * 0.022 * up;
        // The front pinches: either side of the dent's front end, pressed in toward the middle.
        const pinch = Math.exp(-(((Math.abs(x) - 0.045) / 0.022) ** 2) - (((z - 0.06) / 0.03) ** 2)) * up;
        p.setXYZ(i, x * (1 - 0.18 * pinch), y - dent, z - 0.008 * pinch);
      }
      latheSmooth(crown, crownProfile.length);
    }
    crown.scale(1, 1, 0.9);
    const band = new THREE.CylinderGeometry(0.087, 0.089, 0.018, seg(48), 1, true);
    band.scale(1, 1, 0.9);
    band.translate(0, 0.012, 0);
    // A low rim on the hat: at full gain the brim's underside, edge-on to the lens, took the sign's Fresnel as a pale blue plate.
    const hatMat = kitMat(new THREE.MeshStandardMaterial({ color: 0x6a4c34, roughness: 0.78, metalness: 0, side: THREE.DoubleSide }));
    rimify(hatMat as THREE.MeshStandardMaterial, 0.3);
    const hat = extra("gunslinger", headPivot, [
      [[brim, crown], hatMat],
      [[band], kitMat(new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.35, metalness: 0.6 }))],
    ]);
    hat.position.set(0, 0.075, -0.004);
    hat.rotation.set(0.14, 0, -0.06);
    // Wirewitch: a halo of lit cable behind her head, two rings with the rig's nodes on them.
    const halo: THREE.BufferGeometry[] = [];
    for (const [r, t] of [[0.2, 0.004], [0.17, 0.009], [0.135, 0.005]] as const) halo.push(new THREE.TorusGeometry(r, t, 6, seg(48)));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      const n = new THREE.BoxGeometry(0.024, 0.024, 0.012);
      n.rotateZ(a);
      n.translate(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0);
      halo.push(n);
      const spoke = new THREE.BoxGeometry(0.035, 0.003, 0.003);
      spoke.rotateZ(a);
      spoke.translate(Math.cos(a) * 0.1525, Math.sin(a) * 0.1525, 0);
      halo.push(spoke);
    }
    const haloG = extra("wirewitch", headPivot, [[halo, rigMat!]]);
    haloG.position.set(0, 0.04, -0.1);
    haloG.scale.setScalar(1.3);
    // Plan item 278: a lit cable coiled round her free forearm above the cuff, its lead running up the sleeve, so the
    // raised hand of her stance carries its own spiral of light (her silhouette's one coiled shape). It rides the
    // forearm, so the arm's IK carries it.
    {
      const d = wristL.clone().sub(elbowL).normalize();
      const side = new THREE.Vector3().crossVectors(d, V(0, 0, 1)).normalize();
      const up = new THREE.Vector3().crossVectors(side, d).normalize();
      const pts: THREE.Vector3[] = [];
      const turns = 4.5;
      const n = 72;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const a = u * turns * Math.PI * 2;
        const at = elbowL.clone().lerp(wristL, 0.5 + 0.34 * u);
        const r = 0.0475 + 0.003 * Math.sin(u * Math.PI);
        pts.push(at.addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r * 0.92));
      }
      const coil = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg(160), 0.0052, 5, false);
      const s0 = pts[0]!;
      const lead = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([s0, s0.clone().lerp(elbowL, 0.45).addScaledVector(side, 0.012), elbowL.clone().addScaledVector(side, 0.046).addScaledVector(up, 0.01)]),
        12,
        0.0038,
        5,
        false,
      );
      const coilG = extra("wirewitch-coil", foreL, [[[coil, lead], rigMat!]]);
      coilG.name = "kit-wirewitch-coil";
    }
    // Butcher: a broad cleaver on her right hip, blade out, under the leather apron's edge.
    const blade = new THREE.BoxGeometry(0.11, 0.17, 0.006);
    blade.translate(0.015, -0.085, 0);
    const handle = limb(V(0, 0, 0), V(0, 0.1, 0), 0.013, 0.014, 8);
    const steel = kitMat(new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.28, metalness: 0.9 }));
    const cleaver = extra("butcher", pelvis, [
      [[blade], steel],
      [[handle], kitMat(new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.55 }))],
    ]);
    cleaver.position.set(-0.27, -0.1, 0.06);
    cleaver.rotation.set(0, 0.25, 0.3);
    // Fixer: her briefcase, brass clasps and a handle. She carries it in her free hand while she holds her stance,
    // and stands it on the street against her left boot while she straightens her collar (the audition).
    // Plan item 767: on the pick at D it read as an untextured black box at her boot: a warmer tan leather with a
    // faint self-light (as the test-fire crate has), a dark lid seam and edge welts, brass corner caps and a pale
    // luggage tag on the handle.
    const caseMats = [
      kitMat(new THREE.MeshStandardMaterial({ color: 0x8a5532, roughness: 0.42, metalness: 0.05, emissive: 0x24140a })),
      kitMat(new THREE.MeshStandardMaterial({ color: 0xc9a050, roughness: 0.3, metalness: 0.85, emissive: 0x2a1e08 })),
      kitMat(new THREE.MeshStandardMaterial({ color: 0x2e1a0e, roughness: 0.6 })),
      kitMat(new THREE.MeshStandardMaterial({ color: 0xdcd0b0, roughness: 0.8, emissive: 0x2a261c })),
    ] as const;
    const briefcase = (parent: THREE.Object3D, name: string) => {
      const body = new THREE.BoxGeometry(0.4, 0.29, 0.09);
      body.translate(0, 0.145, 0);
      const grip = new THREE.TorusGeometry(0.04, 0.008, 6, 14, Math.PI);
      grip.translate(0, 0.29, 0);
      const g = new THREE.Group();
      g.name = name;
      addS(mergeGeos([body, grip]), caseMats[0], g);
      const brass = [-0.11, 0.11].map((x) => box(0.026, 0.02, 0.012, x, 0.255, 0.048));
      for (const x of [-0.19, 0.19]) for (const y of [0.012, 0.278]) brass.push(box(0.03, 0.026, 0.096, x, y, 0));
      addS(mergeGeos(brass), caseMats[1], g);
      addS(mergeGeos([box(0.404, 0.01, 0.094, 0, 0.215, 0), box(0.404, 0.012, 0.094, 0, 0.004, 0), box(0.404, 0.012, 0.094, 0, 0.286, 0)]), caseMats[2], g);
      addS(mergeGeos([box(0.05, 0.075, 0.004, 0.06, 0.25, 0.05)]), caseMats[3], g);
      g.visible = false;
      parent.add(g);
      return g;
    };
    caseDown = briefcase(group, "kit-fixer-case");
    caseDown.position.set(0.3, 0, 0.16);
    caseDown.rotation.set(0, -0.55, -0.08);
    caseUp = briefcase(chest, "kit-fixer-case-carried");
    caseUp.rotation.set(0, -0.35, 0.04);
  }
  // The butcher's apron. It was a claret like her coat and vanished into it, then a blue-and-cream stripe that read
  // as a barcode under the red key on the pick (plan item 247). Now heavy saddle leather that stands off her olive
  // coat: a grain, darker worn edges, a stitched hem, a front pocket and old dark stains, hanging in soft folds.
  {
    const W = 128;
    const H = 256;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const x = c.getContext("2d")!;
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#80502f");
    g.addColorStop(1, "#6a3e24");
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    // The grain: small lighter and darker flecks (seeded, so every build paints the same leather).
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1400; i++) {
      x.fillStyle = rnd() < 0.5 ? "rgba(40,18,8,0.18)" : "rgba(170,120,80,0.12)";
      x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1);
    }
    // Worn darker edges, then the stitched hem just inside them.
    const edge = x.createLinearGradient(0, 0, W, 0);
    edge.addColorStop(0, "rgba(30,12,4,0.55)");
    edge.addColorStop(0.1, "rgba(30,12,4,0)");
    edge.addColorStop(0.9, "rgba(30,12,4,0)");
    edge.addColorStop(1, "rgba(30,12,4,0.55)");
    x.fillStyle = edge;
    x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(30,12,4,0.5)";
    x.fillRect(0, H - 8, W, 8);
    x.strokeStyle = "rgba(214,178,120,0.85)";
    x.lineWidth = 1.5;
    x.setLineDash([4, 3]);
    x.beginPath();
    x.moveTo(6, 0);
    x.lineTo(6, H - 7);
    x.lineTo(W - 6, H - 7);
    x.lineTo(W - 6, 0);
    x.stroke();
    // The pocket across her middle, with its own stitching.
    x.fillStyle = "rgba(30,12,4,0.25)";
    x.fillRect(36, 120, 56, 44);
    x.strokeRect(38, 122, 52, 40);
    x.setLineDash([]);
    // Old stains: dark, soaked in, heavier toward the hem.
    for (let i = 0; i < 9; i++) {
      const sx = 16 + rnd() * (W - 32);
      const sy = 90 + rnd() * (H - 110);
      const r = 4 + rnd() * 10;
      const st = x.createRadialGradient(sx, sy, 0, sx, sy, r);
      st.addColorStop(0, "rgba(48,8,6,0.55)");
      st.addColorStop(1, "rgba(48,8,6,0)");
      x.fillStyle = st;
      x.beginPath();
      x.ellipse(sx, sy, r, r * (1 + rnd()), 0, 0, Math.PI * 2);
      x.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    // Plan item 112's apron, now its own mesh: mergeGeos drops UVs, and the leather needs them.
    const apron = new THREE.CylinderGeometry(0.19, 0.252, 0.8, seg(20), 8, true, -0.62, 1.24);
    {
      // Soft folds that deepen toward the hem (the leather is stiff at the bib, swings below the belt).
      const p = apron.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i);
        const py = p.getY(i);
        const pz = p.getZ(i);
        const t = Math.max(0, (0.1 - py) / 0.5);
        const phi = Math.atan2(px, pz);
        const f = 1 + 0.035 * t * Math.sin(phi * 9 + 0.6);
        p.setXYZ(i, px * f, py, pz * f);
      }
      apron.computeVertexNormals();
    }
    apron.scale(1, 1, 0.74);
    apron.translate(0, -0.03, 0);
    const am = kitMat(new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.52, metalness: 0.02, side: THREE.DoubleSide }));
    addS(apron, am, kits.get("butcher")!);
  }

  const GHOST_GRAB = V(0.22, 0.36, -0.1);
  // Plan item 300: a low carry, her hand at the hip on the fore-end, so the rifle hangs muzzle-down by her leg (stood
  // upright at her shoulder it crossed the HOLLOWELL sign and the frame's top on the pick).
  // Plan item 422: drawn in to her thigh (x 0.4 -> 0.33), so the rifle hangs against the coat in her hand, not
  // beside her in the air.
  const GHOST_HOLD = V(0.33, -0.2, 0.17);
  // Plan item 449: her left hand on the rifle's sling where it crosses her chest (in the chest frame).
  // Plan item 859: that target stood 14 cm proud of the coat (the sling lies at z 0.12 there), so her hand hung open in
  // the air over the scarf. Now it closes (`handGripGeo`) on the sling between the scarf's two tails, the wrist turned
  // further (roll -0.9 -> -1.2) so the fingers hook it from above: the curl's middle within 1 cm of the webbing
  // (figurePose().strap; scripts/ns-859-try.mjs tries targets).
  const GHOST_SLING = V(0.12, 0.02, 0.134);
  const GHOST_SLING_ROLL = -1.2;
  // Plan item 449: out from her hip (x 0.26 -> 0.29, z 0.19 -> 0.21): the shotgun's stock sat 2.4 cm inside the coat.
  const BUTCHER_HOLD = V(0.29, 0.04, 0.21);
  // Plan item 449: the shoulder carry: her hand on the grip before her left breast, the barrel back past her shoulder
  // (port arms; at x 0.34 her hand held it beside her at arm's length and it read as hanging at her side).
  const BUTCHER_SHOULDER = V(0.16, 0.1, 0.22);
  const SHOT_SHOULDER_DIR = V(0.22, 0.68, -0.7);
  const SHOT_SHOULDER_TOP = V(0, 0.6, 0.8);
  let shotK = 0;
  const BUTCHER_SHOULDER_K: number = 1;
  // Plan item 449: the Gunslinger's hand over the holstered grip (offsets from the grip point, chest frame), on it to
  // draw, and the drawn revolver's hold at her hip (plan item 422's).
  const GS_HOVER = V(0.012, 0.06, 0.035);
  const GS_GRAB = V(0.004, 0.035, 0.012);
  const GS_SHOW = V(0.24, -0.24, 0.14);
  const gsHover = new THREE.Vector3();
  const chestInv = new THREE.Matrix4();
  let revSpin = 0;
  const spinQ = new THREE.Quaternion();
  const shotDir = new THREE.Vector3();
  const shotTop = new THREE.Vector3();
  const palmRest = wristL.clone().addScaledVector(V(0, -1, 0.15).normalize(), 0.04);
  const pBasis = new THREE.Matrix4();
  const pX = new THREE.Vector3();
  const pY = new THREE.Vector3();
  const pZ = new THREE.Vector3();
  const shellFrom = new THREE.Vector3();
  const shellV = new THREE.Vector3();
  let shellLive = false;
  const stand = (o: THREE.Object3D, dir: THREE.Vector3, top: THREE.Vector3) => {
    o.position.copy(palmRest).applyMatrix4(foreL.matrix);
    pY.copy(dir).normalize();
    pZ.copy(top).addScaledVector(pY, -top.dot(pY)).normalize();
    pX.crossVectors(pY, pZ);
    o.quaternion.setFromRotationMatrix(pBasis.makeBasis(pX, pY, pZ));
  };
  // Plan item 247: leaned a little further out (0.12 -> 0.2) so the scope clears her face box, not only her cheek.
  const RIFLE_DIR = V(-0.14, -1, 0.14);
  // Plan item 422: each side gun's muzzle direction and its top, in the chest frame (+x her left, +z ahead of her).
  // The revolver hangs drawn at her hip, muzzle down and out; the smart SMG stands raised by her shoulder into the
  // rig's light, its magazine to the lens; the launcher hangs at her side, muzzle down, its profile to the lens.
  const SIDE_DIR: Record<"revolver" | "smg" | "launcher", [THREE.Vector3, THREE.Vector3]> = {
    revolver: [V(0.3, -0.8, 0.52), V(0, 0.6, 0.8)],
    smg: [V(0.2, 1, 0.1), V(-0.2, 0, -1)],
    launcher: [V(-0.16, -1, 0.2), V(1, 0, 0.1)],
  };
  const RIFLE_TOP = V(-1, 0, 0.35);
  // Plan item 948: the pistol finisher's aim (muzzle along her outstretched arm, a little down at him; its top up).
  const TD_AIM: [THREE.Vector3, THREE.Vector3] = [V(-0.1, -0.12, 1), V(0, 1, 0.12)];
  let tdAim: [THREE.Vector3, THREE.Vector3] | null = null;
  const SHOT_DIR = V(0.38, 0.88, 0.28);
  const SHOT_TOP = V(0.2, 0.1, -1);
  let propNow: HeldProp | null = null;
  const droneAt = new THREE.Vector3();
  function poseProps(inHand: HeldProp | null, glintK: number, rackK: number, shellT: number): void {
    propNow = inHand;
    for (const [k, g] of sideGuns) {
      g.visible = inHand === k;
      if (g.visible) stand(g, (tdAim ?? SIDE_DIR[k])[0], (tdAim ?? SIDE_DIR[k])[1]);
    }
    // Plan item 449: one revolver: the holster's is empty while it is drawn; drawn, it spins on her finger (about
    // the axis through the trigger guard, the gun's side).
    if (holsterRev) holsterRev.visible = inHand !== "revolver";
    if (inHand === "revolver" && revSpin) {
      const g = sideGuns.get("revolver")!;
      g.quaternion.premultiply(spinQ.setFromAxisAngle(pX, revSpin));
    }
    rifle.visible = inHand === "rifle";
    backRifle.visible = inHand !== "rifle";
    shotgun.visible = inHand === "shotgun";
    hipGun.visible = inHand !== "shotgun";
    // Plan item 449: one long silhouette in her hands: while she holds the rifle or the shotgun the furled umbrella
    // is set aside (she held both, two long black rods at once, on the class pick).
    if (inside || wearing === "ghost") furled.visible = inHand !== "rifle" && inHand !== "shotgun";
    if (inHand === "rifle") {
      stand(rifle, RIFLE_DIR, RIFLE_TOP);
      glintSprite.scale.setScalar(0.001 + 0.07 * glintK);
      glintSprite.visible = glintK > 0.01;
    }
    if (inHand === "shotgun") {
      stand(shotgun, shotDir.copy(SHOT_DIR).lerp(SHOT_SHOULDER_DIR, shotK), shotTop.copy(SHOT_TOP).lerp(SHOT_SHOULDER_TOP, shotK));
      // the rack draws the pump back toward the receiver (the model's +z)
      forend.position.z = forendZ + 0.075 * rackK;
      if (shellT >= 0) {
        // Thrown from the port out past her left side, under gravity, tumbling; gone below her knees.
        if (!shellLive) {
          shellLive = true;
          shellFrom.set(0.02, 0.05, 0).applyQuaternion(shotgun.quaternion).add(shotgun.position);
          shellV.set(0.9, 1.3, 0.5);
        }
        shell.position.copy(shellFrom).addScaledVector(shellV, shellT);
        shell.position.y -= 4.9 * shellT * shellT;
        shell.rotation.set(shellT * 19, 0, shellT * 13);
        shell.visible = shell.position.y > -0.8;
      } else {
        shell.visible = false;
        shellLive = false;
      }
    } else {
      shell.visible = false;
      shellLive = false;
    }
  }

  let wearing: string | null = null;
  // Plan item 278: the Ghost walks in with the umbrella furled (her rifle stands where the canopy was, and the
  // hood keeps the rain off), so her silhouette loses the canopy the other four keep. Indoors furls it for all.
  let inside = false;
  const furl = () => {
    const f = inside || wearing === "ghost";
    umb.visible = !f;
    furled.visible = f;
    dropLines.visible = !f;
  };

  // Plan item 247: merge the static parts per bone and material (see addS).
  {
    const groups = new Map<string, THREE.Mesh[]>();
    for (const m of statics) {
      const k = `${m.parent!.uuid}|${(m.material as THREE.Material).uuid}`;
      const list = groups.get(k);
      if (list) list.push(m);
      else groups.set(k, [m]);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const mat = list[0]!.material as THREE.MeshStandardMaterial;
      const names = list.map((m) => Object.keys(m.geometry.attributes));
      const common = names[0]!.filter((a) => names.every((n) => n.includes(a)));
      if (!common.includes("normal") || (mat.map && !common.includes("uv"))) continue;
      const indexed = list.every((m) => m.geometry.index);
      const geos = list.map((m) => {
        const g = indexed ? m.geometry.clone() : m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const a of Object.keys(g.attributes)) if (!common.includes(a)) g.deleteAttribute(a);
        g.morphAttributes = {};
        return g;
      });
      const merged = mergeGeometries(geos);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      const parent = list[0]!.parent!;
      // (Their geometries are left to the collector: a part's geometry may be shared with a mesh outside the merge.)
      for (const m of list) m.removeFromParent();
      const one = new THREE.Mesh(merged, mat);
      one.name = list.find((m) => m.name)?.name ?? "";
      one.castShadow = true;
      one.receiveShadow = true;
      parent.add(one);
    }
  }

  // Plan item 254: the ink line on her biggest body parts (coat, sleeves, hair, head, legs, boots and gloves), not
  // her kit or the umbrella's open canopy (a hull of an open shell blacks its underside). One shared material; the
  // hulls are on the no-reflect layer (the mirror's street doesn't need them) and cast no shadow.
  const inkU = { uInk: { value: new THREE.Vector2(0.002, 0.003) }, uInkColor: { value: new THREE.Color(0x07050a) } };
  const inkMat = new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: INK_VERT, fragmentShader: INK_FRAG, side: THREE.BackSide });
  mats.push(inkMat);
  // Plan item 319 slice 102: skin takes a warm sepia line, finer than the coat's (an illustration's coloured line
  // on a face): the near-black hull drew her far jaw over her neck as a hard dark crease (critique: 'a crease into
  // the neck'). Same hull, same draw count.
  const inkSkinU = { uInk: { value: new THREE.Vector2() }, uInkColor: { value: new THREE.Color(INK_SKIN) } };
  const inkSkinMat = new THREE.ShaderMaterial({ uniforms: inkSkinU, vertexShader: INK_VERT, fragmentShader: INK_FRAG, side: THREE.BackSide });
  mats.push(inkSkinMat);
  const bodyMats = new Set<THREE.Material>([coatMat, skirtMat, sleeveMat, blackMat, gloveMat, hairMat, skinMat, tightsMat, faceMat]);
  const inked: THREE.Mesh[] = [];
  {
    const cands: Array<{ m: THREE.Mesh; n: number }> = [];
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !bodyMats.has(m.material as THREE.Material)) return;
      for (let p: THREE.Object3D | null = m.parent; p && p !== group; p = p.parent) if (p.name.startsWith("kit-")) return;
      if (!m.geometry.attributes.normal) return;
      cands.push({ m, n: m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position!.count });
    });
    cands.sort((a, b) => b.n - a.n);
    const setInk = (r: THREE.WebGLRenderer) => {
      const el = r.domElement;
      const w = el.clientWidth || el.width;
      const h = el.clientHeight || el.height;
      const px = INK_PX * THREE.MathUtils.clamp(h / 900, 0.7, 1.6);
      inkU.uInk.value.set((2 * px) / w, (2 * px) / h);
      inkSkinU.uInk.value.copy(inkU.uInk.value).multiplyScalar(INK_SKIN_W);
    };
    for (const { m } of cands.slice(0, INK_MAX)) {
      inkNormals(m.geometry);
      if (m === handMesh && handPoseGeo) inkNormals(handPoseGeo);
      if (m === handMesh && handGripGeo) inkNormals(handGripGeo);
      const skin = m.material === skinMat || m.material === faceMat;
      const hull = new THREE.Mesh(m.geometry, skin ? inkSkinMat : inkMat);
      hull.name = "ink";
      hull.castShadow = false;
      hull.receiveShadow = false;
      hull.layers.set(LAYER_NO_REFLECT);
      hull.renderOrder = -1;
      hull.onBeforeRender = setInk;
      m.add(hull);
      inked.push(m);
    }
  }

  toneCoat(null);
  return {
    inkParts: inked.length,
    group,
    head,
    ember,
    umbrellaTop,
    get wearing() {
      return wearing;
    },
    get expressionNow() {
      return faceExpr;
    },
    blinkMap: blinkTex,
    get idle() {
      return { ...idleNow };
    },
    get gaze() {
      return gazeWant ?? 0;
    },
    glance() {
      glancePending = true;
    },
    look(v, instant) {
      gazeWant = v === null ? null : THREE.MathUtils.clamp(v, -1, 1);
      if (instant) {
        gazeNow = gazeWant ?? 0;
        gazeW = gazeWant === null ? 0 : 1;
      }
    },
    expression(e, keepBlink) {
      if (e === faceExpr) return;
      faceExpr = e;
      const shut = faceMat.map === blinkTex;
      faceTex = faceMap(e);
      if (!shut) faceMat.map = faceTex;
      // The blink's frame shows only shut lids; the title's turn keeps it (a brow off for 130 ms doesn't show).
      if (!keepBlink) {
        paintFace(e, true);
        blinkTex.needsUpdate = true;
      }
    },
    faceMaps() {
      return [...(["smirk", "determined"] as const).map(faceMap), blinkTex];
    },
    kit(cls) {
      wearing = cls && kits.has(cls) ? cls : null;
      for (const [k, g] of kits) g.visible = k === wearing;
      for (const [k, g] of kitExtras) g.visible = k.split("-")[0] === wearing;
      leafClip.visible = wearing !== "ghost" && wearing !== "gunslinger"; // under the hood, under the hat
      // Plan item 319: the hood up holds the face-framing locks in; on the far side of her three-quarter face a
      // curtain lay over her outer eye as a dark glossy blob, the rim light catching it.
      lockGeo?.setDrawRange(0, wearing === "ghost" ? lockSheetIdx : Infinity);
      const tuck = wearing === "ghost";
      hairRimU.uHairRim.value = tuck ? 0 : 1;
      hairRimU.uHairHood.value = tuck ? 1 : 0;
      if (hairGeo && hairRestOpen && hairRestTuck) {
        hairRest = tuck ? hairRestTuck : hairRestOpen;
        (hairGeo.attributes.position!.array as Float32Array).set(hairRest);
        hairGeo.attributes.position!.needsUpdate = true;
        hairGeo.computeVertexNormals();
      }
      if (lockGeo && lockRestOpen && lockRestTuck) {
        lockRest = tuck ? lockRestTuck : lockRestOpen;
        (lockGeo.attributes.position!.array as Float32Array).set(lockRest);
        lockGeo.attributes.position!.needsUpdate = true;
        lockGeo.computeVertexNormals();
      }
      if (caseDown && caseUp) {
        caseDown.visible = wearing === "fixer" && !carrying;
        caseUp.visible = wearing === "fixer" && carrying;
      }
      furl();
    },
    showAllKits(on) {
      for (const [k, g] of kits) g.visible = on || k === wearing;
      for (const [k, g] of kitExtras) g.visible = on || k.split("-")[0] === wearing;
      if (caseDown && caseUp) {
        caseDown.visible = on || (wearing === "fixer" && !carrying);
        caseUp.visible = on || (wearing === "fixer" && carrying);
      }
      rifle.visible = shotgun.visible = shell.visible = glintSprite.visible = on;
    },
    update,
    triangles: Math.round(tris),
    setRim(viewDir) {
      rimU.uRimDir.value.copy(viewDir).normalize();
    },
    stance(kind, instant) {
      if (kind !== stanceWant) {
        blendClock = 0;
        readyT0 = null;
        readyWant = false;
      }
      stanceWant = kind;
      if (instant) {
        stanceNow = kind;
        stanceW = kind ? 1 : 0;
        blendS = 0;
      }
    },
    get poseState() {
      const r = (v: number) => Math.round(v * 1000) / 1000;
      // Plan item 422: what her hand holds, the gap (m) from her palm to the nearest point of that gun's mesh, and her
      // joints (arm, chest, pelvis, head) rounded, so a check can tell the five poses apart.
      const held = propNow === "rifle" ? rifle : propNow === "shotgun" ? shotgun : propNow ? sideGuns.get(propNow) ?? null : null;
      let gap: number | null = null;
      if (held) {
        held.updateWorldMatrix(true, true);
        const palm = held.getWorldPosition(new THREE.Vector3());
        const v = new THREE.Vector3();
        let best = Infinity;
        held.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const pos = m.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < pos.count; i++) best = Math.min(best, v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).distanceTo(palm));
        });
        gap = r(best);
      }
      // Plan item 859: with the Ghost's kit on, the gap (m) from the middle of her hand's curl to the sling's nearest vertex.
      let strap: number | null = null;
      const kit = kits.get("ghost");
      const sling = kit?.visible ? (kit.children[0] as THREE.Mesh | undefined) : undefined;
      if (sling?.isMesh) {
        group.updateMatrixWorld(true);
        const at = foreL.localToWorld(gripPt.clone());
        const v = new THREE.Vector3();
        const pos = sling.geometry.attributes.position as THREE.BufferAttribute;
        let best = Infinity;
        for (let i = 0; i < pos.count; i++) best = Math.min(best, v.fromBufferAttribute(pos, i).applyMatrix4(sling.matrixWorld).distanceTo(at));
        strap = r(best);
      }
      // Plan item 859: with the Gunslinger's kit on, the gap (m) from her hand to the holstered revolver it hovers over.
      let holster: number | null = null;
      const gs = kits.get("gunslinger");
      if (gs?.visible) {
        let rev: THREE.Object3D | null = null;
        gs.traverse((o) => {
          if (o.name === "kit-gunslinger-revolver") rev = o;
        });
        if (rev) {
          group.updateMatrixWorld(true);
          const at = foreL.localToWorld(gripPt.clone());
          const v = new THREE.Vector3();
          let best = Infinity;
          (rev as THREE.Object3D).traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh || !o.visible) return;
            const pos = m.geometry.attributes.position as THREE.BufferAttribute;
            for (let i = 0; i < pos.count; i++) best = Math.min(best, v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).distanceTo(at));
          });
          if (best < Infinity) holster = r(best);
        }
      }
      const q = (n: number) => Math.round(n * 100) / 100;
      const joints = [...upperL.matrix.elements, ...foreL.matrix.elements, chest.rotation.x, chest.rotation.y, chest.rotation.z, pelvis.rotation.y, pelvis.rotation.z, headPivot.rotation.x, headPivot.rotation.y, headPivot.rotation.z].map(q).join(",");
      return { kind: stanceNow, w: stanceW, blendS, hand: [r(handNow.x), r(handNow.y), r(handNow.z)] as [number, number, number], prop: propNow, gap, strap, holster, joints, ready: r(readyK), drone: drone.visible };
    },
    ready(yaw = 0) {
      readyWant = true;
      readyYaw = THREE.MathUtils.clamp(yaw, -0.6, 0.6);
    },
    play(kind, u, seconds) {
      clip = { kind, t0: null, held: u, dur: seconds ?? CLIP_S, u: u ?? 0 };
    },
    weaponInCoat() {
      group.updateMatrixWorld(true);
      const guns: THREE.Object3D[] = [rifle, shotgun, hipGun, backRifle, ...sideGuns.values()];
      kits.get("gunslinger")?.traverse((o) => o.name === "kit-gunslinger-revolver" && guns.push(o));
      const r = coatDepth(guns, 120);
      return { depth: r.depth, gun: r.name, at: r.at };
    },
    hairInCoat() {
      // Under the Ghost's hood the hair is tucked inside the cowl by design (`tuckHair`): nothing of it shows.
      if (hairRest !== hairRestOpen) return { depth: 0, count: 0, verts: 0, at: null };
      group.updateMatrixWorld(true);
      // Plan item 727: the long hair sheet and its locks; the collar opening is skipped (above the shoulder's
      // round and inside the collar base's radius the hair is tucked in by design).
      const hair: THREE.Object3D[] = [];
      headPivot.traverse((o) => (o.name === "cath-hair-sheet" || o.name === "cath-hair-locks") && hair.push(o));
      const r = coatDepth(hair, 1e9, (l, rad) => l.y > 0.47 && rad < 0.115, 0.004);
      return { depth: r.depth, count: r.count, verts: r.verts, at: r.at };
    },
    hairLockLift() {
      const res = { verts: 0, flat: 0, median: 0 };
      if (!hairGeo || !lockGeo || !lockAt || hairRest !== hairRestOpen) return res;
      const ha = hairGeo.attributes.position!.array as Float32Array;
      const la = lockGeo.attributes.position!.array as Float32Array;
      const W = hairCols + 1;
      const lifts: number[] = [];
      for (let i = 0; i < sheetLockVerts; i++) {
        const c = Math.min(hairCols - 1e-4, Math.max(0, lockAt[i * 2]!));
        const r = Math.min(hairRows - 1e-4, Math.max(0, lockAt[i * 2 + 1]!));
        // Below the cap: the upper rows sit under it, not over the coat.
        if (r < hairRows * 0.3) continue;
        const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0;
        const a00 = (r0 * W + c0) * 3, a01 = a00 + 3, a10 = a00 + W * 3, a11 = a10 + 3;
        const sx = (ha[a00]! * (1 - fc) + ha[a01]! * fc) * (1 - fr) + (ha[a10]! * (1 - fc) + ha[a11]! * fc) * fr;
        const sz = (ha[a00 + 2]! * (1 - fc) + ha[a01 + 2]! * fc) * (1 - fr) + (ha[a10 + 2]! * (1 - fc) + ha[a11 + 2]! * fc) * fr;
        // Out from the sheet's axis (it is laid round x 0, z -0.02, at 0.86 depth).
        const ox = sx, oz = (sz + 0.02) / 0.86;
        const n = Math.hypot(ox, oz) || 1;
        lifts.push(((la[i * 3]! - sx) * ox + ((la[i * 3 + 2]! - sz) / 0.86) * oz) / n);
      }
      lifts.sort((a, b) => a - b);
      res.verts = lifts.length;
      res.flat = lifts.length ? lifts.filter((v) => v < 0.001).length / lifts.length : 0;
      res.median = lifts[Math.floor(lifts.length / 2)] ?? 0;
      return res;
    },
    hairOutsideHood() {
      // Plan item 790: every hair vertex the Ghost's hood-up kit draws (the sheet, and the locks up to the draw range)
      // must sit inside the hood's ellipsoid or the cowl below it, in the head's own frame (hood and hair both ride
      // `headPivot`). The face opening (in front of the hood's cut, and the cowl's V under the chin) is allowed. The
      // hood's folds and the cowl's folds only push outward, so the smooth shapes are the conservative volume.
      const out = { depth: 0, count: 0, verts: 0, at: null as number[] | null };
      if (wearing !== "ghost") return out;
      const cowlR: Array<[number, number]> = [[0.098, -0.07], [0.104, -0.105], [0.118, -0.145], [0.14, -0.185], [0.16, -0.22], [0.17, -0.245]];
      const RC = (y: number): number => {
        if (y > cowlR[0]![1]) return 0;
        for (let i = 1; i < cowlR.length; i++) {
          const [r1, y1] = cowlR[i]!;
          const [r0, y0] = cowlR[i - 1]!;
          if (y >= y1) return (r0 + ((r1 - r0) * (y0 - y)) / (y0 - y1)) * (1 - 0.095 * (0.25 + (cowlR[0]![1] - y) / 0.175));
        }
        return -1; // below the cowl's hem
      };
      const miss = (x: number, y: number, z: number): number => {
        // The hood: its sphere (radii 0.112, 0.13, 0.118 about (0, 0.012, -0.01)), the crown drawn in by `hoodCrown`.
        const u = Math.max(0, (y - 0.012) / 0.13);
        const k = 1 - 0.06 * u;
        const ex = x / (0.112 * k);
        const ey = (y - 0.012) / (0.13 * (1 - 0.075 * u));
        const ez = (z + 0.01) / (0.118 * k);
        const e = Math.hypot(ex, ey, ez);
        const face = Math.abs(Math.atan2(x, z + 0.01)) < Math.PI / 2 - 0.62 && y > -0.1;
        if (e <= 1 || face) return 0;
        let d = (e - 1) * 0.115;
        const rc = RC(y);
        if (rc !== 0) {
          const r = Math.hypot(x, z + 0.025);
          const v = Math.abs(Math.atan2(x, z + 0.025)) < 0.62;
          d = rc < 0 ? Math.min(d, -0.245 - y) : v ? 0 : Math.min(d, Math.max(0, r - rc));
        }
        return d;
      };
      const seen = new Set<number>();
      for (const name of ["cath-hair-sheet", "cath-hair-locks"]) {
        const m = headPivot.getObjectByName(name) as THREE.Mesh | undefined;
        if (!m) continue;
        const g = m.geometry;
        const pos = g.attributes.position as THREE.BufferAttribute;
        const idx = g.index!;
        const end = Math.min(idx.count, g.drawRange.start + g.drawRange.count);
        seen.clear();
        for (let i = g.drawRange.start; i < end; i++) seen.add(idx.getX(i));
        for (const vi of seen) {
          out.verts++;
          const d = miss(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
          if (d > 0.003) out.count++;
          if (d > out.depth) {
            out.depth = d;
            out.at = [pos.getX(vi), pos.getY(vi), pos.getZ(vi)].map((n) => Math.round(n * 1000) / 1000);
          }
        }
      }
      out.depth = Math.round(out.depth * 1000) / 1000;
      return out;
    },
    get clipState() {
      return clip ? { kind: clip.kind, u: clip.u, prop: propNow } : null;
    },
    propWorld(out) {
      const g = propNow === "rifle" ? rifle : propNow === "shotgun" ? shotgun : propNow ? sideGuns.get(propNow) : undefined;
      if (!g || !g.visible) return false;
      g.getWorldPosition(out);
      return true;
    },
    tint(c, w, keyGain = 1) {
      rimU.uRimA.value.copy(rimA0).lerp(tmpC.copy(c).multiplyScalar(0.75), w);
      // The class's own key lights her face in the wardrobe: the face key steps back so it keeps its modelling.
      rimU.uKey.value.copy(key0).multiplyScalar((1 - 0.55 * w) * keyGain);
      // Plan item 427: the title's coat key (item 363's warm fill on the wool) steps back too: in the pick it lifted
      // the Ghost's black trench to a flat pale grey (coat luma 111 against 35 without it) and drowned the class's
      // own key; at 0.15 the trench reads black with its folds, its cloth and the class's coloured rim.
      // (The pick tints at w 0.6, more in the kit-on flash.)
      rimU.uCoatKey.value = COAT_KEY_TITLE - (COAT_KEY_TITLE - 0.15) * Math.min(1, w / 0.6);
    },
    coat(c) {
      toneCoat(c ?? null);
    },
    coatMats,
    indoors(on) {
      inside = on;
      furl();
    },
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      handRestGeo?.dispose(); // whichever hand geometry is off the mesh now
      handPoseGeo?.dispose();
      handGripGeo?.dispose();
      for (const m of mats) m.dispose();
      for (const m of kitMats) m.dispose();
      smokeTex.dispose();
      glintTex.dispose();
      strands.dispose();
      for (const t of faceTexes.values()) t.dispose();
      blinkTex.dispose();
      group.removeFromParent();
    },
  };
}
