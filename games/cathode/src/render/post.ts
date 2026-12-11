// The HDR post chain. Linear half-float throughout until the last pass:
//   ScenePass   world (MSAA on high/ultra), then Cath's first-person layer after a depth clear, both into
//               the same HDR buffer so the muzzle flash blooms with everything else;
//   GTAO        ultra only;
//   Bloom       UnrealBloom with an HDR threshold (only neon, lamps and flashes bloom);
//   Grade       AgX-style tone map + noir grading: desaturated midtones while saturated neon keeps its
//               colour, lifted cool blacks, vignette, edge chromatic aberration, and the kill-cam drama
//               (heavier desaturation, vignette and a radial depth-of-field blur);
//   FXAA        phone only (high and ultra have 4x MSAA);
//   Final       film grain + dither, to the screen.

import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { FullScreenQuad, Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import { lensBloodTexture } from "./lensblood";

/**
 * NaN and Inf to 0 and a ceiling, per channel. On a real GPU the HDR buffer is half float: a wet-street
 * specular glint on a low-roughness surface can pass 65504 and store Inf (or NaN, e.g. 0 * Inf), and the
 * bloom's blur chain then smears it across most of the screen as black (owner's desktop playtest,
 * 2026-10-04: "the middle of the screen is just black, only the edges are rendering"). SwiftShader keeps
 * full precision, so headless tests never saw it. Comparisons are false for NaN, so the ternaries catch it.
 */
const SANITIZE = /* glsl */ `
    float hdrSafe( float x ) { return x < 256.0 ? max( x, 0.0 ) : ( x >= 256.0 ? 256.0 : 0.0 ); }
    vec3 hdrSafe( vec3 c ) { return vec3( hdrSafe( c.r ), hdrSafe( c.g ), hdrSafe( c.b ) ); }
`;

/**
 * Renders the world, then the first-person layer on top after clearing depth, into one HDR buffer.
 *
 * Dynamic resolution scales the WORLD only: below a scale of 1 it renders into its own smaller buffer, which is
 * upscaled (with a light sharpen) into the full-size one, and Cath's hands and gun then draw on top at the
 * screen's own resolution. The viewmodel is the most-looked-at thing on screen and covers a small share of it,
 * so on a phone at half scale it stays crisp instead of a half-resolution smear (C4 review).
 */
class ScenePass extends Pass {
  worldScale = 1;
  private readonly low: THREE.WebGLRenderTarget;
  private readonly quad: FullScreenQuad;
  private readonly blit: THREE.ShaderMaterial;
  /** FXAA runs on the low-resolution frame before the upscale, where a stair-step is one texel wide, instead of
   *  after it, where the upscale has already made each step a block (C13 review). Plan item 673: on every preset,
   *  not only the phone's: the low frame has no MSAA (see the constructor). */
  private readonly aa: { target: THREE.WebGLRenderTarget; quad: FullScreenQuad; mat: THREE.ShaderMaterial };

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly viewScene: THREE.Scene,
    private readonly viewCamera: THREE.Camera,
  ) {
    super();
    this.needsSwap = false;
    // Plan item 673: the scaled-down world renders without MSAA on every preset. Resolving a multisampled half-float
    // frame with the rain's thin, bright additive streaks in it drew them as dark dotted dashes over the lit facades
    // (half scale, high preset: 153 pixels 45+ levels darker than the rain-free frame, 0 with this buffer
    // single-sampled; scripts/cathode-673-rainlow.mjs). The full-scale path keeps the composer's MSAA.
    this.low = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
    this.blit = new THREE.ShaderMaterial({
      uniforms: { tLow: { value: this.low.texture }, uTexel: { value: new THREE.Vector2(0.25, 0.25) }, uSharp: { value: 0.0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tLow;
        uniform vec2 uTexel;
        uniform float uSharp;
        varying vec2 vUv;
        ${SANITIZE}
        void main() {
          vec3 c = hdrSafe( texture2D( tLow, vUv ).rgb );
          vec3 n = hdrSafe( texture2D( tLow, vUv + vec2( 0.0, uTexel.y ) ).rgb ) + hdrSafe( texture2D( tLow, vUv - vec2( 0.0, uTexel.y ) ).rgb )
                 + hdrSafe( texture2D( tLow, vUv + vec2( uTexel.x, 0.0 ) ).rgb ) + hdrSafe( texture2D( tLow, vUv - vec2( uTexel.x, 0.0 ) ).rgb );
          // An unsharp mask scaled by luminance so a lamp's halo can't ring dark around it.
          vec3 s = c + uSharp * ( c * 4.0 - n ) / ( 1.0 + dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) );
          gl_FragColor = vec4( max( s, 0.0 ), 1.0 );
        }`,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.blit);
    {
      const mat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms),
        vertexShader: FXAAShader.vertexShader,
        fragmentShader: FXAAShader.fragmentShader,
        depthTest: false,
        depthWrite: false,
      });
      const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
      this.aa = { target, quad: new FullScreenQuad(mat), mat };
    }
  }

  setSize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width * this.worldScale));
    const h = Math.max(1, Math.round(height * this.worldScale));
    this.low.setSize(w, h);
    this.blit.uniforms.uTexel!.value.set(1 / w, 1 / h);
    // The less the world is scaled, the more the upscale needs crispening (none at full scale). Kept gentle: a
    // strong unsharp mask re-draws every aliased edge as a hard stair (the C13 review's "pink jaggies").
    this.blit.uniforms.uSharp!.value = THREE.MathUtils.clamp((1 - this.worldScale) * 0.16, 0, 0.08);
    this.aa.target.setSize(w, h);
    (this.aa.mat.uniforms.resolution!.value as THREE.Vector2).set(1 / w, 1 / h);
  }

  render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget): void {
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    if (this.worldScale < 0.999) {
      renderer.setRenderTarget(this.low);
      renderer.clear(true, true, true);
      renderer.render(this.scene, this.camera);
      this.aa.mat.uniforms.tDiffuse!.value = this.low.texture;
      renderer.setRenderTarget(this.aa.target);
      this.aa.quad.render(renderer);
      this.blit.uniforms.tLow!.value = this.aa.target.texture;
      renderer.setRenderTarget(read);
      renderer.clear(true, true, true);
      this.quad.render(renderer);
    } else {
      renderer.setRenderTarget(read);
      renderer.clear(true, true, true);
      renderer.render(this.scene, this.camera);
    }
    if (this.viewScene.children.length) {
      renderer.clearDepth();
      renderer.render(this.viewScene, this.viewCamera);
    }
    renderer.autoClear = auto;
  }
}

/**
 * C14 (S9.7): the pause's defocus. While the pause is opening it downsamples the HDR frame (Karis-weighted, so a
 * neon glint cannot become a speckled disc) to about 1/4 or 1/8 of the screen and runs three separable Gaussian
 * passes; the grade then reads that with one fetch. Once the pause is fully closed it also keeps a copy of the
 * frame it blurred, so the world, its mirror and the bloom stop rendering until the pause lifts (`Post.frozen`).
 */
class PauseBlurPass extends Pass {
  readonly cache = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  /** True once `cache` holds the frame behind a fully closed pause. */
  valid = false;
  private readonly levels: THREE.WebGLRenderTarget[] = [];
  private readonly tmp = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private readonly out = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private readonly quad = new FullScreenQuad();
  private spread = 1;
  private readonly down = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: null as THREE.Texture | null }, uTexel: { value: new THREE.Vector2() }, uKaris: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D tSrc;
      uniform vec2 uTexel;
      uniform float uKaris;
      varying vec2 vUv;
      ${SANITIZE}
      vec4 tap( vec2 o ) {
        vec3 c = hdrSafe( texture2D( tSrc, vUv + o * uTexel ).rgb );
        float w = mix( 1.0, 1.0 / ( 1.0 + dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), uKaris );
        return vec4( c * w, w );
      }
      void main() {
        vec4 s = tap( vec2( -1.0, -1.0 ) ) + tap( vec2( 1.0, -1.0 ) ) + tap( vec2( -1.0, 1.0 ) ) + tap( vec2( 1.0, 1.0 ) );
        gl_FragColor = vec4( s.rgb / max( s.a, 1e-4 ), 1.0 );
      }`,
    depthTest: false,
    depthWrite: false,
  });
  private readonly blur = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: null as THREE.Texture | null }, uDir: { value: new THREE.Vector2() } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D tSrc;
      uniform vec2 uDir;
      varying vec2 vUv;
      void main() {
        // A 9-tap Gaussian in five bilinear fetches.
        vec3 c = texture2D( tSrc, vUv ).rgb * 0.2270270270;
        c += ( texture2D( tSrc, vUv + uDir * 1.3846153846 ).rgb + texture2D( tSrc, vUv - uDir * 1.3846153846 ).rgb ) * 0.3162162162;
        c += ( texture2D( tSrc, vUv + uDir * 3.2307692308 ).rgb + texture2D( tSrc, vUv - uDir * 3.2307692308 ).rgb ) * 0.0702702703;
        gl_FragColor = vec4( c, 1.0 );
      }`,
    depthTest: false,
    depthWrite: false,
  });
  private readonly copy = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: null as THREE.Texture | null } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D tSrc;
      varying vec2 vUv;
      void main() { gl_FragColor = vec4( texture2D( tSrc, vUv ).rgb, 1.0 ); }`,
    depthTest: false,
    depthWrite: false,
  });

  constructor(private readonly pause: () => number) {
    super();
    this.needsSwap = false;
  }

  get texture(): THREE.Texture {
    return this.out.texture;
  }

  setSize(width: number, height: number): void {
    this.valid = false;
    this.cache.setSize(width, height);
    // Halve until the frame is at most about 360 px tall (1/4 at 1440p, 1/8 at 5K): the blur's reach is then a
    // share of the screen, the same at every size.
    for (const l of this.levels) l.dispose();
    this.levels.length = 0;
    let w = width;
    let h = height;
    do {
      w = Math.max(1, Math.round(w / 2));
      h = Math.max(1, Math.round(h / 2));
      this.levels.push(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
    } while (h > 360 && this.levels.length < 4);
    if (this.levels.length < 2) {
      w = Math.max(1, Math.round(w / 2));
      h = Math.max(1, Math.round(h / 2));
      this.levels.push(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
    }
    this.tmp.setSize(w, h);
    this.out.setSize(w, h);
    // Three passes whose sigmas add to about 1.2% of the screen's height (the old disc's radius was 2%).
    this.spread = Math.max(0.75, (0.012 * h) / (1.75 * Math.sqrt(3)));
  }

  render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget): void {
    const k = this.pause();
    if (k <= 0.001) {
      this.valid = false;
      return;
    }
    let src: THREE.WebGLRenderTarget = read;
    this.levels.forEach((dst, i) => {
      this.down.uniforms.tSrc!.value = src.texture;
      this.down.uniforms.uKaris!.value = i === 0 ? 1 : 0;
      (this.down.uniforms.uTexel!.value as THREE.Vector2).set(1 / src.width, 1 / src.height);
      this.draw(renderer, this.down, dst);
      src = dst;
    });
    const last = this.levels[this.levels.length - 1]!;
    const w = last.width;
    const h = last.height;
    [0.8, 1, 1.25].forEach((m, i) => {
      const s = this.spread * m;
      this.blur.uniforms.tSrc!.value = (i === 0 ? last : this.out).texture;
      (this.blur.uniforms.uDir!.value as THREE.Vector2).set(s / w, 0);
      this.draw(renderer, this.blur, this.tmp);
      this.blur.uniforms.tSrc!.value = this.tmp.texture;
      (this.blur.uniforms.uDir!.value as THREE.Vector2).set(0, s / h);
      this.draw(renderer, this.blur, this.out);
    });
    if (k >= 0.999 && !this.valid) {
      this.copy.uniforms.tSrc!.value = read.texture;
      this.draw(renderer, this.copy, this.cache);
      this.valid = true;
    } else if (k < 0.999) this.valid = false;
  }

  private draw(renderer: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget): void {
    this.quad.material = m;
    renderer.setRenderTarget(to);
    this.quad.render(renderer);
  }

  dispose(): void {
    for (const l of this.levels) l.dispose();
    this.tmp.dispose();
    this.out.dispose();
    this.cache.dispose();
    this.quad.dispose();
    this.down.dispose();
    this.blur.dispose();
    this.copy.dispose();
  }
}

const VERT = /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`;

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uDrama: { value: 0 },
    uExposure: { value: 1 },
    uTime: { value: 0 },
    uFlash: { value: 0 },
    // C6/C7 (S6.4): the Vitals uniforms. uHurt 0..1 on a hit, uHurtDir the hit side on screen (unit, +x right,
    // +y up), uWound the wound tier's w.
    uHurt: { value: 0 },
    uHurtDir: { value: new THREE.Vector2(0, 0) },
    uWound: { value: 0 },
    // C7 (S6.3, S6.4): the heartbeat (0..1, from the audio clock), the regen wash, the stim wash, and the four
    // lens-blood slots: uLens = (x, y, alpha, size), uLensB = (cell x, cell y, drip, 0), uLensWipe the stim
    // wipe's front (< 0 when none), uBloodTex the 2x2 splat atlas (render/lensblood.ts).
    uPulse: { value: 0 },
    uRegen: { value: 0 },
    uStim: { value: 0 },
    uLensOn: { value: 0 },
    uLens: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0.5, 0.5, 0, 1)) },
    uLensB: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
    // Each live slot's screen box (uv min xy, max zw; off screen when empty): the grade reads the Vitals map only
    // inside one, so the street around the blood costs nothing.
    uLensRect: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(2, 2, 2, 2)) },
    uLensWipe: { value: -1 },
    // Reduced violence (S6.4): the same slots render as grey rain on the lens, never blood.
    uLensWater: { value: 0 },
    // Plan item 673: how hard the water bends the view (the title's soft 0.35; the street's raindrops more).
    uWaterK: { value: 0.35 },
    uBloodTex: { value: null as THREE.Texture | null },
    // uBlur: the wound's radial smear is on (desktop high and ultra). uFxCa: the Damage effects setting's CA and
    // smear (1 Full and Reduced, 0 Minimal; S9.8).
    uBlur: { value: 0 },
    uFxCa: { value: 1 },
    uPulseMove: { value: 1 },
    // C8 (S6.6): death. uDeath drains the colour, bleeds it to red and closes the edges; uInk floods blood ink in
    // from the edges (uInkGrey: reduced violence's grey-black); uGlitch is the re-sync's slices, RGB split and
    // scanlines; uDeathCa widens the edge CA as she falls (x3).
    uDeath: { value: 0 },
    uInk: { value: 0 },
    uInkGrey: { value: 0 },
    uGlitch: { value: 0 },
    // C14 (S9.7): the pause. The held frame drains to a cold near-monochrome, dims and closes at the edges.
    uPause: { value: 0 },
    // S9.7: the held frame, blurred once (PauseBlurPass): a smooth defocus, sampled with one fetch.
    tPauseBlur: { value: null as THREE.Texture | null },
    uDeathCa: { value: 1 },
    // C17 (S6.5): Second Wind drains the world to grey (0..0.9); muzzle flashes (hot, saturated, warm) keep their
    // colour. The outlines draw after the whole chain (render/outline.ts), so the grade never reaches them.
    uSecondWind: { value: 0 },
    // C17 (S5.3): the kill-cam's whip-pan smear: xy the direction in uv, z the strength (a 3-tap directional blur).
    uWhip: { value: new THREE.Vector3() },
    uHaze: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFocus: { value: new THREE.Vector2(0.5, 0.5) },
    // Plan item 1: a district's colour cast in the shadows and midtones (the clinic's surgical green).
    uCast: { value: new THREE.Vector3(1, 1, 1) },
    // Plan item 456: the title's deeper toe (0 in play): AgX and the lifted blacks held near-black at about 40 sRGB,
    // so Cath's charcoal trench read mid grey however dark it was lit.
    uToe: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uDrama;
    uniform vec3 uCast;
    uniform float uToe;
    uniform float uExposure;
    uniform float uFlash;
    uniform float uHurt;
    uniform vec2 uHurtDir;
    uniform float uWound;
    uniform float uPulse;
    uniform float uRegen;
    uniform float uStim;
    uniform float uLensOn;
    uniform vec4 uLens[ 4 ];
    uniform vec4 uLensB[ 4 ];
    uniform vec4 uLensRect[ 4 ];
    uniform float uLensWipe;
    uniform float uLensWater;
    uniform float uWaterK;
    uniform sampler2D uBloodTex;
    uniform float uBlur;
    uniform float uFxCa;
    uniform float uPulseMove;
    uniform float uDeath;
    uniform float uPause;
    uniform float uSecondWind;
    uniform vec3 uWhip;
    uniform vec4 uHaze;
    uniform vec2 uFocus;
    uniform sampler2D tPauseBlur;
    uniform float uInk;
    uniform float uInkGrey;
    uniform float uGlitch;
    uniform float uDeathCa;
    uniform float uTime;
    varying vec2 vUv;
    ${SANITIZE}
    // AgX (Troy Sobotka's, as fitted in three.js): filmic, graceful with saturated neon.
    mat3 AgXIn = mat3( vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ), vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ), vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 ) );
    mat3 AgXOut = mat3( vec3( 1.1271005818144368, -0.1413297634984383, -0.14132976349843826 ), vec3( -0.11060664309660323, 1.157823702216272, -0.11060664309660294 ), vec3( -0.016493938717834573, -0.016493938717834257, 1.2519364065950405 ) );
    vec3 agxContrast( vec3 x ) {
      vec3 x2 = x * x;
      vec3 x4 = x2 * x2;
      return + 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
    }
    vec3 agx( vec3 c ) {
      const mat3 toRec2020 = mat3( 0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956 );
      const mat3 fromRec2020 = mat3( 1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187 );
      c = toRec2020 * c;
      c = AgXIn * c;
      c = max( c, 1e-10 );
      c = log2( c );
      c = ( c - -12.47393 ) / ( 4.026069 - -12.47393 );
      c = clamp( c, 0.0, 1.0 );
      c = agxContrast( c );
      c = AgXOut * c;
      c = pow( max( vec3( 0.0 ), c ), vec3( 2.2 ) );
      c = fromRec2020 * c;
      return clamp( c, 0.0, 1.0 );
    }

    // C8: value noise and a 4-octave fBm for the ink's edge (only evaluated while the ink is in).
    float vh( vec2 p ) {
      vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
      p3 += dot( p3, p3.yzx + 33.33 );
      return fract( ( p3.x + p3.y ) * p3.z );
    }
    float vnoise( vec2 p ) {
      vec2 i = floor( p );
      vec2 f = fract( p );
      f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( vh( i ), vh( i + vec2( 1.0, 0.0 ) ), f.x ), mix( vh( i + vec2( 0.0, 1.0 ) ), vh( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
    }
    float fbm( vec2 p ) {
      float a = 0.5;
      float v = 0.0;
      for ( int i = 0; i < 4; i++ ) {
        v += a * vnoise( p );
        p = p * 2.03 + vec2( 17.1, 3.7 );
        a *= 0.5;
      }
      return v;
    }

    // One lens slot (see main): nothing at all outside its box.
    void lensSlot( vec4 L, vec4 B, vec4 R, inout float film, inout vec2 fg, inout float glint ) {
      if ( vUv.x < R.x || vUv.y < R.y || vUv.x > R.z || vUv.y > R.w ) return;
      vec2 s = ( vUv - L.xy ) * vec2( uRes.x / uRes.y, 1.0 );
      s.y += B.z * 0.34;
      float cr = cos( B.w );
      float sr = sin( B.w );
      vec2 q = mat2( cr, -sr, sr, cr ) * s / ( 0.34 * L.w ) + 0.5;
      vec4 t = texture2D( uBloodTex, ( B.xy + clamp( q, 0.0, 1.0 ) ) * 0.5 );
      // Plan item 673: the street's raindrops (water, uWaterK over 0.5) are round domes, not the splat atlas: a
      // clear bead, a little longer below than above (it runs), whose slope bends the street through it, with
      // one small glint up and left where the lamps catch it.
      if ( uLensWater > 0.5 && uWaterK > 0.5 ) {
        vec2 e = q - 0.5;
        e.y *= e.y < 0.0 ? 0.75 : 1.0;
        float R = 0.11;
        float h = 1.0 - dot( e, e ) / ( R * R );
        if ( h <= 0.0 ) t = vec4( 0.0, 0.5, 0.5, 0.0 );
        else {
          float sh = smoothstep( 0.0, 0.25, h );
          vec2 sl = -e / R * 0.5 * sh;
          float gl = 1.0 - smoothstep( 0.0, 0.035, length( e - vec2( -0.05, 0.06 ) ) );
          t = vec4( 0.35 * sh, sl + 0.5, gl );
        }
      }
      float wm = uLensWipe < 0.0 ? 1.0 : smoothstep( uLensWipe * 1.2 - 0.16, uLensWipe * 1.2 - 0.04, vUv.x );
      film = max( film, t.r * L.z * wm );
      glint = max( glint, t.a * L.z * wm );
      // The slope back into screen space (the inverse turn).
      fg += mat2( cr, sr, -sr, cr ) * ( t.gb - 0.5 ) * L.z * wm;
    }

    void main() {
      vec2 uv = vUv;
      // C8 re-sync glitch: 8 horizontal slices, each shoved up to 2% of the width (re-picked every 33 ms).
      float gsplit = 0.0;
      if ( uGlitch > 0.001 ) {
        float slice = floor( vUv.y * 8.0 );
        float tick = floor( uTime * 30.0 );
        float sh = vh( vec2( slice * 7.13, tick ) );
        uv.x += ( sh - 0.5 ) * 0.04 * uGlitch * step( 0.35, vh( vec2( tick, slice ) ) );
        gsplit = 6.0 * uGlitch / uRes.x;
      }
      // C17 (S5.3): the bullet follow's heat haze. Round the round's screen point (uHaze.xy, radius uHaze.z in
      // screen heights) the street behind shimmers: a ripple running out from it and a wake trailing back toward
      // the lens (down the screen), strength uHaze.w.
      if ( uHaze.w > 0.001 && uHaze.z > 1e-4 ) {
        vec2 hq = ( uv - uHaze.xy ) * vec2( uRes.x / uRes.y, 1.0 );
        float hd = length( hq );
        float hf = exp( -pow( hd / uHaze.z, 2.0 ) );
        // The wake: a soft band below the round (the camera rides behind and above it), fading with distance.
        float wk = exp( -pow( hq.x / ( uHaze.z * 0.45 ), 2.0 ) ) * smoothstep( 0.0, uHaze.z * 0.3, -hq.y ) * exp( hq.y / ( uHaze.z * 3.0 ) );
        float rip = sin( hd * 260.0 - uTime * 38.0 ) + 0.6 * sin( hq.y * 410.0 + hq.x * 90.0 - uTime * 52.0 );
        uv += vec2( 0.55, 1.0 ) * rip * ( hf + 0.6 * wk ) * uHaze.w * 0.0035;
      }
      vec2 c = uv - 0.5;
      float r2 = dot( c, c );
      // C7 (S6.4): blood on the glass. Only inside a live slot's box (uLensRect, from the CPU) does a pixel read the
      // splat atlas: one fetch per slot it sits in (almost always one), giving the film and its slope. Each slot
      // is placed, turned and sized per hit and runs down the glass as it ages. The slope bends the view through
      // the film (refraction) before anything else samples the frame. Everywhere else the wound is arithmetic:
      // no extra fetch and no extra pass (S6.4: no new full-screen pass on phone).
      float film = 0.0;
      float glint = 0.0;
      vec2 fg = vec2( 0.0 );
      if ( uLensOn > 0.5 ) {
        lensSlot( uLens[ 0 ], uLensB[ 0 ], uLensRect[ 0 ], film, fg, glint );
        lensSlot( uLens[ 1 ], uLensB[ 1 ], uLensRect[ 1 ], film, fg, glint );
        lensSlot( uLens[ 2 ], uLensB[ 2 ], uLensRect[ 2 ], film, fg, glint );
        lensSlot( uLens[ 3 ], uLensB[ 3 ], uLensRect[ 3 ], film, fg, glint );
        // C8: the splats wash out under the death ink (they read as dirt over the frozen frame, not blood).
        float lensK = 1.0 - smoothstep( 0.1, 0.5, uInk );
        film *= lensK;
        fg *= lensK;
        glint *= lensK;
        // Water (the title's rain on the lens) bends the street far less than blood and spreads no colour: a clear
        // drop, not a blob with a coloured fringe.
        float wK = uLensWater > 0.5 ? uWaterK : 1.0;
        fg *= wK;
        uv += fg * 0.022 * vec2( uRes.y / uRes.x, 1.0 );
        c = uv - 0.5;
      }
      // Chromatic aberration: only toward the edges. Three taps along the radius, one per channel.
      float ca = ( 0.005 * smoothstep( 0.06, 0.5, r2 ) + uDrama * 0.006 ) * ( 1.0 + uFxCa * ( 2.0 * uWound + 3.0 * uHurt ) ) * uDeathCa;
      // Under blood on the glass the taps also spread with its thickness and slope: the street behind it goes soft.
      vec2 d = c * ca + ( fg * 0.012 + vec2( 0.004, 0.006 ) * film ) * vec2( uRes.y / uRes.x, 1.0 ) * ( 1.0 - uLensWater );
      vec3 t0 = texture2D( tDiffuse, uv + d + vec2( gsplit, 0.0 ) ).rgb;
      vec3 t1 = texture2D( tDiffuse, uv ).rgb;
      vec3 t2 = texture2D( tDiffuse, uv - d - vec2( gsplit, 0.0 ) ).rgb;
      vec3 col = hdrSafe( vec3( t0.r, t1.g, t2.b ) );
      // Wounded, the edges smear along the radius (S6.4, desktop high and ultra): the same three taps, spread by
      // the wound, averaged. No extra fetch, so the wound costs the grade almost nothing.
      float smear = max( uBlur * uFxCa * smoothstep( 0.03, 0.22, r2 ) * min( 1.0, uWound * 0.84 + uDeath ), min( 1.0, film * 5.0 ) );
      if ( smear > 0.001 ) col = mix( col, hdrSafe( ( t0 + t1 + t2 ) * 0.3333 ), smear );
      // C17: the kill-cam's whip-pan, 120 ms on the way back to her eyes: three taps along the pan.
      if ( uWhip.z > 0.001 ) {
        vec2 wd = uWhip.xy * 0.045 * uWhip.z;
        col = mix( col, hdrSafe( ( texture2D( tDiffuse, uv + wd ).rgb + col + texture2D( tDiffuse, uv - wd ).rgb ) * 0.3333 ), min( 1.0, uWhip.z * 1.5 ) );
      }
      // Kill-cam depth of field: a blur that grows away from the focal point (the target's head, uFocus), so the
      // man stays sharp wherever the shot frames him.
      if ( uDrama > 0.01 ) {
        vec3 acc = col;
        float wsum = 1.0;
        vec2 fc = ( uv - uFocus ) * vec2( uRes.x / uRes.y, 1.0 ) * 0.75;
        float rad = uDrama * smoothstep( 0.02, 0.2, dot( fc, fc ) ) * 0.012;
        for ( int i = 0; i < 12; i++ ) {
          float a = float( i ) * 2.39996;
          float rr = sqrt( float( i ) + 0.5 ) / sqrt( 12.0 );
          vec2 o = vec2( cos( a ), sin( a ) ) * rr * rad * vec2( uRes.y / uRes.x, 1.0 ) * 1.6;
          acc += hdrSafe( texture2D( tDiffuse, uv + o ).rgb );
          wsum += 1.0;
        }
        col = mix( col, acc / wsum, smoothstep( 0.0, 0.3, uDrama ) );
      }
      // C14 (S9.7): the pause blurs the held frame so the menu and the case note sit on a soft street, not a
      // sharp, busy one. PauseBlurPass has already downsampled and Gaussian-blurred it (a smooth defocus, no taps).
      if ( uPause > 0.001 ) col = mix( col, hdrSafe( texture2D( tPauseBlur, uv ).rgb ), smoothstep( 0.0, 0.5, uPause ) );
      col *= uExposure * ( 1.0 + uFlash );
      // Noir grading in linear light, before the tone map.
      float lum = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) );
      float maxc = max( col.r, max( col.g, col.b ) );
      float minc = min( col.r, min( col.g, col.b ) );
      float sat = ( maxc - minc ) / max( maxc, 1e-4 );
      // Keep saturation where it's strong AND bright (neon); drain it from midtones.
      float keep = smoothstep( 0.35, 0.85, sat ) * smoothstep( 0.02, 0.4, lum );
      float desat = mix( 0.55, 1.0, keep ) * ( 1.0 - uDrama * 0.55 );
      col = mix( vec3( lum ), col, desat );
      // C17: what Second Wind leaves in colour: a muzzle flash (bright, saturated, warm), nothing else.
      // A flash's core blows out past AgX's white (no saturation left to test), so the test is loose on
      // saturation once it is that hot, and the halo (bloom, mid-intensity) counts too (C17 review: the kept
      // flashes read white).
      float swWarm = smoothstep( 1.0, 1.6, col.r / max( col.b, 1e-3 ) );
      float swHot = uSecondWind > 0.001 ? smoothstep( 0.7, 2.2, lum ) * max( smoothstep( 0.12, 0.4, sat ), smoothstep( 2.5, 6.0, lum ) ) * swWarm : 0.0;
      // A cool cast in the shadows, a warmer one in the highlights (sodium stays sodium).
      col += vec3( -0.0006, 0.0003, 0.0016 ) * ( 1.0 - smoothstep( 0.0, 0.05, lum ) );
      // The district cast: full in the shadows and mids, gone by the highlights (white stays white).
      col *= mix( uCast, vec3( 1.0 ), smoothstep( 0.15, 1.6, lum ) );
      // Vignette.
      float vig = 1.0 - smoothstep( 0.2, 0.95, r2 * ( 1.6 + uDrama * 1.4 ) ) * ( 0.55 + uDrama * 0.35 );
      col *= vig;
      vec3 mapped = agx( col );
      // Lifted, cool blacks and a gentle S.
      mapped = mapped * 0.99 + vec3( 0.0012, 0.0022, 0.0042 );
      mapped = mix( mapped, mapped * mapped * ( 3.0 - 2.0 * mapped ), 0.25 );
      // Plan item 456: on the title, the darks pulled down toward black (up to uToe at black, none from 0.6 up), so
      // the noir street's blacks are black and her charcoal reads charcoal; the lit face, signs and lamps keep theirs.
      // Warm tones (her skin, the sodium light) are spared, so her face keeps its key while the cool trench goes dark.
      float toeWarm = smoothstep( 0.02, 0.12, mapped.r - mapped.b );
      mapped *= 1.0 - uToe * ( 1.0 - toeWarm * 0.85 ) * ( 1.0 - smoothstep( 0.0, 0.6, dot( mapped, vec3( 0.2126, 0.7152, 0.0722 ) ) ) );
      // The Vitals pass (S6.4), after the tone map: a blood vignette that closes in with the wound and flares on
      // a hit, a red lobe on the side the hit came from, and the colour draining from the edges as she weakens.
      if ( uWound + uHurt + uLensOn + uRegen + uStim > 0.001 ) {
        // The colour drains from the edges in: the centre, where she aims, keeps most of it.
        float ra = length( c * vec2( uRes.x / uRes.y, 1.0 ) );
        float ml = dot( mapped, vec3( 0.2126, 0.7152, 0.0722 ) );
        mapped = mix( mapped, vec3( ml ), uWound * ( 0.1 + 0.65 * smoothstep( 0.12, 0.48, ra ) ) );
        // The blood vignette: a ring that closes in with the wound, flares on a hit and closes on each heartbeat
        // (uPulse, from the same clock the ear hears). Worked out here, not fetched: a few ALU ops a pixel.
        float inner = mix( 0.75, 0.42, uWound ) - uPulse * 0.035 * uWound * uPulseMove;
        float bl = min( 1.0, smoothstep( inner, inner + 0.45, ra ) * ( 0.55 * uWound + 0.35 * uHurt + 0.22 * uPulse * uWound ) );
        // Blood, not paint: the edge darkens and goes deep red through the scene's own light (multiplied), so the
        // street still shows through it.
        vec3 blood = mapped * vec3( 0.95, 0.1, 0.12 ) + vec3( 0.06, 0.0, 0.004 );
        mapped = mix( mapped, blood, min( 1.0, bl * 1.6 ) ) * ( 1.0 - bl * 0.45 );
        // A hit: a red lobe on the side it came from.
        if ( uHurt > 0.001 ) {
          float lobe = max( 0.0, dot( c, uHurtDir ) * inversesqrt( r2 + 1e-6 ) ) * uHurt;
          mapped = mix( mapped, mapped * vec3( 1.1, 0.14, 0.14 ) + vec3( 0.16, 0.004, 0.012 ), min( 1.0, lobe * lobe * smoothstep( 0.25, 0.7, ra ) * 0.9 ) );
        }
        // Regen (S6.3): cold light pushing the red back. The critical red stays (she is still hurt: the frame must
        // agree with the HUD); only its inner reach gives ground. The cold is a narrow, broken, additive rim of low
        // luminance riding just inside the red, its radius wandering with angle and time so no circle ever reads
        // (three reviews saw a full-band wash as a scope ring), and it drifts outward as it fades, the red pushed
        // back toward the corners. A stim: a green-white wash in from the edges.
        if ( uRegen + uStim > 0.001 ) {
          float r = ra;
          float ang = atan( c.y, c.x * uRes.x / uRes.y );
          float wander = 0.04 * sin( ang * 3.0 + 1.7 + uTime * 0.9 ) + 0.025 * sin( ang * 7.0 - 0.4 - uTime * 1.4 );
          float d = r - ( inner + 0.05 + 0.1 * ( 1.0 - uRegen ) + wander );
          float rim = exp( -d * d * 1100.0 );
          // Broken along the ring: short runs of cold with long dark gaps (most of the circle carries none), so it
          // reads as frost creeping in at the red's edge, never as a lit circle.
          float brk = smoothstep( 0.5, 0.9, 0.5 + 0.5 * sin( ang * 4.0 + 0.9 + uTime * 0.5 ) * sin( ang * 7.0 - 1.1 + uTime * 0.7 ) );
          float s = uRegen * rim * brk;
          // Lift the red's inner edge (only where the rim runs), then add the cold on top: never a desaturating band.
          mapped.r *= 1.0 - 0.3 * s;
          mapped += vec3( 0.015, 0.16, 0.21 ) * s;
          mapped = mix( mapped, vec3( 0.78, 1.0, 0.86 ), uStim * smoothstep( 0.3, 0.95, r ) * 0.55 );
        }
        // The lens film itself: thin blood is a translucent red over the street, thick blood is near black, and
        // its wet rim catches the light from above.
        if ( film > 0.003 ) {
          // Light through blood (Beer-Lambert): green and blue fall off first, red slowly, so the street shows
          // through stained and refracted. Thin film only tints (C7 review: no saturated sticker red), the core
          // goes near black, and what lies behind is capped first so a lit window never paints it bright.
          float th = smoothstep( 0.0, 0.1, film );
          if ( uLensWater > 0.5 ) {
            // Rain on the lens (reduced violence): clear water, untinted. The refraction above already bends the
            // street through it; it dulls a touch, its rim catches a cool edge light, and the dome glints.
            // Soft edges (a wide ramp on the film, no dark outline): a drop only dulls its middle a touch, its
            // edge lifts a little, and the dome glints.
            float glw = length( fg );
            float tw = smoothstep( 0.02, 0.3, film );
            mapped = mix( mapped, mapped * 0.9 + vec3( 0.003, 0.004, 0.006 ), tw * 0.35 );
            // A stronger drop (uWaterK over the title's 0.35, the street's rain) also catches more light at its rim.
            float wRim = 1.0 + 2.0 * max( 0.0, uWaterK - 0.35 );
            mapped += vec3( 0.008, 0.01, 0.014 ) * smoothstep( 0.04, 0.2, glw ) * tw;
            // The street's bead (plan item 673) has a thin dark meniscus at its edge, where the glass bends the
            // light away, so it reads as a drop and not a grey disc.
            if ( uWaterK > 0.5 ) mapped *= 1.0 - 0.45 * smoothstep( 0.38, 0.5, glw / uWaterK );
            mapped += vec3( 0.42, 0.44, 0.47 ) * glint * tw * 0.3 * wRim;
          } else {
          vec3 T = exp( -film * vec3( 3.2, 15.0, 14.0 ) );
          vec3 tint = min( mapped, vec3( 0.4 ) ) * T + vec3( 0.022, 0.002, 0.003 ) * th;
          tint *= 1.0 - 0.65 * smoothstep( 0.12, 0.4, film );
          tint.r = min( tint.r, 0.15 );
          mapped = mix( mapped, tint, th );
          // Wet glass: the thin rim of the film catches a little light (a pale, desaturated meniscus), so the splat
          // keeps its outline against the red vignette; a few tiny glints sit on the wet dome (atlas A), never arcs.
          float gl = length( fg );
          float rimL = smoothstep( 0.06, 0.2, gl ) * ( 1.0 - smoothstep( 0.06, 0.2, film ) );
          mapped += vec3( 0.018, 0.01, 0.01 ) * rimL * th;
          mapped += vec3( 0.55, 0.5, 0.48 ) * glint * th * 0.4;
          }
        }
      }
      if ( uPause > 0.001 ) {
        float pl = dot( mapped, vec3( 0.2126, 0.7152, 0.0722 ) );
        vec3 cold = vec3( pl ) * vec3( 0.86, 0.94, 1.04 );
        mapped = mix( mapped, cold, uPause * 0.82 );
        float pr = length( c * vec2( uRes.x / uRes.y, 1.0 ) );
        mapped *= 1.0 - uPause * ( 0.32 + 0.4 * smoothstep( 0.25, 0.95, pr ) );
      }
      // C17 (S6.5): Second Wind. The world goes 90% grey with a touch more contrast (a held world, not a washed one);
      // the flashes keep their colour, and the red outlines come after the grade.
      if ( uSecondWind > 0.001 ) {
        float sl = dot( mapped, vec3( 0.2126, 0.7152, 0.0722 ) );
        vec3 g = vec3( sl ) * vec3( 0.97, 0.99, 1.02 );
        g = mix( g, g * g * ( 3.0 - 2.0 * g ), 0.35 );
        mapped = mix( mapped, g, uSecondWind * ( 1.0 - swHot ) );
        // ... and they burn warm in the grey: the kept flash is pushed to a sodium-amber, its blown core included.
        mapped = mix( mapped, min( vec3( 1.0 ), mapped * vec3( 1.08, 0.74, 0.42 ) + vec3( 0.06, 0.02, 0.0 ) ), swHot * uSecondWind * 0.65 );
      }
      // C8 (S6.6): death. The colour goes (all but 5%), what is left bleeds toward red, and the edges close to black
      // as uDeath grows; then the ink floods in from the edges on an fBm front, the centre always left visible.
      if ( uDeath + uInk + uGlitch > 0.001 ) {
        float ra = length( c * vec2( uRes.x / uRes.y, 1.0 ) );
        float ml = dot( mapped, vec3( 0.2126, 0.7152, 0.0722 ) );
        mapped = mix( mapped, vec3( ml ), min( 1.0, uDeath * 0.95 ) );
        mapped = mix( mapped, mapped * vec3( 1.0, 0.25, 0.22 ), uDeath * 0.6 * ( 1.0 - uInkGrey ) );
        // The edges close to black, but the centre keeps (and gains a little) exposure: the eye goes to the killer.
        float keep = 1.0 - smoothstep( 0.08, 0.34, ra );
        mapped *= ( 1.0 - uDeath * smoothstep( 0.22, 0.95, ra + uDeath * 0.25 ) * 0.88 ) * ( 1.0 + uDeath * 0.35 * keep );
        if ( uInk > 0.001 ) {
          vec2 q = c * vec2( uRes.x / uRes.y, 1.0 );
          float n = fbm( q * 3.2 + vec2( 0.0, uTime * 0.05 ) );
          // Distance in from the frame's edge (0 at the edge, 0.5 at the centre), roughened by the noise.
          float edge = min( min( vUv.x, 1.0 - vUv.x ) * uRes.x / uRes.y, min( vUv.y, 1.0 - vUv.y ) );
          float front = uInk * 0.62;
          float k = edge + ( n - 0.5 ) * 0.26 + ( fbm( q * 14.0 + 7.0 ) - 0.5 ) * 0.05;
          // A soft, wet front (not a cut-paper edge): the film thins over ~0.09 of the height as it runs.
          float inkA = ( 1.0 - smoothstep( front - 0.06, front + 0.035, k ) ) * smoothstep( 0.0, 0.3, uInk );
          // The centre stays visible: the ink never reaches inside 18% of the height.
          inkA *= smoothstep( 0.16, 0.32, ra );
          // Blood ink (S6.6 --blood at 0.85): light through blood, multiplied, so it is always darker than the street
          // under it (never a glowing red haze over a black hole). Thin at the running front, near-opaque where it
          // pools behind it; the noise makes it uneven. Reduced violence: a cold grey-black (--night-3).
          float n2 = fbm( q * 9.0 - vec2( 3.1, uTime * 0.03 ) );
          float pool = clamp( smoothstep( 0.0, 0.2, front - k ) * 0.85 + ( n2 - 0.5 ) * 0.9, 0.0, 1.0 );
          vec3 thinM = mix( vec3( 0.46, 0.035, 0.045 ), vec3( 0.24, 0.25, 0.28 ), uInkGrey );
          vec3 thickM = mix( vec3( 0.07, 0.003, 0.005 ), vec3( 0.045, 0.047, 0.055 ), uInkGrey );
          vec3 inkC = min( mapped * mix( thinM, thickM, pool ), mix( vec3( 0.03, 0.0015, 0.0025 ), vec3( 0.012, 0.013, 0.016 ), uInkGrey ) );
          mapped = mix( mapped, inkC, inkA * 0.96 );
          // The wet rim: a darker meniscus line where the running film piles up, with a few cold-red glints along it
          // (sparse, from the noise) so the edge reads as liquid catching the light, not paper.
          float rim = smoothstep( front - 0.07, front - 0.02, k ) * ( 1.0 - smoothstep( front - 0.02, front + 0.025, k ) ) * smoothstep( 0.16, 0.32, ra );
          mapped *= 1.0 - 0.45 * rim * smoothstep( 0.0, 0.3, uInk );
          mapped += mix( vec3( 0.022, 0.004, 0.005 ), vec3( 0.01, 0.011, 0.013 ), uInkGrey ) * rim * smoothstep( 0.6, 0.8, n2 ) * smoothstep( 0.0, 0.3, uInk );
        }
        // The glitch's scanlines.
        if ( uGlitch > 0.001 ) mapped *= 1.0 - 0.18 * uGlitch * step( 0.5, fract( gl_FragCoord.y * 0.5 ) );
      }
      // Encode to sRGB here so FXAA (phone) works on perceptual values.
      mapped = mix( mapped * 12.92, 1.055 * pow( max( mapped, 0.0 ), vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, mapped ) );
      gl_FragColor = vec4( mapped, 1.0 );
    }`,
};

/** Plan item 981: the phone bloom's mip weights, tight to wide (it runs at half of a reduced render). */
export const PHONE_BLOOM_FACTORS = [1.0, 0.75, 0.16, 0, 0];

/** Plan item 981: a blur kernel's weights (centre first) with sigma half its radius, so its edge fades out. */
export function softGaussian(radius: number): number[] {
  const sigma = radius / 2;
  return Array.from({ length: radius }, (_, i) => Math.exp((-0.5 * i * i) / (sigma * sigma)));
}

/**
 * Each slot's screen box for the grade (uv; min in xy, max in zw), from its place, size and drip: the splat's
 * cell turned any way fits in a circle of 0.34·size·0.71 of the height, and the drip moves it down 0.34·drip.
 * An empty slot's box is off screen.
 */
export function lensRects(lens: THREE.Vector4[], lensB: THREE.Vector4[], rects: THREE.Vector4[], aspect: number): void {
  for (let i = 0; i < 4; i++) {
    const L = lens[i]!;
    const r = rects[i]!;
    if (L.z <= 0.002) {
      r.set(2, 2, 2, 2);
      continue;
    }
    const h = 0.34 * L.w * 0.72;
    const dy = lensB[i]!.z * 0.34;
    r.set(L.x - h / aspect, L.y - dy - h, L.x + h / aspect, L.y - dy + h);
  }
}

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uGrain: { value: 0.035 },
  },
  vertexShader: GradeShader.vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uTime;
    uniform float uGrain;
    varying vec2 vUv;
    // Dave Hoskins' hash: no sin(), so no moire at odd render scales.
    float h( vec2 p ) {
      vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
      p3 += dot( p3, p3.yzx + 33.33 );
      return fract( ( p3.x + p3.y ) * p3.z );
    }
    void main() {
      vec3 c = texture2D( tDiffuse, vUv ).rgb;
      // Film grain in display space (even in the blacks), then dither against banding in the fog.
      vec2 px = floor( vUv * uRes );
      float l = dot( c, vec3( 0.333 ) );
      float g = h( px + floor( fract( uTime * 7.31 ) * 997.0 ) ) - 0.5;
      c += g * uGrain * ( 1.0 - l * 0.6 );
      c += ( h( px * 1.37 + 11.0 ) - 0.5 ) * ( 0.6 + l * 0.6 ) / 255.0;
      gl_FragColor = vec4( c, 1.0 );
    }`,
};

export interface Post {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
  final: ShaderPass;
  gtao: GTAOPass | null;
  /** `dpr` is the screen's (the viewmodel and post render at it); `worldScale` scales the world's render only. */
  setSize(w: number, h: number, dpr: number, worldScale?: number): void;
  render(time: number): void;
  /** The pause has fully closed over a held frame that is cached: `renderFrozen` can present it without the world. */
  readonly frozen: boolean;
  /** Grade, FXAA and grain over the cached held frame: three full-screen quads instead of the world and its mirror. */
  renderFrozen(time: number): void;
  /**
   * C7 acceptance: the grade pass's mean time over `n` draws (ms, synced with a 1-pixel read each), with the
   * Vitals pass idle (`on` false) or at its busiest (bleeding, a hit, the pulse, two lens splats). Restores the
   * uniforms after.
   */
  benchGrade(n: number, on: boolean | { wound: number; hurt: number; pulse: number; lens: number }): number;
}

export function createPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  viewScene: THREE.Scene,
  viewCamera: THREE.PerspectiveCamera,
  quality: "phone" | "high" | "ultra",
): Post {
  const target = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    samples: quality === "phone" ? 0 : 4,
  });
  const composer = new EffectComposer(renderer, target);
  const scenePass = new ScenePass(scene, camera, viewScene, viewCamera);
  composer.addPass(scenePass);
  let gtao: GTAOPass | null = null;
  if (quality === "ultra") {
    gtao = new GTAOPass(scene, camera, 4, 4);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = 0.85;
    gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1, scale: 1, samples: 12 });
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.4, 1.8);
  // Everything the bloom blurs goes through its high pass first: clean it there.
  const hp = bloom.materialHighPassFilter;
  hp.fragmentShader = hp.fragmentShader
    .replace("void main() {", `${SANITIZE}\nvoid main() {`)
    .replace("vec4 texel = texture2D( tDiffuse, vUv );", "vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb = hdrSafe( texel.rgb );");
  hp.needsUpdate = true;
  // Phone: the bloom runs at half of a reduced render, so its two widest mips are 1/64 of the screen or less. A
  // flash there bloomed as hard square blocks and a brown veil over half the frame (C18 review): keep the tight
  // mips, fade the wide ones. Plan item 981: the third mip still drew each lamp's reflection on the wet road as a hard
  // orange square (40 px at 844x390) and laid a haze over the shop signs; it fades too, the widest two go.
  if (quality === "phone") (bloom.compositeMaterial.uniforms.bloomFactors as { value: number[] }).value = PHONE_BLOOM_FACTORS;
  // Plan item 981: and its blur is a Gaussian again. UnrealBloom weighs each mip's kernel with sigma = its radius, so
  // the cut-off tail is 0.6 of the centre: a box. On a phone's coarse mips a lamp bloomed as a hard-edged square;
  // sigma = radius / 2 (the tail 0.14) rounds it off at no cost (the same taps).
  if (quality === "phone") for (const m of bloom.separableBlurMaterials) {
    const c = m.uniforms.gaussianCoefficients as { value: number[] };
    c.value = softGaussian(c.value.length);
  }
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  grade.uniforms.uBloodTex!.value = lensBloodTexture();
  // The wound's radial smear: desktop high and ultra only (S6.4; quality is "phone" | "high" | "ultra"). It
  // reuses the CA's three taps instead of six more fetches (DECISIONS 2026-10-18).
  grade.uniforms.uBlur!.value = quality === "phone" ? 0 : 1;
  const pauseBlur = new PauseBlurPass(() => grade.uniforms.uPause!.value as number);
  grade.uniforms.tPauseBlur!.value = pauseBlur.texture;
  composer.addPass(pauseBlur);
  composer.addPass(grade);
  // Phone has no MSAA: FXAA on the graded (sRGB) image.
  const fxaa = quality === "phone" ? new ShaderPass(FXAAShader) : null;
  if (fxaa) composer.addPass(fxaa);
  const final = new ShaderPass(FinalShader);
  composer.addPass(final);
  return {
    composer,
    bloom,
    grade,
    final,
    gtao,
    setSize(w, h, dpr, worldScale = 1) {
      scenePass.worldScale = THREE.MathUtils.clamp(worldScale, 0.25, 1);
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      grade.uniforms.uRes!.value.set(pw, ph);
      final.uniforms.uRes!.value.set(pw, ph);
      fxaa?.uniforms.resolution!.value.set(1 / pw, 1 / ph);
      // Bloom at half resolution on phone.
      if (quality === "phone") bloom.setSize(Math.round(pw / 2), Math.round(ph / 2));
    },
    render(time) {
      final.uniforms.uTime!.value = time;
      grade.uniforms.uTime!.value = time;
      composer.render();
    },
    get frozen() {
      return pauseBlur.valid && (grade.uniforms.uPause!.value as number) >= 0.999;
    },
    renderFrozen(time) {
      final.uniforms.uTime!.value = time;
      grade.uniforms.uTime!.value = time;
      const a = composer.writeBuffer;
      const b = composer.readBuffer;
      grade.render(renderer, a, pauseBlur.cache, 0, false);
      let src = a;
      if (fxaa) {
        fxaa.render(renderer, b, a, 0, false);
        src = b;
      }
      final.render(renderer, b === src ? a : b, src, 0, false);
    },
    benchGrade(n, on) {
      const u = grade.uniforms;
      const keys = ["uWound", "uHurt", "uPulse", "uRegen", "uStim", "uLensOn", "uLensWipe"] as const;
      const saved = keys.map((k) => u[k]!.value as number);
      const lens = (u.uLens!.value as THREE.Vector4[]).map((v) => v.clone());
      const set = (w: number, h: number, p: number, l: number) => {
        u.uWound!.value = w;
        u.uHurt!.value = h;
        u.uPulse!.value = p;
        u.uRegen!.value = 0;
        u.uStim!.value = 0;
        u.uLensOn!.value = l;
        u.uLensWipe!.value = -1;
        const L = u.uLens!.value as THREE.Vector4[];
        L[0]!.set(0.84, 0.56, l ? 0.9 : 0, 1.1);
        L[1]!.set(0.15, 0.47, l ? 0.7 : 0, 0.9);
        const res = u.uRes!.value as THREE.Vector2;
        lensRects(L, u.uLensB!.value as THREE.Vector4[], u.uLensRect!.value as THREE.Vector4[], res.x / Math.max(1, res.y));
      };
      if (typeof on === "object") set(on.wound, on.hurt, on.pulse, on.lens);
      else set(on ? 1 : 0, on ? 0.6 : 0, on ? 0.8 : 0, on ? 1 : 0);
      const read = composer.readBuffer;
      const tmp = new THREE.WebGLRenderTarget(read.width, read.height);
      const px = new Uint8Array(4);
      grade.render(renderer, tmp, read, 0, false);
      renderer.readRenderTargetPixels(tmp, 0, 0, 1, 1, px);
      const t0 = performance.now();
      for (let i = 0; i < n; i++) {
        grade.render(renderer, tmp, read, 0, false);
        renderer.readRenderTargetPixels(tmp, 0, 0, 1, 1, px);
      }
      const ms = (performance.now() - t0) / Math.max(1, n);
      tmp.dispose();
      keys.forEach((k, i) => (u[k]!.value = saved[i]));
      (u.uLens!.value as THREE.Vector4[]).forEach((v, i) => v.copy(lens[i]!));
      const res = u.uRes!.value as THREE.Vector2;
      lensRects(u.uLens!.value as THREE.Vector4[], u.uLensB!.value as THREE.Vector4[], u.uLensRect!.value as THREE.Vector4[], res.x / Math.max(1, res.y));
      return ms;
    },
  };
}

