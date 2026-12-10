// Plan item 957: `?shot&bakeface` bakes the face atlas: the title's 3D Cath (BookingRoom's sculpt and light) shot
// head-on in each expression the HUD's chip and barks use, at 256 and 128 px. scripts/cathode-face-atlas.mjs reads
// `window.cathodeFaces` and writes games/cathode/public/cath-face/<face>-<size>.webp.
import * as THREE from "three";
import { BookingRoom } from "../render/bookingphoto";
import type { FaceExpression } from "../render/frontcath";

export const BAKED_FACES: readonly FaceExpression[] = ["smirk", "determined", "wink", "worried", "delighted"];
export const FACE_SIZES = [256, 128] as const;

export function openFaceBake(canvas: HTMLCanvasElement): void {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const room = new BookingRoom(renderer, false);
  const out: Record<string, string> = {};
  for (const face of BAKED_FACES) for (const size of FACE_SIZES) out[`${face}-${size}`] = room.face(face, size);
  room.dispose();
  (window as unknown as { cathodeFaces: Record<string, string> }).cathodeFaces = out;
}
