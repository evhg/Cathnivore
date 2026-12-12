import { describe, expect, it } from "vitest";
import { buildGun, ViewAnim, type GunModel } from "../games/cathode/src/game/viewmodel";

// Plan item 995: a draw motion per weapon. The clip guns (the Kestrel and the class guns) draw with their clip; the
// Pin, blade, sledge and wire each come up from a pose of their own, eased out over the raise to the rest pose.
const OWN: GunModel[] = ["pin", "blade", "sledge", "wire"];

function pose(model: GunModel, draw: number) {
  const a = new ViewAnim();
  a.drawPose = buildGun(model).draw;
  a.draw = draw;
  a.update(1 / 60, { yaw: 0, pitch: 0 }, 0, 0, false, 0);
  return [a.pos.x, a.pos.y, a.pos.z, a.rot.x, a.rot.y, a.rot.z];
}

describe("NIGHT SHIFT draws (plan item 995)", () => {
  it("each melee weapon starts its draw from its own pose", () => {
    const starts = OWN.map((m) => pose(m, 1));
    for (let i = 0; i < starts.length; i++)
      for (let j = i + 1; j < starts.length; j++) {
        const d = Math.hypot(...starts[i]!.map((v, k) => v - starts[j]![k]!));
        expect(d, `${OWN[i]} / ${OWN[j]}`).toBeGreaterThan(0.5);
      }
  });
  it("and settles to the rest pose when raised", () => {
    const rest = pose("pistol", 0);
    for (const m of OWN) {
      expect(Math.hypot(...pose(m, 1).map((v, k) => v - rest[k]!)), m).toBeGreaterThan(0.5);
      pose(m, 0).forEach((v, k) => expect(v, m).toBeCloseTo(rest[k]!, 6));
    }
  });
});
