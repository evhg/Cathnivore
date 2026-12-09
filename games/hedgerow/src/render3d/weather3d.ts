// Plan item 947: the weather twists in 3D. Rain: falling streaks (one LineSegments draw), puddles on the lane that grow
// round by round (one InstancedMesh); index.ts cools and dims the light. The streaks stop under reduced motion; the
// puddles stay. Wind and drought keep the 3D field's own gusts and light for now.
import * as THREE from "three";
import type { Level } from "../engine";
import { puddlesFor, weatherDepth, type WeatherKind } from "../weather";

export class Weather3D {
  readonly group = new THREE.Group();
  private streaks: THREE.LineSegments | null = null;
  private pos: Float32Array | null = null;
  private speed: Float32Array | null = null;
  private puddles: THREE.InstancedMesh | null = null;
  private shown: Array<{ x: number; y: number; r: number }> = [];
  private depthStep = -1;
  /** Streaks drawn (tests read it as data-weather-parts). */
  drawn = 0;

  constructor(
    private level: Level,
    readonly kind: WeatherKind | null,
    reduced: boolean,
    phone: boolean,
    private height: (x: number, z: number) => number,
  ) {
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
    if (this.kind !== "rain") return;
    const step = Math.round(weatherDepth(Math.max(1, wave), this.level.waves.length) * 4);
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
