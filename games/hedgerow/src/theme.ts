// Hedgerow's battlefields: one painted look per act (grass, lane, flowers, scenery and light), drawn once
// per level and size into an offscreen canvas by `paintBackground`. Everything is procedural and seeded by
// the level id, so a level always looks the same and nothing needs downloading.

import { entrySide, nearSides, type Side } from "./depot";
import { gateOut, isPlot, isProtected, laneCellsOf, plotKind, sceneryCells, type Level } from "./engine";
import { fieldAt, plotLooks, sameField, type PlotLook } from "./plotlook";
import { kitFor, type BedLook } from "./fieldkit";
import { isKitBed, paintKitBed, paintKitWater, paintKnollDress } from "./fieldkitart";
import { shadowDir } from "./sunlight";
import { paintFords, paintLandmarks, paintTwistDressing } from "./landmarkart";
import { DECOR_PIECES, MARGIN_SETS, SAME_GAP, paintBoardwalk, paintGround, paintPiece, pieceLook, placeMargin, recordMargin, seeded, withLooks, type Look, type Placed, type Rect } from "./margins";

export type Decor =
  | "oak"
  | "pine"
  | "willow"
  | "bush"
  | "rock"
  | "sheep"
  | "reeds"
  | "pool"
  | "heather"
  | "hut"
  | "cone"
  | "billboard"
  | "tower"
  | "lamp"
  | "stall"
  | "deadtree"
  | "mushroom"
  | "boat";

export interface Theme {
  name: string;
  grass: [string, string];
  /** Darker grass for tufts and shading. */
  blade: string;
  dirt: [string, string, string];
  flowers: string[];
  decor: Array<[Decor, number]>;
  /** Wash over the whole field: the time of day. */
  light: string;
  lightAlpha: number;
  /** Wash at the edges. */
  vignette: string;
  /** Water along one edge of the field, if any. */
  water?: {
    color: string;
    foam: string;
    side: "left" | "right" | "top" | "bottom";
    /** Plan item 370: a sea with depth: sand at the tideline, a shallow teal shelf, then the deep colour, with crests. */
    shelf?: { sand: string; shallow: string; deep: string };
  };
}

export const THEMES: Theme[] = [
  {
    name: "Brindle Hills",
    grass: ["#a7c86f", "#8fb35c"],
    blade: "#6f9446",
    dirt: ["#9a7246", "#dcc08c", "#b8955f"],
    flowers: ["#f6f1e4", "#f2c94c", "#ef8fa6"],
    decor: [
      ["oak", 5],
      ["bush", 4],
      ["sheep", 2],
      ["rock", 1],
    ],
    light: "#fff1c9",
    lightAlpha: 0.12,
    vignette: "rgba(52,70,24,0.35)",
  },
  {
    name: "Highmoor",
    grass: ["#b9bf6c", "#9fa95a"],
    blade: "#7c8640",
    dirt: ["#8e6a42", "#d6b884", "#ae8c5a"],
    flowers: ["#9c6fb2", "#c48fd0", "#f2c94c"],
    decor: [
      ["heather", 5],
      ["rock", 4],
      ["pine", 3],
      ["sheep", 2],
    ],
    light: "#ffd98a",
    lightAlpha: 0.14,
    vignette: "rgba(80,60,30,0.35)",
  },
  {
    name: "Saltmarsh",
    // Plan item 370: coastal daylight, not a grey wash: a cool, clean green (sat ~0.4, Rivermead's is 0.45).
    grass: ["#76ac58", "#5e9448"],
    blade: "#4f8a5a",
    dirt: ["#8a7454", "#e2d3a8", "#b9a77e"],
    flowers: ["#f4f1e8", "#b9d7e2", "#e9d27a"],
    decor: [
      ["reeds", 6],
      ["pool", 3],
      ["boat", 1],
      ["bush", 2],
    ],
    light: "#d9f0f4",
    lightAlpha: 0.07,
    vignette: "rgba(24,64,56,0.26)",
    water: { color: "#5fa9c2", foam: "#e3f2f2", side: "left", shelf: { sand: "#e8d9a6", shallow: "#7fd0c8", deep: "#3f8fb4" } },
  },
  {
    name: "Rivermead",
    grass: ["#94c46c", "#7db15a"],
    blade: "#5a8a3e",
    dirt: ["#8a6740", "#d2b47e", "#a9875a"],
    flowers: ["#f6f1e4", "#7fb3e6", "#f2c94c"],
    decor: [
      ["willow", 4],
      ["oak", 2],
      ["reeds", 3],
      ["pool", 2],
    ],
    light: "#eaf7d0",
    lightAlpha: 0.1,
    vignette: "rgba(30,60,30,0.35)",
    water: { color: "#6ea6c2", foam: "#d9eef2", side: "right" },
  },
  {
    name: "Oakvale",
    grass: ["#7fa95a", "#6c974b"],
    blade: "#4e7535",
    dirt: ["#7a5a38", "#c8a874", "#9e7d52"],
    flowers: ["#f6f1e4", "#d4544a", "#f2c94c"],
    decor: [
      ["oak", 7],
      ["pine", 3],
      ["mushroom", 3],
      ["bush", 3],
    ],
    light: "#f8e7b0",
    lightAlpha: 0.1,
    vignette: "rgba(20,40,15,0.45)",
  },
  {
    name: "Shingle Bay",
    grass: ["#bfc98a", "#a9b676"],
    blade: "#8a9a58",
    dirt: ["#9c8160", "#e3d2ad", "#c2ad86"],
    flowers: ["#f6f1e4", "#f2a9b8", "#9cc7e0"],
    decor: [
      ["hut", 3],
      ["rock", 4],
      ["boat", 2],
      ["reeds", 2],
    ],
    light: "#fff6dc",
    lightAlpha: 0.16,
    vignette: "rgba(60,70,60,0.3)",
    water: { color: "#5d9cbf", foam: "#eef6f6", side: "bottom" },
  },
  {
    name: "The Rift",
    grass: ["#a9a46c", "#928f5c"],
    blade: "#6e6b43",
    dirt: ["#6e5038", "#bf9d70", "#93734c"],
    flowers: ["#e9b06a", "#d47a54", "#f6f1e4"],
    decor: [
      ["deadtree", 4],
      ["rock", 4],
      ["cone", 3],
      ["bush", 2],
    ],
    light: "#ff9e6a",
    lightAlpha: 0.16,
    vignette: "rgba(70,30,40,0.45)",
  },
  {
    name: "The Ballot",
    grass: ["#a3c47a", "#8db268"],
    blade: "#678f4a",
    dirt: ["#8d7051", "#d9c39a", "#b39d77"],
    flowers: ["#f6f1e4", "#d9534f", "#5b8fd1"],
    decor: [
      ["billboard", 3],
      ["lamp", 3],
      ["oak", 3],
      ["stall", 2],
    ],
    light: "#fff0d2",
    lightAlpha: 0.12,
    vignette: "rgba(40,50,40,0.35)",
  },
  {
    name: "The Merger",
    grass: ["#98ad80", "#849b6e"],
    blade: "#5f7552",
    dirt: ["#6f675c", "#bdb3a0", "#978d7b"],
    flowers: ["#e8eef2", "#b8c4cc", "#f2c94c"],
    decor: [
      ["tower", 5],
      ["cone", 3],
      ["lamp", 2],
      ["bush", 2],
    ],
    light: "#d6e2ea",
    lightAlpha: 0.18,
    vignette: "rgba(30,40,55,0.45)",
  },
  {
    name: "Kingsmarket",
    grass: ["#9aa86a", "#83925a"],
    blade: "#5e6c3e",
    dirt: ["#7a5a3a", "#d0ad78", "#a5845a"],
    flowers: ["#f2c94c", "#e8748b", "#f6f1e4"],
    decor: [
      ["stall", 4],
      ["lamp", 3],
      ["oak", 2],
      ["billboard", 2],
    ],
    light: "#ff8a5c",
    lightAlpha: 0.2,
    vignette: "rgba(50,20,40,0.55)",
  },
];

export function themeFor(level: Level): Theme {
  const i = Math.min(THEMES.length - 1, Math.floor((level.id - 1) / 10));
  return THEMES[i]!;
}

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Layout {
  /** CSS pixels. */
  width: number;
  height: number;
  cell: number;
  offX: number;
  offY: number;
}

const INK = "#2b2320";

/** The lane in canvas pixels, extended off the field at the start so the convoys drive in from the edge. */
export function lanePoints(level: Level, L: Layout, second = false): Array<[number, number]> {
  const pts = (second && level.path2 ? level.path2 : level.path).map(
    ([c, r]) =>
      [L.offX + (c + 0.5) * L.cell, L.offY + (r + 0.5) * L.cell] as [number, number],
  );
  const a = pts[0]!;
  const { dx, dy } = gateOut(level, second && level.path2 ? level.path2 : level.path);
  const far = Math.max(L.width, L.height);
  return [[a[0] + dx * far, a[1] + dy * far], ...pts];
}

function strokePath(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

export function paintBackground(
  ctx: CanvasRenderingContext2D,
  level: Level,
  L: Layout,
): void {
  const theme = themeFor(level);
  const rand = rng(level.id * 7919 + 17);
  // Plan item 224: Bea's crayon on one advert of a level you've won (the first billboard painted; none if none is).
  crayonNextBillboard(isWonLevel(level.id));
  lastCrayon = null;
  const s = L.cell;
  const W = L.width;
  const H = L.height;

  // Ground.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, theme.grass[0]);
  g.addColorStop(1, theme.grass[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Soft patches of lighter and darker meadow.
  const patches = Math.round((W * H) / (s * s) * 0.9);
  for (let i = 0; i < patches; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = s * (0.8 + rand() * 2.2);
    const pg = ctx.createRadialGradient(x, y, 0, x, y, r);
    const light = rand() > 0.5;
    pg.addColorStop(0, light ? "rgba(255,255,230,0.10)" : "rgba(40,60,20,0.08)");
    pg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = pg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Mown stripes across the field itself.
  ctx.save();
  ctx.beginPath();
  ctx.rect(L.offX, L.offY, level.cols * s, level.rows * s);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,240,0.05)";
  for (let c = 0; c < level.cols; c += 2)
    ctx.fillRect(L.offX + c * s, L.offY, s, level.rows * s);
  ctx.restore();

  if (theme.water) paintWater(ctx, theme, L, level, rand);

  // Tufts and flowers. Plan item 370: none out on a shelved sea (they speckled Saltmarsh's water like confetti);
  // the random draws are still taken, so everything painted after keeps its place.
  const sea = theme.water?.shelf ? theme.water.side : null;
  const onSea = (x: number, y: number): boolean =>
    sea === "left" ? x < L.offX - s * 0.45 : sea === "right" ? x > L.offX + level.cols * s + s * 0.45 : sea === "top" ? y < L.offY - s * 0.45 : sea === "bottom" ? y > L.offY + level.rows * s + s * 0.45 : false;
  const tufts = Math.round((W * H) / (s * s) * 10);
  ctx.lineCap = "round";
  for (let i = 0; i < tufts; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const h = s * (0.05 + rand() * 0.07);
    const alpha = 0.25 + rand() * 0.3;
    if (onSea(x, y)) continue;
    ctx.strokeStyle = theme.blade;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1, s * 0.018);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - h * 0.5, y - h);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - h * 1.2);
    ctx.moveTo(x, y);
    ctx.lineTo(x + h * 0.5, y - h);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const flowers = Math.round((W * H) / (s * s) * 2.2);
  for (let i = 0; i < flowers; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = s * (0.025 + rand() * 0.02);
    const petal = theme.flowers[Math.floor(rand() * theme.flowers.length)]!;
    if (onSea(x, y)) continue;
    ctx.fillStyle = petal;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#f2c94c";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Plan item 202: an act with a margin set paints its own land past the hedge; the rest keep the patchwork.
  const margin = paintMargins(ctx, level, L, theme);
  if (!margin) paintHinterland(ctx, level, L, theme);
  paintLane(ctx, level, L, theme, rand);
  paintPlots(ctx, level, L);
  // Plan item 982: the fords that slow the first lane, painted as shallow water over it (3D drew them; 2D had none).
  paintFords(ctx, level, L, theme.water?.color ?? "#5fa9c2", theme.water?.foam ?? "#e3f2f2");
  paintLandmarks(ctx, level, L);
  paintDecor(ctx, level, L, theme, rand, margin ?? undefined);
  paintGate(ctx, level, L);
  paintTwistDressing(ctx, level, L);

  // Light and vignette.
  ctx.globalAlpha = theme.lightAlpha;
  const lg = ctx.createLinearGradient(0, 0, W, H);
  lg.addColorStop(0, theme.light);
  lg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  const vg = ctx.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.35,
    W / 2,
    H / 2,
    Math.hypot(W, H) * 0.6,
  );
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, theme.vignette);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function paintWater(
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  L: Layout,
  level: Level,
  rand: () => number,
): void {
  const w = theme.water!;
  const s = L.cell;
  const gridL = L.offX;
  const gridR = L.offX + level.cols * s;
  const gridT = L.offY;
  const gridB = L.offY + level.rows * s;
  // Water only where there is room outside the field.
  let x0 = 0;
  let x1 = L.width;
  let y0 = 0;
  let y1 = L.height;
  if (w.side === "left") x1 = gridL - s * 0.5;
  if (w.side === "right") x0 = gridR + s * 0.5;
  if (w.side === "top") y1 = gridT - s * 0.5;
  if (w.side === "bottom") y0 = gridB + s * 0.5;
  if (x1 - x0 < s * 0.6 || y1 - y0 < s * 0.6) return;
  ctx.save();
  ctx.beginPath();
  const wob = (n: number) => Math.sin(n * 0.9) * s * 0.18 + (rand() - 0.5) * s * 0.06;
  const shoreline: Array<[number, number]> = [];
  if (w.side === "left" || w.side === "right") {
    const edge = w.side === "left" ? x1 : x0;
    const out = w.side === "left" ? x0 : x1;
    ctx.moveTo(out, y0);
    for (let y = y0, n = 0; y <= y1 + s; y += s * 0.5, n++) {
      shoreline.push([edge + wob(n), y]);
      ctx.lineTo(shoreline[shoreline.length - 1]![0], y);
    }
    ctx.lineTo(out, y1);
  } else {
    const edge = w.side === "top" ? y1 : y0;
    const out = w.side === "top" ? y0 : y1;
    ctx.moveTo(x0, out);
    for (let x = x0, n = 0; x <= x1 + s; x += s * 0.5, n++) ctx.lineTo(x, edge + wob(n));
    ctx.lineTo(x1, out);
  }
  ctx.closePath();
  ctx.fillStyle = w.color;
  ctx.fill();
  // Plan item 388: the water's outline kept, because the shelf's crests replace the current path (the shore's foam
  // and the clip below took the last crest, not the sea).
  const waterPath = typeof Path2D === "function" ? new Path2D() : null;
  if (waterPath && shoreline.length > 1) {
    const out = w.side === "left" ? x0 : x1;
    waterPath.moveTo(out, y0);
    for (const [x, y] of shoreline) waterPath.lineTo(x, y);
    waterPath.lineTo(out, y1);
    waterPath.closePath();
  }
  const shelved = !!w.shelf && (w.side === "left" || w.side === "right");
  if (shelved) paintShelf(ctx, w.shelf!, w.foam, w.side as "left" | "right", x0, x1, y0, y1, s);
  ctx.strokeStyle = w.foam;
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.globalAlpha = 0.8;
  if (shelved && waterPath && shoreline.length > 1) {
    ctx.stroke(waterPath);
    ctx.clip(waterPath);
  } else {
    ctx.stroke();
    ctx.clip();
  }
  // Plan item 388: the beach follows the waterline (a straight band of sand left the sea showing between it and the
  // grass where the shore bulged): dry sand, a darker band of wet sand, a wrack line of weed and a line of foam.
  if (w.shelf && shoreline.length > 1) {
    const dir = w.side === "left" ? -1 : 1;
    const line = (off: number, width: number, color: string, dash?: number[]) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.setLineDash(dash ?? []);
      ctx.beginPath();
      shoreline.forEach(([x, y], i) => (i ? ctx.lineTo(x + dir * off, y) : ctx.moveTo(x + dir * off, y)));
      ctx.stroke();
    };
    ctx.globalAlpha = 0.9;
    line(0, s * 1.05, "rgba(196,176,128,0.75)");
    line(0, s * 0.62, w.shelf.sand);
    ctx.globalAlpha = 0.7;
    line(s * 0.31, Math.max(1, s * 0.035), "rgba(92,90,56,0.7)", [s * 0.05, s * 0.07, s * 0.02, s * 0.09]);
    ctx.globalAlpha = 0.85;
    line(s * 0.55, Math.max(1, s * 0.05), w.foam);
    ctx.setLineDash([]);
  }
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = w.foam;
  ctx.lineWidth = Math.max(1, s * 0.025);
  for (let i = 0; i < 40; i++) {
    const x = x0 + rand() * (x1 - x0);
    const y = y0 + rand() * (y1 - y0);
    if (shelved) continue; // the shelf draws its own crests (these were clipped away before item 388)
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + s * 0.15, y - s * 0.06, x + s * 0.3, y);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/**
 * Plan item 370: the sea's depth across a side margin: sand at the tideline, a shallow teal shelf, then the deep
 * water out at the table's edge, with long crests running parallel to the shore. Painted inside the water's own path.
 */
function paintShelf(
  ctx: CanvasRenderingContext2D,
  shelf: { sand: string; shallow: string; deep: string },
  foam: string,
  side: "left" | "right",
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  s: number,
): void {
  // Its own seed, so the painting after it (decor, margins) draws the same random sequence as before.
  let seed = 370;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const shore = side === "left" ? x1 + s * 0.2 : x0 - s * 0.2;
  const out = side === "left" ? x0 : x1;
  const span = Math.abs(shore - out);
  const at = (d: number) => Math.min(1, Math.max(0, d / span));
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(shore, 0, out, 0);
  g.addColorStop(0, shelf.sand);
  g.addColorStop(at(s * 0.32), shelf.sand);
  g.addColorStop(at(s * 0.5), shelf.shallow);
  g.addColorStop(at(s * 1.6), shelf.shallow);
  g.addColorStop(at(s * 3.2), shelf.deep);
  g.addColorStop(1, shelf.deep);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Crests: long, gently curved lines parallel to the shore, closer together on the shelf.
  ctx.strokeStyle = foam;
  ctx.lineCap = "round";
  const dir = side === "left" ? -1 : 1;
  for (const [d, a, wdt] of [
    [0.62, 0.7, 0.045],
    [1.05, 0.5, 0.035],
    [1.7, 0.32, 0.03],
    [2.6, 0.22, 0.025],
  ] as const) {
    if (d * s > span) break;
    ctx.globalAlpha = a;
    ctx.lineWidth = Math.max(1, s * wdt);
    for (let y = y0 - s + rand() * s; y < y1; ) {
      const len = s * (1.2 + rand() * 1.8);
      const x = shore + dir * (d * s + Math.sin(y * 0.013) * s * 0.12);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + dir * s * 0.12, y + len / 2, x, y + len);
      ctx.stroke();
      y += len + s * (0.5 + rand() * 1.2);
    }
  }
  ctx.restore();
}

function paintLane(
  ctx: CanvasRenderingContext2D,
  level: Level,
  L: Layout,
  theme: Theme,
  rand: () => number,
): void {
  paintOneLane(ctx, lanePoints(level, L), L, theme, rand);
  if (level.path2) paintOneLane(ctx, lanePoints(level, L, true), L, theme, rand);
}

/** Plan item 974: sun-bleached gravel, what the 2D track's dirt lifts towards. */
const GRAVEL = "#f4ecd8";
/** Plan item 994: the lane's crown as paintLane draws it (the act's track dirt most of the way to gravel), for the beds' 3:1. */
export function laneCrown(theme: Theme): string {
  return mixHex(theme.dirt[1], GRAVEL, 0.86);
}
/** `a` mixed `k` of the way to `b` (#rrggbb). */
function mixHex(a: string, b: string, k: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k).toString(16).padStart(2, "0")).join("")}`;
}

function paintOneLane(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  L: Layout,
  theme: Theme,
  rand: () => number,
): void {
  const s = L.cell;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // Plan item 19: a verge first, a band of longer, darker grass the wheels never reach.
  ctx.strokeStyle = "rgba(48,78,22,0.28)";
  ctx.lineWidth = s * 1.12;
  strokePath(ctx, pts);
  // Shadowed verge, rim, then the track itself.
  ctx.save();
  ctx.translate(0, s * 0.04);
  ctx.strokeStyle = "rgba(30,40,10,0.22)";
  ctx.lineWidth = s * 0.96;
  strokePath(ctx, pts);
  ctx.restore();
  // Plan item 688: a dark earth edge under the rim, so the track is outlined 3:1 against bright beds (Rivermead's
  // meadow and swathe are as light as its lane).
  ctx.strokeStyle = "rgba(46,34,18,0.62)";
  ctx.lineWidth = s * 0.9;
  strokePath(ctx, pts);
  // Plan item 974: the track is pale packed gravel, the lightest thing on the field (its mean was 1.2-2.3x the plots'
  // luminance, under the beds' own; the dark earth edge above still outlines it against bright beds): the act's dirt
  // lifted most of the way to a sun-bleached gravel, and the ruts shallow grooves of the act's own dirt, not troughs.
  const gravel = (hex: string, k: number) => mixHex(hex, GRAVEL, k);
  ctx.strokeStyle = gravel(theme.dirt[0], 0.5);
  ctx.lineWidth = s * 0.84;
  strokePath(ctx, pts);
  ctx.strokeStyle = gravel(theme.dirt[1], 0.8);
  ctx.lineWidth = s * 0.76;
  strokePath(ctx, pts);
  // Two wheel ruts worn into the track: a shallow groove with a lit far edge, a paler crown between them.
  // (plan item 994: shallower, 0.6 -> 0.4 and its dirt 0.18 -> 0.1, so the lane's middle reads as the pale gravel it is)
  ctx.strokeStyle = gravel(theme.dirt[2], 0.62);
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = s * 0.54;
  strokePath(ctx, pts);
  ctx.globalAlpha = 0.1;
  ctx.strokeStyle = theme.dirt[0];
  ctx.lineWidth = s * 0.5;
  strokePath(ctx, pts);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = gravel(theme.dirt[1], 0.86);
  // (plan item 994: the crown wider, 0.4 -> 0.52 of a cell, so the lane's middle reads as its pale gravel, the ruts at
  // its sides, and the beds beside it can be lit while the lane keeps its lead)
  ctx.lineWidth = s * 0.52;
  strokePath(ctx, pts);
  ctx.strokeStyle = "rgba(110,140,60,0.22)";
  ctx.lineWidth = s * 0.12;
  strokePath(ctx, pts);
  // Tufts along both verges.
  const along = (d0: number): [number, number, number, number] => {
    let d = d0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (d <= len || i === pts.length - 1) {
        const t = Math.min(1, d / len);
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -(b[1] - a[1]) / len, (b[0] - a[0]) / len];
      }
      d -= len;
    }
    return [pts[0]![0], pts[0]![1], 0, 1];
  };
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  ctx.strokeStyle = theme.blade;
  ctx.lineWidth = Math.max(1, s * 0.022);
  const tufts = Math.round((length / s) * 7);
  for (let k = 0; k < tufts; k++) {
    const [x0, y0, nx, ny] = along(rand() * length);
    const side = rand() > 0.5 ? 1 : -1;
    const off = side * s * (0.42 + rand() * 0.08);
    const x = x0 + nx * off;
    const y = y0 + ny * off;
    const h = s * (0.07 + rand() * 0.07);
    ctx.globalAlpha = 0.55 + rand() * 0.35;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - h * 0.45, y - h);
    ctx.moveTo(x, y);
    ctx.lineTo(x + h * 0.1, y - h * 1.25);
    ctx.moveTo(x, y);
    ctx.lineTo(x + h * 0.5, y - h * 0.9);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Pebbles.
  let total = 0;
  for (let i = 1; i < pts.length; i++)
    total += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  const n = Math.round(total / s * 9);
  for (let k = 0; k < n; k++) {
    let d = rand() * total;
    let i = 1;
    for (; i < pts.length; i++) {
      const len = Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
      if (d <= len) break;
      d -= len;
    }
    const a = pts[Math.min(i, pts.length - 1) - 1]!;
    const b = pts[Math.min(i, pts.length - 1)]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = d / len;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    const off = (rand() - 0.5) * s * 0.66;
    const x = a[0] + (b[0] - a[0]) * t + nx * off;
    const y = a[1] + (b[1] - a[1]) * t + ny * off;
    ctx.fillStyle = rand() > 0.5 ? theme.dirt[0] : "rgba(255,255,255,0.5)";
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(x, y, s * (0.015 + rand() * 0.02), s * (0.01 + rand() * 0.015), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintPlots(ctx: CanvasRenderingContext2D, level: Level, L: Layout): void {
  const s = L.cell;
  const lane = laneCellsOf(level);
  // The lead-in from the depot gate to the field's edge is drawn as lane too, so no bed is tilled under it.
  const leadIn = new Set<string>();
  for (const path of [level.path, level.path2]) {
    if (!path || path.length < 2) continue;
    const [c, r] = path[0]!;
    const { dx, dy } = gateOut(level, path);
    for (let k = 1; k < Math.max(level.cols, level.rows); k++) leadIn.add(`${c + dx * k},${r + dy * k}`);
  }
  const scenery = sceneryCells(level);
  const looks = plotLooks(level);
  const away = shadowDir(level.id);
  bedSun = away;
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (lane.has(`${c},${r}`) || scenery.has(`${c},${r}`)) continue;
      const x = L.offX + c * s;
      const y = L.offY + r * s;
      const inset = s * 0.12;
      const ground = plotKind(level, c, r);
      if (ground !== "water" && ground !== "high") {
        // Plan item 345: a plot joins the plots of its field beside it (no gap, furrows running the run's length).
        // The field's first plot paints the whole run as one bed (no seam between its plots); a puddle is its own.
        // A field several rows deep is one block, painted by its top-left plot; a field the lead-in cuts through
        // falls back to its runs along each row.
        const join = (cc: number, dc: number) => !leadIn.has(`${cc + dc},${r}`) && sameField(level, cc, r, cc + dc, r);
        if (leadIn.has(`${c},${r}`)) continue;
        const look = looks.get(`${c},${r}`) ?? "earth";
        const f = fieldAt(level, c, r);
        let whole = !!f;
        if (f) for (let fr = f.r0; fr <= f.r1 && whole; fr++) for (let fc = f.c0; fc <= f.c1; fc++) if (leadIn.has(`${fc},${fr}`)) { whole = false; break; }
        if (f && whole) {
          if (c === f.c0 && r === f.r0) {
            const n = f.c1 - f.c0 + 1;
            const m = f.r1 - f.r0 + 1;
            // Furrows run the field's long way (a square field picks by seed).
            const across = n > m || (n === m && (c * 31 + r * 17 + level.id) % 2 === 0);
            if (look !== "puddle") plotShadow(ctx, x, y, s, n, m, away);
            paintPlot(ctx, x, y, s, look, across, c * 131 + r * 71 + level.id * 7, n, m);
            if (look !== "puddle") patchBed(ctx, x, y, s, n, m, f.id + level.id);
            if (look !== "puddle") litBed(ctx, x, y, s, n, m, away);
          }
        } else if (!join(c, -1)) {
          let n = 1;
          while (join(c + n - 1, 1)) n++;
          if (look !== "puddle") plotShadow(ctx, x, y, s, n, 1, away);
          paintPlot(ctx, x, y, s, look, n > 1 || (c * 31 + r * 17 + level.id) % 2 === 0, c * 131 + r * 71 + level.id * 7, n);
          if (look !== "puddle") patchBed(ctx, x, y, s, n, 1, (f?.id ?? c * 7 + r * 3) + level.id);
          if (look !== "puddle") litBed(ctx, x, y, s, n, 1, away);
        }
        if (look === "puddle") paintPuddle(ctx, x, y, s, c * 131 + r * 71 + level.id * 7);
        // Item 345: where this field meets a different crop below, a low hedge runs along the grass between them.
        const below = leadIn.has(`${c},${r + 1}`) ? undefined : looks.get(`${c},${r + 1}`);
        const flat = (l: PlotLook | undefined) => (l === "puddle" ? "earth" : l);
        if (below && !sameField(level, c, r, c, r + 1) && flat(below) !== flat(look)) paintFieldHedge(ctx, x, y + s, s, c * 37 + r * 11 + level.id, away);
        // Plan item 841: and where it meets a different crop to its right, the hedge runs down the grass between them.
        const right = leadIn.has(`${c + 1},${r}`) ? undefined : looks.get(`${c + 1},${r}`);
        if (right && !sameField(level, c, r, c + 1, r) && flat(right) !== flat(look)) {
          ctx.save();
          ctx.translate(x + s, y);
          ctx.rotate(Math.PI / 2);
          paintFieldHedge(ctx, 0, 0, s, c * 41 + r * 13 + level.id, { x: away.y, y: -away.x });
          ctx.restore();
        }
        continue;
      }
      ctx.fillStyle = "rgba(60,80,20,0.07)";
      ctx.beginPath();
      ctx.roundRect(x + inset, y + inset, s - inset * 2, s - inset * 2, s * 0.14);
      ctx.fill();
      if (ground === "water" && kitFor(level).water !== "pond") {
        paintKitWater(ctx, x, y, s, kitFor(level).water, c * 131 + r * 71 + level.id * 7);
        continue;
      }
      if (ground === "water") {
        const g = ctx.createRadialGradient(x + s / 2, y + s / 2, s * 0.05, x + s / 2, y + s / 2, s * 0.5);
        // Plan item 330 made the 3D ponds deep water; the 2D pond follows a step deeper (item 94: the two read as one colour).
        g.addColorStop(0, "rgba(96,166,202,0.9)");
        g.addColorStop(1, "rgba(42,98,145,0.85)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x + s / 2, y + s / 2, s * 0.42, s * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.55)";
        ctx.lineWidth = Math.max(1, s * 0.03);
        ctx.beginPath();
        ctx.arc(x + s * 0.4, y + s * 0.45, s * 0.12, Math.PI * 1.1, Math.PI * 1.8);
        ctx.moveTo(x + s * 0.72, y + s * 0.6);
        ctx.arc(x + s * 0.62, y + s * 0.6, s * 0.1, 0, Math.PI * 0.8);
        ctx.stroke();
        continue;
      }
      if (ground === "high") {
        // A grassy knoll, not a button: a mound in the field's own greens with contour lines round its
        // flank and a white trig pillar on top (high ground: +25% range). Critique 2026-11-03.
        const cx = x + s / 2;
        const base = y + s * 0.84;
        ctx.fillStyle = "rgba(40,30,10,0.2)";
        ctx.beginPath();
        ctx.ellipse(cx, base, s * 0.46, s * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
        const mound = new Path2D();
        mound.moveTo(x + s * 0.04, base);
        mound.bezierCurveTo(x + s * 0.18, y + s * 0.44, x + s * 0.34, y + s * 0.26, cx, y + s * 0.26);
        mound.bezierCurveTo(x + s * 0.66, y + s * 0.26, x + s * 0.82, y + s * 0.44, x + s * 0.96, base);
        mound.closePath();
        const g = ctx.createLinearGradient(x + s * 0.2, y + s * 0.26, x + s * 0.8, base);
        // Plan item 399: the act's own mound (a tor, a dune, a spoil heap...), the trig pillar on every one.
        const knoll = kitFor(level).knoll;
        g.addColorStop(0, knoll.top);
        g.addColorStop(1, knoll.foot);
        ctx.fillStyle = g;
        ctx.fill(mound);
        ctx.save();
        ctx.clip(mound);
        ctx.strokeStyle = knoll.contour;
        ctx.lineWidth = Math.max(1, s * 0.022);
        for (const k of [0.5, 0.66]) {
          ctx.beginPath();
          ctx.ellipse(cx, base + s * 0.02, s * 0.46 * k, s * 0.58 * k, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(255,255,220,0.22)";
        ctx.beginPath();
        ctx.ellipse(x + s * 0.4, y + s * 0.42, s * 0.16, s * 0.08, -0.4, 0, Math.PI * 2);
        ctx.fill();
        if (knoll.dress) paintKnollDress(ctx, x, y, s, knoll.dress, c * 131 + r * 71 + level.id * 7);
        ctx.restore();
        // the trig pillar
        ctx.fillStyle = "rgb(244,238,224)";
        ctx.strokeStyle = "rgba(60,50,40,0.7)";
        ctx.lineWidth = Math.max(1, s * 0.02);
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.06, y + s * 0.3);
        ctx.lineTo(cx - s * 0.045, y + s * 0.1);
        ctx.lineTo(cx + s * 0.045, y + s * 0.1);
        ctx.lineTo(cx + s * 0.06, y + s * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(60,50,40,0.75)";
        ctx.fillRect(cx - s * 0.02, y + s * 0.08, s * 0.04, s * 0.025);
        continue;
      }
    }
  }
}

/** Plan item 52: a plot drawn by what lies under it, so neighbouring beds differ. */
/** Plan item 345: a cell's length of low hedge along the grass between two fields, centred on `y`: a dark base
 *  line and a crown of leafy bumps, seeded so the run of hedge doesn't repeat. */
function paintFieldHedge(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number, away = { x: 0, y: 1 }): void {
  const r01 = rng(seed);
  ctx.save();
  // Plan item 440: the hedge's shadow falls away from the act's sun, darkest where it meets the bed (occlusion)
  ctx.fillStyle = "rgba(40,30,10,0.2)";
  ctx.fillRect(x + away.x * s * 0.05, y + s * 0.02 + away.y * s * 0.04, s, s * 0.06);
  ctx.fillStyle = "rgba(40,30,10,0.12)";
  ctx.fillRect(x + away.x * s * 0.1, y + s * 0.04 + away.y * s * 0.08, s, s * 0.05);
  ctx.fillStyle = "rgb(58,96,46)";
  ctx.fillRect(x, y - s * 0.03, s, s * 0.06);
  const bumps = 8;
  for (let k = 0; k <= bumps; k++) {
    const bx = x + (s * k) / bumps + (r01() - 0.5) * s * 0.03;
    const br = s * (0.045 + r01() * 0.02);
    ctx.fillStyle = "rgb(58,96,46)";
    ctx.beginPath();
    ctx.arc(bx, y, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(150,196,104,0.75)";
    ctx.beginPath();
    ctx.arc(bx - away.x * br * 0.35, y - br * 0.35, br * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A bed's box over `n` cells by `m` rows (inset on its outer sides), in a cell of side `s`. */
function bedBox(x: number, y: number, s: number, i: number, n: number, m = 1): { x: number; y: number; w: number; h: number } {
  return { x: x + i, y: y + i, w: n * s - i * 2, h: m * s - i * 2 };
}

/** A puddle in one corner of an earth bed, catching the sky. */
function paintPuddle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number): void {
  const r01 = rng(seed);
  const px = x + s * (0.34 + r01() * 0.32);
  const py = y + s * (0.36 + r01() * 0.28);
  ctx.save();
  ctx.fillStyle = "rgba(60,40,18,0.3)";
  ctx.beginPath();
  ctx.ellipse(px, py + s * 0.015, s * 0.19, s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(px, py - s * 0.1, px, py + s * 0.1);
  g.addColorStop(0, "rgba(196,226,240,0.92)");
  g.addColorStop(1, "rgba(104,150,182,0.9)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(px, py, s * 0.17, s * 0.095, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = Math.max(1, s * 0.022);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(px - s * 0.09, py - s * 0.03);
  ctx.lineTo(px - s * 0.02, py - s * 0.05);
  ctx.stroke();
  ctx.restore();
}

/** Plan item 974: the multiply over every bed (about 0.64x its luminance), neutral so each country keeps its hue (a warm grey closed Saltmarsh vs Rivermead to 14 degrees, hedgerow-fieldkit). */
// (plan item 994: eased 170 -> 205 -> 225 with the kit fills lifted, so the field reads lit as the 3D one does; the beds stay
// 3:1 under the lane's crown, tests/hedgerow-bedcontrast)
const PLOT_DEEPEN = "rgb(225, 225, 225)";

/** Plan item 52: a plot drawn by what lies under it; item 345: a field of `n` by `m` plots as one bed. */
/**
 * Plan item 440: each bed lit by the act's sun: its sun-side edge catches the light and its far side falls into
 * shade, across the whole field (the same direction the cast shadows fall), so the beds read as ground under one sun.
 */
function litBed(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, n: number, m: number, away: { x: number; y: number }): void {
  const i = s * 0.1;
  const bx = x + i, by = y + i, bw = n * s - i * 2, bh = m * s - i * 2;
  const cx = bx + bw / 2, cy = by + bh / 2;
  const R = (Math.abs(away.x) * bw + Math.abs(away.y) * bh) / 2;
  // Plan item 974: the bed a step deeper than the pale road (tilled beds against packed gravel), so the lane reads
  // 3:1 or more over the plots at a glance; its own rounded box, so the grass between beds keeps its tone.
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = PLOT_DEEPEN;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, s * 0.18);
  ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(cx - away.x * R, cy - away.y * R, cx + away.x * R, cy + away.y * R);
  g.addColorStop(0, "rgba(255,244,214,0.16)");
  g.addColorStop(0.35, "rgba(255,244,214,0)");
  g.addColorStop(0.6, "rgba(28,34,18,0)");
  g.addColorStop(1, "rgba(28,34,18,0.18)");
  ctx.save();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, s * 0.18);
  ctx.fill();
  // The bed's rim: its sun-facing lip lit, its far lip a dark shade line (a raised bed under one sun).
  const e = ctx.createLinearGradient(cx - away.x * R, cy - away.y * R, cx + away.x * R, cy + away.y * R);
  e.addColorStop(0, "rgba(255,246,218,0.5)");
  e.addColorStop(0.4, "rgba(255,246,218,0)");
  e.addColorStop(0.6, "rgba(36,30,14,0)");
  e.addColorStop(1, "rgba(36,30,14,0.42)");
  ctx.strokeStyle = e;
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.stroke();
  ctx.restore();
}

/**
 * Plan item 841: the 2D field as a painted patchwork, as the 3D view's crop beds read: each field takes one of a few
 * washes over its own crop (ripe gold, deep green, russet, fresh green, a cool shade), in soft light so the crop's
 * own marks show through, so neighbouring fields differ in hue and value rather than all sitting under one grey-green.
 * Consecutive field ids take washes far apart in value.
 */
// (plan item 994: the three deep washes eased, 0.6 -> 0.4 and a step lighter: half the fields sank to a dark green-teal
// where the 3D field's beds read lit; neighbours still differ in value)
const PATCH: ReadonlyArray<string> = [
  "rgba(255,214,120,0.36)",
  "rgba(30,72,26,0.4)",
  "rgba(196,112,44,0.34)",
  "rgba(24,64,66,0.38)",
  "rgba(206,232,120,0.32)",
  "rgba(66,86,20,0.4)",
];
/** Plan item 841: a bed's soft shadow on the grass, cast down-sun (the 3D beds' contact shadow). Baked once. */
function plotShadow(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, n: number, m: number, away: { x: number; y: number }): void {
  const i = s * 0.1;
  ctx.save();
  if ("filter" in ctx) ctx.filter = `blur(${Math.max(1, s * 0.035).toFixed(1)}px)`;
  ctx.fillStyle = "rgba(20,26,8,0.5)";
  ctx.beginPath();
  ctx.roundRect(x + i + away.x * s * 0.09, y + i + away.y * s * 0.09, n * s - i * 2, m * s - i * 2, s * 0.18);
  ctx.fill();
  ctx.restore();
}

function patchBed(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, n: number, m: number, id: number): void {
  const i = s * 0.1;
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = PATCH[((id % PATCH.length) + PATCH.length) % PATCH.length]!;
  ctx.beginPath();
  ctx.roundRect(x + i, y + i, n * s - i * 2, m * s - i * 2, s * 0.18);
  ctx.fill();
  ctx.restore();
}

function paintPlot(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, look: PlotLook, across: boolean, seed: number, n = 1, m = 1): void {
  // Plan item 399: an act's own beds (Saltmarsh's samphire, Rivermead's drains...) have their own art.
  if (isKitBed(look)) {
    paintKitBed(ctx, x, y, s, look as BedLook, across, seed, n, m);
    return;
  }
  if (look === "earth" || look === "puddle") {
    paintBed(ctx, x, y, s, across, n, m);
    return;
  }
  const i = s * 0.1;
  const w = s - i * 2;
  const rad = s * 0.18;
  const b = bedBox(x, y, s, i, n, m);
  ctx.save();
  ctx.fillStyle = "rgba(40,30,10,0.14)";
  ctx.beginPath();
  ctx.roundRect(b.x, b.y + s * 0.025, b.w, b.h, rad);
  ctx.fill();
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  if (look === "stubble") {
    // Last year's stubble: a pale straw bed, cut stalks standing in rows.
    g.addColorStop(0, "rgba(232,204,130,0.62)");
    g.addColorStop(1, "rgba(196,160,86,0.66)");
  } else {
    // Clover: a low green ley, leaves in clumps with a few white heads.
    g.addColorStop(0, "rgba(98,150,66,0.55)");
    g.addColorStop(1, "rgba(70,120,50,0.6)");
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, rad);
  ctx.fill();
  ctx.clip();
  ctx.lineCap = "round";
  // Each plot of the field gets its own scatter, from its own seed.
  const scatter = (x: number, y: number, r01: () => number): void => {
  if (look === "stubble") {
    const rows = 4;
    for (let k = 0; k < rows; k++) {
      const p = i + w * ((k + 0.5) / rows);
      for (let j = 0; j < 6; j++) {
        const q = i + w * ((j + 0.3 + r01() * 0.4) / 6);
        const [sx, sy] = across ? [x + q, y + p] : [x + p, y + q];
        const h = s * (0.05 + r01() * 0.03);
        ctx.strokeStyle = "rgba(120,86,34,0.5)";
        ctx.lineWidth = Math.max(1, s * 0.03);
        ctx.beginPath();
        ctx.moveTo(sx + s * 0.012, sy + s * 0.012);
        ctx.lineTo(sx + s * 0.012, sy - h + s * 0.012);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,240,196,0.85)";
        ctx.lineWidth = Math.max(1, s * 0.02);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy - h);
        ctx.stroke();
      }
    }
  } else {
    const leaf = (cx: number, cy: number, r: number) => {
      for (let a = 0; a < 3; a++) {
        const ang = (a / 3) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * r * 0.9, cy + Math.sin(ang) * r * 0.9, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    for (let j = 0; j < 9; j++) {
      const cx = x + i + w * (0.12 + r01() * 0.76);
      const cy = y + i + w * (0.12 + r01() * 0.76);
      const r = s * (0.035 + r01() * 0.02);
      ctx.fillStyle = "rgba(40,80,30,0.35)";
      leaf(cx + s * 0.01, cy + s * 0.012, r);
      ctx.fillStyle = j % 2 ? "rgba(150,200,104,0.95)" : "rgba(122,178,86,0.95)";
      leaf(cx, cy, r);
    }
    for (let j = 0; j < 3; j++) {
      const cx = x + i + w * (0.15 + r01() * 0.7);
      const cy = y + i + w * (0.15 + r01() * 0.7);
      ctx.fillStyle = "rgba(255,252,240,0.95)";
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.03, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(236,170,200,0.9)";
      ctx.beginPath();
      ctx.arc(cx, cy + s * 0.008, s * 0.012, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  };
  for (let row = 0; row < m; row++) for (let cell = 0; cell < n; cell++) scatter(x + cell * s, y + row * s, rng(seed + cell * 131 + row * 977));
  ctx.restore();
  // Item 345: a lone bed keeps its pale rim; a field runs on with no seam between its plots.
  if (n === 1 && m === 1) {
    ctx.strokeStyle = "rgba(255,255,230,0.18)";
    ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.beginPath();
    ctx.roundRect(x + i, y + i, w, w, rad);
    ctx.stroke();
  }
  // Plan item 78: about a third of the stubble beds have a stook or two of last year's sheaves standing in them,
  // so a block of plots reads as a farm at harvest's end, not a repeating tile.
  if (look === "stubble")
    for (let row = 0; row < m; row++)
    for (let cell = 0; cell < n; cell++) {
      const r01 = rng(seed + cell * 131 + row * 977 + 7);
      if (r01() >= 0.38) continue;
      const k2 = r01() < 0.4 ? 2 : 1;
      for (let k = 0; k < k2; k++) paintStook(ctx, x + cell * s + s * (0.3 + 0.4 * k + (r01() - 0.5) * 0.12), y + row * s + s * (0.7 + (r01() - 0.5) * 0.1), s * 0.3);
    }
}

/** A stook: four sheaves leant together, a cone of straw tied at the waist, its shadow falling right. */
function paintStook(ctx: CanvasRenderingContext2D, cx: number, base: number, h: number): void {
  ctx.save();
  ctx.fillStyle = "rgba(60,40,12,0.25)";
  ctx.beginPath();
  ctx.ellipse(cx + h * 0.28, base, h * 0.5, h * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(cx - h * 0.4, 0, cx + h * 0.4, 0);
  g.addColorStop(0, "rgb(246,218,140)");
  g.addColorStop(1, "rgb(196,152,70)");
  ctx.fillStyle = g;
  ctx.strokeStyle = "rgba(110,76,26,0.85)";
  ctx.lineWidth = Math.max(1, h * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx - h * 0.4, base);
  ctx.quadraticCurveTo(cx - h * 0.2, base - h * 0.55, cx - h * 0.06, base - h);
  ctx.lineTo(cx + h * 0.06, base - h);
  ctx.quadraticCurveTo(cx + h * 0.2, base - h * 0.55, cx + h * 0.4, base);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - h * 0.2, base - h * 0.5);
  ctx.lineTo(cx + h * 0.2, base - h * 0.5);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,244,200,0.7)";
  ctx.lineWidth = Math.max(1, h * 0.04);
  for (const dx of [-0.18, 0, 0.18]) {
    ctx.beginPath();
    ctx.moveTo(cx + h * dx, base - h * 0.08);
    ctx.lineTo(cx + h * dx * 0.3, base - h * 0.85);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Plan item 19: a plot is a tilled bed. A soft rim of turned earth, then furrows (a shadow under each ridge, a lit
 * crest on top), turned one way or the other so a block of plots reads as a patchwork, not a grid.
 */
function paintBed(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, across: boolean, n = 1, m = 1): void {
  const i = s * 0.1;
  const rad = s * 0.18;
  const b = bedBox(x, y, s, i, n, m);
  ctx.save();
  // Shadow where the bed sits a touch below the grass, then the soil.
  ctx.fillStyle = "rgba(40,30,10,0.16)";
  ctx.beginPath();
  ctx.roundRect(b.x, b.y + s * 0.025, b.w, b.h, rad);
  ctx.fill();
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, "rgba(128,92,52,0.26)");
  g.addColorStop(1, "rgba(96,66,36,0.32)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, rad);
  ctx.fill();
  ctx.clip();
  // Three furrows a cell, running the field's whole length.
  const rows = 3 * (across ? m : n);
  const span = across ? b.h : b.w;
  ctx.lineCap = "round";
  for (let k = 0; k < rows; k++) {
    const p = i + span * ((k + 0.5) / rows);
    const seg = (dx: number, dy: number) => {
      ctx.beginPath();
      if (across) {
        ctx.moveTo(b.x + s * 0.06, y + p + dy);
        ctx.lineTo(b.x + b.w - s * 0.06, y + p + dy);
      } else {
        ctx.moveTo(x + p + dx, b.y + s * 0.06);
        ctx.lineTo(x + p + dx, b.y + b.h - s * 0.06);
      }
      ctx.stroke();
    };
    // Plan item 440: each ridge's shade falls away from the act's sun and its crest catches the light.
    ctx.strokeStyle = "rgba(60,40,18,0.34)";
    ctx.lineWidth = Math.max(1.5, s * 0.06);
    seg(bedSun.x * s * 0.03, bedSun.y * s * 0.03);
    ctx.strokeStyle = "rgba(240,212,158,0.4)";
    ctx.lineWidth = Math.max(1, s * 0.028);
    seg(-bedSun.x * s * 0.016, -bedSun.y * s * 0.016);
  }
  ctx.restore();
  // A lip of grass round the bed (the whole field's).
  ctx.strokeStyle = "rgba(255,255,230,0.18)";
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, rad);
  ctx.stroke();
}

function paintGate(ctx: CanvasRenderingContext2D, level: Level, L: Layout): void {
  paintOneGate(ctx, level, level.path, L);
  if (level.path2) paintOneGate(ctx, level, level.path2, L);
}

/**
 * The gate's town sign in canvas CSS px (theme's paintOneGate draws it; plan item 160: Hollowell's depot keeps clear of
 * it). Plan item 74: the sign stays wholly on the canvas when the gate sits at its edge (a phone's narrow field).
 * Plan item 91: the town's name at 11 px or more (it was about 8 px at D); the plate grows to fit the word.
 */
export function gateSignRect(
  level: Level,
  path: Level["path"],
  L: Layout,
  ctx: CanvasRenderingContext2D,
): { label: string; fs: number; sx: number; sy: number; sw: number; sh: number } {
  const s = L.cell;
  const [c, r] = path[0]!;
  const { dx, dy } = gateOut(level, path);
  const x = L.offX + (c + 0.5 + dx * 0.95) * s;
  const y = L.offY + (r + 0.5 + dy * 0.95) * s;
  const label = level.id >= 81 ? "HOLLOWCANDOR" : level.id >= 41 ? "CANDOR" : "HOLLOWELL";
  const fs = Math.max(12, Math.round(s * 0.17)); // plan item 211: 12 px or more (it read about 10)
  ctx.font = `700 ${fs}px 'Hedgerow UI', system-ui, sans-serif`;
  const sw = Math.max(s * 0.84, ctx.measureText(label).width + fs * 1.1);
  const sh = Math.max(s * 0.26, fs * 1.6);
  // Plan item 126: a gutter clear of the field's rounded frame (at 2 px it sat flush under the frame's edge).
  const pad = Math.max(8, s * 0.1);
  const clampX = (v: number) => Math.max(pad, Math.min(L.width - sw - pad, v));
  const clampY = (v: number) => Math.max(pad, Math.min(L.height - sh - pad, v));
  // Plan item 378: over the gate, unless that lays the plate across a lane (a gate mid-field on a lane that runs up or
  // down, as on a phone's level 21, put HOLLOWELL over the road); then beside the posts, else under them.
  const lanes = laneCellsOf(level);
  const onLane = (px: number, py: number) => {
    const c0 = Math.floor((px - L.offX) / s);
    const c1 = Math.floor((px + sw - 1 - L.offX) / s);
    const r0 = Math.floor((py - L.offY) / s);
    const r1 = Math.floor((py + sh - 1 - L.offY) / s);
    for (let cc = c0; cc <= c1; cc++) for (let rr = r0; rr <= r1; rr++) if (lanes.has(`${cc},${rr}`)) return true;
    return false;
  };
  const tries: Array<[number, number]> = [
    [clampX(x - sw / 2), clampY(y - s * 0.36 - sh)],
    ...(dy !== 0
      ? ([
          [clampX(x + s * 0.6), clampY(y - sh / 2 - s * 0.14)],
          [clampX(x - s * 0.6 - sw), clampY(y - sh / 2 - s * 0.14)],
        ] as Array<[number, number]>)
      : []),
  ];
  const [sx, sy] = tries.find(([px, py]) => !onLane(px, py)) ?? tries[0]!;
  return { label, fs, sx, sy, sw, sh };
}

/**
 * Plan item 380: the field edges beside a gate where Hollowell's depot can stand (main.ts syncDepots): the edge its
 * lane enters from, or one within two cells, with a margin that holds at least the small depot, and never the act's
 * water side (on Saltmarsh it stood half in the sea, a sailboat under its posts). Where one exists the depot's own
 * sign names the gate, so the painted town sign is left off (the gate read HOLLOWELL twice).
 */
/** Plan item 576: the depot in an upright phone's gate strip (render.ts PHONE_STRIP), px. */
export const PHONE_DEPOT = 30;

export function depotSides(level: Level, path: Level["path"], L: Layout): Side[] {
  const s = L.cell;
  const start = path[0] as unknown as [number, number];
  const water = themeFor(level).water?.side;
  // (Plan item 576: an upright phone's depot is sized to the act's strip at its gate.)
  const dsz = L.width < 600 && L.height > L.width ? PHONE_DEPOT : Math.max(48, Math.round(s * 1.3));
  const fieldR = L.offX + level.cols * s;
  const fieldB = L.offY + level.rows * s;
  const room: Record<Side, number> = { left: L.offX, right: L.width - fieldR, top: L.offY, bottom: L.height - fieldB };
  const sides = [...entrySide(start, level.cols, level.rows), ...nearSides(start, level.cols, level.rows)].filter((side) => room[side] >= dsz + 12);
  // Plan item 391: the water side last, where the depot stands as a jetty warehouse on piles (a sea-side gate had no
  // building at all, only a bare sign and a floating count).
  return [...sides.filter((side) => side !== water), ...sides.filter((side) => side === water)];
}

/**
 * Plan item 391: a gate with no margin for a depot (an upright phone's l21 and l40, the field edge to edge) gets a small
 * one stood on the lane's mouth, its gate cell or the next, on no plot and inside the canvas (Layout px, canvas
 * origin). Its own sign names the gate there too, so the painted town sign is left off.
 */
export function mouthDepot(level: Level, path: Level["path"], L: Layout): { x: number; y: number; size: number; cell: number } | null {
  if (depotSides(level, path, L).length) return null;
  const s = L.cell;
  const size = Math.max(48, Math.round(s * 1.15));
  const lane = new Set<string>();
  for (const p of [level.path, level.path2]) {
    if (!p) continue;
    for (let k = 1; k < p.length; k++) {
      const [ac, ar] = p[k - 1] as unknown as [number, number];
      const [bc, br] = p[k] as unknown as [number, number];
      const n = Math.max(Math.abs(bc - ac), Math.abs(br - ar));
      for (let t = 0; t <= n; t++) lane.add(`${ac + Math.sign(bc - ac) * t},${ar + Math.sign(br - ar) * t}`);
    }
  }
  const onPlot = (x: number, y: number) => {
    for (let r = 0; r < level.rows; r++)
      for (let c = 0; c < level.cols; c++) {
        if (lane.has(`${c},${r}`)) continue;
        const cx = L.offX + c * s, cy = L.offY + r * s;
        // A sliver (its kerb) may lie over a plot's edge.
        if (Math.min(x + size, cx + s) - Math.max(x, cx) > 6 && Math.min(y + size, cy + s) - Math.max(y, cy) > 6) return true;
      }
    return false;
  };
  const [g0c, g0r] = path[0] as unknown as [number, number];
  const [g1c, g1r] = (path[1] ?? path[0]) as unknown as [number, number];
  // The gate's cell, then the next (further in, it stood mid-road among the queue: l40 at P).
  for (let k = 0; k < 2; k++) {
    const c = g0c + Math.sign(g1c - g0c) * Math.min(k, Math.abs(g1c - g0c));
    const r = g0r + Math.sign(g1r - g0r) * Math.min(k, Math.abs(g1r - g0r));
    // Plan item 432: 8 px inside the canvas edge (at 4 it read as squeezed against the phone's edge).
    const x = Math.max(8, Math.min(L.width - size - 8, L.offX + (c + 0.5) * s - size / 2));
    const y = Math.max(8, Math.min(L.height - size - 8, L.offY + (r + 0.5) * s - size / 2));
    if (!onPlot(x, y)) return { x, y, size, cell: k };
  }
  return null;
}

/** A box in canvas px. */
export interface Box2 { x: number; y: number; w: number; h: number }

/** Plan item 795: a 2D depot's place: its lot (the building's box) and the forecourt joining its door to the road. */
export interface DepotSpot {
  lane: number;
  x: number;
  y: number;
  size: number;
  side: Side;
  jetty: boolean;
  /** The forecourt/driveway from the building's foot to its lane's road (canvas px), or null if it stands on no road. */
  yard: Box2 | null;
}

/**
 * Plan item 795: the stretch of each lane's road outside the field (its lead-in from the canvas edge to the gate), as
 * boxes in canvas px: the depots stand beside these, never on them.
 */
export function marginRoads(level: Level, L: Layout): Array<Box2 & { lane: number; dx: number; dy: number }> {
  const out: Array<Box2 & { lane: number; dx: number; dy: number }> = [];
  const s = L.cell;
  const half = s * 0.5;
  [level.path, level.path2].forEach((path, lane) => {
    if (!path || path.length < 2) return;
    const [c, r] = path[0]!;
    const { dx, dy } = gateOut(level, path);
    const gx = L.offX + (c + 0.5) * s;
    const gy = L.offY + (r + 0.5) * s;
    // From the gate cell's outer edge to the canvas edge.
    if (dx < 0) out.push({ lane, dx, dy, x: 0, y: gy - half, w: Math.max(0, gx - s / 2), h: 2 * half });
    else if (dx > 0) out.push({ lane, dx, dy, x: gx + s / 2, y: gy - half, w: Math.max(0, L.width - gx - s / 2), h: 2 * half });
    else if (dy < 0) out.push({ lane, dx, dy, x: gx - half, y: 0, w: 2 * half, h: Math.max(0, gy - s / 2) });
    else if (dy > 0) out.push({ lane, dx, dy, x: gx - half, y: gy + s / 2, w: 2 * half, h: Math.max(0, L.height - gy - s / 2) });
  });
  return out;
}

const meets = (a: Box2, b: Box2, pad = 0): boolean =>
  a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

/**
 * Plan item 795 (was main.ts syncDepots, items 157/246/380/576): where each gate's 2D depot stands, in canvas px.
 * Only in a margin outside the field that holds the whole building, and now on its own lot beside the road rather
 * than across it: on the road's lead-in it tries above/left of the road first (the door faces down), then
 * below/right, and a forecourt joins its foot to the road. `sizes` are tried largest first.
 */
export function depotSpots(level: Level, L: Layout, sizes: readonly number[]): DepotSpot[] {
  const s = L.cell;
  const fieldL = L.offX, fieldT = L.offY;
  const fieldR = fieldL + level.cols * s, fieldB = fieldT + level.rows * s;
  const field: Box2 = { x: fieldL, y: fieldT, w: fieldR - fieldL, h: fieldB - fieldT };
  const roads = marginRoads(level, L);
  const spots: DepotSpot[] = [];
  const lanes = [level.path, level.path2].map((path, i) => ({ path, i })).filter((l) => !!l.path && l.path.length > 1);
  for (const { path, i } of lanes) for (const dsz of sizes) {
    if (spots.some((sp) => sp.lane === i)) break;
    const [gc, gr] = path![0]!;
    const gx = L.offX + (gc + 0.5) * s;
    const gy = L.offY + (gr + 0.5) * s;
    const half = s * 0.5;
    // The gap between the building and the road: the forecourt (at least 6 px, a fifth of the building at most).
    const gap = Math.max(6, Math.round(Math.min(dsz * 0.2, s * 0.3)));
    for (const side of depotSides(level, path!, L)) {
      const room = side === "left" ? fieldL : side === "right" ? L.width - fieldR : side === "top" ? fieldT : L.height - fieldB;
      if (room < dsz + 12) continue;
      const x = side === "left" ? fieldL - 8 - dsz : side === "right" ? fieldR + 8 : gx - dsz / 2;
      const y = side === "top" ? fieldT - 8 - dsz : side === "bottom" ? fieldB + 8 : gy - dsz / 2;
      const across = side === "left" || side === "right";
      const beside = across ? [gy - half - gap - dsz, gy + half + gap] : [gx - half - gap - dsz, gx + half + gap];
      // On the side its road comes in from it stands beside the road; on a near side (item 246) where it stood.
      const onEntry = entrySide([gc, gr], level.cols, level.rows).includes(side);
      const tries = onEntry ? [...beside, across ? y : x] : [across ? y : x, ...beside];
      // Plan item 954 line 6: on a near side, a lot flush to the canvas edge under (or beside) the road's own margin is
      // tried first, kept only if a forecourt joins it to the road (an upright phone's l34 lower depot stood on open
      // grass a cell under the lane it feeds: the lane comes in from the left through a margin too thin for it).
      const own = roads.find((r) => r.lane === i);
      const flush: number | null = onEntry || !own ? null
        : !across && own.dx !== 0 ? (own.dx < 0 ? 8 : L.width - dsz - 8)
        : across && own.dy !== 0 ? (own.dy < 0 ? 8 : L.height - dsz - 8)
        : null;
      if (flush !== null) tries.unshift(flush);
      for (const [k, t] of tries.entries()) {
        const needYard = flush !== null && k === 0;
        const bx = Math.max(8, Math.min(L.width - dsz - 8, across ? x : t));
        const by = Math.max(8, Math.min(L.height - dsz - 8, across ? t : y));
        const box: Box2 = { x: bx, y: by, w: dsz, h: dsz };
        if (meets(box, field)) continue;
        if (roads.some((rd) => meets(box, rd, 2))) continue;
        if (spots.some((sp) => meets(box, { x: sp.x, y: sp.y, w: sp.size, h: sp.size }, 4))) continue;
        // The forecourt: from its foot (or side) to its own lane's road, where that runs beside it.
        const rd = roads.find((r) => r.lane === i);
        let yard: Box2 | null = null;
        if (rd && rd.w > 0 && rd.h > 0) {
          const inset = dsz * 0.18;
          if (rd.dx !== 0 && bx < rd.x + rd.w && bx + dsz > rd.x) {
            // A road along the margin's width: the yard runs down (or up) from the building to it.
            // (Only over the road's own stretch of margin: a near-side depot's yard would cross the field.)
            const x0 = Math.max(bx + inset, rd.x), x1 = Math.min(bx + dsz - inset, rd.x + rd.w);
            if (x1 - x0 >= dsz * 0.3) {
              if (by + dsz <= rd.y) yard = { x: x0, y: by + dsz - 2, w: x1 - x0, h: rd.y - (by + dsz) + 4 };
              else if (by >= rd.y + rd.h) yard = { x: x0, y: rd.y + rd.h - 2, w: x1 - x0, h: by - (rd.y + rd.h) + 4 };
            }
          } else if (rd.dy !== 0 && by < rd.y + rd.h && by + dsz > rd.y) {
            // A road down the margin's height: a driveway from the building's foot across to it.
            const foot = Math.min(by + dsz * 0.78, rd.y + rd.h - dsz * 0.22);
            // (Only from the building's lower half, where its door is: over its roof it read as a strip on the sign.)
            if (foot < by + dsz * 0.5) yard = null;
            else if (bx + dsz <= rd.x) yard = { x: bx + dsz * 0.4, y: foot, w: rd.x - (bx + dsz * 0.4) + 4, h: dsz * 0.22 };
            else if (bx >= rd.x + rd.w) yard = { x: rd.x + rd.w - 4, y: foot, w: bx + dsz * 0.6 - (rd.x + rd.w) + 4, h: dsz * 0.22 };
          }
          // (No yard where the gap is too wide to read as one lot: more than the building's own size.)
          if (yard && (Math.max(yard.w, yard.h) > dsz * 1.6 || meets(yard, field))) yard = null;
        }
        if (needYard && !yard) continue;
        spots.push({ lane: i, x: bx, y: by, size: dsz, side, jetty: isJettySide(level, side), yard });
        break;
      }
      if (spots.some((sp) => sp.lane === i)) break;
    }
  }
  return spots;
}

/** Plan item 391: whether a depot on this side stands over the act's water (a jetty warehouse on piles). */
export function isJettySide(level: Level, side: Side): boolean {
  return themeFor(level).water?.side === side;
}

function paintOneGate(ctx: CanvasRenderingContext2D, level: Level, path: Level["path"], L: Layout): void {
  // Where they come from: a glossy depot sign just off the field.
  const s = L.cell;
  const [c, r] = path[0]!;
  const { dx, dy } = gateOut(level, path);
  const x = L.offX + (c + 0.5 + dx * 0.95) * s;
  const y = L.offY + (r + 0.5 + dy * 0.95) * s;
  if (x < -s || y < -s || x > L.width + s || y > L.height + s) return;
  const lw = Math.max(1.5, s * 0.03);
  // Posts either side of the lane, a barrier and a sign.
  const px = dy !== 0 ? s * 0.48 : 0;
  const py = dx !== 0 ? s * 0.48 : 0;
  ctx.lineWidth = lw;
  ctx.strokeStyle = INK;
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = "#cfd6dc";
    ctx.beginPath();
    ctx.roundRect(x + sgn * px - s * 0.05, y + sgn * py - s * 0.32, s * 0.1, s * 0.36, s * 0.02);
    ctx.fill();
    ctx.stroke();
  }
  // Plan item 380: a gate with a depot beside it is named by the depot's sign alone.
  if (depotSides(level, path, L).length || mouthDepot(level, path, L)) return;
  const { label, fs, sx, sy, sw, sh } = gateSignRect(level, path, L, ctx);
  ctx.font = `700 ${fs}px 'Hedgerow UI', system-ui, sans-serif`;
  ctx.fillStyle = "#1f8a8a";
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, s * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#f4fbfb";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, sx + sw / 2, sy + sh / 2 + fs * 0.05);
}

/**
 * Plan item 202: the act's own margins. Returns the margin rects it painted (decor keeps out of them), or null when
 * the act has no set yet. The land is the dry sides (and the bands above and below the field on a tall screen),
 * never the sea side; pieces keep clear of the lanes, and the placement is recorded for `margin2d()`.
 */
function paintMargins(ctx: CanvasRenderingContext2D, level: Level, L: Layout, theme: Theme): Rect[] | null {
  const act = Math.min(THEMES.length - 1, Math.floor((level.id - 1) / 10));
  const set = MARGIN_SETS[act];
  if (!set) {
    recordMargin({ act, set: "patchwork", pieces: [] });
    return null;
  }
  const s = L.cell;
  const gap = s * 0.9;
  const x0 = L.offX - gap;
  const x1 = L.offX + level.cols * s + gap;
  const y0 = L.offY - gap;
  const y1 = L.offY + level.rows * s + gap;
  const side = theme.water?.side;
  const rects: Rect[] = [];
  if (side !== "left" && x0 > s * 1.4) rects.push({ x: 0, y: 0, w: x0, h: L.height });
  if (side !== "right" && L.width - x1 > s * 1.4) rects.push({ x: x1, y: 0, w: L.width - x1, h: L.height });
  const bx0 = side === "left" ? Math.max(0, x0) : 0;
  const bx1 = side === "right" ? Math.min(L.width, x1) : L.width;
  if (side !== "top" && y0 > s * 1.4) rects.push({ x: bx0, y: 0, w: bx1 - bx0, h: y0 });
  if (side !== "bottom" && L.height - y1 > s * 1.4) rects.push({ x: bx0, y: y1, w: bx1 - bx0, h: L.height - y1 });
  const rand = seeded(level.id * 7727 + 11);
  for (const r of rects) paintGround(ctx, set.ground, r, s, rand);
  // The lanes run in from the edges: nothing stands on them.
  const keepOut: Rect[] = [];
  for (const lane of [lanePoints(level, L), ...(level.path2 ? [lanePoints(level, L, true)] : [])]) {
    // The depot and its queue stand at the lane's way in: a wide berth there.
    const fx1 = L.offX + level.cols * s;
    const fy1 = L.offY + level.rows * s;
    const entry = lane.find(([x, y]) => x >= L.offX - 1 && x <= fx1 + 1 && y >= L.offY - 1 && y <= fy1 + 1) ?? lane[0]!;
    keepOut.push({ x: entry[0] - s * 2.6, y: entry[1] - s * 2.6, w: s * 5.2, h: s * 5.2 });
    for (let i = 1; i < lane.length; i++) {
      const [ax, ay] = lane[i - 1]!;
      const [bx, by] = lane[i]!;
      keepOut.push({ x: Math.min(ax, bx) - s * 0.6, y: Math.min(ay, by) - s * 0.6, w: Math.abs(bx - ax) + s * 1.2, h: Math.abs(by - ay) + s * 1.2 });
    }
  }
  // A boardwalk down each side margin wide enough for it, toward its outer edge (the wider strip by the hedge
  // keeps room for the salt pans).
  if (set.boardwalk)
    for (const r of rects) {
      if (r.h < L.height * 0.9 || r.w < s * 2) continue;
      const w = s * 0.42;
      const out = r.x === 0 ? 0.28 : 0.72;
      const bw = { x: r.x + r.w * out - w / 2, y: r.y, w, h: r.h };
      paintBoardwalk(ctx, bw, s);
      keepOut.push(bw);
    }
  // Plan item 388: pieces stand clear of the board's frame (a beach hut was cut by it at the screen's edge).
  const rim = s * 0.45;
  const inset = rects.map((r) => {
    const x0 = r.x <= 0.5 ? rim : r.x;
    const y0 = r.y <= 0.5 ? rim : r.y;
    const x1 = r.x + r.w >= L.width - 0.5 ? L.width - rim : r.x + r.w;
    const y1 = r.y + r.h >= L.height - 0.5 ? L.height - rim : r.y + r.h;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  });
  const pieces = placeMargin(set, inset, s, level.id * 131 + 7, keepOut);
  // The water margin's own pieces (punts on the river), wholly on the water.
  if (set.water && side) {
    // Plan item 388: clear of the board's frame too (punts were cut by it at the screen's edge).
    const wx0 = side === "left" ? rim : side === "right" ? x1 + s * 0.3 : rim;
    const wx1 = side === "left" ? x0 - s * 0.3 : L.width - rim;
    const wy0 = side === "top" ? rim : side === "bottom" ? y1 + s * 0.3 : rim;
    const wy1 = side === "top" ? y0 - s * 0.3 : L.height - rim;
    const wr = { x: wx0, y: wy0, w: wx1 - wx0, h: wy1 - wy0 };
    if (wr.w > s * 1.3 && wr.h > s * 1.3) pieces.push(...placeMargin(set, [wr], s, level.id * 977 + 5, keepOut, set.water));
  }
  withLooks(pieces, level.id * 313 + 3);
  for (const p of [...pieces].sort((a, b) => a.y - b.y)) paintMarginPiece(ctx, p, s, rand);
  recordMargin({ act, set: set.name, pieces });
  return rects;
}

/** Plan item 388: built and standing margin pieces cast the field's shadow (down and right, away from the light). */
const CASTS = new Set<string>(["hut", "post", "mill", "tor", "cairn", "logpile", "kiln", "nets", "pots", "barrier", "digger", "marquee", "hustings", "crane", "cabin", "cart", "cars", "deer", "flock"]);

function paintMarginPiece(ctx: CanvasRenderingContext2D, p: Placed, s: number, rand: () => number): void {
  if (CASTS.has(p.kind)) {
    const foot = p.y + p.h / 2;
    const g = ctx.createRadialGradient(p.x + p.w * 0.14, foot, 0, p.x + p.w * 0.14, foot, p.w * 0.62);
    g.addColorStop(0, "rgba(20,32,12,0.42)");
    g.addColorStop(1, "rgba(20,32,12,0)");
    ctx.save();
    ctx.fillStyle = g;
    ctx.translate(p.x + p.w * 0.14, foot);
    ctx.scale(1, 0.3);
    ctx.translate(-(p.x + p.w * 0.14), -foot);
    ctx.fillRect(p.x - p.w, foot - p.w, p.w * 2.4, p.w * 2);
    ctx.restore();
  }
  varied(ctx, p.x, p.y + p.h / 2, p.look ?? pieceLook(p.kind, rand), Math.max(p.w, p.h, s), (c) => {
    // Plan item 224: a billboard's piece is its panel's width (about 2.3 of its scale), its foot at the piece's base.
    if (p.kind === "billboard") drawDecor(c, "billboard", p.x, p.y + p.h / 2, p.w / 2.3, rand);
    else if (DECOR_PIECES.has(p.kind)) drawDecor(c, p.kind as Decor, p.x, p.y + p.h / 2, Math.min(p.w, p.h * 1.2), rand);
    else paintPiece(c, p, s, rand);
  });
}

/** A scratch canvas each tinted piece is drawn into before its one filtered blit (see `varied`). */
let pieceScratch: HTMLCanvasElement | null = null;
const STATE = ["fillStyle", "strokeStyle", "lineWidth", "lineCap", "lineJoin", "globalAlpha", "font", "textAlign", "textBaseline"] as const;

/**
 * Plan item 388: draws a piece with its look (flip, lean, tint) about its foot (x, footY). `reach` is the piece's
 * size: it stands within 3 of it either side, 4 above its foot and 1.5 below.
 *
 * The tint is a canvas filter. Set on the field's context, every fill and stroke of the piece was filtered on its
 * own, and a software canvas runs each through a layer the size of the whole field: with item 641's full-width
 * stage the bake took 3.3 s at 1440x900 (2D, headless), blocking the departure from the map. So a tinted piece is
 * drawn untinted into a scratch canvas its own size and laid on the field in one filtered draw.
 */
function varied(ctx: CanvasRenderingContext2D, x: number, footY: number, look: Look, reach: number, draw: (c: CanvasRenderingContext2D) => void): void {
  const { flip, lean, light, sat } = look;
  ctx.save();
  ctx.translate(x, footY);
  if (lean) ctx.rotate(lean);
  if (flip < 0) ctx.scale(-1, 1);
  ctx.translate(-x, -footY);
  const tinted = "filter" in ctx && (Math.abs(light - 1) > 0.004 || Math.abs(sat - 1) > 0.004);
  const sc = tinted && typeof document !== "undefined" ? (pieceScratch ??= document.createElement("canvas")) : null;
  const m = ctx.getTransform();
  const r = Math.max(reach, 8);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [px, py] of [[x - r * 3, footY - r * 4], [x + r * 3, footY - r * 4], [x - r * 3, footY + r * 1.5], [x + r * 3, footY + r * 1.5]] as const) {
    const q = m.transformPoint({ x: px, y: py });
    x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
  }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
  x1 = Math.min(ctx.canvas.width, Math.ceil(x1)); y1 = Math.min(ctx.canvas.height, Math.ceil(y1));
  const sctx = sc && x1 > x0 && y1 > y0 ? sc.getContext("2d") : null;
  if (!sc || !sctx) {
    // Untinted, or nowhere on the canvas: drawn as it is (the piece still takes its random draws).
    if (tinted) ctx.filter = `brightness(${light.toFixed(2)}) saturate(${sat.toFixed(2)})`;
    draw(ctx);
    ctx.restore();
    return;
  }
  const w = x1 - x0, h = y1 - y0;
  if (sc.width < w || sc.height < h) {
    sc.width = Math.max(sc.width, w);
    sc.height = Math.max(sc.height, h);
  }
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, w, h);
  for (const k of STATE) (sctx as unknown as Record<string, unknown>)[k] = ctx[k];
  sctx.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0);
  draw(sctx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.filter = `brightness(${light.toFixed(2)}) saturate(${sat.toFixed(2)})`;
  ctx.drawImage(sc, 0, 0, w, h, x0, y0, w, h);
  ctx.restore();
}

/**
 * Plan item 120: a wide side margin (a tall level on a wide screen) shows the countryside going on past the
 * field: a patchwork of neighbours' fields, wheat, pasture and plough, each edged by a hedge. Muted so the
 * field still leads; the sea side is left to the water. Its own seed, so the decor after it is unchanged.
 */
function paintHinterland(ctx: CanvasRenderingContext2D, level: Level, L: Layout, theme: Theme): void {
  const s = L.cell;
  const rand = rng(level.id * 104729 + 3);
  const gap = s * 1.1;
  const x0 = L.offX - gap;
  const x1 = L.offX + level.cols * s + gap;
  const sides: Array<[number, number]> = [];
  if (theme.water?.side !== "left" && x0 > s * 2.2) sides.push([0, x0]);
  if (theme.water?.side !== "right" && L.width - x1 > s * 2.2) sides.push([x1, L.width]);
  const fills = ["rgba(236,204,110,0.55)", "rgba(150,186,86,0.45)", "rgba(176,128,82,0.42)", "rgba(214,222,132,0.48)"];
  for (const [a, b] of sides) {
    const cols = b - a > s * 5 ? 2 : 1;
    const cw = (b - a) / cols;
    for (let c = 0; c < cols; c++) {
      let y = -s * 0.3;
      while (y < L.height) {
        const h = s * (2 + rand() * 2.5);
        const px = a + c * cw + s * 0.18;
        const pw = cw - s * 0.36;
        const ph = Math.min(h, L.height + s - y) - s * 0.36;
        const py = y + s * 0.18;
        const kind = Math.floor(rand() * fills.length);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, s * 0.25);
        ctx.fillStyle = fills[kind]!;
        ctx.fill();
        ctx.clip();
        // Furrows or rows, at the field's own slant.
        const ang = (rand() - 0.5) * 0.6 + (kind % 2 ? Math.PI / 2 : 0);
        ctx.translate(px + pw / 2, py + ph / 2);
        ctx.rotate(ang);
        ctx.strokeStyle = kind === 2 ? "rgba(110,70,40,0.22)" : "rgba(255,250,220,0.22)";
        ctx.lineWidth = Math.max(1, s * 0.035);
        const R = Math.hypot(pw, ph);
        for (let k = -R; k < R; k += s * 0.22) {
          ctx.beginPath();
          ctx.moveTo(-R, k);
          ctx.lineTo(R, k);
          ctx.stroke();
        }
        ctx.restore();
        // The hedge round it: a dark line with a bumped top.
        ctx.strokeStyle = theme.blade;
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = Math.max(2, s * 0.11);
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, s * 0.25);
        ctx.stroke();
        ctx.fillStyle = theme.blade;
        for (let t = px + s * 0.2; t < px + pw - s * 0.1; t += s * 0.22) {
          ctx.beginPath();
          ctx.arc(t, py, s * (0.08 + rand() * 0.05), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        y += h;
      }
    }
  }
}

/**
 * Plan item 982: the scatter's standalone props (a pool, a hut, a billboard, a stall): no two of a kind within the act
 * margins' SAME_GAP, as `placeMargin` holds its own pieces (l27 D drew four identical pools down one margin). Trees,
 * bushes, reeds, rocks and sheep are the land's texture and may stand in groups.
 */
const SOLO_DECOR: ReadonlySet<Decor> = new Set<Decor>(["pool", "hut", "billboard", "tower", "stall", "deadtree", "boat"]);

/** Plan item 982: what the last painted 2D field scattered past its edges (`window.hedgerow.decor2d()`). */
export let lastDecor: Array<{ kind: Decor; x: number; y: number }> = [];

function paintDecor(
  ctx: CanvasRenderingContext2D,
  level: Level,
  L: Layout,
  theme: Theme,
  rand: () => number,
  /** Plan item 202: the act's own margins, which the generic scatter keeps out of. */
  margins: Rect[] = [],
): void {
  const s = L.cell;
  const gx0 = L.offX - s * 0.25;
  const gy0 = L.offY - s * 0.25;
  const gx1 = L.offX + level.cols * s + s * 0.25;
  const gy1 = L.offY + level.rows * s + s * 0.25;
  const lanes = [lanePoints(level, L), ...(level.path2 ? [lanePoints(level, L, true)] : [])];
  const nearLane = (x: number, y: number) => {
    for (const lane of lanes)
    for (let i = 1; i < lane.length; i++) {
      const [ax, ay] = lane[i - 1]!;
      const [bx, by] = lane[i]!;
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2));
      if (Math.hypot(x - (ax + (bx - ax) * t), y - (ay + (by - ay) * t)) < s * 0.75) return true;
    }
    return false;
  };
  // Plan item 390: a painted gate sign (a gate with no depot) keeps its patch of margin clear: a moored sailboat sat
  // under level 21's HOLLOWELL sign.
  ctx.save();
  const signs = (level.path2 ? [level.path, level.path2] : [level.path])
    .filter((pth) => !depotSides(level, pth, L).length && !mouthDepot(level, pth, L))
    .map((pth) => gateSignRect(level, pth, L, ctx));
  ctx.restore();
  const onSign = (x: number, y: number) =>
    signs.some((g) => x > g.sx - s * 0.5 && x < g.sx + g.sw + s * 0.5 && y > g.sy - s * 0.3 && y < g.sy + g.sh + s * 0.9);
  const water = theme.water;
  const inWater = (x: number, y: number) => {
    if (!water) return false;
    if (water.side === "left") return x < gx0 - s * 0.2;
    if (water.side === "right") return x > gx1 + s * 0.2;
    if (water.side === "top") return y < gy0 - s * 0.2;
    return y > gy1 + s * 0.2;
  };
  // Plan item 388: how far out from the shore a spot is (the water's edge sits half a cell off the field).
  const depth = (x: number, y: number) => {
    if (!water) return 0;
    if (water.side === "left") return gx0 - s * 0.5 - x;
    if (water.side === "right") return x - gx1 - s * 0.5;
    if (water.side === "top") return gy0 - s * 0.5 - y;
    return y - gy1 - s * 0.5;
  };
  const outside = (L.width * L.height - (gx1 - gx0) * (gy1 - gy0)) / (s * s);
  // Plan item 202: the act's margins carry their own pieces, so the scatter's count leaves them out.
  const own = margins.reduce((a, r) => a + (r.w * r.h) / (s * s), 0);
  const count = Math.max(0, Math.round((outside - own) * 0.75));
  const weights = theme.decor;
  const totalW = weights.reduce((a, [, w]) => a + w, 0);
  const items: Array<{ kind: Decor; x: number; y: number; k: number }> = [];
  let guard = 0;
  while (items.length < count && guard++ < count * 30) {
    const x = rand() * L.width;
    const y = rand() * (L.height + s * 0.4);
    if (x > gx0 && x < gx1 && y > gy0 && y < gy1) continue;
    if (nearLane(x, y) || onSign(x, y)) continue;
    const inMargin = margins.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    let pick = rand() * totalW;
    let kind: Decor = weights[0]![0];
    for (const [d, w] of weights) {
      pick -= w;
      if (pick <= 0) {
        kind = d;
        break;
      }
    }
    if (inWater(x, y) && kind !== "boat" && kind !== "reeds") continue;
    if (!inWater(x, y) && kind === "boat" && water) continue;
    // Plan item 388: reeds root in the shallows along the shore, not out in open water; boats ride clear of them.
    if (kind === "reeds" && inWater(x, y) && (depth(x, y) > s * 1.5 || (water?.shelf && depth(x, y) < s * 0.62))) continue;
    // Plan item 388: nothing of the land (ponds, bushes) stands on the beach.
    if (water?.shelf && kind !== "boat" && kind !== "reeds" && depth(x, y) > -s * 0.45) continue;
    if (kind === "boat" && (depth(x, y) < s * 1.1 || x < s * 0.8 || x > L.width - s * 0.8 || y < s * 0.9)) continue;
    // Plan item 224: a billboard is a wide panel standing above its foot: the whole panel keeps off the field.
    if (kind === "billboard") {
      const half = Math.max(s * 1.15, 80);
      const tall = Math.max(s * 1.4, 64);
      if (x + half > gx0 && x - half < gx1 && y > gy0 && y - tall < gy1) continue;
    }
    // Plan item 224: a billboard is a wide panel, so it keeps a wider berth.
    const berth = (k: Decor) => (k === "billboard" ? s * 1.2 : s * 0.55);
    // Plan item 326: reeds grow in beds. Two reeds may stand closer, and a reed out in the water mostly takes root near
    // another, so the water between beds stays open (an even spacing laid them on a visible grid).
    const reedPair = (k: Decor) => kind === "reeds" && k === "reeds";
    if (items.some((it) => Math.hypot(it.x - x, it.y - y) < (reedPair(it.kind) ? s * 0.3 : Math.max(berth(kind), berth(it.kind))))) continue;
    if (kind === "reeds" && inWater(x, y) && rand() < 0.75 && !items.some((it) => it.kind === "reeds" && Math.hypot(it.x - x, it.y - y) < s * 0.8)) continue;
    if (inMargin) continue;
    if (SOLO_DECOR.has(kind) && items.some((it) => it.kind === kind && Math.hypot(it.x - x, it.y - y) < SAME_GAP)) continue;
    items.push({ kind, x, y, k: 0.75 + rand() * 0.5 });
  }
  items.sort((a, b) => a.y - b.y);
  lastDecor = items.map(({ kind, x, y }) => ({ kind, x, y }));
  for (const it of items) {
    // Plan item 388: a boat at anchor sits in its own shadow on the water.
    if (it.kind === "boat" && inWater(it.x, it.y)) {
      ctx.fillStyle = "rgba(12,40,58,0.24)";
      ctx.beginPath();
      ctx.ellipse(it.x + s * it.k * 0.06, it.y + s * it.k * 0.04, s * it.k * 0.42, s * it.k * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    varied(ctx, it.x, it.y, pieceLook(it.kind, rand), s * it.k, (c) => drawDecor(c, it.kind, it.x, it.y, s * it.k, rand));
  }
}

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = "rgba(20,30,10,0.22)";
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Plan item 224: on a level you've won, Bea has been at one of Hollowell's adverts with her crayons: the slogan
 * struck out in green wax, a sun in the corner and a flower drawn over the face. The next billboard drawn gets it
 * (paintBackground arms it for a won level; the 3D field arms it for its first board).
 */
let crayonNext = false;
/** Plan item 440: the act's sun-away direction while the field paints (furrow relief follows it). */
let bedSun: { x: number; y: number } = { x: 0.6, y: 0.8 };
/** The panel Bea last drew on (tests), cleared when a field is painted without one. */
export let lastCrayon: { x: number; y: number; w: number; h: number } | null = null;
export function crayonNextBillboard(on: boolean): void {
  crayonNext = on;
}
/** Which levels count as won (main.ts sets it from the save). */
let wonLevel: (id: number) => boolean = () => false;
export function setWonLevels(fn: (id: number) => boolean): void {
  wonLevel = fn;
}
export function isWonLevel(id: number): boolean {
  return wonLevel(id);
}
function beaCrayon(ctx: CanvasRenderingContext2D, left: number, top: number, pw: number, ph: number, fs: number): void {
  lastCrayon = { x: left, y: top, w: pw, h: ph };
  let seed = Math.floor(left * 13 + top * 7) | 1;
  const j = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647 - 0.5) * fs * 0.18;
  };
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // wax: each stroke twice, the second thinner and a touch off, so it reads as crayon, not a vector line
  const wax = (colour: string, w: number, pts: Array<[number, number]>) => {
    for (const [k, a] of [[1, 0.9], [0.55, 0.75]] as const) {
      ctx.strokeStyle = colour;
      ctx.globalAlpha = a;
      ctx.lineWidth = w * k;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + j(), y + j()) : ctx.moveTo(x + j(), y + j())));
      ctx.stroke();
    }
  };
  const w = Math.max(2, fs * 0.22);
  const tx = left + fs * 0.55 + fs * 2.3;
  const tr = left + pw - fs * 0.3;
  // the slogan struck through, back and forth
  wax("#5fbf3a", w, [[tx - fs * 0.1, top + ph * 0.28], [tr, top + ph * 0.36], [tx, top + ph * 0.5], [tr + fs * 0.1, top + ph * 0.6]]);
  // a flower over the face: five petals and a middle
  const fx = left + fs * 0.35 + fs * 1.15;
  const fy = top + ph * 0.46;
  const pr = fs * 0.42;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    const cx = fx + Math.cos(a) * pr;
    const cy = fy + Math.sin(a) * pr;
    wax("#ff6fa8", w * 0.9, [[cx - pr * 0.35, cy], [cx, cy - pr * 0.35], [cx + pr * 0.35, cy], [cx, cy + pr * 0.35], [cx - pr * 0.35, cy]]);
  }
  wax("#ffd23a", w, [[fx - pr * 0.2, fy], [fx + pr * 0.2, fy + pr * 0.05]]);
  wax("#5fbf3a", w * 0.8, [[fx, fy + pr * 1.2], [fx + pr * 0.1, top + ph + fs * 0.2]]);
  // a sun peeping over the panel's top corner
  const sx = left + pw - fs * 0.2;
  const sy = top + fs * 0.1;
  wax("#ffb21a", w, Array.from({ length: 10 }, (_, k): [number, number] => [sx + Math.cos((k / 9) * Math.PI * 2) * fs * 0.33, sy + Math.sin((k / 9) * Math.PI * 2) * fs * 0.33]));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    wax("#ffb21a", w * 0.7, [[sx + Math.cos(a) * fs * 0.55, sy + Math.sin(a) * fs * 0.55], [sx + Math.cos(a) * fs * 0.85, sy + Math.sin(a) * fs * 0.85]]);
  }
  ctx.restore();
}

export function drawDecor(
  ctx: CanvasRenderingContext2D,
  kind: Decor,
  x: number,
  y: number,
  s: number,
  rand: () => number,
): void {
  const lw = Math.max(1.2, s * 0.03);
  ctx.lineWidth = lw;
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  switch (kind) {
    case "oak": {
      shadow(ctx, x + s * 0.08, y, s * 0.42, s * 0.14);
      ctx.fillStyle = "#7a5634";
      ctx.beginPath();
      ctx.roundRect(x - s * 0.06, y - s * 0.35, s * 0.12, s * 0.35, s * 0.03);
      ctx.fill();
      ctx.stroke();
      const greens = ["#4f7f37", "#5e8f41", "#6ea04c"];
      const blobs: Array<[number, number, number]> = [
        [-0.2, -0.55, 0.24],
        [0.2, -0.55, 0.24],
        [0, -0.75, 0.28],
        [-0.05, -0.5, 0.26],
      ];
      for (const [bx, by, br] of blobs) {
        ctx.fillStyle = greens[Math.floor(rand() * 3)]!;
        ctx.beginPath();
        ctx.arc(x + bx * s, y + by * s, br * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,255,220,0.18)";
      ctx.beginPath();
      ctx.arc(x - s * 0.08, y - s * 0.82, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "willow": {
      shadow(ctx, x, y, s * 0.42, s * 0.13);
      ctx.fillStyle = "#7a5634";
      ctx.fillRect(x - s * 0.05, y - s * 0.4, s * 0.1, s * 0.4);
      ctx.strokeRect(x - s * 0.05, y - s * 0.4, s * 0.1, s * 0.4);
      ctx.fillStyle = "#86a94a";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.42, y - s * 0.1);
      ctx.quadraticCurveTo(x - s * 0.45, y - s * 0.85, x, y - s * 0.85);
      ctx.quadraticCurveTo(x + s * 0.45, y - s * 0.85, x + s * 0.42, y - s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#6a8c38";
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * s * 0.1, y - s * 0.6);
        ctx.lineTo(x + i * s * 0.11, y - s * 0.15);
        ctx.stroke();
      }
      break;
    }
    case "pine": {
      shadow(ctx, x, y, s * 0.3, s * 0.1);
      ctx.fillStyle = "#6b4a2b";
      ctx.fillRect(x - s * 0.04, y - s * 0.2, s * 0.08, s * 0.2);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i % 2 ? "#3f6a3a" : "#467548";
        ctx.beginPath();
        const top = y - s * (0.95 - i * 0.22);
        const w = s * (0.18 + i * 0.08);
        ctx.moveTo(x, top);
        ctx.lineTo(x + w, top + s * 0.38);
        ctx.lineTo(x - w, top + s * 0.38);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case "deadtree": {
      ctx.strokeStyle = "#5b4636";
      ctx.lineWidth = s * 0.07;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - s * 0.6);
      ctx.lineTo(x - s * 0.2, y - s * 0.85);
      ctx.moveTo(x, y - s * 0.45);
      ctx.lineTo(x + s * 0.22, y - s * 0.7);
      ctx.stroke();
      break;
    }
    case "bush": {
      shadow(ctx, x, y, s * 0.3, s * 0.09);
      ctx.fillStyle = "#5c8a3e";
      for (const [bx, br] of [
        [-0.14, 0.16],
        [0.12, 0.17],
        [0, 0.2],
      ] as const) {
        ctx.beginPath();
        ctx.arc(x + bx * s, y - s * 0.14, br * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "#f2c94c";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x + (rand() - 0.5) * s * 0.3, y - s * (0.1 + rand() * 0.2), s * 0.025, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "rock": {
      shadow(ctx, x, y, s * 0.22, s * 0.07);
      ctx.fillStyle = "#a9a296";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.2, y);
      ctx.lineTo(x - s * 0.14, y - s * 0.16);
      ctx.lineTo(x + s * 0.02, y - s * 0.22);
      ctx.lineTo(x + s * 0.18, y - s * 0.1);
      ctx.lineTo(x + s * 0.2, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.12, y - s * 0.14);
      ctx.lineTo(x + s * 0.02, y - s * 0.19);
      ctx.lineTo(x - s * 0.02, y - s * 0.1);
      ctx.fill();
      break;
    }
    case "sheep": {
      shadow(ctx, x, y, s * 0.2, s * 0.06);
      ctx.fillStyle = "#3a302a";
      ctx.fillRect(x - s * 0.1, y - s * 0.1, s * 0.03, s * 0.1);
      ctx.fillRect(x + s * 0.07, y - s * 0.1, s * 0.03, s * 0.1);
      ctx.fillStyle = "#f7f3ea";
      for (const [bx, by] of [
        [-0.08, -0.16],
        [0.06, -0.17],
        [0, -0.22],
        [-0.02, -0.12],
      ] as const) {
        ctx.beginPath();
        ctx.arc(x + bx * s, y + by * s, s * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(x - s * 0.01, y - s * 0.17, s * 0.17, s * 0.1, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#3a302a";
      ctx.beginPath();
      ctx.ellipse(x + s * 0.16, y - s * 0.2, s * 0.05, s * 0.06, 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "reeds": {
      ctx.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        const ox = (i - 2.5) * s * 0.05;
        ctx.strokeStyle = "#6b7f3a";
        ctx.lineWidth = Math.max(1, s * 0.025);
        ctx.beginPath();
        ctx.moveTo(x + ox, y);
        ctx.quadraticCurveTo(x + ox + s * 0.04, y - s * 0.3, x + ox + (i % 2 ? 0.06 : -0.04) * s, y - s * (0.45 + (i % 3) * 0.06));
        ctx.stroke();
        if (i % 2 === 0) {
          ctx.fillStyle = "#7a5634";
          ctx.beginPath();
          ctx.ellipse(x + ox - s * 0.02, y - s * (0.42 + (i % 3) * 0.06), s * 0.025, s * 0.07, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "pool": {
      ctx.fillStyle = "#7fb3c4";
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.05, s * 0.36, s * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.beginPath();
      ctx.ellipse(x - s * 0.08, y - s * 0.09, s * 0.12, s * 0.04, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#6ea04c";
      ctx.beginPath();
      ctx.arc(x + s * 0.15, y - s * 0.04, s * 0.05, 0.4, Math.PI * 2);
      ctx.lineTo(x + s * 0.15, y - s * 0.04);
      ctx.fill();
      break;
    }
    case "heather": {
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i % 2 ? "#9c6fb2" : "#b583c6";
        ctx.beginPath();
        ctx.arc(x + (rand() - 0.5) * s * 0.4, y - s * (0.04 + rand() * 0.1), s * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "hut": {
      shadow(ctx, x, y, s * 0.28, s * 0.07);
      const cols = ["#e46a5a", "#5b8fd1", "#f2c94c", "#7fbf9a"];
      ctx.fillStyle = cols[Math.floor(rand() * cols.length)]!;
      ctx.beginPath();
      ctx.rect(x - s * 0.2, y - s * 0.4, s * 0.4, s * 0.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f6f1e4";
      for (let i = 0; i < 4; i++) ctx.fillRect(x - s * 0.2 + i * s * 0.1, y - s * 0.4, s * 0.05, s * 0.4);
      ctx.fillStyle = "#6b4a2b";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.26, y - s * 0.4);
      ctx.lineTo(x, y - s * 0.6);
      ctx.lineTo(x + s * 0.26, y - s * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "boat": {
      // Plan item 370: a wake trails from the stern and the hull sits in a soft darker patch of water.
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = "#1f4a5a";
      ctx.beginPath();
      ctx.ellipse(x - s * 0.02, y + s * 0.01, s * 0.32, s * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = "#eef7f6";
      ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.24, y - s * 0.02);
      ctx.quadraticCurveTo(x - s * 0.5, y - s * 0.08, x - s * 0.8, y - s * 0.16);
      ctx.moveTo(x - s * 0.24, y + s * 0.02);
      ctx.quadraticCurveTo(x - s * 0.5, y + s * 0.06, x - s * 0.8, y + s * 0.12);
      ctx.globalAlpha = 0.4;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#c4433a";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.3, y - s * 0.12);
      ctx.lineTo(x + s * 0.3, y - s * 0.12);
      ctx.lineTo(x + s * 0.2, y);
      ctx.lineTo(x - s * 0.22, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(x, y - s * 0.12);
      ctx.lineTo(x, y - s * 0.6);
      ctx.stroke();
      ctx.fillStyle = "#f6f1e4";
      ctx.beginPath();
      ctx.moveTo(x + s * 0.02, y - s * 0.58);
      ctx.lineTo(x + s * 0.24, y - s * 0.18);
      ctx.lineTo(x + s * 0.02, y - s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "cone": {
      ctx.fillStyle = "#f08a3c";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.1, y);
      ctx.lineTo(x, y - s * 0.28);
      ctx.lineTo(x + s * 0.1, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.fillRect(x - s * 0.055, y - s * 0.13, s * 0.11, s * 0.04);
      break;
    }
    case "billboard": {
      // Plan item 224: Hollowell's adverts: a glossy slate panel on two posts, an orange brand stripe, a face (Pell's
      // grin, a crate of 0.99 farm kit, a QR code or the ballot tick) and a slogan in bold at 12 px or more.
      const ads = [
        { face: "pell", lines: ["VOTE", "PELL"] },
        { face: "crate", lines: ["KIT", "0.99"] },
        { face: "qr", lines: ["SCAN", "& SAVE"] },
        { face: "tick", lines: ["FRESHER", "THAN FRESH™"] },
      ] as const;
      const ad = ads[Math.floor(rand() * ads.length)]!;
      const fs = Math.max(12, Math.round(s * 0.2));
      ctx.font = `800 ${fs}px 'Hedgerow UI', system-ui, sans-serif`;
      const tw = Math.max(...ad.lines.map((l) => ctx.measureText(l).width));
      const fw = fs * 2.3;
      const pw = fw + tw + fs * 1.1;
      const ph = fs * 2.9;
      const top = y - s * 0.42 - ph;
      const left = x - pw / 2;
      shadow(ctx, x, y, pw * 0.45, s * 0.07);
      ctx.fillStyle = "#5d6168";
      ctx.fillRect(left + pw * 0.18, top + ph, s * 0.05, y - top - ph);
      ctx.fillRect(left + pw * 0.78, top + ph, s * 0.05, y - top - ph);
      ctx.fillStyle = "#1e2b34";
      ctx.beginPath();
      ctx.roundRect(left, top, pw, ph, fs * 0.25);
      ctx.fill();
      ctx.stroke();
      // the brand stripe and the gloss
      ctx.fillStyle = "#ff7a1a";
      ctx.fillRect(left + fs * 0.15, top + ph - fs * 0.42, pw - fs * 0.3, fs * 0.22);
      const gl = ctx.createLinearGradient(left, top, left, top + ph * 0.5);
      gl.addColorStop(0, "rgba(255,255,255,0.22)");
      gl.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gl;
      ctx.beginPath();
      ctx.roundRect(left + 2, top + 2, pw - 4, ph * 0.45, fs * 0.2);
      ctx.fill();
      // the face
      const fx = left + fs * 0.35 + fw / 2;
      const fy = top + ph * 0.44;
      const r = fs * 0.95;
      if (ad.face === "pell") {
        ctx.fillStyle = "#f0c9a0";
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#2b2320";
        ctx.beginPath();
        ctx.ellipse(fx - r * 0.1, fy - r * 0.62, r * 0.95, r * 0.45, -0.2, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(fx - r * 0.42, fy - r * 0.18, r * 0.2, r * 0.12);
        ctx.fillRect(fx + r * 0.22, fy - r * 0.18, r * 0.2, r * 0.12);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.ellipse(fx, fy + r * 0.32, r * 0.55, r * 0.24, 0, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = "#2b2320";
        ctx.lineWidth = Math.max(1, fs * 0.08);
        ctx.stroke();
      } else if (ad.face === "crate") {
        ctx.fillStyle = "#ff7a1a";
        ctx.fillRect(fx - r, fy - r * 0.6, r * 2, r * 1.3);
        ctx.strokeStyle = "#7a3a0e";
        ctx.lineWidth = Math.max(1, fs * 0.1);
        ctx.strokeRect(fx - r, fy - r * 0.6, r * 2, r * 1.3);
        ctx.beginPath();
        ctx.moveTo(fx - r, fy);
        ctx.lineTo(fx + r, fy);
        ctx.stroke();
        ctx.fillStyle = "#8fbf4a";
        for (const dx of [-0.5, 0, 0.5]) {
          ctx.beginPath();
          ctx.arc(fx + dx * r, fy - r * 0.75, r * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (ad.face === "qr") {
        ctx.fillStyle = "#fff";
        ctx.fillRect(fx - r, fy - r, r * 2, r * 2);
        ctx.fillStyle = "#1e2b34";
        const c = (r * 2) / 7;
        const bits = [0x7f, 0x41, 0x5d, 0x5d, 0x41, 0x7f, 0x14];
        for (let row = 0; row < 7; row++)
          for (let col = 0; col < 7; col++)
            if ((bits[row]! >> col) & 1 || (row > 3 && col > 3 && (row + col) % 2 === 0)) ctx.fillRect(fx - r + col * c, fy - r + row * c, c * 0.92, c * 0.92);
      } else {
        ctx.fillStyle = "#fff";
        ctx.fillRect(fx - r * 0.85, fy - r * 0.85, r * 1.7, r * 1.7);
        ctx.strokeStyle = "#ff7a1a";
        ctx.lineWidth = Math.max(1.5, fs * 0.2);
        ctx.beginPath();
        ctx.moveTo(fx - r * 0.5, fy);
        ctx.lineTo(fx - r * 0.1, fy + r * 0.4);
        ctx.lineTo(fx + r * 0.55, fy - r * 0.45);
        ctx.stroke();
      }
      // the slogan
      ctx.fillStyle = "#f4fbfb";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const tx = left + fs * 0.55 + fw;
      ctx.fillText(ad.lines[0], tx, top + ph * 0.3);
      ctx.fillText(ad.lines[1], tx, top + ph * 0.62);
      if (crayonNext) {
        crayonNext = false;
        beaCrayon(ctx, left, top, pw, ph, fs);
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      break;
    }
    case "tower": {
      shadow(ctx, x, y, s * 0.3, s * 0.07);
      const h = s * (0.9 + rand() * 0.6);
      ctx.fillStyle = "#8fa3b4";
      ctx.beginPath();
      ctx.rect(x - s * 0.22, y - h, s * 0.44, h);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(220,240,250,0.75)";
      for (let fy = y - h + s * 0.08; fy < y - s * 0.1; fy += s * 0.14)
        for (let fx = x - s * 0.16; fx < x + s * 0.16; fx += s * 0.12)
          ctx.fillRect(fx, fy, s * 0.07, s * 0.08);
      break;
    }
    case "lamp": {
      ctx.strokeStyle = "#3a3a3a";
      ctx.lineWidth = Math.max(1.5, s * 0.04);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - s * 0.6);
      ctx.stroke();
      ctx.fillStyle = "#ffe9a8";
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.roundRect(x - s * 0.07, y - s * 0.74, s * 0.14, s * 0.16, s * 0.03);
      ctx.fill();
      ctx.stroke();
      const gl = ctx.createRadialGradient(x, y - s * 0.66, 0, x, y - s * 0.66, s * 0.5);
      gl.addColorStop(0, "rgba(255,230,160,0.35)");
      gl.addColorStop(1, "rgba(255,230,160,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(x - s * 0.5, y - s * 1.16, s, s);
      break;
    }
    case "stall": {
      shadow(ctx, x, y, s * 0.32, s * 0.08);
      ctx.fillStyle = "#8a5a35";
      ctx.fillRect(x - s * 0.26, y - s * 0.22, s * 0.52, s * 0.22);
      ctx.strokeRect(x - s * 0.26, y - s * 0.22, s * 0.52, s * 0.22);
      const c = ["#c4433a", "#5b8fd1", "#4f8a3d", "#d9a13a"][Math.floor(rand() * 4)]!;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? "#fffbe6" : c;
        ctx.beginPath();
        ctx.rect(x - s * 0.3 + i * s * 0.15, y - s * 0.5, s * 0.15, s * 0.2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case "mushroom": {
      ctx.fillStyle = "#f6f1e4";
      ctx.fillRect(x - s * 0.03, y - s * 0.1, s * 0.06, s * 0.1);
      ctx.fillStyle = "#d4544a";
      ctx.beginPath();
      ctx.arc(x, y - s * 0.1, s * 0.1, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x - s * 0.03, y - s * 0.15, s * 0.018, 0, Math.PI * 2);
      ctx.arc(x + s * 0.04, y - s * 0.13, s * 0.015, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

/**
 * Plan item 916: every tower slot's box in canvas CSS px, with the crown a tower draws over the cell above it (0.55 of
 * a cell): the first row's crowns stand in the margin, where a roof board met them on P l15, l31 and l33.
 */
export function slotBoxes(level: Level, L: Layout): Box2[] {
  const s = L.cell;
  const out: Box2[] = [];
  for (let r = 0; r < level.rows; r++)
    for (let c = 0; c < level.cols; c++)
      if (isPlot(level, c, r) && !isProtected(level, c, r)) out.push({ x: L.offX + c * s, y: L.offY + (r - 0.55) * s, w: s, h: s * 1.55 });
  return out;
}

/** True where two boxes overlap (by more than `pad` apart). */
export const boxesMeet = (a: Box2, b: Box2, pad = 0): boolean => meets(a, b, pad);

/** Plan item 838: where a phone depot's TO GO board docks: on the roof, beside the building or under it. */
export type BoardDock = "top" | "right" | "left" | "bottom" | "under";

/**
 * Plan item 838: a small (phone) depot's board docks to a fixed slot beside its building, never over the field (its
 * lane and towers), a margin road, the forecourt or another depot. The roof first (item 795's rooftop sign), then the
 * side away from the field, then under it; where none is clear, the roof. On l34 P the lower depot's two-line board
 * stood over the field's foot, on a tower, every frame of a round. `depot` and `avoid` in the canvas's CSS px; the
 * board's right end on the roof sits at 75% of the building (item 805, clear of the rep), and on the right side past
 * `repRight` (the rep stands outside a tiny depot's wall, item 246).
 */
export function boardDock(
  level: Level,
  L: Layout,
  depot: Box2,
  board: { w: number; h: number },
  avoid: readonly Box2[],
  repRight = 1,
  mouth?: { lane: number; line: { w: number; h: number } },
): { side: BoardDock; align?: "top"; box: Box2 } {
  const s = L.cell;
  const field: Box2 = { x: L.offX, y: L.offY, w: level.cols * s, h: level.rows * s };
  const g = 4;
  const cy = depot.y + depot.h / 2 - board.h / 2;
  const tries: Array<{ side: BoardDock; align?: "top"; box: Box2 }> = [
    { side: "top", box: { x: depot.x + depot.w * 0.75 - board.w, y: depot.y + depot.h * 0.38 - board.h, w: board.w, h: board.h } },
    { side: "right", box: { x: depot.x + depot.w * repRight + g, y: cy, w: board.w, h: board.h } },
    { side: "left", box: { x: depot.x - g - board.w, y: cy, w: board.w, h: board.h } },
    { side: "bottom", box: { x: depot.x + depot.w / 2 - board.w / 2, y: depot.y + depot.h + g, w: board.w, h: board.h } },
    // (plan item 916: level with the building's top, where centred it met the first row's crowns: P l31, l33)
    { side: "right", align: "top", box: { x: depot.x + depot.w * repRight + g, y: depot.y, w: board.w, h: board.h } },
    { side: "left", align: "top", box: { x: depot.x - g - board.w, y: depot.y, w: board.w, h: board.h } },
  ];
  // A mouth depot (item 391) stands on its lane in the field: its board goes under it on one line, over its own
  // lead-in road (nothing drives there: the vans leave from the building), where the margin holds it.
  const line = mouth?.line;
  if (line) tries.push({ side: "under", box: { x: depot.x + depot.w / 2 - line.w / 2, y: depot.y + depot.h + 2, w: line.w, h: line.h } });
  const roads = marginRoads(level, L).filter((rd) => !mouth || rd.lane !== mouth.lane);
  const slots = slotBoxes(level, L);
  const ok = (b: Box2): boolean =>
    b.x >= 2 && b.y >= 2 && b.x + b.w <= L.width - 2 && b.y + b.h <= L.height - 2 && !meets(b, field) && !roads.some((rd) => meets(b, rd, 1)) && !avoid.some((a) => meets(b, a, 2)) && !slots.some((sl) => meets(b, sl));
  const clear = tries.find((t) => ok(t.box));
  if (clear) return clear;
  // Plan item 916: where no slot is clear, the try that covers the least: a tower slot, another depot or board and
  // the canvas's edge cost most, the field's lane and a margin road less (the roof board stood over a slot on P l12,
  // l16, l18, l31, l33 and l40). Ties keep the order above, the roof first.
  const area = (a: Box2, b: Box2): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const cost = (b: Box2): number => {
    const off = b.w * b.h - area(b, { x: 2, y: 2, w: L.width - 4, h: L.height - 4 });
    const hard = slots.reduce((n, sl) => n + area(b, sl), 0) + avoid.reduce((n, a) => n + area(b, a), 0) + off;
    return hard * 10 + area(b, field) + roads.reduce((n, rd) => n + area(b, rd), 0);
  };
  return tries.reduce((best, t) => (cost(t.box) < cost(best.box) ? t : best), tries[0]!);
}

/** Plan item 955: Pell's figure (with his lectern) in canvas px: 64 px tall on an upright phone, 96 at D. */
export function pellSize(L: Layout): { w: number; h: number } {
  const h = L.width < 600 && L.height > L.width ? 64 : 96;
  return { w: Math.round(h * 0.62), h };
}

/**
 * Plan item 955: where Hollowell's man stands, beside a depot (lane 0's first): to its right (past its rep), its left,
 * under it or over it, feet on the depot's base where he stands beside it; inside the canvas by 8 px and never on the
 * field, a lane's lead-in road, a depot, a forecourt or anything in `avoid` (the docked boards). Null where none fits.
 */
export function pellSpot(level: Level, L: Layout, lots: ReadonlyArray<Box2 & { lane: number; rep?: number; yard?: Box2 | null }>, avoid: readonly Box2[]): Box2 | null {
  const { w, h } = pellSize(L);
  const s = L.cell;
  const field: Box2 = { x: L.offX, y: L.offY, w: level.cols * s, h: level.rows * s };
  const roads = marginRoads(level, L);
  const blocks: Box2[] = [field, ...roads, ...avoid, ...lots.flatMap((o) => [{ ...o, w: o.w * (o.rep ?? 1) }, ...(o.yard ? [o.yard] : [])])];
  const order = [...lots].sort((a, b) => a.lane - b.lane);
  for (const lot of order) {
    const right = lot.x + lot.w * (lot.rep ?? 1) + 4;
    const tries: Box2[] = [
      { x: right, y: lot.y + lot.h - h, w, h },
      { x: lot.x - w - 4, y: lot.y + lot.h - h, w, h },
      { x: lot.x + lot.w / 2 - w / 2, y: lot.y + lot.h + 4, w, h },
      { x: lot.x + lot.w / 2 - w / 2, y: lot.y - h - 4, w, h },
    ];
    for (const b of tries) {
      if (b.x < 8 || b.y < 8 || b.x + b.w > L.width - 8 || b.y + b.h > L.height - 8) continue;
      if (blocks.some((o) => meets(b, o, 2))) continue;
      return b;
    }
  }
  // (none beside one: the free place in the margins nearest a depot, within three of his heights of it; a phone's
  // field fills its width, so he stands further along the top or foot strip)
  let best: Box2 | null = null;
  let bestD = Infinity;
  for (const lot of order) {
    const cx = lot.x + lot.w / 2, cy = lot.y + lot.h / 2;
    for (let y = 8; y + h <= L.height - 8; y += 6)
      for (let x = 8; x + w <= L.width - 8; x += 6) {
        const d = Math.hypot(x + w / 2 - cx, y + h / 2 - cy);
        if (d >= bestD || d > h * 3) continue;
        const b = { x, y, w, h };
        if (blocks.some((o) => meets(b, o, 2))) continue;
        best = b;
        bestD = d;
      }
  }
  return best;
}
