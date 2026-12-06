// Plan item 57: the people on the street. One instanced kit (crowd.ts's standing figure: coat, skin, the dark parts,
// hair or a hat, an umbrella; plus a bicycle and a courier's box) drawn from sim/streetlife.ts's agents. They walk
// their paths, stand at their stalls and doorways, crouch at a shot, run for the exits and come back a minute after
// the fight. On high and ultra their coats and umbrellas show in the wet road's mirror; the phone tier skips that.
// About ten draw calls for the whole street, whatever the count.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { COAT_CUTS, HAIRS, LIMBS, SKINS, UMBRELLAS, farCoat, farHead, limbParts, nearParts, umbrellaParts, type CoatCut } from "./crowd";
import { LAYER_NO_REFLECT } from "./reflection";
import { RIM_DRIPS, addStreetWet, type WetPerson } from "./streetwet";
import { dressStreet, hearShot, initialState, stepStreet, streetLife, streetLook, visible, type AgentState, type StreetPlan, type StreetTier } from "../sim/streetlife";

/** Wet wool in colours that read under neon: camel, olive, oxblood, cobalt, mustard, teal, charcoal, violet, bottle
 * green, navy. Plan item 745: deeper and more saturated than before (the sodium light warms them all toward beige).
 * Plan item 891: plum and rust became violet and bottle green: under the sodium lamps (about 1, 0.78, 0.5) plum, rust
 * and oxblood all lit to within 15 degrees of red, so a stall's group read as one pink-red coat repeated. */
export const STREET_COATS = ["#8a6238", "#4e5a26", "#6e1c22", "#2a4c8a", "#a87a1a", "#1e6058", "#34343c", "#4a3a96", "#2f7a3e", "#1c2c58"];

/** Plan item 768: the spread of a coat's value about its swatch (low, high multipliers). */
export const COAT_VALUE: [number, number] = [0.72, 1.18];

/** Plan item 745: a coat's light: the people's volume light, but half the rim and less wet sheen. The rim (lamp
 * colour, added over any albedo) and the white sheen were what washed every coat to the same pale beige. */
export const COAT_LIGHT = { rim: 0.7, wet: 0.3 };

/** Plan item 745: canopies in colour, so the umbrellas stop reading as one beige dome repeated: two blacks, then
 * oxblood, bottle green, navy, mustard, brick red, slate and plum. */
const STREET_UMBRELLAS = [...UMBRELLAS.slice(0, 2), "#b01e2c", "#1f7a55", "#2a4aa0", "#d4a020", "#c2402a", "#4a7a8a", "#7a2a8a"];

/** An umbrella canopy's light: half the people's volume light (world.ts PEOPLE_LIGHT: volume 2.9, rim 1.35), little
 * wet sheen and no rim: seen from below, a canopy is all grazing angle, so the rim lit all of it in the lamp's colour. */
export const UMBRELLA_LIGHT = { volume: 1.4, wet: 0.15, rim: 0 };

/** Plan item 777: within this many metres of the lens a passer-by is drawn as the near figure (crowd.ts nearParts). */
export const NEAR_M = 15;
/** At most this many near figures at once (the nearest win); the rest keep the far figure. Release gate 2026-11-30: 14 on
 *  desktop took firefight-12 to 723k triangles against its 650k budget (zero-scaled instances still count), so 4 there too. */
export const NEAR_MAX = { phone: 4, other: 4 };

/** Plan item 777: what a near walker carries in the hand: nothing, a tote, a fish, a lantern. Not vendors, riders or
 * anyone under an umbrella (that hand holds the shaft). */
export function carried(a: { role: string; umbrella: boolean; seed: number }): "none" | "bag" | "fish" | "lantern" {
  if (a.umbrella || a.role === "vendor" || a.role === "cyclist" || a.role === "courier") return "none";
  const k = hash(a.seed * 8.3 + 1.7);
  return k < 0.4 ? "bag" : k < 0.58 ? "fish" : k < 0.72 ? "lantern" : "none";
}

/** Plan item 796: a far figure's coat cut. Vendors keep the long coat (their apron is cut to it); the phone draws two cuts. */
export function coatCut(a: { role: string; seed: number }, lo = false): CoatCut {
  if (a.role === "vendor") return "long";
  const k = hash(a.seed * 3.9 + 0.7);
  if (lo) return k < 0.55 ? "long" : "jacket";
  return k < 0.42 ? "long" : k < 0.74 ? "jacket" : "cape";
}

/** Plan item 796: swing (radians, + forward) of the left leg, right leg, left arm and right arm at gait phase `ph`. */
export function limbAngles(o: { moving: boolean; running: boolean; rider: boolean; umbrella: boolean; ph: number; t: number; seed: number; smoke?: number }): [number, number, number, number] {
  let legL = 0;
  let legR = 0;
  let armL = 0;
  let armR = 0;
  if (o.rider) {
    // Pedalling: the thighs forward, each leg a half turn behind the other; hands forward on the bars.
    legL = 0.75 + Math.sin(o.ph) * 0.35;
    legR = 0.75 - Math.sin(o.ph) * 0.35;
    armL = armR = 0.95;
  } else if (o.moving) {
    const a = o.running ? 0.7 : 0.38;
    legL = Math.sin(o.ph) * a;
    legR = -legL;
    // Arms swing against the legs, a little less.
    armL = -legL * 0.75;
    armR = legL * 0.75;
  } else {
    // Standing: weight on one leg, the arms barely moving with the breath.
    const b = Math.sin(o.t * 0.9 + o.seed * 11) * 0.04;
    legL = 0.05;
    legR = -0.04;
    armL = 0.06 + b;
    armR = 0.06 - b;
  }
  // The umbrella's hand holds the shaft at the chest whatever the gait.
  if (o.umbrella) armR = 0.75;
  // Plan item 809: a smoker's hand comes up to the mouth (folded in: see SMOKE_ARM).
  else if (o.smoke) armR += (SMOKE_ARM.swing - armR) * o.smoke;
  return [legL, legR, armL, armR];
}

/**
 * Plan item 809: standers who chat. Each calm stander (not a vendor) whose nearest calm stander is within `reach`
 * metres, and who is that one's nearest too, turns to face them: a pair talking. Returns, per index, the yaw that
 * faces the partner (the body's +x looks along it) and the partner's index, or null. Pure: tests/cathode-streetlife.test.ts.
 */
export function chatYaws(pts: ReadonlyArray<{ x: number; z: number; standing: boolean } | null>, reach = 2.4): Array<{ yaw: number; with: number } | null> {
  const near = pts.map((p, i) => {
    if (!p?.standing) return -1;
    let best = -1;
    let bd = reach * reach;
    pts.forEach((q, j) => {
      if (j === i || !q?.standing) return;
      const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (d < bd) {
        bd = d;
        best = j;
      }
    });
    return best;
  });
  return pts.map((p, i) => {
    const j = near[i]!;
    if (!p || j < 0 || near[j] !== i) return null;
    const q = pts[j]!;
    return { yaw: Math.atan2(-(q.z - p.z), q.x - p.x), with: j };
  });
}

/** Plan item 809: a smoker's raised right arm: its swing, how short it folds (the limb is straight) and how far in. */
export const SMOKE_ARM = { swing: 2.05, len: 0.3, tilt: 0.55 } as const;

/**
 * Plan item 809: a standing smoker (sheltering or shopping, no umbrella; about two in five) brings the cigarette up
 * for a drag about every 7 s: 0 at rest, 1 at the lips. Null for anyone who doesn't smoke.
 */
export function smokeLift(a: { role: string; umbrella: boolean; seed: number }, t: number): number | null {
  if (a.umbrella || (a.role !== "shelter" && a.role !== "shopper") || hash(a.seed * 4.4 + 2.2) >= 0.4) return null;
  const T = 6 + hash(a.seed * 2.9) * 3;
  const u = (((t + a.seed * 17) % T) + T) % T;
  // Up over 0.5 s, held 1.2 s, down over 0.6 s.
  if (u < 0.5) return u / 0.5;
  if (u < 1.7) return 1;
  if (u < 2.3) return 1 - (u - 1.7) / 0.6;
  return 0;
}

/** A hood up: a shell round the back and top of the head, open at the face (+x), and its fall onto the collar. */
function hoodParts(lo = false): THREE.BufferGeometry[] {
  const shell = new THREE.SphereGeometry(0.135, lo ? 6 : 10, lo ? 3 : 8, Math.PI * 1.25, Math.PI * 1.5, 0, Math.PI * 0.72);
  shell.scale(1.05, 1.08, 1.0).translate(-0.01, 1.71, 0);
  const fall = new THREE.CylinderGeometry(0.13, 0.17, 0.14, lo ? 6 : 10, 1, lo);
  fall.translate(-0.03, 1.56, 0);
  return [shell, fall];
}

/** A brimmed hat: crown and brim (plan item 745); `lo` the phone's cut. */
function hatParts(lo = false): THREE.BufferGeometry[] {
  if (lo) {
    // (the phone's cut: a crown open at its foot and a brim as one disc, about 20 triangles)
    const crown = new THREE.CylinderGeometry(0.1, 0.115, 0.14, 6, 1, true).translate(0.01, 1.81, 0);
    const top = new THREE.CircleGeometry(0.1, 6).rotateX(-Math.PI / 2).translate(0.01, 1.88, 0);
    const brim = new THREE.CircleGeometry(0.22, 8).rotateX(-Math.PI / 2).translate(0.01, 1.752, 0);
    return [crown, top, brim];
  }
  return [
    new THREE.CylinderGeometry(0.1, 0.115, 0.14, 10).translate(0.01, 1.81, 0),
    new THREE.CylinderGeometry(0.22, 0.22, 0.025, 12).translate(0.01, 1.752, 0),
  ];
}

/** Plan item 809: a dock hand's knit beanie: a snug dome over the skull to the brow and a turned-up cuff. */
export function beanieParts(lo = false): THREE.BufferGeometry[] {
  const dome = new THREE.SphereGeometry(0.122, lo ? 6 : 10, lo ? 3 : 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
  dome.scale(1.0, 1.12, 0.94).translate(-0.008, 1.735, 0);
  const cuff = new THREE.CylinderGeometry(0.124, 0.126, 0.05, lo ? 6 : 10, 1, true);
  cuff.scale(1.0, 1, 0.94).translate(-0.008, 1.74, 0);
  return [dome, cuff];
}

/** Plan item 809: the shade a brim or a hood throws on the face (a dark plane over the brow and eyes). */
function browShade(): THREE.BufferGeometry[] {
  return [new THREE.PlaneGeometry(0.15, 0.055).rotateY(Math.PI / 2).translate(0.122, 1.712, 0)];
}

/** Plan item 809: what's on a far figure's head (the phone masks one mesh per person by this; the desktop draws a
 * mesh per kind). Umbrella holders, vendors and children are bare-headed. */
export type HeadWear = "hair" | "hat" | "hood" | "beanie";
export function headWear(a: Parameters<typeof streetLook>[0]): HeadWear {
  const look = streetLook(a);
  return look === "hat" || look === "hood" || look === "beanie" ? look : "hair";
}

/** Knit colours: mustard, rust, navy, charcoal, oxblood, bottle green, cream. */
export const BEANIES = ["#b8861c", "#a8482a", "#1e2c5a", "#2e2e34", "#6e1c22", "#1f5a44", "#d8cfb8"];
/** Felt for the hats: black, brown, charcoal, chocolate, slate blue and a grey trilby (no camel: under the sodium lamps it read as skin). */
export const HATS = ["#121214", "#2a2420", "#1a1c22", "#3a2a22", "#34465a", "#4a4a50"];

/** Plan item 809: a vendor is a cook (whites: a white bib apron and a cook's cap) or a fishmonger (an oilcloth apron
 * in butcher's blue, rubber green or canvas, bare-headed). */
export function vendorKind(a: { role: string; seed: number }): "cook" | "fishmonger" | null {
  if (a.role !== "vendor") return null;
  return hash(a.seed * 6.7 + 0.3) < 0.5 ? "cook" : "fishmonger";
}
export const COOK_WHITES = ["#e8e4da", "#dcd6c8"];
export const OILCLOTH = ["#3d6a8a", "#2f5a3e", "#c8b48a", "#5a2a24"];

/** A cook's cap: a short pleated toque, its band at the brow and a puffed crown. */
export function cookCap(lo = false): THREE.BufferGeometry[] {
  const band = new THREE.CylinderGeometry(0.112, 0.112, 0.07, lo ? 6 : 10, 1, true).translate(-0.005, 1.775, 0);
  const crown = new THREE.SphereGeometry(0.13, lo ? 6 : 10, lo ? 3 : 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  crown.scale(1, 0.9, 1).translate(-0.005, 1.8, 0);
  return [band, crown];
}

/** A vendor's apron: a bib on the chest, a skirt to the knee just proud of the coat's front (+x), and its tie. */
function apronParts(lo = false): THREE.BufferGeometry[] {
  if (lo) {
    // (the phone's cut: the bib and the skirt as two cards facing out, 4 triangles)
    const bib = new THREE.PlaneGeometry(0.24, 0.3).rotateY(Math.PI / 2).translate(0.215, 1.2, 0);
    const skirt = new THREE.PlaneGeometry(0.4, 0.56).rotateY(Math.PI / 2).rotateZ(-0.12).translate(0.265, 0.8, 0);
    return [bib, skirt];
  }
  const bib = new THREE.BoxGeometry(0.03, 0.3, 0.24);
  bib.translate(0.2, 1.2, 0);
  const skirt = new THREE.BoxGeometry(0.03, 0.56, 0.4);
  skirt.rotateZ(-0.12);
  skirt.translate(0.25, 0.8, 0);
  const tie = new THREE.BoxGeometry(0.32, 0.03, 0.46);
  tie.translate(0.06, 1.05, 0);
  return [bib, skirt, tie];
}

/** Plan item 809: the part codes in the phone's head mesh (0 is always drawn: the face and neck). */
const WEAR_PART = { hair: 1, hat: 2, hood: 3, beanie: 4, shade: 5, apron: 6, cap: 7 } as const;
/** aWearKind adds these for a vendor: a fishmonger's apron, or a cook's whites and cap. */
const WEAR_FISH = 10;
const WEAR_COOK = 20;

/** Folds away the head parts a person isn't wearing (zero-size, so no fragments), and colours worn headwear by aWear. */
/**
 * Plan item 809: a near figure's pose from the far rig's swings ([legL, legR, armL, armR], limbAngles): the legs and
 * upper arms swing as the far figure's do, and the forearms bend at the elbow (a little with the stride; the umbrella
 * hand up at the chest holding the shaft; a smoker's hand up to the mouth). Returns [legL, legR, armL, armR, elbowL,
 * elbowR, inR] (inR: how far the right forearm turns in across the body). Pure: tests/cathode-streetlife.test.ts.
 */
export function nearRig(sw: readonly number[], umbrella: boolean, smoke: number, startled = false): [number, number, number, number, number, number, number] {
  const [legL, legR, armL, armR] = sw as [number, number, number, number];
  const elbow = (arm: number) => 0.15 + Math.max(0, arm) * 0.5 + (startled ? 0.5 : 0);
  if (umbrella) return [legL, legR, armL, NEAR_RIG.umbrella.arm, elbow(armL), NEAR_RIG.umbrella.elbow, 1];
  const baseR = smoke > 0 ? Math.min(armR, 0.3) : armR;
  return [legL, legR, armL, baseR + (NEAR_RIG.smoke.arm - baseR) * smoke, elbow(armL), elbow(baseR) + (NEAR_RIG.smoke.elbow - elbow(baseR)) * smoke, smoke];
}

/** Plan item 809: the near figure's joints (its own frame, crowd.ts nearParts) and its held poses (radians). */
export const NEAR_RIG = {
  hip: { y: 0.64, z: 0.1 },
  shoulder: { y: 1.39, z: 0.205 },
  elbow: { x: 0.04, y: 1.1, z: 0.245 },
  umbrella: { arm: 0.2, elbow: 1.2 },
  smoke: { arm: 0.6, elbow: 2.45 },
} as const;

/** Plan item 809: swings a near figure's limbs (aLimb, crowd.ts NEAR_LIMB) by its slot's aSwing and aBend. */
function rigNear(mat: THREE.Material): void {
  const base = mat.onBeforeCompile;
  const R = NEAR_RIG;
  const f = (n: number) => n.toFixed(3);
  mat.onBeforeCompile = (shader, r) => {
    base.call(mat, shader, r);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute float aLimb;
attribute vec4 aSwing;
attribute vec4 aBend;
vec3 rigZ( vec3 p, vec2 piv, float a ) {
  float c = cos( a ), s = sin( a );
  vec2 q = p.xy - piv;
  return vec3( piv + vec2( q.x * c - q.y * s, q.x * s + q.y * c ), p.z );
}
vec3 rigLimb( vec3 p, vec3 rest, bool dir ) {
  if ( aLimb < 0.5 ) return p;
  float side = ( aLimb < 1.5 || ( aLimb > 2.5 && aLimb < 3.5 ) ) ? -1.0 : 1.0;
  if ( aLimb < 2.5 ) return rigZ( p, dir ? vec2( 0.0 ) : vec2( 0.0, ${f(R.hip.y)} ), aLimb < 1.5 ? aSwing.x : aSwing.y );
  bool right = aLimb > 3.5;
  float fore = smoothstep( ${f(R.elbow.y + 0.03)}, ${f(R.elbow.y - 0.03)}, rest.y );
  p = rigZ( p, dir ? vec2( 0.0 ) : vec2( ${f(R.elbow.x)}, ${f(R.elbow.y)} ), ( right ? aBend.y : aBend.x ) * fore );
  if ( right && ! dir ) p.z -= ${f(R.elbow.z - 0.06)} * aBend.z * fore;
  return rigZ( p, dir ? vec2( 0.0 ) : vec2( 0.0, ${f(R.shoulder.y)} ), right ? aSwing.w : aSwing.z );
}`,
      )
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = rigLimb( objectNormal, position, true );")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = rigLimb( transformed, position, false );");
  };
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${key()}|street-rig`;
}

function maskWear(mat: THREE.Material): void {
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    base.call(mat, shader, r);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aPart;\nattribute float aWearKind;\nattribute vec3 aWear;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float wearK = mod( aWearKind, 10.0 );
        float trade = floor( aWearKind / 10.0 + 0.01 );
        bool shaded = wearK > 1.5 && wearK < 3.5;
        bool worn = aPart < 0.5 || ( aPart < 4.5 && abs( aPart - wearK ) < 0.5 ) || ( aPart > 4.5 && aPart < 5.5 && shaded )
          || ( aPart > 5.5 && aPart < 6.5 && trade > 0.5 ) || ( aPart > 6.5 && trade > 1.5 );
        if ( ! worn ) transformed = vec3( 0.0 );`,
      )
      .replace(
        "#include <color_vertex>",
        "#include <color_vertex>\nif ( ( aPart > 1.5 && aPart < 4.5 ) || ( aPart > 5.5 && aPart < 6.5 ) ) vColor.xyz = aWear;\nif ( aPart > 6.5 ) vColor.xyz = vec3( 0.86, 0.84, 0.8 );",
      );
  };
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${key()}|street-wear`;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function limb(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 6, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** A bicycle along +x: two wheels, the frame's diamond, bars and saddle. */
function bikeParts(): THREE.BufferGeometry[] {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const out: THREE.BufferGeometry[] = [];
  for (const x of [-0.52, 0.52]) {
    const w = new THREE.TorusGeometry(0.33, 0.022, 4, 16);
    w.translate(x, 0.34, 0);
    out.push(w);
  }
  const rear = v(-0.52, 0.34, 0);
  const front = v(0.52, 0.34, 0);
  const crank = v(-0.02, 0.32, 0);
  const seat = v(-0.18, 0.86, 0);
  const head = v(0.38, 0.88, 0);
  out.push(limb(rear, crank, 0.016), limb(crank, seat, 0.02), limb(seat, head, 0.018), limb(crank, head, 0.022), limb(rear, seat, 0.014), limb(head, front, 0.018));
  out.push(limb(v(0.36, 1.02, -0.26), v(0.36, 1.02, 0.26), 0.014), limb(head, v(0.36, 1.02, 0), 0.016));
  const saddle = new THREE.BoxGeometry(0.22, 0.04, 0.12);
  saddle.translate(-0.2, 0.9, 0);
  out.push(saddle);
  return out;
}

export interface StreetLifeHandle {
  readonly plan: StreetPlan;
  readonly states: AgentState[];
  /** A gunshot at (x, z); suppressed rounds are heard only close by. */
  shot(x: number, z: number, suppressed?: boolean): void;
  update(dt: number, time: number): void;
  /** Plan item 364: a point no walker is drawn within `r` of (the title and pick's still camera: a passer-by
   * crossing a metre from the lens filled the phone's frame for seconds); null lets them all show. */
  keepClear(at: { x: number; z: number; r: number } | null): void;
  /** Plan item 777: how many passers-by are drawn as near figures this frame. */
  nearCount(): number;
  /** Where everyone is, for tests (`window.cathode` reads it through world.street). */
  snapshot(): Array<{ x: number; y: number; z: number; mood: string; role: string; umbrella: boolean }>;
}

export function addStreetLife(
  scene: THREE.Scene,
  district: string | undefined,
  tier: StreetTier,
  ground: (x: number, z: number) => number,
  /** Patches a material for the street's light; `o` overrides the people's light (volume, wet sheen, rim). */
  wrap: (m: THREE.MeshStandardMaterial, o?: { volume?: number; wet?: number; rim?: number }) => THREE.Material,
  /** Plan item 777: where the lens is, so the nearest passers-by get the near figure; unset draws only far ones. */
  eye?: () => { x: number; z: number },
): StreetLifeHandle | null {
  const plan = streetLife(district, tier);
  if (!plan.agents.length) return null;
  const states = plan.agents.map(initialState);
  const reflect = tier !== "phone";
  // The phone draws a low-poly cut in four calls: coats, one vertex-coloured mesh for faces, hands, hair and shoes,
  // umbrellas, and bikes; the desktop tiers draw each part with its own per-person colours.
  const lo = tier === "phone";
  const head = farHead(lo);
  const merge = (gs: THREE.BufferGeometry[]) => {
    const flat = gs.map((g) => (g.index ? g.toNonIndexed() : g));
    // Plan item 809: a near figure's parts carry aLimb where they hang from a limb; the rest of the body is 0.
    if (flat.some((g) => g.getAttribute("aLimb"))) for (const g of flat) if (!g.getAttribute("aLimb")) g.setAttribute("aLimb", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
    return mergeGeometries(flat, false)!;
  };
  const hair = [new THREE.SphereGeometry(0.112, 10, 8).scale(1.02, 0.9, 0.97).translate(0, 1.72, 0)];
  const hat = hatParts();
  const box = [new THREE.BoxGeometry(0.42, 0.4, 0.42).translate(-0.62, 1.15, 0), new THREE.BoxGeometry(0.3, 0.03, 0.3).translate(-0.62, 0.94, 0)];

  const std = (rough: number, metal = 0) => wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: metal }));
  const c = new THREE.Color();
  type Part = { mesh: THREE.InstancedMesh; who: number[]; onBike: boolean; far: boolean };
  const partsList: Part[] = [];
  // Plan item 745: coats and canopies dealt so neighbours never share a look and a colour (sim/streetlife.ts).
  const dress = dressStreet(plan, STREET_COATS.length, STREET_UMBRELLAS.length);
  /** Agent a's colour from a palette (the coats through the dealt dress). */
  const tone = (palette: string[], salt: number, a: number, pick?: (a: number) => number) => {
    c.set(palette[pick ? pick(a) : Math.floor(hash(plan.agents[a]!.seed * 13 + salt) * palette.length)]!);
    // Plan item 768: each coat its own value (worn, soaked or new), 0.72 to 1.18 of the swatch, so two in the
    // same colour still read as two people.
    if (palette === STREET_COATS) c.multiplyScalar(COAT_VALUE[0] + hash(plan.agents[a]!.seed * 5.7 + 3.1) * (COAT_VALUE[1] - COAT_VALUE[0]));
    return c;
  };
  /** `far`: a far-figure part the near figure replaces (hidden for agents drawn near). */
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, who: number[], palette: string[] | null, salt: number, mirrored: boolean, onBike = false, pick?: (a: number) => number, far = false) => {
    if (!who.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, who.length);
    if (!(mirrored && reflect)) mesh.layers.set(LAYER_NO_REFLECT);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.name = "streetlife";
    if (palette) who.forEach((a, i) => mesh.setColorAt(i, tone(palette, salt, a, pick)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    partsList.push({ mesh, who, onBike, far });
    return mesh;
  };
  // Plan item 777: the near figures, NEAR_MAX slots per part filled each frame with the nearest walkers it applies to.
  type NearPart = { mesh: THREE.InstancedMesh; take: (a: number) => boolean; paint: ((a: number) => THREE.Color) | null; slots: number[]; dress?: (slot: number, a: number) => void; swing: THREE.InstancedBufferAttribute; bend: THREE.InstancedBufferAttribute };
  const nearList: NearPart[] = [];
  // Release gate 2026-11-30: every tier takes the phone's near cut (about 1.4k triangles a figure, not 5k): with the
  // full cut even 4 near figures took desktop firefight-12 to 665k triangles against its 650k budget.
  const near = eye ? nearParts(true) : null;
  const nearMax = lo ? NEAR_MAX.phone : NEAR_MAX.other;
  const mkNear = (geo: THREE.BufferGeometry, mat: THREE.Material, take: (a: number) => boolean, paint: ((a: number) => THREE.Color) | null, mirrored: boolean, dress?: (mesh: THREE.InstancedMesh) => (slot: number, a: number) => void) => {
    const mesh = new THREE.InstancedMesh(geo, mat, nearMax);
    if (!(mirrored && reflect)) mesh.layers.set(LAYER_NO_REFLECT);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.name = "streetlife-near";
    mesh.count = 0;
    mesh.visible = false;
    if (paint) for (let i = 0; i < nearMax; i++) mesh.setColorAt(i, c.set(0xffffff));
    // Plan item 809: the near figure's limbs swing in the vertex shader (NEAR_RIG), per slot.
    const swing = new THREE.InstancedBufferAttribute(new Float32Array(nearMax * 4), 4);
    const bend = new THREE.InstancedBufferAttribute(new Float32Array(nearMax * 4), 4);
    geo.setAttribute("aSwing", swing);
    geo.setAttribute("aBend", bend);
    if (!geo.getAttribute("aLimb")) geo.setAttribute("aLimb", new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute("position").count), 1));
    rigNear(mat);
    scene.add(mesh);
    nearList.push({ mesh, take, paint, slots: [], dress: dress?.(mesh), swing, bend });
  };
  const all = plan.agents.map((a) => a.id);
  // Plan item 745: heads without umbrellas: a hat, a hood up against the rain, a beanie (item 809), or bare hair.
  const headKind = (i: number) => headWear(plan.agents[i]!);
  const hatted = (i: number) => headKind(i) === "hat";
  const hooded = (i: number) => headKind(i) === "hood";
  const beanied = (i: number) => headKind(i) === "beanie";
  // Plan item 796: one coat mesh per cut (the phone draws two), and the limbs off the body in one mesh of their own.
  const coatMat = wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 }), COAT_LIGHT);
  for (const cut of COAT_CUTS) mk(merge(farCoat(cut, lo)), coatMat, all.filter((i) => coatCut(plan.agents[i]!, lo) === cut), STREET_COATS, 1, true, false, (a) => dress[a]!.coat, true);
  const LIMB_DARKS = ["#0e0f12", "#1a1816", "#22201e", "#2a2622"];
  const limbs = new THREE.InstancedMesh(merge(limbParts(lo)), wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0 }), COAT_LIGHT), plan.agents.length * 4);
  if (!reflect) limbs.layers.set(LAYER_NO_REFLECT);
  limbs.castShadow = false;
  limbs.receiveShadow = false;
  limbs.frustumCulled = false;
  limbs.name = "streetlife-limbs";
  plan.agents.forEach((_, a) => {
    const leg = tone(LIMB_DARKS, 3, a).clone();
    const arm = tone(STREET_COATS, 1, a, (b) => dress[b]!.coat).clone();
    for (let j = 0; j < 4; j++) limbs.setColorAt(a * 4 + j, j < 2 ? leg : arm);
  });
  limbs.instanceColor!.needsUpdate = true;
  scene.add(limbs);
  const walker = (i: number) => plan.agents[i]!.role !== "cyclist" && plan.agents[i]!.role !== "courier";
  if (near) mkNear(merge(near.coat), wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 }), COAT_LIGHT), walker, (a) => tone(STREET_COATS, 1, a, (b) => dress[b]!.coat), true);
  if (lo) {
    const tint = (gs: THREE.BufferGeometry[], col: string) =>
      gs.map((g) => {
        const n = (g.index ? g.toNonIndexed() : g).clone();
        const k = new THREE.Color(col);
        n.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n.getAttribute("position").count }, () => [k.r, k.g, k.b]).flat(), 3));
        return n;
      });
    // Plan item 745: one skin tone for everyone read as a crowd of mannequins. The instance colour multiplies the
    // vertex colours, so each person's tone is their skin over the base (the near-black parts barely move).
    const base = new THREE.Color(SKINS[0]!);
    const tones = SKINS.map((t) => {
      const k = new THREE.Color(t);
      return `#${new THREE.Color(Math.min(1, k.r / base.r), Math.min(1, k.g / base.g), Math.min(1, k.b / base.b)).getHexString()}`;
    });
    // Plan item 809: the phone's heads in the same one draw: hair, a hat, a hood or a beanie are all in the mesh, and
    // the shader folds away the ones a person isn't wearing (aPart against their aWearKind); headwear takes its own
    // colour (aWear) rather than the skin tone, and a brim or hood shades the brow.
    const part = (gs: THREE.BufferGeometry[], n: number) =>
      gs.map((g) => {
        g.setAttribute("aPart", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(n), 1));
        return g;
      });
    const heads = [
      ...part(tint(head.skin, SKINS[0]!), 0),
      ...part(tint(head.dark, "#14130f"), 0),
      ...part(tint([new THREE.SphereGeometry(0.112, 6, 4).scale(1.02, 0.9, 0.97).translate(0, 1.72, 0)], HAIRS[1]!), WEAR_PART.hair),
      ...part(tint(hatParts(true), "#ffffff"), WEAR_PART.hat),
      ...part(tint(hoodParts(true), "#ffffff"), WEAR_PART.hood),
      ...part(tint(beanieParts(true), "#ffffff"), WEAR_PART.beanie),
      ...part(tint(browShade(), "#1a1410"), WEAR_PART.shade),
      ...part(tint(apronParts(true), "#ffffff"), WEAR_PART.apron),
      ...part(tint(cookCap(true), "#ffffff"), WEAR_PART.cap),
    ];
    const headMat = wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0, vertexColors: true }));
    maskWear(headMat);
    headMat.side = THREE.DoubleSide; // (the phone brim and shade are single cards)
    const headMesh = mk(merge(heads), headMat, all, tones, 2, false, false, undefined, true);
    /** Instance attributes for `n` heads, and a setter for slot j worn by agent a. */
    const wearAttrs = (mesh: THREE.InstancedMesh, n: number) => {
      const kind = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
      const wear = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      mesh.geometry.setAttribute("aWearKind", kind);
      mesh.geometry.setAttribute("aWear", wear);
      return (j: number, a: number) => {
        const w = headKind(a);
        const trade = vendorKind(plan.agents[a]!);
        kind.setX(j, WEAR_PART[w] + (trade === "cook" ? WEAR_COOK : trade ? WEAR_FISH : 0));
        // (a vendor is bare-headed, so aWear carries the apron's colour)
        const col = trade === "cook" ? tone(COOK_WHITES, 10, a) : trade ? tone(OILCLOTH, 10, a) : w === "hat" ? tone(HATS, 5, a) : w === "beanie" ? tone(BEANIES, 12, a) : w === "hood" ? tone(STREET_COATS, 9, a) : c.set(0xffffff);
        wear.setXYZ(j, col.r, col.g, col.b);
        kind.needsUpdate = true;
        wear.needsUpdate = true;
      };
    };
    if (headMesh) {
      const set = wearAttrs(headMesh, all.length);
      all.forEach((a, j) => set(j, a));
    }
    if (near) {
      // Plan item 809: the near figure wears the same headwear as its far figure (the closest people read most).
      const nearHeads = [
        ...part(tint(near.skin, SKINS[0]!), 0),
        ...part(tint(near.dark, "#14130f"), 0),
        ...part(tint(near.hair, HAIRS[1]!), WEAR_PART.hair),
        ...part(tint(hatParts(true), "#ffffff"), WEAR_PART.hat),
        ...part(tint(hoodParts(true), "#ffffff"), WEAR_PART.hood),
        ...part(tint(beanieParts(true), "#ffffff"), WEAR_PART.beanie),
        ...part(tint(browShade(), "#1a1410"), WEAR_PART.shade),
        ...part(tint(apronParts(true), "#ffffff"), WEAR_PART.apron),
        ...part(tint(cookCap(true), "#ffffff"), WEAR_PART.cap),
      ];
      const nearMat = wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0, vertexColors: true }));
      maskWear(nearMat);
      nearMat.side = THREE.DoubleSide;
      mkNear(merge(nearHeads), nearMat, walker, (a) => tone(tones, 2, a), false, (mesh) => wearAttrs(mesh, nearMax));
    }
  } else {
    const DARKS = ["#0e0f12", "#1a1816", "#22201e"];
    mk(merge(head.skin), std(0.6), all, SKINS, 2, false, false, undefined, true);
    mk(merge(head.dark), std(0.7), all, DARKS, 3, false, false, undefined, true);
    mk(merge(hair), std(0.7), all.filter((i) => !hatted(i) && !hooded(i) && !beanied(i)), HAIRS, 4, false, false, undefined, true);
    if (near) {
      mkNear(merge(near.skin), std(0.6), walker, (a) => tone(SKINS, 2, a), false);
      mkNear(merge(near.dark), std(0.7), walker, (a) => tone(DARKS, 3, a), false);
      // Hair under a hat shows at the nape; under a hood it's hidden.
      mkNear(merge(near.hair), std(0.75), (a) => walker(a) && !hooded(a), (a) => tone(HAIRS, 4, a), false);
      mkNear(merge(near.bag), std(0.6), (a) => carried(plan.agents[a]!) === "bag", (a) => tone(["#c8b48a", "#6e1c22", "#2a4c8a", "#d8641a", "#e4e0d6"], 11, a), false);
      mkNear(merge(near.fish), std(0.3, 0.5), (a) => carried(plan.agents[a]!) === "fish", (a) => tone(["#a8b4b8", "#8a9a9c", "#c0b8a0"], 12, a), false);
      mkNear(merge(near.lantern.frame), std(0.5, 0.6), (a) => carried(plan.agents[a]!) === "lantern", null, false);
      mkNear(merge(near.lantern.glass), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb45a").multiplyScalar(2.2) }), (a) => carried(plan.agents[a]!) === "lantern", null, false);
    }
    const hoodMat = std(0.55);
    hoodMat.side = THREE.DoubleSide;
    mk(merge(hoodParts()), hoodMat, all.filter(hooded), STREET_COATS, 9, true);
    // The vendors' aprons over their coats: oilcloth white, butcher's blue, canvas.
    // Plan item 809: cooks in whites with a cook's cap; fishmongers in oilcloth.
    mk(merge(apronParts()), std(0.45), all.filter((i) => vendorKind(plan.agents[i]!) === "cook"), COOK_WHITES, 10, false);
    mk(merge(apronParts()), std(0.3), all.filter((i) => vendorKind(plan.agents[i]!) === "fishmonger"), OILCLOTH, 10, false);
    mk(merge(cookCap()), std(0.8), all.filter((i) => vendorKind(plan.agents[i]!) === "cook"), COOK_WHITES, 14, false);
    mk(merge(hat), std(0.6), all.filter(hatted), HATS, 5, false);
    // Plan item 809: the knit beanies (dock hands), and the shade a brim or a hood throws on the brow.
    mk(merge(beanieParts()), std(0.9), all.filter(beanied), BEANIES, 12, false);
    mk(merge(browShade()), std(0.9), all.filter((i) => hatted(i) || hooded(i)), ["#1a1410", "#120e0c"], 13, false, false, undefined, true);
  }
  // Plan item 745: the canopies stand nearest the lamps, so the people's strong volume light (world.ts PEOPLE_LIGHT,
  // tuned for coats in shadow), the wet sheen and the rim washed every colour on them to the same beige.
  const umbMat = wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0 }), UMBRELLA_LIGHT);
  umbMat.side = THREE.DoubleSide;
  const umbWho = all.filter((i) => plan.agents[i]!.umbrella);
  const umbMesh = mk(merge(umbrellaParts()), umbMat, umbWho, STREET_UMBRELLAS, 6, true, false, (a) => dress[a]!.umbrella);
  // Plan item 809: a couple's one umbrella, a size up and held half-way over the partner.
  const sharing = umbMesh ? umbWho.map((a, j) => [a, j] as const).filter(([a]) => plan.agents[a]!.shares !== undefined) : [];
  const SHARE_SCALE = new THREE.Matrix4().makeScale(1.35, 1, 1.35);
  const shareM = new THREE.Matrix4();
  const riders = all.filter((i) => plan.agents[i]!.role === "cyclist" || plan.agents[i]!.role === "courier");
  mk(merge(bikeParts()), std(0.4, 0.6), riders, ["#1a1c20", "#3a3e44", "#6a1a1a"], 7, true, true);
  // The courier's insulated box: Hollowell orange, the same as the takeaway bags in the stalls (not on the phone).
  if (!lo) mk(merge(box), std(0.55), riders.filter((i) => plan.agents[i]!.role === "courier"), ["#d8641a"], 8, true, true);

  const q = new THREE.Quaternion();
  const qr = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  /** Per agent this frame: the body's matrix, and the bike's (riders). */
  const body = plan.agents.map(() => new THREE.Matrix4());
  const bike = plan.agents.map(() => new THREE.Matrix4());
  let quiet = 1e9;
  // Rain on the people: umbrella drips and footstep splashes, high and ultra only (plan item 57).
  const wet = lo ? null : addStreetWet(scene, plan.agents.length * (RIM_DRIPS + 1));
  const wetPeople: WetPerson[] = plan.agents.map((a) => ({ x: 0, z: 0, y: 0, yaw: 0, body: null, umbrella: a.umbrella, gait: null, seed: a.seed }));

  let clear: { x: number; z: number; r: number } | null = null;
  const chosen: Array<[number, number]> = [];
  const isNear = new Uint8Array(plan.agents.length);
  const swing = plan.agents.map((): [number, number, number, number] => [0, 0, 0, 0]);
  /** Plan item 809: each smoker's lift this frame (0 to 1), -1 when not smoking. */
  const smoke = new Float32Array(plan.agents.length).fill(-1);
  // The cigarettes' embers: one unlit HDR draw on high and ultra (the phone keeps its call budget: the drag shows in the arm).
  const smokers = all.filter((i) => smokeLift(plan.agents[i]!, 0) !== null);
  const emberSlot = new Map(smokers.map((a, k) => [a, k]));
  const EMBER = new THREE.Color("#ff6a1a");
  const em = new THREE.Matrix4();
  const ep = new THREE.Vector3();
  const ec = new THREE.Color();
  const embers = !lo && smokers.length ? new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 5, 3), new THREE.MeshBasicMaterial({ color: 0xffffff }), smokers.length) : null;
  if (embers) {
    embers.layers.set(LAYER_NO_REFLECT);
    embers.frustumCulled = false;
    embers.name = "streetlife-embers";
    for (let k = 0; k < smokers.length; k++) {
      embers.setMatrixAt(k, zero);
      embers.setColorAt(k, EMBER);
    }
    scene.add(embers);
  }
  const lm = new THREE.Matrix4();
  const lq = new THREE.Quaternion();
  const le = new THREE.Euler();
  const lp = new THREE.Vector3();
  const ls = new THREE.Vector3();
  const standing = plan.agents.map(() => ({ x: 0, z: 0, standing: false }));
  const pose = (t: number) => {
    // Plan item 809: who is chatting this frame (calm standers in pairs, vendors at their counters excepted)
    plan.agents.forEach((a, i) => {
      const st = states[i]!;
      const s = standing[i]!;
      s.x = st.x;
      s.z = st.z;
      s.standing = visible(st) && st.mood === "calm" && a.path.length <= 1 && a.role !== "vendor" && a.role !== "cyclist" && a.role !== "courier";
    });
    const chat = chatYaws(standing);
    plan.agents.forEach((a, i) => {
      const st = states[i]!;
      const w = wetPeople[i]!;
      if (!visible(st) || (clear && Math.hypot(st.x - clear.x, st.z - clear.z) < clear.r)) {
        body[i]!.copy(zero);
        bike[i]!.copy(zero);
        w.body = null;
        return;
      }
      const rider = a.role === "cyclist" || a.role === "courier";
      const moving = st.mood === "flee" || st.mood === "return" || (st.mood === "calm" && a.path.length > 1);
      const running = st.mood === "flee";
      const ph = t * (running ? 9 : 5.2) + a.seed * 40;
      const k = (0.93 + hash(a.seed * 7) * 0.12) * (a.scale ?? 1);
      let lift = 0;
      let lean = 0;
      let squash = 1;
      let yaw = st.yaw;
      if (rider) {
        lift = 0.36;
        lean = -0.28 - (running ? 0.12 : 0);
      } else if (st.mood === "duck") {
        // Down behind whatever's nearest: knees bent, head low.
        squash = a.role === "vendor" ? 0.52 : 0.64;
        lean = -0.2;
      } else if (moving) {
        lift = Math.abs(Math.sin(ph)) * (running ? 0.07 : 0.028);
        lean = running ? -0.26 : -0.04;
        yaw += Math.sin(ph) * (running ? 0.05 : 0.03);
      } else {
        // A slow weight shift, never in step with the neighbours; vendors busy at the counter.
        yaw += Math.sin(t * 0.4 + a.seed * 9) * (a.role === "vendor" ? 0.25 : 0.06);
        lean = a.role === "vendor" ? -0.12 - Math.max(0, Math.sin(t * 0.7 + a.seed * 20)) * 0.12 : 0;
        // Plan item 809: a pair chatting face each other (turned a little off square, as people stand), and the
        // one talking leans in on their words, the two taking turns every few seconds.
        const c = chat[i];
        if (c != null) {
          yaw = c.yaw + (hash(a.seed * 5) - 0.5) * 0.5 + Math.sin(t * 0.4 + a.seed * 9) * 0.05;
          const talking = Math.sin(t * 0.9 + (i < c.with ? 0 : Math.PI)) > 0;
          lean = talking ? -0.05 - Math.max(0, Math.sin(t * 5.3 + a.seed * 3)) * 0.04 : 0.02;
        }
      }
      const y = ground(st.x, st.z);
      e.set(0, yaw, lean, "YXZ");
      q.setFromEuler(e);
      sc.set(k, k * squash * (0.95 + hash(a.seed * 3) * 0.1), k);
      body[i]!.compose(p.set(st.x, y + lift, st.z), q, sc);
      w.x = st.x;
      w.z = st.z;
      w.y = y;
      w.yaw = st.yaw;
      w.body = body[i]!;
      w.gait = moving && !rider ? ph : null;
      const sm = !moving && !rider && st.mood === "calm" ? smokeLift(a, t) : null;
      smoke[i] = sm ?? -1;
      swing[i] = limbAngles({ moving, running, rider, umbrella: a.umbrella, ph, t, seed: a.seed, smoke: sm ?? 0 });
      if (rider) {
        qr.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, st.yaw);
        bike[i]!.compose(p.set(st.x, y, st.z), qr, sc.set(1, 1, 1));
      }
    });
    // Plan item 777: the nearest walkers in view of the lens become near figures.
    chosen.length = 0;
    isNear.fill(0);
    const at = eye?.();
    if (at && nearList.length) {
      plan.agents.forEach((a, i) => {
        if (body[i]!.elements[0] === 0 && body[i]!.elements[5] === 0) return;
        if (a.role === "cyclist" || a.role === "courier") return;
        const d = (states[i]!.x - at.x) ** 2 + (states[i]!.z - at.z) ** 2;
        if (d < NEAR_M * NEAR_M) chosen.push([d, i]);
      });
      chosen.sort((u, v) => u[0] - v[0]);
      if (chosen.length > nearMax) chosen.length = nearMax;
      for (const [, i] of chosen) isNear[i] = 1;
    }
    // The bike and the courier's box ride with the bicycle, not the body.
    for (const { mesh, who, onBike, far } of partsList) {
      who.forEach((a, j) => mesh.setMatrixAt(j, far && isNear[a] ? zero : (onBike ? bike : body)[a]!));
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const [a, j] of sharing) {
      if (states[a]!.mood !== "calm" || (body[a]!.elements[0] === 0 && body[a]!.elements[5] === 0)) continue;
      shareM.makeTranslation(plan.agents[a]!.shares! / 2, 0, 0).multiply(body[a]!).multiply(SHARE_SCALE);
      umbMesh!.setMatrixAt(j, shareM);
    }
    // Plan item 796: each limb hangs from its joint on the body and swings about the shoulders' line (z).
    plan.agents.forEach((a, i) => {
      const hidden = isNear[i] || (body[i]!.elements[0] === 0 && body[i]!.elements[5] === 0);
      for (let j = 0; j < 4; j++) {
        if (hidden) {
          limbs.setMatrixAt(i * 4 + j, zero);
          if (j === 3 && embers && emberSlot.has(i)) embers.setMatrixAt(emberSlot.get(i)!, zero);
          continue;
        }
        const L = j < 2 ? LIMBS.leg : LIMBS.arm;
        const side = j % 2 === 0 ? -1 : 1;
        // The umbrella arm bends in towards the shaft; the others hang a touch out from the body.
        // (+x tilt moves the hand toward -z.)
        const sm = j === 3 ? Math.max(0, smoke[i]!) : 0;
        const tilt = j === 3 && a.umbrella ? 0.45 : j >= 2 ? -side * 0.06 + (SMOKE_ARM.tilt + side * 0.06) * sm : 0;
        le.set(tilt, 0, swing[i]![j]!, "ZXY");
        lq.setFromEuler(le);
        const len = j === 3 && a.umbrella ? 0.34 : L.len + (SMOKE_ARM.len - L.len) * sm;
        lm.compose(lp.set(0, L.y, side * L.z), lq, ls.set(L.r, len, L.r));
        limbs.setMatrixAt(i * 4 + j, lm.premultiply(body[i]!));
        // The ember rides the smoker's right hand, brighter on the drag.
        if (j === 3 && embers && smoke[i]! >= 0) {
          const e = emberSlot.get(i)!;
          embers.setMatrixAt(e, em.makeTranslation(ep.set(0.02, -1, 0).applyMatrix4(lm)));
          embers.setColorAt(e, ec.copy(EMBER).multiplyScalar(1 + 2.5 * smoke[i]!));
        } else if (j === 3 && embers && emberSlot.has(i)) embers.setMatrixAt(emberSlot.get(i)!, zero);
      }
    });
    limbs.instanceMatrix.needsUpdate = true;
    if (embers) {
      embers.instanceMatrix.needsUpdate = true;
      if (embers.instanceColor) embers.instanceColor.needsUpdate = true;
    }
    for (const part of nearList) {
      let n = 0;
      let recolour = false;
      for (const [, i] of chosen) {
        if (!part.take(i)) continue;
        part.mesh.setMatrixAt(n, body[i]!);
        const r = nearRig(swing[i]!, plan.agents[i]!.umbrella, Math.max(0, smoke[i]!), states[i]!.mood !== "calm");
        part.swing.setXYZW(n, r[0], r[1], r[2], r[3]);
        part.bend.setXYZW(n, r[4], r[5], r[6], 0);
        if (part.paint && part.slots[n] !== i) {
          part.mesh.setColorAt(n, part.paint(i));
          part.dress?.(n, i);
          recolour = true;
        }
        part.slots[n] = i;
        n++;
      }
      part.mesh.count = n;
      part.mesh.visible = n > 0;
      part.mesh.instanceMatrix.needsUpdate = true;
      part.swing.needsUpdate = true;
      part.bend.needsUpdate = true;
      if (recolour && part.mesh.instanceColor) part.mesh.instanceColor.needsUpdate = true;
    }
    wet?.update(wetPeople, t);
  };
  pose(0);

  return {
    plan,
    states,
    shot(x, z, suppressed = false) {
      quiet = 0;
      hearShot(plan, states, x, z, suppressed);
    },
    update(dt, time) {
      if (dt <= 0) return;
      quiet += dt;
      stepStreet(plan, states, Math.min(dt, 0.1), quiet);
      pose(time);
    },
    keepClear(at) {
      clear = at;
    },
    nearCount() {
      return chosen.length;
    },
    snapshot() {
      return states.map((s, i) => ({ x: s.x, y: ground(s.x, s.z), z: s.z, mood: s.mood, role: plan.agents[i]!.role, umbrella: plan.agents[i]!.umbrella }));
    },
  };
}
