// The Drowned Market, act 1's hub street (docs/design/cathode.md §5, ROADMAP 65). This file wires the
// renderer together and implements the World contract in types.ts:
//   level.ts       the layout (geometry, colliders, markers, lights, signs, windows, vents, drips)
//   materials.ts   CC0 PBR + paints + HDR emissives          shading.ts   fog, light volume, wet surfaces
//   lighting.ts    baked light volume, streaming light pool  reflection.ts the planar wet-street mirror
//   signs.ts       the neon atlas and flicker                atmosphere.ts sky, skyline, rain, steam, shafts
//   fx.ts          muzzle flashes, impacts, blood, casings   post.ts      bloom, noir grade, FXAA, grain

import * as THREE from "three";
import { compileFrame, compileOffscreen } from "./warm";
import type { CreateWorld, Quality, Surface, World, WorldEvent } from "./types";
import { installFog, createShared, patchMaterial, FLOOD } from "./shading";
import { loadPbr, noiseTexture, windowAtlas, WIN_COLS, WIN_ROWS, posterAtlas, POSTER_COUNT, paintInterior, canvas, canvasTexture, vendingFront } from "./textures";
import { L, type Level } from "./level";
import { buildDistrict } from "./levels";
import { createMaterials } from "./materials";
import { addTraffic } from "./traffic";
import { addStreetLife } from "./streetlife";
import { streetExits } from "../sim/streetlife";
import { addCrowd, addPatients, addShrouds, addStandingCrowd, crowdStanders } from "./crowd";
import { bakeVolume, LightPool, hash1, flicker, signatureGain } from "./lighting";
import { FAIL_SEED } from "./levels/clinic";
import { buildSigns } from "./signs";
import { pellBoardTexture } from "./pellboard";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildAtmosphere, type AtmoUniforms } from "./atmosphere";
import { PlanarReflection, LAYER_NO_REFLECT, hideSmall, unshadowSmall, showAll } from "./reflection";
import { createFx } from "./fx";
import { createPost, lensRects } from "./post";
import { Outlines } from "./outline";
import { lensFade } from "../sim/woundloop";

interface Preset {
  pool: number;
  shadow: number;
  softShadow: boolean;
  reflScale: number;
  /** The mirror skips meshes smaller than this on screen (bounding radius over distance): 0 keeps all. */
  reflCull: number;
  /** The main pass skips meshes under this on screen (about two pixels on a phone): 0 keeps all. */
  mainCull: number;
  /** On a shadow-refresh frame, meshes spanning under this many radians from the eye cast no shadow (0 = all do). */
  shadowCull: number;
  /** Static material kinds that cast no shadow on this tier: the ground (nothing lies under it) and clutter too
   * fine to leave a readable shadow in the map. Each one cut is a draw call off every shadow-refresh frame. */
  noCast: readonly string[];
  rain: number;
  splashes: number;
  drips: number;
  steam: number;
  skyline: number;
  shadowEvery: number;
}

/** Plan item 57: the phone's firefight-12 shadow frames ran 262-278 calls against 260. */
export const PHONE_NO_CAST = ["asphalt", "pavement", "fish", "ice", "cable", "carGlass", "plasticRed", "plasticWhite", "paintRed"] as const;

const PRESETS: Record<Quality, Preset> = {
  phone: { pool: 12, shadow: 1024, softShadow: false, reflScale: 0.5, reflCull: 0.045, mainCull: 0.006, shadowCull: 0.03, noCast: PHONE_NO_CAST, rain: 5000, splashes: 450, drips: 160, steam: 10, skyline: 90, shadowEvery: 2 },
  high: { pool: 32, shadow: 2048, softShadow: true, reflScale: 1, reflCull: 0.012, mainCull: 0, shadowCull: 0, noCast: [], rain: 14000, splashes: 1300, drips: 420, steam: 18, skyline: 150, shadowEvery: 1 },
  ultra: { pool: 44, shadow: 4096, softShadow: true, reflScale: 1, reflCull: 0, mainCull: 0, shadowCull: 0, noCast: [], rain: 22000, splashes: 2200, drips: 700, steam: 24, skyline: 200, shadowEvery: 1 },
};

/** Fog: a cold blue-grey haze, linear RGB. */
const FOG_COLOR = new THREE.Color(0.0042, 0.0058, 0.0095);
const FOG_DENSITY = 0.019;
/** Plan item 724: the street's people take more of the baked lamp and sign light and a rim in its colour, so the
 * near ones read as lit figures, not black cut-outs against the wet street. */
/** Plan item 768: and a side facing that light, so they read as modelled figures, not evenly lit cut-outs. */
const PEOPLE_LIGHT = { volume: 2.9, rim: 1.35, far: 1, shape: 4 };

export const createWorld: CreateWorld = async (canvas, options, onProgress) => {
  const quality = options.quality;
  const P = PRESETS[quality];
  let shadowEvery = P.shadowEvery;
  let cooled = false;
  const shot = options.shot === true;
  const progress = (s: number, label: string) => onProgress?.(s, label);
  progress(0.02, "Rain over the Drowned Market…");
  installFog();
  const fogColor = new THREE.Color(FOG_COLOR);
  let fogDensity = FOG_DENSITY;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = P.softShadow ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  renderer.setClearColor(0x000000, 1);
  // Reading back every program's info log on first use is a synchronous wait per shader; only dev builds need it.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 1000);
  camera.layers.enable(LAYER_NO_REFLECT);
  const viewScene = new THREE.Scene();
  viewScene.add(new THREE.HemisphereLight(0x8899bb, 0x111111, 0.35));
  const viewCamera = new THREE.PerspectiveCamera(55, 16 / 9, 0.01, 10);

  const shared = createShared();
  shared.uNoise.value = noiseTexture();

  // ------------------------------------------------------------ assets and layout
  const pbr = await loadPbr(renderer, (d, t) => progress(0.05 + 0.5 * (d / t), d < t * 0.5 ? "Wet asphalt, cold brick…" : "Rust, tarps, fish on ice…"));
  progress(0.58, "Laying out the street…");
  await frame();
  const level = buildDistrict(options.district, quality);
  const theme = level.theme;
  const outdoor = theme?.outdoor !== false;
  if (theme) {
    fogColor.setRGB(...theme.fog, THREE.LinearSRGBColorSpace);
    fogDensity = theme.fogDensity;
  }
  scene.fog = new THREE.FogExp2(fogColor.getHex(THREE.LinearSRGBColorSpace), fogDensity);
  (scene.fog as THREE.FogExp2).color.copy(fogColor);
  const volMin = theme?.volMin.clone() ?? new THREE.Vector3(-26, -3, L.zSouth - 8);
  const volMax = theme?.volMax.clone() ?? new THREE.Vector3(34, 26, L.zNorth + 8);
  const volume = bakeVolume(level.lights, volMin, volMax, [0.75, 1.5, 1]);
  shared.uVolume.value = volume.texture;
  shared.uVolMin.value.copy(volMin);
  shared.uVolInvSize.value.set(1 / volume.size.x, 1 / volume.size.y, 1 / volume.size.z);
  shared.uVolGain.value = 1;
  progress(0.66, "Lighting the signs…");
  await frame();

  const materials = createMaterials(pbr, shared, quality, options.district);
  const statics = new THREE.Group();
  statics.name = "statics";
  const colliders = level.builder.colliders;
  const surfaces = level.builder.surfaces;
  level.builder.build(materials, statics, { shadows: true, noCast: (k) => P.noCast.includes(k), layer: (k) => (k === "asphalt" || k === "pavement" ? LAYER_NO_REFLECT : 0) });
  scene.add(statics);
  // Indoors the ceiling tubes share the district's power: they dip with the brownout and the blackout, and the
  // failing ones stutter in step with their lights (plan item 1).
  const tubeMats = outdoor ? [] : (["glowCool", "glowFail"] as const).map((k) => {
    const mat = materials[k] as THREE.MeshBasicMaterial;
    return { mat, base: mat.color.clone(), fail: k === "glowFail" };
  });
  if (outdoor && theme?.water !== false) addWater(scene, materials.water!);
  addWindows(scene, level, shared);
  addInteriors(scene, level);
  addPosters(scene, level, shared);
  addBoards(scene, level, quality);
  const signs = buildSigns(level.signs);
  scene.add(signs.tubes, signs.boxes);

  // ------------------------------------------------------------ lights
  // Indoors (the clinic) a pale green wash stands in for bounce light; the street stays near-black.
  const ambient = outdoor ? 0.06 : 0.7;
  const hemi = new THREE.HemisphereLight(outdoor ? 0x6f86b0 : 0xcfeee0, outdoor ? 0x0a0a0c : 0x20302a, ambient);
  scene.add(hemi);
  /** 0..1: the clinic's power cut (set piece), dims the fill and the key. */
  let blackoutK = 0;
  const blackoutTint = new THREE.Color(0xff2418);
  const key = new THREE.SpotLight(level.key.color, 1100, 110, Math.PI * 0.16, 0.55, 2);
  key.position.copy(level.key.pos);
  key.target.position.copy(level.key.target);
  key.castShadow = true;
  key.shadow.mapSize.set(P.shadow, P.shadow);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 120;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 3;
  scene.add(key, key.target);
  const lightning = new THREE.DirectionalLight(0xc8d8ff, 0);
  lightning.position.set(-40, 80, -60);
  scene.add(lightning);
  const traffic = outdoor ? addTraffic(scene, P.skyline > 120 ? 8 : 5) : null;
  const crowd = addCrowd(scene, Object.entries(level.markers).filter(([k]) => k.startsWith("crowd:")).flatMap(([, v]) => v), P.skyline > 120 ? 14 : 8);
  // Standing crowds (plan item 4): fewer on phones, never inside a wall, a barrier or a prop.
  const crowdScale = P.skyline > 120 ? 1 : 0.6;
  const blocked = (x: number, z: number) => level.builder.colliders.some((b) => b.min.y < 1.6 && x > b.min.x - 0.35 && x < b.max.x + 0.35 && z > b.min.z - 0.35 && z < b.max.z + 0.35);
  const standing = addStandingCrowd(
    scene,
    crowdStanders((level.crowds ?? []).map((g) => ({ ...g, count: Math.round(g.count * crowdScale) })), blocked),
    (m) => patchMaterial(m, shared, { kind: "prop", wet: 0.7, volume: PEOPLE_LIGHT.volume, rim: PEOPLE_LIGHT.rim, far: quality === "phone" ? PEOPLE_LIGHT.far : 0, shape: PEOPLE_LIGHT.shape }),
    quality === "phone",
    streetExits(options.district),
  );
  // Plan item 57: the street's own people (walkers, vendors, doorways, riders), who scatter at gunfire.
  const street = addStreetLife(scene, options.district, quality, (x, z) => level.groundHeight(x, z), (m, o) => patchMaterial(m, shared, { kind: "prop", wet: o?.wet ?? 0.6, volume: o?.volume ?? PEOPLE_LIGHT.volume, rim: o?.rim ?? PEOPLE_LIGHT.rim, far: quality === "phone" ? PEOPLE_LIGHT.far : 0, shape: PEOPLE_LIGHT.shape }), () => camera.position);
  addPatients(scene, level.seats ?? [], (m) => patchMaterial(m, shared, { kind: "prop", wet: 0 }));
  addShrouds(scene, level.bodies ?? [], (m) => patchMaterial(m, shared, { kind: "prop", wet: 0 }));
  const pool = new LightPool(scene, level.lights, P.pool, 0.7, theme?.signature);

  // ------------------------------------------------------------ atmosphere
  const keyDir = level.key.target.clone().sub(level.key.pos).normalize();
  const atmoU: AtmoUniforms = {
    uTime: shared.uTime,
    uCam: { value: new THREE.Vector3() },
    uWind: { value: new THREE.Vector2(1.6, 0.4) },
    uVolume: shared.uVolume,
    uVolMin: shared.uVolMin,
    uVolInvSize: shared.uVolInvSize,
    uKeyPos: { value: level.key.pos.clone() },
    uKeyDir: { value: keyDir },
    uKeyCos: { value: Math.cos(Math.PI * 0.16) },
    uKeyColor: { value: level.key.color.clone().multiplyScalar(0.05) },
    uLightning: shared.uLightning,
    uNoise: shared.uNoise,
    uShelterMin: { value: level.shelters[0]!.min.clone() },
    uShelterMax: { value: level.shelters[0]!.max.clone() },
  };
  const atmo = buildAtmosphere(
    {
      rain: P.rain,
      splashes: P.splashes,
      drips: level.drips,
      dripCount: P.drips,
      vents: level.vents,
      steamPer: P.steam,
      cones: level.cones,
      skyline: P.skyline,
      fogColor,
    },
    atmoU,
  );
  scene.add(atmo.group);
  const wind = { x: atmoU.uWind.value.x, z: atmoU.uWind.value.y };

  // ------------------------------------------------------------ effects
  const listeners = new Set<(e: WorldEvent) => void>();
  const emit = (e: WorldEvent) => listeners.forEach((l) => l(e));
  // Blood and holes also land on shot-only cover (shutters, glass, awnings): it sits in front of the wall behind.
  const thinFaces = level.builder.shotOnly.filter((c) => !c.obb).map((c) => c.box);
  const fxs = createFx({ scene, shared, intensity: options.intensity, quality, colliders, thin: thinFaces, surfaces, groundHeight: level.groundHeight, volume, emit });
  if (street || standing) {
    // Every gunshot (hers and theirs) goes through the muzzle flash: the street and the standing crowds hear it there.
    const flashOnly = fxs.fx.muzzle.bind(fxs.fx);
    fxs.fx.muzzle = (pos, dir, size, suppressed, light) => {
      street?.shot(pos.x, pos.z, suppressed);
      standing?.shot(pos.x, pos.z, suppressed);
      flashOnly(pos, dir, size, suppressed, light);
    };
  }

  // ------------------------------------------------------------ reflection and post
  const mainHidden: THREE.Object3D[] = [];
  const camEye = new THREE.Vector3();
  const reflection = new PlanarReflection(0, P.reflScale, P.reflCull);
  shared.uRefl.value = reflection.target.texture;
  shared.uReflMatrix.value = reflection.matrix;
  shared.uReflLod.value = Math.log2(P.reflScale);
  const post = createPost(renderer, scene, camera, viewScene, viewCamera, quality);
  const outlines = new Outlines();
  // Brighter than the moody first pass: people kept losing enemies in the dark (owner, 2026-10-04:
  // "visibility is really bad"). Phones get more, since they're played on small screens in lit rooms.
  // Plan item 639: the arrival's first stretch is lifted by this share, fading as she walks out of it (session.ts).
  const ARRIVAL_LIFT = 0.36;
  const baseExposure = quality === "phone" ? 1.7 : 1.35;
  post.grade.uniforms.uExposure!.value = baseExposure;
  if (theme?.cast) (post.grade.uniforms.uCast!.value as THREE.Vector3).set(...theme.cast);

  // ------------------------------------------------------------ environment (neon reflections for the game's materials)
  progress(0.8, "Neon in the puddles…");
  await frame();
  const start = level.markers.player![0]!;
  camera.position.set(start.x, start.y + 1.6, start.z);
  camera.updateMatrixWorld();
  pool.update(camera, 0, 1, true);
  {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const probe = theme?.probe.clone() ?? new THREE.Vector3(-1, 3.5, 22);
    scene.position.copy(probe).negate();
    atmo.sky.position.copy(probe);
    scene.updateMatrixWorld(true);
    // The probe draws the street six times with no tone mapping: compile those variants in the background first.
    await compileOffscreen(renderer, scene, camera);
    const env = pmrem.fromScene(scene, 0.02, 0.1, 950);
    scene.position.set(0, 0, 0);
    scene.updateMatrixWorld(true);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();
  }
  progress(0.9, "Compiling shaders…");
  await frame();
  renderer.shadowMap.needsUpdate = true;
  // The frame's own shader variants compile in world.warm(), once the caller has added its own things (Cath on the
  // title, the viewmodel and enemies in a job), so nothing compiles twice.

  // ------------------------------------------------------------ the frame
  let drama = 0;
  let lightningT = shot ? Infinity : 6 + Math.random() * 8;
  let flash = 0;
  const flashes: Array<{ at: number; k: number }> = [];
  let clock = 0;
  let frameNo = 0;
  /** Last frame's cost; reflCalls is the wet-street mirror's share of the draw calls (S0 budget sidecars). */
  const perf = { renderMs: 0, drawCalls: 0, triangles: 0, reflCalls: 0, shadowed: false };
  const unshadowed: THREE.Object3D[] = [];
  const tmp = new THREE.Vector3();
  const lum = new THREE.Color();
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();

  const world: World & { perf: typeof perf } = {
    renderer,
    scene,
    camera,
    colliders,
    cover: { mats: level.builder.mats, obbs: level.builder.obbs, thin: level.builder.shotOnly },
    markers: level.markers,
    bounds: theme?.bounds,
    viewScene,
    viewCamera,
    fx: fxs.fx,
    signDefs: () => level.signs,
    street: street || standing ? {
      snapshot: () => [...(street?.snapshot() ?? []), ...(standing?.snapshot() ?? [])],
      shot: (x: number, z: number, suppressed?: boolean) => {
        street?.shot(x, z, suppressed);
        standing?.shot(x, z, suppressed);
      },
      keepClear: (at: { x: number; z: number; r: number } | null) => street?.keepClear(at),
      nearCount: () => street?.nearCount() ?? 0,
    } : undefined,
    wind,
    perf,
    groundHeight: (x, z) => level.groundHeight(x, z),
    material: (k) => materials[k],
    floorAt(x, y, z) {
      let best = level.groundHeight(x, z);
      for (const c of colliders) {
        if (x < c.min.x || x > c.max.x || z < c.min.z || z > c.max.z) continue;
        if (c.max.y <= y + 0.5 && c.max.y > best) best = c.max.y;
      }
      return best;
    },
    ambientAt(p, out) {
      return volume.sample(tmp.set(p.x, p.y, p.z), out);
    },
    nearLights(p, n) {
      // Plan item 804: the district lights that light this point most, weighted the way the volume bakes them, so the
      // viewmodel takes its key and rim from the real lamps and neon around her instead of only a fixed studio rig.
      const best: Array<{ pos: THREE.Vector3; color: THREE.Color; w: number }> = [];
      for (const l of level.lights) {
        const dist = l.pos.distanceTo(p);
        if (dist > l.range) continue;
        const edge = 1 - dist / l.range;
        let w = (l.intensity * edge * edge) / (1 + dist * dist * 0.9);
        if (l.normal) w *= THREE.MathUtils.clamp((tmp.subVectors(p, l.pos).dot(l.normal) / Math.max(dist, 0.001)) * 0.85 + 0.15, 0, 1);
        w *= Math.max(l.color.r, l.color.g, l.color.b) * (1 - blackoutK);
        if (w <= 1e-4) continue;
        if (best.length < n || w > best[best.length - 1]!.w) {
          best.push({ pos: l.pos, color: l.color, w });
          best.sort((a, b) => b.w - a.w);
          if (best.length > n) best.pop();
        }
      }
      return best;
    },
    blackout(k) {
      blackoutK = Math.min(1, Math.max(0, k));
    },
    lightAt(p) {
      // The baked neon around the point, the key floodlight if it can see the point, and live flashes.
      volume.sample(tmp.set(p.x, p.y + 0.8, p.z), lum);
      let l = lum.r * 0.2126 + lum.g * 0.7152 + lum.b * 0.0722;
      const toKey = tmp.copy(level.key.pos).sub(p);
      const dist = toKey.length();
      toKey.divideScalar(dist);
      const cosA = -toKey.dot(keyDir);
      if (cosA > Math.cos(Math.PI * 0.16)) {
        ray.set(p.clone().add(new THREE.Vector3(0, 0.9, 0)), toKey);
        let blocked = false;
        for (const c of colliders)
          if (ray.intersectBox(c, hit) && hit.distanceTo(ray.origin) < dist - 1) {
            blocked = true;
            break;
          }
        if (!blocked) l += (1100 / (dist * dist)) * 0.1 * THREE.MathUtils.smoothstep(cosA, Math.cos(Math.PI * 0.16), Math.cos(Math.PI * 0.12));
      }
      for (const fl of fxs.lights) if (fl.intensity > 0) l += (fl.intensity / (1 + fl.position.distanceToSquared(p))) * 0.004;
      // Calibrated: under a streetlamp ~0.75, open street ~0.15–0.3, the alleys' back corners 0.
      return THREE.MathUtils.clamp(1 - Math.exp(-l * 20), 0, 1);
    },
    surfaceAt(p) {
      let best: Surface | null = null;
      let bestVol = Infinity;
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i]!;
        if (p.x < c.min.x - 0.06 || p.x > c.max.x + 0.06 || p.y < c.min.y - 0.06 || p.y > c.max.y + 0.06 || p.z < c.min.z - 0.06 || p.z > c.max.z + 0.06) continue;
        const v = (c.max.x - c.min.x) * (c.max.y - c.min.y) * (c.max.z - c.min.z);
        if (v < bestVol) {
          bestVol = v;
          best = surfaces[i]!;
        }
      }
      if (best) return best;
      const g = level.groundHeight(p.x, p.z);
      if (outdoor && theme?.water !== false && (g < FLOOD.water + 0.01 || (p.x > L.quayEdge && p.x < L.canalE))) return "water";
      return "concrete";
    },
    update(dt, time, fxDt = dt) {
      clock = time;
      shared.uTime.value = time;
      signs.uniforms.uTime.value = time;
      atmo.update(camera, time);
      traffic?.update(time);
      if (!shot && dt > 0) {
        crowd?.update(time);
        standing?.update(dt, time);
        street?.update(dt, time);
      }
      pool.update(camera, dt, time, shot || dt === 0);
      fxs.update(fxDt, camera);
      // Lightning: two or three quick pulses, then thunder a few seconds later.
      lightningT -= dt;
      if (lightningT <= 0) {
        lightningT = 9 + Math.random() * 16;
        const strength = 0.5 + Math.random() * 0.5;
        const base = time;
        const pulses = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < pulses; i++) flashes.push({ at: base + i * (0.07 + Math.random() * 0.12), k: strength * (i === 0 ? 0.6 : 1) });
        emit({ type: "thunder", strength, delay: 1 + Math.random() * 3.5 });
      }
      flash = 0;
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]!;
        const age = time - f.at;
        if (age < 0) continue;
        if (age > 0.25) {
          flashes.splice(i, 1);
          continue;
        }
        flash = Math.max(flash, f.k * Math.exp(-age * 18));
      }
      shared.uLightning.value = flash;
      lightning.intensity = flash * 2.2;
      // Blackout: the ward falls to a slow red emergency pulse instead of pure black.
      const pulse = blackoutK > 0 ? 0.5 + 0.5 * Math.sin(time * 3.2) : 0;
      hemi.intensity = (ambient + flash * 0.5) * (1 - blackoutK * 0.93) + blackoutK * (0.05 + 0.1 * pulse);
      hemi.color.setHex(outdoor ? 0x6f86b0 : 0xcfeee0).lerp(blackoutTint, blackoutK * 0.85);
      // The floodlight hums and sways a hair in the wind.
      for (const t of tubeMats) {
        const k = signatureGain(theme?.signature, time) * (1 - blackoutK * 0.97) * (t.fail ? flicker(2, FAIL_SEED, time) : 1);
        t.mat.color.copy(t.base).multiplyScalar(k);
      }
      key.intensity = 1100 * (0.97 + 0.03 * Math.sin(time * 37 + hash1(Math.floor(time * 3)))) * (1 - blackoutK * 0.9);
    },
    async warm() {
      await compileFrame(renderer, () => world.render());
      frameNo = 0;
    },
    render() {
      const t0 = performance.now();
      renderer.info.reset();
      if (post.frozen) {
        // C14: a fully closed pause shows a held, blurred frame. Present the cached one (grade, FXAA, grain)
        // instead of drawing the world, its mirror and the bloom again for no visible change.
        post.renderFrozen(clock);
        perf.reflCalls = 0;
        perf.shadowed = false;
        perf.renderMs = performance.now() - t0;
        perf.drawCalls = renderer.info.render.calls;
        perf.triangles = renderer.info.render.triangles;
        return;
      }
      frameNo++;
      const shadowing = frameNo % shadowEvery === 0;
      if (shadowing) renderer.shadowMap.needsUpdate = true;
      camera.updateMatrixWorld();
      reflection.render(renderer, scene, camera);
      // The mirror renders first and owns every call so far (the shadow maps redraw in the main pass).
      perf.reflCalls = renderer.info.render.calls;
      perf.shadowed = shadowing;
      post.grade.uniforms.uDrama!.value = drama;
      post.grade.uniforms.uFlash!.value = flash * 0.25;
      if (P.mainCull > 0) hideSmall(scene, camEye.setFromMatrixPosition(camera.matrixWorld), P.mainCull, mainHidden);
      // Phone: a shadow refresh skips the casters too small to leave a readable shadow in a 1024 map (an enemy's
      // fingers, a stall's latches), which halves the refresh frame's extra draw calls.
      if (shadowing && P.shadowCull > 0) unshadowSmall(scene, camEye.setFromMatrixPosition(camera.matrixWorld), P.shadowCull, unshadowed);
      post.render(clock);
      outlines.render(renderer, scene, camera);
      showAll(mainHidden);
      for (const m of unshadowed) m.castShadow = true;
      unshadowed.length = 0;
      perf.renderMs = performance.now() - t0;
      perf.drawCalls = renderer.info.render.calls;
      perf.triangles = renderer.info.render.triangles;
    },
    cool() {
      // Thermal rescue: the phone is struggling even at low resolution, so shadows refresh a quarter as often.
      cooled = true;
      shadowEvery = Math.max(shadowEvery, 4);
    },
    calm(on) {
      shadowEvery = Math.max(cooled ? 4 : P.shadowEvery, on ? 2 : 1);
      reflection.setScale(on ? P.reflScale * 0.5 : P.reflScale);
      shared.uReflLod.value = Math.log2(on ? P.reflScale * 0.5 : P.reflScale);
    },
    resize(width, height, pixelRatio, worldScale = 1) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      camera.aspect = viewCamera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      viewCamera.updateProjectionMatrix();
      post.setSize(width, height, pixelRatio, worldScale);
      reflection.setSize(width * pixelRatio * worldScale, height * pixelRatio * worldScale);
    },
    setDrama(amount) {
      drama = THREE.MathUtils.clamp(amount, 0, 1);
    },
    setVitals(hurt, dirX, dirY, wound) {
      const u = post.grade.uniforms;
      u.uHurt!.value = THREE.MathUtils.clamp(hurt, 0, 1);
      (u.uHurtDir!.value as THREE.Vector2).set(dirX, dirY);
      u.uWound!.value = THREE.MathUtils.clamp(wound, 0, 1);
    },
    setLift(k) {
      post.grade.uniforms.uExposure!.value = baseExposure * (1 + ARRIVAL_LIFT * THREE.MathUtils.clamp(k, 0, 1));
    },
    setToe(k) {
      post.grade.uniforms.uToe!.value = THREE.MathUtils.clamp(k, 0, 1);
    },
    setPause(k) {
      post.grade.uniforms.uPause!.value = THREE.MathUtils.clamp(k, 0, 1);
      // The viewmodel leaves as the blur comes in (S9.7): a sharp baton under the case note reads as a bug.
      viewScene.visible = k < 0.35;
    },
    setSecondWind(o) {
      post.grade.uniforms.uSecondWind!.value = THREE.MathUtils.clamp(o.grey, 0, 1);
      if (o.outline <= 0.001) outlines.clear();
      else {
        outlines.set(o.meshes);
        outlines.avoid(o.avoid ?? null);
        outlines.strength = Math.min(1, o.outline);
      }
    },
    setHaze(x, y, r, k) {
      (post.grade.uniforms.uHaze!.value as THREE.Vector4).set(x, y, r, THREE.MathUtils.clamp(k, 0, 1));
    },
    setFocus(x, y) {
      (post.grade.uniforms.uFocus!.value as THREE.Vector2).set(x, y);
    },
    setWhip(dx, dy, k) {
      const l = Math.hypot(dx, dy) || 1;
      (post.grade.uniforms.uWhip!.value as THREE.Vector3).set(dx / l, dy / l, THREE.MathUtils.clamp(k, 0, 1));
    },
    setDeath(o) {
      const u = post.grade.uniforms;
      u.uDeath!.value = THREE.MathUtils.clamp(o.death, 0, 1);
      u.uInk!.value = THREE.MathUtils.clamp(o.ink, 0, 1);
      u.uInkGrey!.value = o.grey ? 1 : 0;
      u.uGlitch!.value = THREE.MathUtils.clamp(o.glitch, 0, 1);
      u.uDeathCa!.value = Math.max(1, o.ca);
    },
    setWounded(o) {
      const u = post.grade.uniforms;
      u.uPulse!.value = THREE.MathUtils.clamp(o.pulse, 0, 1);
      u.uRegen!.value = THREE.MathUtils.clamp(o.regen, 0, 1);
      u.uStim!.value = THREE.MathUtils.clamp(o.stim, 0, 1);
      u.uLensWipe!.value = o.wipe;
      // Reduced violence: the slots hold grey water, never blood (S6.4).
      u.uLensWater!.value = o.water ? 1 : 0;
      u.uWaterK!.value = o.waterK ?? 0.35;
      // S9.8: Minimal damage effects drop the wound's CA and smear.
      u.uFxCa!.value = o.fx ?? 1;
      // Reduced motion: the ring doesn't close on the beat (the beat still shows as strength).
      u.uPulseMove!.value = o.still ? 0 : 1;
      const L = u.uLens!.value as THREE.Vector4[];
      const B = u.uLensB!.value as THREE.Vector4[];
      let any = 0;
      o.lens.forEach((sl, i) => {
        if (i > 3) return;
        const f = lensFade(sl.age);
        L[i]!.set(sl.x, sl.y, f.alpha, sl.size);
        B[i]!.set(sl.cell % 2, Math.floor(sl.cell / 2) % 2, f.drip, sl.rot ?? 0);
        if (f.alpha > 0.002) any = 1;
      });
      u.uLensOn!.value = any;
      const res = u.uRes!.value as THREE.Vector2;
      lensRects(L, B, u.uLensRect!.value as THREE.Vector4[], res.x / Math.max(1, res.y));
    },
    benchGrade(n, on) {
      return post.benchGrade(n, on);
    },
    light(pos, color, intensity, range) {
      return pool.add({ pos: pos.clone(), color: color.clone(), intensity, range, normal: null, flicker: 0, seed: 0, real: true });
    },
    liveLight(l) {
      return pool.add(Object.assign(l, { normal: null, flicker: 0, seed: 0, real: true }));
    },
    wetten(material, wetness = 0.5) {
      patchMaterial(material, shared, { kind: "prop", wet: wetness });
      material.needsUpdate = true;
    },
    on(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      fxs.dispose();
      reflection.dispose();
      post.composer.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      for (const m of Object.values(materials)) m.dispose();
      renderer.dispose();
    },
  };
  // Not part of the contract: a handle for screenshot and tuning scripts.
  Object.assign(world, { debug: { post, reflection, pool, shared, key, volume } });
  progress(1, "Ready");
  return world;
};

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** The canal and the flooded stretch: one water material, depth-faded at the shore. */
function addWater(scene: THREE.Scene, mat: THREE.Material): void {
  const canal = new THREE.Mesh(new THREE.PlaneGeometry(L.canalE - L.quayEdge, L.zNorth - L.zSouth + 20), mat);
  canal.rotation.x = -Math.PI / 2;
  canal.position.set((L.quayEdge + L.canalE) / 2, FLOOD.water, (L.zNorth + L.zSouth) / 2);
  const flood = new THREE.Mesh(new THREE.PlaneGeometry(L.quayEdge - L.roadW + 0.2, FLOOD.zNear - FLOOD.zFar + 2), mat);
  flood.rotation.x = -Math.PI / 2;
  flood.position.set((L.quayEdge + L.roadW) / 2, FLOOD.water, (FLOOD.zNear + FLOOD.zFar) / 2);
  for (const m of [canal, flood]) {
    m.layers.set(LAYER_NO_REFLECT);
    m.receiveShadow = true;
    m.renderOrder = 1;
    m.name = "water";
    scene.add(m);
  }
}

/** Every window in the district: one instanced draw, tiles picked from the atlas per instance. */
function addWindows(scene: THREE.Scene, level: Level, shared: ReturnType<typeof createShared>): void {
  const atlas = windowAtlas();
  const mat = new THREE.MeshStandardMaterial({
    map: atlas.map,
    emissiveMap: atlas.emissive,
    emissive: new THREE.Color(1, 1, 1),
    emissiveIntensity: 1,
    roughness: 0.1,
    metalness: 0.0,
  });
  patchMaterial(mat, shared, { kind: "prop", wet: 0.2, volume: 0.6 });
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, r) => {
    base.call(mat, shader, r);
    // Plan item 842: each lit pane is a room behind the glass (interior mapping): the view ray, in the window's own
    // frame, runs into a box 2.6 m deep; where it lands on a side wall, the floor or the ceiling the light falls off,
    // so the rooms keep their depth as the player walks past, from the same single instanced draw.
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aWin;\nvarying float vWinLit;\nvarying vec2 vTileUv;\nvarying vec3 vRoomDir;")
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        vec2 cTile = vec2( mod( aWin.x, ${WIN_COLS}.0 ), floor( aWin.x / ${WIN_COLS}.0 ) );
        vec2 cUv = ( uv + cTile * vec2( 1.0, -1.0 ) + vec2( 0.0, ${WIN_ROWS - 1}.0 ) ) / vec2( ${WIN_COLS}.0, ${WIN_ROWS}.0 );
        vMapUv = cUv;
        vEmissiveMapUv = cUv;
        vWinLit = aWin.y;
        vTileUv = uv;
        {
          mat3 im = mat3( modelMatrix * instanceMatrix );
          vec3 wp = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;
          vec3 v = wp - cameraPosition;
          float sw = length( im[0] );
          float sh = length( im[1] );
          vRoomDir = vec3( dot( v, im[0] / sw ) / sw, dot( v, im[1] / sh ) / sh, dot( v, normalize( im[2] ) ) / 2.6 );
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWinLit;\nvarying vec2 vTileUv;\nvarying vec3 vRoomDir;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance *= vWinLit;
        {
          // the glass's rect in the tile (textures.ts windowAtlas: 10 px in, 26 px off the foot of 128x192)
          vec2 g0 = vec2( 0.078, 0.083 );
          vec2 g1 = vec2( 0.922, 0.948 );
          vec2 q = ( vTileUv - g0 ) / ( g1 - g0 );
          if ( q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && vRoomDir.z < 0.0 ) {
            vec3 d = vRoomDir;
            d.xy /= ( g1 - g0 );
            vec2 tw = ( step( 0.0, d.xy ) - q ) / d.xy;
            float tb = -1.0 / d.z;
            float t = min( min( tw.x, tw.y ), tb );
            float depth = clamp( t * -d.z, 0.0, 1.0 );
            float shade = 1.0;
            if ( t < tb - 1e-4 ) {
              // a side wall, the floor or the ceiling: brighter toward the glass's lamp-lit back, the ceiling darkest
              bool sideHit = tw.x < tw.y;
              float face = sideHit ? 0.62 : ( d.y > 0.0 ? 0.38 : 0.7 );
              shade = face * mix( 0.55, 1.0, depth );
            }
            totalEmissiveRadiance *= shade;
          }
        }`,
      );
  };
  mat.customProgramCacheKey = () => "cathode-windows";
  const geo = new THREE.PlaneGeometry(1, 1);
  const n = level.windows.length;
  const attr = new Float32Array(n * 2);
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const z = new THREE.Vector3(0, 0, 1);
  level.windows.forEach((w, i) => {
    q.setFromUnitVectors(z, w.normal);
    m.compose(w.pos, q, new THREE.Vector3(w.w, w.h, 1));
    mesh.setMatrixAt(i, m);
    attr[i * 2] = w.tile;
    attr[i * 2 + 1] = w.lit;
  });
  geo.setAttribute("aWin", new THREE.InstancedBufferAttribute(attr, 2));
  mesh.name = "windows";
  mesh.frustumCulled = false;
  scene.add(mesh);
}

/** Lit shop interiors behind the glass (and under half-open shutters). */
function addInteriors(scene: THREE.Scene, level: Level): void {
  // Plan item 899: every interior is a cell of one atlas and all of them one mesh (was a texture and a draw call each,
  // which kept the market's shopfronts few: the phone's firefight sits at its 260-call budget).
  const its = level.interiors;
  if (its.length) {
    const COLS = 4;
    const CW = 256;
    const CH = 128;
    const rows = Math.ceil(its.length / COLS);
    let H = 1;
    while (H < rows * CH) H *= 2;
    const c = canvas(COLS * CW, H);
    const g = c.getContext("2d")!;
    const geos = its.map((it, i) => {
      const cx = (i % COLS) * CW;
      const cy = Math.floor(i / COLS) * CH;
      paintInterior(g, cx, cy, CW, CH, it.seed, it.tint, it.kind);
      const geo = new THREE.PlaneGeometry(it.w, it.h);
      // UVs into the cell, inset 2 px so mip levels don't bleed the next room in.
      const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) {
        const u = (cx + 2 + uv.getX(k) * (CW - 4)) / c.width;
        const v = 1 - (cy + 2 + (1 - uv.getY(k)) * (CH - 4)) / c.height;
        uv.setXY(k, u, v);
      }
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), it.normal));
      geo.translate(it.pos.x, it.pos.y, it.pos.z);
      return geo;
    });
    const mat = new THREE.MeshBasicMaterial({ map: canvasTexture(c), color: new THREE.Color(2.2, 2.2, 2.2) });
    const mesh = new THREE.Mesh(mergeGeometries(geos, false)!, mat);
    mesh.name = "interior";
    scene.add(mesh);
  }
  for (const v of level.vending) {
    const mat = new THREE.MeshBasicMaterial({ map: vendingFront(v.title, v.hue), color: new THREE.Color(2.6, 2.6, 2.6) });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.7), mat);
    mesh.position.copy(v.pos);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.normal);
    mesh.name = "vending";
    scene.add(mesh);
  }
}

/** Pell's campaign boards (plan item 4): one painted portrait texture, every board merged into one lit mesh. */
function addBoards(scene: THREE.Scene, level: Level, quality: "phone" | "high" | "ultra"): void {
  const boards = level.boards ?? [];
  if (!boards.length) return;
  const geos = boards.map((b) => {
    const g = new THREE.PlaneGeometry(b.w, b.h);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.normal);
    g.applyQuaternion(q);
    g.translate(b.center.x, b.center.y, b.center.z);
    // Brightness rides in a vertex colour so one material serves boards at different strengths.
    const col = new Float32Array(g.getAttribute("position").count * 3).fill(b.intensity);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  });
  const mat = new THREE.MeshBasicMaterial({ map: pellBoardTexture(quality), vertexColors: true });
  const mesh = new THREE.Mesh(mergeGeometries(geos, false)!, mat);
  mesh.name = "boards";
  scene.add(mesh);
}

/** Posters and graffiti: merged quads over one atlas. */
function addPosters(scene: THREE.Scene, level: Level, shared: ReturnType<typeof createShared>): void {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const up = new THREE.Vector3();
  const right = new THREE.Vector3();
  for (const p of level.posters) {
    up.set(0, 1, 0);
    right.crossVectors(up, p.normal).normalize();
    const cu = (p.idx % 4) / 4;
    const cv = 1 - (Math.floor(p.idx / 4) + 1) / 2;
    const corners = [
      [-0.5, -0.5, 0, 0],
      [0.5, -0.5, 1, 0],
      [0.5, 0.5, 1, 1],
      [-0.5, 0.5, 0, 1],
    ] as const;
    const v = corners.map(([x, y, a, b]) => ({
      p: p.pos.clone().addScaledVector(right, x * p.w).addScaledVector(up, y * p.h).addScaledVector(p.normal, 0.015),
      uv: [cu + a / 4, cv + b / 2],
    }));
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(v[i]!.p.x, v[i]!.p.y, v[i]!.p.z);
      nor.push(p.normal.x, p.normal.y, p.normal.z);
      uv.push(v[i]!.uv[0]!, v[i]!.uv[1]!);
    }
  }
  void POSTER_COUNT;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const mat = new THREE.MeshStandardMaterial({ map: posterAtlas(), roughness: 0.6, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  patchMaterial(mat, shared, { kind: "wall", wet: 0.7 });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = "posters";
  mesh.receiveShadow = true;
  scene.add(mesh);
}
