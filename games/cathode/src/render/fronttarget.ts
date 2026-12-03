// Plan items 464, 538 and 767: the class pick's test-fire target, a crate with something glass on it. Item 767's
// critique: the same crate and green bottle stood in every class's best-lit spot, so the five rooms shared one prop.
// Each class now dresses its own: the Ghost three empties on an olive ammo crate, the Butcher a jar of beets on a
// scrubbed crate stamped PRIME, the Gunslinger a whiskey bottle on a branded bourbon crate, the Wirewitch a lit bulb on
// a grey spares crate, the Fixer the wine bottle on a FRAGILE crate. The glass piece is always the one named "bottle"
// (a test shot hides it, glass flies); its pieces are untextured standard materials and the crate swaps only its map,
// so no class compiles a new program.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const TARGET_CLASSES = ["ghost", "butcher", "gunslinger", "wirewitch", "fixer"] as const;
type TargetClass = (typeof TARGET_CLASSES)[number];

/** The crate's paint and stencil per class: slat colours, end battens, the stencil word and its ink. */
export const CRATE_LOOK: Record<TargetClass, { slats: [string, string]; batten: string; word: string; ink: string }> = {
  ghost: { slats: ["#4e5734", "#5a643c"], batten: "#3a4126", word: "7.62 MM", ink: "#d8cf8a" },
  butcher: { slats: ["#a08a6a", "#b09a78"], batten: "#7a6648", word: "PRIME", ink: "#a8261e" },
  gunslinger: { slats: ["#5a3418", "#673c1c"], batten: "#3e2210", word: "BOURBON", ink: "#1c0e06" },
  wirewitch: { slats: ["#55606a", "#606c76"], batten: "#3c444c", word: "SPARES", ink: "#e8ecef" },
  fixer: { slats: ["#7a5434", "#8a603a"], batten: "#5a3a20", word: "FRAGILE", ink: "#b8322a" },
};

/** Plan item 779: each class's drum paint: the cylinder's shade (turning edge, flank, near, facing), its rim, and its label. */
export const DRUM_PAINT: Record<TargetClass, { shade: [string, string, string, string]; rim: string; label: "hazard" | "stencil" | "brand" | "cable" }> = {
  ghost: { shade: ["#191d0e", "#232914", "#47522a", "#566234"], rim: "#1a1e0e", label: "stencil" },
  butcher: { shade: ["#2a2c2e", "#3c3f42", "#7c8286", "#8f969a"], rim: "#2a2c2e", label: "stencil" },
  gunslinger: { shade: ["#241208", "#341a0c", "#6e3e1c", "#7e4822"], rim: "#1a1410", label: "brand" },
  wirewitch: { shade: ["#0e1522", "#162034", "#2c4664", "#355274"], rim: "#0e1522", label: "cable" },
  fixer: { shade: ["#3a100c", "#4a160f", "#8e2c1e", "#a3361f"], rim: "#3a120c", label: "hazard" },
};

const isTargetClass = (c: string | null | undefined): c is TargetClass => !!c && (TARGET_CLASSES as readonly string[]).includes(c);

function crateTexture(look: (typeof CRATE_LOOK)[TargetClass]): THREE.Texture {
  // (unit tests run without a DOM: a blank texture per class there)
  if (typeof document === "undefined") return new THREE.Texture();
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#3a2414";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 3; i++) {
      const y = 4 + i * 41;
      g.fillStyle = look.slats[i % 2]!;
      g.fillRect(0, y, 128, 37);
      g.strokeStyle = "rgba(30,18,8,0.3)";
      g.lineWidth = 1;
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        const gy = y + 5 + k * 7;
        g.moveTo(0, gy);
        g.bezierCurveTo(40, gy + 2, 80, gy - 2, 128, gy + 1);
        g.stroke();
      }
    }
    g.fillStyle = look.batten;
    g.fillRect(0, 0, 16, 128);
    g.fillRect(112, 0, 16, 128);
    g.fillStyle = "#cbb79a";
    for (const x of [8, 120]) for (let i = 0; i < 3; i++) g.fillRect(x - 1.5, 20 + i * 41, 3, 3);
    // The stencil across the middle slat, a little worn (gaps knocked out of it).
    g.save();
    g.fillStyle = look.ink;
    g.globalAlpha = 0.95;
    g.font = "bold 19px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(look.word, 64, 64, 90);
    g.globalCompositeOperation = "destination-out";
    g.globalAlpha = 1;
    let s = look.word.length * 7919;
    for (let k = 0; k < 8; k++) {
      s = (s * 16807) % 2147483647;
      const x = 20 + (s % 88);
      s = (s * 16807) % 2147483647;
      g.fillRect(x, 54 + (s % 20), 2, 1 + (s % 3));
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const lathe = (pts: Array<[number, number]>, seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const mat = (color: number, emissive: number, roughness = 0.15, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, emissive, roughness, metalness });

/** Each class's glass piece, its foot at y -0.12 (the crate's lid). */
function topper(cls: TargetClass): THREE.Group {
  const g = new THREE.Group();
  g.name = `topper-${cls}`;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  if (cls === "ghost") {
    // Three brown empties in a row, the Ghost's rooftop practice line.
    const glass = mat(0x5a2e10, 0x3a1c08);
    const label = mat(0xd8c89a, 0x5a5040, 0.7, 0);
    const body = lathe([[0, -0.12], [0.022, -0.12], [0.026, -0.114], [0.026, 0.0], [0.02, 0.025], [0.011, 0.05], [0.01, 0.075], [0, 0.075]], 12);
    const band = new THREE.CylinderGeometry(0.0265, 0.0265, 0.045, 12, 1, true);
    for (const [x, z] of [[-0.075, 0.02], [0, -0.015], [0.075, 0.02]] as const) {
      add(body, glass, x, 0, z);
      add(band, label, x, -0.065, z);
    }
  } else if (cls === "butcher") {
    // A squat jar of beets: deep red through the glass, a pale shoulder and a screwed steel lid.
    add(lathe([[0, -0.12], [0.05, -0.12], [0.056, -0.11], [0.056, 0.0], [0.048, 0.02], [0.04, 0.026], [0, 0.026]]), mat(0x6a0e22, 0x4a0818, 0.12));
    add(new THREE.CylinderGeometry(0.057, 0.057, 0.02, 16, 1, true), mat(0xc8d2c8, 0x3a423a, 0.1), 0, -0.02);
    add(new THREE.CylinderGeometry(0.042, 0.042, 0.022, 16), mat(0xb8bcc0, 0x3a3c40, 0.35, 0.8), 0, 0.037);
    add(new THREE.CylinderGeometry(0.057, 0.057, 0.05, 16, 1, true), mat(0xe8e0c8, 0x58544a, 0.7, 0), 0, -0.07);
  } else if (cls === "gunslinger") {
    // A whiskey bottle: wide amber shoulders, a cream label and a cork.
    add(lathe([[0, -0.12], [0.042, -0.12], [0.046, -0.112], [0.046, 0.03], [0.04, 0.05], [0.016, 0.075], [0.014, 0.13], [0, 0.13]]), mat(0x8a4410, 0x6a3008, 0.12));
    add(new THREE.CylinderGeometry(0.0465, 0.0465, 0.07, 16, 1, true), mat(0xe8d6a8, 0x6a6048, 0.7, 0), 0, -0.04);
    add(new THREE.CylinderGeometry(0.0465, 0.0465, 0.012, 16, 1, true), mat(0x1c0e06, 0x000000, 0.6, 0), 0, -0.04);
    add(new THREE.CylinderGeometry(0.012, 0.013, 0.03, 10), mat(0xc49a64, 0x4a3a24, 0.8, 0), 0, 0.142);
  } else if (cls === "wirewitch") {
    // A big filament bulb, lit warm amber (a violet-white one vanished into her violet wall on a phone), on a brass screw base and a bakelite socket (both self-lit a little, or the bulb floats).
    add(new THREE.CylinderGeometry(0.028, 0.03, 0.04, 12), mat(0x3a3430, 0x2a2420, 0.5, 0.2), 0, -0.1);
    add(new THREE.CylinderGeometry(0.021, 0.021, 0.048, 12), mat(0xd0a24a, 0x7a5420, 0.3, 0.9), 0, -0.056);
    add(lathe([[0.02, -0.034], [0.03, -0.01], [0.06, 0.04], [0.064, 0.07], [0.05, 0.11], [0.025, 0.128], [0, 0.132]]), mat(0xfff2d8, 0xffa850, 0.05, 0));
  } else {
    // The Fixer's wine bottle (item 538's profile), with gold foil and a label.
    add(lathe([[0, -0.12], [0.034, -0.12], [0.04, -0.112], [0.04, 0.04], [0.036, 0.075], [0.024, 0.105], [0.014, 0.12]]), mat(0x1f6a3a, 0x1d6a38));
    add(new THREE.CylinderGeometry(0.012, 0.014, 0.09, 12), mat(0x1f6a3a, 0x1d6a38), 0, 0.165);
    add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.05, 12), mat(0xc8a040, 0x5a4418, 0.3, 0.9), 0, 0.185);
    add(new THREE.CylinderGeometry(0.0405, 0.0405, 0.06, 16, 1, true), mat(0xf0e8d6, 0x6a6458, 0.7, 0), 0, -0.04);
  }
  return g;
}

export type TestTarget = {
  group: THREE.Group;
  /** The glass piece: a test shot hides it, a new class stands it again. */
  bottle: THREE.Group;
  /** Dress the target for a class (its crate's paint and its glass piece). */
  dress(cls: string | null | undefined): void;
  readonly dressed: TargetClass;
};

export function buildTestTarget(): TestTarget {
  const group = new THREE.Group();
  const maps = Object.fromEntries(TARGET_CLASSES.map((c) => [c, crateTexture(CRATE_LOOK[c])])) as Record<TargetClass, THREE.Texture>;
  // (a faint warm self-light: upright it stands past the stoop's bulb, where unlit wood read as a black box)
  // Plan item 826: the self-light follows its paint (emissiveMap = its map), so the slats, battens and stencil read at D
  // where a flat warm glow left the crate's face one dark brown.
  const crateMat = new THREE.MeshStandardMaterial({ map: maps.fixer, emissiveMap: maps.fixer, color: 0xffffff, roughness: 0.85, emissive: 0x5a4a3c });
  const crate = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.36, 0.36, 2, 0.012), crateMat);
  crate.name = "target-crate";
  crate.position.y = 0.18;
  const bottle = new THREE.Group();
  bottle.name = "bottle";
  bottle.position.y = 0.36 + 0.12;
  const toppers = Object.fromEntries(TARGET_CLASSES.map((c) => [c, topper(c)])) as Record<TargetClass, THREE.Group>;
  for (const c of TARGET_CLASSES) bottle.add(toppers[c]);
  group.add(crate, bottle);
  let dressed: TargetClass = "fixer";
  const dress = (cls: string | null | undefined) => {
    dressed = isTargetClass(cls) ? cls : "fixer";
    crateMat.map = maps[dressed];
    crateMat.emissiveMap = maps[dressed];
    for (const c of TARGET_CLASSES) toppers[c].visible = c === dressed;
  };
  dress("fixer");
  return {
    group,
    bottle,
    dress,
    get dressed() {
      return dressed;
    },
  };
}
