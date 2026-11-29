// Plan item 770: the Saltmarsh swing bridge drawn as a bridge, not a slatted box: the creek under it, a timber deck
// with a rail down each side, the pivot post it turns on and the counterweight on its tail. Shut, the deck carries
// the lane across the creek; open, it has swung a quarter turn to lie along the creek, its deck raised and painted
// red, and the lane stops at the water. Drawing only: `bridgeOpen` in the engine decides when.

type C = CanvasRenderingContext2D;

/** One drawn part of the bridge, in cell units about the bridge's centre, along the lane (x) and across it (y). */
export interface BridgePart {
  name: "creek" | "deck" | "rail" | "pivot" | "counterweight" | "beam" | "stripe";
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}

const TIMBER = "#9a6a3e";
const TIMBER_DARK = "#5a3a22";
const RED = "#c4433a";
const WATER = "#4f93b8";

/**
 * The bridge's parts, shut or open. Shut, the deck runs along the lane (x); open, it has turned to run across it (y),
 * about the pivot at the creek's near bank.
 */
export function bridgeParts(open: boolean): BridgePart[] {
  const parts: BridgePart[] = [{ name: "creek", x: -0.5, y: -0.5, w: 1, h: 1, fill: WATER }];
  // The deck is 0.9 long and 0.56 wide; open it turns about the pivot (-0.36, 0.36) to lie along the creek.
  const deck = open ? { x: -0.62, y: -0.66, w: 0.52, h: 1.02 } : { x: -0.45, y: -0.28, w: 0.9, h: 0.56 };
  parts.push({ name: "deck", ...deck, fill: open ? RED : TIMBER });
  if (open) {
    parts.push({ name: "rail", x: deck.x, y: deck.y, w: 0.06, h: deck.h, fill: TIMBER_DARK });
    parts.push({ name: "rail", x: deck.x + deck.w - 0.06, y: deck.y, w: 0.06, h: deck.h, fill: TIMBER_DARK });
    parts.push({ name: "stripe", x: deck.x + 0.2, y: deck.y + 0.06, w: 0.12, h: deck.h - 0.12, fill: "#f4ead8" });
    parts.push({ name: "beam", x: deck.x + 0.12, y: deck.y + deck.h - 0.02, w: 0.28, h: 0.2, fill: TIMBER_DARK });
    parts.push({ name: "counterweight", x: deck.x + 0.06, y: deck.y + deck.h + 0.12, w: 0.4, h: 0.16, fill: "#6d6a64" });
  } else {
    parts.push({ name: "rail", x: deck.x, y: deck.y, w: deck.w, h: 0.06, fill: TIMBER_DARK });
    parts.push({ name: "rail", x: deck.x, y: deck.y + deck.h - 0.06, w: deck.w, h: 0.06, fill: TIMBER_DARK });
    parts.push({ name: "beam", x: deck.x - 0.12, y: -0.12, w: 0.14, h: 0.24, fill: TIMBER_DARK });
    parts.push({ name: "counterweight", x: deck.x - 0.18, y: -0.2, w: 0.12, h: 0.4, fill: "#6d6a64" });
  }
  parts.push({ name: "pivot", x: -0.44, y: 0.26, w: 0.16, h: 0.16, fill: "#3b3a38" });
  return parts;
}

/** Draws the bridge at (x, y), `s` px a cell, the lane running at `angle` radians through it. */
export function drawSwingBridge(ctx: C, x: number, y: number, s: number, angle: number, open: boolean, t: number): void {
  const parts = bridgeParts(open);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineJoin = "round";
  for (const p of parts) {
    const px = p.x * s, py = p.y * s, pw = p.w * s, ph = p.h * s;
    if (p.name === "creek") {
      // The creek crosses the lane: water with soft muddy banks, and two ripples running down it.
      ctx.fillStyle = "#7a6a4e";
      ctx.fillRect(px - s * 0.04, py, s * 0.08 + pw, ph);
      ctx.fillStyle = p.fill;
      ctx.beginPath();
      ctx.roundRect(px + s * 0.06, py - s * 0.02, pw - s * 0.12, ph + s * 0.04, s * 0.08);
      ctx.fill();
      ctx.strokeStyle = "rgba(226,243,250,0.6)";
      ctx.lineWidth = Math.max(1, s * 0.03);
      for (let k = 0; k < 3; k++) {
        const ph01 = (t * 0.3 + k / 3) % 1;
        const yy = py + ph * ph01;
        const xx = px + pw * (0.2 + 0.25 * k);
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.quadraticCurveTo(xx + s * 0.06, yy + s * 0.04, xx + s * 0.12, yy);
        ctx.stroke();
      }
      continue;
    }
    if (p.name === "pivot") {
      ctx.fillStyle = p.fill;
      ctx.beginPath();
      ctx.arc(px + pw / 2, py + ph / 2, pw / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b8b2a6";
      ctx.beginPath();
      ctx.arc(px + pw / 2 - pw * 0.12, py + ph / 2 - ph * 0.12, pw * 0.2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (p.name === "deck") {
      // A shadow on the water, then the deck, planks across its length.
      ctx.fillStyle = "rgba(20,30,40,0.3)";
      ctx.fillRect(px + s * 0.03, py + s * (open ? 0.1 : 0.05), pw, ph);
      ctx.fillStyle = p.fill;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = open ? "rgba(90,20,16,0.55)" : "rgba(60,36,18,0.55)";
      ctx.lineWidth = Math.max(1, s * 0.015);
      const along = pw > ph;
      const n = 7;
      for (let i = 1; i < n; i++) {
        ctx.beginPath();
        if (along) {
          ctx.moveTo(px + (pw * i) / n, py);
          ctx.lineTo(px + (pw * i) / n, py + ph);
        } else {
          ctx.moveTo(px, py + (ph * i) / n);
          ctx.lineTo(px + pw, py + (ph * i) / n);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = "#2b2320";
      ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.strokeRect(px, py, pw, ph);
      continue;
    }
    ctx.fillStyle = p.fill;
    ctx.fillRect(px, py, pw, ph);
    if (p.name === "rail" || p.name === "counterweight") {
      ctx.strokeStyle = "rgba(20,14,10,0.6)";
      ctx.lineWidth = Math.max(1, s * 0.012);
      ctx.strokeRect(px, py, pw, ph);
    }
  }
  ctx.restore();
}
