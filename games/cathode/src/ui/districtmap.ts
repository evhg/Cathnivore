import { districtLeads, travelOptions, travelUrl } from "../game/zones";
import { SECRETS, found } from "../game/secrets";
import { districtInfo } from "../render/levels";
import { button, el, svg, trapTab } from "./dom";
import { mapPlan, type PlanInput, type Rect } from "./mapplan";

// Plan item 12: the district map (M) is a drawn plan pinned to the same cork as the case board: a surveyor's
// sheet in ink on paper with the street (or the floor) to scale, everything solid at body height inked in,
// the landmarks and rooms named, the found secrets marked, Cath's dot and the objective ringed in red pencil.
// The notes beside it carry the key, the leads and the water taxi. Layout lives in mapplan.ts (unit-tested).

const f = (v: number): string => String(Math.round(v * 100) / 100);

function rect(r: Rect, cls: string, parent: Element): SVGRectElement {
  return svg("rect", { x: f(r.x0), y: f(r.z0), width: f(r.x1 - r.x0), height: f(r.z1 - r.z0), class: cls }, parent);
}

/** A hand-drawn ring: two loops a little apart, so it reads drawn in pencil, not computed. */
function pencilRing(cx: number, cz: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i <= 44; i++) {
    const a = (i / 36) * Math.PI * 2 - 0.6;
    const rr = r * (1 + 0.06 * Math.sin(i * 1.7)) + (i > 36 ? 0.35 : 0);
    pts.push(`${f(cx + Math.cos(a) * rr)},${f(cz + Math.sin(a) * rr * 0.92)}`);
  }
  return `M ${pts.join(" L ")}`;
}

/** Plan item 762: the landmark glyphs, inked in a 4 m box centred on the spot (paths in metres, y down). */
const GLYPHS: Record<string, string> = {
  // a bowl with steam and chopsticks
  noodles: "M-1.7 0.1h3.4a1.7 1.5 0 0 1-3.4 0zM-0.6 1.6h1.2M0.6-0.3l1.6-2.1M1-0.2l1.7-1.7M-0.9-0.6q-0.4-0.6 0-1.2t0-1.2M0-0.6q-0.4-0.6 0-1.2",
  // a striped stall awning on two poles
  stalls: "M-1.9-0.8l0.5-1.3h2.8l0.5 1.3zM-0.9-2.1l-0.2 1.3M0-2.1v1.3M0.9-2.1l0.2 1.3M-1.6-0.8v2.4M1.6-0.8v2.4M-1.9 0.4h3.8",
  // a barrier arm on a post, with the camera on its pole
  checkpoint: "M-1.9 1.8v-2.6M-1.9-0.6l3.9-0.9M-0.9-0.8l0.2 0.5M0.3-1.1l0.2 0.5M1.4-1.3l0.2 0.5M-1.9-0.8v-1.2h1.1v0.6h-1.1",
  // the office: a pitched roof, a door, a lit window
  market: "M-1.8 1.8v-2.4l1.8-1.4l1.8 1.4v2.4zM-0.4 1.8v-1.3h0.8v1.3M0.7-0.4h0.6v0.6h-0.6zM-1.3-0.4h0.6v0.6h-0.6z",
  // the water: three ripples
  water: "M-1.9-0.9q0.5-0.5 1 0t1 0t1 0t0.9 0M-1.9 0.2q0.5-0.5 1 0t1 0t1 0t0.9 0M-1.4 1.3q0.5-0.5 1 0t1 0t0.9 0",
  // the water taxi: a hull, a cabin, a wake
  taxi: "M-1.9 0.2h3.8l-0.7 1h-2.6zM-0.9 0.2v-1h1.5l0.4 1M-2 1.9q0.5-0.4 1 0t1 0t1 0",
  // the far bank's wings
  clinicSign: "M-0.5-1.8h1v1.3h1.3v1h-1.3v1.3h-1v-1.3h-1.3v-1h1.3z",
  clinicBins: "M-1.3-1.2h2.6l-0.3 2.9h-2zM-1.6-1.2h3.2M-0.4-1.6h0.8",
  plazaFountain: "M-1.9 0.6h3.8a1.9 0.9 0 0 1-3.8 0zM-0.3 0.6v-1.6h0.6v1.6M-1-1.4q1-1 2 0",
  plazaStatue: "M-1.2 1.8h2.4v-0.8h-2.4zM-0.6 1v-1.6h1.2v1.6M0-0.6v-0.4M0-1.4a0.4 0.4 0 1 1 0.01 0",
  towerGlass: "M-1.2 1.8v-3.6h2.4v3.6zM-1.2-0.6h2.4M-1.2 0.6h2.4M0-1.8v3.6",
  towerLobby: "M-1.5-1.5h3v3h-3zM-0.9-0.9h1.8M-0.9 0h1.8M-0.9 0.9h1.2",
  vaultDoor: "M0-1.9a1.9 1.9 0 1 1-0.01 0zM0-0.9a0.9 0.9 0 1 1-0.01 0zM0-1.9v1M0 0.9v1M-1.9 0h1M0.9 0h1",
  vaultGuard: "M-1.8 1.6v-1.6l1.8-1.5l1.8 1.5v1.6zM-0.6 1.6v-0.9a0.6 0.6 0 0 1 1.2 0v0.9",
};

/** Draws the plan into an SVG whose viewBox is in metres. */
export function drawPlan(input: PlanInput): SVGSVGElement {
  const p = mapPlan(input);
  const s = p.sheet;
  const map = svg("svg", { viewBox: `${f(s.x0)} ${f(s.z0)} ${f(s.x1 - s.x0)} ${f(s.z1 - s.z0)}`, class: "dmap-svg", role: "img" });
  const defs = svg("defs", {}, map);
  const hatch = svg("pattern", { id: "dmap-hatch", width: 1.2, height: 1.2, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
  svg("line", { x1: 0, y1: 0, x2: 0, y2: 1.2, class: "dmap-hatch-line" }, hatch);
  // Plan item 762: ripple hatching on the inked water, short broken strokes offset row to row
  const waves = svg("pattern", { id: "dmap-waves", width: 5, height: 2.6, patternUnits: "userSpaceOnUse" }, defs);
  svg("path", { d: "M 0.3,0.9 q 0.6,-0.45 1.2,0 t 1.2,0 M 2.8,2.2 q 0.6,-0.45 1.2,0 t 0.9,0", class: "dmap-wave" }, waves);
  const grid = svg("pattern", { id: "dmap-grid", width: 10, height: 10, patternUnits: "userSpaceOnUse" }, defs);
  svg("path", { d: "M 10,0 L 0,0 0,10", class: "dmap-grid-line" }, grid);

  rect(s, "dmap-paper", map);
  rect(s, "dmap-grid", map);
  for (const g of p.ground) {
    rect(g.r, `dmap-g dmap-${g.kind}`, map);
    if (g.kind === "water" || g.kind === "flood") rect(g.r, "dmap-waves", map);
  }
  // Plan item 762: the block's buildings, each its own footprint, hatched and outlined in ink
  const plots = svg("g", { class: "dmap-plots" }, map);
  for (const r of p.plots) rect(r, "dmap-plot", plots);
  for (const r of p.farBank) rect(r, "dmap-far", plots);
  // The road's centre line.
  const road = p.ground.find((g) => g.kind === "road");
  if (road) {
    const x = (road.r.x0 + road.r.x1) / 2;
    svg("line", { x1: f(x), y1: f(road.r.z0), x2: f(x), y2: f(road.r.z1), class: "dmap-centre" }, map);
  }
  for (const z of p.dividers) svg("line", { x1: f(s.x0 + 0.6), y1: f(z), x2: f(-10), y2: f(z), class: "dmap-divider" }, map);
  const solids = svg("g", { class: "dmap-solids" }, map);
  for (const r of p.solids) rect(r, "", solids);
  if (p.flyover) {
    rect(p.flyover, "dmap-flyover", map);
  }
  if (p.ground.some((g) => g.kind === "floor")) rect(p.bounds, "dmap-walls", map);
  for (const w of p.wings) rect(w, "dmap-wing", map);
  const glyphs = svg("g", { class: "dmap-glyphs" }, map);
  for (const gl of p.glyphs) {
    const d = GLYPHS[gl.id];
    if (!d) continue;
    const g = svg("g", { class: "dmap-glyph", transform: `translate(${f(gl.x)} ${f(gl.z)})`, "data-landmark": gl.id }, glyphs);
    svg("circle", { r: 2.5, class: "dmap-glyph-plate" }, g);
    svg("path", { d, class: "dmap-glyph-ink" }, g);
  }
  for (const sec of p.secrets) {
    svg("rect", { x: f(sec.x - 0.8), y: f(sec.z - 0.8), width: 1.6, height: 1.6, transform: `rotate(45 ${f(sec.x)} ${f(sec.z)})`, class: "dmap-secret" }, map);
  }
  for (const t of p.tips) {
    const d = 1.3;
    svg("path", { d: `M${f(t.x - d)} ${f(t.z - d)}L${f(t.x + d)} ${f(t.z + d)}M${f(t.x + d)} ${f(t.z - d)}L${f(t.x - d)} ${f(t.z + d)}`, class: "dmap-tip" }, map);
  }
  if (p.goal) svg("path", { d: pencilRing(p.goal.x, p.goal.z, 2.6), class: "dmap-goal" }, map);
  svg("circle", { cx: f(p.cath.x), cy: f(p.cath.z), r: 1.1, class: "dmap-halo" }, map);
  svg("circle", { cx: f(p.cath.x), cy: f(p.cath.z), r: 1.1, class: "dmap-cath" }, map);

  const labels = svg("g", { class: "dmap-labels" }, map);
  for (const l of p.labels) {
    if (l.leader) {
      const lx = Math.max(l.box.x0, Math.min(l.box.x1, l.leader.x));
      const lz = Math.max(l.box.z0, Math.min(l.box.z1, l.leader.z));
      svg("line", { x1: f(l.leader.x), y1: f(l.leader.z), x2: f(lx), y2: f(lz), class: `dmap-leader dmap-leader-${l.kind}` }, labels);
    }
    const t = svg("text", { x: f(l.x), y: f(l.z), "font-size": l.size, class: `dmap-t dmap-t-${l.kind}` }, labels);
    t.textContent = l.text;
  }
  // Compass and a 10 m scale bar in the bottom-right margin.
  const g = svg("g", { class: "dmap-legend", transform: `translate(${f(p.legend.x)} ${f(p.legend.z)})` }, map);
  svg("path", { d: "M -2.4,-1.2 l 1.4,-5 l 1.4,5 l -1.4,-1.2 z", class: "dmap-north" }, g);
  const n = svg("text", { x: -1, y: -7, "font-size": 2.1, "text-anchor": "middle", class: "dmap-t dmap-t-north" }, g);
  n.textContent = "N";
  svg("path", { d: "M -15,0 v -0.8 M -15,0 h 10 v -0.8 M -10,0 v -0.5", class: "dmap-scale" }, g);
  const sc = svg("text", { x: -10, y: -1.6, "font-size": 2, "text-anchor": "middle", class: "dmap-t dmap-t-scale" }, g);
  sc.textContent = "10 m";
  // Plan item 762: the sheet's wear: a fold across its middle both ways, and the surveyor's rubber stamp
  const mx = (s.x0 + s.x1) / 2;
  const mz = (s.z0 + s.z1) / 2;
  const wear = svg("g", { class: "dmap-wear", "aria-hidden": "true" }, map);
  svg("line", { x1: f(mx), y1: f(s.z0), x2: f(mx), y2: f(s.z1), class: "dmap-fold" }, wear);
  svg("line", { x1: f(mx + 0.25), y1: f(s.z0), x2: f(mx + 0.25), y2: f(s.z1), class: "dmap-fold-lit" }, wear);
  svg("line", { x1: f(s.x0), y1: f(mz), x2: f(s.x1), y2: f(mz), class: "dmap-fold" }, wear);
  svg("line", { x1: f(s.x0), y1: f(mz + 0.25), x2: f(s.x1), y2: f(mz + 0.25), class: "dmap-fold-lit" }, wear);
  const st = svg("g", { class: "dmap-stamp", transform: `translate(${f(p.stamp.x)} ${f(p.stamp.z)}) rotate(-7)` }, wear);
  svg("rect", { x: -7.2, y: -3.2, width: 14.4, height: 6.4, rx: 0.8, class: "dmap-stamp-box" }, st);
  const s1 = svg("text", { x: 0, y: -0.4, "font-size": 2.2, "text-anchor": "middle", class: "dmap-stamp-t" }, st);
  s1.textContent = "SURVEYED";
  const s2 = svg("text", { x: 0, y: 2.1, "font-size": 1.5, "text-anchor": "middle", class: "dmap-stamp-t" }, st);
  s2.textContent = "NIGHT OF THE 7TH";
  return map;
}

/** The district map (M): the drawn plan, Cath's position and the objective. Returns a close function. */
export function openDistrictMap(
  parent: Element,
  at: { x: number; z: number },
  objective: { x: number; z: number } | null,
  onClose: () => void = () => {},
  jobsDone: readonly string[] = [],
  colliders: PlanInput["colliders"] = [],
): () => void {
  const here = new URLSearchParams(location.search).get("district") ?? "market";
  const info = districtInfo(here);
  const wrap = el("div", "coach case-board district-map", parent);
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-label", `Map of ${info.name}`);
  const cork = el("div", "case-cork dmap-cork", wrap);
  const head = el("header", "case-head", cork);
  const titles = el("div", "case-titles", head);
  el("h2", "", titles, info.name);
  el("p", "case-eyebrow", titles, `Act ${info.act} · Survey sheet · M or Esc to close`);
  const body = el("div", "dmap-body", cork);
  const sheet = el("figure", "dmap-sheet", body);
  el("i", "case-pin dmap-pin-l", sheet);
  el("i", "case-pin dmap-pin-r", sheet);
  const plan = drawPlan({ district: here, at, objective, jobsDone, colliders });
  plan.setAttribute("aria-label", `Plan of ${info.name}${objective ? ", objective ringed" : ""}`);
  sheet.append(plan);
  // On a short screen the sheet is taller than the board: start it scrolled to Cath.
  requestAnimationFrame(() => plan.querySelector(".dmap-cath")?.scrollIntoView({ block: "center", inline: "nearest" }));

  const notes = el("div", "dmap-notes", body);
  const keyCard = el("div", "dmap-card", notes);
  el("i", "case-pin", keyCard);
  const key = el("ul", "dmap-key", keyCard);
  el("li", "dmap-k-cath", key, "Cath");
  el("li", "dmap-k-goal", key, "Objective");
  if (here === "market") el("li", "dmap-k-secret", key, `Secrets found ${found(jobsDone)} of ${SECRETS.length}`);
  el("li", "dmap-k-solid", key, "Walls, stalls and cover");
  const leadCard = el("div", "dmap-card", notes);
  el("i", "case-pin", leadCard);
  el("h3", "", leadCard, "Leads");
  const leads = el("ul", "dmap-leads", leadCard);
  for (const d of districtLeads(jobsDone)) {
    const li = el("li", d.open ? "is-open" : "is-locked", leads);
    el("b", "", li, `Act ${d.act}`);
    li.append(` ${d.name}`);
    el("span", "dmap-lead-state", li, d.open ? "On the board" : "Locked");
  }
  const trips = travelOptions(jobsDone).filter((d) => d.id !== here);
  if (trips.length) {
    const taxi = el("div", "dmap-card dmap-taxi", notes);
    el("i", "case-pin", taxi);
    el("h3", "", taxi, "Water taxi");
    for (const d of trips) {
      button("btn", taxi, `Travel to ${d.name}`).addEventListener("click", () => {
        // C14: the loading screen on the other side carries the travel motif.
        try {
          sessionStorage.setItem("cathode.travel", "1");
        } catch {
          // No storage: an ordinary arrival.
        }
        location.search = travelUrl(d.id, location.search);
      });
    }
  }
  const back = button("btn btn-primary", notes, "Back to the street");
  const close = (): void => {
    window.removeEventListener("keydown", onKey);
    wrap.remove();
    onClose();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.code === "KeyM" || e.code === "Escape") close();
    else trapTab(wrap, e);
  };
  window.addEventListener("keydown", onKey);
  back.addEventListener("click", close);
  back.focus({ preventScroll: true });
  return close;
}
