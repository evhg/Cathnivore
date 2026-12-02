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
import { dressStreet, hearShot, initialState, stepStreet, streetLife, visible, type AgentState, type StreetPlan, type StreetTier } from "../sim/streetlife";

/** Wet wool in colours that read under neon: camel, olive, oxblood, cobalt, mustard, teal, charcoal, plum, rust,
 * navy. Plan item 745: deeper and more saturated than before (the sodium light warms them all toward beige). */
const STREET_COATS = ["#8a6238", "#4e5a26", "#6e1c22", "#2a4c8a", "#a87a1a", "#1e6058", "#34343c", "#6a2e5e", "#9a4426", "#1c2c58"];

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
export function limbAngles(o: { moving: boolean; running: boolean; rider: boolean; umbrella: boolean; ph: number; t: number; seed: number }): [number, number, number, number] {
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
  return [legL, legR, armL, armR];
}

/** A hood up: a shell round the back and top of the head, open at the face (+x), and its fall onto the collar. */
function hoodParts(): THREE.BufferGeometry[] {
  const shell = new THREE.SphereGeometry(0.135, 10, 8, Math.PI * 1.25, Math.PI * 1.5, 0, Math.PI * 0.72);
  shell.scale(1.05, 1.08, 1.0).translate(-0.01, 1.71, 0);
  const fall = new THREE.CylinderGeometry(0.13, 0.17, 0.14, 10);
  fall.translate(-0.03, 1.56, 0);
  return [shell, fall];
}

/** A vendor's apron: a bib on the chest, a skirt to the knee just proud of the coat's front (+x), and its tie. */
function apronParts(): THREE.BufferGeometry[] {
  const bib = new THREE.BoxGeometry(0.03, 0.3, 0.24);
  bib.translate(0.2, 1.2, 0);
  const skirt = new THREE.BoxGeometry(0.03, 0.56, 0.4);
  skirt.rotateZ(-0.12);
  skirt.translate(0.25, 0.8, 0);
  const tie = new THREE.BoxGeometry(0.32, 0.03, 0.46);
  tie.translate(0.06, 1.05, 0);
  return [bib, skirt, tie];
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
  const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;
  const hair = [new THREE.SphereGeometry(0.112, 10, 8).scale(1.02, 0.9, 0.97).translate(0, 1.72, 0)];
  const hat = [
    new THREE.CylinderGeometry(0.1, 0.115, 0.14, 10).translate(0.01, 1.81, 0),
    new THREE.CylinderGeometry(0.22, 0.22, 0.025, 12).translate(0.01, 1.752, 0),
  ];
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
    if (!who.length) return;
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
  };
  // Plan item 777: the near figures, NEAR_MAX slots per part filled each frame with the nearest walkers it applies to.
  type NearPart = { mesh: THREE.InstancedMesh; take: (a: number) => boolean; paint: ((a: number) => THREE.Color) | null; slots: number[] };
  const nearList: NearPart[] = [];
  // Release gate 2026-11-30: every tier takes the phone's near cut (about 1.4k triangles a figure, not 5k): with the
  // full cut even 4 near figures took desktop firefight-12 to 665k triangles against its 650k budget.
  const near = eye ? nearParts(true) : null;
  const nearMax = lo ? NEAR_MAX.phone : NEAR_MAX.other;
  const mkNear = (geo: THREE.BufferGeometry, mat: THREE.Material, take: (a: number) => boolean, paint: ((a: number) => THREE.Color) | null, mirrored: boolean) => {
    const mesh = new THREE.InstancedMesh(geo, mat, nearMax);
    if (!(mirrored && reflect)) mesh.layers.set(LAYER_NO_REFLECT);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.name = "streetlife-near";
    mesh.count = 0;
    mesh.visible = false;
    if (paint) for (let i = 0; i < nearMax; i++) mesh.setColorAt(i, c.set(0xffffff));
    scene.add(mesh);
    nearList.push({ mesh, take, paint, slots: [] });
  };
  const all = plan.agents.map((a) => a.id);
  // Plan item 745: three heads without umbrellas: a hat, a hood up against the rain, or bare hair.
  const headKind = (i: number) => {
    const a = plan.agents[i]!;
    if (a.umbrella || a.role === "vendor") return "hair";
    const k = hash(a.seed * 5.1);
    return k < 0.3 ? "hat" : k < 0.6 ? "hood" : "hair";
  };
  const hatted = (i: number) => headKind(i) === "hat";
  const hooded = (i: number) => headKind(i) === "hood";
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
    const detail = wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0, vertexColors: true }));
    // Plan item 745: one skin tone for everyone read as a crowd of mannequins. The instance colour multiplies the
    // vertex colours, so each person's tone is their skin over the base (the near-black parts barely move).
    const base = new THREE.Color(SKINS[0]!);
    const tones = SKINS.map((t) => {
      const k = new THREE.Color(t);
      return `#${new THREE.Color(Math.min(1, k.r / base.r), Math.min(1, k.g / base.g), Math.min(1, k.b / base.b)).getHexString()}`;
    });
    mk(merge([...tint(head.skin, SKINS[0]!), ...tint(head.dark, "#14130f"), ...tint([new THREE.SphereGeometry(0.112, 6, 4).scale(1.02, 0.9, 0.97).translate(0, 1.72, 0)], HAIRS[1]!)]), detail, all, tones, 2, false, false, undefined, true);
    if (near) mkNear(merge([...tint(near.skin, SKINS[0]!), ...tint(near.dark, "#14130f"), ...tint(near.hair, HAIRS[1]!)]), detail, walker, (a) => tone(tones, 2, a), false);
  } else {
    const DARKS = ["#0e0f12", "#1a1816", "#22201e"];
    mk(merge(head.skin), std(0.6), all, SKINS, 2, false, false, undefined, true);
    mk(merge(head.dark), std(0.7), all, DARKS, 3, false, false, undefined, true);
    mk(merge(hair), std(0.7), all.filter((i) => !hatted(i) && !hooded(i)), HAIRS, 4, false, false, undefined, true);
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
    mk(merge(apronParts()), std(0.45), all.filter((i) => plan.agents[i]!.role === "vendor"), ["#d8d2c4", "#3d6a8a", "#c8b48a", "#e4e0d6"], 10, false);
    mk(merge(hat), std(0.6), all.filter(hatted), ["#121214", "#2a2420", "#1a1c22", "#3a2a22"], 5, false);
  }
  // Plan item 745: the canopies stand nearest the lamps, so the people's strong volume light (world.ts PEOPLE_LIGHT,
  // tuned for coats in shadow), the wet sheen and the rim washed every colour on them to the same beige.
  const umbMat = wrap(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0 }), UMBRELLA_LIGHT);
  umbMat.side = THREE.DoubleSide;
  mk(merge(umbrellaParts()), umbMat, all.filter((i) => plan.agents[i]!.umbrella), STREET_UMBRELLAS, 6, true, false, (a) => dress[a]!.umbrella);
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
  const lm = new THREE.Matrix4();
  const lq = new THREE.Quaternion();
  const le = new THREE.Euler();
  const lp = new THREE.Vector3();
  const ls = new THREE.Vector3();
  const pose = (t: number) => {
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
      swing[i] = limbAngles({ moving, running, rider, umbrella: a.umbrella, ph, t, seed: a.seed });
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
    // Plan item 796: each limb hangs from its joint on the body and swings about the shoulders' line (z).
    plan.agents.forEach((a, i) => {
      const hidden = isNear[i] || (body[i]!.elements[0] === 0 && body[i]!.elements[5] === 0);
      for (let j = 0; j < 4; j++) {
        if (hidden) {
          limbs.setMatrixAt(i * 4 + j, zero);
          continue;
        }
        const L = j < 2 ? LIMBS.leg : LIMBS.arm;
        const side = j % 2 === 0 ? -1 : 1;
        // The umbrella arm bends in towards the shaft; the others hang a touch out from the body.
        // (+x tilt moves the hand toward -z.)
        const tilt = j === 3 && a.umbrella ? 0.45 : j >= 2 ? -side * 0.06 : 0;
        le.set(tilt, 0, swing[i]![j]!, "ZXY");
        lq.setFromEuler(le);
        const len = j === 3 && a.umbrella ? 0.34 : L.len;
        lm.compose(lp.set(0, L.y, side * L.z), lq, ls.set(L.r, len, L.r));
        limbs.setMatrixAt(i * 4 + j, lm.premultiply(body[i]!));
      }
    });
    limbs.instanceMatrix.needsUpdate = true;
    for (const part of nearList) {
      let n = 0;
      let recolour = false;
      for (const [, i] of chosen) {
        if (!part.take(i)) continue;
        part.mesh.setMatrixAt(n, body[i]!);
        if (part.paint && part.slots[n] !== i) {
          part.mesh.setColorAt(n, part.paint(i));
          recolour = true;
        }
        part.slots[n] = i;
        n++;
      }
      part.mesh.count = n;
      part.mesh.visible = n > 0;
      part.mesh.instanceMatrix.needsUpdate = true;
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
