/**
 * Plan item 834: the field's towers in full colour over a ground that steps back. While `vivid(ctx, k)` is on, every
 * solid colour set on that context as a fill or stroke has its HSL saturation multiplied by `k` (capped at 1), so the
 * hand-picked tower palettes in sprites.ts lift together without a per-draw canvas filter (a saveLayer per path).
 * Gradients and patterns pass through. Colours are parsed once and cached.
 */
type Ctx = CanvasRenderingContext2D;
type Style = string | CanvasGradient | CanvasPattern;

const state = new WeakMap<Ctx, { k: number }>();
const cache = new Map<string, string>();
/** Lifted outputs, in the canvas's own serialisation, so a style read back and set again isn't lifted twice. */
const lifted = new Set<string>();

function hexRgb(h: string): [number, number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(h);
  if (m) {
    const v = m[1]!;
    const f = v.length === 3 ? [...v].map((c) => c + c) : [v.slice(0, 2), v.slice(2, 4), v.slice(4, 6)];
    return [parseInt(f[0]!, 16), parseInt(f[1]!, 16), parseInt(f[2]!, 16), 1];
  }
  const r = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(h);
  if (r) return [Number(r[1]), Number(r[2]), Number(r[3]), r[4] === undefined ? 1 : Number(r[4])];
  return null;
}

/** `colour` with its HSL saturation times `k` (exported for the unit test). */
export function saturateColour(colour: string, k: number): string {
  const key = `${k}|${colour}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (lifted.has(colour)) return colour;
  const rgb = hexRgb(colour.trim());
  let out = colour;
  if (rgb) {
    const [r, g, b, a] = rgb;
    const mx = Math.max(r, g, b) / 255;
    const mn = Math.min(r, g, b) / 255;
    const l = (mx + mn) / 2;
    const d = mx - mn;
    if (d > 0) {
      const sat = d / (1 - Math.abs(2 * l - 1));
      const s2 = Math.min(1, sat * k);
      // keep hue and lightness: scale each channel's distance from the lightness by the new chroma over the old
      const c2 = s2 * (1 - Math.abs(2 * l - 1));
      const f = c2 / d;
      const ch = (v: number) => Math.round(Math.max(0, Math.min(255, (l + (v / 255 - l) * f) * 255)));
      const hex = (v: number) => ch(v).toString(16).padStart(2, "0");
      out = a === 1 ? `#${hex(r)}${hex(g)}${hex(b)}` : `rgba(${ch(r)}, ${ch(g)}, ${ch(b)}, ${a})`;
      lifted.add(out);
    }
  }
  if (cache.size > 4000) {
    cache.clear();
    lifted.clear();
  }
  cache.set(key, out);
  return out;
}

function install(ctx: Ctx): { k: number } {
  let st = state.get(ctx);
  if (st) return st;
  const s = { k: 1 };
  st = s;
  state.set(ctx, s);
  const proto = Object.getPrototypeOf(ctx) as object;
  for (const prop of ["fillStyle", "strokeStyle"] as const) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d?.set || !d.get) continue;
    const get = d.get;
    const set = d.set;
    Object.defineProperty(ctx, prop, {
      configurable: true,
      get(this: Ctx) {
        return get.call(this) as Style;
      },
      set(this: Ctx, v: Style) {
        set.call(this, s.k !== 1 && typeof v === "string" ? saturateColour(v, s.k) : v);
      },
    });
  }
  return st;
}

/** Turn the colour lift on (k > 1) or off (k = 1) for `ctx`'s fills and strokes from now on. */
export function vivid(ctx: Ctx, k: number): void {
  if (k === 1 && !state.has(ctx)) return;
  install(ctx).k = k;
}
