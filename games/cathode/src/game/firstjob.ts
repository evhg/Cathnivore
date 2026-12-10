// The Fish Market, the first job, teaches one thing at a time (owner's playtest, 2026-10-04: "start very
// simple, and introduce game concepts and items one by one"). Cath walks in with only the Pin.
//   1. Move and look.            2. A guard with his back turned: crouch, takedown.
//   3. Tomas's pistol: aim, fire, reload, and two Enforcers under the flyover.
//   4. Her old case on the walkway: the class weapon and Focus; a sniper and a patrol between her and the
//      water taxi.                5. The water taxi: job done.
// Each stage spawns its own enemies, so nothing shoots at her before she has been shown how to answer.

import * as THREE from "three";
import { ENTRIES, enter } from "./encounters";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Enemy } from "./enemy";
import type { EntranceSpec } from "./entrance";
import type { Player } from "./player";
import type { Progress, Feature } from "./progress";
import { CLASS_WEAPON } from "./progress";
import { Beacon } from "./beacon";
import { buildDisplay } from "./stall";
import { buildGunLOD } from "./viewmodel";
import { SLICE_WEAPONS } from "./weapons";

export type Role = "rifle" | "shield" | "sniper";

export interface JobHost {
  player: Player;
  progress: Progress;
  scene: THREE.Scene;
  markers: Record<string, THREE.Vector3[]>;
  ground(x: number, z: number): number;
  touch: boolean;
  /** `entrance` stages him coming in (a breach, a rappel, a van: `entrance.ts`); hosts without one just place him. */
  spawn(role: Role, route: THREE.Vector3[], opts?: { yaw?: number; passive?: boolean; entrance?: EntranceSpec }): Enemy;
  /** Gives her a weapon and puts it in her hands. */
  arm(id: string): void;
  say(text: string): void;
  teach(text: string | null): void;
  /** Touch: the buttons the lesson names glow until pressed (absent in tests and on desktop hosts). */
  coach?(buttons: readonly string[]): void;
  banner(title: string, sub: string, kind?: "boss"): void;
  /** Rolls the ending credits (vault finale); absent in tests. */
  finale?(): void;
  /** A pooled real light (see World.light); absent in tests. */
  /** Extra loot rolls dropped at a point (bounties); absent in tests. */
  drop?(pos: THREE.Vector3, rolls: number): void;
  light?(pos: THREE.Vector3, color: THREE.Color, intensity: number, range: number): () => void;
  /** The view, so the glint keeps its on-screen size floor (S7.1); absent in tests. */
  view?(): { cam: THREE.Camera; w: number; h: number; scale: number };
  /** Makes a box solid for her and for rounds; returns the undo. Absent in tests. */
  block?(box: THREE.Box3): () => void;
  /** The clinic power cut (0 lit .. 1 dark); absent in tests. */
  blackout?(k: number): void;
  /** A one-shot music sting for a set piece; absent in tests. */
  sting?(): void;
  /** The new-weapon toast and sting (S7.1); absent in tests, where the banner stands in. */
  toast?(kind: string, name: string): void;
}

/** The first gun's shaft (m): tall enough to clear the stall's work lamp and read from down the street. */
const BEAM_H = 3.6;
const AMBER = new THREE.Color(0xffb347).convertSRGBToLinear();
const SODIUM = new THREE.Color(0xffa860).convertSRGBToLinear();

/**
 * Bakes the static meshes directly under `root` (or `only`, if given) into one mesh per material, so a stall of a
 * dozen boxes costs a handful of draw calls (and the same again in the shadow and mirror passes).
 */
export function mergeStatic(root: THREE.Object3D, only?: THREE.Mesh[]): void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const meshes = only ?? (root.children.filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[]);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const m of meshes) {
    const mat = m.material as THREE.Material;
    const g = m.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
    g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
    const list = byMat.get(mat) ?? [];
    list.push(g);
    byMat.set(mat, list);
  }
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const indexed = list.every((g) => g.index);
    const merged = mergeGeometries(indexed ? list : list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    if (!merged) continue;
    for (const m of meshes)
      if (m.material === mat) {
        m.removeFromParent();
        m.geometry.dispose();
      }
    root.add(new THREE.Mesh(merged, mat));
  }
}

/**
 * The next weapon she's handed, on show (S7.1): an open case on a market-stall trestle, the gun lying in a cut-foam
 * insert, lit from inside the lid, with the beacon over it. She takes it with a press, and the lid snaps shut.
 */
export class Case {
  readonly group = new THREE.Group();
  /** Where the gun lies (world space): the prompt, the arrow and the sightline aim here. */
  readonly gunAt: THREE.Vector3;
  readonly beacon: Beacon;
  /** How high over the gun the objective diamond floats: just above the beam's top. */
  readonly markLift = BEAM_H + 0.45;
  private lid: THREE.Group;
  private caseG: THREE.Group;
  private strip: THREE.Object3D;
  private gun: THREE.Object3D;
  private t = 0;
  private closing = -1;
  private unlight: (() => void) | null = null;
  private unblock: (() => void) | null = null;
  constructor(
    readonly pos: THREE.Vector3,
    scene: THREE.Scene,
    light?: JobHost["light"],
    /** The weapon on show, or null for a document (Crisp's ledger). */
    readonly weapon: string | null = "kestrel",
    /** Which way the stall faces (radians about y): towards where she comes from. */
    face = 0,
    block?: JobHost["block"],
  ) {
    const def = weapon ? SLICE_WEAPONS.find((w) => w.id === weapon) : undefined;
    // The gun, laid on its side along the stall, and the case sized to it.
    if (def) {
      // The real Kestrel from the kit, as a world LOD (full model up close, one mesh past 8 m, a box past 30 m).
      this.gun = buildGunLOD(def.model);
      this.gun.rotation.set(0, Math.PI / 2, Math.PI / 2);
    } else {
      // A ledger: oxblood boards, cream page edges, a brass clasp.
      const book = new THREE.Group();
      const brass = new THREE.MeshStandardMaterial({ color: 0xc9a25a, roughness: 0.3, metalness: 1 });
      const boards = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.05, 0.22, 2, 0.008), new THREE.MeshStandardMaterial({ color: 0x4a1218, roughness: 0.55 }));
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.038, 0.205), new THREE.MeshStandardMaterial({ color: 0xd9ccb0, roughness: 0.9 }));
      pages.position.x = 0.006;
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.054, 0.04), brass);
      clasp.position.x = 0.15;
      book.add(boards, pages, clasp);
      this.gun = book;
    }
    this.gun.updateMatrixWorld(true);
    const gs = new THREE.Box3().setFromObject(this.gun).getSize(new THREE.Vector3());
    const W = Math.max(0.5, gs.x + 0.16);
    const D = Math.max(0.3, gs.z + 0.16);
    const name = (def?.name ?? "Ledger").replace(/ \(.*\)$/, "").toUpperCase();
    const d = buildDisplay(this.gun, W, D, [name, def ? "NOT FOR SALE" : "PRIVATE"]);
    const { top, H } = d;
    this.strip = d.strip;
    mergeStatic(d.stall);
    this.group.add(d.stall);
    const caseG = d.caseG;
    this.caseG = caseG;
    mergeStatic(caseG);
    caseG.add(this.gun);
    this.lid = d.lid;
    this.lid.rotation.x = -THREE.MathUtils.degToRad(100);
    mergeStatic(this.lid, this.lid.children.filter((c) => c !== d.strip) as THREE.Mesh[]);
    caseG.add(this.lid);
    this.group.add(caseG);
    this.beacon = new Beacon({ beam: BEAM_H, glint: true, gun: this.gun, floorY: 0, glintAt: new THREE.Vector3(0, top + H + 0.05, 0) });
    // The shaft rises from just behind the gun, in front of the open lid, so the gun itself stays clear.
    this.beacon.beam.position.set(0, top + H, -D / 2 + 0.05);
    this.group.add(this.beacon.group);
    this.group.rotation.y = face;
    this.group.position.copy(pos);
    scene.add(this.group);
    this.group.updateMatrixWorld(true);
    this.gunAt = new THREE.Vector3(0, top + H + 0.04, 0).applyMatrix4(this.group.matrixWorld);
    // The trestle is solid (she walks round it, rounds stop in it); only up to its top, so the gun stays in sight.
    const table = new THREE.Box3(new THREE.Vector3(-(W / 2 + 0.32), 0, -(D / 2 + 0.22)), new THREE.Vector3(W / 2 + 0.32, top, D / 2 + 0.22)).applyMatrix4(this.group.matrixWorld);
    this.unblock = block?.(table) ?? null;
    // The work lamp's light, over the case.
    this.unlight = light?.(new THREE.Vector3(0.02, 1.7, -(D / 2 + 0.12)).applyMatrix4(this.group.matrixWorld), AMBER, 7, 5) ?? null;
  }

  /** Per frame: `from` is where Cath stands (the beam fades as she closes in). */
  update(dt: number, from?: THREE.Vector3, cam?: THREE.Camera, viewW?: number, viewH?: number, hudScale?: number): void {
    this.t += dt;
    const dist = from ? from.distanceTo(this.gunAt) : 20;
    this.beacon.update(dt, dist, cam, viewH, viewW, hudScale);
    if (this.closing >= 0) {
      // The lid snaps shut in 200 ms, then the case is hers.
      this.closing += dt;
      const k = Math.min(1, this.closing / 0.2);
      this.lid.rotation.x = -THREE.MathUtils.degToRad(100) * (1 - k * k);
      if (k >= 1 && this.gun.parent) {
        // Shut: the gun is in her hands and the beacon is out for good, so neither costs a draw call any more.
        this.gun.removeFromParent();
        this.beacon.dispose();
        // The lid's lining and lamp strip are inside the shut case now; its shell joins the case's.
        this.strip.removeFromParent();
        const meshes = [...this.caseG.children, ...this.lid.children].filter((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh[];
        mergeStatic(this.caseG, meshes);
      }
    }
  }

  /** Taken: the lid closes and the beacon goes out. */
  take(): void {
    if (this.closing >= 0) return;
    this.closing = 0;
    this.beacon.group.visible = false;
  }

  get taken(): boolean {
    return this.closing >= 0;
  }

  remove(): void {
    this.group.removeFromParent();
    this.beacon.dispose();
    this.unlight?.();
    this.unblock?.();
  }
}

let poolTex: THREE.DataTexture | null = null;
/** The lamp pool's falloff: an inverse-square-ish glow to nothing at the rim, with a little dither against banding. */
function poolTexture(): THREE.DataTexture {
  if (poolTex) return poolTex;
  const N = 64;
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const r = Math.min(1, Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2);
      const k = Math.pow(1 - r * r, 2.2) / (1 + 6 * r * r);
      const dither = (((x * 7 + y * 13) % 5) - 2) / 255;
      const o = (y * N + x) * 4;
      d[o] = d[o + 1] = d[o + 2] = Math.max(0, Math.min(255, Math.round((k + dither) * 255)));
      d[o + 3] = 255;
    }
  poolTex = new THREE.DataTexture(d, N, N);
  poolTex.magFilter = THREE.LinearFilter;
  poolTex.minFilter = THREE.LinearFilter;
  poolTex.needsUpdate = true;
  return poolTex;
}

/** Plan item 827: the beam's falloff down its length: bright under the shade, gone a little above the road. */
let beamTex: THREE.DataTexture | null = null;
function beamTexture(): THREE.DataTexture {
  if (beamTex) return beamTex;
  const N = 64;
  const d = new Uint8Array(N * 4);
  for (let y = 0; y < N; y++) {
    // v runs 0 at the cone's base (the road) to 1 at its tip (the shade).
    const v = (y + 0.5) / N;
    const k = Math.pow(v, 1.6) * Math.min(1, v * 5);
    d[y * 4] = d[y * 4 + 1] = d[y * 4 + 2] = Math.round(k * 255);
    d[y * 4 + 3] = 255;
  }
  beamTex = new THREE.DataTexture(d, 1, N);
  beamTex.magFilter = THREE.LinearFilter;
  beamTex.minFilter = THREE.LinearFilter;
  beamTex.needsUpdate = true;
  return beamTex;
}

/**
 * A street lamp hung over the first guard, so he reads as a silhouette in the rain from down the street. Plan item
 * 827: a focal lamp (the one stage 0's tag names, 'Under the lamp', hung over the first mark) is the street's focal
 * light while that objective is live: a hotter bulb, a soft beam of lit rain under the shade and a wide sodium pool on
 * the wet road, the brightest stretch of road in the first frame. `calm()` turns it into an ordinary lamp.
 */
class Lamp {
  readonly group = new THREE.Group();
  private unlight: (() => void) | null;
  private readonly pool: THREE.Mesh;
  private readonly beam: THREE.Mesh | null = null;
  private readonly bulb: THREE.Mesh;
  constructor(
    private readonly at: THREE.Vector3,
    scene: THREE.Scene,
    private readonly light?: JobHost["light"],
    focal = false,
  ) {
    const metal = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.5, metalness: 0.8 });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 16, 1, true), metal);
    shade.position.y = 3.3;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: focal ? new THREE.Color(10, 6, 2.6) : new THREE.Color(6, 3.6, 1.6) }));
    bulb.position.y = 3.2;
    this.bulb = bulb;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 3, 4), metal);
    cable.position.y = 4.9;
    // A pool of light on the wet street under him: a soft radial falloff (C11 review: a hard-edged disc read as a
    // painted stage floor from the takedown camera), so the real lamp and the wet road do the work. A focal lamp's
    // pool is wider and five times as strong, so from the street's mouth it is the one lit patch of road ahead.
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(focal ? 3.4 : 2.6, 48),
      new THREE.MeshBasicMaterial({ color: 0xffa860, map: poolTexture(), transparent: true, opacity: focal ? 0.5 : 0.1, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.03;
    this.pool = pool;
    this.group.add(shade, bulb, cable, pool);
    if (focal) {
      // The beam: an open cone of faint additive light from the shade to just over the road.
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(1.7, 3.1, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffb070, map: beamTexture(), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      beam.position.y = 3.2 - 3.1 / 2;
      // (Plan item 948: the takedown cutaway hides it; its lens stood inside the cone, the frame a white haze.)
      beam.name = "lamp-beam";
      this.beam = beam;
      this.group.add(beam);
    }
    this.group.position.copy(at);
    scene.add(this.group);
    // C10 review: at 9 the lamp lit the pool decal and not him (the owner's audit frame read x0.95 of the street).
    // The light is 1.2 m over his helmet and 3 m over the street, so a brighter lamp lifts his helmet and
    // shoulders six times as much as the stones round him.
    this.unlight = this.lit(focal);
  }
  private lit(focal: boolean): (() => void) | null {
    return this.light?.(this.at.clone().add(new THREE.Vector3(0, 3, 0)), SODIUM, focal ? 44 : 24, focal ? 11 : 9) ?? null;
  }
  /** Plan item 827: no longer the objective: an ordinary lamp (no beam, the plain pool and light). */
  calm(): void {
    if (!this.beam?.parent) return;
    this.beam.removeFromParent();
    (this.pool.material as THREE.MeshBasicMaterial).opacity = 0.1;
    this.pool.scale.setScalar(2.6 / 3.4);
    (this.bulb.material as THREE.MeshBasicMaterial).color.setRGB(6, 3.6, 1.6);
    this.unlight?.();
    this.unlight = this.lit(false);
  }
  remove(): void {
    this.group.removeFromParent();
    this.unlight?.();
  }
}

/**
 * Plan item 639: the first mark as a thing in the street, not only a HUD diamond: an amber diamond turning over the
 * spot where the street opens up (its glow blooms), and a soft ring on the wet road under it. It is up from the
 * first frame (the HUD is held for the area title), and goes when she reaches it.
 */
export class ArrivalMark {
  /** Plan item 827: the gem's height over the spot (the HUD's tag hangs its leader from it). */
  static readonly GEM_Y = 1.55;
  readonly group = new THREE.Group();
  private readonly gem: THREE.Mesh;
  private readonly ring: THREE.Mesh;
  private t = 0;
  constructor(at: THREE.Vector3, scene: THREE.Scene) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3, 0.9), transparent: true, opacity: 0.95 }));
    gem.scale.set(0.75, 1.3, 0.75);
    gem.position.y = ArrivalMark.GEM_Y;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.85, 48),
      new THREE.MeshBasicMaterial({ color: 0xe8b04a, map: poolTexture(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.035;
    this.gem = gem;
    this.ring = ring;
    this.group.add(gem, ring);
    this.group.position.copy(at);
    scene.add(this.group);
  }
  update(dt: number): void {
    this.t += dt;
    this.gem.rotation.y = this.t * 1.6;
    this.gem.position.y = 1.55 + Math.sin(this.t * 2.2) * 0.07;
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.25 * (0.5 - 0.5 * Math.cos(this.t * Math.PI * 2));
  }
  remove(): void {
    this.group.removeFromParent();
  }
}

/** Where she stands after the first takedown (behind the guard under the lamp), facing down the street (-z). */
export const TAKEDOWN_POSE = { x: -1.5, z: 37.7, yaw: 0 };
/** The guard under the lamp. */
export const FIRST_GUARD = { x: -1.5, z: 36.5 };
/** Plan item 7: how far down the street (m) she is from him when the job shows him to her (the first-contact frame). */
export const FIRST_CONTACT_M = 8.7;
/**
 * Plan item 827: the first mark and its focal lamp, on the open road just short of the low market wall across the
 * street (the mark used to stand at the contact line, 3.4 m on, behind the wall: its ring and any pool there were hidden
 * from the street's mouth). Stage 1 still starts at the contact line.
 */
export const ARRIVAL = { x: -2, z: FIRST_GUARD.z + FIRST_CONTACT_M + 3.4 };
/** Tomas's pistol case. */
// S7.1's placement rule: within 15 degrees of her facing at the takedown, within 10 m, in plain sight on a stall in
// the middle of the street (it used to sit 12 m off behind the pawn shop's car, 47% of the way to the screen edge).
export const FIRST_CASE = { x: -3.2, z: 29.4 };
/** Ground distance from her to a thing (its height doesn't count against reach). */
export function reach(from: THREE.Vector3, to: THREE.Vector3): number {
  return Math.hypot(to.x - from.x, to.z - from.z);
}
/** How close she must be to take a weapon from its case (the world prompt shows inside this). */
export const TAKE_RANGE = 3;

const KEYS = {
  // Plan item 649: the touch line short enough to sit as a chip by the stick on a phone held sideways.
  move: ["WASD to move, mouse to look.", "Left thumb walks. Right thumb looks."],
  takedown: [
    "Follow the marker. C to crouch, creep up right behind him, then F for a silent takedown.",
    "Follow the marker. Flick your left thumb down to crouch, sneak up behind him, then tap TAKEDOWN.",
  ],
  fire: ["Left click to fire, right click to aim, R to reload.", "Two men ahead: follow the marker. Tap AIM, put the dot on one, hold FIRE."],
  focus: ["Right click to aim. Hold X to slow time and steady your breath.", "Tap AIM, then hold FOCUS to slow time and steady your aim."],
  done: ["K opens Cath's sheet: spend skill points there.", "Tap CATH, top right, to spend your skill points."],
};

/** The touch buttons each lesson names (input.ts `coach`). */
const COACH: Record<keyof typeof KEYS, readonly string[]> = { move: [], takedown: ["takedown"], fire: ["aim", "fire"], focus: ["aim", "focus"], done: ["sheet"] };

export class FirstJob {
  stage = 0;
  objective = "";
  done = false;
  /** Where the objective is, for the waypoint marker (null when there's nothing to point at). */
  target: THREE.Vector3 | null = null;
  /** Plan item 658: the objective's name on the marker's plate ('Under the lamp · 14 m'), null for a bare distance. */
  targetName: string | null = null;
  private wave: Enemy[] = [];
  private pickup: Case | null = null;
  private spent: Case[] = [];
  private lamp: Lamp | null = null;
  /** Plan item 827: the lamp over the first mark, focal while stage 0's tag names it. */
  private arrivalLamp: Lamp | null = null;
  /** Plan item 639: the first mark, a diamond in the street over stage 0's target. */
  mark: ArrivalMark | null = null;
  private wait = 0;
  private moveLesson = false;
  private moveT = 0;
  private moveFrom: THREE.Vector3 | null = null;
  private seen = false;

  constructor(private readonly h: JobHost) {
    const owned = h.progress.unlocks.weapons;
    const cls = h.progress.character.classes[0]!;
    // Pick up where she left off if she's been here before (a death mid-job restarts the street).
    if (owned.includes(CLASS_WEAPON[cls] ?? "")) this.goto(4, true);
    else if (owned.includes("kestrel")) this.goto(3, true);
    else this.goto(0);
  }

  private key(k: keyof typeof KEYS): string {
    return KEYS[k][this.h.touch ? 1 : 0]!;
  }

  /** Teaches a step: the line, and on a phone the buttons it names glow until pressed. */
  private lesson(k: keyof typeof KEYS | null): void {
    this.h.teach(k ? this.key(k) : null);
    this.h.coach?.(k ? COACH[k] : []);
  }

  private teachFeatures(...fs: Feature[]): void {
    for (const f of fs) this.h.progress.teach(f);
  }

  private P(x: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, this.h.ground(x, z), z);
  }

  /** The case on offer right now, if any (screenshot stages and the HUD prompt read it). */
  get case(): Case | null {
    return this.pickup;
  }

  /**
   * The weapon on offer within reach (S7.1 layer 5), for the HUD's world prompt: its case and name, or null.
   */
  offer(): { at: THREE.Vector3; weapon: string } | null {
    const c = this.pickup;
    if (!c?.weapon || c.taken || this.wait > 0) return null;
    return reach(this.h.player.pos, c.gunAt) <= TAKE_RANGE ? { at: c.gunAt, weapon: c.weapon } : null;
  }

  /**
   * C9: the flyover fight on a new save, before either Enforcer is down: the first gun kill she makes here is staged
   * as the gut clutch (S4.4), the death the owner sees first.
   */
  get firstGunKill(): boolean {
    return this.stage === 3 && this.wave.length > 0 && this.wave.every((e) => e.alive) && !this.h.progress.jobsDone.includes("fishMarket");
  }

  /** She pressed to take it; true when there was something within reach. */
  take(): boolean {
    const c = this.pickup;
    if (!c || c.taken || reach(this.h.player.pos, c.gunAt) > TAKE_RANGE) return false;
    c.take();
    return true;
  }

  /** Screenshot stages (S0): jump straight to a stage; the guards of the stage before drop where they stand. */
  skipTo(stage: number): void {
    for (const e of this.wave) if (e.alive) e.die(new THREE.Vector3(0, -0.5, -1), e.body.joints.chest.clone());
    this.wave = [];
    this.lamp?.remove();
    this.lamp = null;
    this.arrivalLamp?.remove();
    this.arrivalLamp = null;
    this.mark?.remove();
    this.mark = null;
    this.wait = 0;
    this.goto(stage);
  }

  private goto(stage: number, resumed = false): void {
    this.stage = stage;
    // A case she has emptied stays where it stood, shut (the stall doesn't vanish); one she never took goes.
    if (this.pickup?.taken) this.spent.push(this.pickup);
    else this.pickup?.remove();
    this.pickup = null;
    const h = this.h;
    this.targetName = null;
    switch (stage) {
      case 0:
        this.objective = "Walk down the street.";
        this.target = this.P(ARRIVAL.x, ARRIVAL.z);
        this.targetName = "Under the lamp";
        this.lesson("move");
        this.moveLesson = true;
        this.moveT = 0;
        this.moveFrom = null;
        // Plan item 639: the street's end is lit from the first frame (the lamp he will stand under is already on)
        // and the mark stands in the street, so the arrival has somewhere to look.
        this.lamp ??= new Lamp(this.P(FIRST_GUARD.x, FIRST_GUARD.z), h.scene, h.light);
        this.mark ??= new ArrivalMark(this.target, h.scene);
        this.arrivalLamp ??= new Lamp(this.P(ARRIVAL.x - 0.4, ARRIVAL.z - 0.6), h.scene, h.light, true);
        break;
      case 1: {
        this.objective = "A Hollowell guard under the lamp ahead. Take him down quietly.";
        this.teachFeatures("crouch", "takedown");
        const g = h.spawn("rifle", [this.P(FIRST_GUARD.x, FIRST_GUARD.z)], { yaw: Math.PI, passive: true });
        this.wave = [g];
        this.lamp ??= new Lamp(this.P(FIRST_GUARD.x, FIRST_GUARD.z), h.scene, h.light);
        this.mark?.remove();
        this.mark = null;
        this.arrivalLamp?.calm();
        // The marker sits on him, so he can be found in the rain (owner, iPhone: "I don't see anyone").
        this.target = g.position.clone().setY(g.position.y + 1.9);
        this.lesson("takedown");
        h.say("One of Hollowell's, under the lamp. Back to me. Let's keep this quiet.");
        break;
      }
      case 2:
        this.objective = "Tomas kept a pistol by his stall. Get it.";
        this.pickup = new Case(this.P(FIRST_CASE.x, FIRST_CASE.z), h.scene, h.light, "kestrel", Math.atan2(TAKEDOWN_POSE.x - FIRST_CASE.x, TAKEDOWN_POSE.z - FIRST_CASE.z), h.block);
        this.target = this.pickup.gunAt;
        this.lesson(null);
        h.say("Tomas kept a pistol by the stall. Said it was for rats.");
        break;
      case 3: {
        this.objective = "Two Enforcers under the flyover. Deal with them.";
        this.teachFeatures("aim", "reload");
        if (!resumed) h.arm("kestrel");
        if (resumed || !h.toast) h.banner(resumed ? "Checkpoint" : "New weapon: Kestrel 9", resumed ? "Back at the flyover" : "Equipped. Checkpoint saved: dying now restarts you here");
        else h.toast("New weapon", "Kestrel 9");
        // Plan item 7: they arrive. One comes down a rope off the flyover's north parapet, 15 m from the stall; the
        // other is dropped by a Hollowell van that brakes in under the deck from the flooded south road.
        this.wave = [
          enter(h.spawn, "rifle", ENTRIES.market.flyoverRope, [this.P(1.5, 14.2)]),
          enter(h.spawn, "rifle", ENTRIES.market.flyoverVan, [this.P(5, 18)]),
        ];
        this.target = this.P(-1, 12);
        this.lesson("fire");
        if (!resumed) h.say("The Kestrel. Quiet, and it'll do.");
        break;
      }
      case 4: {
        const cls = h.progress.character.classes[0]!;
        const w = CLASS_WEAPON[cls] ?? "kestrel";
        if (!h.progress.unlocks.weapons.includes(w)) {
          this.objective = "Your old case is up on the walkway. Take the stairs.";
          const at = (h.markers.perch?.[0] ?? this.P(-9.2, 30)).clone().add(new THREE.Vector3(0.6, 0, 3));
          // No collider on the walkway: the trestle would close it off.
          this.pickup = new Case(at, h.scene, h.light, w, Math.atan2(-1 - at.x, 20 - at.z));
          this.target = this.pickup.gunAt;
          this.lesson(null);
          h.say("I left a case with Tomas, years ago. He kept it up on the walkway.");
        } else this.goto(5, resumed);
        break;
      }
      case 5: {
        this.objective = "Get to the water taxi at the south steps.";
        this.teachFeatures("focus");
        const cls = h.progress.character.classes[0]!;
        const w = CLASS_WEAPON[cls] ?? "kestrel";
        if (!resumed) h.arm(w);
        if (!resumed && h.toast) h.toast("New weapon", (SLICE_WEAPONS.find((x) => x.id === w)?.name ?? w).replace(/ \(.*\)$/, ""));
        else h.banner(resumed ? "Checkpoint" : "Checkpoint saved", resumed ? "Back on the walkway" : "Dying now restarts you here");
        const far = h.markers.perch?.[1];
        this.wave = [
          ...(far ? [h.spawn("sniper", [far.clone()])] : []),
          h.spawn("rifle", [this.P(-1, -20), this.P(-2.5, -42)]),
          h.spawn("shield", [this.P(-8, -42.5), this.P(1.5, -54)]),
        ];
        this.target = h.markers.extract?.[0]?.clone() ?? null;
        this.lesson("focus");
        if (!resumed) h.say(cls === "ghost" ? "The Widowmaker. Still zeroed." : "Still oiled. Tomas looked after it.");
        break;
      }
      case 6:
        this.done = true;
        this.objective = "Job done. Julian Crisp has a name on the seat of that taxi.";
        this.target = null;
        this.teachFeatures("swap", "skills");
        if (!h.progress.jobsDone.includes("fishMarket")) h.progress.jobsDone.push("fishMarket");
        h.progress.save();
        h.banner("Job done", "The Fish Market");
        this.lesson("done");
        h.say("A water taxi, and a name left on the seat: Julian Crisp.");
        break;
    }
  }

  update(dt: number): void {
    const h = this.h;
    const v = h.view?.();
    this.pickup?.update(dt, h.player.pos, v?.cam, v?.w, v?.h, v?.scale);
    for (const c of this.spent) c.update(dt);
    this.mark?.update(dt);
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    const near = (p: THREE.Vector3 | null, r: number) => !!p && h.player.pos.distanceTo(p) < r;
    const cleared = this.wave.length > 0 && this.wave.every((e) => !e.alive);
    switch (this.stage) {
      case 0:
        // Plan item 737: the move lesson goes after her first steps or 6 s, whichever comes first.
        if (this.moveLesson) {
          this.moveT += dt;
          if (this.moveT > 6 || h.player.pos.distanceTo(this.moveFrom ??= h.player.pos.clone()) > 1.2) {
            this.moveLesson = false;
            this.lesson(null);
          }
        }
        // Plan item 7: he comes into view 8.7 m off (was 10.5 m), so the first man she meets reads at 120+ px on a desktop.
        if (h.player.pos.z < FIRST_GUARD.z + FIRST_CONTACT_M) this.goto(1);
        break;
      case 1:
        if (this.wave[0]?.alive) this.target?.copy(this.wave[0].position).setY(this.wave[0].position.y + 1.9);
        if (cleared) {
          this.lamp?.remove();
          this.lamp = null;
          this.arrivalLamp?.remove();
          this.arrivalLamp = null;
          this.wave = [];
          this.wait = 1.2;
          this.goto(2);
        }
        break;
      case 2:
        // Weapons need a press (S7.1): the lid snaps shut, then she has it.
        if (this.pickup?.taken) {
          this.wait = 0.22;
          this.stage = 2.5;
        }
        break;
      case 2.5:
        this.goto(3);
        break;
      case 3: {
        // Owner (iPhone): "very hard to see the enemy". The marker rides the nearest man still standing.
        let best: Enemy | null = null;
        for (const e of this.wave) if (e.alive && (!best || reach(h.player.pos, e.position) < reach(h.player.pos, best.position))) best = e;
        if (best) (this.target ??= new THREE.Vector3()).copy(best.position).setY(best.position.y + 1.9);
        if (cleared) {
          this.wave = [];
          this.wait = 1.5;
          this.goto(4);
        }
        break;
      }
      case 4:
        if (this.pickup?.taken) {
          this.wait = 0.22;
          this.stage = 4.5;
        }
        break;
      case 4.5:
        this.goto(5);
        break;
      case 5:
        if (near(this.target, 3)) this.goto(6);
        break;
    }
    if (this.stage === 1 && this.wave[0] && this.wave[0].alive && this.wave[0].state === "combat" && !this.seen) {
      this.seen = true;
      h.teach(this.h.touch ? "He's seen you. Tap FIRE to hit him with the Pin." : "He's seen you. Left click to hit him with the Pin.");
      h.coach?.(["fire"]);
    }
  }
}
