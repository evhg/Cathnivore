import { describe, expect, it } from "vitest";
import { buildDistrict } from "../games/cathode/src/render/levels/index";
import * as THREE from "three";
import { COAT_CUTS, SKINS, crowdStanders, farCoat, farHead, limbParts, NEAR_LIMB, nearParts, standingParts } from "../games/cathode/src/render/crowd";
import { BEANIES, HATS, SMOKE_ARM, beanieParts, carried, coatCut, cookCap, headWear, limbAngles, nearRig, NEAR_RIG, smokeLift, STREET_COATS, vendorKind } from "../games/cathode/src/render/streetlife";
import { RIM_DRIPS, wetLayout, type WetPerson } from "../games/cathode/src/render/streetwet";
import {
  DUCK_S,
  NEIGHBOUR_M,
  dressClashes,
  dressStreet,
  seedPick,
  streetLook,
  RETURN_AFTER_S,
  hearShot,
  initialState,
  pickExit,
  standerPlan,
  stepStreet,
  streetExits,
  streetLife,
  visible,
  type AgentState,
  type StreetPlan,
} from "../games/cathode/src/sim/streetlife";

const run = (plan: StreetPlan, st: AgentState[], seconds: number, quietAt: () => number) => {
  for (let t = 0; t < seconds; t += 0.05) stepStreet(plan, st, 0.05, quietAt());
};

describe("NIGHT SHIFT street life (plan item 57)", () => {
  it("market: couples and a parent with a child walk together (plan item 745)", () => {
    for (const tier of ["phone", "high"] as const) {
      const plan = streetLife("market", tier);
      const st = plan.agents.map(initialState);
      const kids = plan.agents.filter((a) => (a.scale ?? 1) < 0.8);
      const pairs = plan.agents.filter((a) => a.phase !== undefined);
      expect(kids.length).toBeGreaterThanOrEqual(1);
      expect(pairs.length - kids.length).toBeGreaterThanOrEqual(2);
      for (const a of kids) expect(a.umbrella).toBe(false);
      // Side by side, at the start and after a minute's walk: within a metre of the one they walk with.
      for (let k = 0; k < 2; k++) {
        for (const a of pairs) {
          const lead = plan.agents[a.id - 1]!;
          expect(a.phase).toBe(lead.seed);
          expect(Math.hypot(st[a.id]!.x - st[lead.id]!.x, st[a.id]!.z - st[lead.id]!.z)).toBeLessThan(1);
        }
        for (let i = 0; i < 600; i++) stepStreet(plan, st, 0.1, 1e9);
      }
    }
  });

  it("market: no two neighbours share a look and a coat, or a canopy; five looks at least (plan item 745)", () => {
    for (const tier of ["phone", "high", "ultra"] as const) {
      const plan = streetLife("market", tier);
      const dress = dressStreet(plan, 10, 9);
      // Measured 2026-11-28: each seed's own pick gave two clashing pairs on high (none on the phone).
      const seedOnly = plan.agents.map((a) => ({ look: streetLook(a), coat: seedPick(a, 1, 10), umbrella: a.umbrella ? seedPick(a, 6, 9) : -1 }));
      expect(dressClashes(plan, dress)).toBe(0);
      // Only the clashes change: most people keep their seed's colours.
      const changed = dress.filter((d, i) => d.coat !== seedOnly[i]!.coat || d.umbrella !== seedOnly[i]!.umbrella).length;
      expect(changed).toBeLessThanOrEqual(dressClashes(plan, seedOnly) * 2);
      expect(new Set(dress.map((d) => d.look)).size).toBeGreaterThanOrEqual(5);
      expect(new Set(dress.map((d) => d.coat)).size).toBeGreaterThanOrEqual(8);
      // Deterministic.
      expect(dressStreet(plan, 10, 9)).toEqual(dress);
    }
    expect(NEIGHBOUR_M).toBeGreaterThanOrEqual(2.5);
  });

  it("is deterministic per district and tier, and phones get about half the walkers", () => {
    for (const d of ["market", "plaza"]) {
      const hi = streetLife(d, "high");
      expect(streetLife(d, "high")).toEqual(hi);
      expect(streetLife(d, "ultra").agents.length).toBe(hi.agents.length);
      const ph = streetLife(d, "phone");
      const walkers = (p: StreetPlan) => p.agents.filter((a) => a.role === "walker").length;
      expect(walkers(ph)).toBeLessThanOrEqual(Math.ceil(walkers(hi) * 0.6));
      expect(walkers(ph)).toBeGreaterThanOrEqual(Math.floor(walkers(hi) * 0.4));
    }
    const m = streetLife("market", "high");
    expect(m.agents.length).toBe(51);
    expect(streetLife("market", "phone").agents.length).toBe(34);
    for (const role of ["walker", "vendor", "shelter", "shopper", "cyclist", "courier"]) expect(m.agents.some((a) => a.role === role)).toBe(true);
    // Indoors, no street.
    expect(streetLife("clinic", "high").agents).toEqual([]);
    expect(streetLife("office", "high").agents).toEqual([]);
  });

  it.each(["market", "plaza"])("%s: nobody stands or walks inside a wall, counter, car or crate", (d) => {
    const level = buildDistrict(d, "high");
    const inside = (x: number, z: number) => level.builder.colliders.some((b) => b.min.y < 1.5 && b.max.y > 0.2 && x > b.min.x - 0.2 && x < b.max.x + 0.2 && z > b.min.z - 0.2 && z < b.max.z + 0.2);
    for (const a of streetLife(d, "high").agents)
      for (let seg = 0; seg < Math.max(1, a.path.length - 1); seg++) {
      const L = a.path.length > 1 ? 24 : 1;
      const [x0, z0] = a.path[seg]!;
      const [x1, z1] = a.path[Math.min(seg + 1, a.path.length - 1)]!;
      for (let k = 0; k < L; k++) {
        const t = L > 1 ? k / (L - 1) : 0;
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        expect(inside(x, z), `${a.role} ${a.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
      }
    }
  });

  it("walkers walk; standers stand", () => {
    const plan = streetLife("market", "high");
    const st = plan.agents.map(initialState);
    const before = st.map((s) => [s.x, s.z, s.s]);
    run(plan, st, 2, () => 999);
    plan.agents.forEach((a, i) => {
      const moved = Math.hypot(st[i]!.x - before[i]![0]!, st[i]!.z - before[i]![1]!);
      if (a.path.length > 1) {
        expect(st[i]!.s - before[i]![2]!).toBeCloseTo(a.speed * 2, 0);
        expect(moved).toBeGreaterThan(0.05);
      } else expect(moved).toBe(0);
    });
  });

  it("calm -> duck -> flee -> gone -> return -> calm, on a fake clock", () => {
    const plan = streetLife("market", "high");
    const st = plan.agents.map(initialState);
    const i = plan.agents.findIndex((a) => a.role === "shopper");
    const me = st[i]!;
    // A shot 40 m away: nothing. A shot 10 m away: duck.
    expect(hearShot(plan, st, me.x, me.z - 40)).toBeGreaterThanOrEqual(0);
    expect(me.mood).toBe("calm");
    const shotAt = { x: me.x + 2, z: me.z - 10 };
    let clock = 0;
    let lastShot = 0;
    hearShot(plan, st, shotAt.x, shotAt.z);
    expect(me.mood).toBe("duck");
    const step = (s: number) => {
      for (let t = 0; t < s; t += 0.05) {
        clock += 0.05;
        stepStreet(plan, st, 0.05, clock - lastShot);
      }
    };
    step(DUCK_S * 0.5);
    expect(me.mood).toBe("duck");
    step(DUCK_S);
    expect(me.mood).toBe("flee");
    const d0 = Math.hypot(me.x - shotAt.x, me.z - shotAt.z);
    step(1);
    expect(Math.hypot(me.x - shotAt.x, me.z - shotAt.z)).toBeGreaterThan(d0);
    step(20);
    expect(me.mood).toBe("gone");
    expect(visible(me)).toBe(false);
    // Another shot keeps them away: the clock of quiet restarts.
    lastShot = clock;
    step(RETURN_AFTER_S - 5);
    expect(me.mood).toBe("gone");
    step(6);
    expect(me.mood).toBe("return");
    step(40);
    expect(me.mood).toBe("calm");
    expect(Math.hypot(me.x - plan.agents[i]!.path[0]![0], me.z - plan.agents[i]!.path[0]![1])).toBeLessThan(0.01);
  });

  it("vendors drop behind the counter and stay there until it's quiet; a suppressed shot is heard only up close", () => {
    const plan = streetLife("market", "high");
    const st = plan.agents.map(initialState);
    const v = plan.agents.findIndex((a) => a.role === "vendor");
    hearShot(plan, st, st[v]!.x - 12, st[v]!.z, true);
    expect(st[v]!.mood).toBe("calm");
    hearShot(plan, st, st[v]!.x - 5, st[v]!.z, true);
    expect(st[v]!.mood).toBe("duck");
    const x = st[v]!.x;
    run(plan, st, 10, () => 10);
    expect(st[v]!.mood).toBe("duck");
    expect(st[v]!.x).toBe(x);
    run(plan, st, 0.1, () => RETURN_AFTER_S);
    expect(st[v]!.mood).toBe("calm");
  });

  it("runs away from the shooter, never past him", () => {
    const exits: Array<[number, number]> = [[0, 50], [0, -50]];
    // Shooter north of her: she runs south even though the north exit is nearer.
    expect(pickExit(0, 10, [0, 20], exits)).toBe(1);
    expect(pickExit(0, -10, [0, -20], exits)).toBe(0);
  });

  it("a shot in the market's first view scatters the people round the spawn: their mean distance rises", () => {
    const plan = streetLife("market", "high");
    const st = plan.agents.map(initialState);
    const cath = { x: -2.5, z: 57 };
    const near = st.map((s, i) => ({ s, i })).filter(({ s }) => Math.hypot(s.x - cath.x, s.z - cath.z) < 30);
    expect(near.length).toBeGreaterThanOrEqual(8);
    const mean = () => near.reduce((n, { s }) => n + Math.hypot(s.x - cath.x, s.z - cath.z), 0) / near.length;
    const m0 = mean();
    hearShot(plan, st, cath.x, cath.z);
    // Plan item 719: within a second everyone round her has reacted: vendors down behind their counters, the rest
    // running (or already in at a doorway beside them), and the crowd round her is further off than it was.
    run(plan, st, 1, () => 1);
    for (const { s, i } of near) expect(plan.agents[i]!.role === "vendor" ? ["duck"] : ["flee", "gone"], `${plan.agents[i]!.role} ${i}`).toContain(s.mood);
    expect(mean()).toBeGreaterThan(m0);
    run(plan, st, 2, () => 3);
    expect(mean()).toBeGreaterThan(m0);
  });

  it("plan item 719: the first stall she sees is staffed and has a customer, on every tier", () => {
    for (const tier of ["phone", "high"] as const) {
      const a = streetLife("market", tier).agents;
      expect(a.some((p) => p.role === "vendor" && Math.abs(p.path[0]![1] - 49.6) < 1.6 && p.path[0]![0] > 5.3)).toBe(true);
      expect(a.some((p) => p.role === "shopper" && Math.abs(p.path[0]![1] - 49.6) < 1.6 && p.path[0]![0] < 4.3)).toBe(true);
    }
  });

  it("the Plaza rally's standers scatter too: duck, run for the square's exits, come back a minute after", () => {
    const level = buildDistrict("plaza", "high");
    const standers = crowdStanders(level.crowds ?? []);
    expect(standers.length).toBeGreaterThan(20);
    const exits = streetExits("plaza");
    expect(exits.length).toBeGreaterThan(3);
    const plan = standerPlan(standers, exits);
    expect(standerPlan(standers, exits)).toEqual(plan);
    const st = plan.agents.map(initialState);
    // A shot in the middle of the rally (plaza.ts packs 70 below the steps round (0, -16)): everyone in earshot ducks.
    const [cx, cz] = [0, -16];
    const heard = hearShot(plan, st, cx, cz);
    expect(heard).toBeGreaterThanOrEqual(70);
    expect(heard).toBe(standers.filter((s) => Math.hypot(s.x - cx, s.z - cz) <= 30).length);
    const ran = st.filter((s) => s.mood === "duck");
    const spread = () => ran.reduce((n, s) => n + Math.hypot(s.x - cx, s.z - cz), 0) / ran.length;
    const s0 = spread();
    let quiet = 0;
    run(plan, st, 3, () => (quiet += 0.05));
    expect(spread()).toBeGreaterThan(s0 + 3);
    run(plan, st, 30, () => (quiet += 0.05));
    expect(ran.every((s) => s.mood === "gone")).toBe(true);
    // Past a minute of quiet they walk back to where they stood.
    run(plan, st, 120, () => (quiet += 0.05));
    expect(st.every((s) => s.mood === "calm")).toBe(true);
    st.forEach((s, i) => expect(Math.hypot(s.x - standers[i]!.x, s.z - standers[i]!.z)).toBeLessThan(0.01));
  });
});

describe("NIGHT SHIFT rain on the street's people (plan item 57)", () => {
  const person = (over: Partial<WetPerson> = {}): WetPerson => ({ x: 2, z: 3, y: 0, yaw: 0, body: new THREE.Matrix4().makeTranslation(2, 0, 3), umbrella: true, gait: null, seed: 0.37, ...over });
  it("drips fall from the umbrella's rim and land as a crown on the ground", () => {
    const out = new Float32Array(400);
    let streaks = 0;
    let crowns = 0;
    for (let t = 0; t < 3; t += 0.02) {
      const n = wetLayout([person()], t, out);
      expect(n).toBeLessThanOrEqual(RIM_DRIPS);
      for (let i = 0; i < n; i++) {
        const [x, y, z, w] = [out[i * 4]!, out[i * 4 + 1]!, out[i * 4 + 2]!, out[i * 4 + 3]!];
        expect(Math.hypot(x - 2.08, z - 3)).toBeCloseTo(0.53, 2);
        if (w < 1) {
          streaks++;
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(1.95);
        } else {
          crowns++;
          expect(y).toBe(0);
          expect(w).toBeLessThan(2);
        }
      }
    }
    expect(streaks).toBeGreaterThan(50);
    expect(crowns).toBeGreaterThan(20);
    expect(wetLayout([person()], 1.234, out)).toBe(wetLayout([person()], 1.234, new Float32Array(400)));
  });
  it("footsteps splash left and right in turn; no umbrella, no drips; hidden people, nothing", () => {
    const out = new Float32Array(400);
    const sides = new Set<number>();
    for (let g = 0; g < Math.PI * 4; g += 0.1) {
      const n = wetLayout([person({ umbrella: false, gait: g })], 0, out);
      for (let i = 0; i < n; i++) {
        expect(out[i * 4 + 3]).toBeGreaterThanOrEqual(1);
        sides.add(Math.sign(out[i * 4 + 2]! - 3));
      }
    }
    expect([...sides].sort()).toEqual([-1, 1]);
    expect(wetLayout([person({ umbrella: false })], 0.5, out)).toBe(0);
    expect(wetLayout([person({ body: null, gait: 1 })], 0.5, out)).toBe(0);
  });
});

describe("NIGHT SHIFT near passers-by (plan item 777)", () => {
  const box = (gs: THREE.BufferGeometry[]) => {
    const b = new THREE.Box3();
    for (const g of gs) {
      g.computeBoundingBox();
      b.union(g.boundingBox!);
    }
    return b;
  };
  for (const lo of [false, true]) {
    it(`a near figure has a head, hair, hands and a flared hem (${lo ? "phone" : "desktop"} cut)`, () => {
      const p = nearParts(lo);
      const head = box(p.named.head);
      const hair = box(p.named.hair);
      const hands = box(p.named.hands);
      const hem = box(p.named.hem);
      // A head on a neck at about 1.7 m, the hair over its crown and falling behind it.
      expect(head.max.y).toBeGreaterThan(1.75);
      expect(head.min.y).toBeLessThan(1.5);
      expect(hair.max.y).toBeGreaterThan(head.max.y);
      expect(hair.min.x).toBeLessThan(head.min.x);
      // Two hands, at the ends of the arms, either side of the hips.
      expect(hands.min.z).toBeLessThan(-0.18);
      expect(hands.max.z).toBeGreaterThan(0.18);
      expect(hands.min.y).toBeGreaterThan(0.65);
      expect(hands.max.y).toBeLessThan(0.9);
      // The coat's skirt flares to a hem below the knee, wider than the waist.
      expect(hem.min.y).toBeLessThan(0.55);
      expect(hem.max.z - hem.min.z).toBeGreaterThan(0.6);
      // More shaped than the far figure: the near head alone outweighs the far figure's whole skin.
      const far = standingParts(lo);
      const verts = (gs: THREE.BufferGeometry[]) => gs.reduce((n, g) => n + g.getAttribute("position").count, 0);
      expect(verts(p.named.head)).toBeGreaterThan(verts(far.skin) * 0.8);
      expect(p.bag.length + p.fish.length + p.lantern.glass.length).toBeGreaterThanOrEqual(5);
    });
  }

  it("walkers carry a tote, a fish or a lantern; vendors, riders and umbrella holders don't", () => {
    const plan = streetLife("market", "high");
    const kinds = plan.agents.map((a) => carried(a));
    expect(kinds.filter((k) => k !== "none").length).toBeGreaterThanOrEqual(4);
    expect(new Set(kinds.filter((k) => k !== "none")).size).toBeGreaterThanOrEqual(2);
    plan.agents.forEach((a, i) => {
      if (a.umbrella || a.role === "vendor" || a.role === "cyclist" || a.role === "courier") expect(kinds[i]).toBe("none");
    });
  });

  it("the far figure: three coat cuts with distinct silhouettes, limbs that stride, fewer triangles than the old stack (plan item 796)", () => {
    const tris = (gs: THREE.BufferGeometry[]) => gs.reduce((n, g) => n + (g.index ? g.index.count : g.getAttribute("position").count) / 3, 0);
    for (const lo of [false, true]) {
      // Hem height and hem width tell the cuts apart at 30 m.
      const hems = COAT_CUTS.map((c) => box(farCoat(c, lo)));
      for (let i = 0; i < hems.length; i++)
        for (let j = i + 1; j < hems.length; j++)
          expect(Math.abs(hems[i]!.min.y - hems[j]!.min.y) > 0.06 || Math.abs(hems[i]!.max.z - hems[j]!.max.z) > 0.06).toBe(true);
      // Coat, head and four limbs weigh less than the cylinder-and-ball figure they replace.
      const old = standingParts(lo);
      const h = farHead(lo);
      expect(tris(farCoat("cape", lo)) + tris(h.skin) + tris(h.dark) + 4 * tris(limbParts(lo))).toBeLessThan(tris(old.coat) + tris(old.skin) + tris(old.dark));
    }
    // Every market walker gets a cut; at least three cuts on the street at D and two on the phone.
    expect(new Set(streetLife("market", "high").agents.map((a) => coatCut(a))).size).toBe(3);
    expect(new Set(streetLife("market", "phone").agents.map((a) => coatCut(a, true))).size).toBe(2);
    // A walker's legs alternate across the stride and the arms swing against them; standing, they hang still.
    const base = { moving: true, running: false, rider: false, umbrella: false, t: 0, seed: 1 };
    const a = limbAngles({ ...base, ph: Math.PI / 2 });
    const b = limbAngles({ ...base, ph: (3 * Math.PI) / 2 });
    expect(a[0]).toBeGreaterThan(0.3);
    expect(b[0]).toBeLessThan(-0.3);
    expect(Math.sign(a[2])).toBe(-Math.sign(a[0]));
    const still = limbAngles({ ...base, moving: false, ph: 1 });
    expect(Math.max(...still.map(Math.abs))).toBeLessThan(0.12);
    // The umbrella hand stays up at the shaft mid-stride.
    expect(limbAngles({ ...base, umbrella: true, ph: 1 })[3]).toBeCloseTo(0.75);
  });

  it("plan item 809: hats, hoods, beanies and bare heads on every tier; a beanie covers the hair; no headwear reads as skin", () => {
    for (const tier of ["phone", "high"] as const) {
      const plan = streetLife("market", tier);
      const kinds = new Map<string, number>();
      for (const a of plan.agents) kinds.set(headWear(a), (kinds.get(headWear(a)) ?? 0) + 1);
      for (const k of ["hair", "hat", "hood", "beanie"]) expect(kinds.get(k) ?? 0, `${tier} ${k}`).toBeGreaterThanOrEqual(1);
      // Umbrella holders, vendors and children are bare-headed.
      for (const a of plan.agents) if (a.umbrella || a.role === "vendor" || (a.scale ?? 1) < 0.8) expect(headWear(a)).toBe("hair");
      // Still no two neighbours alike (the beanie is a look of its own).
      expect(dressClashes(plan, dressStreet(plan, 10, 9))).toBe(0);
    }
    // The beanie sits over the far head's hair ball (centre y 1.72, radius about 0.11) down to the brow.
    const b = box(beanieParts(true));
    expect(b.max.y).toBeGreaterThan(1.72 + 0.1);
    expect(b.min.y).toBeLessThan(1.73);
    expect(b.max.x).toBeGreaterThan(0.1);
    // Felt and knit stay clear of the skin tones: every swatch at least 0.12 from every skin in sRGB.
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    for (const w of [...HATS, ...BEANIES])
      for (const sk of SKINS) {
        const [u, v] = [rgb(w), rgb(sk)];
        expect(Math.hypot(u[0]! - v[0]!, u[1]! - v[1]!, u[2]! - v[2]!), `${w} vs ${sk}`).toBeGreaterThan(0.12);
      }
  });

  it("plan item 809: vendors are cooks (whites, a cap) or fishmongers; smokers take a drag every few seconds", () => {
    const plan = streetLife("market", "high");
    const trades = new Set(plan.agents.map((a) => vendorKind(a)).filter(Boolean));
    expect([...trades].sort()).toEqual(["cook", "fishmonger"]);
    for (const a of plan.agents) if (a.role !== "vendor") expect(vendorKind(a)).toBeNull();
    // The cap stands over the head (top of the hair ball about 1.82).
    expect(box(cookCap(true)).max.y).toBeGreaterThan(1.86);
    // Some standers smoke, nobody under an umbrella or walking does.
    for (const tier of ["phone", "high"] as const) {
      const ag = streetLife("market", tier).agents;
      const smokers = ag.filter((a) => smokeLift(a, 0) !== null);
      expect(smokers.length, tier).toBeGreaterThanOrEqual(2);
      for (const a of smokers) {
        expect(a.umbrella).toBe(false);
        expect(["shelter", "shopper"]).toContain(a.role);
        // Over 10 s the hand comes all the way up and all the way down.
        const lifts = Array.from({ length: 200 }, (_, k) => smokeLift(a, k * 0.05)!);
        expect(Math.max(...lifts)).toBe(1);
        expect(Math.min(...lifts)).toBe(0);
      }
    }
    // A couple under one umbrella: the lead holds it over a partner who has none.
    for (const tier of ["phone", "high"] as const) {
      const ag = streetLife("market", tier).agents;
      const sharers = ag.filter((a) => a.shares !== undefined);
      expect(sharers.length, tier).toBeGreaterThanOrEqual(1);
      for (const a of sharers) {
        const partner = ag[a.id + 1]!;
        expect(a.umbrella).toBe(true);
        expect(partner.umbrella).toBe(false);
        expect(partner.phase).toBe(a.seed);
      }
    }
    const base = { moving: false, running: false, rider: false, umbrella: false, ph: 0, t: 0, seed: 1 };
    expect(limbAngles({ ...base, smoke: 1 })[3]).toBeCloseTo(SMOKE_ARM.swing);
    expect(limbAngles({ ...base, smoke: 0 })[3]).toBeLessThan(0.12);
  });
});

// Plan item 809: standers in pairs chat, facing each other; a third wheel or a lone stander doesn't turn.
describe("chatting standers", () => {
  it("a mutual nearest pair within reach face each other; others keep their own heading", async () => {
    const { chatYaws } = await import("../games/cathode/src/render/streetlife");
    const pts = [
      { x: 0, z: 0, standing: true },
      { x: 2, z: 0, standing: true },
      { x: 10, z: 0, standing: true },
      { x: 0.5, z: 0.5, standing: false },
      null,
    ];
    const c = chatYaws(pts);
    expect(c[0]!.with).toBe(1);
    expect(c[1]!.with).toBe(0);
    // the body's +x looks along the yaw: (cos y, -sin y) points at the partner
    expect(Math.cos(c[0]!.yaw)).toBeCloseTo(1);
    expect(Math.cos(c[1]!.yaw)).toBeCloseTo(-1);
    expect(c[2]).toBeNull();
    expect(c[3]).toBeNull();
    expect(c[4]).toBeNull();
    const far = chatYaws([{ x: 0, z: 0, standing: true }, { x: 0, z: 3, standing: true }])
    expect(far).toEqual([null, null]);
    const tri = chatYaws([{ x: 0, z: 0, standing: true }, { x: 1, z: 0, standing: true }, { x: 2.5, z: 0, standing: true }]);
    expect(tri[2]).toBeNull();
    // facing along z: the partner at +z needs -sin(yaw) = 1
    const v = chatYaws([{ x: 0, z: 0, standing: true }, { x: 0, z: 1.5, standing: true }]);
    expect(-Math.sin(v[0]!.yaw)).toBeCloseTo(1);
    // the market's own standers pair up: one talking pair on the phone (10 standers), three or more on high (18)
    for (const tier of ["phone", "high"] as const) {
      const ag = streetLife("market", tier).agents;
      const pts = ag.map((a) => ({ x: a.path[0]![0], z: a.path[0]![1], standing: a.path.length <= 1 && !["vendor", "cyclist", "courier"].includes(a.role) }));
      expect(chatYaws(pts).filter(Boolean).length, tier).toBeGreaterThanOrEqual(tier === "phone" ? 2 : 6);
    }
  });
});

describe("NIGHT SHIFT near figures move their limbs (plan item 809)", () => {
  it("tags the near figure's arms, legs, hands and carried things by limb, and leaves the head and coat body still", () => {
    const n = nearParts(true);
    const kinds = (gs: THREE.BufferGeometry[]) => new Set(gs.flatMap((g) => Array.from((g.getAttribute("aLimb")?.array as Float32Array | undefined) ?? [0])));
    expect(kinds(n.coat)).toEqual(new Set([0, NEAR_LIMB.armL, NEAR_LIMB.armR]));
    expect(kinds(n.dark)).toEqual(new Set([0, NEAR_LIMB.legL, NEAR_LIMB.legR]));
    expect(kinds(n.named.hands)).toEqual(new Set([NEAR_LIMB.armL, NEAR_LIMB.armR]));
    expect(kinds(n.named.head)).toEqual(new Set([0]));
    expect(kinds(n.bag)).toEqual(new Set([NEAR_LIMB.armR]));
  });
  it("walks with the far rig's stride, holds the umbrella at the chest and brings the cigarette up on a drag", () => {
    const walk = limbAngles({ moving: true, running: false, rider: false, umbrella: false, ph: 1.2, t: 0, seed: 3 });
    const r = nearRig(walk, false, 0);
    expect(r.slice(0, 4)).toEqual(walk);
    expect(Math.abs(r[0])).toBeGreaterThan(0.2);
    const umb = nearRig(limbAngles({ moving: true, running: false, rider: false, umbrella: true, ph: 1.2, t: 0, seed: 3 }), true, 0);
    expect(umb[3]).toBe(NEAR_RIG.umbrella.arm);
    expect(umb[5]).toBe(NEAR_RIG.umbrella.elbow);
    const still = limbAngles({ moving: false, running: false, rider: false, umbrella: false, ph: 0, t: 0, seed: 3 });
    const drag = nearRig(limbAngles({ moving: false, running: false, rider: false, umbrella: false, ph: 0, t: 0, seed: 3, smoke: 1 }), false, 1);
    expect(drag[3]).toBeCloseTo(NEAR_RIG.smoke.arm);
    expect(drag[5]).toBeCloseTo(NEAR_RIG.smoke.elbow);
    expect(nearRig(still, false, 0)[5]).toBeLessThan(0.3);
  });

  it("plan item 891: under the sodium lamps the coats keep their hues, and no look and coat is worn by over 30%", () => {
    // A coat as the sodium lamp lights it (about 1, 0.78, 0.5): its hue in degrees and saturation.
    const lit = (h: string) => {
      const [r, g, b] = [1, 3, 5].map((i, k) => (parseInt(h.slice(i, i + 2), 16) / 255) * [1, 0.78, 0.5][k]!) as [number, number, number];
      const c = new THREE.Color(r, g, b);
      const hsl = { h: 0, s: 0, l: 0 };
      c.getHSL(hsl, THREE.LinearSRGBColorSpace);
      return { hue: hsl.h * 360, sat: hsl.s };
    };
    // At most one saturated coat lights to within 20 degrees of red (oxblood); plum and rust joined it before.
    const reds = STREET_COATS.map(lit).filter((c) => c.sat > 0.4 && (c.hue < 20 || c.hue > 340));
    expect(reds.length).toBeLessThanOrEqual(1);
    // Some coats light cool (blue to violet) and some green, not all warm.
    expect(STREET_COATS.map(lit).filter((c) => c.hue > 180 && c.hue < 320).length).toBeGreaterThanOrEqual(3);
    expect(STREET_COATS.map(lit).filter((c) => c.hue > 80 && c.hue < 170).length).toBeGreaterThanOrEqual(2);
    for (const tier of ["phone", "high"] as const) {
      const plan = streetLife("market", tier);
      const dress = dressStreet(plan, STREET_COATS.length, 9);
      const count = new Map<string, number>();
      for (const d of dress) count.set(`${d.look}/${d.coat}`, (count.get(`${d.look}/${d.coat}`) ?? 0) + 1);
      expect(Math.max(...count.values()) / dress.length).toBeLessThanOrEqual(0.3);
      expect(new Set(dress.map((d) => d.look)).size).toBeGreaterThanOrEqual(5);
    }
  });
});
