// Plan item 588: the class pick's booking photos as noir stills of the 3D Cath. Item 575 drew them as the shared 2D
// cartoon bust (shared/cath), out of key with the street behind the pick. Here a second hero figure stands in a small
// private room of her own (never in the street's scene), indoors with the umbrella furled, and is dressed per class
// with the pick's own coat, kit, pose and face; one hard key from high on the lens's left throws half her face into
// shadow, a rim in the class's colour edges her from behind, and almost no fill. Each still is shot by the street's
// renderer into a small target and handed back as an image URL (the gun studio's way, render/gunportrait.ts), with a
// clear background so the photo's height chart and placard show through. The figure is built on the first shot and
// dropped after the fifth.
import * as THREE from "three";
import { buildFrontCath, type FaceExpression, type FrontCath } from "./frontcath";

/** A photo's size in device pixels (the rows show it at 64x78 u, 48 px wide or more; item 848: 86x104 u at D, 78 px tall). */
export const BOOKING_PHOTO = { width: 208, height: 252 };

export interface BookingLook {
  /** The class's coat colour (hex), or null for her black trench. */
  coat: number | null;
  /** The class's key (linear RGB): the photo's rim and her own rim's tint. */
  key: [number, number, number];
  /** Her face in the photo. */
  expression: FaceExpression;
}

/** Above her feet: where the lens aims (her chin) and how far back it stands for head and shoulders. */
// Item 848: aimed 7 cm lower and 2 degrees wider, so her face stands in the photo's upper half, clear of the file
// placard across its foot (at 78 px tall the placard sat over her mouth), and the Gunslinger's brim still fits.
const AIM_Y = 1.53;
const LENS = { x: 0.16, y: 1.6, z: 1.38, fov: 23 };
/** Plan item 957: the face atlas's lens: her head and the top of her collar, square, aimed between her eyes and chin. */
// (plan item 991 line 6: aimed lower and a step back, so the chin and the top of her neck are in the frame; at 1.65 the
// chin sat on the image's bottom edge and the chip's top third was empty)
export const FACE_LENS = { x: 0.09, y: 1.64, z: 0.98, aim: 1.6, fov: 22 };
/** Plan item 957: the atlas's rim, the street's neon red-pink (linear RGB). */
export const FACE_RIM: [number, number, number] = [0.62, 0.1, 0.19];
/** How long her pose is run in before the shot (s at 30 fps): long enough for the stance's blend to finish. */
const SETTLE_STEPS = 24;

export class BookingRoom {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(LENS.fov, BOOKING_PHOTO.width / BOOKING_PHOTO.height, 0.05, 20);
  private readonly cath: FrontCath;
  private readonly rim: THREE.DirectionalLight;
  private readonly target: THREE.WebGLRenderTarget;
  private readonly pixels: Uint8Array;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private t = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    phone: boolean,
  ) {
    this.cath = buildFrontCath(phone);
    this.cath.indoors(true);
    this.scene.add(this.cath.group);
    this.camera.position.set(LENS.x, LENS.y, LENS.z);
    this.camera.lookAt(0, AIM_Y, 0);
    // The key: a hard spot high on the lens's left and a little ahead of her (her right cheek lit, the far side of
    // her face in shadow), inverse-square from close so it falls off down her coat.
    const key = new THREE.SpotLight(0xffecd6, 1, 0, 0.5, 0.35, 2);
    key.position.set(-1.15, 2.2, 0.55);
    key.target.position.set(0, AIM_Y + 0.05, 0);
    // Item 848: brighter (was 3.2): at D the five photos measured a mean luminance of 0.12-0.13 dimmed, near-black.
    key.intensity = 4.6 * key.position.distanceToSquared(key.target.position);
    this.scene.add(key, key.target);
    // The rim in the class's colour from behind her other shoulder, and a whisper of cool fill so the shadow side keeps its shape.
    this.rim = new THREE.DirectionalLight(0xffffff, 5);
    this.rim.position.set(1.1, 2.2, -1.4);
    // Item 848: a soft fill from the lens side (the shadow half of her face kept readable at 64 px wide).
    const fill = new THREE.DirectionalLight(0xd8e0f0, 0.55);
    fill.position.set(0.9, 1.7, 1.6);
    this.scene.add(this.rim, fill, new THREE.HemisphereLight(0x8090a8, 0x060608, 0.3));

    const { width, height } = BOOKING_PHOTO;
    this.target = new THREE.WebGLRenderTarget(width, height, { samples: 4 });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    this.pixels = new Uint8Array(width * height * 4);
    this.canvas = document.createElement("canvas");
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext("2d")!;
    this.image = this.ctx.createImageData(width, height);
  }

  /**
   * Item 848: her whole figure dressed and posed as `cls`, through one fixed full-length lens, as an alpha mask
   * (1 where she covers the pixel), rows bottom up. A check, not drawn: the pick's silhouettes must differ by class.
   */
  silhouette(cls: string, look: BookingLook, w = 96, h = 192): Uint8Array {
    this.dress(cls, look);
    const cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 20);
    cam.position.set(0, 0.98, 4.4);
    cam.lookAt(0, 0.98, 0);
    cam.updateMatrixWorld(true);
    const target = new THREE.WebGLRenderTarget(w, h);
    const px = new Uint8Array(w * h * 4);
    const { renderer } = this;
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    try {
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(this.scene, cam);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, px);
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(prevClear, prevAlpha);
      target.dispose();
    }
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) mask[i] = px[i * 4 + 3]! > 8 ? 1 : 0;
    return mask;
  }

  /**
   * Plan item 957: her head in close-up, `size` px square, for the face atlas (scripts/cathode-face-atlas.mjs): the
   * booking key on her right cheek, a street-neon rim behind, a clear background; as an image URL (WebP).
   */
  face(expression: FaceExpression, size: number, rim: [number, number, number] = FACE_RIM): string {
    this.dress("ghost", { coat: null, key: rim, expression });
    this.cath.kit(null);
    const cam = new THREE.PerspectiveCamera(FACE_LENS.fov, 1, 0.05, 20);
    cam.position.set(FACE_LENS.x, FACE_LENS.y, FACE_LENS.z);
    cam.lookAt(0, FACE_LENS.aim, 0);
    cam.updateMatrixWorld(true);
    this.cath.setRim(this.rim.position.clone().normalize().transformDirection(cam.matrixWorldInverse));
    const target = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
    target.texture.colorSpace = THREE.SRGBColorSpace;
    const px = new Uint8Array(size * size * 4);
    const { renderer } = this;
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    try {
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(this.scene, cam);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, px);
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(prevClear, prevAlpha);
      target.dispose();
    }
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    const img = g.createImageData(size, size);
    const row = size * 4;
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * row, (size - y) * row), y * row);
    g.putImageData(img, 0, 0);
    return c.toDataURL("image/webp", 0.86);
  }

  private dress(cls: string, look: BookingLook): void {
    const { cath } = this;
    cath.coat(look.coat != null ? new THREE.Color(look.coat) : null);
    cath.kit(cls);
    cath.stance(cls, true);
    cath.expression(look.expression);
    cath.look(null, true);
    const keyColour = new THREE.Color(look.key[0], look.key[1], look.key[2]);
    this.rim.color.copy(keyColour);
    // Her own rim (the street's back light in her shader) toward the class light, as on the pick's stage.
    cath.tint(keyColour, 0.6);
    for (let i = 0; i < SETTLE_STEPS; i++) {
      this.t += 1 / 30;
      cath.update(1 / 30, this.t, { x: 0, z: 0 });
    }
    this.scene.updateMatrixWorld(true);
  }

  /** Dresses her as `cls` and returns the still's image URL. */
  shoot(cls: string, look: BookingLook): string {
    const { cath, renderer } = this;
    this.dress(cls, look);
    this.camera.updateMatrixWorld(true);
    cath.setRim(this.rim.position.clone().normalize().transformDirection(this.camera.matrixWorldInverse));

    const { width, height } = BOOKING_PHOTO;
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    const prevAutoClear = renderer.autoClear;
    try {
      renderer.setClearColor(0x000000, 0);
      renderer.autoClear = true;
      renderer.setRenderTarget(this.target);
      renderer.render(this.scene, this.camera);
      renderer.readRenderTargetPixels(this.target, 0, 0, width, height, this.pixels);
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(prevClear, prevAlpha);
      renderer.autoClear = prevAutoClear;
    }
    const row = width * 4;
    for (let y = 0; y < height; y++) this.image.data.set(this.pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    this.ctx.putImageData(this.image, 0, 0);
    const url = this.canvas.toDataURL("image/webp", 0.88);
    return url.startsWith("data:image/webp") ? url : this.canvas.toDataURL("image/png");
  }

  dispose(): void {
    this.target.dispose();
    this.cath.dispose();
  }
}

const photos = new Map<string, string>();
let room: { r: BookingRoom; renderer: THREE.WebGLRenderer; left: Set<string> } | null = null;

/**
 * The booking photo for a class (cached), shot on first ask. `classes` are every class the pick will ask for: the
 * room is dropped once each has its photo.
 */
export function bookingPhoto(renderer: THREE.WebGLRenderer, phone: boolean, cls: string, look: BookingLook, classes: readonly string[]): string {
  const had = photos.get(cls);
  if (had) return had;
  if (!room || room.renderer !== renderer) {
    room?.r.dispose();
    room = { r: new BookingRoom(renderer, phone), renderer, left: new Set(classes) };
  }
  const url = room.r.shoot(cls, look);
  photos.set(cls, url);
  room.left.delete(cls);
  if (room.left.size === 0) {
    room.r.dispose();
    room = null;
  }
  return url;
}

/**
 * Item 848: pairwise silhouette overlap (intersection over union of the full-figure alpha masks, one lens) between
 * the classes as the pick dresses and poses them. A fresh room, dropped after.
 */
export function classSilhouetteIoU(renderer: THREE.WebGLRenderer, phone: boolean, looks: Record<string, BookingLook>): Record<string, number> {
  const r = new BookingRoom(renderer, phone);
  try {
    const masks = Object.entries(looks).map(([cls, look]) => [cls, r.silhouette(cls, look)] as const);
    const out: Record<string, number> = {};
    for (let i = 0; i < masks.length; i++)
      for (let j = i + 1; j < masks.length; j++) {
        const a = masks[i]![1];
        const b = masks[j]![1];
        let and = 0;
        let or = 0;
        for (let k = 0; k < a.length; k++) {
          and += a[k]! & b[k]!;
          or += a[k]! | b[k]!;
        }
        out[`${masks[i]![0]}-${masks[j]![0]}`] = or ? and / or : 1;
      }
    return out;
  } finally {
    r.dispose();
  }
}
