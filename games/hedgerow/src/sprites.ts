// Hedgerow's sprites, drawn with Canvas 2D paths: towers (with their tiers and tier-4 specialisations),
// every enemy, Cath herself and the farmhouse. Each function draws centred on (x, y) at the bottom of the
// sprite (where it meets the ground), scaled to the cell size `s`, and animates from the clock `t` (seconds).
// Friendly things are warm, hand-made and outlined in ink; the corporations are glossy, cold and plastic
// (STYLE.md 2).

import type { EnemyKind, TowerKind } from "./engine";
import { PROPERTIES, propsOf, type Property } from "./fleet";
import { underUmbrella, wornOutfit } from "./wardrobe";
import { SLOT_LEN } from "./convoy";
import { ROLE_BASE, towerRole, type TowerRole } from "./towerRole";

export const INK = "#2b2320";

type C = CanvasRenderingContext2D;

/** Plan item 974: the outline's weight. The field draws its towers at the field's own ink (FIELD_INK), the tray
 * and icons at full weight. */
let inkK = 1;
export const FIELD_INK = 0.7;
export function setInk(k: number): void {
  inkK = k;
}

function lw(s: number): number {
  return Math.max(1.4 * inkK, s * 0.032 * inkK);
}

export function groundShadow(ctx: C, x: number, y: number, w: number, h = w * 0.32, a = 0.25): void {
  ctx.fillStyle = `rgba(20,25,10,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Plan item 370: where the 2D sun throws shadows (screen x right, y down); `setShadowSun` follows the level's act. */
let sun2d = { x: 0.94, y: 0.34 };
export function setShadowSun(dir: { x: number; y: number }): void {
  sun2d = dir;
}
/** Plan item 485: in the day's last third the farm's lamps are lit (the farmhouse windows glow out onto the yard). */
let lamps2d = false;
export function setLamps(on: boolean): void {
  lamps2d = on;
}
export function lampsLit(): boolean {
  return lamps2d;
}
export function shadowSun(): { x: number; y: number } {
  return sun2d;
}

/**
 * Plan item 370: a short cast shadow on the ground, matching the 3D key: the footprint (half-width `hw`, depth `d`,
 * front edge at `base`) swept away from the sun by a length set by the object's `height`. The board is seen from a
 * tilt, so the sweep's screen-y part is foreshortened. Drawn before the object, so the object covers its own foot.
 */
export function castShadow(ctx: C, x: number, base: number, hw: number, d: number, height: number, a = 0.2): void {
  const len = height * 0.6;
  const vx = sun2d.x * len;
  const vy = sun2d.y * len * 0.55;
  const pts: Array<[number, number]> = [];
  for (const [px, py] of [
    [x - hw, base - d],
    [x + hw, base - d],
    [x + hw, base],
    [x - hw, base],
  ] as const) {
    pts.push([px, py], [px + vx, py + vy]);
  }
  const hull = convexHull(pts);
  ctx.save();
  ctx.fillStyle = `rgba(20,25,10,${a})`;
  ctx.beginPath();
  hull.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function convexHull(pts: Array<[number, number]>): Array<[number, number]> {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Array<[number, number]> = [];
  for (const q of p.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function blob(ctx: C, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function rr(ctx: C, x: number, y: number, w: number, h: number, r: number, fill: string, stroke = true): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  if (stroke) ctx.stroke();
}

function shine(ctx: C, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

// ---- towers ----

export interface TowerLook {
  kind: TowerKind;
  tier: number;
  spec: 0 | 1 | null;
  /** Seconds since it last fired (for recoil and throw poses). */
  fired: number;
  /** Charmed or jammed: it droops. */
  dazed: boolean;
  /** A path tower's build (Hedgerow 2 M4): per-tier parts, and a tier 3's own silhouette. */
  path?: readonly number[];
  /** Reduced motion: no idle breath and no squash on firing. */
  still?: boolean;
  /** The body alone, without the ground it stands on (item 322's footing): for silhouettes. */
  bare?: boolean;
}

const SPEC_COLOURS: [string, string] = ["#c4433a", "#3f6fb5"];

/** Plan item 19: the visible tier, 1 to 3 (a path tower's best path; a classic tier 4 is a tier 3 with a rosette). */
export function towerTier(look: Pick<TowerLook, "tier" | "path">): 1 | 2 | 3 {
  const n = look.path ? Math.max(1, ...look.path) : look.tier;
  return Math.max(1, Math.min(3, n)) as 1 | 2 | 3;
}

/** How much bigger each tier stands: a seedling, a working tower, a landmark. */
// (plan item 926: a tier-3 tower stands 1.3x a tier-1, so its tier reads from the field; it was 1.15, the pips doing the work)
export const TIER_SCALE = [1, 1.14, 1.3] as const;

/** Plan item 322: a low mound of turned earth under a tier-1 tower, darker than any plot, with a lit top edge. */
function drawFooting(ctx: C, x: number, base: number, s: number, role?: TowerRole): void {
  const w = s * 0.34;
  const h = s * 0.1;
  ctx.save();
  // Plan item 926: the footing takes its tower's role colour (every tower stood on the same earth, which the field's
  // saturation turned one orange): red shoots, blue slows, purple hits an area, gold earns.
  ctx.fillStyle = role ? ROLE_BASE[role].rim : "#4a3523";
  ctx.beginPath();
  ctx.ellipse(x, base + s * 0.02, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = role ? ROLE_BASE[role].top : "#6e4f33";
  ctx.beginPath();
  ctx.ellipse(x, base - s * 0.005, w * 0.92, h * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,226,170,0.35)";
  ctx.lineWidth = Math.max(1, s * 0.016);
  ctx.beginPath();
  ctx.ellipse(x, base - s * 0.005, w * 0.92, h * 0.78, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.restore();
}

/**
 * Plan item 19: what a tower stands on says its tier at a glance. Tier 1 stands on the bed; tier 2 on a plank deck;
 * tier 3 on a dressed stone drum with a gold band.
 */
function drawPlinth(ctx: C, tier: 1 | 2 | 3, x: number, base: number, s: number, role?: TowerRole): void {
  if (tier === 1) return;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, s * 0.022);
  if (tier === 2) {
    const w = s * 0.38;
    const h = s * 0.13;
    ctx.fillStyle = role ? ROLE_BASE[role].rim : "#8a5f38";
    ctx.beginPath();
    ctx.ellipse(x, base + s * 0.03, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = role ? ROLE_BASE[role].top : "#c08a55";
    ctx.beginPath();
    ctx.ellipse(x, base, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(60,35,15,0.45)";
    ctx.lineWidth = Math.max(1, s * 0.014);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * w * 0.36, base - h);
      ctx.lineTo(x + i * w * 0.36, base + h);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    const w = s * 0.42;
    const h = s * 0.15;
    const d = s * 0.1;
    // The drum's side, then its top, then the gold band where they meet.
    ctx.fillStyle = "#8d8a80";
    ctx.beginPath();
    ctx.ellipse(x, base + d, w, h, 0, 0, Math.PI);
    ctx.lineTo(x - w, base);
    ctx.ellipse(x, base, w, h, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(40,35,30,0.35)";
    ctx.lineWidth = Math.max(1, s * 0.012);
    for (let i = -2; i <= 2; i++) {
      const bx = x + i * w * 0.38;
      ctx.beginPath();
      ctx.moveTo(bx, base + h * Math.sqrt(1 - (i * 0.38) ** 2));
      ctx.lineTo(bx, base + d + h * Math.sqrt(1 - (i * 0.38) ** 2));
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, s * 0.022);
    const top = ctx.createLinearGradient(0, base - h, 0, base + h);
    top.addColorStop(0, "#e2ddcf");
    top.addColorStop(1, "#b9b3a3");
    ctx.fillStyle = top;
    ctx.beginPath();
    ctx.ellipse(x, base, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // (plan item 926: the drum's band is its role's colour; it was gold on every tower)
    ctx.strokeStyle = role ? ROLE_BASE[role].top : "#f2c94c";
    ctx.lineWidth = Math.max(2, s * 0.045);
    ctx.beginPath();
    ctx.ellipse(x, base + s * 0.015, w * 0.97, h * 0.97, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Plan item 721: how far a tower's sprite reaches above the point it is drawn at, in its drawn size (the windmill's sails at
 * the top of their turn, the mast's tip). Measured once per kind and tier by drawing it offscreen over a few moments
 * of its idle; the badges and Cath's line keep clear of it (a box 1.05 cells up let them meet the sails and the mast).
 */
const reachCache = new Map<string, { up: number; half: number }>();
export function towerReach(kind: TowerKind, tier: number, path?: readonly number[]): { up: number; half: number } {
  const key = `${kind}:${towerTier({ tier, ...(path ? { path } : {}) })}:${path?.join(",") ?? ""}`;
  const known = reachCache.get(key);
  if (known) return known;
  let reach = { up: 0.75, half: 0.5 };
  try {
    const S = 64;
    const W = S * 3;
    const H = S * 4;
    const cv = typeof document !== "undefined" ? document.createElement("canvas") : null;
    const ctx = cv?.getContext("2d", { willReadFrequently: true });
    if (cv && ctx) {
      cv.width = W;
      cv.height = H;
      const cy = S * 3;
      let top = cy;
      let side = 0;
      for (let i = 0; i < 8; i++) {
        ctx.clearRect(0, 0, W, H);
        drawTower(ctx, { kind, tier, spec: null, fired: 9, dazed: false, bare: true, ...(path ? { path } : {}) }, W / 2, cy, S, i * 0.41);
        const px = ctx.getImageData(0, 0, W, H).data;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++)
            if (px[(y * W + x) * 4 + 3]! > 40) {
              top = Math.min(top, y);
              side = Math.max(side, Math.abs(x + 0.5 - W / 2));
            }
      }
      reach = { up: (cy - top) / S + 0.03, half: side / S + 0.03 };
    }
  } catch {
    // no canvas (tests): about a tower's usual size
  }
  reachCache.set(key, reach);
  return reach;
}

/**
 * Plan item 742: the solid part of a tower's sprite where it meets the ground (its plinth, footing, hedge or barn walls;
 * not the soft shadows), in its drawn size: how far it reaches either side of the point it is drawn at and how far below
 * it. Measured once per kind and tier like `towerReach`.
 */
const footCache = new Map<string, { half: number; below: number }>();
export function towerFoot(kind: TowerKind, tier: number, path?: readonly number[]): { half: number; below: number } {
  const key = `${kind}:${towerTier({ tier, ...(path ? { path } : {}) })}:${path?.join(",") ?? ""}`;
  const known = footCache.get(key);
  if (known) return known;
  let foot = { half: 0.43, below: 0.45 };
  try {
    const S = 64;
    const W = S * 3;
    const H = S * 4;
    const cv = typeof document !== "undefined" ? document.createElement("canvas") : null;
    const ctx = cv?.getContext("2d", { willReadFrequently: true });
    if (cv && ctx) {
      cv.width = W;
      cv.height = H;
      const cy = S * 3;
      const from = Math.floor(cy + S * 0.05);
      ctx.clearRect(0, 0, W, H);
      drawTower(ctx, { kind, tier, spec: null, fired: 9, dazed: false, bare: true, still: true, ...(path ? { path } : {}) }, W / 2, cy, S, 0);
      const px = ctx.getImageData(0, 0, W, H).data;
      let side = 0;
      let low = cy;
      for (let y = from; y < H; y++)
        for (let x = 0; x < W; x++)
          if (px[(y * W + x) * 4 + 3]! > 150) {
            side = Math.max(side, Math.abs(x + 0.5 - W / 2));
            low = Math.max(low, y + 1);
          }
      foot = { half: side / S, below: (low - cy) / S };
    }
  } catch {
    // no canvas (tests): about a plinth's size
  }
  footCache.set(key, foot);
  return foot;
}

/** Plan item 742: how much of a plot (from its centre) a tower's solid foot may take: a thin gutter of grass between neighbours. */
export const FOOT_HALF = 0.45;
export const FOOT_BELOW = 0.46;

/**
 * Plan item 742: how a tower drawn `size` cells tall fits its plot. Where its solid foot is wider than the plot, it is
 * drawn a little smaller (`scale`) and a little narrower (`squeeze`, half the fit each, so neither reads as distorted),
 * and lifted (`lift`, cells) where its plinth would hang over the plot's lower edge. A narrow tower is drawn as it was.
 */
export function fieldFit(kind: TowerKind, tier: number, path: readonly number[] | undefined, size: number): { scale: number; squeeze: number; lift: number } {
  const foot = towerFoot(kind, tier, path);
  const q = Math.min(1, FOOT_HALF / Math.max(0.01, foot.half * size));
  const scale = Math.sqrt(q);
  const squeeze = q / scale;
  const lift = Math.max(0, foot.below * size * scale - FOOT_BELOW);
  return { scale, squeeze, lift };
}

export function drawTower(ctx: C, look: TowerLook, x: number, y: number, s: number, t: number): void {
  const base = y + s * 0.3;
  const tier = towerTier(look);
  const k = TIER_SCALE[tier - 1] ?? 1;
  // Plan item 322: a contact shadow cast away from the scene's light (top left), dark enough to read on any plot...
  groundShadow(ctx, x + s * 0.06, base + s * 0.02, s * (tier === 1 ? 0.4 : 0.48), s * (tier === 1 ? 0.13 : 0.16), 0.36);
  // Plan item 370: and a short cast shadow away from the act's sun, like the 3D view's.
  if (!look.bare && look.kind !== "pond") castShadow(ctx, x, base, s * 0.22 * k, s * 0.12 * k, s * (0.7 + tier * 0.15) * k, 0.16);
  // ...and a tier-1 tower stands on a footing of turned earth, so it reads as set on the plot, not printed on it
  // (a pond is the ground itself).
  const role = look.kind === "pond" ? undefined : towerRole(look.kind);
  if (tier === 1 && look.kind !== "pond" && !look.bare) drawFooting(ctx, x, base, s, role);
  drawPlinth(ctx, tier, x, base, s, role);
  // Idle: a slow breath. Fire: a quick squash and stretch as it lets go.
  const kick = !look.still && look.fired < 0.15 ? Math.sin((look.fired / 0.15) * Math.PI) : 0;
  const breath = look.still ? 0 : Math.sin(t * 2.2) * 0.012;
  const lift = tier === 3 ? s * 0.06 : tier === 2 ? s * 0.02 : 0;
  ctx.save();
  ctx.translate(x, base - lift);
  ctx.scale(k * (1 + kick * 0.06), k * (1 + breath - kick * 0.09));
  ctx.translate(-x, -base);
  // Plan item 322: under reduced motion the idles hold still too (the sails, bees, lamps and ripples froze only the
  // breath before); a firing tower still shows its kick, which is driven by `fired`, not the clock.
  drawTowerBody(ctx, look, x, y, s, look.still ? 0 : t);
  ctx.restore();
}

function drawTowerBody(ctx: C, look: TowerLook, x: number, y: number, s: number, t: number): void {
  const { kind, tier, fired } = look;
  // A path tower's tier 3 borrows the old specialisation's body where it is the same idea (Crow Caller's dark
  // coat, the Pumpkin Lobber's barrel, Killer Queen's crown...); drawPathParts adds the rest.
  const spec = look.path ? pathSpecLook(kind, look.path) : look.spec;
  ctx.lineWidth = lw(s);
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const kick = fired < 0.15 ? Math.sin((fired / 0.15) * Math.PI) : 0;
  const base = y + s * 0.3;
  ctx.save();
  if (look.dazed) {
    ctx.translate(x, base);
    ctx.rotate(Math.sin(t * 3) * 0.08);
    ctx.translate(-x, -base);
  }
  switch (kind) {
    case "hedgerow": {
      const n = 3 + Math.min(tier, 3);
      const dark = spec === 0 ? "#2f5a2a" : spec === 1 ? "#4a6b2c" : "#4c7a34";
      const light = spec === 0 ? "#3f6e33" : spec === 1 ? "#5e8636" : "#5f8f3f";
      for (let i = 0; i < n; i++) {
        const bx = x + (i - (n - 1) / 2) * s * (0.6 / n) * 1.3;
        const by = base - s * 0.2 - (i % 2) * s * 0.08 + Math.sin(t * 1.5 + i) * s * 0.008;
        blob(ctx, bx, by, s * (0.2 + (i % 2) * 0.03), i % 2 ? light : dark);
      }
      if (spec === 0) {
        ctx.strokeStyle = "#e9e1cf";
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const cx = x + Math.cos(a) * s * 0.32;
          const cy = base - s * 0.22 + Math.sin(a) * s * 0.18;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * s * 0.08, cy + Math.sin(a) * s * 0.08);
          ctx.stroke();
        }
        ctx.strokeStyle = INK;
      }
      const berry = spec === 1 ? "#5b2a5e" : "#e8748b";
      ctx.fillStyle = berry;
      for (let i = 0; i < 2 + tier; i++) {
        ctx.beginPath();
        ctx.arc(x - s * 0.24 + i * s * (0.48 / (1 + tier)), base - s * 0.24 + ((i * 7) % 3) * s * 0.05, s * 0.04, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "scarecrow": {
      // Post, arms, a shirt and a straw hat; the arm swings forward as it throws.
      ctx.fillStyle = "#7a5634";
      rr(ctx, x - s * 0.03, base - s * 0.62, s * 0.06, s * 0.62, s * 0.02, "#7a5634");
      const coat = spec === 1 ? "#2f2f3a" : spec === 0 ? "#d9822b" : tier >= 3 ? "#3f6fb5" : "#c4433a";
      ctx.save();
      ctx.translate(x, base - s * 0.48);
      ctx.rotate(-kick * 0.7);
      rr(ctx, -s * 0.34, -s * 0.03, s * 0.68, s * 0.07, s * 0.03, "#7a5634");
      ctx.restore();
      rr(ctx, x - s * 0.16, base - s * 0.52, s * 0.32, s * 0.3, s * 0.06, coat);
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.16, base - s * 0.4);
      ctx.lineTo(x + s * 0.16, base - s * 0.4);
      ctx.moveTo(x, base - s * 0.52);
      ctx.lineTo(x, base - s * 0.22);
      ctx.stroke();
      ctx.strokeStyle = INK;
      // Head: a sack, or a pumpkin for the Lobber.
      if (spec === 0) blob(ctx, x, base - s * 0.66, s * 0.15, "#e98a2b");
      else blob(ctx, x, base - s * 0.66, s * 0.13, "#e6cf9a");
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x - s * 0.045, base - s * 0.67, s * 0.018, 0, Math.PI * 2);
      ctx.arc(x + s * 0.045, base - s * 0.67, s * 0.018, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - s * 0.05, base - s * 0.61);
      ctx.quadraticCurveTo(x, base - s * 0.58, x + s * 0.05, base - s * 0.61);
      ctx.stroke();
      // Hat.
      ctx.fillStyle = spec === 1 ? "#3a3340" : "#e2c06a";
      ctx.beginPath();
      ctx.ellipse(x, base - s * 0.76, s * 0.21, s * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      rr(ctx, x - s * 0.1, base - s * 0.9, s * 0.2, s * 0.14, s * 0.04, spec === 1 ? "#3a3340" : "#e2c06a");
      if (spec === 1) {
        // Crows on the arms.
        for (const side of [-1, 1]) {
          const cx = x + side * s * 0.3;
          const cy = base - s * 0.55 + Math.sin(t * 4 + side) * s * 0.01;
          blob(ctx, cx, cy, s * 0.06, "#1d1b22");
          ctx.fillStyle = "#f2c94c";
          ctx.beginPath();
          ctx.moveTo(cx + side * s * 0.05, cy);
          ctx.lineTo(cx + side * s * 0.1, cy + s * 0.01);
          ctx.lineTo(cx + side * s * 0.05, cy + s * 0.02);
          ctx.fill();
        }
      }
      break;
    }
    case "beehive": {
      const body = spec === 0 ? "#c98a3a" : spec === 1 ? "#e8b13c" : "#d9a649";
      // Plan item 52: a round skep raised on a bench with open legs (a skep on the ground read as the barn's block
      // at phone size).
      for (const dx of [-0.16, 0.13]) rr(ctx, x + s * dx, base - s * 0.2, s * 0.04, s * 0.2, s * 0.01, "#6b4a2b");
      ctx.save();
      ctx.translate(0, -s * 0.18);
      rr(ctx, x - s * 0.24, base - s * 0.08, s * 0.48, s * 0.08, s * 0.02, "#7a5634");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.18, base - s * 0.06);
      ctx.bezierCurveTo(x - s * 0.5, base - s * 0.2, x - s * 0.36, base - s * 0.62, x, base - s * 0.62);
      ctx.bezierCurveTo(x + s * 0.36, base - s * 0.62, x + s * 0.5, base - s * 0.2, x + s * 0.18, base - s * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(90,55,20,0.55)";
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        const yy = base - s * 0.08 - i * s * 0.13;
        const w = s * (0.34 - i * 0.05);
        ctx.moveTo(x - w, yy);
        ctx.quadraticCurveTo(x, yy + s * 0.04, x + w, yy);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(x, base - s * 0.12, s * 0.05, s * 0.035, 0, 0, Math.PI * 2);
      ctx.fill();
      if (spec === 0) {
        ctx.fillStyle = "#f2c94c";
        ctx.beginPath();
        ctx.moveTo(x - s * 0.1, base - s * 0.5);
        ctx.lineTo(x - s * 0.1, base - s * 0.6);
        ctx.lineTo(x - s * 0.05, base - s * 0.54);
        ctx.lineTo(x, base - s * 0.62);
        ctx.lineTo(x + s * 0.05, base - s * 0.54);
        ctx.lineTo(x + s * 0.1, base - s * 0.6);
        ctx.lineTo(x + s * 0.1, base - s * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      if (spec === 1) {
        ctx.fillStyle = "#f0b429";
        for (const dx of [-0.14, 0.02, 0.15]) {
          ctx.beginPath();
          ctx.moveTo(x + dx * s - s * 0.03, base - s * 0.3);
          ctx.quadraticCurveTo(x + dx * s, base - s * (0.16 + Math.sin(t * 2 + dx * 9) * 0.02), x + dx * s + s * 0.03, base - s * 0.3);
          ctx.fill();
        }
      }
      // Bees circling.
      const bees = 2 + Math.min(tier, 3);
      for (let i = 0; i < bees; i++) {
        const a = t * (2.4 + i * 0.3) + (i * Math.PI * 2) / bees;
        const bx = x + Math.cos(a) * s * 0.34;
        const by = base - s * 0.36 + Math.sin(a * 1.3) * s * 0.16;
        ctx.fillStyle = "#f2c94c";
        ctx.beginPath();
        ctx.ellipse(bx, by, s * 0.03, s * 0.022, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.beginPath();
        ctx.ellipse(bx, by - s * 0.02, s * 0.02, s * 0.012, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case "stall": {
      rr(ctx, x - s * 0.3, base - s * 0.24, s * 0.6, s * 0.24, s * 0.03, "#8a5a35");
      // Produce on the counter.
      const goods = spec === 1 ? ["#e8c27a", "#e8c27a", "#e8c27a"] : ["#d4544a", "#f2c94c", "#5f8f3f", "#e98a2b"];
      goods.forEach((g, i) => {
        ctx.fillStyle = g;
        ctx.beginPath();
        if (spec === 1) ctx.ellipse(x - s * 0.18 + i * s * 0.18, base - s * 0.26, s * 0.08, s * 0.035, 0, 0, Math.PI * 2);
        else ctx.arc(x - s * 0.2 + i * s * 0.13, base - s * 0.27, s * 0.045, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.strokeStyle = INK;
      ctx.fillStyle = "#7a5634";
      ctx.fillRect(x - s * 0.29, base - s * 0.6, s * 0.03, s * 0.36);
      ctx.fillRect(x + s * 0.26, base - s * 0.6, s * 0.03, s * 0.36);
      const awn = spec === 0 ? "#3f6fb5" : spec === 1 ? "#e98a2b" : "#c4433a";
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? "#fffbe6" : awn;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.36 + i * s * 0.18, base - s * 0.58);
        ctx.lineTo(x - s * 0.36 + (i + 1) * s * 0.18, base - s * 0.58);
        ctx.lineTo(x - s * 0.36 + (i + 1) * s * 0.18, base - s * 0.46);
        ctx.quadraticCurveTo(x - s * 0.36 + (i + 0.5) * s * 0.18, base - s * 0.4, x - s * 0.36 + i * s * 0.18, base - s * 0.46);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      if (spec === 0) {
        // Bunting.
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.36, base - s * 0.66);
        ctx.quadraticCurveTo(x, base - s * 0.56, x + s * 0.36, base - s * 0.66);
        ctx.stroke();
        ["#c4433a", "#f2c94c", "#3f6fb5", "#5f8f3f"].forEach((c, i) => {
          const fx = x - s * 0.27 + i * s * 0.18;
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.moveTo(fx - s * 0.04, base - s * 0.63);
          ctx.lineTo(fx + s * 0.04, base - s * 0.63);
          ctx.lineTo(fx, base - s * 0.55);
          ctx.fill();
        });
      }
      // A coin glints after each wave.
      ctx.fillStyle = "#f2c94c";
      const gl = (Math.sin(t * 2) + 1) / 2;
      ctx.globalAlpha = 0.5 + gl * 0.5;
      ctx.beginPath();
      ctx.arc(x + s * 0.2, base - s * 0.1, s * 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case "pond": {
      const wide = spec === 1 ? 1.25 : 1;
      ctx.fillStyle = spec === 1 ? "#6f9f87" : "#79b0c8";
      ctx.beginPath();
      ctx.ellipse(x, base - s * 0.16, s * 0.38 * wide, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      for (let i = 0; i < 2; i++) {
        const r = ((t * 0.5 + i * 0.5) % 1) * s * 0.3;
        ctx.globalAlpha = 1 - ((t * 0.5 + i * 0.5) % 1);
        ctx.beginPath();
        ctx.ellipse(x - s * 0.1, base - s * 0.16, r, r * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = INK;
      if (spec === 1) {
        ctx.fillStyle = "#5f8f3f";
        for (const [dx, dy] of [
          [-0.25, -0.12],
          [0.22, -0.2],
          [0.05, -0.06],
        ] as const) {
          ctx.beginPath();
          ctx.arc(x + dx * s, base + dy * s, s * 0.06, 0.5, Math.PI * 2);
          ctx.lineTo(x + dx * s, base + dy * s);
          ctx.fill();
        }
        ctx.fillStyle = "#f2a9c4";
        ctx.beginPath();
        ctx.arc(x + s * 0.22, base - s * 0.22, s * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }
      const birds = spec === 0 ? 2 : Math.min(tier, 3);
      for (let i = 0; i < birds; i++) {
        const bx = x + Math.sin(t * 0.7 + i * 2.1) * s * 0.18;
        const by = base - s * 0.2 + Math.cos(t * 0.9 + i) * s * 0.04 - kick * s * 0.05;
        const goose = spec === 0;
        blob(ctx, bx, by, s * (goose ? 0.08 : 0.065), goose ? "#f4f1ea" : "#f2c94c");
        blob(ctx, bx + s * 0.06, by - s * (goose ? 0.11 : 0.06), s * (goose ? 0.04 : 0.04), goose ? "#f4f1ea" : "#3f7a4a");
        ctx.fillStyle = "#e98a2b";
        ctx.beginPath();
        ctx.moveTo(bx + s * 0.09, by - s * (goose ? 0.11 : 0.06));
        ctx.lineTo(bx + s * 0.14, by - s * (goose ? 0.1 : 0.05));
        ctx.lineTo(bx + s * 0.09, by - s * (goose ? 0.09 : 0.04));
        ctx.fill();
      }
      break;
    }
    case "barn": {
      const red = spec === 1 ? "#b8863e" : "#b5523b";
      ctx.fillStyle = red;
      ctx.beginPath();
      // Plan item 52: a wide gambrel barn with flared eaves and a weathervane, not a block.
      // A lean-to shed down its right side, under a shallow plank roof.
      rr(ctx, x + s * 0.16, base - s * 0.24, s * 0.3, s * 0.24, s * 0.01, "#8a4a36");
      ctx.fillStyle = "#6b4a2b";
      ctx.beginPath();
      ctx.moveTo(x + s * 0.14, base - s * 0.34);
      ctx.lineTo(x + s * 0.5, base - s * 0.22);
      ctx.lineTo(x + s * 0.5, base - s * 0.18);
      ctx.lineTo(x + s * 0.14, base - s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = red;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.3, base);
      ctx.lineTo(x - s * 0.3, base - s * 0.3);
      ctx.lineTo(x - s * 0.38, base - s * 0.32);
      ctx.lineTo(x - s * 0.24, base - s * 0.52);
      ctx.lineTo(x, base - s * 0.62);
      ctx.lineTo(x + s * 0.24, base - s * 0.52);
      ctx.lineTo(x + s * 0.38, base - s * 0.32);
      ctx.lineTo(x + s * 0.3, base - s * 0.3);
      ctx.lineTo(x + s * 0.3, base);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, base - s * 0.62);
      ctx.lineTo(x, base - s * 0.82);
      ctx.moveTo(x - s * 0.08, base - s * 0.78);
      ctx.lineTo(x + s * 0.1, base - s * 0.78);
      ctx.stroke();
      rr(ctx, x - s * 0.11, base - s * 0.26, s * 0.22, s * 0.26, s * 0.01, "#f4ede1");
      ctx.beginPath();
      ctx.moveTo(x - s * 0.11, base - s * 0.26);
      ctx.lineTo(x + s * 0.11, base);
      ctx.moveTo(x + s * 0.11, base - s * 0.26);
      ctx.lineTo(x - s * 0.11, base);
      ctx.stroke();
      rr(ctx, x - s * 0.06, base - s * 0.44, s * 0.12, s * 0.08, s * 0.01, "#f4ede1");
      if (spec === 0) {
        // A little tractor beside it.
        const tx = x + s * 0.3 - kick * s * 0.06;
        rr(ctx, tx - s * 0.08, base - s * 0.2, s * 0.18, s * 0.12, s * 0.02, "#3f8a3d");
        blob(ctx, tx - s * 0.04, base - s * 0.06, s * 0.07, "#2b2320");
        blob(ctx, tx + s * 0.08, base - s * 0.05, s * 0.05, "#2b2320");
      }
      if (spec === 1) {
        for (const dx of [-0.36, 0.36]) {
          ctx.fillStyle = "#e2c06a";
          ctx.beginPath();
          ctx.ellipse(x + dx * s, base - s * 0.08, s * 0.08, s * 0.08, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }
    case "silo": {
      const w = spec === 1 ? 0.24 : 0.18;
      // Plan item 163: the plain silo is cream-painted with a terracotta dome and a red band (it was all grey).
      const body = spec === 0 ? "#6f9a4a" : spec === 1 ? "#c7ccd1" : "#eadcb8";
      rr(ctx, x - s * w, base - s * 0.72, s * w * 2, s * 0.72, s * 0.04, body);
      if (spec !== 0) {
        rr(ctx, x - s * w, base - s * 0.6, s * w * 2, s * 0.1, 0, "#c2553a");
        ctx.fillStyle = "#f6efe0";
        ctx.beginPath();
        ctx.moveTo(x, base - s * 0.59);
        ctx.lineTo(x + s * 0.04, base - s * 0.55);
        ctx.lineTo(x, base - s * 0.51);
        ctx.lineTo(x - s * 0.04, base - s * 0.55);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(x - s * w, base - i * s * 0.14);
        ctx.lineTo(x + s * w, base - i * s * 0.14);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.fillStyle = spec === 0 ? "#557a36" : "#b84a33";
      ctx.beginPath();
      ctx.arc(x, base - s * 0.72, s * w, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      shine(ctx, x - s * w * 0.5, base - s * 0.45, s * 0.03, s * 0.2);
      // Spout.
      ctx.save();
      ctx.translate(x + s * w, base - s * 0.6);
      ctx.rotate(-0.6 - kick * 0.4);
      rr(ctx, 0, -s * 0.03, s * 0.2, s * 0.06, s * 0.02, "#d9a441");
      ctx.restore();
      break;
    }
    case "windmill": {
      // A whitewashed tower mill with a cap and four sails that turn (faster just after a gust).
      const h = 0.62 + tier * 0.04;
      ctx.fillStyle = spec === 1 ? "#b9b2a4" : "#f1ead9";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.2, base);
      ctx.lineTo(x - s * 0.13, base - s * h);
      ctx.lineTo(x + s * 0.13, base - s * h);
      ctx.lineTo(x + s * 0.2, base);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Plan item 163: a brick footing, a blue window, a green door and a red cap (it read as a grey sketch).
      ctx.fillStyle = "#b5654a";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.2, base);
      ctx.lineTo(x - s * 0.185, base - s * 0.12);
      ctx.lineTo(x + s * 0.185, base - s * 0.12);
      ctx.lineTo(x + s * 0.2, base);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      rr(ctx, x - s * 0.05, base - s * 0.18, s * 0.1, s * 0.18, s * 0.03, "#4f7a3a");
      rr(ctx, x - s * 0.04, base - s * (h * 0.62), s * 0.08, s * 0.09, s * 0.02, "#6b8fb5");
      ctx.fillStyle = "#a8452f";
      ctx.beginPath();
      ctx.arc(x, base - s * h, s * 0.15, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (spec === 1) {
        ctx.fillStyle = "#9a9183";
        ctx.beginPath();
        ctx.ellipse(x + s * 0.27, base - s * 0.06, s * 0.1, s * 0.05, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      const hubY = base - s * (h - 0.04);
      // At rest the sails stand as an X, the windmill's own shape (a + read as the silo at phone size).
      const spin = Math.PI / 4 + t * (1.2 + Math.max(0, 1 - fired) * 6);
      const len = s * (spec === 0 ? 0.52 : 0.46);
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        ctx.save();
        ctx.translate(x, hubY);
        ctx.rotate(a);
        ctx.fillStyle = spec === 0 ? "#f6efe0" : spec === 1 ? "rgba(246,239,224,0.8)" : "#ecd5a4";
        ctx.fillRect(s * 0.03, -s * 0.05, len, s * 0.1);
        // The sail's wooden stock down its middle.
        ctx.strokeStyle = "#7a4a2a";
        ctx.beginPath();
        ctx.moveTo(s * 0.03, 0);
        ctx.lineTo(s * 0.03 + len, 0);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.strokeRect(s * 0.03, -s * 0.05, len, s * 0.1);
        ctx.restore();
      }
      blob(ctx, x, hubY, s * 0.04, "#2b2320");
      break;
    }
    case "cannon": {
      // Pip's Seed Cannon: a fat barrel on a cart, sacks of seed potatoes beside it.
      const wide = spec === 0 ? 0.13 : 0.09;
      blob(ctx, x - s * 0.24, base - s * 0.08, s * 0.1, "#c9a66b");
      blob(ctx, x - s * 0.15, base - s * 0.05, s * 0.08, "#b8923e");
      rr(ctx, x - s * 0.2, base - s * 0.2, s * 0.4, s * 0.12, s * 0.03, "#8a5a35");
      ctx.save();
      ctx.translate(x, base - s * 0.24);
      ctx.rotate(-0.55 - kick * 0.2);
      const barrels = spec === 1 ? 3 : 1;
      for (let i = 0; i < barrels; i++) {
        const off = (i - (barrels - 1) / 2) * s * 0.09;
        rr(ctx, -s * 0.06, off - s * wide, s * (0.42 - kick * 0.06), s * wide * 2, s * 0.04, spec === 0 ? "#d9822b" : "#5c6066");
      }
      for (let i = 0; i < tier; i++) {
        ctx.fillStyle = "#d4ae58";
        ctx.fillRect(s * (0.08 + i * 0.08), -s * wide, s * 0.03, s * wide * 2);
      }
      ctx.restore();
      ctx.fillStyle = "#5e3d22";
      for (const wx of [-0.13, 0.13]) {
        ctx.beginPath();
        ctx.arc(x + s * wx, base - s * 0.06, s * 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case "mast": {
      // Plan item 163: a red-and-white banded lattice mast over a green equipment hut (it was a grey line drawing).
      rr(ctx, x + s * 0.06, base - s * 0.16, s * 0.2, s * 0.16, s * 0.02, "#5f8f3f");
      rr(ctx, x + s * 0.04, base - s * 0.2, s * 0.24, s * 0.05, s * 0.02, "#3f6e33");
      const legW = Math.max(2.2, s * 0.05);
      for (let i = 0; i < 4; i++) {
        const y0 = base - (i * s * 0.85) / 4;
        const y1 = base - ((i + 1) * s * 0.85) / 4;
        const w0 = s * 0.18 * (1 - i / 4);
        const w1 = s * 0.18 * (1 - (i + 1) / 4);
        ctx.strokeStyle = INK;
        ctx.lineWidth = legW + lw(s) * 1.2;
        ctx.beginPath();
        ctx.moveTo(x - w0, y0);
        ctx.lineTo(x - w1, y1);
        ctx.moveTo(x + w0, y0);
        ctx.lineTo(x + w1, y1);
        ctx.stroke();
        ctx.strokeStyle = i % 2 ? "#f6efe0" : "#c8452f";
        ctx.lineWidth = legW;
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, s * 0.02);
      ctx.beginPath();
      for (let i = 1; i < 4; i++) {
        const yy = base - i * s * 0.2;
        const w = s * 0.18 * (1 - (i * 0.2) / 0.85);
        ctx.moveTo(x - w, yy);
        ctx.lineTo(x + w, yy);
        ctx.moveTo(x - w, yy);
        ctx.lineTo(x + w * 0.75, yy - s * 0.2);
      }
      ctx.stroke();
      ctx.lineWidth = lw(s);
      // A dish on the mast.
      ctx.fillStyle = "#f6efe0";
      ctx.beginPath();
      ctx.ellipse(x - s * 0.1, base - s * 0.55, s * 0.04, s * 0.08, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const blink = Math.sin(t * 4) > 0;
      const lamp = spec === 1 ? (Math.sin(t * 8) > 0 ? "#ff3b30" : "#ffb3ad") : blink ? "#d95f3b" : "#7a2f1f";
      blob(ctx, x, base - s * 0.88, s * 0.05, lamp);
      if (spec === 0) {
        ctx.fillStyle = INK;
        ctx.fillRect(x + s * 0.02, base - s * 0.82, s * 0.16, s * 0.1);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(x + s * 0.1, base - s * 0.77, s * 0.025, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = spec === 1 ? "rgba(255,59,48,0.7)" : "rgba(217,95,59,0.6)";
      const n = Math.min(tier, 3);
      for (let i = 1; i <= n; i++) {
        const ph = (t * 0.8 + i / n) % 1;
        ctx.globalAlpha = 1 - ph;
        ctx.beginPath();
        ctx.arc(x, base - s * 0.88, s * (0.1 + ph * 0.3), -0.85 * Math.PI, -0.15 * Math.PI);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = INK;
      break;
    }
    case "tent": {
      const cloth = spec === 1 ? "#f2e6c8" : "#fffbe6";
      ctx.fillStyle = cloth;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.36, base);
      ctx.lineTo(x, base - s * 0.62);
      ctx.lineTo(x + s * 0.36, base);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e7dcc4";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.08, base);
      ctx.lineTo(x, base - s * 0.3);
      ctx.lineTo(x + s * 0.08, base);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#4f9a76";
      ctx.fillRect(x - s * 0.035, base - s * 0.5, s * 0.07, s * 0.16);
      ctx.fillRect(x - s * 0.08, base - s * 0.455, s * 0.16, s * 0.07);
      if (spec === 1) {
        rr(ctx, x + s * 0.24, base - s * 0.26, s * 0.16, s * 0.24, s * 0.04, "#b8bcc2");
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        for (let i = 0; i < 2; i++) {
          const ph = (t * 0.6 + i * 0.5) % 1;
          ctx.globalAlpha = 1 - ph;
          ctx.beginPath();
          ctx.moveTo(x + s * 0.32, base - s * 0.3 - ph * s * 0.25);
          ctx.quadraticCurveTo(x + s * 0.36, base - s * 0.36 - ph * s * 0.25, x + s * 0.3, base - s * 0.42 - ph * s * 0.25);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = INK;
      }
      if (spec === 0) {
        ctx.fillStyle = "#c4433a";
        ctx.beginPath();
        ctx.moveTo(x, base - s * 0.62);
        ctx.lineTo(x, base - s * 0.82);
        ctx.lineTo(x + s * 0.14, base - s * 0.76);
        ctx.lineTo(x, base - s * 0.72);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case "court": {
      const stone = spec === 0 ? "#e6dcc6" : "#ece6da";
      // Plan item 52: a tall portico on two steps, its columns standing clear (it read as the barn at phone size).
      rr(ctx, x - s * 0.4, base - s * 0.06, s * 0.8, s * 0.06, s * 0.01, "#cfc5af");
      rr(ctx, x - s * 0.32, base - s * 0.12, s * 0.64, s * 0.06, s * 0.01, "#d8cfba");
      ctx.fillStyle = stone;
      for (let i = 0; i < 4; i++) rr(ctx, x - s * 0.26 + i * s * 0.16, base - s * 0.56, s * 0.06, s * 0.44, s * 0.01, stone);
      ctx.fillStyle = stone;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.34, base - s * 0.56);
      ctx.lineTo(x, base - s * 0.8);
      ctx.lineTo(x + s * 0.34, base - s * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Scales, which swing as it serves.
      ctx.save();
      ctx.translate(x, base - s * 0.66);
      ctx.rotate(kick * 0.4 + Math.sin(t) * 0.05);
      ctx.strokeStyle = "#a07a2a";
      ctx.beginPath();
      ctx.moveTo(-s * 0.09, 0);
      ctx.lineTo(s * 0.09, 0);
      ctx.stroke();
      ctx.fillStyle = "#d4ae58";
      ctx.beginPath();
      ctx.arc(-s * 0.09, s * 0.03, s * 0.03, 0, Math.PI);
      ctx.arc(s * 0.09, s * 0.03, s * 0.03, 0, Math.PI);
      ctx.fill();
      ctx.restore();
      if (spec === 1) {
        ctx.fillStyle = "#fff";
        for (let i = 0; i < 3; i++) rr(ctx, x + s * (0.28 + i * 0.03), base - s * (0.3 + i * 0.05), s * 0.12, s * 0.15, s * 0.01, "#fffdf6");
      }
      if (spec === 0) {
        ctx.fillStyle = "#d4ae58";
        ctx.beginPath();
        ctx.arc(x, base - s * 0.84, s * 0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case "hall": {
      // Plan item 52: a long, low hall under a shallow roof, its banner high on a pole (it read as the court).
      // Its clock tower at the right end.
      rr(ctx, x + s * 0.2, base - s * 0.7, s * 0.16, s * 0.7, s * 0.02, "#a65e40");
      ctx.fillStyle = "#4d3420";
      ctx.beginPath();
      ctx.moveTo(x + s * 0.17, base - s * 0.7);
      ctx.lineTo(x + s * 0.28, base - s * 0.86);
      ctx.lineTo(x + s * 0.39, base - s * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      blob(ctx, x + s * 0.28, base - s * 0.58, s * 0.05, "#f4ede1");
      rr(ctx, x - s * 0.42, base - s * 0.3, s * 0.64, s * 0.3, s * 0.03, "#b36a4a");
      ctx.strokeStyle = "rgba(0,0,0,0.15)";
      for (let i = 1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x - s * 0.42, base - i * s * 0.1);
        ctx.lineTo(x + s * 0.22, base - i * s * 0.1);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.fillStyle = "#6b4a2b";
      ctx.beginPath();
      ctx.moveTo(x - s * 0.48, base - s * 0.28);
      ctx.lineTo(x - s * 0.32, base - s * 0.42);
      ctx.lineTo(x + s * 0.2, base - s * 0.42);
      ctx.lineTo(x + s * 0.2, base - s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      rr(ctx, x - s * 0.17, base - s * 0.22, s * 0.14, s * 0.22, s * 0.04, "#f4ede1");
      // A union banner, waving.
      const banner = spec === 0 ? "#c4433a" : spec === 1 ? "#d4ae58" : "#3f6fb5";
      ctx.fillStyle = banner;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.34, base - s * 0.7);
      for (let i = 0; i <= 4; i++) ctx.lineTo(x + s * (-0.34 + i * 0.05), base - s * 0.7 + Math.sin(t * 4 + i) * s * 0.015);
      ctx.lineTo(x - s * 0.14, base - s * 0.57);
      for (let i = 4; i >= 0; i--) ctx.lineTo(x + s * (-0.34 + i * 0.05), base - s * 0.57 + Math.sin(t * 4 + i) * s * 0.015);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - s * 0.34, base - s * 0.4);
      ctx.lineTo(x - s * 0.34, base - s * 0.74);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();

  if (look.path) {
    drawPathParts(ctx, kind, look.path, x, base, s, t, kick);
    pathPips(ctx, look.path, x, base, s);
    return;
  }

  // Tier: gold studs below; tier 4 wears its specialisation's rosette.
  if (tier >= 2 && tier <= 3) {
    for (let i = 0; i < tier; i++) {
      const sx = x + (i - (tier - 1) / 2) * s * 0.12;
      ctx.fillStyle = "#f2c94c";
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, s * 0.02);
      ctx.beginPath();
      star(ctx, sx, base + s * 0.08, s * 0.045);
      ctx.fill();
      ctx.stroke();
    }
  } else if (tier === 4 && spec !== null) {
    const rx = x + s * 0.3;
    const ry = base - s * 0.02;
    ctx.fillStyle = SPEC_COLOURS[spec];
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 ? s * 0.07 : s * 0.09;
      ctx.lineTo(rx + Math.cos(a) * r, ry + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f2c94c";
    ctx.beginPath();
    star(ctx, rx, ry, s * 0.045);
    ctx.fill();
  }
}

// ---- upgrade paths (Hedgerow 2 M4): a part for every tier bought, and a silhouette for each tier 3 ----

/** Path colours: A, B, C (the sheet's column tops, the pips under a tower, the 3D plinth's glow). */
export const PATH_COLOURS = ["#d4543c", "#3f7fd0", "#4f9a3e"];

/** Which old specialisation body a path tower's tier 3 wears, if any. */
function pathSpecLook(kind: TowerKind, path: readonly number[]): 0 | 1 | null {
  const top = path.findIndex((n) => n >= 3);
  if (top < 0) return null;
  const map: Partial<Record<TowerKind, Array<0 | 1 | null>>> = {
    scarecrow: [1, null, null],
    hedgerow: [0, 1, null],
    beehive: [0, 1, null],
    cannon: [0, 1, null],
    mast: [0, null, 1],
  };
  return map[kind]?.[top] ?? null;
}

/** Under the tower: one pip per tier bought, in its path's colour; a tier 3 is a diamond. */
function pathPips(ctx: C, path: readonly number[], x: number, base: number, s: number): void {
  const pips: Array<{ c: string; big: boolean }> = [];
  path.forEach((n, i) => {
    for (let k = 0; k < n; k++) pips.push({ c: PATH_COLOURS[i]!, big: k === 2 });
  });
  if (!pips.length) return;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, s * 0.018);
  pips.forEach((p, k) => {
    const px = x + (k - (pips.length - 1) / 2) * s * 0.1;
    const py = base + s * 0.08;
    const r = s * (p.big ? 0.05 : 0.033);
    ctx.fillStyle = p.c;
    ctx.beginPath();
    if (p.big) {
      ctx.moveTo(px, py - r);
      ctx.lineTo(px + r, py);
      ctx.lineTo(px, py + r);
      ctx.lineTo(px - r, py);
      ctx.closePath();
    } else ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}

function crowAt(ctx: C, cx: number, cy: number, s: number, side: number, colour = "#1d1b22"): void {
  blob(ctx, cx, cy, s * 0.06, colour);
  ctx.fillStyle = "#f2c94c";
  ctx.beginPath();
  ctx.moveTo(cx + side * s * 0.05, cy);
  ctx.lineTo(cx + side * s * 0.1, cy + s * 0.01);
  ctx.lineTo(cx + side * s * 0.05, cy + s * 0.02);
  ctx.fill();
}

function flowerAt(ctx: C, fx: number, fy: number, r: number, petal: string, heart = "#f2c94c"): void {
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(fx + Math.cos(a) * r, fy + Math.sin(a) * r, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(fx, fy, r * 0.7, 0, Math.PI * 2);
  ctx.fill();
}

/** A heap of cut thorn on the lane (Blackthorn's piles), `k` its size from 0 to 1. */
export function drawThornPile(ctx: C, x: number, y: number, s: number, k = 1): void {
  ctx.save();
  ctx.lineWidth = Math.max(1.2, s * 0.022);
  ctx.strokeStyle = INK;
  ctx.fillStyle = "#5b4330";
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.02, s * 0.2 * k, s * 0.08 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#e9e1cf";
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI + (i / 6) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * s * 0.08 * k, y);
    ctx.lineTo(x + Math.cos(a) * s * 0.2 * k, y + Math.sin(a) * s * 0.14 * k);
    ctx.stroke();
  }
  ctx.restore();
}

/** Every tier bought shows: crows, hats, bales, flowers, barrels; a tier 3 changes the outline. */
function drawPathParts(ctx: C, kind: TowerKind, path: readonly number[], x: number, base: number, s: number, t: number, kick: number): void {
  const [a = 0, b = 0, c = 0] = path;
  ctx.save();
  ctx.lineWidth = lw(s);
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  switch (kind) {
    case "scarecrow": {
      // Flock: a crow per tier on the arms; Crow Caller adds one on the hat and two circling overhead.
      if (a >= 1 && a < 3) crowAt(ctx, x - s * 0.3, base - s * 0.55 + Math.sin(t * 4) * s * 0.01, s, -1);
      if (a === 2) crowAt(ctx, x + s * 0.3, base - s * 0.55 + Math.sin(t * 4 + 1) * s * 0.01, s, 1);
      if (a >= 3) {
        crowAt(ctx, x + s * 0.05, base - s * 0.95, s, 1);
        for (let i = 0; i < 2; i++) {
          const ang = t * 2.2 + i * Math.PI;
          crowAt(ctx, x + Math.cos(ang) * s * 0.36, base - s * 1.08 + Math.sin(ang * 1.4) * s * 0.06, s * 0.8, Math.cos(ang) > 0 ? 1 : -1);
        }
      }
      // Lookout: a taller hat, then lantern eyes; Hawk Post a perch with a hawk, taller than anything near.
      if (b >= 1) rr(ctx, x - s * 0.08, base - s * 1.02, s * 0.16, s * 0.14, s * 0.03, "#e2c06a");
      if (b >= 2) {
        ctx.fillStyle = "#ffd23f";
        ctx.shadowColor = "#ffd23f";
        ctx.shadowBlur = s * 0.12;
        ctx.beginPath();
        ctx.arc(x - s * 0.045, base - s * 0.67, s * 0.028, 0, Math.PI * 2);
        ctx.arc(x + s * 0.045, base - s * 0.67, s * 0.028, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        rr(ctx, x + s * 0.3, base - s * 0.48, s * 0.07, s * 0.09, s * 0.02, "#ffd27a");
      }
      if (b >= 3) {
        rr(ctx, x + s * 0.36, base - s * 1.2, s * 0.05, s * 1.2, s * 0.02, "#7a5634");
        rr(ctx, x + s * 0.26, base - s * 1.2, s * 0.25, s * 0.04, s * 0.02, "#7a5634");
        const flap = Math.sin(t * 3) * s * 0.03;
        ctx.fillStyle = "#7a4f2a";
        ctx.beginPath();
        ctx.ellipse(x + s * 0.39, base - s * 1.29, s * 0.07, s * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + s * 0.33, base - s * 1.3);
        ctx.lineTo(x + s * 0.2, base - s * 1.22 - flap);
        ctx.lineTo(x + s * 0.33, base - s * 1.24);
        ctx.moveTo(x + s * 0.45, base - s * 1.3);
        ctx.lineTo(x + s * 0.58, base - s * 1.22 - flap);
        ctx.lineTo(x + s * 0.45, base - s * 1.24);
        ctx.fill();
        ctx.stroke();
        blob(ctx, x + s * 0.4, base - s * 1.4, s * 0.04, "#f4ede1");
        ctx.fillStyle = "#f2c94c";
        ctx.beginPath();
        ctx.moveTo(x + s * 0.43, base - s * 1.41);
        ctx.lineTo(x + s * 0.48, base - s * 1.39);
        ctx.lineTo(x + s * 0.43, base - s * 1.37);
        ctx.fill();
      }
      // Scythe: straw at the wrists, a turnip in each hand, then a scythe and the ring it cuts.
      if (c >= 1) {
        ctx.strokeStyle = "#e2c06a";
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x + side * s * 0.34, base - s * 0.48);
          ctx.lineTo(x + side * s * 0.42, base - s * 0.42);
          ctx.moveTo(x + side * s * 0.34, base - s * 0.48);
          ctx.lineTo(x + side * s * 0.43, base - s * 0.5);
          ctx.stroke();
        }
        ctx.strokeStyle = INK;
      }
      if (c === 2)
        for (const side of [-1, 1]) {
          blob(ctx, x + side * s * 0.38, base - s * 0.5 - kick * s * 0.05, s * 0.05, "#efe2f0");
          ctx.fillStyle = "#8e4a93";
          ctx.beginPath();
          ctx.arc(x + side * s * 0.38, base - s * 0.48, s * 0.03, 0, Math.PI);
          ctx.fill();
        }
      if (c >= 3) {
        ctx.save();
        ctx.translate(x, base - s * 0.5);
        ctx.rotate(t * 5);
        rr(ctx, -s * 0.03, -s * 0.5, s * 0.05, s * 0.6, s * 0.02, "#8a5a35");
        ctx.fillStyle = "#c9d1d8";
        ctx.beginPath();
        ctx.moveTo(-s * 0.02, -s * 0.5);
        ctx.quadraticCurveTo(s * 0.3, -s * 0.56, s * 0.38, -s * 0.36);
        ctx.quadraticCurveTo(s * 0.22, -s * 0.46, -s * 0.02, -s * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = "rgba(226,192,106,0.5)";
        ctx.beginPath();
        ctx.ellipse(x, base - s * 0.2, s * 0.5, s * 0.16, 0, t * 5, t * 5 + Math.PI * 1.2);
        ctx.stroke();
      }
      break;
    }
    case "hedgerow": {
      // Blackthorn: thorns, then a pile at the foot, then tall hawthorn spikes.
      ctx.strokeStyle = "#e9e1cf";
      if (a >= 1 && a < 3)
        for (let i = 0; i < 4; i++) {
          const ang = -Math.PI * (0.15 + i * 0.23);
          const cx = x + Math.cos(ang) * s * 0.3;
          const cy = base - s * 0.24 + Math.sin(ang) * s * 0.2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * s * 0.08, cy + Math.sin(ang) * s * 0.08);
          ctx.stroke();
        }
      if (a >= 3)
        for (let i = 0; i < 5; i++) {
          const sx = x + (i - 2) * s * 0.12;
          ctx.beginPath();
          ctx.moveTo(sx, base - s * 0.42);
          ctx.lineTo(sx + (i - 2) * s * 0.03, base - s * 0.72 - (i % 2) * s * 0.08);
          ctx.stroke();
        }
      ctx.strokeStyle = INK;
      if (a >= 2) drawThornPile(ctx, x + s * 0.32, base - s * 0.02, s * 0.8, a >= 3 ? 1 : 0.7);
      // Bramble Maze: berries, a wider hedge, then low maze walls in front.
      if (b >= 1) {
        ctx.fillStyle = "#5b2a5e";
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.arc(x - s * 0.22 + i * s * 0.11, base - s * 0.34 + ((i * 5) % 3) * s * 0.05, s * 0.03, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (b >= 2) for (const side of [-1, 1]) blob(ctx, x + side * s * 0.38, base - s * 0.14, s * 0.13, "#3f6e33");
      if (b >= 3) {
        ctx.fillStyle = "#2f5a2a";
        for (const [wx, wy, ww, wh] of [
          [-0.45, 0.02, 0.32, 0.08],
          [-0.45, -0.06, 0.08, 0.16],
          [0.13, 0.02, 0.32, 0.08],
          [0.37, -0.06, 0.08, 0.16],
        ] as const) {
          ctx.beginPath();
          ctx.roundRect(x + wx * s, base + wy * s - s * 0.08, ww * s, wh * s, s * 0.03);
          ctx.fill();
          ctx.stroke();
        }
      }
      // Haybale: a square bale, then a round one, then the farm tractor.
      if (c >= 1) {
        rr(ctx, x - s * 0.46, base - s * 0.14, s * 0.2, s * 0.13, s * 0.02, "#d8b45a");
        ctx.strokeStyle = "#a8802f";
        ctx.beginPath();
        ctx.moveTo(x - s * 0.4, base - s * 0.14);
        ctx.lineTo(x - s * 0.4, base - s * 0.01);
        ctx.moveTo(x - s * 0.32, base - s * 0.14);
        ctx.lineTo(x - s * 0.32, base - s * 0.01);
        ctx.stroke();
        ctx.strokeStyle = INK;
      }
      if (c >= 2) {
        blob(ctx, x + s * 0.36, base - s * 0.1, s * 0.11, "#e2c06a");
        ctx.strokeStyle = "#a8802f";
        ctx.beginPath();
        ctx.arc(x + s * 0.36, base - s * 0.1, s * 0.06, 0, Math.PI * 1.6);
        ctx.stroke();
        ctx.strokeStyle = INK;
      }
      if (c >= 3) {
        const tx = x - s * 0.05 + kick * s * 0.05;
        rr(ctx, tx - s * 0.2, base - s * 0.2, s * 0.3, s * 0.13, s * 0.03, "#c4433a");
        rr(ctx, tx - s * 0.06, base - s * 0.33, s * 0.15, s * 0.14, s * 0.02, "#c4433a");
        ctx.fillStyle = "#bfe8ff";
        ctx.fillRect(tx - s * 0.03, base - s * 0.3, s * 0.09, s * 0.07);
        rr(ctx, tx - s * 0.17, base - s * 0.34, s * 0.03, s * 0.14, s * 0.01, "#3b3f44");
        blob(ctx, tx + s * 0.06, base - s * 0.07, s * 0.09, "#2b2320");
        blob(ctx, tx - s * 0.15, base - s * 0.05, s * 0.055, "#2b2320");
      }
      break;
    }
    case "beehive": {
      // Killer Bees: a red band, a drop of venom, then the queen's crown (the body).
      if (a >= 1) {
        ctx.strokeStyle = "#c4433a";
        ctx.lineWidth = Math.max(2, s * 0.045);
        ctx.beginPath();
        ctx.moveTo(x - s * 0.2, base - s * 0.29);
        ctx.quadraticCurveTo(x, base - s * 0.25, x + s * 0.2, base - s * 0.29);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = lw(s);
      }
      if (a >= 2) {
        ctx.fillStyle = "#7fc46a";
        ctx.beginPath();
        ctx.moveTo(x, base - s * 0.08);
        ctx.quadraticCurveTo(x + s * 0.04, base, x, base + s * 0.03);
        ctx.quadraticCurveTo(x - s * 0.04, base, x, base - s * 0.08);
        ctx.fill();
        ctx.stroke();
      }
      if (a >= 3) for (let i = 0; i < 3; i++) blob(ctx, x + Math.cos(t * 3 + i * 2) * s * 0.42, base - s * 0.5 + Math.sin(t * 4 + i) * s * 0.12, s * 0.03, "#d9433a");
      // Honey: a flower, honey dripping (the body), then a honey marsh round the stand.
      if (b >= 1) flowerAt(ctx, x - s * 0.34, base - s * 0.04, s * 0.03, "#c46ad9");
      if (b >= 3) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = "#f0b429";
        ctx.beginPath();
        ctx.ellipse(x, base + s * 0.02, s * 0.5, s * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgba(160,110,20,0.8)";
        ctx.stroke();
        ctx.strokeStyle = INK;
      }
      // Scent: wings on the hive, a ring of flowers, then two sunflowers taller than the hive.
      if (c >= 1)
        for (const side of [-1, 1]) {
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.beginPath();
          ctx.ellipse(x + side * s * 0.27, base - s * 0.42 + Math.sin(t * 20) * s * 0.01, s * 0.08, s * 0.045, side * 0.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      if (c >= 2) for (const [fx, col] of [[-0.36, "#e8748b"], [0.34, "#7fa0e8"], [0.24, "#f4ede1"]] as const) flowerAt(ctx, x + fx * s, base - s * 0.02, s * 0.03, col);
      if (c >= 3)
        for (const side of [-1, 1]) {
          ctx.strokeStyle = "#3f7a4a";
          ctx.lineWidth = Math.max(2, s * 0.03);
          ctx.beginPath();
          ctx.moveTo(x + side * s * 0.4, base);
          ctx.lineTo(x + side * s * 0.42, base - s * 0.8);
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.lineWidth = lw(s);
          flowerAt(ctx, x + side * s * 0.42, base - s * 0.84, s * 0.06, "#f2c94c", "#6b4a2b");
        }
      break;
    }
    case "cannon": {
      // Big Shells: a brass band, a stack of shells, then the pumpkin barrel (the body) and a pumpkin.
      if (a >= 1) {
        ctx.fillStyle = "#d4ae58";
        ctx.beginPath();
        ctx.arc(x + s * 0.05, base - s * 0.34, s * 0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (a >= 2) for (const [px, py] of [[0.28, -0.04], [0.38, -0.04], [0.33, -0.12]] as const) blob(ctx, x + px * s, base + py * s, s * 0.05, a >= 3 ? "#e98a2b" : "#b08a5a");
      // Flak: a hopper, an anti-air barrel pointing up, then Scatter Shot's three barrels (the body).
      if (b >= 1) rr(ctx, x - s * 0.1, base - s * 0.42, s * 0.14, s * 0.12, s * 0.02, "#8a5a35");
      if (b >= 2) {
        ctx.save();
        ctx.translate(x - s * 0.18, base - s * 0.2);
        ctx.rotate(-1.35);
        rr(ctx, 0, -s * 0.03, s * 0.3, s * 0.06, s * 0.02, "#5c6066");
        ctx.restore();
      }
      // Wrecker: a longer barrel, iron bands, then a wrecking ball swinging from a crane arm.
      if (c >= 1) {
        ctx.save();
        ctx.translate(x, base - s * 0.24);
        ctx.rotate(-0.55 - kick * 0.2);
        rr(ctx, s * 0.36, -s * 0.06, s * 0.14, s * 0.12, s * 0.03, "#5c6066");
        if (c >= 2) {
          ctx.fillStyle = "#2b2320";
          ctx.fillRect(s * 0.18, -s * 0.09, s * 0.03, s * 0.18);
          ctx.fillRect(s * 0.3, -s * 0.09, s * 0.03, s * 0.18);
        }
        ctx.restore();
      }
      if (c >= 3) {
        rr(ctx, x - s * 0.32, base - s * 0.95, s * 0.05, s * 0.95, s * 0.02, "#c9a14a");
        rr(ctx, x - s * 0.32, base - s * 0.95, s * 0.5, s * 0.05, s * 0.02, "#c9a14a");
        const sw = Math.sin(t * 2) * 0.35;
        const bx = x + s * 0.12 + Math.sin(sw) * s * 0.4;
        const by = base - s * 0.9 + Math.cos(sw) * s * 0.4;
        ctx.beginPath();
        ctx.moveTo(x + s * 0.12, base - s * 0.9);
        ctx.lineTo(bx, by);
        ctx.stroke();
        blob(ctx, bx, by, s * 0.1, "#3b3f44");
        shine(ctx, bx - s * 0.03, by - s * 0.03, s * 0.03, s * 0.02);
      }
      break;
    }
    case "mast": {
      // Pirate Radio: a taller aerial, a pirate flag, then a broadcast dish and bigger waves.
      if (a >= 1) {
        ctx.strokeStyle = "#5a5e63";
        ctx.beginPath();
        ctx.moveTo(x, base - s * 0.9);
        ctx.lineTo(x, base - s * 1.15);
        ctx.stroke();
        ctx.strokeStyle = INK;
        blob(ctx, x, base - s * 1.16, s * 0.025, "#d95f3b");
      }
      if (a >= 2) {
        rr(ctx, x - s * 0.26, base - s * 0.78, s * 0.2, s * 0.13, s * 0.01, "#1d1b22");
        ctx.fillStyle = "#f4ede1";
        ctx.beginPath();
        ctx.arc(x - s * 0.16, base - s * 0.73, s * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }
      if (a >= 3) {
        ctx.fillStyle = "#d9dde2";
        ctx.beginPath();
        ctx.ellipse(x + s * 0.12, base - s * 0.55, s * 0.16, s * 0.2, -0.4, -Math.PI / 2, Math.PI / 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "rgba(217,95,59,0.5)";
        for (let i = 1; i <= 2; i++) {
          const ph = (t * 0.6 + i / 2) % 1;
          ctx.beginPath();
          ctx.arc(x, base - s * 1.15, s * (0.2 + ph * 0.5), -0.9 * Math.PI, -0.1 * Math.PI);
          ctx.stroke();
        }
        ctx.strokeStyle = INK;
      }
      // Clinic: a red cross flag, a white tent at the foot, then a ward with its lamp lit.
      if (b >= 1) {
        rr(ctx, x + s * 0.03, base - s * 0.98, s * 0.16, s * 0.11, s * 0.01, "#ffffff");
        ctx.fillStyle = "#d9433a";
        ctx.fillRect(x + s * 0.095, base - s * 0.965, s * 0.03, s * 0.08);
        ctx.fillRect(x + s * 0.07, base - s * 0.94, s * 0.08, s * 0.03);
      }
      if (b >= 2) {
        ctx.fillStyle = "#fffbe6";
        ctx.beginPath();
        ctx.moveTo(x - s * 0.46, base);
        ctx.lineTo(x - s * 0.33, base - s * 0.24);
        ctx.lineTo(x - s * 0.2, base);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      if (b >= 3) {
        ctx.fillStyle = "#fffbe6";
        ctx.beginPath();
        ctx.moveTo(x + s * 0.2, base);
        ctx.lineTo(x + s * 0.36, base - s * 0.3);
        ctx.lineTo(x + s * 0.52, base);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#d9433a";
        ctx.fillRect(x + s * 0.345, base - s * 0.17, s * 0.03, s * 0.09);
        ctx.fillRect(x + s * 0.32, base - s * 0.14, s * 0.08, s * 0.03);
      }
      // Siren: a loudhailer, a blue light, then a bell in a frame up top.
      if (c >= 1) {
        ctx.fillStyle = "#9aa0a6";
        ctx.beginPath();
        ctx.moveTo(x - s * 0.02, base - s * 0.62);
        ctx.lineTo(x - s * 0.2, base - s * 0.7);
        ctx.lineTo(x - s * 0.2, base - s * 0.54);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      if (c >= 2) blob(ctx, x + s * 0.1, base - s * 0.42, s * 0.04, Math.sin(t * 8) > 0 ? "#3f7fd0" : "#a9c8ff");
      if (c >= 3) {
        ctx.strokeStyle = "#7a5634";
        ctx.lineWidth = Math.max(2, s * 0.03);
        ctx.beginPath();
        ctx.moveTo(x - s * 0.14, base - s * 0.92);
        ctx.lineTo(x - s * 0.14, base - s * 1.12);
        ctx.lineTo(x + s * 0.14, base - s * 1.12);
        ctx.lineTo(x + s * 0.14, base - s * 0.92);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = lw(s);
        const sw = Math.sin(t * 6) * 0.3;
        ctx.save();
        ctx.translate(x, base - s * 1.1);
        ctx.rotate(sw);
        ctx.fillStyle = "#d4ae58";
        ctx.beginPath();
        ctx.moveTo(-s * 0.07, s * 0.12);
        ctx.quadraticCurveTo(-s * 0.06, 0, 0, 0);
        ctx.quadraticCurveTo(s * 0.06, 0, s * 0.07, s * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

export function star(ctx: C, x: number, y: number, r: number): void {
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr2 = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rr2;
    const py = y + Math.sin(a) * rr2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

// ---- enemies ----

export interface EnemyLook {
  kind: EnemyKind;
  /** 1 = facing right. */
  facing: 1 | -1;
  /** Seconds since it was last hit (a white flash). */
  hit: number;
  ghost: boolean;
  /** Animation phase, so a column of vans doesn't bob in step. */
  phase: number;
  /** Reduced motion: no squash on a hit (the flash stays). */
  still?: boolean;
  /** Bubble wrap left (0 = popped; undefined = whole). */
  shield?: number;
  /** Plan item 285: on an up or down run of the lane a vehicle is drawn from above, nose along the lane. */
  heading?: "up" | "down";
  /** Plan item 749: a Hollowell Fleet level (act 2 on): every vehicle with a from-above view is drawn from above on
   *  a level run too, nose along its travel, as the Fleet rungs are, so the convoy is one top-down picture. */
  above?: boolean;
}

/**
 * Plan item 707: the Fleet's lane rungs are drawn from above on every run, one silhouette a class: its length and
 * width (wheels included) as shares of its scale. Each class's length-to-width ratio is 20%+ from every other's
 * (a scooter, a long box lorry, a pickup, a high-roof van, a delivery van, a stubby hatchback), so a column reads as
 * a convoy of different vehicles, not a row of capsules. Body colours are the rungs' own (RUNGS[k].colour).
 */
export const FLEET_TOP: Partial<Record<EnemyKind, { len: number; wid: number; body: string }>> = {
  courier: { len: 0.5, wid: 0.145, body: "#5ec0a8" },
  lorry: { len: 0.82, wid: 0.3, body: "#1f4a92" },
  pickup: { len: 0.6, wid: 0.27, body: "#4f9a3c" },
  sprinter: { len: 0.62, wid: 0.34, body: "#a040d0" },
  van: { len: 0.48, wid: 0.33, body: "#f4f6f8" },
  hatchback: { len: 0.38, wid: 0.32, body: "#e8b23a" },
};

/** Plan item 707: tyres at the body's corners, inside the class's width (`n` axles). */
function topWheels(ctx: C, L: number, W: number, n: number, s: number): void {
  // Plan item 749: tyres that stand proud of the body (a hair past its sides), with a pale hub line, so a vehicle
  // reads as standing on wheels and not as a coloured tile.
  for (let i = 0; i < n; i++) {
    const wx = -L / 2 + L * (n === 2 ? (i ? 0.78 : 0.2) : 0.14 + (i * 0.7) / (n - 1));
    for (const side of [-1, 1]) {
      const y0 = side > 0 ? W / 2 - s * 0.055 : -W / 2 - s * 0.01;
      ctx.fillStyle = "#2a2522";
      ctx.beginPath();
      ctx.roundRect(wx - s * 0.05, y0, s * 0.1, s * 0.065, s * 0.015);
      ctx.fill();
      ctx.fillStyle = "#8a8580";
      ctx.fillRect(wx - s * 0.012, y0 + s * 0.012, s * 0.024, s * 0.041);
    }
  }
}

/** Plan item 749: where each Fleet class's windscreen starts (a share of its length from the tail): the wing mirrors
 * stand there. */
const SCREEN_AT: Partial<Record<EnemyKind, number>> = { hatchback: 0.58, van: 0.74, sprinter: 0.74, pickup: 0.68, lorry: 0.9 };

/** Plan item 749: the body's volume from above: the far side in shade, a lit edge along the near one, and a wing
 * mirror each side of the windscreen. */
function topBody(ctx: C, kind: EnemyKind, L: number, bw: number, s: number): void {
  const x0 = -L / 2;
  ctx.fillStyle = "rgba(20,18,30,0.16)";
  ctx.beginPath();
  ctx.roundRect(x0 + s * 0.01, bw * 0.28, L - s * 0.02, bw * 0.2, s * 0.03);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(x0 + L * 0.06, -bw * 0.47, L * 0.88, bw * 0.06);
  const at = SCREEN_AT[kind];
  if (at === undefined) return;
  ctx.fillStyle = "#2b2b30";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(x0 + L * at, side > 0 ? bw / 2 - s * 0.005 : -bw / 2 - s * 0.035, s * 0.035, s * 0.04, s * 0.01);
    ctx.fill();
  }
}

/** Plan item 749: the class's livery down both flanks, from a to b along its length (shares, tail to nose). */
function flankStripes(ctx: C, x0: number, L: number, bw: number, a: number, b: number, colour: string): void {
  ctx.fillStyle = colour;
  for (const side of [-1, 1]) ctx.fillRect(x0 + L * a, side * bw * 0.415 - bw * 0.055, L * (b - a), bw * 0.11);
}

/** Plan item 707: a glazed panel (windscreen or rear window) across the body at x, w wide. */
function glass(ctx: C, x: number, w: number, W: number): void {
  ctx.fillStyle = "#a9d4e6";
  ctx.beginPath();
  ctx.roundRect(x, -W * 0.36, w, W * 0.72, Math.min(w, W) * 0.25);
  ctx.fill();
  ctx.stroke();
}

/** Plan item 707: a Fleet rung from above, nose to +x, centred on (0, 0); `s` is its drawn scale. */
function fleetTop(ctx: C, kind: EnemyKind, s: number): void {
  const f = FLEET_TOP[kind]!;
  const L = s * f.len;
  const W = s * f.wid;
  const x0 = -L / 2;
  const bw = W * 0.86;
  switch (kind) {
    case "courier": {
      // The scooter's deck and front wheel, the bars across, a parcel box behind the rider, the rider's helmet.
      rr(ctx, x0 + L * 0.05, -s * 0.025, L * 0.9, s * 0.05, s * 0.02, "#2b2b30");
      ctx.beginPath();
      ctx.moveTo(x0 + L * 0.86, -W / 2);
      ctx.lineTo(x0 + L * 0.86, W / 2);
      ctx.stroke();
      rr(ctx, x0, -W * 0.42, L * 0.3, W * 0.84, s * 0.015, "#c79a62");
      rr(ctx, x0 + L * 0.34, -W * 0.4, L * 0.3, W * 0.8, s * 0.03, f.body);
      blob(ctx, x0 + L * 0.58, 0, W * 0.34, "#3a3a3a");
      return;
    }
    case "hatchback": {
      topWheels(ctx, L, W, 2, s);
      rr(ctx, x0, -bw / 2, L, bw, s * 0.1, f.body);
      // Bonnet, windscreen, a dark roof, the rear screen: a stubby car, all glass and roof.
      // Plan item 749: a black flank stripe, the Hollowell runabout's go-faster livery.
      flankStripes(ctx, x0, L, bw, 0.06, 0.9, "#2b2b30");
      glass(ctx, x0 + L * 0.58, L * 0.14, bw);
      rr(ctx, x0 + L * 0.24, -bw * 0.34, L * 0.34, bw * 0.68, s * 0.04, "#2b2b30");
      glass(ctx, x0 + L * 0.1, L * 0.12, bw);
      break;
    }
    case "van": {
      topWheels(ctx, L, W, 2, s);
      rr(ctx, x0, -bw / 2, L, bw, s * 0.05, f.body);
      glass(ctx, x0 + L * 0.74, L * 0.1, bw);
      // The load roof, a teal stripe down each side of it (the delivery livery).
      ctx.fillStyle = "#1f8a8a";
      for (const side of [-1, 1]) ctx.fillRect(x0 + L * 0.06, side * bw * 0.3 - bw * 0.06, L * 0.62, bw * 0.12);
      // Plan item 749: the seam where the cab's roof meets the load box.
      ctx.beginPath();
      ctx.moveTo(x0 + L * 0.71, -bw * 0.46);
      ctx.lineTo(x0 + L * 0.71, bw * 0.46);
      ctx.stroke();
      break;
    }
    case "sprinter": {
      topWheels(ctx, L, W, 2, s);
      rr(ctx, x0, -bw / 2, L, bw, s * 0.05, f.body);
      // A short bonnet, the windscreen, then the long raised roof pod and its amber light bar (the 'Same-Day' van).
      rr(ctx, x0 + L * 0.86, -bw * 0.34, L * 0.14, bw * 0.68, s * 0.03, "#6d3aa8");
      glass(ctx, x0 + L * 0.74, L * 0.1, bw);
      // Plan item 749: the 'Same-Day' yellow down both flanks, under the pod.
      flankStripes(ctx, x0, L, bw, 0.04, 0.84, "#ffd23f");
      rr(ctx, x0 + L * 0.05, -bw * 0.34, L * 0.62, bw * 0.68, s * 0.03, "#a676e0");
      rr(ctx, x0 + L * 0.6, -bw * 0.3, L * 0.06, bw * 0.6, s * 0.01, "#ffd23f");
      // Plan item 905: a rush van's rear spoiler, wider than the body, so its outline parts from the pickup's (their
      // masks overlapped by 0.8 at a 24 px cell): a wing across the tail, its tips past both flanks.
      rr(ctx, x0 - s * 0.03, -bw / 2 - s * 0.06, L * 0.12, bw + s * 0.12, s * 0.02, "#6d3aa8");
      rr(ctx, x0 - s * 0.01, -bw / 2 - s * 0.04, L * 0.05, bw + s * 0.08, s * 0.01, "#ffd23f");
      break;
    }
    case "pickup": {
      topWheels(ctx, L, W, 2, s);
      // Plan item 749: its own outline, not a box: the bed full width, the cab a little narrower, the bonnet tapering
      // to the nose (its mask overlapped the high-roof van's by 0.84; now under 0.8).
      ctx.fillStyle = f.body;
      ctx.beginPath();
      ctx.moveTo(x0 + s * 0.03, -bw / 2);
      ctx.lineTo(x0 + L * 0.5, -bw / 2);
      ctx.lineTo(x0 + L * 0.5, -bw * 0.41);
      ctx.lineTo(x0 + L * 0.78, -bw * 0.41);
      ctx.quadraticCurveTo(x0 + L, -bw * 0.36, x0 + L, -bw * 0.08);
      ctx.lineTo(x0 + L, bw * 0.08);
      ctx.quadraticCurveTo(x0 + L, bw * 0.36, x0 + L * 0.78, bw * 0.41);
      ctx.lineTo(x0 + L * 0.5, bw * 0.41);
      ctx.lineTo(x0 + L * 0.5, bw / 2);
      ctx.lineTo(x0 + s * 0.03, bw / 2);
      ctx.quadraticCurveTo(x0, bw / 2, x0, bw / 2 - s * 0.03);
      ctx.lineTo(x0, -bw / 2 + s * 0.03);
      ctx.quadraticCurveTo(x0, -bw / 2, x0 + s * 0.03, -bw / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // The cab up front (roof and windscreen), the open bed behind with a crate in it.
      glass(ctx, x0 + L * 0.68, L * 0.08, bw);
      rr(ctx, x0 + L * 0.5, -bw * 0.36, L * 0.18, bw * 0.72, s * 0.03, "#3c7a2d");
      // Plan item 749: a white stripe down the bed's sides (its side view's livery).
      flankStripes(ctx, x0, L, bw, 0.03, 0.48, "#f4f6f8");
      rr(ctx, x0 + L * 0.04, -bw * 0.34, L * 0.42, bw * 0.68, s * 0.01, "#2f3a2a");
      rr(ctx, x0 + L * 0.1, -bw * 0.24, L * 0.18, bw * 0.48, s * 0.01, "#c79a62");
      break;
    }
    case "lorry": {
      topWheels(ctx, L, W, 3, s);
      // A white cab with its screen, a gap, then the long navy box with a blue rail down each side.
      rr(ctx, x0 + L * 0.8, -bw * 0.46, L * 0.2, bw * 0.92, s * 0.04, "#e9ecef");
      glass(ctx, x0 + L * 0.9, L * 0.05, bw);
      rr(ctx, x0, -bw / 2, L * 0.77, bw, s * 0.03, f.body);
      ctx.fillStyle = "#5ab0ff";
      for (const side of [-1, 1]) ctx.fillRect(x0 + L * 0.03, side * bw * 0.36 - bw * 0.05, L * 0.71, bw * 0.1);
      break;
    }
  }
  topBody(ctx, kind, L, bw, s);
  if (kind !== "lorry") {
    ctx.fillStyle = "#fff2a8";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(-x0 - s * 0.02, side * bw * 0.3, s * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Plan item 749: the gloss lies on the roof (centred 0.12 in, 0.3 wide, it ran out past the tail and the flank).
  shine(ctx, x0 + L * 0.32, -bw * 0.26, L * 0.2, bw * 0.08);
}

/** How big each enemy is drawn, relative to a van. */
/**
 * Plan item 285: the small vehicles' side-view lengths (cells), so the shortest reads 44 px long at D (28 on a phone).
 * Lengths from the hatchback's (0.44) up to a lorry's (0.9) map onto 0.69-1.1 of a cell: every one grows, the gaps
 * between kinds stay wide enough to keep their silhouettes apart (hedgerow-vehicles), the order holds (a hatchback is still the smallest, a truck still longer than a van), and the big ones keep
 * their size.
 */
const VEHICLE_LEN: Partial<Record<EnemyKind, number>> = {
  hatchback: 0.46,
  influencer: 0.46,
  rival: 0.5,
  pickup: 0.6,
  van: 0.62,
  phantom: 0.62,
  wrapped: 0.62,
  sprinter: 0.66,
  tender: 0.7,
  truck: 0.76,
  director: 0.8,
};
const SHORT = 0.437;
const LONG = 0.9;
/**
 * Plan item 672: the big rigs' drawn lengths (as a share of their scale) plus a sliver of road. On SLOT_LEN slots a
 * queue of box lorries down a north-south lane, two abreast, drew as one solid blue column (l34); the 3D view spaces
 * them by their model's length the same way (render3d GAP_3D).
 */
const RIG_LEN: Partial<Record<EnemyKind, number>> = { lorry: 0.98, steel: 0.98, artic: 1.0, transporter: 1.0, skip: 0.9 };
/** Plan item 684: the gap between two drawn vehicles nose to tail, as a share of their length. */
export const ROAD_GAP = 1.06;
/** Plan item 684: a vehicle's drawn length along the lane, in cells (its body, or a slot for the small fliers). */
export function drawnLen(k: EnemyKind): number {
  // Plan item 707: a Fleet rung's slot is its from-above length.
  const top = FLEET_TOP[k];
  if (top) return top.len * enemyScale(k);
  return Math.max(SLOT_LEN, VEHICLE_LEN[k] ?? 0, RIG_LEN[k] ?? 0) * enemyScale(k);
}
export function enemyScale(kind: EnemyKind): number {
  const base = baseEnemyScale(kind);
  const len = VEHICLE_LEN[kind];
  if (len === undefined) return base;
  const L = len * base;
  if (L >= LONG) return base;
  return (base * (0.69 + ((L - SHORT) * (1.1 - 0.69)) / (LONG - SHORT))) / L;
}

function baseEnemyScale(kind: EnemyKind): number {
  switch (kind) {
    case "drone":
      return 0.75;
    // Plan item 105: the smallest vehicles drawn 28 px long or more at D (20 on a phone) so they read on the lane.
    case "courier":
      return 1.0;
    case "hatchback":
      return 0.95;
    case "quad":
      return 0.85;
    case "lorry":
      return 1.15;
    case "steel":
    case "artic":
      return 1.2;
    case "transporter":
      return 1.25;
    case "skip":
      return 1.3;
    case "plantdozer":
      return 1.5;
    case "crane":
      return 1.6;
    case "execcar":
      return 1.25;
    case "borer":
      return 1.7;
    case "carrier":
      return 1.1;
    // Plan item 974: the dozer from above is 0.63 of its scale long: 23 px on l34's 37 px cells at 390, under the
    // 24 px that tells lorry types apart; 1.08 draws it 25.
    case "bulldozer":
      return 1.08;
    case "rival":
      return 1.15;
    case "influencer":
      return 0.95;
    case "lawyer":
    case "lobbyist":
      return 0.85;
    case "boss":
    case "convoy":
    case "megadozer":
    case "clinic":
    case "blimp":
      return 1.55;
    case "ship":
    case "swarm":
    case "bus":
    case "board":
      return 1.7;
    case "hollowcandor":
      return 2.1;
    case "candor":
      return 1.5;
    case "director":
    case "remnant":
      return 1.1;
    default:
      return 1;
  }
}

/** Height above the ground the sprite floats (flying things). */
export function enemyLift(kind: EnemyKind): number {
  return kind === "drone" || kind === "quad" ? 0.32 : kind === "carrier" ? 0.4 : kind === "blimp" ? 0.55 : kind === "candor" || kind === "hollowcandor" ? 0.15 : 0;
}

function wheel(ctx: C, x: number, y: number, r: number, spin: number): void {
  blob(ctx, x, y, r, "#2b2320");
  ctx.fillStyle = "#b9bec4";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2b2320";
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(spin) * r * 0.45, y + Math.sin(spin) * r * 0.45);
  ctx.lineTo(x - Math.cos(spin) * r * 0.45, y - Math.sin(spin) * r * 0.45);
  ctx.stroke();
}

interface VehicleOpts {
  len: number;
  h: number;
  body: string;
  cab?: string;
  stripe?: string;
  label?: string;
  labelColor?: string;
  wheels?: number;
  cabFront?: boolean;
}

/** Plan item 285: set while a vehicle on an up/down run is drawn, so `vehicle` draws it from above. */
let fromAbove = false;

/** Plan item 974: each from-above body's shaded copy, by kind and device size (built once, drawn as its side wall). */
const WALLS = new Map<string, HTMLCanvasElement>();
/** The side wall's height on screen, as a share of the body's scale. */
export const WALL_H = 0.1;
/** Off while a body's outline is measured (enemySilhouette): the wall is shared shading, not the body's shape. */
let wallsOn = true;
/**
 * Draws a from-above body's side wall: the body again, shaded, a little down the screen (toward the viewer of the
 * board's 3/4 view) under where the roof is about to be drawn. Works in any rotation: the offset is taken through
 * the current transform, so a van heading up, down or along the lane shows its wall on the screen's lower side.
 */
function sideWall(ctx: C, key: string, s: number, lineW: number, draw: (c: C) => void): void {
  if (!wallsOn || typeof document === "undefined" || typeof ctx.getTransform !== "function") return;
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const det = m.a * m.d - m.b * m.c;
  if (!det) return;
  const R = s * 1.05;
  const px = Math.ceil(R * 2 * k);
  const id = `${key}:${px}`;
  let c = WALLS.get(id);
  if (!c) {
    if (WALLS.size > 160) WALLS.clear();
    c = document.createElement("canvas");
    c.width = c.height = px;
    const cx = c.getContext("2d");
    if (!cx) return;
    cx.scale(px / (R * 2), px / (R * 2));
    cx.translate(R, R);
    cx.lineWidth = lineW;
    cx.strokeStyle = INK;
    cx.lineJoin = "round";
    draw(cx);
    // Shade it where it was drawn only: the wall is the body's own colours in shadow.
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalCompositeOperation = "source-atop";
    cx.fillStyle = "rgba(22,20,30,0.58)";
    cx.fillRect(0, 0, px, px);
    WALLS.set(id, c);
  }
  // The screen's 'down' in the body's own frame (the inverse of the transform's linear part on (0, H)).
  const H = s * WALL_H * k;
  const vx = (-m.c * H) / det;
  const vy = (m.a * H) / det;
  for (const f of [0.34, 0.67, 1]) ctx.drawImage(c, -R + vx * f, -R + vy * f, R * 2, R * 2);
}
/** The kinds drawn by `vehicle` alone, which have a from-above view; the rest keep their side view on any run. */
export const TOP_DOWN: ReadonlySet<EnemyKind> = new Set(["van", "phantom", "truck", "tender", "director", "clinic", "hatchback", "sprinter", "lorry", "artic", "execcar", "rival", "boss", "convoy", "bus", "board", "pickup", "steel", "skip", "crane", "plantdozer", "transporter", "wrapped", "influencer", "bulldozer", "megadozer", "courier", "borer", "ship", "drone"]);

/** A vehicle seen from above, nose to the right, centred on (x, y): its roof, cab and windscreen, the livery down
 *  both sides, the label on the roof, wheels at the corners and headlights at the nose. */
function vehicleTop(ctx: C, x: number, y: number, s: number, o: VehicleOpts): void {
  const L = s * o.len;
  const W = s * Math.min(0.34, o.h * 1.05);
  const x0 = x - L / 2;
  const y0 = y - W / 2;
  // Wheels first, poking out at the corners (three axles on the long ones).
  const n = Math.max(2, o.wheels ?? 2);
  for (let i = 0; i < n; i++) {
    const wx = x0 + L * (0.16 + (i * 0.66) / (n - 1));
    for (const side of [-1, 1]) {
      // Plan item 749: a rounded tyre with a pale hub line, as the Fleet rungs' (topWheels).
      const ty = y + side * W * 0.5 - s * 0.025 + (side < 0 ? -s * 0.012 : 0);
      ctx.fillStyle = "#2a2522";
      ctx.beginPath();
      ctx.roundRect(wx - s * 0.045, ty, s * 0.09, s * 0.055, s * 0.015);
      ctx.fill();
      ctx.fillStyle = "#8a8580";
      ctx.fillRect(wx - s * 0.011, ty + s * 0.01, s * 0.022, s * 0.035);
    }
  }
  // The body and roof.
  rr(ctx, x0, y0, L, W, s * 0.06, o.body);
  const cabFront = o.cabFront !== false;
  if (cabFront) {
    rr(ctx, x0 + L * 0.74, y0, L * 0.26, W, s * 0.06, o.cab ?? o.body);
    // Windscreen across the cab.
    ctx.fillStyle = "#a9d4e6";
    ctx.fillRect(x0 + L * 0.8, y0 + W * 0.16, L * 0.07, W * 0.68);
    ctx.strokeRect(x0 + L * 0.8, y0 + W * 0.16, L * 0.07, W * 0.68);
    // Headlights at the nose.
    ctx.fillStyle = "#fff2a8";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x0 + L - s * 0.02, y + side * W * 0.32, s * 0.022, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Plan item 621: the lacquered roof from above: a pale ridge down the middle, the sides falling darker (symmetric,
  // so it reads the same up or down the lane).
  {
    const bl = L * (cabFront ? 0.74 : 1);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0, y0, bl, W, s * 0.06);
    ctx.clip();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + W);
    g.addColorStop(0, "rgba(0,0,0,0.16)");
    g.addColorStop(0.32, "rgba(255,255,255,0.08)");
    g.addColorStop(0.5, "rgba(255,255,255,0.3)");
    g.addColorStop(0.68, "rgba(255,255,255,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0.16)");
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, bl, W);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(x0, y0, bl, W, s * 0.06);
    ctx.stroke();
  }
  if (o.stripe) {
    ctx.fillStyle = o.stripe;
    for (const side of [-1, 1]) ctx.fillRect(x0 + s * 0.03, y + side * W * 0.36 - W * 0.06, L * (cabFront ? 0.68 : 0.94), W * 0.12);
  }
  if (o.label) {
    ctx.fillStyle = o.labelColor ?? "#1f8a8a";
    ctx.font = `800 ${Math.max(6, Math.round(W * 0.42))}px 'Hedgerow UI', system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Plan item 749: a vehicle heading left on a level run is turned half round; its roof label stays upright.
    const lx = x0 + L * (cabFront ? 0.37 : 0.5);
    ctx.save();
    if (ctx.getTransform().a < -0.5) {
      ctx.translate(lx, y);
      ctx.rotate(Math.PI);
      ctx.translate(-lx, -y);
    }
    ctx.fillText(o.label, lx, y);
    ctx.restore();
  }
  // Plan item 749: on the roof, not past the tail (see fleetTop).
  shine(ctx, x0 + L * 0.32, y0 + W * 0.24, L * 0.2, W * 0.08);
}

/** Plan item 285: from-above views of the ground vehicles not drawn by `vehicle`, nose to the right, centred on the
 *  body. (The Candor spheres read the same from any side; the quads, carriers, drones, blimp and swarm fly.) */
const TOP_VIEW: Partial<Record<EnemyKind, (ctx: C, s: number, t: number) => void>> = {
  drone: (ctx, s, t) => {
    // Plan item 749: a quadcopter from above: an X of arms, a rotor disc blurring at each tip, the parcel slung under
    // the white body, its teal tape across.
    rr(ctx, -s * 0.1, -s * 0.08, s * 0.2, s * 0.16, s * 0.02, "#c79a62");
    ctx.strokeStyle = "#1f8a8a";
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, 0);
    ctx.lineTo(s * 0.1, 0);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.beginPath();
    for (const [dx, dy] of [[1, 1], [1, -1]] as const) {
      ctx.moveTo(-s * 0.2 * dx, -s * 0.2 * dy);
      ctx.lineTo(s * 0.2 * dx, s * 0.2 * dy);
    }
    ctx.stroke();
    ctx.lineWidth = lw(s);
    for (const [dx, dy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      ctx.fillStyle = "rgba(200,210,220,0.55)";
      ctx.beginPath();
      ctx.arc(s * 0.2 * dx, s * 0.2 * dy, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const a = t * 40 + dx * 1.3 + dy;
      ctx.beginPath();
      ctx.moveTo(s * 0.2 * dx - Math.cos(a) * s * 0.1, s * 0.2 * dy - Math.sin(a) * s * 0.1);
      ctx.lineTo(s * 0.2 * dx + Math.cos(a) * s * 0.1, s * 0.2 * dy + Math.sin(a) * s * 0.1);
      ctx.stroke();
    }
    rr(ctx, -s * 0.08, -s * 0.06, s * 0.16, s * 0.12, s * 0.04, "#e6eaee");
    ctx.fillStyle = "#d95f3b";
    ctx.beginPath();
    ctx.arc(s * 0.06, 0, s * 0.02, 0, Math.PI * 2);
    ctx.fill();
  },
  bulldozer: (ctx, s, t) => dozerTop(ctx, s, t, false),
  megadozer: (ctx, s, t) => dozerTop(ctx, s, t, true),
  courier: (ctx, s) => {
    // The deck and the bars, the rider's shoulders and helmet, the parcel box on the back.
    rr(ctx, -s * 0.18, -s * 0.03, s * 0.36, s * 0.06, s * 0.03, "#2b2b30");
    ctx.beginPath();
    ctx.moveTo(s * 0.15, -s * 0.09);
    ctx.lineTo(s * 0.15, s * 0.09);
    ctx.stroke();
    rr(ctx, -s * 0.24, -s * 0.08, s * 0.14, s * 0.16, s * 0.02, "#c79a62");
    rr(ctx, -s * 0.08, -s * 0.11, s * 0.13, s * 0.22, s * 0.05, "#5ec0a8");
    blob(ctx, 0, 0, s * 0.065, "#3a3a3a");
  },
  borer: (ctx, s) => {
    rr(ctx, -s * 0.4, -s * 0.15, s * 0.7, s * 0.3, s * 0.04, "#7a828c");
    ctx.fillStyle = "#c43b2f";
    ctx.beginPath();
    ctx.ellipse(s * 0.33, 0, s * 0.07, s * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
  ship: (ctx, s) => {
    // The hull to a point at the bow, a deck of containers, the white bridge at the stern.
    ctx.fillStyle = "#2f5a7a";
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, -s * 0.16);
    ctx.lineTo(s * 0.3, -s * 0.16);
    ctx.lineTo(s * 0.47, 0);
    ctx.lineTo(s * 0.3, s * 0.16);
    ctx.lineTo(-s * 0.45, s * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const cols = ["#d93a2f", "#1f8a8a", "#f2c94c", "#5b6f8a"];
    for (let i = 0; i < 6; i++) rr(ctx, -s * 0.22 + (i % 3) * s * 0.16, -s * 0.12 + Math.floor(i / 3) * s * 0.12, s * 0.15, s * 0.11, s * 0.01, cols[i % 4]!);
    rr(ctx, -s * 0.42, -s * 0.11, s * 0.14, s * 0.22, s * 0.02, "#f4f6f8");
  },
};

function dozerTop(ctx: C, s: number, t: number, big: boolean): void {
  // Tracks down both sides, the yellow body, the cab's glass roof, the blade across the nose.
  for (const side of [-1, 1]) rr(ctx, -s * 0.3, side * s * 0.13 - s * 0.05, s * 0.52, s * 0.1, s * 0.03, "#3a3a3a");
  rr(ctx, -s * 0.27, -s * 0.12, s * 0.42, s * 0.24, s * 0.04, "#f2b51f");
  rr(ctx, -s * 0.2, -s * 0.08, s * 0.16, s * 0.16, s * 0.03, "#a9d4e6");
  rr(ctx, s * 0.26, -s * 0.22, s * 0.07, s * 0.44, s * 0.02, "#9aa0a6");
  if (big) crown(ctx, -s * 0.12, s * 0.04, s * 0.1);
  if (t > 0) {
    ctx.fillStyle = "rgba(90,90,90,0.35)";
    const ph = (t * 1.5) % 1;
    ctx.beginPath();
    ctx.arc(-s * (0.32 + ph * 0.12), -s * 0.06, s * (0.03 + ph * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A side-on vehicle facing right, its wheels on the ground at y. */
function vehicle(ctx: C, x: number, y: number, s: number, t: number, o: VehicleOpts): void {
  if (fromAbove) {
    vehicleTop(ctx, x, y, s, o);
    return;
  }
  const L = s * o.len;
  const H = s * o.h;
  const wr = s * 0.075;
  const bob = Math.abs(Math.sin(t * 9)) * s * 0.012;
  const top = y - wr - H - bob;
  const x0 = x - L / 2;
  // Body.
  rr(ctx, x0, top, L * (o.cabFront === false ? 1 : 0.74), H, s * 0.05, o.body);
  if (o.cabFront !== false) {
    ctx.fillStyle = o.cab ?? o.body;
    ctx.beginPath();
    ctx.moveTo(x0 + L * 0.74, top + H * 0.2);
    ctx.lineTo(x0 + L * 0.9, top + H * 0.2);
    ctx.quadraticCurveTo(x0 + L, top + H * 0.35, x0 + L, top + H * 0.6);
    ctx.lineTo(x0 + L, top + H);
    ctx.lineTo(x0 + L * 0.74, top + H);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Window.
    ctx.fillStyle = "#a9d4e6";
    ctx.beginPath();
    ctx.moveTo(x0 + L * 0.79, top + H * 0.3);
    ctx.lineTo(x0 + L * 0.89, top + H * 0.3);
    ctx.quadraticCurveTo(x0 + L * 0.95, top + H * 0.38, x0 + L * 0.96, top + H * 0.55);
    ctx.lineTo(x0 + L * 0.79, top + H * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Plan item 256: someone at the wheel: a driver's head and shoulders in the window, in Hollowell's cap.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#3a2f2a";
    ctx.beginPath();
    ctx.ellipse(x0 + L * 0.86, top + H * 0.58, L * 0.06, H * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e9c3a0";
    ctx.beginPath();
    ctx.arc(x0 + L * 0.86, top + H * 0.43, Math.min(L * 0.04, H * 0.11), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = o.stripe ?? "#1f8a8a";
    ctx.fillRect(x0 + L * 0.82, top + H * 0.3, L * 0.08, H * 0.06);
    ctx.restore();
    // Headlight.
    ctx.fillStyle = "#fff2a8";
    ctx.beginPath();
    ctx.arc(x0 + L * 0.98, top + H * 0.8, s * 0.025, 0, Math.PI * 2);
    ctx.fill();
  }
  // Plan item 621: Hollowell's fleet is glossy plastic: a sheen across the box's upper half and a darker sill, so a
  // van reads as lacquered, not flat.
  {
    const bw = L * (o.cabFront === false ? 1 : 0.74);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0, top, bw, H, s * 0.05);
    ctx.clip();
    const g = ctx.createLinearGradient(0, top, 0, top + H);
    g.addColorStop(0, "rgba(255,255,255,0.34)");
    g.addColorStop(0.42, "rgba(255,255,255,0.06)");
    g.addColorStop(0.5, "rgba(255,255,255,0)");
    g.addColorStop(0.78, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.2)");
    ctx.fillStyle = g;
    ctx.fillRect(x0, top, bw, H);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(x0, top, bw, H, s * 0.05);
    ctx.stroke();
  }
  if (o.stripe) {
    ctx.fillStyle = o.stripe;
    ctx.fillRect(x0 + s * 0.02, top + H * 0.62, L * 0.7, H * 0.16);
  }
  if (o.label) {
    ctx.fillStyle = o.labelColor ?? "#1f8a8a";
    ctx.font = `800 ${Math.max(6, Math.round(H * 0.32))}px 'Hedgerow UI', system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(o.label, x0 + L * 0.37, top + H * 0.38);
  }
  shine(ctx, x0 + L * 0.2, top + H * 0.18, L * 0.14, H * 0.07);
  // Plan item 256: an exhaust puff at the tail, drifting back as it goes (still while parked in the queue: t is 0).
  if (t > 0) {
    const k = (t * 1.6) % 1;
    ctx.fillStyle = `rgba(150,150,150,${(0.45 * (1 - k)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x0 - s * (0.04 + k * 0.12), y - wr * 1.4 - k * s * 0.05, s * (0.03 + k * 0.04), 0, Math.PI * 2);
    ctx.fill();
  }
  const n = o.wheels ?? 2;
  for (let i = 0; i < n; i++) {
    const wx = x0 + L * (0.18 + (i * 0.64) / Math.max(1, n - 1));
    wheel(ctx, wx, y - wr, wr, t * 12);
  }
}

function person(ctx: C, x: number, y: number, s: number, t: number, suit: string, head: string, extra?: (hx: number, hy: number) => void): void {
  const step = Math.sin(t * 10);
  ctx.strokeStyle = "#2b2320";
  ctx.lineWidth = Math.max(1.6, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.2);
  ctx.lineTo(x - s * 0.06 * step, y);
  ctx.moveTo(x, y - s * 0.2);
  ctx.lineTo(x + s * 0.06 * step, y);
  ctx.stroke();
  ctx.lineWidth = lw(s);
  rr(ctx, x - s * 0.09, y - s * 0.44, s * 0.18, s * 0.26, s * 0.05, suit);
  blob(ctx, x, y - s * 0.52, s * 0.08, head);
  extra?.(x, y - s * 0.52);
}

export function drawEnemy(ctx: C, look: EnemyLook, x: number, y: number, s0: number, t: number): void {
  const kind = look.kind;
  const s = s0 * enemyScale(kind);
  const lift = enemyLift(kind) * s0;
  const tt = t + look.phase;
  groundShadow(ctx, x, y, s * 0.3, s * 0.08, lift > 0 ? 0.15 : 0.25);
  // Plan item 440: a vehicle on the lane throws a cast shadow away from the act's sun (a flier keeps its soft spot)
  if (lift <= 0 && !look.ghost) castShadow(ctx, x, y, s * 0.28, s * 0.1, s * 0.5, 0.16);
  ctx.save();
  if (look.ghost) ctx.globalAlpha = 0.28 + Math.sin(tt * 6) * 0.06;
  const hover = lift > 0 ? Math.sin(tt * 3) * s0 * 0.04 : 0;
  ctx.translate(x, y - lift + hover);
  // Plan item 19: a hit squashes the body down and out, then it springs back past rest and settles.
  const q = !look.still && look.hit < 0.24 ? Math.sin((look.hit / 0.24) * Math.PI * 1.5) * (1 - look.hit / 0.24) : 0;
  // Plan item 468: and it is knocked back about 2 px against its travel for the first 120 ms.
  const kb = !look.still && look.hit < 0.12 ? s0 * 0.04 * (1 - look.hit / 0.12) : 0;
  // Plan item 285: up or down the lane a vehicle is seen from above, nose along the lane, centred over its ground
  // point (the side view stands on it).
  const fleet = FLEET_TOP[kind] !== undefined;
  const flat = !fleet && !look.heading && !!look.above && TOP_DOWN.has(kind);
  fromAbove = (!!look.heading || flat) && TOP_DOWN.has(kind);
  if ((fleet || flat) && !look.heading) {
    // Plan item 707: a Fleet rung on a level run is seen from above too, nose along its travel.
    ctx.translate(-look.facing * kb, -s * 0.2);
    ctx.rotate(look.facing < 0 ? Math.PI : 0);
    ctx.scale(1 + q * 0.16, 1 - q * 0.2);
  } else if (fromAbove) {
    ctx.translate(0, -s * 0.2 + (look.heading === "down" ? -kb : kb));
    ctx.rotate(look.heading === "down" ? Math.PI / 2 : -Math.PI / 2);
    ctx.scale(1 + q * 0.16, 1 - q * 0.2);
  } else {
    ctx.translate(-look.facing * kb, 0);
    ctx.scale(look.facing * (1 + q * 0.16), 1 - q * 0.2);
  }
  // Hit flash: the sprite itself brightens for a moment (no effect where canvas filters are unsupported).
  if (look.hit < 0.08) ctx.filter = "brightness(1.7)";
  ctx.lineWidth = lw(s0);
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  const topView = fromAbove ? TOP_VIEW[kind] : undefined;
  // Plan item 974: a vehicle seen from above stands in the board's elevated 3/4 view like the houses and towers: its
  // side wall shows under the roof, toward the viewer, whichever way it is heading.
  if (fleet) sideWall(ctx, `f${kind}`, s, lw(s0), (c) => fleetTop(c, kind, s));
  else if (topView) sideWall(ctx, `t${kind}`, s, lw(s0), (c) => topView(c, s, 0));
  if (fleet) fleetTop(ctx, kind, s);
  else if (topView) topView(ctx, s, tt);
  else
  switch (kind) {
    case "van":
      vehicle(ctx, 0, 0, s, tt, { len: 0.62, h: 0.32, body: "#f4f6f8", stripe: "#1f8a8a", label: "H", wheels: 2 });
      break;
    case "phantom":
      vehicle(ctx, 0, 0, s, tt, { len: 0.62, h: 0.32, body: "#34363d", cab: "#2a2b30", wheels: 2 });
      break;
    case "wrapped": {
      vehicle(ctx, 0, 0, s, tt, { len: 0.62, h: 0.32, body: "#f4f6f8", stripe: "#1f8a8a", label: "H", wheels: 2 });
      if (look.shield !== 0) {
        // Bubble wrap: a glossy, lumpy shell over the van.
        ctx.fillStyle = "rgba(210,236,255,0.38)";
        ctx.strokeStyle = "rgba(120,170,210,0.9)";
        // Plan item 285: from above, the shell is an oval over the roof (centred on the body, not over it).
        const wy = fromAbove ? 0 : -s * 0.2;
        ctx.beginPath();
        ctx.ellipse(0, wy, s * 0.38, fromAbove ? s * 0.2 : s * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          ctx.arc(-s * 0.28 + (i % 5) * s * 0.14, wy - s * 0.1 + Math.floor(i / 5) * s * 0.14, s * 0.035, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = INK;
      }
      break;
    }
    case "truck":
      vehicle(ctx, 0, 0, s, tt, { len: 0.76, h: 0.36, body: "#d93a2f", label: "0.99", labelColor: "#ffe66b", wheels: 3 });
      break;
    case "tender":
      vehicle(ctx, 0, 0, s, tt, { len: 0.7, h: 0.26, body: "#8fb8d6", cab: "#d9e6ef", stripe: "#2f5a7a", wheels: 2 });
      break;
    case "director":
      vehicle(ctx, 0, 0, s, tt, { len: 0.8, h: 0.24, body: "#1d1f24", cab: "#1d1f24", stripe: "#d4ae58", wheels: 2 });
      // Plan item 285: a pennant on the bonnet (the longer exec car has none), so it reads apart in greyscale.
      if (fromAbove) rr(ctx, s * 0.3, -s * 0.02, s * 0.1, s * 0.04, s * 0.01, "#f4f6f8");
      else {
        rr(ctx, s * 0.28, -s * 0.5, s * 0.015, s * 0.22, s * 0.005, "#c9d0d6");
        ctx.fillStyle = "#f4f6f8";
        ctx.beginPath();
        ctx.moveTo(s * 0.295, -s * 0.5);
        ctx.lineTo(s * 0.43, -s * 0.45);
        ctx.lineTo(s * 0.295, -s * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    case "clinic":
      vehicle(ctx, 0, 0, s, tt, { len: 0.72, h: 0.36, body: "#f7fbfa", stripe: "#7fd1b9", label: "+", labelColor: "#2f9a7c", wheels: 3 });
      break;
    case "boss":
      vehicle(ctx, 0, 0, s, tt, { len: 0.7, h: 0.36, body: "#1c1d22", cab: "#2a2b31", stripe: "#d4ae58", label: "ACQ", labelColor: "#d4ae58", wheels: 3 });
      if (fromAbove) crown(ctx, -s * 0.2, s * 0.05, s * 0.11);
      else crown(ctx, -s * 0.06, -s * 0.52, s * 0.14);
      break;
    case "convoy":
      vehicle(ctx, 0, 0, s, tt, { len: 0.8, h: 0.38, body: "#d93a2f", label: "0.99", labelColor: "#ffe66b", wheels: 4 });
      if (fromAbove) crown(ctx, -s * 0.24, s * 0.05, s * 0.11);
      else crown(ctx, -s * 0.06, -s * 0.54, s * 0.14);
      break;
    case "bus": {
      vehicle(ctx, 0, 0, s, tt, { len: 0.86, h: 0.4, body: "#f2f4f7", stripe: "#d93a2f", label: "PELL", labelColor: "#2a4f9a", wheels: 3 });
      // From above, the flag flies off the roof's tail.
      const fy = fromAbove ? -s * 0.03 : -s * 0.66;
      ctx.fillStyle = "#2a4f9a";
      ctx.fillRect(-s * 0.4, fy, s * 0.03, fromAbove ? s * 0.06 : s * 0.12);
      ctx.fillStyle = "#d93a2f";
      ctx.fillRect(fromAbove ? -s * 0.5 : -s * 0.37, fy + Math.sin(tt * 6) * s * 0.01, s * 0.1, s * 0.06);
      break;
    }
    case "board":
      vehicle(ctx, 0, 0, s, tt, { len: 0.92, h: 0.26, body: "#1d1f24", cab: "#1d1f24", stripe: "#d4ae58", wheels: 3 });
      // From above, the four directors' heads through the sunroof.
      for (let i = 0; i < 4; i++) blob(ctx, -s * 0.3 + i * s * 0.13, fromAbove ? 0 : -s * 0.44, s * 0.05, "#e9d7c7");
      if (fromAbove) crown(ctx, -s * 0.36, s * 0.05, s * 0.1);
      else crown(ctx, 0, -s * 0.56, s * 0.12);
      break;
    case "ship": {
      ctx.fillStyle = "#2f5a7a";
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.24);
      ctx.lineTo(s * 0.45, -s * 0.24);
      ctx.lineTo(s * 0.36, -s * 0.07);
      ctx.lineTo(-s * 0.4, -s * 0.07);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const cols = ["#d93a2f", "#1f8a8a", "#f2c94c", "#5b6f8a"];
      for (let i = 0; i < 6; i++) rr(ctx, -s * 0.38 + (i % 3) * s * 0.18, -s * 0.38 - Math.floor(i / 3) * s * 0.12, s * 0.17, s * 0.12, s * 0.01, cols[i % 4]!);
      rr(ctx, s * 0.2, -s * 0.5, s * 0.14, s * 0.26, s * 0.02, "#f4f6f8");
      for (let i = 0; i < 4; i++) wheel(ctx, -s * 0.33 + i * s * 0.22, -s * 0.06, s * 0.06, tt * 12);
      break;
    }
    case "bulldozer":
    case "megadozer": {
      const big = kind === "megadozer";
      rr(ctx, -s * 0.3, -s * 0.13, s * 0.5, s * 0.13, s * 0.06, "#3a3a3a");
      for (let i = 0; i < 4; i++) blob(ctx, -s * 0.24 + i * s * 0.13, -s * 0.065, s * 0.04, "#6a6a6a");
      rr(ctx, -s * 0.26, -s * 0.36, s * 0.38, s * 0.24, s * 0.04, "#f2b51f");
      rr(ctx, -s * 0.2, -s * 0.54, s * 0.2, s * 0.2, s * 0.03, "#f2b51f");
      rr(ctx, -s * 0.16, -s * 0.5, s * 0.12, s * 0.1, s * 0.02, "#a9d4e6");
      ctx.fillStyle = "#9aa0a6";
      ctx.beginPath();
      ctx.moveTo(s * 0.24, -s * 0.36);
      ctx.quadraticCurveTo(s * 0.34, -s * 0.2, s * 0.26, -s * 0.02);
      ctx.lineTo(s * 0.36, -s * 0.02);
      ctx.quadraticCurveTo(s * 0.44, -s * 0.2, s * 0.34, -s * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (big) crown(ctx, -s * 0.1, -s * 0.62, s * 0.12);
      // Exhaust puff.
      ctx.fillStyle = "rgba(90,90,90,0.35)";
      const ph = (tt * 1.5) % 1;
      ctx.beginPath();
      ctx.arc(-s * 0.24, -s * (0.56 + ph * 0.2), s * (0.03 + ph * 0.05), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    // The Fleet's rungs (Hedgerow 2 M2): one colour per rung, so a pop reads at a glance.
    case "courier": {
      // An e-scooter courier: deck, stem, rider in teal, a parcel box behind.
      wheel(ctx, -s * 0.15, -s * 0.05, s * 0.05, tt * 12);
      wheel(ctx, s * 0.15, -s * 0.05, s * 0.05, tt * 12);
      rr(ctx, -s * 0.18, -s * 0.1, s * 0.34, s * 0.04, s * 0.02, "#2b2b30");
      ctx.beginPath();
      ctx.moveTo(s * 0.15, -s * 0.1);
      ctx.lineTo(s * 0.15, -s * 0.4);
      ctx.lineTo(s * 0.08, -s * 0.42);
      ctx.stroke();
      rr(ctx, -s * 0.06, -s * 0.38, s * 0.12, s * 0.28, s * 0.04, "#5ec0a8");
      blob(ctx, 0, -s * 0.46, s * 0.07, "#efd6c4");
      rr(ctx, -s * 0.24, -s * 0.3, s * 0.14, s * 0.14, s * 0.02, "#c79a62");
      break;
    }
    case "hatchback":
      vehicle(ctx, 0, 0, s, tt, { len: 0.46, h: 0.24, body: "#e8b23a", stripe: "#2b2b30", wheels: 2 });
      break;
    case "pickup": {
      vehicle(ctx, 0, 0, s, tt, { len: 0.6, h: 0.2, body: "#4f9a3c", stripe: "#f4f6f8", wheels: 2 });
      if (fromAbove) rr(ctx, -s * 0.22, -s * 0.06, s * 0.14, s * 0.12, s * 0.01, "#c79a62");
      else rr(ctx, -s * 0.2, -s * 0.36, s * 0.13, s * 0.1, s * 0.01, "#c79a62");
      break;
    }
    case "sprinter":
      vehicle(ctx, 0, 0, s, tt, { len: 0.66, h: 0.34, body: "#a040d0", stripe: "#ffd23f", label: "24h", labelColor: "#ffd23f", wheels: 2 });
      // Plan item 285: a high-roof van, so its outline isn't a longer copy of the delivery van's: a raised roof pod
      // over the load bed (from above, a roof light bar across it).
      if (fromAbove) rr(ctx, -s * 0.2, -s * 0.13, s * 0.06, s * 0.26, s * 0.02, "#ffd23f");
      else rr(ctx, -s * 0.31, -s * 0.56, s * 0.4, s * 0.1, s * 0.04, "#a040d0");
      break;
    case "lorry":
      vehicle(ctx, 0, 0, s, tt, { len: 0.8, h: 0.42, body: "#1f4a92", cab: "#e9ecef", stripe: "#5ab0ff", wheels: 3 });
      break;
    case "steel":
      // The Plated Lorry: riveted steel, rivets along the top.
      vehicle(ctx, 0, 0, s, tt, { len: 0.84, h: 0.44, body: "#7d8894", cab: "#5a636d", stripe: "#c9d0d6", wheels: 3 });
      // Plan item 905: its armour stands out of its outline (its mask overlapped the artic's by 0.91 at a 24 px cell):
      // from above, three raked skirt plates jut past each flank; side-on, a plough plate juts ahead of the cab and
      // a stepped plate rides the box's roof.
      ctx.fillStyle = "#5f6973";
      ctx.strokeStyle = "#2f353b";
      ctx.lineWidth = Math.max(1, s * 0.012);
      if (fromAbove) {
        for (const side of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const px = (-0.4 + i * 0.27) * s;
            ctx.beginPath();
            ctx.moveTo(px, side * s * 0.16);
            ctx.lineTo(px + s * 0.22, side * s * 0.16);
            ctx.lineTo(px + s * 0.18, side * s * 0.26);
            ctx.lineTo(px - s * 0.02, side * s * 0.26);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        ctx.beginPath();
        ctx.moveTo(s * 0.5, -s * 0.18);
        ctx.lineTo(s * 0.62, 0);
        ctx.lineTo(s * 0.5, s * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(s * 0.42, -s * 0.06);
        ctx.lineTo(s * 0.62, -s * 0.03);
        ctx.lineTo(s * 0.42, -s * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-s * 0.42, -s * 0.5);
        ctx.lineTo(-s * 0.32, -s * 0.76);
        ctx.lineTo(s * 0.12, -s * 0.76);
        ctx.lineTo(s * 0.22, -s * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "#dfe4e8";
      // From above, the rivets run down both sides of the roof.
      for (const ry of fromAbove ? [-s * 0.11, s * 0.11] : [-s * 0.44])
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.arc((-0.36 + i * 0.13) * s, ry, s * 0.018, 0, Math.PI * 2);
          ctx.fill();
        }
      break;
    case "artic":
      // The Artic: a frost-box trailer behind a bubble-wrapped cab.
      vehicle(ctx, 0, 0, s, tt, { len: 0.94, h: 0.42, body: "#dfe9f2", cab: "#9fd3ff", stripe: "#6fd0f0", wheels: 3 });
      break;
    case "skip":
      vehicle(ctx, 0, 0, s, tt, { len: 0.8, h: 0.3, body: "#e0a82e", cab: "#b9831a", stripe: "#3b3f44", wheels: 3 });
      if (fromAbove) rr(ctx, -s * 0.36, -s * 0.12, s * 0.46, s * 0.24, s * 0.03, "#9a6b12");
      else rr(ctx, -s * 0.34, -s * 0.5, s * 0.5, s * 0.16, s * 0.03, "#9a6b12");
      break;
    case "crane":
      vehicle(ctx, 0, 0, s, tt, { len: 0.9, h: 0.3, body: "#d9a21b", cab: "#2a2b31", stripe: "#2a2b31", wheels: 4 });
      ctx.strokeStyle = "#8a96a3";
      ctx.lineWidth = s * 0.04;
      ctx.beginPath();
      // From above, the boom lies folded along the body.
      ctx.moveTo(-s * 0.1, fromAbove ? 0 : -s * 0.2);
      ctx.lineTo(s * 0.4, fromAbove ? 0 : -s * 0.7);
      ctx.stroke();
      break;
    case "execcar":
      vehicle(ctx, 0, 0, s, tt, { len: 0.84, h: 0.22, body: "#15171c", cab: "#15171c", stripe: "#d4ae58", wheels: 3 });
      break;
    case "borer":
      rr(ctx, -s * 0.4, -s * 0.38, s * 0.7, s * 0.34, s * 0.04, "#7a828c");
      ctx.fillStyle = "#c43b2f";
      ctx.beginPath();
      ctx.arc(s * 0.36, -s * 0.21, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "plantdozer":
      vehicle(ctx, 0, 0, s, tt, { len: 0.84, h: 0.36, body: "#f2c230", cab: "#2a2b31", stripe: "#2a2b31", wheels: 4 });
      if (fromAbove) rr(ctx, s * 0.42, -s * 0.2, s * 0.08, s * 0.4, s * 0.02, "#8a96a3");
      else rr(ctx, s * 0.36, -s * 0.5, s * 0.1, s * 0.5, s * 0.02, "#8a96a3");
      break;
    case "transporter": {
      // The Car Transporter: a red cab and a two-deck rack of cars.
      vehicle(ctx, 0, 0, s, tt, { len: 0.96, h: 0.2, body: "#3b3f44", cab: "#b23a3a", wheels: 3 });
      // From above, the top deck's two cars nose to tail on the rack.
      const cars = fromAbove
        ? ([[-0.42, -0.07, "#f4f6f8"], [-0.12, -0.07, "#e8b23a"]] as const)
        : ([[-0.3, -0.3, "#e8b23a"], [0.02, -0.3, "#4f9a3c"], [-0.3, -0.52, "#f4f6f8"], [0.02, -0.52, "#e8b23a"]] as const);
      for (const [x, y, c] of cars) rr(ctx, x * s, y * s, s * 0.26, s * (fromAbove ? 0.14 : 0.12), s * 0.03, c);
      break;
    }
    case "quad": {
      rr(ctx, -s * 0.2, -s * 0.14, s * 0.4, s * 0.12, s * 0.04, "#f08a3c");
      for (const sx of [-0.34, -0.12, 0.12, 0.34]) {
        ctx.fillStyle = "rgba(200,210,220,0.6)";
        ctx.beginPath();
        ctx.ellipse(sx * s, -s * 0.2, s * 0.1 * Math.abs(Math.cos(tt * 40 + sx * 5)) + s * 0.02, s * 0.02, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      rr(ctx, -s * 0.1, s * 0.0, s * 0.2, s * 0.14, s * 0.01, "#c79a62");
      break;
    }
    case "drone": {
      rr(ctx, -s * 0.16, -s * 0.12, s * 0.32, s * 0.1, s * 0.04, "#e6eaee");
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, -s * 0.08);
      ctx.lineTo(-s * 0.3, -s * 0.16);
      ctx.moveTo(s * 0.16, -s * 0.08);
      ctx.lineTo(s * 0.3, -s * 0.16);
      ctx.stroke();
      for (const sx of [-0.3, 0.3]) {
        ctx.fillStyle = "rgba(200,210,220,0.6)";
        ctx.beginPath();
        ctx.ellipse(sx * s, -s * 0.17, s * 0.14 * Math.abs(Math.cos(tt * 40)) + s * 0.02, s * 0.02, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "#d95f3b";
      ctx.beginPath();
      ctx.arc(s * 0.1, -s * 0.07, s * 0.02, 0, Math.PI * 2);
      ctx.fill();
      // The parcel.
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.02);
      ctx.lineTo(0, s * 0.03);
      ctx.stroke();
      rr(ctx, -s * 0.08, s * 0.03, s * 0.16, s * 0.12, s * 0.01, "#c79a62");
      ctx.strokeStyle = "#1f8a8a";
      ctx.beginPath();
      ctx.moveTo(-s * 0.08, s * 0.09);
      ctx.lineTo(s * 0.08, s * 0.09);
      ctx.stroke();
      ctx.strokeStyle = INK;
      break;
    }
    case "influencer": {
      // Plan item 81: a pink hatchback with a ring light on a pole through the sunroof, as in 3D and in the round's
      // copy (fleet.ts); it was a rider on an e-scooter, which is the courier that scoots out when it pops.
      vehicle(ctx, 0, 0, s, tt, { len: 0.46, h: 0.24, body: "#f27ab0", stripe: "#ffd6ea", wheels: 2 });
      // Plan item 285: from above, the pole is hidden under its ring light, glowing over the sunroof.
      const ry = fromAbove ? 0 : -s * 0.66;
      if (!fromAbove) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.5, s * 0.025);
        ctx.beginPath();
        ctx.moveTo(-s * 0.04, -s * 0.36);
        ctx.lineTo(-s * 0.04, -s * 0.56);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255,240,200,0.95)";
      ctx.lineWidth = Math.max(2, s * 0.04);
      ctx.beginPath();
      ctx.arc(-s * 0.04, ry, s * 0.1, 0, Math.PI * 2);
      ctx.stroke();
      const glow = ctx.createRadialGradient(-s * 0.04, ry, 0, -s * 0.04, ry, s * 0.42);
      glow.addColorStop(0, "rgba(255,200,230,0.45)");
      glow.addColorStop(1, "rgba(255,200,230,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(-s * 0.46, ry - s * 0.42, s * 0.84, s * 0.84);
      break;
    }
    case "blimp": {
      ctx.fillStyle = "#f27ab0";
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.3, s * 0.42, s * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e05a98";
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, -s * 0.3);
      ctx.lineTo(-s * 0.52, -s * 0.46);
      ctx.lineTo(-s * 0.48, -s * 0.3);
      ctx.lineTo(-s * 0.52, -s * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      rr(ctx, -s * 0.1, -s * 0.12, s * 0.2, s * 0.08, s * 0.02, "#f4f6f8");
      shine(ctx, -s * 0.1, -s * 0.42, s * 0.16, s * 0.04);
      ctx.fillStyle = "#fff";
      ctx.font = `800 ${Math.max(6, Math.round(s * 0.11))}px 'Hedgerow UI', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("#BLESSED", 0, -s * 0.3);
      crown(ctx, 0, -s * 0.56, s * 0.12);
      break;
    }
    case "lawyer":
      person(ctx, 0, 0, s, tt, "#5b6370", "#efd6c4", (hx, hy) => {
        rr(ctx, s * 0.06, hy + s * 0.3, s * 0.14, s * 0.1, s * 0.01, "#3a2a24");
        ctx.fillStyle = "#3a3d44";
        ctx.beginPath();
        ctx.arc(hx, hy - s * 0.03, s * 0.08, Math.PI, 0);
        ctx.fill();
      });
      break;
    case "rival":
      vehicle(ctx, 0, 0, s, tt, { len: 0.5, h: 0.24, body: "#c9a227", cab: "#7a5a12", label: "P", wheels: 2 });
      break;
    case "lobbyist":
      person(ctx, 0, 0, s, tt, "#2f4a3c", "#efd6c4", (hx, hy) => {
        rr(ctx, s * 0.06, hy + s * 0.3, s * 0.14, s * 0.1, s * 0.01, "#8a5a2a");
        ctx.fillStyle = "#d4b24a";
        ctx.beginPath();
        ctx.arc(hx, hy - s * 0.03, s * 0.08, Math.PI, 0);
        ctx.fill();
        // Plan item 285: a clipboard held up beside the head (the lawyer carries a briefcase low), so the two read
        // apart in greyscale and in outline.
        rr(ctx, -s * 0.26, hy - s * 0.1, s * 0.13, s * 0.17, s * 0.015, "#f4f6f8");
        rr(ctx, -s * 0.22, hy - s * 0.12, s * 0.05, s * 0.03, s * 0.01, "#3a3d44");
      });
      break;
    case "carrier": {
      rr(ctx, -s * 0.32, -s * 0.16, s * 0.64, s * 0.14, s * 0.06, "#5b6572");
      rr(ctx, -s * 0.2, -s * 0.24, s * 0.4, s * 0.1, s * 0.04, "#7a8594");
      for (const sx of [-0.34, 0, 0.34]) {
        ctx.fillStyle = "rgba(200,210,220,0.6)";
        ctx.beginPath();
        ctx.ellipse(sx * s, -s * 0.27, s * 0.16 * Math.abs(Math.cos(tt * 30 + sx * 5)) + s * 0.02, s * 0.025, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#d4b24a";
      ctx.fillRect(-s * 0.06, -s * 0.06, s * 0.12, s * 0.04);
      break;
    }
    case "swarm":
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate((i - 1.5) * s * 0.16, (i % 2) * s * 0.04);
        person(ctx, 0, 0, s * 0.8, tt + i * 0.3, "#3a3d44", "#efd6c4", (_hx, hy) => {
          rr(ctx, s * 0.05, hy + s * 0.25, s * 0.12, s * 0.08, s * 0.01, "#3a2a24");
        });
        ctx.restore();
      }
      crown(ctx, 0, -s * 0.66, s * 0.12);
      break;
    case "hollowcandor":
    case "candor":
    case "remnant": {
      const R = s * (kind === "hollowcandor" ? 0.32 : kind === "candor" ? 0.26 : 0.18);
      const g = ctx.createRadialGradient(-R * 0.3, -R - R * 0.3, R * 0.1, 0, -R, R);
      g.addColorStop(0, kind === "remnant" ? "#d9dde6" : "#f4f6fa");
      g.addColorStop(0.6, kind === "hollowcandor" ? "#9aa3b5" : "#b7bfcf");
      g.addColorStop(1, kind === "hollowcandor" ? "#4a5163" : "#6e7790");
      ctx.fillStyle = g;
      ctx.beginPath();
      if (kind === "remnant") {
        ctx.moveTo(0, -R * 2);
        ctx.lineTo(R, -R);
        ctx.lineTo(0, 0);
        ctx.lineTo(-R, -R);
        ctx.closePath();
      } else ctx.arc(0, -R, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // The eye, which looks at the farmhouse.
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.ellipse(R * 0.25, -R, R * 0.35, R * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = kind === "hollowcandor" ? "#d93a2f" : "#1f8a8a";
      ctx.beginPath();
      ctx.arc(R * 0.35, -R, R * 0.12, 0, Math.PI * 2);
      ctx.fill();
      if (kind === "hollowcandor") {
        crown(ctx, 0, -R * 2.15, R * 0.5);
        ctx.strokeStyle = "rgba(217,58,47,0.5)";
        ctx.lineWidth = Math.max(2, s * 0.03);
        const ph = (tt % 1.2) / 1.2;
        ctx.globalAlpha = 1 - ph;
        ctx.beginPath();
        ctx.arc(0, -R, R * (1.1 + ph * 0.6), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      break;
    }
  }
  fromAbove = false;
  ctx.filter = "none";
  ctx.restore();
}

function crown(ctx: C, x: number, y: number, w: number): void {
  ctx.fillStyle = "#d4ae58";
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + w * 0.35);
  ctx.lineTo(x - w / 2, y - w * 0.05);
  ctx.lineTo(x - w / 4, y + w * 0.15);
  ctx.lineTo(x, y - w * 0.2);
  ctx.lineTo(x + w / 4, y + w * 0.15);
  ctx.lineTo(x + w / 2, y - w * 0.05);
  ctx.lineTo(x + w / 2, y + w * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// ---- Cath ----

export interface HeroLook {
  facing: 1 | -1;
  walking: boolean;
  /** Seconds since her last swing. */
  swung: number;
  down: boolean;
  /** Seconds since she threw a pie. */
  threw: number;
  selected: boolean;
  /** Plan item 114: her pose (the 3D figure's moods, item 102). */
  mood?: "rest" | "cheer" | "worried" | "plant";
  /** Plan item 713: reduced motion: no idle breathing or sway. */
  still?: boolean;
  /** Plan item 910: a cleared wave's hop, 0 (on the ground) to 1 (top of the jump). */
  hop?: number;
  /** Plan item 910: seconds since this pose began, so her arms ease into it (none under reduced motion). */
  poseAge?: number;
}

/** Plan item 114: Cath is drawn this much bigger than a cell's sprite scale, a head above her towers. */
export const HERO_SCALE = 1.35;

/**
 * Cath on the battlefield, chibi-sized: an olive blazer over a cream blouse, slim trousers, ankle boots, her
 * rolling pin, and her face from shared/cath (passed in as an image so she always looks like herself).
 */
/** Plan item 910: seconds her arms take to ease into a cheer or a worried pose. */
export const POSE_EASE_S = 0.42;
const easeOutBack = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

export function drawHero(ctx: C, look: HeroLook, x: number, y: number, s: number, t: number, face: HTMLImageElement | null): void {
  const o = wornOutfit();
  ctx.lineWidth = lw(s);
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (look.selected) {
    ctx.strokeStyle = "#f2c94c";
    ctx.lineWidth = Math.max(2, s * 0.04);
    ctx.setLineDash([s * 0.08, s * 0.06]);
    ctx.lineDashOffset = -t * s * 0.3;
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.32, s * 0.12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw(s);
  }
  groundShadow(ctx, x, y, s * 0.2, s * 0.06, 0.3);
  // Plan item 440: Cath throws her shadow away from the act's sun
  if (!look.down) castShadow(ctx, x, y, s * 0.1, s * 0.04, s * 0.95, 0.18);
  ctx.save();
  ctx.translate(x, y);
  if (look.down) {
    // Sitting on the verge, catching her breath.
    ctx.scale(look.facing, 1);
    rr(ctx, -s * 0.16, -s * 0.12, s * 0.28, s * 0.1, s * 0.04, o.trousers);
    rr(ctx, -s * 0.13, -s * 0.38, s * 0.24, s * 0.28, s * 0.07, o.jacket);
    if (face) ctx.drawImage(face, -s * 0.19, -s * 0.72, s * 0.36, s * 0.43);
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = "#f2c94c";
      ctx.beginPath();
      star(ctx, Math.cos(a) * s * 0.2, -s * 0.78 + Math.sin(a) * s * 0.05, s * 0.04);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  ctx.scale(look.facing, 1);
  // Plan item 910: a cleared wave lifts her off her boots (twice), her shadow left on the ground.
  if (look.hop) ctx.translate(0, -look.hop * s * 0.16);
  // Plan item 114: she stoops to plant a new tower (a lean forward from the boots).
  if (look.mood === "plant") ctx.rotate(0.28);
  // Plan item 713: at rest she breathes and shifts her weight from foot to foot (a slow sway from the boots), so she
  // reads as alive among the towers; held still under reduced motion.
  const idle = !look.walking && !look.still && (look.mood ?? "rest") === "rest";
  if (idle) ctx.rotate(Math.sin(t * 1.3) * 0.035);
  const walk = look.walking ? Math.sin(t * 12) : 0;
  const bounce = look.walking ? Math.abs(Math.sin(t * 12)) * s * 0.03 : look.still ? 0 : Math.sin(t * 2) * s * 0.014;
  // Legs and boots.
  ctx.strokeStyle = o.trousers;
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(-s * 0.04, -s * 0.2 - bounce);
  ctx.lineTo(-s * 0.04 - walk * s * 0.05, -s * 0.03);
  ctx.moveTo(s * 0.04, -s * 0.2 - bounce);
  ctx.lineTo(s * 0.04 + walk * s * 0.05, -s * 0.03);
  ctx.stroke();
  ctx.fillStyle = o.boots;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw(s) * 0.8;
  for (const lx of [-0.04 - walk * 0.05, 0.04 + walk * 0.05]) {
    ctx.beginPath();
    ctx.ellipse(lx * s + s * 0.02, -s * 0.025, s * 0.045, s * 0.025, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.lineWidth = lw(s);
  // Blazer, with the cream blouse at the neck and a leaf brooch.
  ctx.translate(0, -bounce);
  ctx.fillStyle = o.jacket;
  ctx.beginPath();
  ctx.moveTo(-s * 0.13, -s * 0.18);
  ctx.lineTo(-s * 0.11, -s * 0.44);
  ctx.quadraticCurveTo(0, -s * 0.5, s * 0.11, -s * 0.44);
  ctx.lineTo(s * 0.13, -s * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = o.blouse;
  ctx.beginPath();
  ctx.moveTo(-s * 0.04, -s * 0.47);
  ctx.lineTo(0, -s * 0.34);
  ctx.lineTo(s * 0.04, -s * 0.47);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = o.brooch;
  ctx.beginPath();
  ctx.ellipse(-s * 0.07, -s * 0.36, s * 0.022, s * 0.012, -0.6, 0, Math.PI * 2);
  ctx.fill();
  // Arm with the rolling pin: raised, then brought down on a swing.
  const sw = look.swung < 0.25 ? Math.sin((look.swung / 0.25) * Math.PI) : 0;
  const th = look.threw < 0.3 ? Math.sin((look.threw / 0.3) * Math.PI) : 0;
  // A cheer is drawn over her face, below; the pin arm here leans in to plant.
  if (look.mood !== "cheer") {
    ctx.save();
    ctx.translate(s * 0.1, -s * 0.4);
    ctx.rotate(look.mood === "plant" ? 0.5 : -0.4 + sw * 1.6 - th * 1.2 + Math.sin(t * 2) * 0.03);
    ctx.strokeStyle = o.sleeve;
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s * 0.04, s * 0.15);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw(s);
    ctx.save();
    ctx.translate(s * 0.04, s * 0.17);
    ctx.rotate(-1.2);
    rr(ctx, -s * 0.03, -s * 0.2, s * 0.06, s * 0.26, s * 0.03, "#d9b384");
    rr(ctx, -s * 0.015, -s * 0.26, s * 0.03, s * 0.07, s * 0.015, "#a9784a");
    ctx.restore();
    ctx.restore();
  }
  // Head: her real face, slightly big for cuteness.
  if (face) ctx.drawImage(face, -s * 0.2, -s * 0.9, s * 0.4, s * 0.48);
  else blob(ctx, 0, -s * 0.62, s * 0.15, "#F7DCCB");
  // Plan item 114: arms that read at a glance, drawn over the face image. A cheer: both arms up in a V with the
  // pin held high. Worried: her free hand to her chin.
  const arm = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.strokeStyle = o.sleeve;
    ctx.lineWidth = Math.max(2, s * 0.065);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x0 * s, y0 * s);
    ctx.quadraticCurveTo(((x0 + x1) / 2 + (x1 > x0 ? 0.04 : -0.04)) * s, ((y0 + y1) / 2) * s, x1 * s, y1 * s);
    ctx.stroke();
    ctx.strokeStyle = "#b98a74";
    ctx.lineWidth = lw(s) * 0.6;
    ctx.fillStyle = "#F7DCCB";
    ctx.beginPath();
    ctx.arc(x1 * s, y1 * s, s * 0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  // Plan item 910: her hands rise from her sides into the pose over POSE_EASE_S (an overshooting ease for the cheer).
  const k = look.still || look.poseAge === undefined ? 1 : Math.min(1, look.poseAge / POSE_EASE_S);
  const lift = (to: number, back: boolean) => (back ? easeOutBack(k) : 1 - (1 - k) ** 3) * to;
  const from = { x: 0.15, y: -0.26 };
  if (look.mood === "cheer") {
    const w = Math.sin(t * 14) * 0.02 * k;
    const hx = from.x + lift(0.27 - from.x, true);
    const hy = from.y + lift(-0.84 - from.y, true);
    arm(-0.11, -0.42, -hx, hy + w);
    arm(0.11, -0.42, hx, hy - w);
    ctx.save();
    ctx.translate(s * hx, s * (hy - w));
    ctx.rotate(0.5);
    rr(ctx, -s * 0.03, -s * 0.22, s * 0.06, s * 0.26, s * 0.03, "#d9b384");
    rr(ctx, -s * 0.015, -s * 0.28, s * 0.03, s * 0.07, s * 0.015, "#a9784a");
    ctx.restore();
  } else if (look.mood === "worried") {
    arm(-0.11, -0.4, -from.x + lift(from.x - 0.03, false), from.y + lift(-0.47 - from.y, false));
  }
  // Plan item 947: in the rain, her claret umbrella over her head, held in her free hand (put by for a cheer).
  if (underUmbrella() && look.mood !== "cheer") drawUmbrella(ctx, s);
  ctx.restore();
}

/** Plan item 947: Cath's umbrella (claret canopy, eight panels, a cream tip, a crook handle), from her free hand. */
function drawUmbrella(ctx: C, s: number): void {
  const hx = -0.19 * s;
  const top = -1.16 * s;
  ctx.save();
  ctx.lineCap = "round";
  // shaft and crook
  ctx.strokeStyle = "#3a2a22";
  ctx.lineWidth = Math.max(1.5, s * 0.022);
  ctx.beginPath();
  ctx.moveTo(hx, -0.26 * s);
  ctx.lineTo(hx + 0.08 * s, top);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(hx - 0.025 * s, -0.26 * s, 0.025 * s, 0, Math.PI);
  ctx.stroke();
  // canopy: a scalloped dome, its panels picked out
  const cx = hx + 0.08 * s;
  const w = 0.42 * s;
  const rim = top + 0.16 * s;
  ctx.fillStyle = "#7a2433";
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw(s);
  ctx.beginPath();
  ctx.moveTo(cx - w, rim);
  ctx.quadraticCurveTo(cx - w * 0.9, top - 0.02 * s, cx, top - 0.03 * s);
  ctx.quadraticCurveTo(cx + w * 0.9, top - 0.02 * s, cx + w, rim);
  for (let i = 4; i > 0; i--) {
    const x0 = cx - w + ((i - 1) * 2 * w) / 4;
    const x1 = cx - w + (i * 2 * w) / 4;
    ctx.quadraticCurveTo((x0 + x1) / 2, rim - 0.05 * s, x0, rim);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // panel seams and a sheen
  ctx.strokeStyle = "rgba(30, 10, 14, 0.45)";
  ctx.lineWidth = Math.max(1, s * 0.012);
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx, top - 0.02 * s);
    ctx.lineTo(cx - w + (i * 2 * w) / 4, rim);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255, 220, 226, 0.45)";
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.beginPath();
  ctx.arc(cx - w * 0.25, rim + 0.02 * s, w * 0.55, Math.PI * 1.22, Math.PI * 1.42);
  ctx.stroke();
  // tip
  ctx.fillStyle = "#efe4cc";
  ctx.beginPath();
  ctx.arc(cx, top - 0.05 * s, Math.max(1.5, s * 0.022), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- the farmhouse ----

/**
 * Plan item 399: the farmhouse in each act's field kit: Brindle's red-tiled farmhouse, Saltmarsh's whitewashed
 * fisher's cottage under grey slate with a blue door and a lifebuoy, Rivermead's pink-washed cottage under thatch.
 */
export type HouseLook = "farm" | "fisher" | "thatch" | "longhouse" | "lodge" | "flint" | "bungalow" | "rectory" | "showhome" | "townhouse";
const HOUSE: Record<HouseLook, { wall: string; roof: string; door: string; thatch?: boolean; frame?: boolean }> = {
  farm: { wall: "#f4ede1", roof: "#b5523b", door: "#4f7f37" },
  fisher: { wall: "#fbfaf4", roof: "#5d6670", door: "#2f6c9a" },
  thatch: { wall: "#f1d3c4", roof: "#c4a262", door: "#5a4a7a", thatch: true },
  // Highmoor: a grey stone longhouse under slate, a red door.
  longhouse: { wall: "#bdb8ab", roof: "#4f5660", door: "#a3402f" },
  // Oakvale: a black-and-white keeper's lodge under old clay tiles.
  lodge: { wall: "#f4eedd", roof: "#8e4e36", door: "#2f2622", frame: true },
  // Shingle Bay: a cottage of knapped flint (blue-grey) under red pantiles, a yellow door.
  flint: { wall: "#8f97a0", roof: "#c0603c", door: "#e3b33c" },
  // The Rift: a red-brick bungalow under concrete tiles, a white uPVC door.
  bungalow: { wall: "#b5644a", roof: "#6a6866", door: "#f2f2ee" },
  // The Ballot: a Georgian rectory in soft red brick under slate, a black door.
  rectory: { wall: "#c47a5a", roof: "#5a5f66", door: "#24262a" },
  // The Merger: a new-build show home, grey render and grey tiles, an anthracite door.
  showhome: { wall: "#e2e4e4", roof: "#3e4246", door: "#3a3f45" },
  // Kingsmarket: a cream stucco town house under slate, a navy door.
  townhouse: { wall: "#f0e4c4", roof: "#4f5660", door: "#26385e" },
};

export function drawFarmhouse(ctx: C, x: number, y: number, s: number, t: number, health: number, look: HouseLook = "farm"): void {
  const H = HOUSE[look];
  ctx.lineWidth = lw(s);
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  const base = y + s * 0.34;
  groundShadow(ctx, x, base, s * 0.5, s * 0.12);
  castShadow(ctx, x, base, s * 0.4, s * 0.2, s * 0.85, 0.24);
  // Walls and roof.
  rr(ctx, x - s * 0.36, base - s * 0.48, s * 0.72, s * 0.48, s * 0.02, H.wall);
  ctx.fillStyle = H.roof;
  ctx.beginPath();
  if (H.thatch) {
    // Thatch: a deep, rounded hood down over the eaves.
    ctx.moveTo(x - s * 0.48, base - s * 0.4);
    ctx.quadraticCurveTo(x - s * 0.44, base - s * 0.86, x, base - s * 0.86);
    ctx.quadraticCurveTo(x + s * 0.44, base - s * 0.86, x + s * 0.48, base - s * 0.4);
  } else {
    ctx.moveTo(x - s * 0.46, base - s * 0.44);
    ctx.lineTo(x - s * 0.3, base - s * 0.82);
    ctx.lineTo(x + s * 0.3, base - s * 0.82);
    ctx.lineTo(x + s * 0.46, base - s * 0.44);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (H.thatch) {
    ctx.save();
    ctx.strokeStyle = "rgba(244,224,160,0.7)";
    ctx.lineWidth = Math.max(1, s * 0.015);
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(x + k * s * 0.12, base - s * 0.8);
      ctx.lineTo(x + k * s * 0.17, base - s * 0.46);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (H.frame) {
    // Black oak framing on the white walls.
    ctx.save();
    ctx.strokeStyle = "#2a2420";
    ctx.lineWidth = Math.max(1, s * 0.025);
    for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
      ctx.beginPath();
      ctx.moveTo(x + fx * s, base - s * 0.46);
      ctx.lineTo(x + fx * s, base);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x - s * 0.36, base - s * 0.3);
    ctx.lineTo(x - s * 0.12, base - s * 0.46);
    ctx.moveTo(x + s * 0.36, base - s * 0.3);
    ctx.lineTo(x + s * 0.12, base - s * 0.46);
    ctx.stroke();
    ctx.restore();
  }
  if (look === "fisher") {
    // A lifebuoy on the wall by the door.
    ctx.save();
    ctx.lineWidth = Math.max(1.5, s * 0.035);
    ctx.strokeStyle = "#e0573e";
    ctx.beginPath();
    ctx.arc(x + s * 0.27, base - s * 0.14, s * 0.055, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Chimney with smoke.
  rr(ctx, x + s * 0.14, base - s * 0.96, s * 0.1, s * 0.2, s * 0.01, "#8a5a35");
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.35 + i / 3) % 1;
    ctx.fillStyle = `rgba(240,236,228,${0.5 * (1 - ph)})`;
    ctx.beginPath();
    ctx.arc(x + s * 0.19 + ph * s * 0.2, base - s * (1 + ph * 0.5), s * (0.04 + ph * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  // Door and windows (lit and warm).
  rr(ctx, x - s * 0.07, base - s * 0.26, s * 0.14, s * 0.26, s * 0.06, H.door);
  for (const wx of [-0.24, 0.16]) {
    rr(ctx, x + wx * s, base - s * 0.36, s * 0.1, s * 0.1, s * 0.01, "#ffe39a");
  }
  if (lamps2d) {
    // lamplight: each window's warm pool, and the door left ajar on a lit hall
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const [cx, cy, r] of [[x - s * 0.19, base - s * 0.31, s * 0.32], [x + s * 0.21, base - s * 0.31, s * 0.32], [x, base - s * 0.08, s * 0.42]] as const) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, "rgba(255,196,96,0.55)");
      g.addColorStop(1, "rgba(255,150,60,0)");
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
    rr(ctx, x - s * 0.07, base - s * 0.26, s * 0.05, s * 0.26, s * 0.02, "#ffd27a");
  }
  // Flower boxes.
  ctx.fillStyle = "#e8748b";
  for (const wx of [-0.22, -0.17, 0.18, 0.23]) {
    ctx.beginPath();
    ctx.arc(x + wx * s, base - s * 0.25, s * 0.025, 0, Math.PI * 2);
    ctx.fill();
  }
  // Damage: smoke and a cracked window as Goodwill drops.
  if (health < 0.5) {
    for (let i = 0; i < 2; i++) {
      const ph = (t * 0.6 + i * 0.5) % 1;
      ctx.fillStyle = `rgba(70,60,55,${0.45 * (1 - ph)})`;
      ctx.beginPath();
      ctx.arc(x - s * 0.2 + ph * s * 0.1, base - s * (0.6 + ph * 0.6), s * (0.06 + ph * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- property icons (Hedgerow 2 section 2: a small icon row above every vehicle that carries one) ----

/**
 * One property's icon, centred on (x, y), `d` pixels across: a coloured roundel with a pictogram. Shared by the
 * 2D field, the build-menu badges and chips (icons.ts) and the 3D billboards (render3d/index.ts).
 */
export function drawPropIcon(ctx: C, prop: Property, x: number, y: number, d: number): void {
  const r = d / 2;
  const info = PROPERTIES[prop];
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = info.colour;
  ctx.fill();
  ctx.lineWidth = Math.max(1, d * 0.1);
  ctx.strokeStyle = "rgba(20,22,28,0.85)";
  ctx.stroke();
  const ink = prop === "airborne" || prop === "wrapped" || prop === "reefer" || prop === "reinforced" ? "#1d2430" : "#ffffff";
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = Math.max(1, d * 0.11);
  ctx.lineCap = "round";
  const k = r * 0.55;
  switch (prop) {
    case "stealth": // an eye, struck through
      ctx.beginPath();
      ctx.ellipse(x, y, k, k * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - k, y + k);
      ctx.lineTo(x + k, y - k);
      ctx.stroke();
      break;
    case "airborne": // a rotor
      ctx.beginPath();
      ctx.moveTo(x - k, y - k * 0.5);
      ctx.lineTo(x + k, y - k * 0.5);
      ctx.moveTo(x, y - k * 0.5);
      ctx.lineTo(x, y + k * 0.6);
      ctx.stroke();
      break;
    case "plated": // rivets
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        ctx.beginPath();
        ctx.arc(x + dx * k * 0.6, y + dy * k * 0.6, Math.max(0.8, d * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "wrapped": // bubbles
      for (const [dx, dy] of [[-0.5, -0.3], [0.45, -0.35], [0, 0.45]] as const) {
        ctx.beginPath();
        ctx.arc(x + dx * k, y + dy * k, k * 0.38, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    case "sealed": // a mesh grille
      ctx.lineWidth = Math.max(0.8, d * 0.07);
      ctx.beginPath();
      for (const o of [-0.5, 0, 0.5]) {
        ctx.moveTo(x + o * k * 1.4, y - k);
        ctx.lineTo(x + o * k * 1.4, y + k);
        ctx.moveTo(x - k, y + o * k * 1.4);
        ctx.lineTo(x + k, y + o * k * 1.4);
      }
      ctx.stroke();
      break;
    case "reefer": // a snowflake
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.moveTo(x - Math.cos(a) * k, y - Math.sin(a) * k);
        ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
      }
      ctx.stroke();
      break;
    case "reinforced": // hazard bands
      ctx.lineWidth = Math.max(1, d * 0.14);
      ctx.beginPath();
      for (const o of [-0.6, 0.1]) {
        ctx.moveTo(x + (o - 0.3) * k * 1.4, y + k * 0.8);
        ctx.lineTo(x + (o + 0.5) * k * 1.4, y - k * 0.8);
      }
      ctx.stroke();
      break;
    case "rebrand": // a circular arrow
      ctx.beginPath();
      ctx.arc(x, y, k * 0.8, -Math.PI * 0.2, Math.PI * 1.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + k * 0.9, y - k * 0.75);
      ctx.lineTo(x + k * 0.65, y - k * 0.1);
      ctx.lineTo(x + k * 0.1, y - k * 0.5);
      ctx.fill();
      break;
    case "plant": // caterpillar tracks
      ctx.beginPath();
      ctx.moveTo(x - k, y + k * 0.4);
      ctx.lineTo(x + k, y + k * 0.4);
      ctx.moveTo(x - k * 0.7, y - k * 0.5);
      ctx.lineTo(x + k * 0.7, y - k * 0.5);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

/**
 * Plan item 802: one property's roof stamp drawn alone at `d` px, as greyscale (Rec. 709 luma, 0-255, -1 where the
 * stamp leaves the pixel clear), for the greyscale tell-apart check: a stamp must differ from every other in tone or
 * pictogram, not only in hue.
 */
export function propIconGrey(prop: Property, d = 18): { w: number; grey: number[] } {
  const w = Math.ceil(d + 4);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = w;
  const ctx = c.getContext("2d")!;
  drawPropIcon(ctx, prop, w / 2, w / 2, d);
  const px = ctx.getImageData(0, 0, w, w).data;
  const grey: number[] = [];
  for (let i = 0; i < w * w; i++) {
    const a = px[i * 4 + 3]! / 255;
    grey.push(a < 0.5 ? -1 : Math.round(0.2126 * px[i * 4]! + 0.7152 * px[i * 4 + 1]! + 0.0722 * px[i * 4 + 2]!));
  }
  return { w, grey };
}

/** The properties to show over a vehicle: everything it carries except what its look already says (an Artic's own). */
export function propIconsFor(pm: number): Property[] {
  return propsOf(pm);
}

/**
 * Plan item 52: a tower's tier-1 silhouette at a given cell size, as a mask (1 where the body covers a pixel, the
 * soft ground shadow and item 322's footing of turned earth left out: every tier-1 tower shares that ground, so it
 * says nothing about which tower it is). Tests compare these pairwise so towers stay tellable apart at phone size.
 */
export function towerSilhouette(kind: TowerKind, cell = 24): { w: number; h: number; mask: number[] } {
  const w = Math.round(cell * 1.5);
  const h = Math.round(cell * 1.5);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  drawTower(ctx, { kind, tier: 1, spec: null, fired: 9, dazed: false, still: true, bare: true }, w / 2, h / 2, cell, 0);
  const d = ctx.getImageData(0, 0, w, h).data;
  const mask: number[] = [];
  for (let i = 0; i < w * h; i++) mask.push(d[i * 4 + 3]! > 160 ? 1 : 0);
  return { w, h, mask };
}

/**
 * Plan item 105: a vehicle's 2D silhouette at a cell size, drawn by its own sprite: the mask and the drawn length
 * (its widest opaque run), for the size and tell-apart checks.
 */
export function enemySilhouette(kind: EnemyKind, cell = 64, above = false): { w: number; h: number; len: number; mask: number[] } {
  const w = Math.round(cell * 3);
  const h = Math.round(cell * 2.4);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  // Plan item 749: `above` draws it as a Fleet level's level run does (from above).
  wallsOn = false;
  try {
    drawEnemy(ctx, { kind, facing: 1, hit: 9, ghost: false, phase: 0, still: true, above }, w / 2, h * 0.8, cell, 0);
  } finally {
    wallsOn = true;
  }
  const d = ctx.getImageData(0, 0, w, h).data;
  const mask: number[] = [];
  let x0 = w;
  let x1 = -1;
  for (let i = 0; i < w * h; i++) {
    const on = d[i * 4 + 3]! > 160 ? 1 : 0;
    mask.push(on);
    if (on) {
      const x = i % w;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
    }
  }
  return { w, h, len: x1 >= x0 ? x1 - x0 + 1 : 0, mask };
}

/** Plan item 749: a vehicle drawn alone on a transparent canvas (a data URL), for the greyscale contact sheet:
 *  `above` draws it as a Fleet level's level run does. */
export function enemySprite(kind: EnemyKind, cell = 64, above = false): string {
  const w = Math.round(cell * 2.4);
  const h = Math.round(cell * 2);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  drawEnemy(ctx, { kind, facing: 1, hit: 9, ghost: false, phase: 0, still: true, above }, w / 2, h * 0.7, cell, 0);
  return c.toDataURL();
}

/** Plan item 114: Cath's 2D figure drawn offscreen at a cell size: her drawn height and width in px. */
export function heroSize(cell: number, face: HTMLImageElement | null): { h: number; w: number } {
  const W = Math.round(cell * 2);
  const H = Math.round(cell * 2.4);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  drawHero(ctx, { facing: 1, walking: false, swung: 9, down: false, threw: 9, selected: false }, W / 2, H * 0.9, cell, 0, face);
  const d = ctx.getImageData(0, 0, W, H).data;
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let i = 0; i < W * H; i++)
    if (d[i * 4 + 3]! > 160) {
      const x = i % W, y = (i / W) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  return { h: y1 >= y0 ? y1 - y0 + 1 : 0, w: x1 >= x0 ? x1 - x0 + 1 : 0 };
}
