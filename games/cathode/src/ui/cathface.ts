// Plan item 957: one Cath in play. The HUD's chip and barks show the title's 3D sculpt, baked into an atlas of faces
// (public/cath-face/<face>-<256|128>.webp, by scripts/cathode-face-atlas.mjs from game/facebake.ts), not the shared
// 2D cartoon face.
import type { CathBarkFace } from "../sim/cathbarks";

/** The faces the sculpt paints and the atlas holds (game/facebake.ts BAKED_FACES): every bark face. */
export type BakedFace = CathBarkFace;

/** A bark's face to its atlas file (one each since slice 2). */
export function cathFaceFile(face: CathBarkFace): BakedFace {
  return face;
}

export function cathFaceUrl(face: BakedFace, size: 128 | 256 = 256): string {
  return `${import.meta.env.BASE_URL}cath-face/${face}-${size}.webp`;
}

/** The chip's image of a face: the 256 px file (a 2x phone's 48 px chip or D's 64 at 2x read it sharp). */
export function cathFaceImg(face: BakedFace): HTMLImageElement {
  const img = new Image();
  img.className = "hud-cath-face";
  img.alt = "";
  img.decoding = "async";
  img.dataset.face = face;
  img.src = cathFaceUrl(face);
  return img;
}
