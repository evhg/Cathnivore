// The level select as a journey across Marrow: one painted scene per act, then its ten levels as stops on
// a winding trail (two rows of five, the second running back the other way), the boss at the end. Cath
// stands on the next level to play. Buttons keep the `level` class and `data-level` for tests.

import { playDepart } from "./sound";
import { endlessUnlocked } from "./endless";
import { cathSvg } from "../../../shared/cath/cath";
import { ENEMIES, TOWERS, TWISTS, isFleet, type EnemyKind, type Level, type TowerKind } from "./engine";
import { countersFor, needsUpgrade, traitsOf } from "./intro";
import { towerRole } from "./roles";
import { enemyIcon, towerIcon } from "./icons";
import { driverFace } from "./fleetfaces";
import { briefExpression } from "./brief";
import { startPlatePreview, type PlatePreview } from "./platepreview";
import { openActs } from "./unlocks";
import { landState, stopLandSvg } from "./stopland";
import { stopArtKey, stopArtSvg, stopSky } from "./stopart";
import { actProps, scenerySpots, settle } from "./scenery";
import { isUnlocked, medalsOf, remixMedalsOf, DIFFICULTY_MEDALS, REMIX_MEDALS, type SaveData } from "./store";

// ---- Act scenes: one painted backdrop per act ----
// Each act is a storybook painting on a 480×300 canvas: a graded sky with a sun or moon glow, three to five
// landscape bands that get paler and bluer with distance, the act's set piece around the middle, foreground
// detail, a light paper grain and a soft vignette. The story dialog shows the whole canvas ("story"); the map's
// act banner shows a 150-unit band around the set piece ("banner"), so both crops stay composed.

const SW = 480;
const SH = 300;
let sceneSeq = 0;
/** Plan item 766: the level card's 3D still is lifted by this gamma (feComponentTransfer), one filter per plate. */
export const STILL_GAMMA = 0.7;
let stillLifts = 0;

type Stop = [number, string, number?];
type Pt = [number, number];
type Leaf = { trunk: string; dark: string; mid: string; light: string };

const f = (v: number): string => String(Math.round(v * 10) / 10);

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const stopsSvg = (stops: Stop[]): string =>
  stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? "" : ` stop-opacity="${a}"`}/>`).join("");

/** Collects the scene's defs (deduplicated, ids unique to this call) and holds its seeded random source. */
class Brush {
  readonly defs: string[] = [];
  private readonly cache = new Map<string, string>();
  private k = 0;
  private readonly rand: () => number;
  constructor(
    private readonly pre: string,
    seed: number,
  ) {
    this.rand = mulberry(seed);
  }
  r(a = 0, b = 1): number {
    return a + (b - a) * this.rand();
  }
  def(key: string, make: (id: string) => string): string {
    let id = this.cache.get(key);
    if (!id) {
      id = `${this.pre}${this.k++}`;
      this.cache.set(key, id);
      this.defs.push(make(id));
    }
    return id;
  }
  /** A linear gradient in the shape's own box (top to bottom by default). */
  lin(stops: Stop[], x2 = 0, y2 = 1, x1 = 0, y1 = 0): string {
    const id = this.def(`l${JSON.stringify(stops)}${x1},${y1},${x2},${y2}`, (i) => `<linearGradient id="${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stopsSvg(stops)}</linearGradient>`);
    return `url(#${id})`;
  }
  /** A radial gradient in the shape's own box. */
  rad(stops: Stop[], cx = 0.5, cy = 0.5, r = 0.5): string {
    const id = this.def(`r${JSON.stringify(stops)}${cx},${cy},${r}`, (i) => `<radialGradient id="${i}" cx="${cx}" cy="${cy}" r="${r}">${stopsSvg(stops)}</radialGradient>`);
    return `url(#${id})`;
  }
}

/** A smooth Catmull-Rom curve through the points. */
function curve(pts: Pt[]): string {
  const p = pts;
  let d = `M${f(p[0]![0])} ${f(p[0]![1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i]!;
    const p1 = p[i]!;
    const p2 = p[i + 1]!;
    const p3 = p[i + 2] ?? p2;
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** A rolling height line: base plus a few seeded sines. */
function roll(b: Brush, base: number, amp: number, scale = 1): (x: number) => number {
  const p1 = b.r(0, 6.3);
  const p2 = b.r(0, 6.3);
  const p3 = b.r(0, 6.3);
  return (x) => base + amp * (0.55 * Math.sin(x / (70 * scale) + p1) + 0.3 * Math.sin(x / (31 * scale) + p2) + 0.15 * Math.sin(x / (13 * scale) + p3));
}

/** A landscape band whose top follows y(x), filled down past the bottom edge. */
function land(y: (x: number) => number, fill: string, extra = "", step = 20, x0 = -20, x1 = SW + 20): string {
  return `<path d="${landD(y, step, x0, x1)}" fill="${fill}"${extra}/>`;
}

/** Many small discs as one path (flowers, stars, pebbles, blossom). */
function dots(pts: [number, number, number][]): string {
  return pts.map(([x, y, r]) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`).join("");
}

function scatter(b: Brush, n: number, x0: number, x1: number, y0: number, y1: number, r0: number, r1: number, above?: (x: number) => number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const x = b.r(x0, x1);
    let y = b.r(y0, y1);
    const r = b.r(r0, r1);
    if (above) y = Math.max(y, above(x) + r + 1);
    out.push([x, y, r]);
  }
  return out;
}

const dotPath = (pts: [number, number, number][], fill: string, opacity = 1): string =>
  pts.length ? `<path d="${dots(pts)}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>` : "";

/** A soft glow (sun, moon, lantern) as a radial-gradient disc. */
function glow(b: Brush, x: number, y: number, r: number, color: string, a = 0.9): string {
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${b.rad([[0, color, a], [0.35, color, a * 0.45], [1, color, 0]])}"/>`;
}

/**
 * Plan item 441: an inked sun, not an airbrushed glow: the halo as three flat rings (each a step fainter), the disc
 * ringed by a thin warm line. The feathered radial glow read as a photograph's flare once the banner magnified it.
 */
function inkSun(x: number, y: number, r: number, halo: string, disc: string): string {
  const ring = (k: number, a: number) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * k)}" fill="${halo}" opacity="${a}"/>`;
  return ring(4.6, 0.16) + ring(3, 0.22) + ring(1.9, 0.32) + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${disc}" stroke="#e7b95c" stroke-width=".8"/>`;
}

/** A painterly cumulus: puffs under one top-lit gradient, a flat clipped base, a lit rim toward the sun. */
function cloud(b: Brush, x: number, y: number, w: number, light: string, shade: string, opacity = 1, lx = -1, flat = true): string {
  const h = w * 0.38;
  const g = b.def(`cg${x},${y},${w}`, (id) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(y - h)}" x2="0" y2="${f(y)}"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${light}"/><stop offset="1" stop-color="${shade}"/></linearGradient>`);
  const c = b.def(`cc${x},${y},${w}`, (id) => `<clipPath id="${id}"><rect x="${f(x - w)}" y="${f(y - h * 2)}" width="${f(w * 2)}" height="${f(h * 2 + w * 0.03)}"/></clipPath>`);
  const n = 5 + Math.floor(w / 36);
  let o = flat ? `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w * 0.46)}" ry="${f(w * 0.03)}" fill="${shade}"/>` : "";
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const env = Math.pow(1 - 4 * t * t, 0.6);
    const r = w * (0.07 + 0.12 * env) * b.r(0.85, 1.12);
    puffs.push([x + t * w * 0.86, y - r * 0.6 - env * w * 0.06, r]);
  }
  for (let i = 0; i < 3; i++) {
    const cx = x + (i - 1) * w * 0.17 + b.r(-0.04, 0.04) * w;
    const r = w * (i === 1 ? 0.16 : 0.12) * b.r(0.9, 1.1);
    puffs.push([cx, y - w * 0.13 - r * 0.7, r]);
  }
  // Plan item 441: an ink line round the whole cloud (stroked under the fills, so only its outer half shows), as
  // bigCloud's; the billows' fills come in the same order as before, so the seeded shapes are unchanged.
  const ring = puffs.map(([cx, cy, r]) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`).join("");
  o += `<path d="${ring}" fill="none" stroke="${shade}" stroke-width="${f(Math.max(0.8, w * 0.012))}" stroke-opacity=".85" stroke-linejoin="round"/>`;
  for (const [cx, cy, r] of puffs) o += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="url(#${g})"/>`;
  o += `<ellipse cx="${f(x + lx * w * 0.14)}" cy="${f(y - w * 0.27)}" rx="${f(w * 0.12)}" ry="${f(w * 0.07)}" fill="${light}" opacity=".7"/>`;
  return `<g opacity="${opacity}"${flat ? ` clip-path="url(#${c})"` : ""}>${o}</g>`;
}

/** A long soft stratus layer, flat-bottomed and gently lit from above. */
function stratus(b: Brush, x: number, y: number, w: number, light: string, shade: string, a = 0.9): string {
  const n = 6;
  let o = "";
  const fill = b.lin([[0, light], [1, shade]]);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const rx = w * b.r(0.12, 0.2);
    o += `<ellipse cx="${f(x + t * w * 0.8)}" cy="${f(y - b.r(2, 5))}" rx="${f(rx)}" ry="${f(rx * b.r(0.18, 0.28))}" fill="${fill}"/>`;
  }
  return `<g opacity="${a}">${o}<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w / 2)}" ry="${f(w * 0.025)}" fill="${shade}"/></g>`;
}

/** A ribbon (river, creek, lane, boardwalk) through centre points [x, y, half-width], drawn far to near. */
function ribbon(pts: [number, number, number][]): string {
  const left = curve(pts.map(([x, y, w]) => [x - w, y] as Pt));
  const right = curve(pts.slice().reverse().map(([x, y, w]) => [x + w, y] as Pt)).replace(/^M/, "L");
  return `${left}${right}Z`;
}

/** A thin high streak of cloud. */
const streak = (b: Brush, x: number, y: number, w: number, color: string, a = 0.6): string =>
  `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w / 2)}" ry="${f(Math.max(2.5, w * 0.045))}" fill="${b.rad([[0, color, a], [0.6, color, a * 0.7], [1, color, 0]])}"/>`;

/** A leafy mass: a circle whose edge is a ring of small bulges, so crowns read as foliage, not balls. */
function leafBlob(b: Brush, cx: number, cy: number, r: number, squash = 0.92): string {
  const n = Math.max(7, Math.round(r / 2.2));
  const a0 = b.r(0, 6.28);
  let d = "";
  let prev: Pt | null = null;
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    const rr = r * (i === n ? 1 : b.r(0.88, 1.04));
    const p: Pt = [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * squash];
    if (!prev) d += `M${f(p[0])} ${f(p[1])}`;
    else {
      const am = a - Math.PI / n;
      const k = r * b.r(1.12, 1.24);
      d += `Q${f(cx + Math.cos(am) * k)} ${f(cy + Math.sin(am) * k * squash)} ${f(p[0])} ${f(p[1])}`;
    }
    prev = p;
  }
  return d + "Z";
}

/** A broadleaf tree: cast shadow, tapered trunk, a dark leafy crown and lighter masses toward the light (lx = -1 lit from the left). */
function tree(b: Brush, x: number, y: number, s: number, p: Leaf, lx: number, shadow = 1, blossom?: string): string {
  let o = `<ellipse cx="${f(x - lx * s * 0.7 * shadow)}" cy="${f(y + 0.5)}" rx="${f(s * (0.6 + 0.8 * shadow))}" ry="${f(s * 0.14)}" fill="#14180c" opacity=".24"/>`;
  o += `<path d="M${f(x - s * 0.12)} ${f(y)}Q${f(x - s * 0.04)} ${f(y - s * 0.6)} ${f(x - s * 0.2)} ${f(y - s * 1.2)}L${f(x + s * 0.18)} ${f(y - s * 1.2)}Q${f(x + s * 0.05)} ${f(y - s * 0.6)} ${f(x + s * 0.12)} ${f(y)}Z" fill="${p.trunk}"/>`;
  const cy = y - s * 1.5;
  const blobs = (list: [number, number, number][]): string =>
    list.map(([dx, dy, r]) => leafBlob(b, x + dx * s + b.r(-0.05, 0.05) * s, cy + dy * s + b.r(-0.05, 0.05) * s, r * s * b.r(0.92, 1.08))).join("");
  o += `<path d="${blobs([[-0.5, 0.2, 0.5], [0.5, 0.18, 0.5], [0, -0.25, 0.62], [0, 0.25, 0.55]])}" fill="${p.dark}"/>`;
  o += `<path d="${blobs([[lx * 0.3 - 0.05, -0.2, 0.4], [lx * 0.05 + 0.12, -0.4, 0.3], [lx * 0.5, 0.05, 0.3]])}" fill="${p.mid}"/>`;
  o += `<path d="${blobs([[lx * 0.38, -0.44, 0.17], [lx * 0.6, -0.1, 0.13]])}" fill="${p.light}" opacity=".9"/>`;
  if (s > 9) o += dotPath(scatter(b, Math.round(s * 0.6), x + lx * s * 0.1 - s * 0.5, x + lx * s * 0.1 + s * 0.5, cy - s * 0.75, cy, s * 0.025, s * 0.05), p.light, 0.7);
  if (blossom) o += dotPath(scatter(b, 14, x - s * 0.8, x + s * 0.8, cy - s * 0.7, cy + s * 0.55, s * 0.05, s * 0.09), blossom, 0.95);
  return o;
}

/** A tall poplar or cypress: dark spindle with a lit flank. */
function poplar(x: number, y: number, h: number, p: Leaf, lx: number): string {
  const w = h * 0.17;
  return `<ellipse cx="${f(x - lx * h * 0.3)}" cy="${f(y)}" rx="${f(h * 0.35)}" ry="${f(h * 0.04)}" fill="#14180c" opacity=".2"/>` +
    `<path d="M${f(x)} ${f(y - h)}C${f(x + w * 1.3)} ${f(y - h * 0.6)} ${f(x + w)} ${f(y - h * 0.1)} ${f(x)} ${f(y)}C${f(x - w)} ${f(y - h * 0.1)} ${f(x - w * 1.3)} ${f(y - h * 0.6)} ${f(x)} ${f(y - h)}Z" fill="${p.dark}"/>` +
    `<path d="M${f(x)} ${f(y - h)}C${f(x + lx * w * 1.2)} ${f(y - h * 0.6)} ${f(x + lx * w * 0.9)} ${f(y - h * 0.2)} ${f(x + lx * w * 0.2)} ${f(y - h * 0.08)}C${f(x + lx * w * 0.3)} ${f(y - h * 0.4)} ${f(x + lx * w * 0.2)} ${f(y - h * 0.7)} ${f(x)} ${f(y - h)}Z" fill="${p.mid}"/>`;
}

/** A row of hedge from (x1,y1) to (x2,y2): bumpy dark mass, a lit top, a shadow at the foot. */
function hedge(b: Brush, x1: number, y1: number, x2: number, y2: number, h: number, p: Leaf): string {
  const n = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / (h * 1.1)));
  const at = (t: number): Pt => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  let top = `M${f(x1)} ${f(y1)}`;
  let hi = "";
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i / n);
    const [bx, by] = at((i + 1) / n);
    const k = h * b.r(0.9, 1.35);
    top += `C${f(ax)} ${f(ay - k)} ${f(bx)} ${f(by - k)} ${f(bx)} ${f(by)}`;
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2 - h * 0.62;
    hi += `M${f(mx - h * 0.35)} ${f(my + h * 0.15)}q${f(h * 0.35)} ${f(-h * 0.4)} ${f(h * 0.7)} 0z`;
  }
  return `<path d="M${f(x1)} ${f(y1 + 1)}L${f(x2)} ${f(y2 + 1)}l${f(-h * 0.4)} ${f(h * 0.35)}L${f(x1 - h * 0.4)} ${f(y1 + h * 0.35)}Z" fill="#14180c" opacity=".2"/>` +
    `<path d="${top}L${f(x2)} ${f(y2 + 1.5)}L${f(x1)} ${f(y1 + 1.5)}Z" fill="${p.dark}"/>` +
    `<path d="${hi}" fill="${p.mid}" opacity=".9"/>`;
}

/** A dry-stone wall along the points: grey body, lit coping, dark joints. */
function stoneWall(pts: Pt[], w: number, body = "#a39c88", lit = "#d8d1bd", joint = "#5f594c"): string {
  const d = curve(pts);
  return `<path d="${d}" fill="none" stroke="#2a2418" stroke-opacity=".18" stroke-width="${f(w * 1.4)}" stroke-linecap="round" transform="translate(${f(w * 0.3)} ${f(w * 0.45)})"/>` +
    `<path d="${d}" fill="none" stroke="${body}" stroke-width="${f(w)}" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="${joint}" stroke-width="${f(w)}" stroke-dasharray="0.6 ${f(w * 0.9)} 0.5 ${f(w * 0.6)}" opacity=".45"/>` +
    `<path d="${d}" fill="none" stroke="${lit}" stroke-width="${f(w * 0.32)}" stroke-linecap="round" transform="translate(0 ${f(-w * 0.32)})"/>`;
}

interface HouseOpts {
  w: number;
  h: number;
  e: number;
  rh: number;
  wall: string;
  wallShade: string;
  roof: string;
  roofDark: string;
  win?: string;
  frame?: string;
  cols?: number;
  rows?: number;
  chimney?: boolean;
  smoke?: string;
  door?: string;
  flip?: boolean;
  courses?: string;
  thatch?: boolean;
}

/** A gabled building in a storybook oblique view: lit facade, shaded gable end, tiled roof, lit windows. */
function house(b: Brush, x: number, y: number, o: HouseOpts): string {
  const { w, h, e, rh } = o;
  const eaveY = y - h;
  const ry = eaveY - e * 0.15 - rh;
  const gx = x + w;
  let s = `<path d="M${f(x - 2)} ${f(y)}L${f(gx + e + 4)} ${f(y - e * 0.3)}L${f(gx + e + 14)} ${f(y + 3)}L${f(x + 6)} ${f(y + 4)}Z" fill="#1a160c" opacity=".22"/>`;
  s += `<rect x="${f(x)}" y="${f(eaveY)}" width="${f(w)}" height="${f(h)}" fill="${b.lin([[0, o.wall], [1, o.wallShade, 1]], 0, 1)}"/>`;
  if (o.courses) {
    let c = "";
    for (let i = 0; i < Math.round(w * h / 28); i++) {
      const cx = b.r(x + 1, gx - 4);
      const cy = b.r(eaveY + 2, y - 1);
      c += `M${f(cx)} ${f(cy)}h${f(b.r(2, 4))}`;
    }
    s += `<path d="${c}" stroke="${o.courses}" stroke-width=".7" opacity=".55"/>`;
  }
  s += `<path d="M${f(gx)} ${f(y)}L${f(gx)} ${f(eaveY)}L${f(gx + e / 2)} ${f(ry)}L${f(gx + e)} ${f(eaveY - e * 0.3)}L${f(gx + e)} ${f(y - e * 0.3)}Z" fill="${o.wallShade}"/>`;
  s += `<rect x="${f(x)}" y="${f(eaveY)}" width="${f(w)}" height="${f(Math.max(2, h * 0.12))}" fill="#1a1208" opacity=".22"/>`;
  const roofD = `M${f(x - 3)} ${f(eaveY + 1)}L${f(gx + 1)} ${f(eaveY + 1)}L${f(gx + e / 2 + 1)} ${f(ry)}L${f(x + e / 2 - 3)} ${f(ry)}Z`;
  s += `<path d="${roofD}" fill="${b.lin([[0, o.roof], [1, o.roofDark]], 0, 1)}"/>`;
  let tiles = "";
  const n = Math.max(3, Math.round((eaveY - ry) / 3.2));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const yy = eaveY + 1 - t * (eaveY + 1 - ry);
    tiles += `M${f(x - 3 + t * e / 2)} ${f(yy)}H${f(gx + 1 + t * e / 2)}`;
  }
  if (o.thatch) {
    for (let xx = x; xx < gx; xx += 2.4) tiles += `M${f(xx - 2)} ${f(eaveY)}l${f(e / 2)} ${f(ry - eaveY)}`;
  }
  s += `<path d="${tiles}" stroke="${o.roofDark}" stroke-width=".6" opacity=".55"/>`;
  s += `<path d="M${f(gx + 1)} ${f(eaveY + 1)}L${f(gx + e / 2 + 1)} ${f(ry)}L${f(gx + e + 2)} ${f(eaveY - e * 0.3 + 1)}" fill="none" stroke="${o.roofDark}" stroke-width="2.2" stroke-linejoin="round"/>`;
  s += `<path d="M${f(x + e / 2 - 3)} ${f(ry)}H${f(gx + e / 2 + 1)}" stroke="#fff" stroke-opacity=".28" stroke-width=".8"/>`;
  // windows
  const cols = o.cols ?? 3;
  const rows = o.rows ?? (h > 22 ? 2 : 1);
  const ww = Math.min(6, w / (cols * 2.4));
  const wh = ww * 1.25;
  let panes = "";
  let bars = "";
  const doorAt = Math.floor(cols / 2);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === rows - 1 && c === doorAt && o.door) continue;
      const wx = x + (w / cols) * (c + 0.5) - ww / 2;
      const wy = eaveY + h * 0.18 + r * ((h * 0.75) / rows);
      panes += `M${f(wx)} ${f(wy)}h${f(ww)}v${f(wh)}h${f(-ww)}Z`;
      bars += `M${f(wx + ww / 2)} ${f(wy)}v${f(wh)}M${f(wx)} ${f(wy + wh / 2)}h${f(ww)}M${f(wx - 0.6)} ${f(wy + wh + 0.4)}h${f(ww + 1.2)}`;
    }
  }
  s += `<path d="${panes}" fill="${o.win ?? "#ffd98a"}" stroke="${o.frame ?? "#f4ecdc"}" stroke-width=".7"/>`;
  s += `<path d="${bars}" stroke="${o.frame ?? "#f4ecdc"}" stroke-width=".55"/>`;
  if (o.door) {
    const dw = Math.min(7, w / cols * 0.6);
    const dx = x + (w / cols) * (doorAt + 0.5) - dw / 2;
    s += `<path d="M${f(dx)} ${f(y)}v${f(-dw * 1.5)}a${f(dw / 2)} ${f(dw / 2)} 0 0 1 ${f(dw)} 0v${f(dw * 1.5)}Z" fill="${o.door}"/>`;
  }
  // gable window
  s += `<circle cx="${f(gx + e / 2)}" cy="${f(eaveY - e * 0.15 + 1)}" r="${f(Math.min(2.4, e * 0.09))}" fill="${o.win ?? "#ffd98a"}" opacity=".9"/>`;
  if (o.chimney !== false) {
    const cx = x + w * 0.72 + e / 2;
    s += `<path d="M${f(cx)} ${f(ry + 1)}v-9h6v${f(9)}Z" fill="${o.wallShade}"/><path d="M${f(cx - 1)} ${f(ry - 8)}h8v-2h-8Z" fill="${o.roofDark}"/>`;
    if (o.smoke) {
      let sm = "";
      for (let i = 0; i < 6; i++) sm += `<circle cx="${f(cx + 3 + i * i * 1.1 + i * 2)}" cy="${f(ry - 13 - i * 6.5)}" r="${f(2.2 + i * 1.3)}" fill="${o.smoke}" opacity="${f(0.75 - i * 0.11)}"/>`;
      s += sm;
    }
  }
  if (o.flip) return `<g transform="translate(${f(2 * x + w)} 0) scale(-1 1)">${s}</g>`;
  return s;
}

function sheep(b: Brush, x: number, y: number, s: number): string {
  const dir = b.r() < 0.5 ? -1 : 1;
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(dir * s)} ${f(s)})"><ellipse cx="-1" cy="0.6" rx="5.5" ry="1.1" fill="#1a160c" opacity=".25"/><path d="M-2.6 -.5v2.2M2.2 -.5v2.2" stroke="#3a3330" stroke-width="1"/><ellipse cx="0" cy="-2.4" rx="4.4" ry="2.9" fill="#d6cdb9"/><ellipse cx="-.5" cy="-3.3" rx="3.3" ry="1.7" fill="#fbf7ec"/><ellipse cx="4.4" cy="-3.2" rx="1.5" ry="1.15" fill="#3a3330"/></g>`;
}

const WATER_ACTS = new Set(["Saltmarsh", "Rivermead", "Shingle Bay"]);
/** Plan item 496: an act banner's ambient layer (a flock, glints on water, a cloud shadow), each `[data-ambient]`. */
function actAmbient(place: string): HTMLElement {
  const box = document.createElement("div");
  box.className = "act-ambient";
  box.setAttribute("aria-hidden", "true");
  const tick = (x: number, y: number, k: number) => `M${x - k} ${y - k * 0.3}q${k * 0.5} ${-k * 0.45} ${k} ${k * 0.3}q${k * 0.5} ${-k * 0.75} ${k} ${-k * 0.3}`;
  const flock = `<svg viewBox="0 0 40 16"><path d="${tick(8, 9, 3.2)}${tick(17, 5, 2.6)}${tick(25, 10, 2.9)}${tick(33, 7, 2.2)}" fill="none" stroke="#3b3340" stroke-width="1.1" stroke-linecap="round"/></svg>`;
  let html = `<span class="amb-flock" data-ambient="flock">${flock}</span><span class="amb-cloud" data-ambient="cloud"></span>`;
  if (WATER_ACTS.has(place)) html += `<span class="amb-glints" data-ambient="glints"><i></i><i></i><i></i><i></i></span>`;
  box.innerHTML = html;
  ambientWatch(box);
  return box;
}

/** Plan item 496: the act banners' loops run only while their act is on screen. */
let ambientObserver: IntersectionObserver | null = null;
function ambientWatch(el: HTMLElement): void {
  if (typeof IntersectionObserver === "undefined") {
    el.toggleAttribute("data-live", true);
    return;
  }
  ambientObserver ??= new IntersectionObserver((entries) => {
    for (const e of entries) (e.target as HTMLElement).toggleAttribute("data-live", e.isIntersecting);
  });
  ambientObserver.observe(el);
}

/** Birds as little ticks: one path. */
function birds(b: Brush, n: number, x0: number, x1: number, y0: number, y1: number, s: number, color = "#3b3340"): string {
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = b.r(x0, x1);
    const y = b.r(y0, y1);
    const k = s * b.r(0.7, 1.2);
    d += `M${f(x - k)} ${f(y - k * 0.3)}q${f(k * 0.5)} ${f(-k * 0.45)} ${f(k)} ${f(k * 0.3)}q${f(k * 0.5)} ${f(-k * 0.75)} ${f(k)} ${f(-k * 0.3)}`;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(Math.max(0.7, s * 0.28))}" stroke-linecap="round"/>`;
}

/** Grass blades or reeds as strokes in one path. */
function blades(b: Brush, n: number, x0: number, x1: number, yb: (x: number) => number, h0: number, h1: number, color: string, w = 0.8, lean = 0.3, a = 1): string {
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = b.r(x0, x1);
    const y = yb(x);
    const h = b.r(h0, h1);
    d += `M${f(x)} ${f(y)}q${f(h * lean * b.r(-0.5, 1))} ${f(-h * 0.5)} ${f(h * lean * b.r(-1, 1.4))} ${f(-h)}`;
  }
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="round"${a < 1 ? ` opacity="${a}"` : ""}/>`;
}

/** Horizontal glints on water. */
function glints(b: Brush, n: number, x0: number, x1: number, y0: number, y1: number, len: number, color = "#ffffff", a = 0.6): string {
  let d = "";
  for (let i = 0; i < n; i++) {
    const y = b.r(y0, y1);
    const t = (y - y0) / Math.max(1, y1 - y0);
    d += `M${f(b.r(x0, x1))} ${f(y)}h${f(len * (0.4 + t) * b.r(0.5, 1.3))}`;
  }
  return `<path d="${d}" stroke="${color}" stroke-width=".9" stroke-linecap="round" opacity="${a}"/>`;
}

/** Diagonal shafts of light from a point. */
function shafts(b: Brush, x: number, y: number, angles: number[], len: number, color: string, a = 0.3): string {
  const fill = b.lin([[0, color, a], [1, color, 0]], 0, 1);
  return angles
    .map((ang) => {
      const w0 = b.r(4, 10);
      const w1 = w0 * b.r(3, 5);
      const dx = Math.sin(ang);
      const dy = Math.cos(ang);
      const nx = dy;
      const ny = -dx;
      return `<path d="M${f(x - nx * w0)} ${f(y - ny * w0)}L${f(x + nx * w0)} ${f(y + ny * w0)}L${f(x + dx * len + nx * w1)} ${f(y + dy * len + ny * w1)}L${f(x + dx * len - nx * w1)} ${f(y + dy * len - ny * w1)}Z" fill="${fill}"/>`;
    })
    .join("");
}

/** Paper grain, a little mottling, a vignette: the storybook finish. */
function finish(b: Brush, seed: number, tint = "#2a1a10", vig = 0.38): string {
  const grain = b.def("grain", (id) =>
    `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${seed}" stitchTiles="stitch" result="a"/><feColorMatrix in="a" type="matrix" values="0 0 0 0 .2 0 0 0 0 .14 0 0 0 0 .08 .16 0 0 0 -.06" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="2" seed="${seed + 7}" result="b"/><feColorMatrix in="b" type="matrix" values="0 0 0 0 .24 0 0 0 0 .17 0 0 0 0 .1 .34 0 0 0 -.12" result="m"/><feMerge><feMergeNode in="m"/><feMergeNode in="g"/></feMerge></filter>`,
  );
  return `<rect width="${SW}" height="${SH}" filter="url(#${grain})" opacity=".9"/>` +
    `<rect x="-10" y="-10" width="${SW + 20}" height="${SH + 20}" fill="${b.rad([[0, tint, 0], [0.62, tint, 0], [1, tint, vig]], 0.5, 0.42, 0.72)}"/>`;
}

const sky = (b: Brush, stops: Stop[]): string => `<rect x="-10" y="-10" width="${SW + 20}" height="${SH + 20}" fill="${b.lin(stops)}"/>`;
/** A band of horizon haze. */
const haze = (b: Brush, y: number, h: number, color: string, a = 0.55): string =>
  `<rect x="-10" y="${f(y - h / 2)}" width="${SW + 20}" height="${f(h)}" fill="${b.lin([[0, color, 0], [0.5, color, a], [1, color, 0]])}"/>`;

// ---- the ten acts ----

const SPRING: Leaf = { trunk: "#5a4232", dark: "#3d6631", mid: "#5d9140", light: "#a6c95f" };
const SPRING_FAR: Leaf = { trunk: "#6f7a64", dark: "#6f9268", mid: "#86a877", light: "#a9c48c" };

/** The d of a landscape band whose top follows y(x). */
function landD(y: (x: number) => number, step = 20, x0 = -20, x1 = SW + 20): string {
  const pts: Pt[] = [];
  for (let x = x0; x <= x1; x += step) pts.push([x, y(x)]);
  return `${curve(pts)}L${x1} ${SH + 6}L${x0} ${SH + 6}Z`;
}

/** Content clipped to a shape (fields painted onto a band, light on water). */
function clipTo(b: Brush, d: string, content: string): string {
  const id = b.def(`clip${d}`, (i) => `<clipPath id="${i}"><path d="${d}"/></clipPath>`);
  return `<g clip-path="url(#${id})">${content}</g>`;
}

/** Soft light or shadow pools on the ground. */
function pools(b: Brush, spots: [number, number, number][], color: string, a: number): string {
  const fill = b.rad([[0, color, a], [1, color, 0]]);
  return spots.map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f(r * 0.28)}" fill="${fill}"/>`).join("");
}

/** Flowers in loose drifts around a few centres. */
function drifts(b: Brush, centres: Pt[], n: number, spread: number, r0: number, r1: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const [cx, cy] of centres) for (let i = 0; i < n; i++) out.push([cx + b.r(-1, 1) * spread, cy + b.r(-1, 1) * spread * 0.3, b.r(r0, r1)]);
  return out;
}

/** Diagonal mowing or ploughing stripes. */
function stripes(x0: number, y0: number, dx: number, n: number, gap: number, len: number, color: string, w: number, a: number): string {
  let d = "";
  for (let i = 0; i < n; i++) d += `M${f(x0 + i * gap)} ${f(y0)}l${f(dx)} ${f(len)}`;
  return `<path d="${d}" stroke="${color}" stroke-width="${f(w)}" opacity="${a}"/>`;
}

/** Low rounded bushes (heather, gorse, samphire): a dark mound with a lit cap toward the light. */
function clumps(pts: [number, number, number][], dark: string, light: string, lx = 1): string {
  let d = "";
  let l = "";
  for (const [x, y, r] of pts.slice().sort((p, q) => p[1] - q[1])) {
    d += `M${f(x - r)} ${f(y)}a${f(r)} ${f(r * 0.62)} 0 0 1 ${f(2 * r)} 0Z`;
    l += `M${f(x - r * 0.55 + lx * r * 0.2)} ${f(y - r * 0.32)}a${f(r * 0.5)} ${f(r * 0.32)} 0 0 1 ${f(r)} 0Z`;
  }
  return `<path d="${d}" fill="${dark}"/><path d="${l}" fill="${light}" opacity=".85"/>`;
}

function brindle(b: Brush): string {
  const lx = -1;
  let o = sky(b, [[0, "#7fb9e0"], [0.5, "#c3e0ec"], [0.82, "#f6ead0"], [1, "#fde3b8"]]);
  o += inkSun(118, 62, 13, "#fff4d0", "#fffbea");
  o += cloud(b, 345, 66, 130, "#ffffff", "#c9d6e3") + cloud(b, 52, 50, 90, "#ffffff", "#d1dce6", 0.95) + cloud(b, 446, 104, 62, "#fffaf0", "#d9dfe0", 0.9);
  o += streak(b, 220, 30, 90, "#ffffff", 0.5) + streak(b, 250, 36, 50, "#ffffff", 0.4);
  const far = roll(b, 122, 9, 1.4);
  o += land(far, b.lin([[0, "#a3bfcd"], [1, "#bccfca"]]));
  o += haze(b, 128, 22, "#f6efdc", 0.55);
  const mid = roll(b, 138, 7, 1.2);
  const midD = landD(mid);
  o += `<path d="${midD}" fill="${b.lin([[0, "#9cc07f"], [1, "#a8c58a"]])}"/>`;
  o += clipTo(b, midD, `<path d="M350 120L470 120L490 152L340 152Z" fill="#e6d55c" opacity=".9"/><path d="M40 120L150 120L136 152L20 152Z" fill="#b8d08c"/><path d="M240 120L330 120L338 152L232 152Z" fill="#8fb874"/>` + stripes(350, 130, 20, 14, 10, 30, "#c8b54a", 0.8, 0.5));
  for (const [x, s] of [[30, 6], [64, 5], [392, 6], [430, 5], [458, 7]] as const) o += tree(b, x, mid(x) + 3, s, SPRING_FAR, lx, 0.6);
  o += hedge(b, -10, 150, 140, 144, 3.5, SPRING_FAR) + hedge(b, 330, 146, 490, 152, 3.5, SPRING_FAR) + hedge(b, 150, 144, 236, 148, 3, SPRING_FAR);
  const field = roll(b, 156, 5, 1.6);
  const fieldD = landD(field);
  o += `<path d="${fieldD}" fill="${b.lin([[0, "#8aba5e"], [1, "#77a64e"]])}"/>`;
  o += clipTo(b, fieldD, stripes(-40, 150, 50, 30, 20, 60, "#a7d07a", 6, 0.25) + pools(b, [[120, 170, 90], [420, 172, 70]], "#fff6c8", 0.35));
  // orchard on the left in blossom
  for (const [x, y] of [[110, 166], [134, 162], [158, 166], [96, 176], [122, 174], [148, 176], [172, 172]] as const) o += tree(b, x, y, 6.5, SPRING, lx, 0.8, b.r() < 0.5 ? "#fbe3ea" : "#ffffff");
  // big oak behind the farm
  o += tree(b, 318, 160, 17, SPRING, lx, 1);
  // the farmhouse and its barn
  o += house(b, 330, 170, { w: 46, h: 17, e: 20, rh: 12, wall: "#b65a3e", wallShade: "#7f3d2c", roof: "#7a6f66", roofDark: "#4f4740", cols: 2, rows: 1, chimney: false, door: "#3b2a20", win: "#3b2a20", frame: "#e9d9c0" });
  o += house(b, 196, 172, { w: 66, h: 26, e: 26, rh: 18, wall: "#efe3c8", wallShade: "#b9a682", roof: "#6c7180", roofDark: "#454957", cols: 3, door: "#5a3a2a", smoke: "#f4f1ea", courses: "#a8977a" });
  o += hedge(b, 180, 176, 290, 177, 3, SPRING);
  o += dotPath(drifts(b, [[200, 174], [256, 174]], 8, 10, 0.8, 1.3), "#e36a7a") + dotPath(drifts(b, [[216, 175], [280, 175]], 6, 8, 0.8, 1.2), "#fff2b0");
  const near = roll(b, 188, 7, 1.3);
  const nearD = landD(near);
  o += `<path d="${nearD}" fill="${b.lin([[0, "#7aab4c"], [1, "#5f9139"]])}"/>`;
  o += clipTo(b, nearD, stripes(-60, 180, 70, 30, 24, 80, "#9cc768", 9, 0.14) + pools(b, [[380, 214, 120]], "#28401a", 0.22) + pools(b, [[110, 206, 110]], "#fff6c8", 0.3));
  // the lane winding up to the farm
  o += stoneWall([[-10, 214], [60, 206], [130, 204], [196, 198], [234, 192]], 4.5);
  o += stoneWall([[262, 196], [330, 200], [400, 206], [490, 212]], 4.5);
  for (const [x, y, s] of [[90, 222, 6], [118, 228, 5.5], [360, 220, 6], [404, 226, 5.5], [150, 218, 5]] as const) o += sheep(b, x, y, s / 4.5);
  const fore = roll(b, 246, 9, 1);
  o += land(fore, b.lin([[0, "#5f9136"], [1, "#3f6a27"]]));
  o += `<path d="${ribbon([[242, 176, 2.5], [236, 186, 4], [256, 204, 7], [246, 226, 11], [232, 256, 17], [240, 300, 30]])}" fill="${b.lin([[0, "#eadbb0"], [1, "#cdb382"]])}"/>`;
  o += `<path d="M240 184l10 20M236 228l-6 30M248 236l2 40" stroke="#b39a68" stroke-width="1" opacity=".55"/>`;
  o += tree(b, 18, 252, 34, SPRING, lx, 0.8) + tree(b, 466, 250, 30, SPRING, lx, 0.8);
  o += blades(b, 90, -10, 490, (x) => fore(x) + 8 + b.r(0, 40), 6, 14, "#86b84e", 0.9, 0.3, 0.8);
  o += dotPath(drifts(b, [[90, 262], [170, 276], [330, 270], [410, 262]], 14, 30, 1, 1.9), "#fff6d6") + dotPath(drifts(b, [[60, 280], [140, 258], [300, 284], [380, 276]], 12, 26, 1, 1.8), "#f6cf3e");
  o += dotPath(scatter(b, 26, 30, 450, 196, 240, 0.6, 1, near), "#fffbe8", 0.9);
  o += birds(b, 4, 150, 260, 70, 95, 4);
  o += shafts(b, 118, 62, [0.9, 1.15, 1.4], 260, "#fff5d6", 0.16);
  return o;
}

/** Soft-edged colour drifts (heather, bracken, mist, light) as radial-gradient ellipses [x, y, rx, ry]. */
function soft(b: Brush, spots: [number, number, number, number][], color: string, a: number): string {
  const fill = b.rad([[0, color, a], [0.55, color, a * 0.6], [1, color, 0]]);
  return spots.map(([x, y, rx, ry]) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}"/>`).join("");
}

/** Short brush dabs scattered over the ground below top(x): painterly texture in one path. Dabs grow toward the viewer. */
function hatch(b: Brush, n: number, x0: number, x1: number, top: (x: number) => number, depth: number, len: number, color: string, w: number, a: number, slant = 0.35): string {
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = b.r(x0, x1);
    const t = b.r(0, 1);
    const y = top(x) + 2 + t * depth;
    const k = len * (0.45 + t * 0.9) * b.r(0.7, 1.2);
    d += `M${f(x)} ${f(y)}l${f(k * slant * b.r(-1, 1.3))} ${f(-k)}`;
  }
  return `<path d="${d}" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="round" opacity="${a}"/>`;
}

type CloudInk = { top: string; mid: string; base: string; rim: string; ink?: string };

/** A sculpted cumulus: a cauliflower of small billows under one gradient, soft inner shading, a bright rim toward the sun. */
function bigCloud(b: Brush, x: number, y: number, w: number, c: CloudInk, lx: number, a = 1): string {
  const h = w * 0.42;
  const g = b.def(`bc${x},${y},${w}`, (id) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(y - h)}" x2="0" y2="${f(y + w * 0.03)}"><stop offset="0" stop-color="${c.top}"/><stop offset=".5" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.base}"/></linearGradient>`);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 12; i++) puffs.push([x + (i / 11 - 0.5) * w * 0.86, y - w * 0.03, w * b.r(0.04, 0.06)]);
  for (let i = 0; i < 22; i++) {
    const t = (i / 21 - 0.5) * 0.86 + b.r(-0.02, 0.02);
    const env = Math.sqrt(Math.max(0, 1 - 4.6 * t * t));
    const r = w * (0.05 + 0.08 * env) * b.r(0.85, 1.1);
    puffs.push([x + t * w, y - env * h * b.r(0.45, 0.62) + r * 0.35, r]);
  }
  const circ = (list: [number, number, number][], dx: number, dy: number): string =>
    list.map(([px, py, r]) => `M${f(px + dx * r - r)} ${f(py + dy * r)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`).join("");
  const upper = puffs.filter(([, py]) => py < y - w * 0.12);
  // Plan item 441: inked, not airbrushed. The billows' outline is stroked under their fill, so only the outer half
  // of the line shows round the whole cloud, and the belly is one flat band of shade clipped to the billows (two
  // feathered radial smudges read as a blurred photo once the banner magnifies the crop about 3x at D).
  const all = circ(puffs, 0, 0);
  const clip = b.def(`bk${x},${y},${w}`, (id) => `<clipPath id="${id}"><path d="${all}"/></clipPath>`);
  const ink = c.ink ?? "#6f7890";
  return `<g opacity="${a}"><path d="${circ(upper, lx * 0.07, -0.05)}" fill="${c.rim}" opacity=".7"/>` +
    `<path d="${all}" fill="none" stroke="${ink}" stroke-width="${f(Math.max(0.8, w * 0.01))}" stroke-linejoin="round"/>` +
    `<path d="${all}" fill="url(#${g})"/>` +
    `<rect x="${f(x - w)}" y="${f(y - w * 0.075)}" width="${f(w * 2)}" height="${f(w * 0.2)}" fill="${c.base}" opacity=".6" clip-path="url(#${clip})"/>` +
    `<rect x="${f(x - w)}" y="${f(y - w * 0.11)}" width="${f(w * 2)}" height="${f(w * 0.035)}" fill="${c.base}" opacity=".3" clip-path="url(#${clip})"/>` +
    // Plan item 593: modelled billows. Magnified on an act banner the cloud read as one flat blob in an outline:
    // each upper billow now casts a soft mid-tone shadow away from the sun and takes a lit cap toward it, clipped to
    // the cloud, so the mass reads as heaped puffs in four tonal steps (lit cap, top, shade, belly).
    `<path d="${circ(upper, -lx * 0.25, 0.55)}" fill="${c.base}" opacity=".3" clip-path="url(#${clip})"/>` +
    `<path d="${circ(upper.filter((_, i) => i % 2 === 0).map(([px, py, r]) => [px + lx * r * 0.2, py - r * 0.5, r * 0.42] as [number, number, number]), 0, 0)}" fill="${c.top}" opacity=".75" clip-path="url(#${clip})"/></g>`;
}

const DAY_CLOUD: CloudInk = { top: "#fffdf6", mid: "#eef0f2", base: "#a9b6c9", rim: "#fff8e2", ink: "#6c7a92" };

/** A storm bank painted in soft-edged masses: dark bellies, paler tops, warm light where it breaks toward the sun. */
function stormBank(b: Brush, masses: [number, number, number][], sunX: number): string {
  let o = "";
  o += soft(b, masses.map(([x, y, r]) => [x, y - r * 0.15, r * 1.25, r * 0.7] as [number, number, number, number]), "#8c98aa", 0.95);
  o += soft(b, masses.map(([x, y, r]) => [x + b.r(-0.1, 0.1) * r, y + r * 0.12, r * 1.05, r * 0.5] as [number, number, number, number]), "#3e4a60", 0.95);
  o += soft(b, masses.map(([x, y, r]) => [x + (sunX - x) * 0.04, y - r * 0.35, r * 1.2, r * 0.26] as [number, number, number, number]), "#b9c2ce", 0.35);
  o += soft(b, masses.filter(([x]) => Math.abs(x - sunX) < 160).map(([x, y, r]) => [x + (sunX - x) * 0.25, y + r * 0.5, r * 1.1, r * 0.12] as [number, number, number, number]), "#fff0c8", 0.55);
  return o;
}

/** A granite block in three planes: lit top, front face, shaded side (light from the right). */
function granite(b: Brush, x: number, y: number, w: number, h: number, d: number): string {
  const j = (v: number): string => f(v + b.r(-1.6, 1.6));
  return `<path d="M${j(x)} ${f(y)}V${j(y - h)}L${j(x - d)} ${f(y - h - d * 0.5)}V${f(y - d * 0.5)}Z" fill="#6a645a" stroke="#6a645a" stroke-width="2.6" stroke-linejoin="round"/>` +
    `<path d="M${f(x)} ${f(y)}H${f(x + w)}V${j(y - h)}H${f(x)}Z" fill="${b.lin([[0, "#c9c2b0"], [1, "#8f887a"]])}" stroke="#a49d8d" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="M${f(x)} ${f(y - h)}H${f(x + w)}L${j(x + w - d)} ${f(y - h - d * 0.5)}H${j(x - d)}Z" fill="#ece6d6" stroke="#ece6d6" stroke-width="2.4" stroke-linejoin="round"/>`;
}

function highmoor(b: Brush): string {
  const lx = 1;
  let o = sky(b, [[0, "#4a82bd"], [0.4, "#8cb5d8"], [0.76, "#e3e1d4"], [1, "#f2dcbc"]]);
  o += inkSun(404, 52, 11, "#fff1c8", "#fffbec");
  o += streak(b, 120, 20, 170, "#ffffff", 0.5) + streak(b, 330, 16, 120, "#ffffff", 0.45);
  o += bigCloud(b, 270, 70, 210, DAY_CLOUD, lx) + bigCloud(b, 68, 66, 140, DAY_CLOUD, lx, 0.95) + bigCloud(b, 456, 112, 76, DAY_CLOUD, lx, 0.9);
  o += shafts(b, 404, 52, [-0.5, -0.68, -0.86], 270, "#fff4d0", 0.13);
  const far1 = roll(b, 116, 9, 2);
  o += land(far1, b.lin([[0, "#8a9abb"], [1, "#a3adc5"]]));
  o += `<path d="M396 ${f(far1(400) + 3)}l3 -8l6 -2l4 3l3 -4l7 2l3 9Z" fill="#7f8aa6"/>`;
  const far2 = roll(b, 128, 8, 1.5);
  o += land(far2, b.lin([[0, "#9c96b0"], [1, "#aaa3b6"]]));
  o += haze(b, 132, 22, "#eee6da", 0.55);
  // the rolling moor: drifts of heather, bracken and bleached grass, cloud shadow and sun
  const mid = roll(b, 148, 9, 1.3);
  const midD = landD(mid);
  o += `<path d="${midD}" fill="${b.lin([[0, "#a08aa0"], [0.5, "#8a7480"], [1, "#7a6660"]])}"/>`;
  o += clipTo(b, midD,
    soft(b, [[60, 160, 80, 12], [190, 170, 70, 10], [330, 162, 90, 12], [440, 172, 60, 10]], "#8e5a92", 0.55) +
    soft(b, [[120, 168, 60, 8], [270, 176, 70, 9], [400, 158, 50, 8]], "#b0683a", 0.45) +
    soft(b, [[20, 176, 60, 8], [380, 182, 70, 8]], "#c8b47a", 0.4) +
    soft(b, [[110, 160, 130, 18]], "#2e2236", 0.32) + soft(b, [[300, 170, 150, 22]], "#ffe6b8", 0.32) +
    hatch(b, 160, -10, 490, mid, 40, 0.8, "#5e3c5a", 1.1, 0.4) + hatch(b, 80, -10, 490, mid, 40, 0.8, "#c58a5a", 1, 0.4));
  // dry-stone walls running over the hills
  o += stoneWall([[-10, mid(-10) + 34], [50, mid(50) + 26], [110, mid(110) + 20], [170, mid(170) + 14], [206, mid(206) + 10]], 2.6, "#8f8a7e", "#d2ccbc", "#4d4a42");
  o += stoneWall([[290, mid(290) + 10], [350, mid(350) + 16], [420, mid(420) + 24], [490, mid(490) + 32]], 2.6, "#8f8a7e", "#d2ccbc", "#4d4a42");
  // the granite tor in lit and shaded planes
  const ty = mid(240) + 4;
  o += soft(b, [[226, ty + 1, 70, 5]], "#2a2030", 0.5);
  const blocks: [number, number, number, number, number][] = [
    [194, 0, 30, 14, 7], [197, -14, 25, 13, 6], [192, -27, 28, 12, 6], [199, -39, 20, 12, 5], [201, -51, 13, 9, 4],
    [226, 0, 27, 17, 6], [230, -17, 21, 12, 5], [227, -29, 17, 10, 4],
    [258, 0, 32, 13, 7], [262, -13, 23, 12, 5], [266, -25, 15, 9, 4],
  ];
  for (const [x, dy, w, h, d] of blocks) o += granite(b, x, ty + dy, w, h, d);
  o += `<path d="M208 ${f(ty)}v-9M240 ${f(ty - 3)}v-12M206 ${f(ty - 27)}v-8M276 ${f(ty)}v-9M210 ${f(ty - 39)}v-9" stroke="#5d574d" stroke-width=".9" opacity=".7"/>`;
  o += dotPath(scatter(b, 26, 194, 290, ty - 46, ty - 2, 0.5, 1.2), "#c7c98a", 0.75) + dotPath(scatter(b, 14, 194, 290, ty - 46, ty - 2, 0.5, 1), "#e8a64a", 0.6);
  for (const [x, w, h] of [[176, 10, 6], [304, 12, 6], [322, 7, 4], [164, 6, 4]] as const) o += granite(b, x, ty + 2 + b.r(0, 3), w, h, 3);
  for (const x of [70, 104, 140, 340, 372, 420]) o += sheep(b, x, mid(x) + b.r(10, 22), 0.75);
  // the nearer slope
  const near = roll(b, 200, 11, 1.1);
  const nearD = landD(near);
  o += `<path d="${nearD}" fill="${b.lin([[0, "#8a6e72"], [0.45, "#76595c"], [1, "#5b4448"]])}"/>`;
  o += clipTo(b, nearD,
    soft(b, [[40, 222, 90, 16], [200, 230, 110, 18], [380, 220, 100, 16], [470, 240, 60, 14]], "#9c5ea0", 0.6) +
    soft(b, [[120, 226, 70, 12], [300, 238, 80, 14], [440, 214, 50, 10]], "#b56a36", 0.5) +
    soft(b, [[260, 212, 160, 22]], "#ffe2b0", 0.25) +
    hatch(b, 260, -10, 490, near, 56, 1.2, "#4f2f4c", 1.5, 0.35) + hatch(b, 200, -10, 490, near, 56, 1.1, "#c27fc2", 1.4, 0.35) + hatch(b, 80, -10, 490, near, 56, 1.1, "#d08a50", 1.3, 0.3));
  o += stoneWall([[-10, near(-10) + 6], [90, near(90) + 4], [180, near(180) + 8], [260, near(260) + 5], [360, near(360) + 9], [490, near(490) + 4]], 4.2, "#8e8b80", "#d6d1c2", "#4d4a42");
  for (const x of [118, 300, 418]) o += sheep(b, x, near(x) + b.r(16, 26), 1.25);
  // foreground heather in deep textured drifts
  const fore = roll(b, 252, 10, 1);
  const foreD = landD(fore);
  o += `<path d="${foreD}" fill="${b.lin([[0, "#5e4358"], [1, "#35262f"]])}"/>`;
  o += clipTo(b, foreD,
    soft(b, [[40, 276, 90, 24], [200, 290, 110, 26], [370, 272, 110, 24], [470, 296, 60, 20]], "#a35aa6", 0.7) +
    soft(b, [[120, 266, 60, 14], [300, 296, 70, 18]], "#b0632e", 0.55) +
    hatch(b, 300, -10, 490, fore, 52, 2, "#3a2236", 2.4, 0.4) + hatch(b, 300, -10, 490, fore, 52, 1.8, "#c27cc4", 2.2, 0.45) + hatch(b, 120, -10, 490, fore, 52, 1.5, "#e8b4e6", 1.8, 0.45) + hatch(b, 70, -10, 490, fore, 52, 1.8, "#cf8a4a", 2, 0.35));
  o += blades(b, 40, -10, 490, (x) => fore(x) + 8 + b.r(0, 40), 10, 20, "#b09a6a", 0.9, 0.4, 0.7);
  o += birds(b, 3, 140, 200, 106, 122, 3.4, "#4a3f4f") + birds(b, 2, 320, 360, 126, 134, 2.6, "#4a3f4f");
  return o;
}

/** A reed bed with depth: a golden mass, a wind sheen across it, dark and light stalks leaning one way, feathery plumes. */
function reedBed(b: Brush, x0: number, x1: number, y: number, h: number, n: number, lean = 0.22): string {
  let mass = `M${f(x0)} ${f(y + 6)}`;
  for (let x = x0; x < x1; x += h * 0.35) mass += `Q${f(x + h * 0.18 + h * lean * 0.5)} ${f(y - h * b.r(0.55, 0.85))} ${f(Math.min(x1, x + h * 0.35))} ${f(y - h * b.r(0.3, 0.5))}`;
  mass += `L${f(x1)} ${f(y + 6)}Z`;
  let plumes = "";
  for (let i = 0; i < Math.round(n / 4); i++) {
    const x = b.r(x0 + 2, x1 - 2);
    const top = y - h * b.r(0.75, 1.05);
    plumes += `M${f(x + h * lean)} ${f(top)}q${f(h * 0.05)} ${f(-h * 0.06)} ${f(h * lean * 0.4)} ${f(-h * 0.08)}`;
  }
  const sheen = b.lin([[0, "#fff2c0", 0], [0.45, "#fff2c0", 0.5], [0.6, "#fff2c0", 0], [1, "#fff2c0", 0]], 1, 0.4);
  return `<path d="${mass}" fill="${b.lin([[0, "#e0c47a"], [0.6, "#b89252"], [1, "#7a5a32"]])}"/>` +
    clipTo(b, mass, `<rect x="${f(x0)}" y="${f(y - h)}" width="${f(x1 - x0)}" height="${f(h + 8)}" fill="${sheen}"/>`) +
    blades(b, n, x0, x1, () => y + b.r(-2, 5), h * 0.5, h, "#7a5a30", Math.max(0.5, h * 0.022), lean) +
    blades(b, Math.round(n * 0.8), x0, x1, () => y + b.r(0, 5), h * 0.45, h * 0.95, "#efd892", Math.max(0.45, h * 0.018), lean) +
    `<path d="${plumes}" fill="none" stroke="#b99a86" stroke-width="${f(Math.max(0.9, h * 0.028))}" stroke-linecap="round" opacity=".9"/>`;
}

function egret(x: number, y: number, s: number, dir: number): string {
  return `<g transform="translate(${f(x)} ${f(y - 9 * s)}) scale(${f(dir * s)} ${f(s)})"><ellipse cx="0" cy="9.3" rx="5" ry=".8" fill="#2a2a1a" opacity=".22"/><path d="M-1 0l-.6 9M1.6 0l.4 9" stroke="#2a2a22" stroke-width=".7"/><path d="M-8 -1.5C-4 -5 3 -6 6 -3C7 -1 5 1 1 1C-2 1.4 -5 .8 -8 -1.5Z" fill="#fbfaf4"/><path d="M-6 -.6C-3 .6 2 .9 5 -1" fill="none" stroke="#cfd3cf" stroke-width="1.1"/><path d="M5 -3C8 -6 4 -9 6 -12C7 -14 9 -14.2 10 -13" fill="none" stroke="#fbfaf4" stroke-width="1.7" stroke-linecap="round"/><path d="M10 -13l5 1.4" stroke="#e0b030" stroke-width=".9" stroke-linecap="round"/></g>`;
}

function saltmarsh(b: Brush): string {
  let o = sky(b, [[0, "#86b8d0"], [0.45, "#d2e3e2"], [0.8, "#fbe8cc"], [1, "#ffd9ac"]]);
  // Lane A 2026-11-16 (455's hedge-menu-D): a warm gold disc; the near-white one on the pale sky read as a bare ring.
  o += inkSun(340, 104, 12, "#ffe2a0", "#ffd98c");
  for (const [x, y, w] of [[110, 40, 190], [300, 26, 150], [430, 56, 130], [60, 72, 110], [210, 62, 100], [400, 84, 90]] as const) o += streak(b, x, y, w, "#ffffff", 0.55) + streak(b, x + 18, y + 5, w * 0.7, "#f8cfae", 0.5);
  // Plan item 115: the sea-fog bank sat behind the act plate as a dusky pink blob; it is a lit cumulus in the open sky.
  // Plan item 139: it still read as a flat pink smear: the banner's crop cut its top flat and its belly was the sky's
  // own pink. Now white tops lit from the sun's side, a cool lavender belly, set lower so the crop clears its domes.
  // Plan item 160: its belly sat on the horizon as a hard lilac scallop: a paler belly, and a haze of the low sky's own
  // light along its base so it dissolves into the sea air instead of ending in a line.
  // Plan item 663: still a grey smudge at D (plan1122f): a lighter, warmer belly and a softer outline.
  o += bigCloud(b, 200, 123, 94, { top: "#ffffff", mid: "#fff8ee", base: "#d8d0d8", rim: "#fff1cf", ink: "#9c98ae" }, 1, 0.98);
  o += soft(b, [[200, 122, 54, 6.5], [176, 124, 26, 4], [226, 124, 26, 4]], "#f7ebd9", 0.9);
  // the sea, bright under the low sun, with a shingle spit, a lighthouse and a sail
  o += `<rect x="-10" y="126" width="${SW + 20}" height="22" fill="${b.lin([[0, "#86aec0"], [1, "#c6d8d4"]])}"/>`;
  o += soft(b, [[340, 131, 90, 6]], "#fff6dc", 0.9) + glints(b, 40, 290, 390, 127, 140, 6, "#fffbe8", 0.9);
  o += `<path d="M-10 128C30 125 70 125 110 128L110 129.5L-10 129.5Z" fill="#9aabb9"/>`;
  o += `<path d="M490 128C440 127 400 130 352 134C380 134 430 132 490 133Z" fill="#cdbb98"/><path d="M490 133C430 132 380 134 352 134" fill="none" stroke="#8a7a62" stroke-width=".6"/>`;
  o += `<path d="M461 128.6l1 -12h3l1 12Z" fill="#f4efe4"/><path d="M461.6 120h4.2l-.2 -2h-3.8Z" fill="#c23c33"/><rect x="461.8" y="114.6" width="3.4" height="2.4" fill="#fff4c0"/><path d="M461 114.6l2.5 -2l2.5 2Z" fill="#3a3030"/>` + glow(b, 463.5, 116, 7, "#fff1b0", 0.7);
  o += `<path d="M150 131h10l-1.5 2h-7Z" fill="#5a4636"/><path d="M155 130.5v-11l5 10Z" fill="#fff8ee"/><path d="M154 130.5v-8l-3.5 8Z" fill="#efd9c0"/>`;
  // the flats: samphire, sea lavender, pans of wet mud holding the sky
  const flats = (x: number): number => 140 + Math.sin(x / 60) * 1.2;
  const flatD = landD(flats);
  o += `<path d="${flatD}" fill="${b.lin([[0, "#bdb57c"], [0.45, "#a3a266"], [1, "#878b50"]])}"/>`;
  o += clipTo(b, flatD,
    soft(b, [[80, 166, 90, 10], [420, 176, 80, 10], [200, 214, 90, 14]], "#a0624e", 0.4) +
    soft(b, [[300, 160, 120, 12], [60, 200, 80, 12]], "#9a86b8", 0.4) +
    soft(b, [[300, 156, 160, 16]], "#fff0c0", 0.4) + soft(b, [[60, 250, 120, 30], [440, 260, 100, 30]], "#5f6e34", 0.45) +
    hatch(b, 160, -10, 490, flats, 120, 3, "#6e7038", 0.7, 0.55, 0.15) + hatch(b, 80, -10, 490, flats, 120, 3, "#d6cf8c", 0.6, 0.55, 0.15));
  const sky2 = b.lin([[0, "#fff4dc"], [0.5, "#d9e6e2"], [1, "#a9c8d0"]]);
  for (const [x, y, rx] of [[60, 150, 26], [130, 156, 18], [410, 150, 22], [210, 172, 14], [440, 196, 30], [30, 180, 18]] as const) {
    o += `<ellipse cx="${x}" cy="${f(y + 0.8)}" rx="${f(rx + 2)}" ry="${f(rx * 0.13 + 1)}" fill="#5a5434" opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${f(rx * 0.12)}" fill="${sky2}"/>`;
  }
  o += glints(b, 16, 20, 470, 148, 198, 5, "#ffffff", 0.75);
  // tidal creeks winding out to the bright sea
  const water = b.lin([[0, "#fff6e0"], [0.45, "#d4e2de"], [1, "#8fb6c4"]]);
  const creek = (pts: [number, number, number][]): string =>
    `<path d="${ribbon(pts.map(([x, y, w]) => [x, y + 0.8, w + 1 + w * 0.2]))}" fill="#4f4a30" opacity=".6"/><path d="${ribbon(pts)}" fill="${water}"/>`;
  o += creek([[372, 140, 0.8], [346, 150, 2.4], [366, 166, 4.5], [324, 190, 8], [348, 232, 13], [304, 300, 24]]);
  o += creek([[290, 141, 0.7], [240, 150, 2], [196, 164, 3.6], [140, 182, 6], [100, 210, 10], [134, 254, 15], [80, 300, 24]]);
  o += glints(b, 18, 290, 360, 160, 270, 7, "#ffffff", 0.85) + glints(b, 16, 90, 150, 184, 280, 7, "#ffffff", 0.75);
  // far reeds along the horizon, then the beds with depth
  o += blades(b, 70, 120, 280, () => 146 + b.r(-1, 2), 3, 6, "#a8864a", 0.7, 0.2, 0.8);
  o += reedBed(b, 150, 236, 156, 13, 34) + reedBed(b, 392, 482, 166, 16, 34);
  // the hide on stilts and the weathered boardwalk out to it
  const hx = 336;
  const hy = 182;
  o += `<path d="M${hx - 12} ${hy}v-8M${hx + 12} ${hy}v-8M${hx} ${hy}v-8" stroke="#4a3a2a" stroke-width="1.4"/><ellipse cx="${hx}" cy="${hy + 1}" rx="18" ry="2" fill="#2a2418" opacity=".3"/>`;
  o += `<path d="M${hx - 15} ${hy - 8}h24v-14h-24Z" fill="${b.lin([[0, "#9a7c58"], [1, "#6e553a"]])}"/><path d="M${hx + 9} ${hy - 8}l7 -3v-13l-7 2Z" fill="#54402c"/>`;
  o += `<path d="M${hx - 13} ${hy - 11}v-9M${hx - 9} ${hy - 9}v-12M${hx - 5} ${hy - 9}v-12M${hx - 1} ${hy - 9}v-12M${hx + 3} ${hy - 9}v-12M${hx + 7} ${hy - 9}v-12" stroke="#5a4430" stroke-width=".5" opacity=".7"/>`;
  o += `<rect x="${hx - 11}" y="${hy - 18}" width="16" height="3" fill="#1e1610"/><path d="M${hx - 18} ${hy - 21}l20 -6l15 5l-3 1l-12 -4l-18 5Z" fill="#4a3c34"/><path d="M${hx - 18} ${hy - 21}l20 -6" stroke="#8a7a6a" stroke-width=".8"/>`;
  const bw: [number, number, number][] = [];
  const route: Pt[] = [[hx - 4, hy + 2], [306, 196], [276, 220], [254, 252], [240, 300]];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const seg = Math.min(route.length - 2, Math.floor(t * (route.length - 1)));
    const u = t * (route.length - 1) - seg;
    const [ax, ay] = route[seg]!;
    const [bx2, by2] = route[seg + 1]!;
    bw.push([ax + (bx2 - ax) * u, ay + (by2 - ay) * u, 3 + t * t * 34]);
  }
  const side = bw.map(([x, y, w]) => [x, y + 1 + w * 0.16, w] as [number, number, number]);
  let planksA = "";
  let planksB = "";
  let posts = "";
  let rail = "";
  bw.forEach(([x, y, w], i) => {
    if (i % 2) planksA += `M${f(x - w)} ${f(y)}H${f(x + w)}`;
    else planksB += `M${f(x - w)} ${f(y)}H${f(x + w)}`;
    if (i % 3 === 0) {
      posts += `M${f(x - w)} ${f(y)}v${f(2 + w * 0.5)}M${f(x + w)} ${f(y)}v${f(2 + w * 0.5)}`;
      rail += `M${f(x - w)} ${f(y)}v${f(-2 - w * 0.5)}`;
    }
  });
  o += `<path d="${posts}" stroke="#3e2e20" stroke-width="2"/><path d="${ribbon(side)}" fill="#54402e"/>`;
  o += `<path d="${ribbon(bw)}" fill="${b.lin([[0, "#c4ae8c"], [0.6, "#a88c68"], [1, "#8f7454"]])}"/><path d="${planksA}" stroke="#d8c8a8" stroke-width=".8" opacity=".55"/><path d="${planksB}" stroke="#5e4630" stroke-width=".8" opacity=".7"/>`;
  o += `<path d="${rail}" stroke="#5a4430" stroke-width="1.6"/><path d="${curve(bw.map(([x, y, w]) => [x - w, y - 2 - w * 0.5] as Pt))}" fill="none" stroke="#7a5e40" stroke-width="1.4"/>`;
  o += egret(214, 166, 1.3, 1) + egret(350, 214, 1.6, -1) + egret(112, 214, 1.9, 1) + egret(64, 156, 1, 1);
  o += `<path d="M150 92q8 -6 14 1q6 -8 14 -2" fill="none" stroke="#fbfaf4" stroke-width="2.2" stroke-linecap="round"/><path d="M178 86l4 1" stroke="#e0b030" stroke-width=".8"/>`;
  // foreground reeds
  o += reedBed(b, -20, 150, 306, 80, 70, 0.25) + reedBed(b, 334, 500, 308, 84, 70, 0.25);
  o += birds(b, 5, 60, 200, 54, 80, 3, "#5d5a62");
  return o;
}

/** A weeping willow in three layers of drooping fronds (back, middle, lit front), each with hanging strands. */
function willow(b: Brush, x: number, y: number, s: number, lx: number): string {
  const curtain = (cx: number, top: number, half: number, hem: number): string => {
    let d = `M${f(cx - half)} ${f(hem)}C${f(cx - half * 1.18)} ${f(top + (hem - top) * 0.35)} ${f(cx - half * 0.75)} ${f(top)} ${f(cx)} ${f(top)}C${f(cx + half * 0.75)} ${f(top)} ${f(cx + half * 1.18)} ${f(top + (hem - top) * 0.35)} ${f(cx + half)} ${f(hem)}`;
    const n = Math.max(6, Math.round(half / (s * 0.12)));
    for (let i = 1; i <= n; i++) {
      const xx = cx + half - (i / n) * half * 2;
      const tipX = xx + half / n;
      d += `Q${f(tipX)} ${f(hem + s * b.r(0.12, 0.4))} ${f(xx)} ${f(hem - s * b.r(0.02, 0.12))}`;
    }
    return d + "Z";
  };
  const strands = (cx: number, top: number, half: number, hem: number, n: number): string => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const sx = cx + t * half * 1.7;
      const sy = top + (hem - top) * (0.08 + t * t * 1.1) + b.r(0, s * 0.12);
      const ey = hem + s * b.r(-0.05, 0.25);
      d += `M${f(sx)} ${f(sy)}C${f(sx + t * s * 0.3)} ${f(sy + (ey - sy) * 0.4)} ${f(sx + t * s * 0.4)} ${f(sy + (ey - sy) * 0.7)} ${f(sx + t * s * 0.35)} ${f(ey)}`;
    }
    return d;
  };
  const top = y - s * 2.4;
  let o = `<ellipse cx="${f(x - lx * s * 0.9)}" cy="${f(y)}" rx="${f(s * 1.5)}" ry="${f(s * 0.16)}" fill="#14180c" opacity=".26"/>`;
  o += `<path d="M${f(x - s * 0.13)} ${f(y)}q${f(s * 0.06)} ${f(-s * 0.6)} ${f(-s * 0.3)} ${f(-s * 1.3)}l${f(s * 0.14)} ${f(-s * 0.05)}q${f(s * 0.2)} ${f(s * 0.4)} ${f(s * 0.28)} ${f(s * 0.5)}q${f(s * 0.12)} ${f(-s * 0.4)} ${f(s * 0.3)} ${f(-s * 0.55)}l${f(s * 0.1)} ${f(s * 0.08)}q${f(-s * 0.2)} ${f(s * 0.5)} ${f(-s * 0.2)} ${f(s * 1.32)}Z" fill="#4a3a2e"/>`;
  o += `<path d="${curtain(x, top + s * 0.14, s * 1.08, y - s * 0.12)}" fill="#4d6a2a"/>`;
  o += `<path d="${strands(x, top + s * 0.14, s * 1.08, y - s * 0.12, 18)}" fill="none" stroke="#33481c" stroke-width="${f(s * 0.05)}" opacity=".7"/>`;
  o += `<path d="${curtain(x + lx * s * 0.05, top + s * 0.2, s * 0.98, y - s * 0.4)}" fill="${b.lin([[0, "#8aa646"], [1, "#5c7a2e"]])}"/>`;
  o += `<path d="${strands(x + lx * s * 0.05, top + s * 0.2, s * 0.98, y - s * 0.4, 18)}" fill="none" stroke="#a9c25a" stroke-width="${f(s * 0.05)}" opacity=".75"/>`;
  o += `<path d="${curtain(x + lx * s * 0.3, top + s * 0.08, s * 0.6, y - s * 0.75)}" fill="${b.lin([[0, "#c8da7c"], [1, "#8eac46"]])}" opacity=".95"/>`;
  o += `<path d="${strands(x + lx * s * 0.3, top + s * 0.08, s * 0.6, y - s * 0.75, 12)}" fill="none" stroke="#e8f0a8" stroke-width="${f(s * 0.04)}" opacity=".8"/>`;
  return o;
}


function rivermead(b: Brush): string {
  const lx = -1;
  let o = sky(b, [[0, "#4f5e76"], [0.3, "#8a9bb0"], [0.62, "#e1e1d6"], [1, "#f8eacb"]]);
  o += inkSun(150, 92, 12, "#fff2cc", "#fffbec");
  o += ["#e88a7a", "#efc46a", "#9dcf86", "#7aaedc", "#a08ad0"].map((c, i) => `<path d="M300 152A${100 - i * 4} ${104 - i * 4} 0 0 1 ${f(500 - i * 8)} 152" fill="none" stroke="${c}" stroke-width="4" opacity=".26"/>`).join("");
  // storm clouds with depth, lit where they break around the sun
  o += `<rect x="-10" y="-10" width="${SW + 20}" height="60" fill="${b.lin([[0, "#36415a"], [1, "#56647a", 0]])}"/>`;
  o += stormBank(b, [[20, 30, 70], [100, 18, 60], [190, 10, 64], [290, 16, 70], [380, 30, 76], [460, 40, 60], [60, 52, 44], [420, 66, 50], [250, 40, 40]], 150);
  let rain = "";
  for (let i = 0; i < 40; i++) rain += `M${f(b.r(370, 470))} ${f(b.r(66, 80))}l${f(-b.r(9, 12))} ${f(b.r(44, 62))}`;
  o += `<path d="${rain}" stroke="#6a7890" stroke-width=".7" opacity=".3"/>`;
  o += bigCloud(b, 256, 112, 76, DAY_CLOUD, lx, 0.9);
  o += shafts(b, 150, 92, [0.15, -0.2, 0.5], 200, "#fff4d2", 0.14);
  const far = roll(b, 128, 8, 1.6);
  o += land(far, b.lin([[0, "#97adbd"], [1, "#b0c2c2"]]));
  for (const x of [40, 52, 420, 436, 450]) o += poplar(x, far(x) + 8, 22, SPRING_FAR, lx);
  o += hedge(b, 70, 140, 200, 141, 2.5, SPRING_FAR) + hedge(b, 280, 141, 410, 139, 2.5, SPRING_FAR);
  // Plan item 702: the haze and the meadow's light thinned (0.55 and 0.45 milked the map's act-4 banner, whose crop is
  // this band; the far land still sits back behind it)
  o += haze(b, 134, 20, "#eef0e6", 0.3);
  const mid = roll(b, 148, 4, 1.8);
  const midD = landD(mid);
  o += `<path d="${midD}" fill="${b.lin([[0, "#a2c682"], [1, "#78a65a"]])}"/>`;
  o += clipTo(b, midD, soft(b, [[110, 176, 130, 22], [380, 206, 130, 24]], "#fff3c0", 0.22) + soft(b, [[440, 164, 90, 14]], "#2f4a28", 0.3) +
    hatch(b, 150, -10, 490, mid, 100, 3, "#5f8a40", 0.7, 0.5, 0.2) + hatch(b, 90, -10, 490, mid, 100, 3, "#cde49a", 0.6, 0.5, 0.2));
  // flood pools mirroring the sky
  const pool = b.lin([[0, "#f6efdc"], [0.5, "#c9d6dc"], [1, "#8fa8bc"]]);
  for (const [x, y, rx] of [[80, 170, 32], [384, 166, 26], [432, 192, 36], [46, 200, 28], [150, 162, 16]] as const) {
    o += `<ellipse cx="${x}" cy="${f(y + 0.8)}" rx="${f(rx + 2)}" ry="${f(rx * 0.16)}" fill="#5f8a4c" opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${f(rx * 0.13)}" fill="${pool}"/>`;
    o += `<path d="M${f(x - rx * 0.5)} ${f(y - 0.6)}h${f(rx * 0.45)}M${f(x + rx * 0.2)} ${f(y + 0.8)}h${f(rx * 0.3)}" stroke="#fff" stroke-width=".8" opacity=".85"/>`;
  }
  const fore = roll(b, 252, 7, 1);
  o += land(fore, b.lin([[0, "#72a248"], [1, "#43702a"]]));
  // the broad river
  const riv: [number, number, number][] = [[236, 146, 2], [228, 156, 9], [220, 170, 20], [236, 190, 50], [212, 234, 84], [200, 300, 140]];
  o += `<path d="${ribbon(riv.map(([x, y, w]) => [x, y + 0.8, w + 2.5]))}" fill="#3f5232" opacity=".7"/>`;
  const rivD = ribbon(riv);
  o += `<path d="${rivD}" fill="${b.lin([[0, "#f2efe2"], [0.3, "#c6d3d8"], [1, "#6f90a6"]])}"/>`;
  const by = 186;
  let ripples = "";
  let ripplesD = "";
  for (let i = 0; i < 64; i++) {
    const y = b.r(200, 298);
    const k = 3 + (y - 196) * 0.12;
    const x = b.r(70, 330);
    if (i % 2) ripples += `M${f(x)} ${f(y)}q${f(k)} ${f(-k * 0.25)} ${f(k * 2)} 0`;
    else ripplesD += `M${f(x)} ${f(y)}q${f(k)} ${f(k * 0.25)} ${f(k * 2)} 0`;
  }
  o += clipTo(b, rivD,
    soft(b, [[200, 230, 70, 40]], "#fff6dc", 0.4) +
    soft(b, [[150, 222, 34, 26], [334, 216, 30, 22]], "#3f5a24", 0.6) +
    `<path d="M152 ${by + 10}H328L322 ${by + 26}H158Z" fill="#c9bfa6" opacity=".4"/><path d="M178 ${by + 10}a18 9 0 0 0 36 0ZM218 ${by + 10}a22 11 0 0 0 44 0ZM266 ${by + 10}a18 9 0 0 0 36 0Z" fill="#3f4a46" opacity=".35"/>` +
    `<path d="${ripples}" fill="none" stroke="#f2f4ee" stroke-width=".9" opacity=".7"/><path d="${ripplesD}" fill="none" stroke="#4d6a7e" stroke-width=".9" opacity=".45"/>` +
    glints(b, 20, 150, 290, 210, 290, 8, "#ffffff", 0.6));
  // the stone bridge
  const span = (x: number, r: number): string => `M${x - r} ${by + 10}A${r} ${r * 0.85} 0 0 1 ${x + r} ${by + 10}`;
  const deck = `M150 ${by - 6}Q240 ${by - 16} 330 ${by - 6}L330 ${by + 10}L150 ${by + 10}Z`;
  o += `<path d="${deck}${span(196, 18)}Z${span(240, 22)}Z${span(284, 18)}Z" fill="${b.lin([[0, "#ded4bd"], [1, "#a39579"]])}" fill-rule="evenodd"/>`;
  o += `<path d="${span(196, 18)}Z${span(240, 22)}Z${span(284, 18)}Z" fill="#2f3a37" opacity=".85"/>`;
  o += `<path d="${span(196, 18)}M218 ${by + 10}A22 18.7 0 0 1 262 ${by + 10}${span(284, 18)}" fill="none" stroke="#f0e7d0" stroke-width="1.6" opacity=".75"/>`;
  o += `<path d="M150 ${by - 6}Q240 ${by - 16} 330 ${by - 6}" fill="none" stroke="#f5eedc" stroke-width="2.4"/><path d="M150 ${by - 2}Q240 ${by - 12} 330 ${by - 2}" fill="none" stroke="#8a7d66" stroke-width=".8" opacity=".7"/>`;
  let stones = "";
  for (let i = 0; i < 44; i++) stones += `M${f(b.r(152, 326))} ${f(b.r(by - 4, by + 8))}h${f(b.r(2.5, 5))}`;
  o += `<path d="${stones}" stroke="#7e7058" stroke-width=".7" opacity=".5"/>`;
  o += soft(b, [[176, by + 6, 10, 6], [304, by + 6, 10, 6]], "#4f7a34", 0.8);
  // willows, reeds at the water's edge, cows on the meadow
  o += blades(b, 40, 64, 160, (x) => 300 - (x - 64) * 1.0 + b.r(-6, 2), 7, 15, "#5f8a34", 1, 0.2) + blades(b, 40, 300, 340, (x) => 212 + (x - 300) * 2.2 + b.r(-4, 4), 7, 15, "#5f8a34", 1, 0.2);
  o += willow(b, 104, 168, 9, lx) + willow(b, 150, 198, 21, lx) + willow(b, 336, 194, 19, lx);
  o += tree(b, 404, 160, 10, SPRING, lx) + tree(b, 60, 156, 8, SPRING, lx);
  const cow = (x: number, y: number, s: number): string => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="1" rx="6" ry="1" fill="#1a160c" opacity=".25"/><path d="M-3.5 -1v2.5M3 -1v2.5" stroke="#2a2420" stroke-width="1"/><rect x="-5" y="-5" width="10" height="5" rx="2.4" fill="#f2ede2"/><path d="M-3 -5h4v3h-4ZM2 -4h2v3h-2Z" fill="#2a2420"/><rect x="4" y="-6" width="3" height="3.4" rx="1" fill="#2a2420"/></g>`;
  o += cow(388, 180, 1.2) + cow(414, 184, 1.1) + cow(70, 188, 1.2);
  o += blades(b, 60, -10, 70, (x) => fore(x) + 6 + b.r(0, 40), 8, 18, "#90bf58", 1, 0.3, 0.85) + blades(b, 60, 350, 490, (x) => fore(x) + 6 + b.r(0, 40), 8, 18, "#90bf58", 1, 0.3, 0.85);
  o += dotPath(drifts(b, [[20, 276], [50, 290], [380, 280], [450, 268]], 14, 20, 1, 1.9), "#f4cf3a") + dotPath(drifts(b, [[30, 262], [420, 284]], 16, 16, 0.6, 1.1), "#fffaf0", 0.95);
  o += birds(b, 4, 180, 300, 96, 118, 3.5, "#4b4f5a");
  return o;
}

/** A canopy mass hanging from the top: a slow wave of foliage whose lower edge is broken by leafy clumps of varied size. */
function canopy(b: Brush, base: number, amp: number, lobe: number, fill: string, a = 1): string {
  const wave = roll(b, base, amp, 1.2);
  let d = `M-20 -12H500V${f(wave(500) - lobe)}`;
  for (let x = 500; x >= -20; x -= 20) d += `L${f(x)} ${f(wave(x) - lobe)}`;
  d += "V-12Z";
  for (let x = -20; x < 500; ) {
    const r = lobe * b.r(0.7, 1.7);
    d += leafBlob(b, x, wave(x) - lobe * 0.6 + b.r(-r * 0.3, r * 0.5), r, 0.85);
    x += r * b.r(1, 1.5);
  }
  return `<path d="${d}" fill="${fill}"${a < 1 ? ` opacity="${a}"` : ""}/>`;
}

/** A mossy trunk: dark bark with vertical fissures, a green moss flank, a warm rim of light, flared roots. */
function mossyTrunk(b: Brush, x: number, w: number, top: number, base: number, lx: number): string {
  const d = `M${f(x - w * 1.6)} ${f(base)}Q${f(x - w * 0.7)} ${f(base - 10)} ${f(x - w * 0.7)} ${f(base - 30)}C${f(x - w * 0.6)} ${f((base + top) / 2)} ${f(x - w * 0.5)} ${f(top + 40)} ${f(x - w * 0.45)} ${f(top)}H${f(x + w * 0.45)}C${f(x + w * 0.5)} ${f(top + 40)} ${f(x + w * 0.6)} ${f((base + top) / 2)} ${f(x + w * 0.7)} ${f(base - 30)}Q${f(x + w * 0.7)} ${f(base - 10)} ${f(x + w * 1.6)} ${f(base)}Z`;
  let bark = "";
  for (let i = 0; i < Math.round(w * 0.9); i++) {
    const bx = x + b.r(-0.6, 0.6) * w;
    const y0 = b.r(top, base - 20);
    bark += `M${f(bx)} ${f(y0)}q${f(b.r(-1, 1))} ${f(20)} ${f(b.r(-1.5, 1.5))} ${f(b.r(20, 50))}`;
  }
  return `<path d="${d}" fill="${b.lin([[0, "#3a2e22"], [0.5, "#4e3e2e"], [1, "#2e241a"]], 1, 0)}"/>` +
    clipTo(b, d, `<rect x="${f(x - w * 0.75)}" y="${f(top)}" width="${f(w * 1.5)}" height="${f(base - top)}" fill="${b.lin(lx > 0 ? [[0, "#6f8a3a", 0.85], [0.35, "#5a7a2e", 0.35], [0.6, "#5a7a2e", 0], [0.85, "#ffe9b0", 0], [1, "#ffe9b0", 0.45]] : [[0, "#ffe9b0", 0.45], [0.15, "#ffe9b0", 0], [0.4, "#5a7a2e", 0], [0.65, "#5a7a2e", 0.35], [1, "#6f8a3a", 0.85]], 1, 0)}"/>` +
      `<path d="${bark}" fill="none" stroke="#1c140c" stroke-width="1.1" opacity=".55"/>` + soft(b, [[x - lx * w * 0.5, base - 24, w * 0.9, 26]], "#7f9a3a", 0.7));
}

/** A fern: arching fronds with leaflets along each stem. */
function fern(b: Brush, x: number, y: number, s: number, dark: string, light: string): string {
  let stems = "";
  let leaves = "";
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.34 + b.r(-0.08, 0.08);
    const len = s * (1 - Math.abs(i - 3) * 0.1);
    const ex = x + Math.cos(a) * len * 1.3;
    const ey = y + Math.sin(a) * len * 0.8;
    const cx = (x + ex) / 2 + Math.cos(a) * len * 0.1;
    const cy = Math.min(y, ey) - len * 0.35;
    stems += `M${f(x)} ${f(y)}Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`;
    for (let k = 1; k < 9; k++) {
      const t = k / 9;
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * ex;
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * ey;
      const tx = 2 * (1 - t) * (cx - x) + 2 * t * (ex - cx);
      const ty = 2 * (1 - t) * (cy - y) + 2 * t * (ey - cy);
      const m = Math.hypot(tx, ty) || 1;
      const ll = s * 0.16 * (1 - t * 0.8);
      leaves += `M${f(px - (ty / m) * ll)} ${f(py + (tx / m) * ll + ll * 0.3)}L${f(px)} ${f(py)}L${f(px + (ty / m) * ll)} ${f(py - (tx / m) * ll + ll * 0.3)}`;
    }
  }
  return `<path d="${leaves}" fill="none" stroke="${dark}" stroke-width="${f(s * 0.06)}" stroke-linecap="round"/><path d="${stems}" fill="none" stroke="${light}" stroke-width="${f(s * 0.035)}"/>`;
}

function oakvale(b: Brush): string {
  const lx = 1;
  let o = sky(b, [[0, "#d6dda4"], [0.4, "#f4edc2"], [0.7, "#dcd8a0"], [1, "#a6b676"]]);
  o += glow(b, 380, 20, 240, "#fff8d8", 0.95);
  // far wood dissolving into mist
  o += canopy(b, 70, 22, 9, "#bcc68e", 0.85);
  let far = "";
  for (let i = 0; i < 22; i++) {
    const x = b.r(-10, 490);
    const w = b.r(2, 4.5);
    far += `M${f(x)} 50h${f(w)}l${f(w * 0.3)} ${f(b.r(100, 118))}h${f(-w * 1.6)}Z`;
  }
  o += `<path d="${far}" fill="#b2bb8a" opacity=".75"/>`;
  o += haze(b, 140, 70, "#f6efc6", 0.6);
  o += canopy(b, 46, 24, 8, "#8e9e5e", 0.9);
  let mid = "";
  for (const x of [40, 96, 150, 330, 386, 432]) {
    const w = b.r(6, 9);
    mid += `M${f(x)} 40h${f(w)}c0 60 ${f(w * 0.2)} 110 ${f(w * 0.6)} 128h${f(-w * 2.2)}c${f(w * 0.4)} -18 ${f(w * 0.6)} -68 ${f(w * 0.6)} -128Z`;
  }
  o += `<path d="${mid}" fill="#7c8758"/>` + haze(b, 160, 40, "#f2ebc0", 0.45);
  // the floor: a bluebell carpet receding into the haze
  const floor = roll(b, 164, 3, 1.4);
  const floorD = landD(floor);
  o += `<path d="${floorD}" fill="${b.lin([[0, "#aab27a"], [0.35, "#7f9048"], [1, "#4f6428"]])}"/>`;
  o += clipTo(b, floorD,
    soft(b, [[60, 170, 90, 4], [200, 172, 80, 4], [360, 170, 100, 4], [470, 172, 60, 4]], "#b6b8e0", 0.75) +
    soft(b, [[30, 184, 80, 7], [150, 188, 70, 7], [330, 186, 80, 7], [440, 190, 70, 7]], "#9a9ed8", 0.8) +
    soft(b, [[70, 206, 90, 12], [190, 214, 60, 10], [320, 208, 70, 11], [430, 214, 80, 12]], "#7f84d0", 0.85) +
    soft(b, [[40, 242, 100, 20], [180, 252, 70, 18], [330, 246, 90, 20], [460, 250, 70, 18]], "#6a6ec4", 0.85) +
    dotPath(scatter(b, 110, -10, 490, 176, 230, 0.5, 1), "#8a8edc", 0.9) + dotPath(scatter(b, 50, -10, 490, 180, 230, 0.4, 0.9), "#d2d4f6", 0.85) +
    soft(b, [[300, 196, 60, 8], [150, 230, 50, 9], [260, 260, 70, 12]], "#fff4b8", 0.5));
  // the old oak at the heart of the wood
  const ox = 244;
  const oy = 168;
  o += soft(b, [[ox - 20, oy + 2, 70, 6]], "#2a2a10", 0.5);
  const trunk = `M${ox - 16} ${oy}C${ox - 10} ${oy - 20} ${ox - 6} ${oy - 34} ${ox - 22} ${oy - 52}L${ox - 44} ${oy - 64}L${ox - 40} ${oy - 69}L${ox - 14} ${oy - 57}C${ox - 6} ${oy - 55} ${ox - 2} ${oy - 70} ${ox - 7} ${oy - 86}L${ox + 2} ${oy - 86}C${ox + 6} ${oy - 70} ${ox + 6} ${oy - 58} ${ox + 18} ${oy - 61}L${ox + 46} ${oy - 72}L${ox + 48} ${oy - 67}L${ox + 20} ${oy - 50}C${ox + 8} ${oy - 36} ${ox + 10} ${oy - 18} ${ox + 20} ${oy}Z`;
  o += `<path d="${trunk}" fill="${b.lin([[0, "#3e3024"], [0.6, "#5e4a36"], [1, "#8a7050"]], 1, 0)}"/>`;
  o += clipTo(b, trunk, `<path d="M${ox - 10} ${oy}q2 -20 -4 -40M${ox - 2} ${oy}q-2 -26 2 -60M${ox + 8} ${oy}q-2 -20 4 -44M${ox + 14} ${oy}q-4 -16 2 -30" fill="none" stroke="#24190f" stroke-width="1.2" opacity=".6"/>` + soft(b, [[ox - 12, oy - 6, 12, 22]], "#6f8a34", 0.7));
  const dark: string[] = [];
  const midT: string[] = [];
  const lit: string[] = [];
  for (let i = 0; i < 40; i++) {
    const ang = b.r(0, Math.PI * 2);
    const rad = Math.sqrt(b.r(0, 1));
    const cx = ox + 4 + Math.cos(ang) * rad * 62;
    const cy = oy - 92 + Math.sin(ang) * rad * 30;
    const r = b.r(9, 15);
    const sun = (cx - ox) / 62 - (cy - (oy - 92)) / 30;
    const blob = leafBlob(b, cx, cy, r, 0.85);
    if (sun > 0.7) lit.push(blob);
    else if (sun > -0.5) midT.push(blob);
    else dark.push(blob);
  }
  o += `<path d="${leafBlob(b, ox - 30, oy - 82, 30, 0.8)}${leafBlob(b, ox + 30, oy - 88, 32, 0.8)}${leafBlob(b, ox, oy - 104, 30, 0.8)}${leafBlob(b, ox - 56, oy - 70, 18, 0.8)}${leafBlob(b, ox + 60, oy - 74, 18, 0.8)}${dark.join("")}" fill="#2f461c"/>`;
  o += `<path d="${midT.join("")}" fill="#56742a"/><path d="${lit.join("")}" fill="#93ad44"/>`;
  o += `<path d="${[[40, -110, 7], [58, -96, 6], [24, -118, 5], [50, -86, 5]].map(([dx, dy, r]) => leafBlob(b, ox + dx!, oy + dy!, r!, 0.85)).join("")}" fill="#cfdc76" opacity=".85"/>`;
  o += soft(b, [[ox, oy - 64, 60, 8]], "#1e2e12", 0.5);
  // the near canopy, hanging masses and the light coming through
  o += canopy(b, 26, 20, 7, "#3c5422") + canopy(b, 12, 16, 6, "#2a3c18");
  o += `<path d="${[[-10, 40, 34], [40, 22, 26], [470, 46, 36], [430, 20, 28]].map(([x, y, r]) => leafBlob(b, x!, y!, r!, 0.8)).join("")}" fill="#263816"/>`;
  o += soft(b, [[300, 16, 40, 12], [370, 10, 50, 14], [430, 20, 30, 10]], "#c9da6a", 0.6);
  o += shafts(b, 400, -10, [0.3, 0.42, 0.52, 0.62, 0.74, 0.88], 340, "#fff6c8", 0.34);
  o += dotPath(scatter(b, 26, 200, 420, 40, 200, 0.4, 0.9), "#fffbe0", 0.8);
  // great mossy trunks framing the wood
  o += mossyTrunk(b, 120, 9, -10, 252, lx) + mossyTrunk(b, 372, 8, -10, 250, lx);
  o += mossyTrunk(b, 26, 22, -10, 318, lx) + mossyTrunk(b, 456, 20, -10, 318, lx);
  // ferns in the foreground
  const fore = roll(b, 262, 6, 1);
  o += land(fore, b.lin([[0, "#56702c", 0.85], [1, "#2c3c16"]]));
  o += `<path d="${ribbon([[248, 170, 2.5], [244, 182, 5], [256, 202, 9], [236, 238, 15], [252, 300, 28]])}" fill="${b.lin([[0, "#efe0a8"], [1, "#b39a64"]])}"/>`;
  o += soft(b, [[250, 210, 18, 5], [240, 262, 26, 7]], "#fff4c0", 0.6);
  o += fern(b, 64, 296, 46, "#4f7a24", "#86ad42") + fern(b, 430, 298, 50, "#4f7a24", "#86ad42") + fern(b, 160, 286, 26, "#6a9430", "#a8c85a") + fern(b, 344, 290, 28, "#6a9430", "#a8c85a");
  return o;
}

function shingleBay(b: Brush): string {
  let o = sky(b, [[0, "#3f4c5f"], [0.4, "#76859a"], [0.72, "#c9c6b6"], [1, "#e9dcbd"]]);
  o += glow(b, 120, 118, 120, "#fff2c8", 0.75);
  o += shafts(b, 130, 92, [-0.35, -0.1, 0.15, 0.4], 60, "#fff2d0", 0.3);
  o += cloud(b, 360, 50, 270, "#8e9bae", "#3c4659", 1, -1, false) + cloud(b, 70, 36, 230, "#9aa6b6", "#454f62", 1, -1, false) + cloud(b, 230, 18, 210, "#7c899c", "#3a4356", 1, -1, false);
  o += cloud(b, 170, 98, 90, "#e6e2d6", "#8e96a2", 0.9) + cloud(b, 420, 104, 70, "#b7bec6", "#6a7484", 0.9);
  // rain under the far cloud
  o += `<path d="M380 80l-14 50M392 80l-14 50M404 82l-14 48M416 80l-12 46M428 84l-12 44" stroke="#5d6a7c" stroke-width="3" opacity=".22"/>`;
  // far headland and the sea
  o += `<path d="M-10 134C20 126 50 124 80 130L96 136H-10Z" fill="#7e8ca0"/>`;
  o += `<rect x="-10" y="135" width="${SW + 20}" height="80" fill="${b.lin([[0, "#7f97a0"], [0.3, "#5f7f8c"], [1, "#4f7381"]])}"/>`;
  o += `<ellipse cx="130" cy="146" rx="90" ry="7" fill="#e9e0c4" opacity=".4"/>`;
  o += glints(b, 22, 60, 220, 138, 160, 9, "#fff6dc", 0.75);
  let caps = "";
  for (let i = 0; i < 22; i++) {
    const y = b.r(144, 205);
    const s = 3 + (y - 140) * 0.12;
    caps += `M${f(b.r(-10, 330))} ${f(y)}q${f(s)} ${f(-s * 0.5)} ${f(s * 2)} 0`;
  }
  o += `<path d="${caps}" fill="none" stroke="#e9f0ee" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>`;
  // the cliffs and lighthouse
  const cliff = `M310 300L314 214C316 194 306 178 316 162C324 144 330 128 338 118C352 106 384 98 420 100C450 102 470 106 490 110V300Z`;
  o += `<path d="${cliff}" fill="${b.lin([[0, "#9a8b72"], [0.25, "#cfc3a8"], [0.7, "#b2a386"], [1, "#857660"]], 1, 0)}"/>`;
  o += clipTo(b, cliff, `<rect x="300" y="96" width="200" height="210" fill="${b.lin([[0, "#ffffff", 0.15], [0.6, "#000000", 0], [1, "#1a1408", 0.35]])}"/>`);
  let strata = "";
  for (let i = 0; i < 9; i++) strata += `M${f(306 + i * 2)} ${f(130 + i * 16)}C${f(360)} ${f(126 + i * 16)} ${f(420)} ${f(134 + i * 16)} 490 ${f(128 + i * 16)}`;
  o += `<path d="${strata}" fill="none" stroke="#8b7b61" stroke-width="1" opacity=".4"/>`;
  o += `<path d="M352 112L344 170L356 240L346 300H366L374 230L362 160Z M410 104L404 150L416 214L408 300H424L430 220L420 150Z M452 106L446 160L458 230L452 300H470L474 210L464 150Z" fill="#7f705a" opacity=".38"/>`;
  o += `<path d="M330 120L326 180L340 250M384 106L380 170L392 250M436 106L432 180" fill="none" stroke="#efe6d0" stroke-width="2" opacity=".45"/>`;
  o += clumps([[312, 296, 12], [334, 300, 14], [300, 300, 8], [354, 302, 9]], "#6f6250", "#a89a80", -1);
  o += `<path d="M322 118C340 104 380 96 420 98C450 100 470 104 490 108V114C460 108 420 104 380 106C360 108 340 112 326 120Z" fill="#7d9a52"/>`;
  o += `<path d="M330 114C350 104 380 99 420 100" fill="none" stroke="#a8c06c" stroke-width="2"/>`;
  // lighthouse
  const hx = 402;
  const hy = 101;
  o += `<path d="M${hx} ${hy - 51}L${hx - 210} ${hy - 86}L${hx - 210} ${hy - 50}Z" fill="${b.lin([[0, "#fff6cc", 0], [1, "#fff6cc", 0.42]], 1, 0)}"/>`;
  o += glow(b, hx, hy - 52, 30, "#fff1b0", 0.9);
  o += `<path d="M${hx - 9} ${hy}L${hx - 6} ${hy - 44}H${hx + 6}L${hx + 9} ${hy}Z" fill="${b.lin([[0, "#ffffff"], [0.6, "#e9e4da"], [1, "#a9a296"]], 1, 0)}"/>`;
  o += `<path d="M${hx - 8.2} ${hy - 12}H${hx + 8.2}L${hx + 7.6} ${hy - 20}H${hx - 7.6}ZM${hx - 7.1} ${hy - 28}H${hx + 7.1}L${hx + 6.6} ${hy - 36}H${hx - 6.6}Z" fill="#c23c33"/>`;
  o += `<path d="M${hx + 2} ${hy}L${hx + 3} ${hy - 44}H${hx + 6}L${hx + 9} ${hy}Z" fill="#2a1e18" opacity=".18"/>`;
  o += `<rect x="${hx - 8}" y="${hy - 46}" width="16" height="2.4" fill="#2f2a2a"/><rect x="${hx - 5}" y="${hy - 55}" width="10" height="9" fill="#fff4c0"/><path d="M${hx - 5} ${hy - 55}h10M${hx} ${hy - 55}v9" stroke="#2f2a2a" stroke-width=".8"/><path d="M${hx - 6.5} ${hy - 55}L${hx} ${hy - 61}L${hx + 6.5} ${hy - 55}Z" fill="#2f2a2a"/>`;
  o += house(b, 420, 104, { w: 22, h: 10, e: 10, rh: 6, wall: "#f2ece0", wallShade: "#b8b0a0", roof: "#3d4450", roofDark: "#262b33", cols: 2, rows: 1, smoke: "#d9dde2" });
  // the shingle beach
  const beach = (x: number): number => 206 + x * 0.04 + Math.sin(x / 50) * 3;
  o += `<path d="M-10 ${f(beach(-10) - 3)}${Array.from({ length: 16 }, (_, i) => `L${f(i * 20)} ${f(beach(i * 20) - 3 + Math.sin(i * 1.7) * 1.5)}`).join("")}" fill="none" stroke="#f4f6f1" stroke-width="3" stroke-linecap="round" opacity=".8"/>`;
  o += land(beach, b.lin([[0, "#b9ae99"], [0.4, "#a0947d"], [1, "#7a6f5d"]]), "", 20, -20, 320);
  o += dotPath(scatter(b, 150, -10, 320, 210, 300, 0.5, 1.4, beach), "#ddd4c3", 0.85) + dotPath(scatter(b, 120, -10, 320, 210, 300, 0.5, 1.4, beach), "#6e6556", 0.6) + dotPath(scatter(b, 40, -10, 320, 210, 300, 0.5, 1.2, beach), "#9bb0b8", 0.7) + pools(b, [[140, 214, 120]], "#fff2cc", 0.3);
  // boats pulled up on the shingle, and a groyne
  const boat = (x: number, y: number, s: number, hull: string, stripe: string): string =>
    `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="-2" cy="2" rx="20" ry="2.4" fill="#1a160c" opacity=".3"/><path d="M-18 -6H18L13 2H-13Z" fill="${hull}"/><path d="M-17.4 -4.6H17.2L16.4 -3H-16.6Z" fill="${stripe}"/><path d="M-18 -6H18" stroke="#2a2018" stroke-width="1"/><path d="M-4 -6V-24M-4 -22L8 -8" stroke="#3a2c20" stroke-width="1"/></g>`;
  o += boat(150, 232, 1.4, "#3f6fa0", "#f2e3c2") + boat(222, 222, 1.1, "#c2493b", "#f6efe0") + boat(40, 238, 1.2, "#e2b84a", "#3f6fa0");
  o += `<path d="M260 210l40 26M268 206l40 26" stroke="#4a3a2a" stroke-width="3"/><path d="M262 207v-6M276 216v-6M290 225v-6M304 234v-6" stroke="#3a2c20" stroke-width="3.5" stroke-linecap="round"/>`;
  o += birds(b, 5, 160, 320, 70, 110, 4.5, "#f3f1ea") + birds(b, 3, 200, 280, 100, 120, 3, "#2f3640");
  return o;
}

function theRift(b: Brush): string {
  const lx = -1;
  let o = sky(b, [[0, "#2f2c5c"], [0.35, "#7d4d78"], [0.62, "#e07a5f"], [0.82, "#f6b26b"], [1, "#ffd99a"]]);
  o += inkSun(110, 138, 18, "#ffd18a", "#fff0c6");
  for (const [x, y, w] of [[260, 70, 260], [120, 92, 200], [390, 104, 150], [60, 60, 160], [330, 44, 180]] as const) o += streak(b, x, y, w, "#f7a07a", 0.6) + `<ellipse cx="${x + 10}" cy="${y + 2.5}" rx="${f(w * 0.42)}" ry="${f(w * 0.022)}" fill="#ffd9a8" opacity=".55"/>`;
  const far = roll(b, 136, 6, 1.6);
  o += land(far, b.lin([[0, "#7d5a7a"], [1, "#8d6a7c"]]));
  o += haze(b, 140, 22, "#f6b98a", 0.5);
  const mid = roll(b, 150, 3, 2);
  o += land(mid, b.lin([[0, "#b88a52"], [0.5, "#9a7a3e"], [1, "#7c6a34"]]));
  // ploughed rows converging toward the sun
  let rows = "";
  for (let i = -8; i <= 16; i++) rows += `M${f(110 + i * 4)} 152L${f(110 + i * 70)} 310`;
  o += `<path d="${rows}" stroke="#5c4a24" stroke-width="1.2" opacity=".35"/>`;
  const fore = roll(b, 248, 6, 1);
  o += land(fore, b.lin([[0, "#6c5a30"], [1, "#3c2e1e"]]));
  // cranes against the sky
  const crane = (x: number, y: number, h: number, jl: number): string => {
    let lat = "";
    for (let yy = y - h; yy < y; yy += 6) lat += `M${x - 3} ${f(yy)}L${x + 3} ${f(yy + 6)}M${x + 3} ${f(yy)}L${x - 3} ${f(yy + 6)}`;
    return `<path d="M${x - 3} ${y}V${y - h}M${x + 3} ${y}V${y - h}${lat}" stroke="#2b2238" stroke-width="1" fill="none"/>` +
      `<path d="M${x - 24} ${y - h}H${x + jl}M${x - 24} ${y - h + 4}H${x + jl * 0.9}M${x} ${y - h - 12}L${x - 24} ${y - h}M${x} ${y - h - 12}L${x + jl} ${y - h}" stroke="#2b2238" stroke-width="1.6" fill="none"/>` +
      `<rect x="${x - 26}" y="${y - h}" width="10" height="7" fill="#2b2238"/><rect x="${x - 6}" y="${y - h - 2}" width="10" height="8" fill="#2b2238"/><path d="M${f(x + jl * 0.6)} ${y - h + 4}v${f(h * 0.35)}" stroke="#2b2238" stroke-width=".6"/><path d="M${f(x + jl * 0.6 - 3)} ${f(y - h + 4 + h * 0.35)}h6v4h-6Z" fill="#2b2238"/>` +
      glow(b, x, y - h - 12, 6, "#ff5a4a", 1) + `<circle cx="${x}" cy="${y - h - 12}" r="1.4" fill="#ff7a6a"/>`;
  };
  o += crane(330, 152, 98, 70) + crane(410, 154, 76, 52) + crane(250, 150, 58, 40);
  // the rift: a raw cut through the fields
  o += `<path d="M230 152C250 170 200 190 230 216C260 240 200 270 214 310L300 310C280 270 320 240 290 214C270 196 300 172 262 152Z" fill="${b.lin([[0, "#8a5a3a"], [1, "#5a3624"]])}"/>`;
  o += `<path d="M236 158C254 174 214 190 242 216C268 240 222 270 238 310L262 310C250 270 296 240 270 214C250 196 278 174 252 158Z" fill="#3a2418" opacity=".7"/>`;
  o += `<path d="M190 166l14 -10l16 10ZM300 170l18 -14l22 14ZM170 200l20 -12l26 12Z" fill="#7a5034"/>`;
  // barrier and cones
  o += `<path d="M196 172h22M196 176h22" stroke="#f3a43a" stroke-width="2.2" stroke-dasharray="4 3"/><path d="M198 172v8M216 172v8" stroke="#2b2238" stroke-width="1"/>`;
  o += [180, 288, 300].map((x) => `<path d="M${x} 196l3 -9l3 9Z" fill="#f08a3c"/><path d="M${x + 1.2} 192.5h3.6" stroke="#fff" stroke-width="1"/>`).join("");
  // the fence cutting across the field, with its long shadow
  const fy = (x: number): number => 186 + (x - 120) * 0.22;
  let posts = "";
  let shadow = "";
  for (let x = 120; x <= 500; x += 18) {
    posts += `M${x} ${f(fy(x))}v${f(-18 - (x - 120) * 0.05)}`;
    shadow += `M${x} ${f(fy(x))}l${f(36 + (x - 120) * 0.1)} 4`;
  }
  o += `<path d="${shadow}" stroke="#3a2418" stroke-width="2" opacity=".35"/>`;
  o += `<path d="M120 ${f(fy(120) - 9)}L500 ${f(fy(500) - 28)}L500 ${f(fy(500))}L120 ${f(fy(120))}Z" fill="#46424f" opacity=".18"/>`;
  let mesh = "";
  for (let x = 120; x <= 500; x += 5) mesh += `M${x} ${f(fy(x))}l5 ${f(-18 - (x - 120) * 0.05)}M${x + 5} ${f(fy(x + 5))}l-5 ${f(-18 - (x - 120) * 0.05)}`;
  o += `<path d="${mesh}" stroke="#6c6878" stroke-width=".4" opacity=".55"/>`;
  o += `<path d="${posts}" stroke="#2b2238" stroke-width="2"/><path d="M120 ${f(fy(120) - 17)}L500 ${f(fy(500) - 36)}" stroke="#2b2238" stroke-width="1.2"/>`;
  o += `<g transform="translate(360 ${f(fy(360) - 30)}) rotate(12)"><rect width="40" height="14" fill="#f2c94c"/><rect x="1.5" y="1.5" width="37" height="11" fill="none" stroke="#2b2238" stroke-width=".8"/><text x="20" y="9.8" text-anchor="middle" font-size="6.6" font-weight="800" fill="#2b2238" font-family="sans-serif">KEEP OUT</text></g>`;
  // the last farm on the left, still lit
  o += tree(b, 70, 160, 14, { trunk: "#2b2238", dark: "#3a2c3e", mid: "#5a4250", light: "#c9805a" }, lx, 3.5);
  o += house(b, 20, 166, { w: 34, h: 13, e: 14, rh: 10, wall: "#c99a72", wallShade: "#6a4a4c", roof: "#5a4050", roofDark: "#2f2434", cols: 2, rows: 1, win: "#ffcf6a", frame: "#7a5a50", smoke: "#c9a8b0" });
  o += blades(b, 100, -10, 210, (x) => fore(x) + 4 + b.r(0, 44), 8, 18, "#c9a05a", 1, 0.3, 0.8) + blades(b, 90, 300, 490, (x) => fore(x) + 4 + b.r(0, 44), 8, 18, "#c9a05a", 1, 0.3, 0.8);
  o += birds(b, 7, 140, 260, 60, 100, 3.5, "#2b2238");
  return o;
}

function theBallot(b: Brush): string {
  const lx = -1;
  let o = sky(b, [[0, "#78b6e0"], [0.55, "#c9e1ea"], [1, "#f6ecd0"]]);
  o += inkSun(90, 50, 12, "#fff5d6", "#fffbea");
  o += cloud(b, 360, 46, 120, "#ffffff", "#d0dce6") + cloud(b, 180, 28, 80, "#ffffff", "#d6e0e8", 0.9) + cloud(b, 460, 84, 60, "#ffffff", "#dbe2e6", 0.85);
  const far = roll(b, 132, 6, 1.6);
  o += land(far, b.lin([[0, "#a8c0c4"], [1, "#b6cbbf"]]));
  // the church spire over the roofs
  o += `<path d="M412 136V110h10V136ZM412 110l5 -28l5 28Z" fill="#a3b3b4"/>`;
  o += haze(b, 136, 16, "#f3efdd", 0.5);
  const mid = (x: number): number => 150 + Math.sin(x / 80) * 2;
  o += land(mid, b.lin([[0, "#8fbd64"], [1, "#7fb056"]]));
  // cottages either side of the hall
  o += tree(b, 70, 150, 12, SPRING, lx) + tree(b, 420, 152, 12, SPRING, lx);
  o += house(b, 20, 166, { w: 48, h: 16, e: 18, rh: 13, wall: "#f3e7cf", wallShade: "#c2ad88", roof: "#c9a25a", roofDark: "#8a6a34", thatch: true, cols: 3, rows: 1, door: "#2f5a7a", smoke: "#f4f1ea" });
  o += house(b, 370, 166, { w: 48, h: 16, e: 18, rh: 13, wall: "#e9d5c6", wallShade: "#b39684", roof: "#a94f3a", roofDark: "#6e3224", cols: 3, rows: 1, door: "#3c6a3a", flip: true });
  // the village hall, today's polling station
  const hx = 190;
  const hy = 172;
  o += `<path d="M${hx - 4} ${hy}L${hx + 120} ${hy - 8}L${hx + 140} ${hy + 6}L${hx + 4} ${hy + 6}Z" fill="#1a160c" opacity=".22"/>`;
  o += `<rect x="${hx}" y="${hy - 34}" width="100" height="34" fill="${b.lin([[0, "#c96f4e"], [1, "#9a4e36"]])}"/>`;
  let bricks = "";
  for (let r = 0; r < 11; r++) bricks += `M${hx} ${hy - 34 + r * 3.1}h100`;
  o += `<path d="${bricks}" stroke="#7a3c2a" stroke-width=".4" opacity=".55"/>`;
  o += `<path d="M${hx - 4} ${hy - 33}L${hx + 50} ${hy - 62}L${hx + 104} ${hy - 33}Z" fill="${b.lin([[0, "#5d6170"], [1, "#3e414e"]])}"/>`;
  o += `<path d="M${hx - 4} ${hy - 33}L${hx + 50} ${hy - 62}L${hx + 104} ${hy - 33}" fill="none" stroke="#f1e7d6" stroke-width="2.5" stroke-linejoin="round"/>`;
  o += `<path d="M${hx + 50} ${hy - 62}V${hy - 33}L${hx + 104} ${hy - 33}Z" fill="#000" opacity=".15"/>`;
  // bell cupola and flag
  o += `<rect x="${hx + 45}" y="${hy - 74}" width="10" height="12" fill="#f1e7d6"/><path d="M${hx + 43} ${hy - 74}l7 -7l7 7Z" fill="#3e414e"/><circle cx="${hx + 50}" cy="${hy - 68}" r="2" fill="#c9a24a"/><path d="M${hx + 50} ${hy - 81}v-12" stroke="#3e414e" stroke-width=".8"/><path d="M${hx + 50} ${hy - 93}l9 2.5l-9 2.5Z" fill="#2f7f8a"/>`;
  // arched windows and the open door
  let win = "";
  for (const wx of [hx + 10, hx + 26, hx + 66, hx + 82]) win += `M${wx} ${hy - 6}v-16a4 4 0 0 1 8 0v16Z`;
  o += `<path d="${win}" fill="#ffe2a0" stroke="#f1e7d6" stroke-width="1.2"/>`;
  o += `<path d="M${hx + 42} ${hy}v-18a8 8 0 0 1 16 0v18Z" fill="#ffcf74" stroke="#f1e7d6" stroke-width="1.4"/><path d="M${hx + 42} ${hy}v-18l-4 2v16Z" fill="#7a3c2a"/>`;
  o += `<rect x="${hx + 22}" y="${hy - 44}" width="56" height="9" rx="1.5" fill="#f6f0e2" stroke="#2f3a4a" stroke-width=".8"/><text x="${hx + 50}" y="${hy - 37.6}" text-anchor="middle" font-size="5.4" font-weight="800" letter-spacing=".4" fill="#2f3a4a" font-family="sans-serif">POLLING STATION</text>`;
  // the green, its chestnut, posters and bunting
  const near = (x: number): number => 176 + Math.sin(x / 70) * 2;
  const nearD = landD(near);
  o += `<path d="${nearD}" fill="${b.lin([[0, "#86bb58"], [1, "#5f9a3e"]])}"/>`;
  o += clipTo(b, nearD, stripes(-200, 176, 120, 34, 26, 130, "#a3d070", 12, 0.12) + pools(b, [[110, 200, 120]], "#fff4c8", 0.3) + pools(b, [[400, 230, 100]], "#25401a", 0.2));
  o += `<path d="${ribbon([[240, 172, 9], [240, 200, 14], [240, 240, 22], [240, 300, 34]])}" fill="${b.lin([[0, "#ecdcb4"], [1, "#cdb88a"]])}"/>`;
  let flags = "";
  for (let y = 178; y < 300; y += 5 + (y - 170) * 0.06) {
    const w = 9 + (y - 172) * 0.2;
    flags += `M${f(240 - w)} ${f(y)}H${f(240 + w)}`;
  }
  o += `<path d="${flags}" stroke="#b9a274" stroke-width=".6" opacity=".6"/>`;
  o += dotPath(drifts(b, [[204, 174], [276, 174]], 10, 14, 0.9, 1.5), "#e4505c") + dotPath(drifts(b, [[214, 175], [266, 175]], 8, 12, 0.9, 1.4), "#fff1b8");
  // the duck pond and a bench
  o += `<ellipse cx="392" cy="${f(near(392) + 52)}" rx="50" ry="9" fill="#4f7a3a"/><ellipse cx="392" cy="${f(near(392) + 51)}" rx="47" ry="7.5" fill="${b.lin([[0, "#d8e8ee"], [1, "#8fb6c8"]])}"/>`;
  o += `<path d="M362 ${f(near(392) + 50)}h22M398 ${f(near(392) + 53)}h18" stroke="#fff" stroke-width=".9" opacity=".8"/>`;
  o += `<g transform="translate(380 ${f(near(392) + 50)})"><ellipse cx="0" cy="0" rx="3.2" ry="1.6" fill="#f6f2e6"/><circle cx="2.6" cy="-1.6" r="1.2" fill="#f6f2e6"/><path d="M3.6 -1.6l1.6 .3" stroke="#e8a030" stroke-width=".8"/></g><g transform="translate(404 ${f(near(392) + 48)})"><ellipse cx="0" cy="0" rx="3" ry="1.5" fill="#6a5a3a"/><circle cx="-2.4" cy="-1.5" r="1.1" fill="#2f6a4a"/></g>`;
  o += `<path d="M72 228h22M74 228v6M92 228v6M72 224h22" stroke="#6a4a30" stroke-width="1.6"/><path d="M70 236h28" stroke="#1a160c" stroke-width="2" opacity=".2"/>`;
  o += tree(b, 120, 196, 22, SPRING, lx, 1.2) + tree(b, 380, 198, 20, SPRING, lx, 1.2);
  const board = (x: number, y: number, c: string, t1: string, t2: string): string =>
    `<path d="M${x + 2} ${y}l-4 16M${x + 22} ${y}l4 16" stroke="#5a4232" stroke-width="1.6"/><rect x="${x - 2}" y="${y - 24}" width="28" height="26" rx="1.5" fill="${c}" stroke="#2b2320" stroke-width=".8"/><text x="${x + 12}" y="${y - 13}" text-anchor="middle" font-size="7" font-weight="800" fill="#fff" font-family="sans-serif">${t1}</text><text x="${x + 12}" y="${y - 5}" text-anchor="middle" font-size="5.2" font-weight="700" fill="#fff" font-family="sans-serif">${t2}</text>`;
  o += board(170, 200, "#1f8a8a", "VOTE", "PELL") + board(298, 202, "#4f8a3a", "KEEP", "LANES");
  const bunting = (x1: number, y1: number, x2: number, y2: number, sag: number): string => {
    const cols = ["#d9473b", "#f2c94c", "#3f6fb5", "#ffffff", "#4f9a5a"];
    const paths = cols.map(() => "");
    const n = Math.round((x2 - x1) / 9);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t + sag * 4 * t * (1 - t);
      paths[i % cols.length] += `M${f(x - 3)} ${f(y)}l3 7l3 -7Z`;
    }
    return `<path d="M${x1} ${y1}Q${(x1 + x2) / 2} ${f((y1 + y2) / 2 + sag * 2)} ${x2} ${y2}" fill="none" stroke="#5a4a3a" stroke-width=".6"/>` + paths.map((d, i) => `<path d="${d}" fill="${cols[i]}"/>`).join("");
  };
  o += bunting(150, 134, hx + 45, hy - 66, 10) + bunting(hx + 55, hy - 66, 340, 134, 10) + bunting(40, 120, 150, 134, 8) + bunting(340, 134, 460, 126, 8);
  const fore = roll(b, 256, 6, 1);
  o += land(fore, b.lin([[0, "#5f9a3a"], [1, "#3f7027"]]));
  o += dotPath(scatter(b, 40, -10, 490, 254, 298, 1.2, 2.2, fore), "#e44d5a", 0.95) + dotPath(scatter(b, 40, -10, 490, 254, 298, 1.2, 2.2, fore), "#fff4d6") + dotPath(scatter(b, 30, -10, 490, 254, 298, 1, 2, fore), "#f4c63a");
  o += dotPath(scatter(b, 30, 0, 480, 180, 240, 0.7, 1.2, near), "#fffbe8", 0.8);
  o += birds(b, 3, 260, 330, 70, 90, 3.4);
  return o;
}

function theMerger(b: Brush): string {
  const lx = -1;
  let o = sky(b, [[0, "#7f8a99"], [0.5, "#b8bec6"], [1, "#d9d8d0"]]);
  o += glow(b, 140, 50, 140, "#eef0f0", 0.6);
  for (const [x, y, w] of [[120, 34, 300], [380, 54, 260], [230, 82, 340], [50, 96, 200], [420, 112, 160]] as const) o += stratus(b, x, y, w, "#d2d6db", "#8a94a1", 0.85);
  // glass towers looming behind the fields
  const grid = b.def("grid", (id) => `<pattern id="${id}" width="5" height="6" patternUnits="userSpaceOnUse"><path d="M0 0h5M0 0v6" stroke="#e7eef4" stroke-width=".5" opacity=".55" fill="none"/></pattern>`);
  const tower = (x: number, top: number, w: number, side: number, tone: string, lit: string): string =>
    `<path d="M${x} 160V${top}H${x + w}V160Z" fill="${b.lin([[0, lit], [0.5, tone], [1, "#5b6a7c"]], 1, 1)}"/>` +
    `<path d="M${x + w} 160V${top}L${x + w + side} ${top + side * 0.3}V160Z" fill="${b.lin([[0, "#5c6878"], [1, "#46505e"]], 0, 1)}"/>` +
    `<rect x="${x}" y="${top}" width="${w}" height="${160 - top}" fill="url(#${grid})"/>` +
    `<path d="M${x + w * 0.15} ${top + 4}L${x + w * 0.5} ${top + 4}L${x + w * 0.1} ${f(top + (160 - top) * 0.6)}L${x + w * 0.04} ${f(top + (160 - top) * 0.6)}Z" fill="#ffffff" opacity=".22"/>`;
  o += tower(150, 46, 26, 8, "#8b9db0", "#c7d4de") + tower(296, 34, 30, 9, "#7f93a8", "#c3d0dc") + tower(190, 18, 36, 10, "#7a8ea4", "#d4dfe8") + tower(250, 4, 34, 10, "#71869d", "#cad8e3") + tower(340, 60, 24, 7, "#8fa1b2", "#ced8e0") + tower(110, 72, 22, 6, "#94a4b4", "#d0dae2");
  o += `<rect x="256" y="12" width="22" height="7" rx="1" fill="#2f3a48"/><text x="267" y="17.6" text-anchor="middle" font-size="5.4" font-weight="800" fill="#e7a23a" font-family="sans-serif">HC</text>`;
  o += `<path d="M162 46V26M159 46V26M162 26H192M162 26H150M161 18L150 26M161 18L192 26M184 26v10" stroke="#3a4250" stroke-width="1" fill="none"/><rect x="181" y="36" width="6" height="3" fill="#3a4250"/><circle cx="161" cy="18" r="1.3" fill="#ff6a5a"/>`;
  o += haze(b, 150, 50, "#dcdcd4", 0.75);
  // a patchwork of small fields in front
  const far = roll(b, 158, 3, 1.6);
  o += land(far, b.lin([[0, "#9fae86"], [1, "#93a37a"]]));
  const fields: [string, string][] = [["M-10 172L120 164L160 176L-10 190Z", "#a7b56e"], ["M120 164L250 162L262 176L160 176Z", "#c4b876"], ["M250 162L380 164L396 178L262 176Z", "#8fae6a"], ["M380 164L490 166L490 182L396 178Z", "#b3b377"], ["M-10 190L160 176L190 206L-10 222Z", "#8aa85e"], ["M160 176L262 176L300 208L190 206Z", "#9db766"], ["M262 176L396 178L440 210L300 208Z", "#c8bb72"], ["M396 178L490 182L490 214L440 210Z", "#89a65c"], ["M-10 222L190 206L210 242L-10 246Z", "#b6b06c"], ["M190 206L300 208L320 240L210 242Z", "#7f9f56"], ["M300 208L440 210L470 238L320 240Z", "#a3b465"], ["M440 210L490 214L490 238L470 238Z", "#c2b874"]];
  o += fields.map(([d, c]) => `<path d="${d}" fill="${c}"/>`).join("");
  let furrows = "";
  for (let i = 0; i < 8; i++) furrows += `M${170 + i * 14} 178L${200 + i * 14} 206M${270 + i * 16} 178L${310 + i * 16} 208`;
  o += `<path d="${furrows}" stroke="#6f7a3a" stroke-width=".7" opacity=".45"/>`;
  const H9: Leaf = { trunk: "#4a3e30", dark: "#3f5a34", mid: "#5f7a46", light: "#8ea068" };
  o += hedge(b, -10, 172, 120, 164, 3, H9) + hedge(b, 120, 164, 250, 162, 3, H9) + hedge(b, 250, 162, 490, 166, 3, H9) + hedge(b, -10, 190, 160, 176, 4, H9) + hedge(b, 160, 176, 396, 178, 4, H9) + hedge(b, 396, 178, 490, 182, 4, H9);
  o += hedge(b, 160, 176, 190, 206, 4, H9) + hedge(b, 396, 178, 440, 210, 4, H9) + hedge(b, -10, 222, 190, 206, 4, H9) + hedge(b, 190, 206, 440, 210, 4, H9) + hedge(b, 300, 208, 320, 240, 4, H9);
  o += tree(b, 120, 166, 9, H9, lx) + tree(b, 400, 180, 10, H9, lx);
  o += house(b, 206, 196, { w: 34, h: 13, e: 14, rh: 10, wall: "#efe4cc", wallShade: "#a9997c", roof: "#6a6e78", roofDark: "#454852", cols: 2, rows: 1, door: "#4a3a2a", smoke: "#e6e8ea" });
  o += house(b, 256, 198, { w: 26, h: 12, e: 12, rh: 8, wall: "#9e5a40", wallShade: "#6a3a2a", roof: "#5a5c62", roofDark: "#3a3c42", cols: 1, rows: 1, chimney: false });
  for (const [x, y] of [[60, 204], [84, 210], [110, 200], [340, 196], [360, 200]] as const) o += sheep(b, x, y, 1);
  const fore = roll(b, 236, 6, 1);
  o += land(fore, b.lin([[0, "#71904f"], [1, "#46602f"]]));
  o += hedge(b, -20, 240, 500, 236, 8, H9);
  o += blades(b, 90, -10, 490, (x) => fore(x) + 10 + b.r(0, 50), 8, 16, "#8ba660", 1, 0.3, 0.8);
  // fine drizzle
  let rain = "";
  for (let i = 0; i < 40; i++) rain += `M${f(b.r(0, 480))} ${f(b.r(0, 220))}l-2 9`;
  o += `<path d="${rain}" stroke="#eef2f4" stroke-width=".6" opacity=".45"/>`;
  o += birds(b, 4, 360, 460, 90, 120, 3, "#4a4f5a");
  return o;
}

function kingsmarket(b: Brush): string {
  let o = sky(b, [[0, "#0d1230"], [0.45, "#232a58"], [0.78, "#4a3f6a"], [1, "#7a4f5e"]]);
  o += dotPath(scatter(b, 90, -10, 490, 0, 130, 0.3, 0.8), "#ffffff", 0.8) + dotPath(scatter(b, 14, -10, 490, 0, 100, 0.9, 1.3), "#fff6d8", 0.95);
  o += glow(b, 400, 46, 70, "#e8eeff", 0.55);
  o += `<path d="M402 33A13 13 0 1 0 402 59A10.5 13 0 1 1 402 33Z" fill="#f6f2e2"/>`;
  o += streak(b, 130, 70, 200, "#6a6a9a", 0.35) + streak(b, 330, 88, 160, "#7a6a90", 0.3);
  // distant roofs
  const far = roll(b, 150, 4, 1.5);
  o += land(far, "#3a3360");
  // the cathedral
  const c = "#1c1a36";
  const cx = 160;
  const cy = 176;
  let cat = `M${cx} ${cy}V${cy - 70}l4 -10l4 10V${cy - 54}H${cx + 26}V${cy - 70}l4 -10l4 10V${cy}Z`;
  cat += `M${cx + 8} ${cy - 54}H${cx + 26}V${cy - 40}L${cx + 17} ${cy - 50}L${cx + 8} ${cy - 40}Z`;
  cat += `M${cx - 30} ${cy}V${cy - 92}l2 -5l2 5V${cy - 98}l6 -6l6 6V${cy - 92}l2 -5l2 5V${cy}Z`;
  cat += `M${cx + 34} ${cy}V${cy - 50}L${cx + 150} ${cy - 50}V${cy}Z`;
  cat += `M${cx + 34} ${cy - 50}L${cx + 92} ${cy - 66}L${cx + 150} ${cy - 50}Z`;
  cat += `M${cx + 100} ${cy - 50}V${cy - 84}H${cx + 126}V${cy - 50}ZM${cx + 100} ${cy - 84}L${cx + 113} ${cy - 156}L${cx + 126} ${cy - 84}Z`;
  cat += `M${cx + 66} ${cy}V${cy - 60}L${cx + 92} ${cy - 76}V${cy}Z`;
  o += `<path d="${cat}" fill="${c}"/>`;
  // moonlit edges
  o += `<path d="M${cx + 113} ${cy - 156}L${cx + 126} ${cy - 84}V${cy - 50}" fill="none" stroke="#6a6aa8" stroke-width=".9" opacity=".7"/>`;
  // rose window and lancets aglow
  o += glow(b, cx + 17, cy - 30, 20, "#ffb84a", 0.6);
  o += `<circle cx="${cx + 17}" cy="${cy - 30}" r="7" fill="${b.rad([[0, "#ffe7a0"], [0.6, "#f2a446"], [1, "#b8582a"]])}"/><path d="M${cx + 10} ${cy - 30}h14M${cx + 17} ${cy - 37}v14M${cx + 12} ${cy - 35}l10 10M${cx + 22} ${cy - 35}l-10 10" stroke="${c}" stroke-width=".8"/>`;
  let lancets = "";
  for (let i = 0; i < 7; i++) lancets += `M${cx + 40 + i * 15} ${cy - 14}v-20a2.6 2.6 0 0 1 5.2 0v20Z`;
  lancets += `M${cx - 22} ${cy - 50}v-16a2.6 2.6 0 0 1 5.2 0v16ZM${cx - 12} ${cy - 50}v-16a2.6 2.6 0 0 1 5.2 0v16ZM${cx + 109} ${cy - 66}v-10a2.6 2.6 0 0 1 5.2 0v10Z`;
  o += `<path d="${lancets}" fill="#e89a46" opacity=".85"/>`;
  o += `<path d="M${cx + 12} ${cy}v-14a5 5 0 0 1 10 0v14Z" fill="#ffcf74"/>`;
  // the town in front, windows lit
  const roofs = (base: number, n: number, x0: number, x1: number, col: string, winCol: string): string => {
    let d = "";
    let w = "";
    let x = x0;
    for (let i = 0; i < n && x < x1; i++) {
      const bw = b.r(18, 30);
      const bh = b.r(16, 30);
      const pk = b.r(7, 13);
      d += `M${f(x)} ${base}V${f(base - bh)}L${f(x + bw / 2)} ${f(base - bh - pk)}L${f(x + bw)} ${f(base - bh)}V${base}Z`;
      if (b.r() < 0.6) d += `M${f(x + bw * 0.7)} ${f(base - bh - pk * 0.4)}v-9h4v9Z`;
      for (let k = 0; k < 3; k++) if (b.r() < 0.55) w += `M${f(x + 3 + k * (bw - 6) / 3)} ${f(base - bh + 5 + b.r(0, bh - 14))}h3.2v4.2h-3.2Z`;
      x += bw + b.r(-2, 1);
    }
    return `<path d="${d}" fill="${col}"/><path d="${w}" fill="${winCol}"/>`;
  };
  o += roofs(186, 30, -20, 500, "#2a2648", "#e6a94e");
  o += roofs(212, 30, -30, 510, "#221e3c", "#ffc768");
  // the market square: cobbles, stalls and lantern strings
  o += `<rect x="-10" y="210" width="${SW + 20}" height="100" fill="${b.lin([[0, "#3d3048"], [1, "#221a2c"]])}"/>`;
  o += `<ellipse cx="240" cy="236" rx="190" ry="34" fill="${b.rad([[0, "#ffb860", 0.5], [1, "#ffb860", 0]])}"/>`;
  let cob = "";
  for (let i = 0; i < 70; i++) cob += `M${f(b.r(0, 480))} ${f(b.r(222, 298))}h${f(b.r(2, 4))}`;
  o += `<path d="${cob}" stroke="#7a5a6a" stroke-width=".8" opacity=".5"/>`;
  const stripes = b.def("awn", (id) => `<pattern id="${id}" width="8" height="10" patternUnits="userSpaceOnUse"><rect width="4" height="10" fill="#d9473b"/><rect x="4" width="4" height="10" fill="#f6ead2"/></pattern>`);
  const stall = (x: number, y: number, w: number): string =>
    `<rect x="${x}" y="${y - 16}" width="${w}" height="16" fill="#3a2a2a"/><rect x="${x + 2}" y="${y - 14}" width="${w - 4}" height="7" fill="#ffcf74" opacity=".85"/>` +
    dotPath(scatter(b, 10, x + 3, x + w - 3, y - 10, y - 7, 1.1, 1.8), "#e8743a") +
    `<path d="M${x - 4} ${y - 16}L${x + 2} ${y - 28}H${x + w - 2}L${x + w + 4} ${y - 16}Z" fill="url(#${stripes})"/><path d="M${x - 4} ${y - 16}H${x + w + 4}" stroke="#7a2a24" stroke-width="1.2"/><path d="M${x} ${y}v-16M${x + w} ${y}v-16" stroke="#2a1e1e" stroke-width="1.2"/>`;
  o += stall(180, 236, 40) + stall(244, 238, 44) + stall(310, 234, 36) + stall(120, 238, 36);
  const lanterns = (x1: number, y1: number, x2: number, y2: number, sag: number, n: number): string => {
    let s = `<path d="M${x1} ${y1}Q${(x1 + x2) / 2} ${f((y1 + y2) / 2 + sag * 2)} ${x2} ${y2}" fill="none" stroke="#1a1426" stroke-width=".7"/>`;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t + sag * 4 * t * (1 - t);
      s += glow(b, x, y + 3, 9, "#ffbe5c", 0.55) + `<ellipse cx="${f(x)}" cy="${f(y + 3)}" rx="2" ry="2.6" fill="${i % 3 ? "#ffd27a" : "#ff9a5a"}"/>`;
    }
    return s;
  };
  o += lanterns(-10, 160, 160, 176, 10, 8) + lanterns(160, 176, 330, 166, 12, 8) + lanterns(330, 166, 490, 172, 10, 7);
  o += `<ellipse cx="240" cy="306" rx="300" ry="40" fill="#120c1c" opacity=".5"/>`;
  return o;
}

const ACTS: ((b: Brush) => string)[] = [brindle, highmoor, saltmarsh, rivermead, oakvale, shingleBay, theRift, theBallot, theMerger, kingsmarket];
/** The canvas y where each act's banner crop starts, and the vignette tint for each act. Rivermead's starts under its
 *  hazy far land (plan item 702: from 116 the D crop was blue-grey haze down to the bridge). */
const BANNER_TOP = [88, 70, 80, 134, 52, 60, 76, 80, 46, 56];
const TINT = ["#2a1a10", "#1e1828", "#2a2010", "#18202a", "#1a200c", "#10141e", "#1e0e20", "#1e180c", "#1a1e26", "#05040e"];

/**
 * The painted backdrop for act n. "story" (the default) is the whole 480×300 canvas for the story dialog;
 * "banner" is a 150-unit band around the act's set piece for the map's act header.
 */
export function actScene(n: number, crop: "story" | "banner" = "story"): string {
  const i = (((n - 1) % ACTS.length) + ACTS.length) % ACTS.length;
  const b = new Brush(`as${++sceneSeq}-`, 7919 * (i + 1));
  const body = ACTS[i]!(b) + finish(b, i + 3, TINT[i], i === 9 ? 0.5 : 0.36);
  // The banner pins its top edge just above the set piece: phones show about 130 units of height, wide screens
  // fewer, and the title plate covers the bottom, so the set piece sits in the top half of the band.
  const vb = crop === "banner" ? `0 ${BANNER_TOP[i]!} ${SW} 150` : `0 0 ${SW} ${SH}`;
  const fit = crop === "banner" ? "xMidYMin slice" : "xMidYMid slice";
  return `<svg class="act-scene" viewBox="${vb}" preserveAspectRatio="${fit}" aria-hidden="true"><defs>${b.defs.join("")}</defs>${body}</svg>`;
}

/** A smooth cubic curve through the stops (Catmull-Rom converted to Beziers). */
export function trailPath(pts: [number, number][]): string {
  if (pts.length === 0) return "";
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

// ---- The ground under the trail: a patchwork of fields per act ----
// The trail sits on painted country, not a blank card: a jittered grid of fields in the act's palette, some
// ploughed, with hedgerows along their edges drawn as round-capped dots (non-scaling, so they stay round when
// the box stretches from a phone column to a desktop strip). Painted once per act as an image.

type Ground = { base: string; patches: [string, string, string]; hedge: string; leaf: string };
// Plan item 547: the near-grey acts (Saltmarsh, Shingle Bay, the Rift, the Merger, Kingsmarket) given hues of their
// own (samphire and creek, sand and dune grass, red earth, steel and lawn, gold and heather) so richer() has colour to push.
const GROUND: Ground[] = [
  { base: "#e9e5c6", patches: ["#d4dea4", "#eadb9e", "#c6d896"], hedge: "#55743a", leaf: "#7d9c4f" },
  { base: "#e4ddcb", patches: ["#d2c7a4", "#dccab3", "#c4c79e"], hedge: "#6e6650", leaf: "#8f8a66" },
  { base: "#dfe4c6", patches: ["#c6d8a4", "#e2d6a8", "#a9cfc0"], hedge: "#66784c", leaf: "#8a9c66" },
  // Plan item 702: Rivermead's water meadow was #c0dbc2, which the richer() lift made a near-white mint (a pale column down the phone map)
  // Plan item 837: and its #aac9a8 still lifted to a mint (#89e084) that read as a pale teal column beside the lime and
  // gold fields at D: a warmer sage (lifted to a meadow green)
  { base: "#e4ebcd", patches: ["#cde0ab", "#e6e0ad", "#acc896"], hedge: "#4f7a3c", leaf: "#78a355" },
  { base: "#dfe5c5", patches: ["#c4d69c", "#d8d399", "#b6cb91"], hedge: "#41612f", leaf: "#678a43" },
  { base: "#efe3c6", patches: ["#e3cf9c", "#ecd9b4", "#b9d0b0"], hedge: "#7a7058", leaf: "#a09878" },
  { base: "#e4d6c4", patches: ["#d6b99a", "#dcc6a0", "#c3c193"], hedge: "#5e4e40", leaf: "#85725e" },
  { base: "#ece3cc", patches: ["#e1cf9f", "#d6d6a2", "#e7c8a2"], hedge: "#66733f", leaf: "#8e9b5a" },
  { base: "#d4e2d6", patches: ["#a6c4e2", "#e0cc8a", "#98c9a2"], hedge: "#44694c", leaf: "#6a9c72" },
  { base: "#e8dcc6", patches: ["#e0c290", "#d6b6cc", "#e6cc8a"], hedge: "#5d4e46", leaf: "#85746a" },
];

/** Plan item 274: a colour mixed toward a warm white by k (0 to 1), for a hedge's lit leaves. */
function lift(c: string, k: number): string {
  const w = [255, 251, 226];
  return `#${[1, 3, 5].map((i, j) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + w[j]! * k).toString(16).padStart(2, "0")).join("")}`;
}

const rgbOf = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const hexOf = (v: number[]): string => "#" + v.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, "0")).join("");
/** `b` painted over `a` at opacity t. */
function mixHex(a: string, b: string, t: number): string {
  const [x, y] = [rgbOf(a), rgbOf(b)];
  return hexOf(x.map((v, j) => v * (1 - t) + y[j]! * t));
}
/** WCAG contrast ratio of two hex colours. */
export function contrastHex(a: string, b: string): number {
  const lum = (c: string): number => {
    const [r, g, bl] = rgbOf(c).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [p, q] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (p! + 0.05) / (q! + 0.05);
}
/** Plan item 663: a furrow's ink, the field stepped toward `ink` until it stands 1.18:1 against it. */
function furrowInk(field: string, ink: string): string {
  let t = 0;
  while (t < 1 && contrastHex(field, mixHex(field, ink, t + 0.02)) <= 1.18) t += 0.02;
  return mixHex(field, ink, t);
}

/** Plan item 230: a colour pushed away from its grey (k > 1 saturates), for the won land's richer fields. */
function richer(c: string, k: number): string {
  const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const grey = 0.3 * v[0]! + 0.59 * v[1]! + 0.11 * v[2]!;
  return "#" + v.map((x) => Math.round(Math.min(255, Math.max(0, grey + (x - grey) * k))).toString(16).padStart(2, "0")).join("");
}

/**
 * Plan item 428: what an act's land carries beyond its fields: Saltmarsh and Shingle Bay's creeks winding through
 * mudflats with samphire along them, Rivermead's drains, Highmoor's peat hags. Painted under the hedges, seeded.
 */
function LAND_FEATURES(i: number): string {
  const rand = mulberry(9157 * (i + 1));
  const creek = (y0: number, amp: number, col: string, w: number): string => {
    let d = `M-2 ${f(y0)}`;
    for (let x = 0; x <= 104; x += 8) d += ` Q${f(x + 4)} ${f(y0 + (rand() - 0.5) * amp * 2)} ${f(x + 8)} ${f(y0 + (rand() - 0.5) * amp)}`;
    return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".85"/>`;
  };
  const blobs = (n: number, col: string, rx: number, ry: number, a: number): string => {
    let o = "";
    for (let k = 0; k < n; k++) o += `<ellipse cx="${f(4 + rand() * 92)}" cy="${f(8 + rand() * 84)}" rx="${f(rx * (0.6 + rand() * 0.8))}" ry="${f(ry * (0.6 + rand() * 0.8))}" fill="${col}" opacity="${f(a)}"/>`;
    return o;
  };
  // Plan item 455: sea lavender as sprays of small flowers, not flat lilac ovals (they read as blotches on the land);
  // the same seeded draws as blobs(), so everything painted after it keeps its place.
  const sprays = (n: number, col: string, rx: number, ry: number, a: number): string => {
    let o = "";
    const dots: Array<[number, number]> = [[0, 0], [-0.7, 0.3], [0.65, 0.25], [-0.3, -0.6], [0.35, -0.55], [0.05, 0.75], [-0.9, -0.2], [0.9, -0.15]];
    for (let k = 0; k < n; k++) {
      const cx = 4 + rand() * 92, cy = 8 + rand() * 84, sx = rx * (0.6 + rand() * 0.8), sy = ry * (0.6 + rand() * 0.8);
      for (const [dx, dy] of dots) o += `<ellipse cx="${f(cx + dx * sx)}" cy="${f(cy + dy * sy)}" rx="${f(sx * 0.16)}" ry="${f(sy * 0.16)}" fill="${col}" opacity="${f(a)}"/>`;
    }
    return o;
  };
  // act index i is 0-based: 2 Saltmarsh, 5 Shingle Bay, 3 Rivermead, 1 Highmoor
  if (i === 2 || i === 5)
    return blobs(9, "#b9ad8e", 7, 5, 0.45) + blobs(14, "#7e9a5a", 2.4, 1.8, 0.5) + sprays(10, "#8f7cb6", 1.6, 1.2, 0.8) + creek(40, 6, "#8fb3bf", 5) + creek(64, 5, "#8fb3bf", 3.5) + creek(40, 6, "#cfe2e6", 1.4);
  if (i === 3) return creek(38, 3, "#8fb7c4", 3) + creek(70, 3, "#8fb7c4", 3) + blobs(10, "#a8c47a", 5, 3, 0.35);
  if (i === 1) return blobs(16, "#6e5a44", 2.6, 1.4, 0.4) + blobs(12, "#8e6a84", 4, 2.6, 0.35);
  // Drifts of small flowers in clusters.
  const drift = (n: number, col: string, per = 22): string => {
    let o = "";
    for (let k = 0; k < n; k++) {
      const cx = 4 + rand() * 92;
      const cy = 8 + rand() * 84;
      for (let j = 0; j < per; j++) o += `<circle cx="${f(cx + (rand() - 0.5) * 9)}" cy="${f(cy + (rand() - 0.5) * 6)}" r=".55" fill="${col}" opacity=".7"/>`;
    }
    return o;
  };
  // Oakvale: a woodland floor, drifts of bluebells and wild garlic over leaf litter.
  if (i === 4) return blobs(22, "#a07a4a", 4, 2.6, 0.3) + blobs(12, "#4e6e34", 3, 2, 0.25) + drift(10, "#6f74c4", 28) + drift(7, "#f4f4e6", 26);
  // Brindle: a hay meadow, buttercups and clover in drifts, darker tussocks.
  if (i === 0) return blobs(14, "#6f8e3e", 3.2, 2, 0.22) + drift(9, "#f2c63a", 26) + drift(6, "#f6f2e2", 24);
  return blobs(12, "#ffffff", 3, 2, 0.12) + blobs(10, "#5e7a3a", 3, 2, 0.12);
}

/**
 * The act's patchwork. Plan item 230: `won` (one flag per stop, in lane order) colours in the fields nearest a won
 * stop, so the country fills with colour as the act is played; the rest keep the act's pale palette.
 */
/** Plan item 663: an act's plain ground colour (the patchwork's base), for the band behind its banner. */
export function groundBase(n: number): string {
  const i = (((n - 1) % GROUND.length) + GROUND.length) % GROUND.length;
  const g = GROUND[i]!;
  // Plan item 702: the banner's backdrop is the fields' own mean tone (the base under its patches at about the
  // opacity they're laid), not the bare base: the base alone is far paler than the painted fields, and over the act's
  // top row it read as a milky haze (Rivermead's at D).
  const patches = g.patches.map((c) => rgbOf(richer(c, 2.8)));
  const mean = hexOf([0, 1, 2].map((j) => patches.reduce((a, v) => a + v[j]!, 0) / patches.length));
  return mixHex(richer(g.base, 2.6), mean, 0.7);
}

export function groundSvg(n: number, won: boolean[] = [], wt = 1, narrow = false): string {
  const i = (((n - 1) % GROUND.length) + GROUND.length) % GROUND.length;
  const g = GROUND[i]!;
  const rand = mulberry(4271 * (i + 1));
  // Plan item 837: a phone's act is about 2.5x taller than wide, and the ground is stretched over it, so its seven
  // columns of fields became full-height pale and yellow strips that read as rendering artifacts: four by eight there.
  const C = narrow ? 4 : 7;
  const R = narrow ? 8 : 4;
  const v: Pt[][] = [];
  for (let r = 0; r <= R; r++) {
    v.push([]);
    for (let c = 0; c <= C; c++) {
      const edge = r === 0 || r === R || c === 0 || c === C;
      const jx = edge ? 0 : (rand() - 0.5) * 7;
      const jy = edge ? 0 : (rand() - 0.5) * 12;
      v[r]!.push([(c / C) * 100 + jx, (r / R) * 100 + jy]);
    }
  }
  const P = (p: Pt): string => `${f(p[0])} ${f(p[1])}`;
  let cells = "";
  let ploughed = "";
  let clips = "";
  for (let r = 0; r < R; r++)
    for (let c = 0; c < C; c++) {
      const q = [v[r]![c]!, v[r]![c + 1]!, v[r + 1]![c + 1]!, v[r + 1]![c]!];
      const d = `M${q.map(P).join("L")}Z`;
      const k = Math.floor(rand() * 4);
      const op = 0.55 + rand() * 0.4;
      // The stop nearest this field's middle (stops sit at x 10-90% in two rows at 30% and 76%, the second row
      // running back right to left).
      const cx = (q[0]![0] + q[2]![0]) / 2;
      const cy = (q[0]![1] + q[2]![1]) / 2;
      const srow = cy < 53 ? 0 : 1;
      const scol = Math.max(0, Math.min(4, Math.floor(cx / 20)));
      const stop = srow * 5 + (srow === 0 ? scol : 4 - scol);
      const lush = won[stop] === true;
      // Plan item 547: every field in full colour (the act's pale palette pushed off its grey), a won one a step
      // richer still and wholly opaque, so the land is painted country before a stop is played.
      const baseC = richer(g.base, 2.6);
      let field: string;
      if (k < 3) {
        const fc = richer(g.patches[k]!, lush ? 3.6 : 2.8);
        const fo = lush ? 1 : Math.max(op, 0.88);
        cells += `<path d="${d}" fill="${fc}" opacity="${f(fo)}"/>`;
        field = mixHex(baseC, fc, Math.round(fo * 10) / 10);
      } else if (lush) {
        cells += `<path d="${d}" fill="${richer(g.patches[0], 3)}" opacity=".85"/>`;
        field = mixHex(baseC, richer(g.patches[0], 3), 0.85);
      } else {
        // Plan item 428: the fourth kind is rough grazing, a deeper tone of the act's hedge green, not the bare card.
        const go = 0.5 + rand() * 0.15;
        cells += `<path d="${d}" fill="${g.leaf}" opacity="${f(go)}"/>`;
        field = mixHex(baseC, g.leaf, Math.round(go * 10) / 10);
      }
      // Plan item 428: each field shaded by a soft light across it, at its own angle, so a big field isn't one tone.
      cells += `<path d="${d}" fill="url(#sh${i}-${Math.floor(rand() * 4)})"/>`;

      // Plan item 274: a ploughed field's furrows are drawn lines at a steady 1.4 px (non-scaling), clipped to the
      // field; a stretched pattern drew them as broad ruled stripes on a wide screen.
      if (rand() < 0.3) {
        const a = ((20 + rand() * 50) * Math.PI) / 180;
        const [dx, dy] = [Math.cos(a), Math.sin(a)];
        let rows = "";
        for (let t = -12; t <= 12; t += 1.3) {
          const [ox, oy] = [cx - dy * t, cy + dx * t];
          rows += `M${f(ox - dx * 14)} ${f(oy - dy * 14)}L${f(ox + dx * 14)} ${f(oy + dy * 14)}`;
        }
        clips += `<clipPath id="pc${i}-${r}-${c}"><path d="${d}"/></clipPath>`;
        // Plan item 663: the furrows are a quiet texture, never hatching over the map: their ink is the field's own
        // colour stepped toward the hedge until it stands 1.18:1 against the field, no further (it read up to 1.5:1).
        ploughed += `<path clip-path="url(#pc${i}-${r}-${c})" d="${rows}" stroke="${furrowInk(field, g.hedge)}" data-on="${field}" stroke-width="1.4" vector-effect="non-scaling-stroke" fill="none" class="furrows"/>`;
      }
    }
  let hedges = "";
  for (let r = 0; r <= R; r++)
    for (let c = 0; c < C; c++) if (r > 0 && r < R && rand() < 0.65) hedges += `M${P(v[r]![c]!)}L${P(v[r]![c + 1]!)}`;
  for (let c = 1; c < C; c++) for (let r = 0; r < R; r++) if (rand() < 0.6) hedges += `M${P(v[r]![c]!)}L${P(v[r + 1]![c]!)}`;
  const ve = 'vector-effect="non-scaling-stroke" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">` +
    // Plan item 428: a paper-and-grass grain over the land (it read as flat pale squares), multiplied in faintly.
    `<defs>${[0, 1, 2, 3].map((a) => `<linearGradient id="sh${i}-${a}" gradientTransform="rotate(${a * 45 + 20} .5 .5)"><stop offset="0" stop-color="#fffbe8" stop-opacity=".3"/><stop offset=".5" stop-color="#fffbe8" stop-opacity="0"/><stop offset="1" stop-color="${g.hedge}" stop-opacity=".3"/></linearGradient>`).join("")}${clips}<radialGradient id="sun${i}" cx="100" cy="0" r="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff3c8" stop-opacity=".42"/><stop offset=".45" stop-color="#fff3c8" stop-opacity="0"/><stop offset=".75" stop-color="${g.hedge}" stop-opacity="0"/><stop offset="1" stop-color="${g.hedge}" stop-opacity=".3"/></radialGradient><radialGradient id="vg${i}" cx="50" cy="50" r="74" gradientUnits="userSpaceOnUse"><stop offset=".55" stop-color="#2a2010" stop-opacity="0"/><stop offset="1" stop-color="#2a2010" stop-opacity=".3"/></radialGradient><filter id="gr${i}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6 0.9" numOctaves="2" seed="${i + 3}"/><feColorMatrix values="0 0 0 0 0.32  0 0 0 0 0.3  0 0 0 0 0.18  0 0 0 .9 -.12"/></filter></defs>` +
    `<rect width="100" height="100" fill="${richer(g.base, 2.6)}"/>${cells}${ploughed}` +

    LAND_FEATURES(i) +
    // ...and each hedge throws a soft shadow just below it, so the rows stand up from the fields.
    `<path d="${hedges}" stroke="#2a2010" stroke-width="${f(10 * wt)}" opacity=".13" transform="translate(0 1.1)" ${ve}/>` +
    // Plan item 274: field hedges as hedgerows, not ruled lines: a dark root band, rounded crowns along it and lit
    // leaves on every other crown. `wt` scales them (a phone's 390 px band takes about 0.6).
    `<path d="${hedges}" stroke="${g.hedge}" stroke-width="${f(7 * wt)}" opacity=".55" ${ve}/>` +
    `<path d="${hedges}" stroke="${g.hedge}" stroke-width="${f(11 * wt)}" stroke-dasharray="0 ${f(9 * wt)}" opacity=".7" ${ve}/>` +
    `<path d="${hedges}" stroke="${g.leaf}" stroke-width="${f(8.5 * wt)}" stroke-dasharray="0 ${f(9 * wt)}" ${ve}/>` +
    `<path d="${hedges}" stroke="${lift(g.leaf, 0.35)}" stroke-width="${f(4 * wt)}" stroke-dasharray="0 ${f(18 * wt)}" opacity=".8" ${ve}/>` +
    // Plan item 547: the paper's grain over the paint, and the sun from the top right: warm light falling across
    // the land from that corner, the far corner in the hedges' shade.
    `<rect width="100" height="100" filter="url(#gr${i})" opacity=".55"/>` +
    `<rect width="100" height="100" fill="url(#sun${i})"/>` +
    // Plan item 663: a painted vignette, the land's edges a step deeper, so the act reads as one framed country.
    `<rect width="100" height="100" fill="url(#vg${i})"/>` +
    `</svg>`
  );
}

/**
 * Plan item 153: the hedge along an act's foot, where its ground meets the next act's: one repeating tile in the
 * act's own hedge greens (a dark root band, leafy crowns along the top, a few lit leaves), flat along the border.
 */
export function hedgeTile(n: number): string {
  const i = (((n - 1) % GROUND.length) + GROUND.length) % GROUND.length;
  const g = GROUND[i]!;
  const rand = mulberry(911 * (i + 1));
  const W = 360;
  let crowns = "";
  let lit = "";
  const crown = (x: number, y: number, r: number): void => {
    crowns += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;
    if (rand() < 0.75) lit += `<circle cx="${f(x - r * 0.28)}" cy="${f(y - r * 0.42)}" r="${f(r * 0.45)}"/>`;
  };
  for (let x = -8; x < W + 12; x += 8 + rand() * 7) crown(x, 30 + rand() * 4, 7 + rand() * 6);
  // A hedgerow tree or two stand up out of the hedge.
  let trunks = "";
  for (const tx of [70 + rand() * 40, 230 + rand() * 60]) {
    const s = 0.8 + rand() * 0.35;
    trunks += `<path d="M${f(tx - 2 * s)} 40L${f(tx - 1.2 * s)} ${f(24 - 6 * s)}h${f(2.4 * s)}L${f(tx + 2 * s)} 40z" fill="#5a4330"/>`;
    for (let k = 0; k < 7; k++) crown(tx + (rand() - 0.5) * 26 * s, 13 - 5 * s + rand() * 12 * s, (9 + rand() * 5) * s);
  }
  // The tile repeats every W px: crowns past an edge are drawn again on the other side.
  const both = (id: string): string => `<use href="#${id}"/><use href="#${id}" x="-${W}"/><use href="#${id}" x="${W}"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 48" width="${W}" height="48">` +
    `<defs><g id="c">${crowns}</g><g id="l">${lit}</g></defs>` +
    trunks +
    `<rect x="0" y="34" width="${W}" height="14" fill="${g.hedge}"/>` +
    `<g fill="${g.hedge}">${both("c")}</g>` +
    `<g fill="${g.leaf}" opacity=".85">${both("l")}</g>` +
    `<path d="M0 47h${W}" stroke="#2e2a1c" stroke-width="2" opacity=".3"/>` +
    `</svg>`
  );
}

/** The field gate the lane leaves an act by: two posts and a five-bar gate swung open against the hedge. */
const HEDGE_GATE =
  '<svg viewBox="0 0 72 48" aria-hidden="true">' +
  '<rect x="9" y="16" width="6" height="32" rx="1" fill="#6b4a2b"/><rect x="57" y="16" width="6" height="32" rx="1" fill="#6b4a2b"/>' +
  '<path d="M9.5 17h5M57.5 17h5" stroke="#b08a5c" stroke-width="2"/>' +
  // Plan item 347: a five-bar leaf hinged on the left post: shut across the gap before a locked act, swung back to
  // the hedge once the act is open (styles turn it on its hinge).
  '<g class="gate-leaf" stroke="#d9b47c" stroke-width="2.4" stroke-linecap="round"><path d="M15 21H57M15 26H57M15 31H57M15 36H57M15 41H57M15 41L57 21M33 21V41"/></g>' +
  "</svg>";

const svgImg = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Cath's cottage at the start of the journey: thatch, a lit window, smoke, a gate, and the lane leaving the door. */
const COTTAGE =
  '<svg class="home-art" viewBox="0 0 96 64" aria-hidden="true">' +
  '<ellipse cx="48" cy="52" rx="40" ry="6" fill="#55743a" opacity=".22"/>' +
  '<path d="M66 14c3-5 9-5 10-10M70 16c4-3 8-2 9-7" fill="none" stroke="#c9c3b6" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>' +
  '<rect x="63" y="14" width="7" height="14" fill="#8a5a3c"/>' +
  '<path d="M24 49V30h48v19z" fill="#f1e3c3" stroke="#6b4a2b" stroke-width="1.4"/>' +
  '<path d="M18 32Q22 16 48 13Q74 16 78 32Q60 29 48 30Q36 29 18 32z" fill="#d6a95a" stroke="#8a6230" stroke-width="1.4"/>' +
  '<path d="M26 26q22-8 44 0M30 21q18-6 36 0" fill="none" stroke="#a87d3a" stroke-width="1" opacity=".7"/>' +
  '<rect x="44" y="36" width="9" height="13" rx="4.5" fill="#6b4a2b"/>' +
  '<rect x="30" y="35" width="9" height="8" fill="#ffd27a" stroke="#6b4a2b" stroke-width="1.2"/><path d="M34.5 35v8M30 39h9" stroke="#6b4a2b" stroke-width=".9"/>' +
  '<rect x="58" y="35" width="9" height="8" fill="#ffd27a" stroke="#6b4a2b" stroke-width="1.2"/><path d="M62.5 35v8M58 39h9" stroke="#6b4a2b" stroke-width=".9"/>' +
  '<circle cx="24" cy="47" r="5" fill="#7d9c4f"/><circle cx="20" cy="44" r="4" fill="#d87a8a"/><circle cx="73" cy="47" r="5" fill="#7d9c4f"/><circle cx="77" cy="44" r="3.5" fill="#f2c94c"/>' +
  '<path d="M8 50h12M8 46h12M10 44v8M16 44v8M76 50h12M76 46h12M80 44v8M86 44v8" stroke="#8a6230" stroke-width="1.4" stroke-linecap="round"/>' +
  "</svg>";

function drawLane(svg: SVGSVGElement, lane: [number, number][], detours: Array<[number, [number, number]]> = []): void {
  const base = svg.dataset.exit ? [...lane, [lane[lane.length - 1]![0], Number(svg.dataset.exitY) || 108] as [number, number]] : lane;
  // Plan item 138: a detour point goes in after lane point `i` (round a stop's name at a row's turn); the walked
  // stretch still ends on the same stop.
  const full: [number, number][] = [];
  base.forEach((p, i) => {
    full.push(p);
    for (const [at, q] of detours) if (at === i && i < base.length - 1) full.push(q);
  });
  const w0 = Math.min(Number(svg.dataset.walked ?? 0), base.length - 1);
  const walked = Math.min(w0 + detours.filter(([at]) => at < w0).length, full.length - 1);
  for (const pl of svg.querySelectorAll("path")) {
    const cls = pl.getAttribute("class");
    if (cls?.startsWith("foot-")) continue;
    // Plan item 720: the ruts are worn only where she has walked; the road ahead is a pale untrodden track.
    const trodden = cls === "lane-walked" || cls === "lane-ruts";
    pl.setAttribute("d", trodden ? (walked > 0 ? trailPath(full.slice(0, walked + 1)) : "") : trailPath(full));
  }
  // Plan item 789: on the map drawn just after a win, the trodden road inks in from the stop she cleared to the one
  // that has opened (styles.css dashes it from `--ink-from` to `--ink-to`, screen lengths since the lane's strokes
  // don't scale).
  if (svg.dataset.fresh && walked > 0) {
    const box = svg.getBoundingClientRect();
    const prev = Math.max(0, w0 - 1 + detours.filter(([at]) => at < w0 - 1).length);
    const len = (pts: [number, number][]): number => {
      if (pts.length < 2 || box.width < 1) return 0;
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", trailPath(pts));
      svg.append(p);
      const total = p.getTotalLength();
      let sum = 0;
      let last: DOMPoint | null = null;
      for (let k = 0; k <= 80; k++) {
        const q = p.getPointAtLength((total * k) / 80);
        if (last) sum += Math.hypot(((q.x - last.x) * box.width) / 100, ((q.y - last.y) * box.height) / 100);
        last = q;
      }
      p.remove();
      return sum;
    };
    const to = len(full.slice(0, walked + 1));
    svg.style.setProperty("--ink-from", `${Math.round(len(full.slice(0, prev + 1)))}px`);
    svg.style.setProperty("--ink-to", `${Math.ceil(to) + 2}px`);
  }
}

/**
 * Plan item 564: on the rows road the band between the two rows was empty ground (hedge-menu-D, y 470-700). A field
 * path leaves the lane between the third and fourth stops, winds down and west through the band in an S, and joins
 * row 2 between its last two stops: the two rows read as one country. Lane order: row 1 runs west to east (stops
 * 0-4), row 2 east to west (5-9). None on the vertical road (a phone), or with fewer than ten stops.
 */
export function footpathPoints(pts: [number, number][]): [number, number][] {
  if (pts.length < 10) return [];
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const a = mid(pts[2]!, pts[3]!);
  const b = mid(pts[8]!, pts[9]!);
  const d = b[1] - a[1];
  if (d <= 0) return [];
  const x = (t: number): number => Math.round((a[0] + (b[0] - a[0]) * t) * 10) / 10;
  const y = (t: number): number => Math.round((a[1] + d * t) * 10) / 10;
  // (the S: out a little east of the straight line near the top, west of it near the foot)
  const dx = Math.abs(b[0] - a[0]) * 0.18;
  return [
    a,
    [x(0.06) + dx * 0.4, y(0.3)],
    [x(0.38) + dx * 0.5, y(0.47)],
    [x(0.66) - dx * 0.5, y(0.55)],
    [x(0.94) - dx * 0.4, y(0.74)],
    b,
  ];
}

function drawFootpath(svg: SVGSVGElement, pts: [number, number][]): void {
  const d = trailPath(footpathPoints(pts));
  for (const pl of svg.querySelectorAll("path[class^='foot-']")) pl.setAttribute("d", d);
}

/** Threads each act's lane through the real centres of its nodes (and from the cottage door), in the svg's 0-100 box. */
const FOG_KEY = "hedgerow:fog:v1";
/** How many acts the map last showed open (0 if never), or record it. */
function fogSeen(set?: number): number {
  try {
    if (set !== undefined) localStorage.setItem(FOG_KEY, String(set));
    return Number(localStorage.getItem(FOG_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** Plan item 720: a swag of bunting for a cleared stop's coin: seven pennants on a sagging string, colours turned by
 *  the stop so neighbours differ. Colours come from the map's flag tokens (styles.css `.stop-bunting .bp-*`). */
function buntingSvg(id: number): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "stop-bunting");
  svg.setAttribute("viewBox", "0 0 100 30");
  svg.setAttribute("aria-hidden", "true");
  const sag = (x: number): number => 6 + 12 * Math.sin((x / 100) * Math.PI);
  let o = `<path class="bs" d="M0 6Q50 30 100 6"/>`;
  for (let k = 0; k < 7; k++) {
    const x0 = 6 + k * 13;
    const x1 = x0 + 9;
    const y0 = sag(x0) - 0.5;
    const y1 = sag(x1) - 0.5;
    o += `<path class="bp-${(k + id) % 4}" d="M${x0} ${y0.toFixed(1)}L${x1} ${y1.toFixed(1)}L${((x0 + x1) / 2).toFixed(1)} ${((y0 + y1) / 2 + 9).toFixed(1)}Z"/>`;
  }
  svg.innerHTML = o;
  return svg;
}

/** Plan item 720: one short line by a locked stop, naming the stop that opens it; it fades after a few seconds. */
function sayLocked(item: HTMLElement, prev: string | undefined): void {
  item.querySelector(".locked-say")?.remove();
  const line = document.createElement("span");
  line.className = "locked-say";
  line.setAttribute("role", "status");
  line.textContent = prev ? `Clear ${prev} first` : "Not open yet";
  item.append(line);
  window.setTimeout(() => line.remove(), 3200);
}

/** Plan item 230: the stops whose won land has already bloomed, so a new win blooms once. */
const LAND_KEY = "hedgerow:map-land-seen";
function landSeen(): Set<number> {
  try {
    return new Set((localStorage.getItem(LAND_KEY) ?? "").split(",").filter(Boolean).map(Number));
  } catch {
    return new Set();
  }
}
function saveLandSeen(seen: Set<number>): void {
  try {
    localStorage.setItem(LAND_KEY, [...seen].join(","));
  } catch {
    /* private mode: every win just shows coloured in */
  }
}

/** Two boxes overlap (a pixel of touching doesn't count). */
type Box = { left: number; top: number; right: number; bottom: number; width: number };
const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
/** An element's layout box within `root`, from offsets, so the stops' pop-in scale doesn't skew it. */
function boxIn(el: HTMLElement, root: HTMLElement): Box {
  let left = 0;
  let top = 0;
  let at: HTMLElement | null = el;
  while (at && at !== root) {
    left += at.offsetLeft;
    top += at.offsetTop;
    at = at.offsetParent as HTMLElement | null;
  }
  return { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight, width: el.offsetWidth };
}

/**
 * Plan item 18: name banners never sit on another stop's banner, flag or padlock. Each banner is placed in
 * reading order; one that would land on something already placed drops below it (the row grows, the flags
 * stay in line), with a short tie line back up to its flag. Run before the lane is threaded through the stops.
 */
/**
 * Plan item 756: how far the stops step off their rows (styles.css). The wave (`--wave-k`) only where the rows stand
 * far enough apart for the bottom row's 24 px lift (the act in play; a folded act's rows are 154 px apart at 1440x900,
 * and its names would meet the next row's coins); the lean into the band (`--dip-k`, 40 px more) only where they're
 * far apart (Saltmarsh at 1440x900, 390 px; not Brindle Hills under its cottage, 230). Measured flat.
 */
function setDips(trails: HTMLElement[]): void {
  // Batched (every write, then every read, then every write) so ten acts cost one layout, not ten; none at all where
  // the stagger doesn't apply (styles.css's media query: phones, tablets).
  for (const t of trails) {
    t.style.setProperty("--wave-k", "0");
    t.style.setProperty("--dip-k", "0");
  }
  if (!matchMedia("(min-width: 900px) and (min-height: 600px)").matches) return;
  const gaps = trails.map((trail) => {
    const a = trail.querySelector<HTMLElement>(".stop.r1 .level-num");
    const b = trail.querySelector<HTMLElement>(".stop.r2 .level-num");
    return !a || !b || a.offsetWidth < 1 ? 0 : boxIn(b, trail).top - boxIn(a, trail).top;
  });
  const k = (v: number) => String(Math.round(Math.max(0, Math.min(1, v)) * 100) / 100);
  trails.forEach((t, i) => {
    t.style.setProperty("--wave-k", k((gaps[i]! - 160) / 15));
    t.style.setProperty("--dip-k", k((gaps[i]! - 234) / 40));
  });
}

export function placeBanners(list: HTMLElement): void {
  setDips([...list.querySelectorAll<HTMLElement>(".trail")]);
  for (const trail of list.querySelectorAll<HTMLElement>(".trail")) {
    const names = [...trail.querySelectorAll<HTMLElement>(".node .level-name")];
    for (const n of names) {
      n.style.removeProperty("--drop");
      delete n.dataset.drop;
    }
    // Obstacles from other stops: their flags, padlocks and start tags; banners join as they're placed.
    const fixed = [...trail.querySelectorAll<HTMLElement>(".node .level-num, .node .level-lock, .node .start-tag")];
    const placed: { el: HTMLElement; node: Element | null }[] = fixed.map((el) => ({ el, node: el.closest(".node") }));
    const order = names
      .map((el) => ({ el, r: boxIn(el, trail) }))
      .sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left);
    for (const { el } of order) {
      const own = el.closest(".node");
      let drop = 0;
      for (let pass = 0; pass < 4; pass++) {
        const r = boxIn(el, trail);
        const hit = placed.map((p) => ({ ...p, b: boxIn(p.el, trail) })).find((p) => p.node !== own && p.b.width > 0 && overlaps(r, p.b));
        if (!hit) break;
        drop += hit.b.bottom - r.top + 3;
        el.style.setProperty("--drop", `${Math.ceil(drop)}px`);
        el.dataset.drop = "1";
      }
      placed.push({ el, node: own });
    }
    const you = trail.querySelector<HTMLElement>(".node .you");
    if (you) placeYou(you, trail, placed);
  }
}

/**
 * Plan item 124: Cath stands on the road beside her coin at full length, so on a row-2 stop her head can reach the
 * row-1 name above. She steps further along the road (her `data-side`), then lower, until her box meets no other
 * stop's coin, name, padlock or tag and stays inside the trail.
 */
function placeYou(you: HTMLElement, trail: HTMLElement, placed: { el: HTMLElement; node: Element | null }[]): void {
  you.style.removeProperty("--you-dx");
  you.style.removeProperty("--you-dy");
  you.style.removeProperty("--you-k");
  const own = you.closest(".node");
  // Plan item 406: on a phone's vertical road her own stop's name and 'Next' tag sit on the coin's outer side, where
  // she stood over them; there she stands on the road side of her coin and keeps clear of her own labels too.
  const vertical = matchMedia("(max-width: 599px)").matches;
  // (plan item 608: the names sit on the bend's inner side, so she stands on its outer side)
  if (vertical) you.dataset.side = own?.closest(".stop")?.classList.contains("vc1") ? "left" : "right";
  // Each name with 6 px to spare: it can still widen a little as the web font settles after this runs.
  // (Coins keep 3 px on a phone, so she fits on the road between two coins, 38 px apart, beside her own.)
  const others = placed
    .filter((p) => p.node !== own || vertical)
    .map((p) => ({ b: boxIn(p.el, trail), m: vertical && p.el.classList.contains("level-num") ? 3 : 6 }))
    .filter(({ b }) => b.width > 0)
    .map(({ b, m }) => ({ left: b.left - m, right: b.right + m, top: b.top - m, bottom: b.bottom + m, width: b.width + 2 * m }));
  const out = you.dataset.side === "right" ? 1 : -1;
  // Plan item 547: at her full height on a tall desktop (132 px since item 564) she may reach up into the row above;
  // with no clear spot she stands at 90% (119 px) rather than over a name.
  // Plan item 571: on a phone's vertical road, between two coins 40 px apart, she may find no clear spot at full
  // size (she stood over stop 21's coin at 390x844); there she steps down to 90% (65 px), then 80%.
  for (const k of vertical ? [1, 0.9, 0.8] : [1, 0.9]) {
    if (k < 1) {
      if (!vertical && getComputedStyle(you).height !== "132px") return;
      you.style.setProperty("--you-k", String(k));
    }
    const r = boxIn(you, trail);
    const step = Math.max(4, Math.round(r.width / 4));
    const tries: { dx: number; dy: number }[] = [];
    // (up to 14 steps out: item 377's larger desktop coins and one-line names leave her less room close in)
    // (on a phone at most two steps along, or she reads as the next coin's; then lower, or up past her coin's top)
    for (let i = 0; i <= (vertical ? 2 : 14); i++) for (let j = vertical ? -6 : 0; j <= 6; j++) tries.push({ dx: i * step, dy: j * 5 });
    tries.sort((a, b) => a.dx + 1.5 * Math.abs(a.dy) - (b.dx + 1.5 * Math.abs(b.dy)));
    for (const { dx, dy } of tries) {
      const left = r.left + out * dx;
      const box: Box = { left, right: left + r.width, top: r.top + dy, bottom: r.bottom + dy, width: r.width };
      if (box.left < 0 || box.right > trail.offsetWidth) continue;
      if (others.some((b) => overlaps(box, b))) continue;
      if (dx) you.style.setProperty("--you-dx", `${dx}px`);
      if (dy) you.style.setProperty("--you-dy", `${dy}px`);
      return;
    }
  }
}

function layoutLanes(list: HTMLElement): void {
  // Plan item 91: the lane into the next act's glimpse leaves from under the last stop shown (it was pinned at 10%
  // of the width and read as a stray gold line beside it).
  const fog = list.querySelector<HTMLElement>(".act-fog");
  const lastNum = [...list.querySelectorAll<HTMLElement>(".stop .level-num")].pop();
  if (fog && lastNum) {
    const f = fog.getBoundingClientRect();
    const n = lastNum.getBoundingClientRect();
    if (f.width > 0) fog.style.setProperty("--lane-x", `${Math.round(n.left + n.width / 2 - f.left)}px`);
  }
  const scenery: [HTMLElement, SVGSVGElement, boolean][] = [];
  for (const svg of list.querySelectorAll<SVGSVGElement>(".trail-path")) {
    const box = svg.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) continue;
    const at = (r: DOMRect, y = r.top + r.height / 2): [number, number] => [
      Math.round(((r.left + r.width / 2 - box.left) / box.width) * 1000) / 10,
      Math.round(((y - box.top) / box.height) * 1000) / 10,
    ];
    const trail = svg.parentElement!;
    const vertical = matchMedia("(max-width: 599px)").matches;
    trail.dataset.road = vertical ? "vertical" : "rows";
    // Plan item 209: coins measured by layout offsets, not client rects: the stops pop in scaled from their centre,
    // and on the vertical road a coin sits off its stop's centre, so a mid-animation read put the lane (and the
    // act's gate) beside it.
    const trailBox = trail.getBoundingClientRect();
    const pts = [...trail.querySelectorAll<HTMLElement>(".stop .level-num")].map((el) => {
      const b = boxIn(el, trail);
      return at(new DOMRect(trailBox.left + b.left, trailBox.top + b.top, b.width, el.offsetHeight));
    });
    if (!pts.length) continue;
    const door = trail.querySelector<HTMLElement>(".home-art");
    // Plan item 234: without the cottage the lane comes in from the band's left edge at the first stop's height (it
    // used to rise 8% above the stop and end in the air under the act's banner).
    const band = (trail.closest(".act") ?? trail).getBoundingClientRect();
    // On the vertical road the first stop's name sits beside its coin, on the left: a lane in from the left edge at
    // the coin's height ran through it (critique177 at P), so there it comes down from the band's top instead.
    const start: [number, number] = door
      ? at(door.getBoundingClientRect(), door.getBoundingClientRect().bottom - 14)
      : vertical
        ? [pts[0]![0], Math.max(0, Math.round(((band.top - box.top) / box.height) * 1000) / 10)]
        : [Math.round(((band.left - 4 - box.left) / box.width) * 1000) / 10, pts[0]![1]];
    // Plan item 138: at the turn from row 1 to row 2, and on the way out under the last stop, the lane ran straight
    // down through that stop's name; it swings round the name's outer side instead.
    // Plan item 177: names are measured by layout offsets (boxIn), not client rects, since the stops pop in scaled
    // down and a mid-animation read put the detour too close. The detour has two points, at the stop's height and at
    // the name's foot, so the curve turns round the plate instead of cutting its corner. Where the band has no room
    // outside the name (an upright phone's first column), the name steps inward (`--nudge-x`), its tie line kept on
    // its flag, so the lane passes outside it.
    const tb = trail.getBoundingClientRect();
    const nameEls = [...trail.querySelectorAll<HTMLElement>(".stop .level-name")];
    for (const n of nameEls) n.style.removeProperty("--nudge-x");
    const LANE = 10; // half the lane's verge (17 px) plus a little air
    const toX = (x: number) => Math.round(((x - box.left) / box.width) * 1000) / 10;
    const toY = (y: number) => Math.round(((y - box.top) / box.height) * 1000) / 10;
    const round = (el: HTMLElement | undefined, flag: [number, number] | undefined, side: 1 | -1): [number, number][] => {
      if (!el || !flag || el.offsetWidth < 1) return [];
      let r = boxIn(el, trail);
      const room = side > 0 ? box.right - (tb.left + r.right) : tb.left + r.left - box.left;
      const need = 12 + LANE;
      if (room < need) {
        const shift = Math.ceil(need - room);
        // As far as the gap to the next name in its row allows, never onto it.
        const row = nameEls.filter((o) => o !== el).map((o) => boxIn(o, trail)).filter((o) => o.top < r.bottom && r.top < o.bottom);
        const gap = side > 0 ? r.left - Math.max(0, ...row.filter((o) => o.right <= r.left + 1).map((o) => o.right)) : Math.min(trail.offsetWidth, ...row.filter((o) => o.left >= r.right - 1).map((o) => o.left)) - r.right;
        const step = Math.min(shift, Math.floor(gap - 4));
        if (step > 0) {
          el.style.setProperty("--nudge-x", `${-side * step}px`);
          r = { ...r, left: r.left - side * step, right: r.right - side * step };
        }
      }
      const x = toX(side > 0 ? tb.left + r.right + 12 : tb.left + r.left - 12);
      const cx = Math.max(1, Math.min(99, side > 0 ? Math.max(x, flag[0]) : Math.min(x, flag[0])));
      return [
        [cx, flag[1]],
        [cx, toY(tb.top + r.bottom)],
      ];
    };
    const detours: Array<[number, [number, number]]> = [];
    // On the vertical road the names sit beside their coins, off the road, so it needs no detours.
    if (pts.length > 5 && !vertical) for (const q of round(nameEls[4], pts[4], 1)) detours.push([5, q]);
    if (svg.dataset.exit && pts.length === 10 && !vertical) for (const q of round(nameEls[9], pts[9], -1)) detours.push([10, q]);
    // Plan item 153: the lane runs on out of the act through the field gate in the hedge at its foot.
    const li = svg.closest<HTMLElement>("li.act");
    if (svg.dataset.exit && li?.querySelector(".act-hedge")) {
      const lb = li.getBoundingClientRect();
      svg.dataset.exitY = String(Math.round(((lb.bottom + 4 - box.top) / box.height) * 1000) / 10);
      li.style.setProperty("--gate-x", `${Math.round(box.left + (pts[pts.length - 1]![0] / 100) * box.width - lb.left)}px`);
    }
    drawLane(svg, [start, ...pts], detours);
    // (only where the rows stand 140 px or more apart: a landscape phone's 105 px band crowded the names)
    const gap = pts.length >= 10 ? ((pts[9]![1] - pts[0]![1]) / 100) * box.height : 0;
    drawFootpath(svg, vertical || gap < 140 ? [] : pts);
    scenery.push([trail, svg, vertical]);
  }
  // Every lane is drawn before any prop is measured, so the layout is read once rather than once an act.
  const places = scenery.map(([trail, svg, vertical]) => placeScenery(trail, svg, vertical));
  for (const place of places) place();
}

/**
 * Plan item 274: settles the act's props on the open ground of its band: clear of every stop's coin, name, stars,
 * land and tag, Cath, the cottage, the level card and the lane (sampled along its bed). Returns the write.
 */
function placeScenery(trail: HTMLElement, svg: SVGSVGElement, phone: boolean): () => void {
  const none = (): void => {};
  const layer = trail.querySelector<HTMLElement>(".scenery");
  if (!layer) return none;
  const props = [...layer.querySelectorAll<HTMLElement>(".prop")];
  const w = trail.offsetWidth;
  const h = trail.offsetHeight;
  if (w < 1 || h < 1) return none;
  // Plan item 274: phone props near their small-desktop size (0.72 drew a sheep at 12 px); crowded ones still shrink.
  // Plan item 377: in a desktop act a screen tall (item 372) the band between the rows holds the act's landmarks at
  // scene scale (100-140 px), not scattered 60 px tokens (an ordinary act's trail is about 300 px); settle() still
  // shrinks one with no room.
  const k = phone ? 0.95 : h > 440 && w >= 880 ? 2.2 : w < 1000 ? 0.95 : 1.4;
  const sizes = props.map((el) => {
    const pw = Math.round(Number(el.dataset.w) * k);
    return { w: pw, h: Math.round((pw * 24) / 32) };
  });
  const obstacles: Box[] = [];
  const tb = trail.getBoundingClientRect();
  for (const el of trail.querySelectorAll<HTMLElement>(".stop .level-num, .stop .level-name, .stop .level-stars, .stop .level-medals, .stop .start-tag, .stop .you, .home-spot")) {
    if (el.offsetWidth > 0) obstacles.push(boxIn(el, trail));
  }
  // The land round each coin: its middle (the outer fade may sit under a prop).
  for (const el of trail.querySelectorAll<HTMLElement>(".stop .stop-land")) {
    const r = el.getBoundingClientRect();
    if (r.width < 1) continue;
    const cx = r.left - tb.left + r.width / 2;
    const cy = r.top - tb.top + r.height / 2;
    const hw = r.width * 0.42;
    const hh = r.height * 0.42;
    obstacles.push({ left: cx - hw, top: cy - hh, right: cx + hw, bottom: cy + hh, width: hw * 2 });
  }
  const li = trail.closest(".act");
  for (const el of li?.querySelectorAll<HTMLElement>(".level-card, .act-pencil-note") ?? []) {
    const r = el.getBoundingClientRect();
    if (r.width > 0) obstacles.push({ left: r.left - tb.left, top: r.top - tb.top, right: r.right - tb.left, bottom: r.bottom - tb.top, width: r.width });
  }
  const lane: [number, number][] = [];
  const box = svg.getBoundingClientRect();
  // (plan item 564: the field path too, so no prop stands on it)
  for (const bed of svg.querySelectorAll<SVGPathElement>(".lane-bed, .foot-bed")) {
    if (!bed.getAttribute("d")) continue;
    // About 80 points along the bed (getPointAtLength is slow), with the straight runs between filled in every 4 px.
    const len = bed.getTotalLength();
    let last: [number, number] | null = null;
    for (let i = 0; i <= 80; i++) {
      const p = bed.getPointAtLength((len * i) / 80);
      const q: [number, number] = [box.left - tb.left + (p.x / 100) * box.width, box.top - tb.top + (p.y / 100) * box.height];
      if (last) {
        const steps = Math.ceil(Math.hypot(q[0] - last[0], q[1] - last[1]) / 4);
        for (let t = 1; t < steps; t++) lane.push([last[0] + ((q[0] - last[0]) * t) / steps, last[1] + ((q[1] - last[1]) * t) / steps]);
      }
      lane.push(q);
      last = q;
    }
  }
  // Plan item 406: the act's props in threes, each three one set piece.
  // Plan item 428: one scale for the whole act: the largest that seats a full set (12 props, or all of a short list);
  // settle() no longer shrinks props one by one, which set one act's huts at half its boat's size.
  const spots = scenerySpots(Number(layer.dataset.act) || 1);
  const want = Math.min(12, props.length);
  // Plan item 547: on a wide band the twelve props stand as three vignettes of four (a farmyard, a pond and its
  // geese), each on its own patch of ground; a phone's narrow bends keep threes.
  const cluster = !phone && w >= 880 ? 4 : 3;
  let at = settle(sizes, spots, w, h, obstacles, lane, 10, cluster);
  for (const f of [0.85, 0.72, 0.6]) {
    if (at.filter(Boolean).length >= want) break;
    at = settle(sizes.map((z) => ({ w: Math.round(z.w * f), h: Math.round(z.h * f) })), spots, w, h, obstacles, lane, 10, cluster);
  }
  // A band too crowded for a full set at any one scale (open ground, not size, runs out) falls back to shrinking
  // the props that don't fit one by one, as before.
  if (at.filter(Boolean).length < want) {
    const loose = settle(sizes, spots, w, h, obstacles, lane, 10, cluster, [1, 0.78, 0.6, 0.45]);
    if (loose.filter(Boolean).length > at.filter(Boolean).length) at = loose;
  }
  const pads = vignettePads(at, sizes, cluster);
  // Measured; the caller writes every act's props after all are measured.
  return () => {
    props.forEach((el, i) => {
      const p = at[i];
      el.hidden = !p;
      if (!p) return;
      el.style.setProperty("left", `${p[0]}px`);
      el.style.setProperty("top", `${p[1]}px`);
      el.style.setProperty("width", `${p[2]}px`);
    });
    layer.querySelectorAll(".prop-pad").forEach((el) => el.remove());
    for (const b of pads) {
      const pad = document.createElement("i");
      pad.className = "prop-pad";
      pad.style.setProperty("left", `${b.left}px`);
      pad.style.setProperty("top", `${b.top}px`);
      pad.style.setProperty("width", `${b.right - b.left}px`);
      pad.style.setProperty("height", `${b.bottom - b.top}px`);
      layer.prepend(pad);
    }
  };
}

/**
 * Plan item 547: the ground each vignette stands on: one patch under every run of two or more of a group's props
 * standing side by side on one line, so a set piece reads as a place rather than tokens on the fields.
 */
function vignettePads(at: ([number, number, number] | null)[], sizes: { w: number; h: number }[], cluster: number): Box[] {
  const groups = new Map<number, Box[]>();
  at.forEach((p, i) => {
    if (!p) return;
    const h = (p[2] * sizes[i]!.h) / sizes[i]!.w;
    const g = Math.floor(i / cluster);
    groups.set(g, [...(groups.get(g) ?? []), { left: p[0], top: p[1], right: p[0] + p[2], bottom: p[1] + h, width: p[2] }]);
  });
  // Props that stand on one line (feet within 24 px) and close beside each other (28 px) share a patch.
  const near = (a: Box, b: Box): boolean => Math.abs(a.bottom - b.bottom) <= 24 && a.left < b.right + 28 && b.left < a.right + 28;
  const out: Box[] = [];
  for (const boxes of groups.values()) {
    const runs: Box[][] = [];
    for (const b of boxes) {
      const into = runs.filter((r) => r.some((o) => near(o, b)));
      const merged = [b, ...into.flat()];
      for (const r of into) runs.splice(runs.indexOf(r), 1);
      runs.push(merged);
    }
    for (const r of runs) {
      if (r.length < 2) continue;
      const left = Math.min(...r.map((b) => b.left));
      const right = Math.max(...r.map((b) => b.right));
      const foot = Math.max(...r.map((b) => b.bottom));
      const tall = r.reduce((t, b) => t + (b.bottom - b.top), 0) / r.length;
      out.push({ left: left - 18, top: foot - tall * 0.42, right: right + 18, bottom: foot + 12, width: right - left + 36 });
    }
  }
  return out;
}

let laneObserver: ResizeObserver | null = null;

/**
 * Plan item 73: picking another open stop, Cath walks the trail to it before its card opens (600 ms). Reduced
 * motion opens at once; so do test runs, unless the page asks for `?walk`.
 */
function walkThenOpen(list: HTMLElement, to: HTMLElement, go: () => void): void {
  const you = list.querySelector<HTMLElement>(".node .you");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator.webdriver && !new URLSearchParams(location.search).has("walk"));
  if (!you || you.closest(".node") === to || still) return go();
  const a = you.getBoundingClientRect();
  you.classList.remove("walking", "picked");
  // Plan item 124: she stands on the road beside the coin, on its side toward the next stop.
  (to.querySelector(".level-num") ?? to).append(you);
  you.dataset.side = to.dataset.side ?? "right";
  const z = you.getBoundingClientRect();
  you.style.setProperty("--walk-x", `${a.left - z.left}px`);
  you.style.setProperty("--walk-y", `${a.top - z.top}px`);
  void you.offsetWidth;
  you.classList.add("picked");
  window.setTimeout(go, 600);
}

/**
 * Plan item 663: her map token, a painted pin with her portrait in it (head and shoulders, in a pose: `data-pose`
 * for the e2e), its point on the road beside her stop. The full-length figure (item 124) drew her 25 px wide at D,
 * a stick against the land; the portrait reads as her at a glance.
 */
export function youPinSvg(pose: "clasped" | "hip" | "wave" | "walk"): string {
  const face = cathSvg({ framing: "bust", expression: pose === "wave" ? "delighted" : "smirk", pose }).replace(
    "<svg ",
    '<svg x="9" y="10" width="82" height="98" preserveAspectRatio="xMidYMin slice" ',
  );
  // A 100x150 pin: a gold-rimmed medallion (r 46 at 50,50) over a tapering point at 50,148.
  const body = "M50 148C44 128 30 110 17 92A46 46 0 1 1 83 92C70 110 56 128 50 148Z";
  return (
    `<svg class="you-pin" viewBox="0 0 100 150" aria-hidden="true">` +
    `<defs><linearGradient id="you-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6d27a"/><stop offset=".5" stop-color="#d49a32"/><stop offset="1" stop-color="#8f5d1c"/></linearGradient>` +
    `<radialGradient id="you-sky" cx=".5" cy=".3" r=".75"><stop offset="0" stop-color="#fff6dc"/><stop offset=".7" stop-color="#f1dfb2"/><stop offset="1" stop-color="#cfd9a8"/></radialGradient>` +
    `<clipPath id="you-clip"><circle cx="50" cy="50" r="38"/></clipPath></defs>` +
    `<path d="${body}" fill="url(#you-gold)" stroke="#5e3b12" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="M50 140C46 126 38 114 30 104" fill="none" stroke="#fff3cf" stroke-width="2" stroke-linecap="round" opacity=".55"/>` +
    `<circle cx="50" cy="50" r="40.5" fill="#fffaf0" stroke="#7a4c16" stroke-width="1.4"/>` +
    `<g clip-path="url(#you-clip)"><circle cx="50" cy="50" r="38" fill="url(#you-sky)"/>${face}</g>` +
    `<path d="M22 34A32 32 0 0 1 44 16" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>` +
    `</svg>`
  );
}

function setPose(you: HTMLElement, pose: "clasped" | "hip" | "wave" | "walk"): void {
  you.dataset.pose = pose;
  you.innerHTML = youPinSvg(pose);
}

/** The node Cath stood on at the last render, so she can walk to the new one. */
let lastNextId: number | null = null;

interface LevelCard {
  el: HTMLElement;
  show(lv: Level): void;
}

/**
 * Plan item 174: the level card's vignette, a painted catalogue plate of the field: meadow under a soft light, each
 * plot a furrowed bed in its own crop, the lane a rutted farm track with its verges, water and high ground, the
 * field's oaks and barns, all framed by a hedge. Drawn from the level's own layout, so each field has its own plate.
 */
const CROPS = [
  ["#d9b25a", "#b98c34"],
  ["#8fb35a", "#6a8f3c"],
  ["#c9a46a", "#9c7a44"],
  ["#a7c46c", "#7f9e48"],
] as const;
function fieldThumb(lv: Level, landscape = false): string {
  const S = 12;
  const w = lv.cols * S;
  const h = lv.rows * S;
  const key = (c: number, r: number) => `${c},${r}`;
  const lane = new Set([...lv.path, ...(lv.path2 ?? [])].map(([c, r]) => key(c, r)));
  const water = new Set((lv.terrain?.water ?? []).map(([c, r]) => key(c, r)));
  const high = new Set((lv.terrain?.high ?? []).map(([c, r]) => key(c, r)));
  const taken = new Set([...(lv.oaks ?? []), ...(lv.barns ?? [])].map(([c, r]) => key(c, r)));
  let beds = "";
  for (let r = 0; r < lv.rows; r++)
    for (let c = 0; c < lv.cols; c++) {
      const k = key(c, r);
      const x = c * S;
      const y = r * S;
      if (lane.has(k)) continue;
      if (water.has(k)) {
        beds += `<rect x="${x + 0.5}" y="${y + 0.5}" width="${S - 1}" height="${S - 1}" rx="4" fill="#6fa8c0"/><path d="M${x + 3} ${y + 6}q1.5-1.5 3 0t3 0" fill="none" stroke="#d8eef4" stroke-width=".9" stroke-linecap="round"/>`;
        continue;
      }
      if (taken.has(k)) continue;
      const [fill, row] = CROPS[(c * 7 + r * 3 + lv.id) % CROPS.length]!;
      const lift = high.has(k) ? `<rect x="${x + 1}" y="${y + 2}" width="${S - 2}" height="${S - 2}" rx="2.5" fill="#5a6b3a" opacity=".45"/>` : "";
      beds += `${lift}<rect x="${x + 1}" y="${y + 1}" width="${S - 2}" height="${S - 2}" rx="2.5" fill="${fill}"/><path d="M${x + 2.5} ${y + 4}h7M${x + 2.5} ${y + 6.5}h7M${x + 2.5} ${y + 9}h7" stroke="${row}" stroke-width=".9" stroke-linecap="round"/>`;
    }
  const trees = (lv.oaks ?? [])
    .map(([c, r]) => `<circle cx="${c * S + 6}" cy="${r * S + 7.5}" r="4.6" fill="#3f5f2a" opacity=".35"/><circle cx="${c * S + 6}" cy="${r * S + 5.5}" r="4.8" fill="#5d8a3a"/><circle cx="${c * S + 4.6}" cy="${r * S + 4.2}" r="1.8" fill="#86b257"/>`)
    .join("");
  const barns = (lv.barns ?? [])
    .map(([c, r]) => `<path d="M${c * S + 1.5} ${r * S + 11}V${r * S + 5.5}L${c * S + 6} ${r * S + 1.5}L${c * S + 10.5} ${r * S + 5.5}V${r * S + 11}z" fill="#b5533c" stroke="#5a2a1e" stroke-width=".8"/><rect x="${c * S + 4.5}" y="${r * S + 7}" width="3" height="4" fill="#f2e2c4"/>`)
    .join("");
  const track = (p: Array<[number, number]>) => p.map(([c, r], i) => `${i ? "L" : "M"}${c * S + S / 2} ${r * S + S / 2}`).join("");
  const lanes = [lv.path, ...(lv.path2 ? [lv.path2] : [])]
    .map(
      (p) =>
        `<path d="${track(p)}" fill="none" stroke="#7a5a36" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>` +
        `<path d="${track(p)}" fill="none" stroke="#d9bd8a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="${track(p)}" fill="none" stroke="#a9875a" stroke-width=".9" stroke-dasharray="2.5 2.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(-1.6 0)"/>`,
    )
    .join("");
  const pad = 6;
  // Plan item 324: a landscape copy for the D card (the field turned a quarter so its long side runs across the card,
  // which has width to spare and no height); the portrait one is the phone's.
  const turned = `<g transform="translate(0 ${w}) rotate(-90)">`;
  const open = landscape
    ? `<svg class="lcard-plate-wide" viewBox="${-pad} ${-pad} ${h + pad * 2} ${w + pad * 2}" aria-hidden="true">`
    : `<svg class="lcard-plate-tall" viewBox="${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}" aria-hidden="true">`;
  const [fw, fh] = landscape ? [h, w] : [w, h];
  return (
    open +
    `<defs><radialGradient id="lcm-${lv.id}${landscape ? "w" : ""}" cx=".35" cy=".25" r="1"><stop offset="0" stop-color="#b9d68a"/><stop offset=".6" stop-color="#8fb560"/><stop offset="1" stop-color="#6c9445"/></radialGradient></defs>` +
    `<rect x="${-pad}" y="${-pad}" width="${fw + pad * 2}" height="${fh + pad * 2}" rx="9" fill="#3f6a2c"/>` +
    `<rect x="${-pad + 2.5}" y="${-pad + 2.5}" width="${fw + pad * 2 - 5}" height="${fh + pad * 2 - 5}" rx="7" fill="none" stroke="#5d8a3a" stroke-width="3" stroke-dasharray="1 3.2" stroke-linecap="round"/>` +
    `<rect width="${fw}" height="${fh}" rx="4" fill="url(#lcm-${lv.id}${landscape ? "w" : ""})"/>` +
    (landscape ? turned : "<g>") +
    beds + lanes + barns + trees +
    // Plan item 493: the first round's convoy rolls down the lane here (platepreview.ts).
    `<g class="lcard-convoy"></g>` +
    "</g>" +
    `<rect width="${fw}" height="${fh}" rx="4" fill="none" stroke="#fff6dc" stroke-opacity=".35" stroke-width="1"/>` +
    `</svg>`
  );
}

/**
 * Plan item 923: the level card's still as a postcard from the field: its twist drawn as weather over the photo (rain
 * streaks, fog, night, gusts, a drought's glare), a cream card edge, and a postmark carrying the level's number and
 * name, so the card says where you are going and what the sky is doing before a word is read. In the still's own
 * 400x275 viewBox; `id` keeps the gradients unique per card.
 */
export function postcardMarks(lv: Pick<Level, "id" | "name" | "twists">, id: string): string {
  const tw = new Set(lv.twists ?? []);
  let sky = "";
  if (tw.has("rain")) {
    sky += `<rect width="400" height="275" fill="#3d5a73" opacity=".24"/>`;
    let d = "";
    for (let i = 0; i < 46; i++) {
      const x = (i * 97) % 430 - 20, y = (i * 61) % 290 - 10;
      d += `M${x} ${y}l-7 18`;
    }
    sky += `<path class="pc-rain" d="${d}" stroke="#eef6fd" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>`;
  }
  if (tw.has("fog")) sky += `<defs><linearGradient id="${id}-fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f1ea" stop-opacity=".75"/><stop offset=".55" stop-color="#f4f1ea" stop-opacity=".28"/><stop offset="1" stop-color="#f4f1ea" stop-opacity=".5"/></linearGradient></defs><rect class="pc-fog" width="400" height="275" fill="url(#${id}-fog)"/>`;
  if (tw.has("night")) sky += `<rect class="pc-night" width="400" height="275" fill="#14203d" opacity=".42"/><circle cx="56" cy="50" r="15" fill="#f6eecf"/><circle cx="63" cy="45" r="13" fill="#2a3a5e" opacity=".9"/>`;
  if (tw.has("wind")) sky += `<path class="pc-wind" d="M20 70q60-22 120 0t110-6M60 150q70-20 140 2t120-8M10 225q60-18 130 0" fill="none" stroke="#fffaf0" stroke-width="3" stroke-linecap="round" opacity=".75"/>`;
  if (tw.has("drought")) sky += `<rect class="pc-drought" width="400" height="275" fill="#e9b04a" opacity=".2"/><circle cx="60" cy="52" r="20" fill="#ffd86b" opacity=".85"/>`;
  const name = lv.name.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  // the postmark: a double ring at the top right, the level's number and name inside, wavy cancel lines beside it
  const mark =
    `<g class="pc-postmark" transform="translate(334 60) rotate(-12) scale(1.15)">` +
    `<circle r="40" fill="#fbf5e6" fill-opacity=".9" stroke="#7a2e22" stroke-width="2.4"/>` +
    `<circle r="34" fill="none" stroke="#7a2e22" stroke-width="1"/>` +
    `<text y="-9" text-anchor="middle" font-size="11" font-weight="800" letter-spacing="1.5" fill="#7a2e22">LEVEL ${lv.id}</text>` +
    `<text y="9" text-anchor="middle" font-size="10" font-weight="700" fill="#7a2e22" textLength="${Math.min(60, lv.name.length * 5.6)}" lengthAdjust="spacingAndGlyphs">${name}</text>` +
    `<path d="M-28 20h56" stroke="#7a2e22" stroke-width="1"/>` +
    `<path d="M-112 -14q10-6 20 0t20 0t20 0M-112 -2q10-6 20 0t20 0t20 0M-112 10q10-6 20 0t20 0t20 0" fill="none" stroke="#7a2e22" stroke-width="1.6" opacity=".7"/>` +
    `</g>`;
  const edge = `<rect class="pc-edge" x="3" y="3" width="394" height="269" rx="6" fill="none" stroke="#fbf5e6" stroke-width="7"/>`;
  return `<g class="lcard-postcard" data-twists="${[...tw].join(" ")}">${sky}${edge}${mark}</g>`;
}

/** Plan item 174: one line on what a vehicle does to you, for its portrait on the level card. */
/**
 * Plan item 521: each vehicle on the level card names the tower in this level's kit that answers it best: a slowing
 * tower for a fast one on the ground, the hardest single hit for heavy plant and bosses, splash for what splits, the Radio Mast for
 * stealth, else the first that reaches it without an upgrade.
 */
export function counterFor(kind: EnemyKind, kit: readonly TowerKind[]): { tower: TowerKind; verb: string; upgrade: boolean } | null {
  const counters = countersFor(kind, kit);
  if (!counters.length) return null;
  const ready = counters.filter((t) => !needsUpgrade(kind, t));
  const pool = ready.length ? ready : counters;
  const traits = traitsOf(kind);
  const hit = (t: TowerKind) => TOWERS[t].damage[0] ?? 0;
  let tower: TowerKind | undefined;
  let verb = "stops it";
  if (traits.includes("stealth") && kit.includes("mast")) [tower, verb] = ["mast", "spots it"];
  // (a hedge or a pond can't hold up what flies over them)
  else if (traits.includes("fast") && !traits.includes("flies")) {
    const slow = kit.find((t) => towerRole(t) === "slow");
    if (slow) [tower, verb] = [slow, "slows it"];
  } else if (traits.some((t) => t === "heavy" || t === "boss" || t === "armour")) {
    tower = [...pool].sort((a, b) => hit(b) - hit(a))[0];
    verb = "breaks it";
  } else if (traits.includes("splits")) {
    const splash = pool.find((t) => towerRole(t) === "splash");
    if (splash) [tower, verb] = [splash, "mops it up"];
  }
  tower ??= pool[0]!;
  return { tower, verb, upgrade: needsUpgrade(kind, tower) };
}

/** At D the counter rides the vehicle's portrait as its tower's badge (the card has no height to spare at 1440x900). */
function counterBadge(kind: EnemyKind, lv: Level): string {
  const c = counterFor(kind, lv.towers);
  return c ? `<img class="lcard-counter-badge" src="${towerIcon(c.tower)}" alt="" title="${TOWERS[c.tower].name} ${c.verb}">` : "";
}

function counterLine(kind: EnemyKind, lv: Level): string {
  const c = counterFor(kind, lv.towers);
  if (!c) return "";
  return `<span class="lcard-counter" data-counter="${c.tower}">${TOWERS[c.tower].name}${c.upgrade ? " (upgraded)" : ""} ${c.verb}</span>`;
}

/** Plan item 624: a vehicle's one trait as a word, for its picture chip on the D card. */
const TRAIT_WORD: Record<string, string> = { boss: "Boss", flies: "Flies", stealth: "Unseen", armour: "Plated", wrapped: "Wrapped", sealed: "Sealed", reefer: "Chilled", heavy: "Heavy", splits: "Splits", fast: "Fast", slow: "Slow" };
function traitWord(kind: EnemyKind): string {
  const t = traitsOf(kind)[0];
  return t ? (TRAIT_WORD[t] ?? t) : "Steady";
}

function threatLine(kind: EnemyKind): string {
  const e = ENEMIES[kind];
  if (e.hp >= 1500) return "The boss: a long, hard slog.";
  if (e.flying) return "Flies over the hedges.";
  if (e.stealth) return "Unseen till a Radio Mast spots it.";
  if (e.armor) return "Plated: shrugs off light shots.";
  if (e.shield) return "Wrapped: the first hit only pops it.";
  if (e.charm) return "Charms towers into holding fire.";
  if (e.jam) return "Slows nearby towers with paperwork.";
  if (e.heal) return "Patches up whatever rolls beside it.";
  if (e.splits) return `Pops open into ${ENEMIES[e.splits.kind].name.toLowerCase()}s.`;
  // Plan item 403: the two fast ones read differently (the Pickup and the Same-Day van both said 'Quick and flimsy').
  if (e.speed >= 1.55) return "The fastest thing on the lane.";
  if (e.speed >= 1.3) return e.hp >= 100 ? "Quick, and tougher than it looks." : "Quick and flimsy.";
  if (e.hp >= 150) return "Slow, and takes some stopping.";
  return "Steady, and full of parcels.";
}

/** Plan item 174: what Cath says about the field: her first line before it, else its twist, else a word on the lane. */
function cathLine(lv: Level): string {
  const said = lv.before.find((l) => l.who === "cath")?.text;
  if (said) return said;
  if (lv.twists?.length) return `${TWISTS[lv.twists[0]!].name} today. Plan for it before the first van turns in.`;
  return lv.path2 ? "Two lanes in: cover the crossing and they both pay." : "One lane, start to finish. Make every corner count.";
}

interface LevelCard {
  el: HTMLElement;
  show(lv: Level): void;
}

/** Whether a phone's level sheet is pulled up (kept across redraws of the map). */
let cardOpen = false;

/**
 * Plan item 88, as a seed-catalogue page (item 174): the next stop (or the one pointed at) with a painted plate of
 * its field, its twist and stars, Cath's line on it, each vehicle it brings as a portrait with what it does, and a
 * big Play. Docked under its act at D, beside the map's lane; on a phone a bottom sheet that peeks its name and
 * Play, and pulls up for the rest.
 */
function levelCard(data: SaveData, play: (lv: Level) => void): LevelCard {
  const el = document.createElement("section");
  el.className = "level-card";
  el.dataset.levelCard = "";
  el.setAttribute("aria-label", "Next level");
  let shown: Level | null = null;
  const grip = document.createElement("button");
  grip.type = "button";
  grip.className = "lcard-grip";
  // Plan item 521: closed, the grip says what pulling it up gives: the level's briefing (Cath's line, the vehicles).
  const gripWord = document.createElement("span");
  gripWord.className = "lcard-grip-word";
  gripWord.setAttribute("aria-hidden", "true");
  gripWord.textContent = "Briefing";
  grip.append(gripWord);
  const sync = () => {
    el.classList.toggle("open", cardOpen);
    grip.setAttribute("aria-expanded", String(cardOpen));
    grip.setAttribute("aria-label", cardOpen ? "Show less of this level" : "Show more of this level");
  };
  grip.addEventListener("click", () => {
    cardOpen = !cardOpen;
    sync();
  });
  const thumb = document.createElement("div");
  thumb.className = "lcard-thumb";
  const body = document.createElement("div");
  body.className = "lcard-body";
  const say = document.createElement("div");
  say.className = "lcard-cath";
  say.dataset.cathLine = "";
  const face = document.createElement("span");
  face.className = "lcard-cath-face";
  face.setAttribute("aria-hidden", "true");
  face.innerHTML = cathSvg({ framing: "face", expression: "smirk" });
  // Plan item 624: at D she briefs at half length, cropped at the card's edge, her line a tailed bubble beside her
  // (the phone's sheet keeps the face); her expression follows the level's difficulty.
  const fig = document.createElement("span");
  fig.className = "lcard-cath-fig";
  fig.setAttribute("aria-hidden", "true");
  const words = document.createElement("p");
  say.append(face, fig, words);
  const foes = document.createElement("ul");
  foes.className = "lcard-enemies";
  foes.setAttribute("aria-label", "Brings");
  const go = document.createElement("button");
  go.type = "button";
  go.className = "lcard-play";
  go.addEventListener("click", () => {
    const lv = shown;
    if (lv) depart(thumb, () => play(lv));
  });
  el.append(grip, thumb, body, say, foes, go);
  sync();
  // Plan item 493: the plate plays the first round; a vehicle's row lights it there.
  let preview: PlatePreview | null = null;
  const rowKind = (e: Event) => ((e.target as Element | null)?.closest?.("li[data-kind]") as HTMLElement | null)?.dataset.kind as EnemyKind | undefined;
  const lightFrom = (e: Event) => preview?.light(rowKind(e) ?? null);
  foes.addEventListener("pointerover", lightFrom);
  foes.addEventListener("focusin", lightFrom);
  foes.addEventListener("pointerleave", () => preview?.light(null));
  foes.addEventListener("focusout", () => preview?.light(null));
  // On a phone a tap on the plate opens it to the card's width (and the sheet with it); a second tap closes it.
  const phone = matchMedia("(max-width: 899.98px)");
  const plateOpen = (on: boolean) => {
    el.classList.toggle("plate-open", on);
    if (phone.matches) thumb.setAttribute("aria-expanded", String(on));
  };
  const plateRole = () => {
    if (phone.matches) {
      thumb.setAttribute("role", "button");
      thumb.tabIndex = 0;
      thumb.setAttribute("aria-label", "Show the field larger");
      thumb.setAttribute("aria-expanded", String(el.classList.contains("plate-open")));
    } else {
      for (const a of ["role", "tabindex", "aria-label", "aria-expanded"]) thumb.removeAttribute(a);
      plateOpen(false);
    }
  };
  plateRole();
  phone.addEventListener("change", plateRole);
  const togglePlate = () => {
    if (!phone.matches) return;
    const on = !el.classList.contains("plate-open");
    if (on && !cardOpen) {
      cardOpen = true;
      sync();
    }
    plateOpen(on);
  };
  thumb.addEventListener("click", togglePlate);
  thumb.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      togglePlate();
    }
  });
  grip.addEventListener("click", () => {
    if (!cardOpen) plateOpen(false);
  });
  return {
    el,
    show(lv) {
      if (shown === lv) return;
      shown = lv;
      preview?.stop();
      thumb.innerHTML = fieldThumb(lv) + fieldThumb(lv, true);
      // Plan item 583: the level as it plays, a 3D still (scripts/hedgerow-stills.mjs), laid over each schematic plate
      // inside its own viewBox once it has loaded, so the card keeps its size everywhere; the plate (and its convoy)
      // stays as the fallback.
      const stillUrl = `${import.meta.env.BASE_URL}stills/level-${lv.id}.webp`;
      const still = new Image();
      still.src = stillUrl;
      still
        .decode()
        .then(() => {
          if (shown !== lv) return;
          preview?.stop();
          // (the plate takes the still's shape: its viewBox becomes the photo's, which covers the schematic)
          for (const svg of thumb.querySelectorAll<SVGSVGElement>("svg")) {
            svg.setAttribute("viewBox", "0 0 400 275");
            svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
            // Plan item 766 (critique plan1129a): the 3D stills' shadows went to mud at thumbnail size (a quarter of
            // their pixels under 15% luminance, three quarters on the night levels): a gamma lift opens the shadows
            // (1% left on level 1) and leaves the highlights where they were (nothing more clips).
            const lift = `lcard-lift-${++stillLifts}`;
            svg.insertAdjacentHTML(
              "beforeend",
              `<filter id="${lift}" color-interpolation-filters="sRGB"><feComponentTransfer>` +
                ["R", "G", "B"].map((c) => `<feFunc${c} type="gamma" exponent="${STILL_GAMMA}"/>`).join("") +
                `</feComponentTransfer></filter>`,
            );
            const img = document.createElementNS("http://www.w3.org/2000/svg", "image");
            img.setAttribute("class", "lcard-still");
            img.setAttribute("filter", `url(#${lift})`);
            img.setAttribute("href", stillUrl);
            img.setAttribute("width", "400");
            img.setAttribute("height", "275");
            svg.append(img);
            // Plan item 923: the still as a field postcard: the level's weather over it, a cream card edge and a postmark
            svg.insertAdjacentHTML("beforeend", postcardMarks(lv, lift));
          }
          thumb.dataset.still = "";
        })
        .catch(() => undefined);
      const stars = data.stars[String(lv.id)] ?? 0;
      const kinds = new Map<EnemyKind, number>();
      for (const g of lv.waves.flat()) kinds.set(g.enemy, (kinds.get(g.enemy) ?? 0) + g.count);
      const top = [...kinds.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
      body.innerHTML =
        `<p class="lcard-kicker">Level ${lv.id}${lv.id % 10 === 0 ? " · Boss" : ""}<span class="lcard-rounds"> · ${roundsLabel(lv)}</span></p>` +
        `<h3 class="lcard-name">${esc(lv.name)}</h3>` +
        (lv.twists?.length ? `<p class="lcard-twist"><span class="lcard-stamp">${lv.twists.map((t) => esc(TWISTS[t].name)).join(" · ")}</span></p>` : "") +
        `<p class="lcard-stars" role="img" aria-label="${stars} of 3 stars" title="${stars} of 3 stars">${[0, 1, 2].map((i) => `<span class="lcard-medal${i < stars ? " is-won" : ""}" aria-hidden="true">${i < stars ? "★" : "☆"}</span>`).join("")}</p>`;
      words.textContent = cathLine(lv);
      const mood = briefExpression(lv);
      say.dataset.expression = mood;
      face.innerHTML = cathSvg({ framing: "face", expression: mood });
      // Plan item 961: she presents the level, palm up (a hand on her hip when determined, clasped otherwise, before);
      // before a boss or a stacked level her arms stay crossed.
      fig.innerHTML = cathSvg({ framing: "half", expression: mood, pose: mood === "worried" ? "crossed" : "present" });
      foes.innerHTML = top
        .map(
          ([k]) =>
            `<li data-kind="${k}" tabindex="0"><span class="enemy-portrait"><img src="${enemyIcon(k)}" alt="">${counterBadge(k, lv)}<span class="lcard-driver">${driverFace(k)}</span></span><span class="lcard-foe"><b>${esc(ENEMIES[k].name)}</b><span class="lcard-threat">${esc(threatLine(k))}</span><span class="lcard-trait">${traitWord(k)}</span>${counterLine(k, lv)}</span></li>`,
        )
        .join("");
      preview = startPlatePreview(thumb, lv, matchMedia("(prefers-reduced-motion: reduce)").matches, top.map(([k]) => k));
      go.textContent = stars ? "Play again" : "Play";
      go.setAttribute("aria-label", `${stars ? "Play again" : "Play"}: level ${lv.id}, ${lv.name}`);
    },
  };
}

/**
 * Plan item 448: Play from the act map is a departure, not a cut: the card's field plate lifts and grows to fill the
 * screen (560 ms), the field opens under it at 500 ms, and the plate fades into it once the field has painted (about
 * 900 ms in all). Under reduced motion (and under
 * webdriver, unless `?depart`) the field simply opens.
 */
function depart(plate: HTMLElement, go: () => void): void {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator.webdriver && !new URLSearchParams(location.search).has("depart"));
  const r = plate.getBoundingClientRect();
  if (still || !r.width || !r.height || typeof plate.animate !== "function") {
    go();
    return;
  }
  const ghost = plate.cloneNode(true) as HTMLElement;
  ghost.classList.add("lcard-depart");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.append(ghost);
  playDepart();
  const s = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.04;
  const dx = innerWidth / 2 - (r.left + r.width / 2);
  const dy = innerHeight / 2 - (r.top + r.height / 2);
  const to = `translate(${dx}px, ${dy}px) scale(${s})`;
  // The lift and the zoom hold on their last frame; the field is built under the plate at 500 ms, and the plate
  // fades only once the field has painted (building it can block the page for a moment, which would otherwise
  // run the whole flight out before the field showed and cut to it).
  ghost.animate(
    [
      { transform: "translateY(0) scale(1)", offset: 0 },
      { transform: "translateY(-6px) scale(1.06)", offset: 0.2 },
      { transform: to, offset: 1 },
    ],
    { duration: 560, easing: "cubic-bezier(.45, 0, .2, 1)", fill: "forwards" },
  );
  document.documentElement.dataset.departing = "";
  window.setTimeout(() => {
    go();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 340, easing: "ease-out", fill: "forwards" });
        void fade.finished.finally(() => {
          ghost.remove();
          delete document.documentElement.dataset.departing;
        });
      }),
    );
  }, 500);
}

/** Until when a strip tap holds the card on its stop (the map scrolls under a resting pointer meanwhile). */
let stripHold = 0;

/** Plan item 878: an act's stops as a strip of pips (shown on an upright phone; CSS hides it from 601 px). A tap brings
 * the stop whole into view above the briefing sheet and, on her act, shows it on the card. */
function actStrip(list: HTMLElement, n: number, lvs: Level[], data: SaveData, nextId: number | null, card: () => LevelCard | null): HTMLElement {
  const nav = document.createElement("nav");
  nav.className = "act-strip";
  nav.setAttribute("aria-label", `Act ${n} at a glance`);
  const lane = document.createElement("i");
  lane.className = "strip-lane";
  lane.setAttribute("aria-hidden", "true");
  nav.append(lane);
  lvs.forEach((lv, i) => {
    const stars = data.stars[String(lv.id)] ?? 0;
    const state = lv.id === nextId ? "next" : stars ? "won" : isUnlocked(data, lv.id) ? "open" : "locked";
    const pip = document.createElement("button");
    pip.type = "button";
    pip.className = "strip-pip";
    pip.dataset.stop = String(lv.id);
    pip.dataset.state = state;
    if (i === lvs.length - 1) pip.dataset.finale = "";
    if (stars >= 3) pip.dataset.gold = "";
    const what = state === "won" ? `${stars} of 3 stars` : state === "next" ? "next, Cath is here" : state === "locked" ? "locked" : "open";
    pip.setAttribute("aria-label", `Level ${lv.id}, ${lv.name}${i === lvs.length - 1 ? ", the finale" : ""}: ${what}`);
    const disc = document.createElement("span");
    disc.className = "pip-disc";
    disc.setAttribute("aria-hidden", "true");
    if (state === "next") disc.innerHTML = cathSvg({ framing: "face", expression: "smirk" });
    else disc.textContent = String(lv.id);
    pip.append(disc);
    if (state === "won") {
      const row = document.createElement("span");
      row.className = "pip-stars";
      row.setAttribute("aria-hidden", "true");
      for (let k = 0; k < 3; k++) {
        const st = document.createElement("i");
        if (k < stars) st.className = "got";
        row.append(st);
      }
      pip.append(row);
    }
    pip.addEventListener("click", () => {
      const node = list.querySelector<HTMLElement>(`button.node[data-level="${lv.id}"]`);
      const stop = node?.closest<HTMLElement>("li") ?? node;
      if (!stop) return;
      const c = card();
      stripHold = performance.now() + 1200;
      if (c && isUnlocked(data, lv.id) && lvs.some((l) => l.id === nextId)) c.show(lv);
      bringStopIntoView(list, stop);
    });
    nav.append(pip);
  });
  return nav;
}

/** Plan item 983: where the pinned act strips live: the map's screen, outside the scrolling list. */
function pinHost(list: HTMLElement): HTMLElement | null {
  return list.closest<HTMLElement>(".screen");
}

/** Plan item 983: show the pinned twin of the act whose banner strip has scrolled under the header while its road is
 *  still on screen (one listener per list; the pins are rebuilt with the map). */
const pinWatched = new WeakSet<HTMLElement>();
function watchPins(list: HTMLElement): void {
  if (pinWatched.has(list)) return;
  pinWatched.add(list);
  let queued = false;
  const update = (): void => {
    queued = false;
    const host = pinHost(list);
    if (!host) return;
    const head = host.querySelector<HTMLElement>(":scope > header")?.getBoundingClientRect();
    const top = head ? head.bottom : list.getBoundingClientRect().top;
    let show: string | null = null;
    for (const li of list.querySelectorAll<HTMLElement>(":scope > li.act[data-strip]")) {
      const strip = li.querySelector<HTMLElement>(":scope > .act-head .act-strip")?.getBoundingClientRect();
      const r = li.getBoundingClientRect();
      if (!strip || strip.height === 0) continue;
      if (strip.top < top + 2 && r.bottom > top + 96) {
        show = li.querySelector<HTMLElement>(".strip-pip")?.dataset.stop ?? null;
        break;
      }
    }
    for (const p of host.querySelectorAll<HTMLElement>(".act-strip-pin")) {
      const on = show !== null && p.querySelector<HTMLElement>(".strip-pip")?.dataset.stop === show;
      p.hidden = !on;
      if (on) p.style.setProperty("--pin-top", `${Math.round(top)}px`);
    }
  };
  const queue = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  list.addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  queue();
}

/** Plan item 878: scroll the map (only the map) so a stop stands whole between the header and the briefing sheet. */
function bringStopIntoView(list: HTMLElement, stop: HTMLElement): void {
  const lr = list.getBoundingClientRect();
  const sr = stop.getBoundingClientRect();
  const headBottom = Math.max(lr.top, document.querySelector("#screen-select > header")?.getBoundingClientRect().bottom ?? lr.top);
  const sheet = list.querySelector<HTMLElement>(".level-card")?.getBoundingClientRect();
  const foot = sheet && sheet.height > 0 && sheet.top > lr.top + lr.height / 2 && sheet.top < lr.bottom ? sheet.top - 8 : lr.top + list.clientHeight - 8;
  const room = foot - headBottom;
  const delta = sr.top - (headBottom + Math.max(8, (room - sr.height) / 2));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  list.scrollTo({ top: list.scrollTop + delta, behavior: still ? "auto" : "smooth" });
}

export function renderMap(list: HTMLElement, levels: Level[], data: SaveData, open: (lv: Level) => void, openEndless?: (act: number) => void, showAll = false): void {
  list.replaceChildren();
  for (const p of pinHost(list)?.querySelectorAll(".act-strip-pin") ?? []) p.remove();
  watchPins(list);
  const acts = new Map<number, Level[]>();
  for (const lv of levels) {
    const n = Math.floor((lv.id - 1) / 10) + 1;
    if (!acts.has(n)) acts.set(n, []);
    acts.get(n)!.push(lv);
  }
  // Plan item 3: the journey shows the acts reached so far; everything past them is fog until the boss
  // before it falls (sandbox shows every act, for screenshots).
  const shown = showAll ? acts.size : openActs(data, acts.size);
  // Plan item 153: the journey is one painted country: every act is on the map, those past the last open one
  // drawn in pencil (their stops shut) instead of hidden under fog, so the lane visibly runs on.
  // Plan item 18: the fog rolls back off an act the first time the map shows it open (kept in storage, so the
  // reveal still plays if she closed the game after the boss). A fresh save just records where the fog is.
  const was = showAll ? shown : fogSeen();
  if (!showAll) fogSeen(shown);
  // Plan item 230: the won stops already shown coloured in; on a save's first map nothing blooms.
  const landFirst = (() => {
    try {
      return localStorage.getItem(LAND_KEY) === null;
    } catch {
      return true;
    }
  })();
  const bloomed = landSeen();
  let current: HTMLElement | null = null;
  let card: LevelCard | null = null;
  const nextId = levels.find((lv) => isUnlocked(data, lv.id) && !data.stars[String(lv.id)])?.id ?? null;
  for (const [n, lvs] of acts) {
    const li = document.createElement("li");
    li.className = "act";
    const firstUnlocked = isUnlocked(data, lvs[0]!.id);
    if (!firstUnlocked) li.classList.add("act-locked");
    const pencil = n > shown;
    if (pencil) {
      li.classList.add("act-pencil");
      li.dataset.pencil = "";
      if (n === shown + 1) li.dataset.next = "";
    }
    const got = lvs.reduce((a, lv) => a + (data.stars[String(lv.id)] ?? 0), 0);
    const head = document.createElement("div");
    head.className = "act-head";
    // Banners are painted once as images (lazy, cached by the browser): ten live SVG scenes with grain
    // filters made the map heavy to scroll on phones. The story scene stays live SVG.
    const img = document.createElement("img");
    img.className = "act-scene";
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(actScene(n, "banner").replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
    head.replaceChildren(img);
    // Plan item 496: the scene lives a little: a small flock crosses the sky, water glints where the act has water,
    // and a cloud's shadow drifts over the land. CSS loops only (none under reduced motion, paused off-screen by
    // ambientWatch); not on the pencil acts beyond the open country.
    if (!pencil) head.append(actAmbient(lvs[0]!.place));
    const title = document.createElement("div");
    title.className = "act-title";
    const num = document.createElement("span");
    num.className = "act-num";
    num.textContent = `Act ${n}`;
    const place = document.createElement("span");
    place.className = "act-place";
    place.textContent = lvs[0]!.place;
    const tally = document.createElement("span");
    tally.className = "act-tally";
    tally.textContent = `★ ${got}/${lvs.length * 3}`;
    tally.setAttribute("aria-label", `${got} of ${lvs.length * 3} stars`);
    title.append(num, place, tally);
    if (openEndless && endlessUnlocked(data.stars, n)) {
      const best = data.endless?.[String(n)] ?? 0;
      const eb = document.createElement("button");
      eb.type = "button";
      eb.className = "act-endless";
      eb.dataset.endless = String(n);
      eb.textContent = best ? `∞ Endless · best wave ${best}` : "∞ Endless";
      eb.title = "Waves that never stop. Goodwill runs out, and your best wave is kept.";
      eb.addEventListener("click", () => openEndless(n));
      title.append(eb);
    }
    head.append(title);
    // Plan item 878: on an upright phone only a few stops fit under the briefing sheet, so the banner carries the act
    // at a glance: ten pips on a little lane ending in the finale, each its state, Cath's face on her stop.
    if (!pencil && firstUnlocked) {
      head.append(actStrip(list, n, lvs, data, nextId, () => card));
      li.dataset.strip = "";
      // Plan item 983: and its twin, pinned under the header outside the scroller, shown once the banner's own strip has
      // scrolled up under the header, so the act stays at a glance while its road scrolls (a sticky banner needs the
      // act's overflow clip, which also unsticks the docked briefing card inside it)
      const pin = actStrip(list, n, lvs, data, nextId, () => card);
      pin.classList.add("act-strip-pin");
      pin.dataset.act = String(n);
      pin.hidden = true;
      pinHost(list)?.append(pin);
    }
    let pencilNote: HTMLElement | null = null;
    if (pencil) {
      // The act after the last open one names the boss that opens it; the ones beyond just wait.
      const veil = document.createElement("p");
      veil.className = "act-veil act-pencil-note";
      const kicker = document.createElement("span");
      kicker.className = "act-fog-kicker";
      kicker.textContent = n === shown + 1 ? `Beyond the hedge · Act ${n}` : `Further on · Act ${n}`;
      if (n === shown + 1) {
        // Plan item 347: the next act's sign speaks in Cath's voice, her face beside it.
        veil.classList.add("act-next-note");
        const face = document.createElement("span");
        face.className = "act-fog-face";
        face.setAttribute("aria-hidden", "true");
        face.innerHTML = cathSvg({ framing: "face", expression: "smirk" });
        const words = document.createElement("span");
        words.className = "act-fog-words";
        words.append(kicker, `${lvs[0]!.place} is past that gate. Beat ${levels[(n - 1) * 10 - 1]?.name ?? "the boss"} and I'll open it.`);
        veil.append(face, words);
      } else veil.append(kicker, "Still in pencil: the lane gets there.");
      // Beside the banner, not in it: on a phone it would sit on the act's title (and the banner's top fades).
      pencilNote = veil;
    } else if (!firstUnlocked) {
      const veil = document.createElement("div");
      veil.className = "act-veil";
      veil.textContent = "🔒 Finish the act before to open this";
      head.append(veil);
    }
    li.append(head);
    if (pencilNote) li.append(pencilNote);
    if (n < acts.size) {
      // Plan item 153: a hedge runs along the act's foot, the lane leaving through its gate (placed by layoutLanes).
      const hedge = document.createElement("div");
      hedge.className = "act-hedge";
      hedge.setAttribute("aria-hidden", "true");
      hedge.style.setProperty("--hedge", `url("${svgImg(hedgeTile(n))}")`);
      const l = document.createElement("i");
      l.className = "hedge-l";
      const gate = document.createElement("i");
      gate.className = "hedge-gate";
      gate.innerHTML = HEDGE_GATE;
      // Shut before the next act while it's locked; when that act has just opened, it swings open as the mist lifts.
      const opensNext = n + 1 <= shown;
      if (opensNext && was > 0 && n + 1 > was) {
        gate.dataset.swing = "";
        requestAnimationFrame(() => requestAnimationFrame(() => (gate.dataset.open = "")));
      } else if (opensNext) gate.dataset.open = "";
      const r = document.createElement("i");
      r.className = "hedge-r";
      hedge.append(l, gate, r);
      li.append(hedge);
    }
    // Progress track: one pip per field, filled once it has a star.
    const track = document.createElement("div");
    track.className = "act-track";
    track.setAttribute("aria-hidden", "true");
    for (const lv of lvs) {
      const pip = document.createElement("i");
      const st = data.stars[String(lv.id)] ?? 0;
      if (st) pip.className = st >= 3 ? "pip-gold" : "pip-done";
      track.append(pip);
    }
    li.append(track);
    let home: HTMLElement | null = null;
    if (n === 1) {
      home = document.createElement("li");
      home.className = "trail-home";
      home.setAttribute("aria-hidden", "true");
      const art = document.createElement("div");
      art.className = "home-spot";
      art.innerHTML = COTTAGE;
      const label = document.createElement("span");
      label.className = "home-label";
      label.textContent = "Cath's cottage";
      art.append(label);
      home.append(art);
    }

    const trail = document.createElement("ol");
    trail.className = home ? "trail has-home" : "trail";
    const svgNS = "http://www.w3.org/2000/svg";
    const path = document.createElementNS(svgNS, "svg");
    path.setAttribute("class", "trail-path");
    path.setAttribute("viewBox", "0 0 100 100");
    path.setAttribute("preserveAspectRatio", "none");
    path.setAttribute("aria-hidden", "true");
    const pts: [number, number][] = [];
    lvs.forEach((_, i) => {
      const row = Math.floor(i / 5);
      const col = row % 2 === 0 ? i % 5 : 4 - (i % 5);
      pts.push([(col + 0.5) * 20, row === 0 ? 30 : 76]);
    });
    // The lane comes in from the act above (or Cath's cottage) and leaves for the next act below, so the
    // journey reads as one road; the stretch she has already walked is trodden in. It is drawn from these
    // nominal points first, then threaded through the real node centres once laid out (layoutLanes).
    const nextIdx = nextId === null ? -1 : lvs.findIndex((lv) => lv.id === nextId);
    const walkedTo = nextIdx >= 0 ? nextIdx + 1 : lvs.every((lv) => data.stars[String(lv.id)]) ? lvs.length + 1 : 0;
    path.dataset.walked = String(walkedTo);
    path.dataset.exit = lvs.length === 10 ? "1" : "";
    // Plan item 564: a field path (drawn under the lane, so the lane covers where it joins) through the band between
    // the rows; layoutLanes threads it once the stops are laid out.
    for (const cls of ["foot-edge", "foot-bed", "foot-tread"]) {
      const pl = document.createElementNS(svgNS, "path");
      pl.setAttribute("class", cls);
      pl.setAttribute("vector-effect", "non-scaling-stroke");
      path.append(pl);
    }
    for (const cls of ["lane-hedge", "lane-hedge-lit", "lane-edge", "lane-bed", "lane-walked", "lane-ruts"]) {
      const pl = document.createElementNS(svgNS, "path");
      pl.setAttribute("class", cls);
      pl.setAttribute("vector-effect", "non-scaling-stroke");
      path.append(pl);
    }
    drawLane(path, [home ? [pts[0]![0], -26] : [-4, pts[0]![1]], ...pts]);
    // Plan item 18: the act's ground fills the whole band edge to edge, under its banner and its lane.
    // Plan item 663: the land's plain colour, behind the act's banner, so its fades meet paint, not hedges.
    li.style.setProperty("--ground-base", groundBase(n));
    li.style.setProperty("--ground", `url("${svgImg(groundSvg(n, lvs.map((lv) => (data.stars[String(lv.id)] ?? 0) > 0), matchMedia("(max-width: 599px)").matches ? 0.6 : 1, matchMedia("(max-width: 599px)").matches))}")`);
    li.dataset.act = String(n);
    // Plan item 874: the sky every stop's coin paints over its landmark, in the act's own light.
    li.style.setProperty("--stop-sky", stopSky(n));
    trail.append(path);
    // Plan item 274: the act's landmark props, settled on open ground once the stops are laid out (layoutLanes).
    const scenery = document.createElement("div");
    scenery.className = "scenery";
    scenery.setAttribute("aria-hidden", "true");
    scenery.dataset.act = String(n);
    scenery.style.setProperty("--pad", richer(GROUND[(((n - 1) % GROUND.length) + GROUND.length) % GROUND.length]!.leaf, 1.5));
    for (const pr of actProps(n)) {
      const el = document.createElement("i");
      el.className = "prop";
      el.dataset.prop = pr.key;
      el.dataset.w = String(pr.w);
      el.innerHTML = pr.svg;
      el.hidden = true;
      scenery.append(el);
    }
    trail.append(scenery);
    if (home) trail.append(home);

    lvs.forEach((lv, i) => {
      const row = Math.floor(i / 5);
      const col = row % 2 === 0 ? i % 5 : 4 - (i % 5);
      const unlocked = isUnlocked(data, lv.id);
      const stars = data.stars[String(lv.id)] ?? 0;
      const item = document.createElement("li");
      // Plan item 209: on an upright phone the act's road snakes down the screen (CSS places them by `v`/`vc` under
      // 600 px; wider screens keep the two rows of five). Plan item 608: single file, one stop a bend, swinging from
      // the left of the land to the right and back, each name on the bend's inner side.
      const vrow = i;
      const vcol = i % 2;
      item.className = `stop c${col + 1} r${row + 1} v${vrow + 1} vc${vcol + 1}`;
      // Plan item 230: the land round the stop: coloured in once won, Hollowell's clutter until then.
      const state = landState(stars, lv.id === nextId);
      item.dataset.state = state;
      const landArt = stopLandSvg(lv.id, state);
      if (landArt) {
        const land = document.createElement("span");
        land.className = "stop-land";
        land.setAttribute("aria-hidden", "true");
        land.innerHTML = landArt;
        if (state === "won" && !bloomed.has(lv.id)) {
          // A first win's land blooms out from the stop; the first map ever drawn just shows it (no backlog).
          if (!landFirst) land.classList.add("bloom");
          bloomed.add(lv.id);
        }
        item.append(land);
      }
      const b = document.createElement("button");
      b.type = "button";
      const boss = lv.id % 10 === 0;
      b.className = `level node${boss ? " level-boss" : ""}${stars ? " cleared" : ""}`;
      b.disabled = !unlocked;
      b.dataset.level = String(lv.id);
      b.dataset.stars = String(stars);
      // Plan item 789: each stop names its state (locked, the next to play, or cleared), and styles.css gives each its own look.
      b.dataset.state = !unlocked ? "locked" : stars > 0 ? "cleared" : lv.id === nextId ? "next" : "open";
      // Plan item 124: the side of the coin facing the road ahead (row 1 runs right, row 2 back left); at a row's
      // turn she stands on the side she came in from, so she stays inside the trail.
      b.dataset.side = row % 2 === 0 ? (col === 4 ? "left" : "right") : col === 0 ? "right" : "left";
      b.setAttribute(
        "aria-label",
        unlocked
          ? `Level ${lv.id}, ${lv.name}${boss ? ", boss" : ""}. ${lv.waves.length} waves. ${stars} of 3 stars${data.heroic?.[String(lv.id)] ? ", Heroic cleared" : ""}.`
          : `Level ${lv.id}, ${lv.name}. Locked: clear level ${lv.id - 1} first.`,
      );
      const numEl = document.createElement("span");
      numEl.className = "level-num";
      numEl.textContent = String(lv.id);
      const st = document.createElement("span");
      st.className = "level-stars";
      // Plan item 471: no padlock: a locked stop reads as Hollowell's by its wrapped plinth and its H tag (styles.css).
      // Plan item 702: each star its own mark, so the rosette can press the earned ones into its gold and leave the
      // missing ones as faint ghosts (the text still reads ★★☆).
      if (unlocked) {
        const mark = (cls: string, ch: string): HTMLElement => {
          const i = document.createElement("i");
          i.className = cls;
          i.textContent = ch;
          return i;
        };
        for (let k = 0; k < 3; k++) st.append(k < stars ? mark("star-got", "★") : mark("star-miss", "☆"));
        if (data.heroic?.[String(lv.id)]) st.append(mark("star-heroic", "◆"));
      }
      if (!unlocked) {
        st.classList.add("level-lock");
        st.hidden = true;
      }
      // Plan item 314: a cleared stop wears its stars on a rosette ribbon (styles.css).
      else if (stars > 0) st.classList.add("won");
      const medals = document.createElement("span");
      medals.className = "level-medals";
      const won = medalsOf(data, lv.id);
      const remixWon = remixMedalsOf(data, lv.id);
      for (const m of [...DIFFICULTY_MEDALS, ...REMIX_MEDALS]) {
        const dot = document.createElement("i");
        dot.className = `medal medal-${m}${(REMIX_MEDALS.includes(m) ? remixWon : won).includes(m) ? " got" : ""}${REMIX_MEDALS.includes(m) ? " remix" : ""}`;
        medals.append(dot);
      }
      medals.hidden = !unlocked;
      const all = [...won, ...remixWon];
      medals.setAttribute("aria-label", `Medals: ${all.length ? all.join(", ") : "none"}`);
      const name = document.createElement("span");
      name.className = "level-name";
      name.textContent = lv.name;
      if (lv.twists?.length && unlocked) {
        const tw = document.createElement("span");
        tw.className = "level-twist";
        tw.textContent = lv.twists.map((t) => TWISTS[t].name).join(" · ");
        name.append(tw);
      }
      const mark = document.createElementNS(svgNS, "svg");
      mark.setAttribute("class", "level-landmark");
      mark.setAttribute("viewBox", "0 0 20 20");
      mark.setAttribute("aria-hidden", "true");
      // Plan item 241: the stop's own painted landmark, in its act's palette.
      mark.innerHTML = stopArtSvg(lv.id);
      mark.dataset.stopArt = stopArtKey(lv.id);
      // Plan item 471: the stop names its landmark, so no two stops side by side share one (e2e).
      b.dataset.landmark = stopArtKey(lv.id);
      // Plan item 73: the coin is a painted vignette of the stop (its landmark on its own patch of ground), the
      // number a small badge on its rim; greyed until the stop is open.
      numEl.textContent = "";
      numEl.classList.add("vignette");
      const n = document.createElement("b");
      n.className = "level-n";
      n.textContent = String(lv.id);
      numEl.append(mark, n);
      // Plan item 720: a cleared stop is a little fete: a string of bunting across its coin.
      if (stars > 0) numEl.append(buntingSvg(lv.id));
      // Plan item 807: the coin is a wooden-rimmed medallion; a won stop's stars are brass studs set in its rim (the
      // rosette below keeps the words), and an act's finale wears a ribbon across its foot.
      if (unlocked && stars > 0) {
        const studs = document.createElement("span");
        studs.className = "rim-stars";
        studs.setAttribute("aria-hidden", "true");
        for (let k = 0; k < 3; k++) {
          const i = document.createElement("i");
          if (k < stars) i.className = "got";
          studs.append(i);
        }
        numEl.append(studs);
      }
      if (boss) {
        const rib = document.createElement("span");
        rib.className = "boss-ribbon";
        rib.setAttribute("aria-hidden", "true");
        rib.textContent = "Finale";
        numEl.append(rib);
      }
      b.append(numEl, st, medals, name);
      if (lv.id === nextId) {
        b.classList.add("next");
        const me = document.createElement("span");
        me.className = "you";
        me.setAttribute("aria-hidden", "true");
        // Plan item 124: full length, standing on the road beside her stop (she was a floating head over it).
        // Plan item 524: a hand on her hip, waiting at her stop.
        setPose(me, "hip");
        me.dataset.side = b.dataset.side;
        const tag = document.createElement("span");
        tag.className = "start-tag";
        tag.setAttribute("aria-hidden", "true");
        // "Start here" only on a fresh farm; mid-campaign the next level is just "Next" (plan item 40).
        tag.textContent = Object.keys(data.stars).length === 0 ? "Start here" : "Next";
        numEl.append(me);
        b.append(tag);
        // Plan item 74: an unplayed next stop shows its tag where its empty stars and medal dots would be,
        // so its label stack is no taller than its neighbours' and never runs into the row below.
        if (!stars && !all.length) {
          b.classList.add("fresh");
          b.insertBefore(tag, st);
        }
        current = b;
      }
      b.addEventListener("click", () => walkThenOpen(list, b, () => open(lv)));
      // Plan item 720: a tap on a locked stop says what opens it (the button is disabled, so the tap lands on the stop).
      if (!unlocked) item.addEventListener("click", () => sayLocked(item, levels.find((p) => p.id === lv.id - 1)?.name));
      // Plan item 88: pointing at or focusing an open stop shows it on the level card.
      // (item 878: not while a strip tap scrolls the map under a resting mouse pointer)
      if (unlocked) for (const ev of ["pointerenter", "focus"] as const) b.addEventListener(ev, () => performance.now() > stripHold && card?.show(lv));
      item.append(b);
      trail.append(item);
    });
    li.append(trail);
    if (!showAll) saveLandSeen(bloomed);
    if (nextId !== null && lvs.some((lv) => lv.id === nextId)) {
      card = levelCard(data, (lv) => {
        const stop = list.querySelector<HTMLElement>(`button.node[data-level="${lv.id}"]`);
        if (stop) walkThenOpen(list, stop, () => open(lv));
        else open(lv);
      });
      card.show(levels.find((lv) => lv.id === nextId)!);
      li.classList.add("act-has-card");
      li.append(card.el);
    }
    if (was > 0 && n > was && !pencil) {
      // Plan item 153: a newly opened act inks in from its pencil drawing, top to bottom (a fade under reduced motion).
      li.classList.add("act-unveil");
      const wash = document.createElement("div");
      wash.className = "unveil-wash";
      wash.setAttribute("aria-hidden", "true");
      wash.addEventListener("animationend", (e) => {
        if (e.target !== wash) return;
        wash.remove();
        li.classList.remove("act-unveil");
      });
      li.append(wash);
    }
    list.append(li);
  }
  placeBanners(list);
  layoutLanes(list);
  // Banners and the lane are measured; measure again once the web fonts have changed the labels' sizes.
  void document.fonts?.ready.then(() => {
    placeBanners(list);
    layoutLanes(list);
  });
  if (typeof ResizeObserver !== "undefined") {
    laneObserver?.disconnect();
    laneObserver = new ResizeObserver(() => {
      placeBanners(list);
      layoutLanes(list);
    });
    laneObserver.observe(list);
  }
  const here = current as HTMLElement | null;
  const from = lastNextId !== null && lastNextId !== nextId ? list.querySelector<HTMLElement>(`[data-level="${lastNextId}"]`) : null;
  lastNextId = nextId;
  if (here && from) {
    // Plan item 789: the stop that has just opened is a 600 ms moment: its colour washes in over Hollowell's grey and
    // the road inks in to it (styles.css; opacity only under reduced motion).
    here.classList.add("opening");
    // Hollowell's grey coin, fading off the farm's colours (under the landmark, and under Cath as she walks in).
    const num = here.querySelector<HTMLElement>(".level-num");
    const wash = document.createElement("i");
    wash.className = "open-wash";
    wash.setAttribute("aria-hidden", "true");
    num?.prepend(wash);
    const lane = here.closest(".trail")?.querySelector<SVGSVGElement>(".trail-path");
    if (lane) {
      lane.dataset.fresh = "1";
      layoutLanes(list);
    }
    window.setTimeout(() => {
      here.classList.remove("opening");
      wash.remove();
      if (lane) delete lane.dataset.fresh;
    }, 1400);
  }
  if (here) {
    // Centre her stop by scrolling the map only: scrollIntoView would also scroll the page under the header.
    const lr = list.getBoundingClientRect();
    const hr = here.getBoundingClientRect();
    // Plan item 40: when her stop already shows in full on the first screen (a fresh farm), leave the map at its
    // top, so Cath's line isn't scrolled under the glass header.
    const atTop = list.scrollTop === 0;
    const headBottom = document.querySelector("#screen-select > header, #screen-select .select-head")?.getBoundingClientRect().bottom ?? lr.top;
    // The phone's level sheet covers the map's foot (96 px kept clear); a card docked beside the act (plan item 372,
    // 1200 px+) covers none of it, so a whole act a screen tall still counts as showing her stop.
    // Plan item 471: on a phone the briefing card is taller than that (647-752 over a 785 px tab bar at 390x844), so a
    // fresh farm's next stop opened under it: the foot kept clear is measured from the card when it docks there.
    const docked = list.querySelector<HTMLElement>(".level-card")?.getBoundingClientRect();
    const cardFoot = docked && docked.height > 0 && docked.top > lr.top + lr.height / 2 && docked.top < lr.bottom ? lr.bottom - docked.top + 8 : 0;
    const foot = matchMedia("(min-width: 1200px) and (min-height: 700px)").matches ? 8 : Math.max(96, cardFoot);
    const fits = hr.top >= headBottom && hr.bottom <= lr.top + list.clientHeight - foot;
    if (!(atTop && fits)) {
      // Plan item 79: start her act's painted head just under the glass header when her stop still shows in full
      // below it, so the screen opens on whole rows, not the last act's row cut by the header; else centre her.
      const act = here.closest<HTMLElement>("li.act")?.querySelector<HTMLElement>(".act-head");
      const ar = act?.getBoundingClientRect();
      const shift = ar ? ar.top - headBottom - 8 : NaN;
      const viewBottom = lr.top + list.clientHeight - foot;
      if (ar && act && hr.bottom - shift <= viewBottom && shift + list.scrollTop >= 0) {
        list.scrollTo({ top: list.scrollTop + shift, behavior: "instant" });
        // The web fonts reflow the rows above once they load: keep her act's head where it was put, unless the
        // player has scrolled the map since.
        // (Measured against the header, not where the first scroll landed: before the fonts load the map can be
        // too short to scroll that far.)
        const want = headBottom + 8;
        let moved = false;
        const touch = () => (moved = true);
        for (const t of ["wheel", "touchstart", "pointerdown", "keydown"]) list.addEventListener(t, touch, { once: true, passive: true });
        void document.fonts?.ready.then(() => {
          if (moved || !act.isConnected) return;
          list.scrollTo({ top: list.scrollTop + act.getBoundingClientRect().top - want, behavior: "instant" });
        });
      } else list.scrollTo({ top: list.scrollTop + hr.top - lr.top - (list.clientHeight - hr.height) / 2, behavior: "instant" });
    }
  }
  if (here && !matchMedia("(min-width: 1200px) and (min-height: 700px)").matches) {
    // Plan item 471: the lines above the map (Cath's week, her line, the kit row) can land after this first layout and
    // push a fresh farm's next stop under the phone's briefing card; once they have, lift her act just enough that her
    // stop clears the card (unless the player has scrolled the map already).
    let touched = false;
    for (const t of ["wheel", "touchstart", "pointerdown", "keydown"]) list.addEventListener(t, () => (touched = true), { once: true, passive: true });
    const clear = () => {
      if (touched || !here.isConnected) return;
      const c = list.querySelector<HTMLElement>(".level-card")?.getBoundingClientRect();
      const h = here.querySelector<HTMLElement>(".level-num")?.getBoundingClientRect();
      const l = list.getBoundingClientRect();
      if (!c || !h || !c.height || c.top < l.top + l.height / 2) return;
      const over = h.bottom - (c.top - 12);
      if (over > 0) list.scrollTo({ top: list.scrollTop + over, behavior: "instant" });
    };
    requestAnimationFrame(() => requestAnimationFrame(clear));
    void document.fonts?.ready.then(() => setTimeout(clear, 50));
  }
  // Plan item 983: on an upright phone, with the act pinned under the header as a strip (watchPins), the map opens with
  // her stop in its top third, so the stops ahead of her show under it (at 390x844 she opened at the card's edge with
  // the act's banner over the screen's top half). Not on her act's first stop (a fresh farm keeps its top, item 40).
  if (here && matchMedia("(max-width: 600px) and (orientation: portrait)").matches) {
    const actLi = here.closest<HTMLElement>("li.act");
    const first = actLi?.querySelector<HTMLElement>("button.node");
    if (actLi?.hasAttribute("data-strip") && first && !here.contains(first) && !first.closest("li")?.contains(here)) {
      let touched = false;
      for (const t of ["wheel", "touchstart", "pointerdown", "keydown"]) list.addEventListener(t, () => (touched = true), { once: true, passive: true });
      const third = () => {
        if (touched || !here.isConnected) return;
        const l = list.getBoundingClientRect();
        const head = document.querySelector("#screen-select > header")?.getBoundingClientRect().bottom ?? l.top;
        const c = list.querySelector<HTMLElement>(".level-card")?.getBoundingClientRect();
        const foot = c && c.height && c.top > l.top + l.height / 2 ? c.top : l.top + list.clientHeight;
        // (under the pinned strip, 46 px, a sixth of the room down)
        const want = head + 46 + (foot - head - 46) / 6;
        const delta = here.getBoundingClientRect().top - want;
        if (delta > 8) list.scrollTo({ top: list.scrollTop + delta, behavior: "instant" });
      };
      requestAnimationFrame(() => requestAnimationFrame(third));
      void document.fonts?.ready.then(() => setTimeout(third, 80));
    }
  }
  const you = here?.querySelector<HTMLElement>(".you");
  if (you && from && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // She walks the trail from the stop she just cleared (an individual `translate`, so the bob keeps running).
    const a = from.getBoundingClientRect();
    const z = here!.getBoundingClientRect();
    you.style.setProperty("--walk-x", `${a.left - z.left}px`);
    you.style.setProperty("--walk-y", `${a.top - z.top}px`);
    you.classList.add("walking");
    // Plan item 420: footprints along her way, each pressed as she passes (she walks for a second from 0.3 s).
    const node = here as HTMLElement;
    for (let k = 1; k <= 6; k++) {
      const t = k / 7;
      const f = document.createElement("i");
      f.className = "footprint";
      f.setAttribute("aria-hidden", "true");
      f.style.setProperty("--fx", `${Math.round((a.left - z.left) * (1 - t) + z.width / 2 + (k % 2 ? -3 : 3))}px`);
      f.style.setProperty("--fy", `${Math.round((a.top - z.top) * (1 - t) + z.height * 0.55)}px`);
      f.style.setProperty("--at", `${300 + Math.round(t * 1000)}ms`);
      node.append(f);
      window.setTimeout(() => f.remove(), 4200);
    }
    // Plan item 292: mid-stride while she walks the trail.
    setPose(you, "walk");
    // Plan item 124: at the newly opened stop she waves, then settles.
    window.setTimeout(() => {
      if (!you.isConnected) return;
      setPose(you, "wave");
      window.setTimeout(() => you.isConnected && setPose(you, "hip"), 2200);
    }, 1350);
  }
}

/** Plan item 462: a Fleet level plays a stretch of the Round Book, and play counts it in the Book's numbers ("Round 11
 * of 26"), so the card names the same stretch ("rounds 11-26"), not a count ("16 rounds") that read as a mismatch. */
function roundsLabel(lv: Level): string {
  return isFleet(lv) && lv.book ? `rounds ${lv.book.from}–${lv.book.to}` : `${lv.waves.length} rounds`;
}
