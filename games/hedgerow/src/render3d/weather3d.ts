// Plan item 947: the weather twists in 3D. Rain: falling streaks (one LineSegments draw), puddles on the lane that grow
// round by round (one InstancedMesh); index.ts cools and dims the light. The streaks stop under reduced motion; the
// puddles stay. Wind (slice 3): leaves blown across the field (one InstancedMesh); terrain.ts leans the plants
// downwind and index.ts spins the sails faster. Drought (slice 3): the 2D field's bleached, cracked ground
// (weather.ts `drawGround`, the same art) draped over the 3D terrain as one textured mesh, fading out past the field;
// terrain.ts sinks and clouds the ponds, index.ts warms the light and turns the pollen to dust.
import * as THREE from "three";
import type { Level } from "../engine";
import { puddlesFor, Weather, weatherDepth, type WeatherKind } from "../weather";

/** Leaf colours: autumn's, as the 2D field's blown leaves. */
const LEAVES = ["#c9822f", "#a35b24", "#d8b14a", "#7f8f34"];
/** Cells of drape past the field on each side, fading to nothing. */
const DRAPE_PAD = 3;

export class Weather3D {
  readonly group = new THREE.Group();
  private streaks: THREE.LineSegments | null = null;
  private pos: Float32Array | null = null;
  private speed: Float32Array | null = null;
  private puddles: THREE.InstancedMesh | null = null;
  private shown: Array<{ x: number; y: number; r: number }> = [];
  private depthStep = -1;
  private leaves: THREE.InstancedMesh | null = null;
  private leaf: Array<{ x: number; y: number; z: number; vx: number; age: number; spin: number }> = [];
  private gusts: THREE.InstancedMesh | null = null;
  private gust: Array<{ x: number; y: number; z: number; vx: number; age: number; life: number }> = [];
  private drape: { mesh: THREE.Mesh; canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; art: Weather; cell: number } | null = null;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly sc = new THREE.Vector3();
  /** Streaks drawn (tests read it as data-weather-parts). */
  drawn = 0;

  constructor(
    private level: Level,
    readonly kind: WeatherKind | null,
    reduced: boolean,
    phone: boolean,
    private height: (x: number, z: number) => number,
  ) {
    if (kind === "wind") {
      if (!reduced) this.buildLeaves(phone);
      return;
    }
    if (kind === "drought") {
      this.buildDrape(phone);
      return;
    }
    if (kind !== "rain") return;
    const { cols, rows } = level;
    // puddles: dark sky-lit water, flat on the lane
    const all = puddlesFor(level, 1);
    this.puddles = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 20),
      new THREE.MeshStandardMaterial({ color: "#a4bad0", roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.8, depthWrite: false }),
      Math.max(1, all.length),
    );
    this.puddles.count = 0;
    this.puddles.renderOrder = 3;
    this.puddles.frustumCulled = false;
    this.group.add(this.puddles);
    if (reduced) return;
    // the streaks: each a short slanted segment, falling and wrapping to the top
    const n = phone ? 320 : 640;
    this.pos = new Float32Array(n * 6);
    this.speed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = -3 + Math.random() * (cols + 6);
      const z = -3 + Math.random() * (rows + 6);
      const y = Math.random() * 6;
      this.setStreak(i, x, y, z);
      this.speed[i] = 9 + Math.random() * 4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.streaks = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: "#dfeaf6", transparent: true, opacity: 0.55, depthWrite: false }),
    );
    this.streaks.frustumCulled = false;
    this.streaks.renderOrder = 6;
    this.group.add(this.streaks);
    this.drawn = n;
  }

  /** Wind: leaves tumbling downwind (+x) across the field, a gust's worth at a time. */
  private buildLeaves(phone: boolean): void {
    const { cols, rows } = this.level;
    const n = phone ? 80 : 150;
    const geo = new THREE.PlaneGeometry(0.3, 0.15);
    this.leaves = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: "#3a2410" }), n);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      this.leaf.push({ x: -3 + Math.random() * (cols + 6), y: 0.15 + Math.random() * 2.2, z: -2 + Math.random() * (rows + 4), vx: 2.4 + Math.random() * 1.8, age: Math.random() * 10, spin: Math.random() * 6 });
      this.leaves.setColorAt(i, c.set(LEAVES[i % LEAVES.length]!));
    }
    this.leaves.frustumCulled = false;
    this.group.add(this.leaves);
    // gust streaks: long, thin, pale ribbons lying flat in the air, sweeping downwind and fading in and out
    const g = phone ? 16 : 28;
    const ribbon = new THREE.PlaneGeometry(1.6, 0.05);
    ribbon.rotateX(-Math.PI / 2);
    this.gusts = new THREE.InstancedMesh(ribbon, new THREE.MeshBasicMaterial({ color: "#fffaf0", transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }), g);
    for (let i = 0; i < g; i++) this.gust.push(this.newGust(true));
    this.gusts.frustumCulled = false;
    this.gusts.renderOrder = 6;
    this.group.add(this.gusts);
    this.drawn = n + g;
    this.stepLeaves(0);
  }

  private newGust(anywhere: boolean): { x: number; y: number; z: number; vx: number; age: number; life: number } {
    const { cols, rows } = this.level;
    const life = 1.2 + Math.random() * 1.2;
    return { x: -2 + Math.random() * (cols + 2), y: 0.6 + Math.random() * 1.2, z: -1 + Math.random() * (rows + 2), vx: 4 + Math.random() * 2, age: anywhere ? Math.random() * life : 0, life };
  }

  private stepLeaves(dt: number): void {
    if (!this.leaves) return;
    const { cols, rows } = this.level;
    if (this.gusts) {
      this.gust.forEach((g, i) => {
        g.age += dt;
        if (g.age >= g.life) Object.assign(g, this.newGust(false));
        g.x += g.vx * dt;
        // a gust swells and thins: grows out of nothing, stretches, fades
        const k = Math.sin((g.age / g.life) * Math.PI);
        this.q.identity();
        this.m.compose(this.v.set(g.x, g.y + Math.sin(g.age * 3 + i) * 0.05, g.z), this.q, this.sc.set(0.3 + 0.9 * k, 1, Math.max(0.01, k)));
        this.gusts!.setMatrixAt(i, this.m);
      });
      this.gusts.instanceMatrix.needsUpdate = true;
    }
    this.leaf.forEach((l, i) => {
      l.age += dt;
      l.x += l.vx * dt;
      l.y += Math.sin(l.age * 2.4 + l.spin) * 0.35 * dt;
      l.z += Math.cos(l.age * 1.7 + l.spin) * 0.2 * dt;
      if (l.x > cols + 3) {
        l.x = -3 - Math.random() * 2;
        l.y = 0.15 + Math.random() * 2.2;
        l.z = -2 + Math.random() * (rows + 4);
      }
      const floor = this.height(l.x, l.z) + 0.06;
      if (l.y < floor) l.y = floor;
      this.e.set(l.age * 4 + l.spin, l.age * 2.2 + l.spin * 2, l.age * 5 + l.spin);
      this.q.setFromEuler(this.e);
      this.m.compose(this.v.set(l.x, l.y, l.z), this.q, this.sc.set(1, 1, 1));
      this.leaves!.setMatrixAt(i, this.m);
    });
    this.leaves.instanceMatrix.needsUpdate = true;
  }

  /** Drought: the 2D field's bleached, cracked ground on a mesh draped over the terrain. */
  private buildDrape(phone: boolean): void {
    if (typeof document === "undefined") return;
    const { cols, rows } = this.level;
    const W = cols + DRAPE_PAD * 2;
    const H = rows + DRAPE_PAD * 2;
    const cell = phone ? 40 : 56;
    const canvas = document.createElement("canvas");
    canvas.width = W * cell;
    canvas.height = H * cell;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const seg = 4;
    const geo = new THREE.PlaneGeometry(W, H, W * seg, H * seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + cols / 2;
      const z = pos.getZ(i) + rows / 2;
      pos.setXYZ(i, x, this.height(x, z) + 0.02, z);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    );
    mesh.renderOrder = 2;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.drape = { mesh, canvas, tex, art: new Weather(), cell };
  }

  private paintDrape(depth: number): void {
    const d = this.drape;
    if (!d) return;
    const g = d.canvas.getContext("2d");
    if (!g) return;
    const w = d.canvas.width;
    const h = d.canvas.height;
    g.clearRect(0, 0, w, h);
    d.art.drawGround(g, this.level, "drought", depth, { s: d.cell, offX: DRAPE_PAD * d.cell, offY: DRAPE_PAD * d.cell, dpr: 1, w, h });
    // fade out past the field, so the bleach has no hard edge
    g.globalCompositeOperation = "destination-in";
    const pad = DRAPE_PAD * d.cell;
    const fx = g.createLinearGradient(0, 0, w, 0);
    fx.addColorStop(0, "rgba(0,0,0,0)");
    fx.addColorStop(pad / w, "rgba(0,0,0,1)");
    fx.addColorStop(1 - pad / w, "rgba(0,0,0,1)");
    fx.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fx;
    g.fillRect(0, 0, w, h);
    const fy = g.createLinearGradient(0, 0, 0, h);
    fy.addColorStop(0, "rgba(0,0,0,0)");
    fy.addColorStop(pad / h, "rgba(0,0,0,1)");
    fy.addColorStop(1 - pad / h, "rgba(0,0,0,1)");
    fy.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fy;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
    d.tex.needsUpdate = true;
  }

  private setStreak(i: number, x: number, y: number, z: number): void {
    const p = this.pos!;
    const j = i * 6;
    p[j] = x;
    p[j + 1] = y;
    p[j + 2] = z;
    p[j + 3] = x - 0.06;
    p[j + 4] = y + 0.45;
    p[j + 5] = z - 0.03;
  }

  update(dt: number, wave: number): void {
    const step = Math.round(weatherDepth(Math.max(1, wave), this.level.waves.length) * 4);
    if (this.kind === "wind") return this.stepLeaves(dt);
    if (this.kind === "drought") {
      if (step !== this.depthStep) {
        this.depthStep = step;
        this.paintDrape(step / 4);
      }
      return;
    }
    if (this.kind !== "rain") return;
    if (step !== this.depthStep && this.puddles) {
      this.depthStep = step;
      this.shown = puddlesFor(this.level, step / 4);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
      this.shown.forEach((p, i) => {
        m.compose(new THREE.Vector3(p.x, this.height(p.x, p.y) + 0.025, p.y), q, new THREE.Vector3(p.r, p.r * 0.62, 1));
        this.puddles!.setMatrixAt(i, m);
      });
      this.puddles.count = this.shown.length;
      this.puddles.instanceMatrix.needsUpdate = true;
    }
    if (!this.streaks || !this.pos || !this.speed) return;
    const p = this.pos;
    const { cols, rows } = this.level;
    for (let i = 0; i < this.speed.length; i++) {
      const j = i * 6;
      const dy = this.speed[i]! * dt;
      let y = p[j + 1]! - dy;
      let x = p[j]! + dy * 0.12;
      let z = p[j + 2]!;
      if (y < 0) {
        y += 6;
        x = -3 + Math.random() * (cols + 6);
        z = -3 + Math.random() * (rows + 6);
      }
      this.setStreak(i, x, y, z);
    }
    (this.streaks.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }
}
