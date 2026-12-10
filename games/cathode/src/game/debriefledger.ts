// Plan item 17: the visit's ledger for the morning-after debrief. One visit runs from a district's load to its case
// closing; a restart from a checkpoint rebuilds the session but stays the same visit (it counts as a restart), so
// the ledger lives here, outside the session. The stills are JPEG frames grabbed just after the best kills.

import { bestStills, emptyLedger, type DebriefLedger } from "../sim/debrief";

export interface VisitStill {
  score: number;
  src: string;
  caption: string;
}

export interface Visit {
  district: string;
  ledger: DebriefLedger;
  stills: VisitStill[];
  xp0: number;
  scrip0: number;
  /** The debrief has been shown for this visit's case. */
  shown: boolean;
}

let visit: Visit | null = null;

/** The visit for a session starting in `district`: the same one on a restart there, else a fresh ledger. */
export function beginVisit(district: string, restart: boolean, c: { xp: number; scrip: number }, maxHp: number): Visit {
  if (restart && visit && visit.district === district) {
    visit.ledger.restarts++;
    return visit;
  }
  visit = { district, ledger: emptyLedger(maxHp), stills: [], xp0: c.xp, scrip0: c.scrip, shown: false };
  return visit;
}

/** Keeps a still if it ranks in the best three so far. */
export function keepStill(v: Visit, s: VisitStill): void {
  v.stills = bestStills([...v.stills, s], 3);
}

/** Whether a kill of this score would make the best three (so the frame is worth grabbing). */
export function wantsStill(v: Visit, score: number): boolean {
  return v.stills.length < 3 || v.stills.some((s) => s.score < score);
}

/** Grabs the canvas into a small JPEG (call right after the frame is drawn, in the same task). */
export function grabFrame(canvas: HTMLCanvasElement, w = 360): string | null {
  const cw = canvas.width;
  const ch = canvas.height;
  if (!cw || !ch) return null;
  const c = document.createElement("canvas");
  // A 4:3 crop from the middle of the frame: the kill is under the crosshair.
  const h = Math.round((w * 3) / 4);
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return null;
  const sh = Math.min(ch, (cw * 3) / 4);
  const sw = (sh * 4) / 3;
  try {
    g.drawImage(canvas, (cw - sw) / 2, (ch - sh) / 2, sw, sh, 0, 0, w, h);
    return c.toDataURL("image/jpeg", 0.82);
  } catch {
    return null;
  }
}

/**
 * Plan item 953: a scoped headshot's frame as a halftone still, the way a morning paper would print it: the lens's
 * circle from the middle of the frame, ink dots on newsprint sized by how dark each cell is, inside an inked ring.
 * Call right after the frame is drawn, in the same task.
 */
export function grabHalftone(canvas: HTMLCanvasElement, w = 360): string | null {
  const cw = canvas.width;
  const ch = canvas.height;
  if (!cw || !ch) return null;
  const h = Math.round((w * 3) / 4);
  const cell = 5;
  const gw = Math.ceil(w / cell);
  const gh = Math.ceil(h / cell);
  const small = document.createElement("canvas");
  small.width = gw;
  small.height = gh;
  const sg = small.getContext("2d", { willReadFrequently: true });
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!sg || !g) return null;
  // The lens is about 80% of the short side: take that square's middle, 4:3, so the ring sits inside the still.
  const sh = Math.min(cw, ch) * 0.8;
  const sw = (sh * 4) / 3;
  try {
    sg.drawImage(canvas, (cw - sw) / 2, (ch - sh) / 2, sw, sh, 0, 0, gw, gh);
    const px = sg.getImageData(0, 0, gw, gh).data;
    g.fillStyle = "#ece6da";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d1a16";
    const cx = w / 2;
    const cy = h / 2;
    const r = h * 0.47;
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const i = (y * gw + x) * 4;
        // Luminance with the paper's contrast: the lamp-lit wall keeps a light screen, the shadows go to ink.
        const l = Math.min(1, Math.max(0, ((0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!) / 255 - 0.12) * 1.5));
        const dx = x * cell + cell / 2;
        const dy = y * cell + cell / 2;
        if (Math.hypot(dx - cx, dy - cy) > r + cell) continue;
        const dot = (cell / 2) * Math.sqrt(1 - l) * 1.3;
        if (dot < 0.3) continue;
        g.beginPath();
        g.arc(dx, dy, dot, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Outside the lens the print is solid ink, as the scope saw it, with a clean edge.
    g.beginPath();
    g.rect(0, 0, w, h);
    g.arc(cx, cy, r, 0, Math.PI * 2, true);
    g.fill("evenodd");
    // The reticle, inked over the print.
    g.strokeStyle = "#1d1a16";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx - r, cy);
    g.lineTo(cx + r, cy);
    g.moveTo(cx, cy - r);
    g.lineTo(cx, cy + r);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
    return c.toDataURL("image/jpeg", 0.85);
  } catch {
    return null;
  }
}
