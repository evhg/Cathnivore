// Plan item 947: weather twists you can see on the field (2D). Rain, High wind and Drought change the rules
// (engine.ts TWISTS); this draws them: a wet sheen and puddles that grow round by round, falling streaks and splash
// rings for Rain; blown leaves and gust lines for Wind; bleached, cracked beds, dust and a heat shimmer for Drought.
// The ground part is static (kept under reduced motion); the moving particles are dropped under reduced motion.
import { hasTwist, laneCellsOf, type Level } from "./engine";

export type WeatherKind = "rain" | "wind" | "drought";

/** The level's visible weather, if any (one per level: rain over drought over wind). */
export function weatherOf(level: Pick<Level, "twists">): WeatherKind | null {
  if (hasTwist(level, "rain")) return "rain";
  if (hasTwist(level, "drought")) return "drought";
  if (hasTwist(level, "wind")) return "wind";
  return null;
}

/** The rule where it acts: how far (cells) a High wind bows a tower's throw downwind (+x) at its middle. */
export function throwBlow(kind: string, weather: WeatherKind | null): number {
  return weather === "wind" && kind === "scarecrow" ? 0.45 : 0;
}

/** The rule where it acts: bees in a hive's swarm (Rain halves their damage, so half stay home). */
export function swarmSize(weather: WeatherKind | null): number {
  return weather === "rain" ? 3 : 5;
}

/** The farm folk's macs on a rain level: a yellow oilskin, a navy cagoule, a waxed olive jacket (by folk id). */
export const MACS = ["#e3b52f", "#2f4a6a", "#5d6a3e"] as const;
export const macFor = (id: number): string => MACS[id % MACS.length]!;

/** How many moving particles each weather keeps alive (none under reduced motion). */
export const WEATHER_PARTS: Record<WeatherKind, number> = { rain: 220, wind: 72, drought: 64 };

/** The canvas's extent in field cells (the weather falls on the whole view, margins too). */
export interface CellBounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 0..1: how far into the level the weather has set in (puddles grow, cracks spread). */
export function weatherDepth(wave: number, waves: number): number {
  return waves <= 1 ? 1 : Math.max(0, Math.min(1, (wave - 1) / (waves - 1)));
}

function hash(a: number, b: number, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The lane's puddles: one on about a third of the lane's cells, each with a radius (in cells) that grows with depth. */
export function puddlesFor(level: Pick<Level, "path" | "path2" | "id">, depth: number): Array<{ x: number; y: number; r: number }> {
  const out: Array<{ x: number; y: number; r: number }> = [];
  for (const k of laneCellsOf(level)) {
    const [c, r] = k.split(",").map(Number) as [number, number];
    const h = hash(c, r, level.id);
    if (h > 0.38) continue;
    const grow = 0.6 + 0.6 * depth;
    out.push({ x: c + 0.25 + hash(r, c, 7) * 0.5, y: r + 0.3 + hash(c, r, 11) * 0.4, r: (0.2 + h * 0.3) * grow });
  }
  return out;
}

interface Part {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** where a raindrop lands (cells) */
  land: number;
  age: number;
  spin: number;
}

/** The weather's moving layer, stepped and drawn in field cells. */
export class Weather {
  parts: Part[] = [];
  splashes: Array<{ x: number; y: number; age: number }> = [];
  private seed = 1;
  private kind: WeatherKind | null = null;
  private groundKey = "";
  private ground: HTMLCanvasElement | null = null;
  /** Particles drawn on the last frame (tests read it as data-weather-parts). */
  drawn = 0;

  private rand(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }

  private spawn(kind: WeatherKind, b: CellBounds, anywhere: boolean): Part {
    const r = () => this.rand();
    const cw = b.x1 - b.x0;
    const ch = b.y1 - b.y0;
    if (kind === "rain") {
      const land = b.y0 + r() * ch;
      return { x: b.x0 - 1 + r() * (cw + 1), y: anywhere ? land - r() * 3 : b.y0 - 0.6 - r() * 1.2, vx: 1.1, vy: 9 + r() * 3, land, age: 0, spin: 0 };
    }
    if (kind === "wind") {
      // leaves and gust lines (every fourth part) blow left to right across the field
      return { x: anywhere ? b.x0 + r() * cw : b.x0 - 0.5 - r() * 2, y: b.y0 + r() * ch, vx: 2.2 + r() * 1.6, vy: (r() - 0.5) * 0.4, land: 0, age: r() * 10, spin: r() * 6 };
    }
    // drought: dust motes drifting up and along
    return { x: b.x0 + r() * cw, y: anywhere ? b.y0 + r() * ch : b.y1 + 0.2, vx: 0.25 + r() * 0.2, vy: -(0.2 + r() * 0.25), land: 0, age: r() * 10, spin: r() * 6 };
  }

  step(kind: WeatherKind | null, dt: number, b: CellBounds, reduced: boolean): void {
    if (kind !== this.kind) {
      this.kind = kind;
      this.parts = [];
      this.splashes = [];
    }
    if (!kind || reduced) {
      this.parts = [];
      this.splashes = [];
      return;
    }
    const want = WEATHER_PARTS[kind];
    while (this.parts.length < want) this.parts.push(this.spawn(kind, b, true));
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i]!;
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (kind === "wind") p.y += Math.sin(p.age * 2.4 + p.spin) * 0.25 * dt;
      if (kind === "drought") p.x += Math.sin(p.age * 1.3 + p.spin) * 0.12 * dt;
      const gone =
        kind === "rain" ? p.y >= p.land : kind === "wind" ? p.x > b.x1 + 0.6 : p.y < b.y0 - 0.4 || p.x > b.x1 + 0.4;
      if (gone) {
        if (kind === "rain" && this.splashes.length < 48) {
          this.splashes.push({ x: p.x, y: p.land, age: 0 });
        }
        this.parts[i] = this.spawn(kind, b, false);
      }
    }
    for (const sp of this.splashes) sp.age += dt;
    this.splashes = this.splashes.filter((sp) => sp.age < 0.35);
  }

  /** The static part, under the pieces: rain's wet sheen and puddles, drought's bleached and cracked beds. */
  drawGround(
    ctx: CanvasRenderingContext2D,
    level: Level,
    kind: WeatherKind | null,
    depth: number,
    view: { s: number; offX: number; offY: number; dpr: number; w: number; h: number },
  ): void {
    if (!kind || kind === "wind") return;
    const { s, offX, offY, dpr, w, h } = view;
    const step = Math.round(depth * 4);
    const key = `${level.id}:${kind}:${step}:${s}:${offX}:${offY}:${w}x${h}:${dpr}`;
    if (key !== this.groundKey) {
      const c = (this.ground ??= document.createElement("canvas"));
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      const g = c.getContext("2d");
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const X = (v: number) => offX + v * s;
      const Y = (v: number) => offY + v * s;
      const d = step / 4;
      if (kind === "rain") {
        // wet: the field darkens and cools, a little more as the rain sets in. A multiply, so the pale road and the
        // beds darken by the same factor and the lane keeps its 3:1 over the plots (item 974; a dark blue wash
        // closed it to 2.9:1)
        // (the tint goes straight onto the field in `tint`: a blend on this transparent layer would do nothing)
        // a sheen across the lane: a pale streak along each lane cell's top edge
        for (const k of laneCellsOf(level)) {
          const [cc, rr] = k.split(",").map(Number) as [number, number];
          const sheen = g.createLinearGradient(X(cc), Y(rr), X(cc + 1), Y(rr + 1));
          sheen.addColorStop(0, "rgba(200, 222, 240, 0.0)");
          sheen.addColorStop(0.45, "rgba(200, 222, 240, 0.24)");
          sheen.addColorStop(1, "rgba(200, 222, 240, 0.0)");
          g.fillStyle = sheen;
          g.fillRect(X(cc), Y(rr), s, s);
        }
        // puddles: dark water with a sky-pale rim and a highlight
        for (const p of puddlesFor(level, d)) {
          g.fillStyle = "rgba(52, 74, 98, 0.72)";
          g.beginPath();
          g.ellipse(X(p.x), Y(p.y), p.r * s, p.r * s * 0.55, 0, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = "rgba(196, 218, 236, 0.55)";
          g.lineWidth = Math.max(1, s * 0.02);
          g.stroke();
          g.fillStyle = "rgba(226, 238, 248, 0.5)";
          g.beginPath();
          g.ellipse(X(p.x - p.r * 0.3), Y(p.y - p.r * 0.18), p.r * s * 0.35, p.r * s * 0.1, -0.2, 0, Math.PI * 2);
          g.fill();
        }
      } else {
        // drought: the beds bleach and warm, and crack in plates that spread round by round. Bleached as colour
        // drained (a saturation pass) and warmed by a multiply, not a cream wash, which lifted the beds toward the
        // pale road (item 974: 2.25:1)
        // (the tint goes straight onto the field in `tint`)
        const lane = laneCellsOf(level);
        g.strokeStyle = "rgba(92, 60, 30, 0.55)";
        g.lineWidth = Math.max(1, s * 0.022);
        g.lineCap = "round";
        for (let rr = 0; rr < level.rows; rr++) {
          for (let cc = 0; cc < level.cols; cc++) {
            const hc = hash(cc, rr, level.id + 3);
            if (hc > 0.35 + 0.5 * d) continue;
            const onLane = lane.has(`${cc},${rr}`);
            const n = onLane ? 2 : 3;
            for (let i = 0; i < n; i++) {
              let x = cc + 0.15 + hash(cc, rr, i * 13) * 0.7;
              let y = rr + 0.15 + hash(rr, cc, i * 29) * 0.7;
              g.beginPath();
              g.moveTo(X(x), Y(y));
              let a = hash(cc + i, rr, 5) * Math.PI * 2;
              for (let j = 0; j < 3; j++) {
                a += (hash(cc, rr + j, i + 41) - 0.5) * 1.6;
                x += Math.cos(a) * 0.14;
                y += Math.sin(a) * 0.14;
                g.lineTo(X(x), Y(y));
              }
              g.stroke();
            }
          }
        }
      }
      this.groundKey = key;
    }
    this.tint(ctx, kind, step / 4, w, h);
    if (this.ground) ctx.drawImage(this.ground, 0, 0, w, h);
  }

  /** The weather's colour over the field so far: blends that scale the road and the beds alike. */
  private tint(ctx: CanvasRenderingContext2D, kind: WeatherKind, d: number, w: number, h: number): void {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const W = ctx.canvas.width, H = ctx.canvas.height;
    void w;
    void h;
    if (kind === "rain") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(120, 146, 184, ${(0.42 + 0.12 * d).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    } else if (kind === "drought") {
      ctx.globalCompositeOperation = "saturation";
      ctx.fillStyle = `rgba(150, 140, 120, ${(0.4 + 0.12 * d).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = `rgba(255, 226, 172, ${(0.5 + 0.12 * d).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  /** The moving part, over the pieces. Returns how many particles were drawn. */
  drawOver(
    ctx: CanvasRenderingContext2D,
    level: Level,
    kind: WeatherKind | null,
    t: number,
    X: (v: number) => number,
    Y: (v: number) => number,
    s: number,
  ): number {
    let n = 0;
    if (!kind) return (this.drawn = 0);
    ctx.save();
    if (kind === "rain") {
      // each streak twice: a faint slate under-stroke (so it reads on the pale lane) under a pale one
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const p of this.parts) {
        const len = 0.42;
        ctx.moveTo(X(p.x), Y(p.y));
        ctx.lineTo(X(p.x - (len * p.vx) / p.vy), Y(p.y - len));
        n++;
      }
      ctx.strokeStyle = "rgba(30, 44, 64, 0.22)";
      ctx.lineWidth = Math.max(2, s * 0.04);
      ctx.stroke();
      ctx.strokeStyle = "rgba(226, 238, 250, 0.78)";
      ctx.lineWidth = Math.max(1, s * 0.02);
      ctx.stroke();
      ctx.strokeStyle = "rgba(224, 238, 250, 0.7)";
      for (const sp of this.splashes) {
        const k = sp.age / 0.35;
        ctx.globalAlpha = 1 - k;
        ctx.beginPath();
        ctx.ellipse(X(sp.x), Y(sp.y), s * (0.04 + 0.12 * k), s * (0.02 + 0.06 * k), 0, 0, Math.PI * 2);
        ctx.stroke();
        n++;
      }
      ctx.globalAlpha = 1;
    } else if (kind === "wind") {
      const leaf = ["#c9822f", "#a35b24", "#d8b14a", "#7f8f34"];
      this.parts.forEach((p, i) => {
        if (i % 4 === 0) {
          // a gust line: a pale curved stroke
          ctx.strokeStyle = "rgba(255, 252, 240, 0.6)";
          ctx.lineWidth = Math.max(1.5, s * 0.03);
          ctx.beginPath();
          ctx.moveTo(X(p.x - 1.2), Y(p.y));
          ctx.quadraticCurveTo(X(p.x - 0.5), Y(p.y - 0.2), X(p.x), Y(p.y - 0.04));
          ctx.stroke();
        } else {
          ctx.save();
          ctx.translate(X(p.x), Y(p.y));
          ctx.rotate(p.age * 5 + p.spin);
          ctx.fillStyle = leaf[i % leaf.length]!;
          ctx.strokeStyle = "rgba(60, 40, 20, 0.6)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.11, s * 0.05, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-s * 0.1, 0);
          ctx.lineTo(s * 0.1, 0);
          ctx.stroke();
          ctx.restore();
        }
        n++;
      });
    } else {
      // heat shimmer: faint wavering bands over the field (moving, so none under reduced motion), and dust motes
      if (this.parts.length) ctx.strokeStyle = "rgba(255, 246, 220, 0.16)";
      ctx.lineWidth = Math.max(1, s * 0.05);
      for (let b = 0; this.parts.length && b < level.rows; b += 2) {
        ctx.beginPath();
        for (let x = 0; x <= level.cols; x += 0.25) {
          const y = b + 0.5 + Math.sin(x * 3 + t * 2.4 + b) * 0.05;
          if (x === 0) ctx.moveTo(X(x), Y(y));
          else ctx.lineTo(X(x), Y(y));
        }
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(214, 178, 120, 0.7)";
      for (const p of this.parts) {
        ctx.beginPath();
        ctx.arc(X(p.x), Y(p.y), Math.max(1, s * 0.022), 0, Math.PI * 2);
        ctx.fill();
        n++;
      }
    }
    ctx.restore();
    return (this.drawn = n);
  }
}
