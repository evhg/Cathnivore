# Import a generated GLB, clean it, and re-bake its texture: our own artwork on every surface that
# faces the front and is visible from it, the generator's colours (matched to ours) elsewhere.
import bpy, sys, math, numpy as np
from PIL import Image, ImageFilter
glb, art_path, out = sys.argv[-3], sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o.type == 'MESH')
bpy.context.view_layer.objects.active = objs[0]
if len(objs) > 1: bpy.ops.object.join()
o = bpy.context.view_layer.objects.active; o.name = 'Cath'
# drop the importer's parent empties, keep the world transform
mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for e in [e for e in bpy.context.scene.objects if e != o]: bpy.data.objects.remove(e)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
me = o.data
for p in me.polygons: p.use_smooth = True
# A leg the generator left short of the coat's hem: stretch its top up inside the coat.
import bmesh
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
seen = {}; comps = []
for v in bm.verts:
    if v.index in seen: continue
    st = [v]; seen[v.index] = len(comps); idx = [v]
    while st:
        a_ = st.pop()
        for e in a_.link_edges:
            b_ = e.other_vert(a_)
            if b_.index not in seen: seen[b_.index] = len(comps); st.append(b_); idx.append(b_)
    comps.append(idx)
comps.sort(key=len, reverse=True)
zs = [v.co.z for v in bm.verts]; H0 = max(zs) - min(zs); zmin0 = min(zs)
hem = min(v.co.z for v in comps[0])
for c in comps[1:]:
    top = max(v.co.z for v in c)
    if top < hem + 0.08 * H0 and len(c) > 50:
        base = top - 0.06 * H0; k = (0.22 * H0) / (top - base)
        for v in c:
            if v.co.z > base: v.co.z = base + (v.co.z - base) * k
        print('stretched a short leg: top', round((top - zmin0) / H0, 3), '->', round((base + (top - base) * k - zmin0) / H0, 3))
bm.to_mesh(me); bm.free(); me.update()
nv = len(me.vertices); co = np.empty(nv * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
# stand her 1.7 m tall with her soles on the ground and her middle on the axis
s = 1.7 / (co[:, 2].max() - co[:, 2].min()); co *= s
co[:, 2] -= co[:, 2].min(); co[:, 0] -= (co[:, 0].max() + co[:, 0].min()) / 2
me.vertices.foreach_set('co', co.ravel()); me.update()
vn = np.empty(nv * 3); me.vertex_normals.foreach_get('vector', vn); vn = vn.reshape(-1, 3)
me.calc_loop_triangles(); nt = len(me.loop_triangles)
tl = np.empty(nt * 3, np.int64); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
tv = np.empty(nt * 3, np.int64); me.loop_triangles.foreach_get('vertices', tv); tv = tv.reshape(-1, 3)
uv = np.empty(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
print('verts', nv, 'tris', nt, 'x', co[:, 0].min(), co[:, 0].max(), 'y', co[:, 1].min(), co[:, 1].max())

# ---- front depth map (front is -Y) ----
R = 1400; pad = 0.02
x0, x1 = co[:, 0].min() - pad, co[:, 0].max() + pad; z0, z1 = -pad, 1.7 + pad
px = R / (z1 - z0); DW = int(math.ceil((x1 - x0) * px)); DH = R
depth = np.full((DH, DW), np.inf)
def to_px(x, z): return (x - x0) * px, (z1 - z) * px
def raster(P, vals, shape, tol=0.0):
    """Yield (ys, xs, bary) for the pixels of one 2D triangle P (3x2, pixel coords)."""
    mn = np.floor(P.min(0)).astype(int); mx = np.ceil(P.max(0)).astype(int)
    xa, xb = max(mn[0], 0), min(mx[0], shape[1] - 1); ya, yb = max(mn[1], 0), min(mx[1], shape[0] - 1)
    if xa > xb or ya > yb: return None
    xs, ys = np.meshgrid(np.arange(xa, xb + 1) + 0.5, np.arange(ya, yb + 1) + 0.5)
    d = (P[1, 1] - P[2, 1]) * (P[0, 0] - P[2, 0]) + (P[2, 0] - P[1, 0]) * (P[0, 1] - P[2, 1])
    if abs(d) < 1e-12: return None
    a = ((P[1, 1] - P[2, 1]) * (xs - P[2, 0]) + (P[2, 0] - P[1, 0]) * (ys - P[2, 1])) / d
    b = ((P[2, 1] - P[0, 1]) * (xs - P[2, 0]) + (P[0, 0] - P[2, 0]) * (ys - P[2, 1])) / d
    c = 1 - a - b; m = (a >= -tol) & (b >= -tol) & (c >= -tol)
    if not m.any(): return None
    return ys[m].astype(int), xs[m].astype(int), np.stack([a[m], b[m], c[m]], 1)
for t in range(nt):
    V = co[tv[t]]; X, Z = to_px(V[:, 0], V[:, 2]); r = raster(np.stack([X, Z], 1), None, depth.shape, 0.02)
    if r is None: continue
    ys, xs, w = r; y = w @ V[:, 1]; np.minimum.at(depth, (ys, xs), y)
mask = np.isfinite(depth)

# ---- fit the artwork to the silhouette (whole figure, then the head on its own) ----
art = Image.open(art_path).convert('RGBA'); AW, AH = art.size
A = np.asarray(art).astype(np.float32) / 255
alpha_soft = np.asarray(art.getchannel('A').filter(ImageFilter.MinFilter(7))).astype(np.float32) / 255
amask = A[:, :, 3] > 0.5
def fit(rows, guess, spans, steps=7):
    """Best (cx, top, w, h) in depth-map pixels placing the art rows `rows` (v0, v1) on the silhouette."""
    v0, v1 = rows; sub = amask[int(v0 * AH):int(v1 * AH)]
    best = (-1, guess)
    ys, xs = np.mgrid[0:DH:3, 0:DW:3]
    for it in range(3):
        cx, top, w, h = best[1]
        for dcx in np.linspace(-spans[0], spans[0], steps):
            for dt in np.linspace(-spans[1], spans[1], steps):
                for dw in np.linspace(-spans[2], spans[2], steps):
                    for dh in np.linspace(-spans[3], spans[3], steps):
                        c, tp, ww, hh = cx + dcx, top + dt, w * (1 + dw), h * (1 + dh)
                        u = (xs - (c - ww / 2)) / ww; v = (ys - tp) / hh
                        ok = (u >= 0) & (u < 1) & (v >= 0) & (v < 1)
                        a = np.zeros(xs.shape, bool)
                        a[ok] = sub[(v[ok] * sub.shape[0]).astype(int), (u[ok] * sub.shape[1]).astype(int)]
                        band = (ys >= tp - 4) & (ys < tp + hh + 4)
                        m = mask[::3, ::3] & band
                        iou = (a & m).sum() / max((a | m).sum(), 1)
                        if iou > best[0]: best = (iou, (c, tp, ww, hh))
        spans = [s / 3 for s in spans]
    return best
rows_m = np.where(mask.any(1))[0]; cols_m = np.where(mask.any(0))[0]
g = ((cols_m[0] + cols_m[-1]) / 2, rows_m[0], cols_m[-1] - cols_m[0], rows_m[-1] - rows_m[0])
iou_b, body = fit((0, 1), g, [12, 8, 0.06, 0.02])
print('body fit iou', round(iou_b, 4), [round(v, 1) for v in body], 'bbox guess', [round(v, 1) for v in g])
HEADV = 0.165  # the art's rows down to the chin, as a fraction of its height
cx, top, w, h = body
iou_h, head = fit((0, HEADV), (cx, top, w, h * HEADV), [10, 8, 0.08, 0.06])
print('head fit iou', round(iou_h, 4), [round(v, 1) for v in head])
def art_uv(X, Z):
    """Art (u, v) in [0,1] for depth-map pixel coords, blending the head's fit into the body's below the chin."""
    ub = (X - (body[0] - body[2] / 2)) / body[2]; vb = (Z - body[1]) / body[3]
    uh = (X - (head[0] - head[2] / 2)) / head[2]; vh = (Z - head[1]) / head[3] * HEADV
    k = np.clip((vb - HEADV) / 0.05, 0, 1); k = k * k * (3 - 2 * k)
    return uh * (1 - k) + ub * k, vh * (1 - k) + vb * k
def sample(img, u, v):
    hh, ww = img.shape[:2]; x = np.clip(u * ww - 0.5, 0, ww - 1.001); y = np.clip(v * hh - 0.5, 0, hh - 1.001)
    xa = x.astype(int); ya = y.astype(int); fx = (x - xa)[..., None] if img.ndim == 3 else (x - xa); fy = (y - ya)[..., None] if img.ndim == 3 else (y - ya)
    return (img[ya, xa] * (1 - fx) + img[ya, xa + 1] * fx) * (1 - fy) + (img[ya + 1, xa] * (1 - fx) + img[ya + 1, xa + 1] * fx) * fy

# ---- bake ----
src = [i for i in bpy.data.images if i.size[0] > 0][0]; TW, TH = src.size
T = np.empty(TW * TH * 4, np.float32); src.pixels.foreach_get(T); T = T.reshape(TH, TW, 4)[::-1].copy()  # top row first
old = T[:, :, :3].copy(); new = old.copy(); wmap = np.zeros((TH, TW), np.float32); cover = np.zeros((TH, TW), bool)
artc = np.zeros((TH, TW, 3), np.float32); pmap = np.zeros((TH, TW, 3), np.float32); nymap = np.zeros((TH, TW), np.float32)
for t in range(nt):
    U = uv[tl[t]]; P = np.stack([U[:, 0] * TW, (1 - U[:, 1]) * TH], 1); r = raster(P, None, (TH, TW), 0.6 / max(1.0, np.ptp(P, 0).max()))
    if r is None: continue
    ys, xs, w = r; V = co[tv[t]]; N = vn[tv[t]]
    pos = w @ V; nor = w @ N; nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9)
    X, Z = to_px(pos[:, 0], pos[:, 2]); xi = np.clip(X.astype(int), 0, DW - 1); zi = np.clip(Z.astype(int), 0, DH - 1)
    vis = pos[:, 1] <= depth[zi, xi] + 0.012
    hd = np.clip((pos[:, 2] - 1.44) / 0.04, 0, 1)      # on her head the art reaches further round (the face, the parting)
    f = np.clip((-nor[:, 1] - (0.18 - 0.26 * hd)) / (0.37 - 0.09 * hd), 0, 1); f = f * f * (3 - 2 * f)
    top = np.clip((pos[:, 2] - 1.56) / 0.03, 0, 1) * (nor[:, 1] < 0.45) * (np.abs(pos[:, 0]) < 0.085)   # her brow and parting: anything the front sees
    f = np.maximum(f, top)
    u, v = art_uv(X, Z); inside = (u > 0) & (u < 1) & (v > 0) & (v < 1)
    al = np.where(inside, sample(alpha_soft, np.clip(u, 0, 1), np.clip(v, 0, 1)), 0)
    wt = f * vis * np.clip((al - 0.6) / 0.4, 0, 1)
    col = sample(A[:, :, :3], np.clip(u, 0, 1), np.clip(v, 0, 1))
    wmap[ys, xs] = wt; artc[ys, xs] = col; cover[ys, xs] = True; pmap[ys, xs] = pos; nymap[ys, xs] = nor[:, 1]
def stat(name, m):
    if m.sum() < 50: print(name, 'few'); return
    c = old[m]; print(name, int(m.sum()), 'median', np.median(c, 0).round(3), 'p10', np.percentile(c, 10, 0).round(3), 'p90', np.percentile(c, 90, 0).round(3), 'r-b med', round(float(np.median(c[:, 0] - c[:, 2])), 4))
back = cover & (nymap > 0.3)
stat('hair back of head', back & (pmap[:, :, 2] > 1.5))
stat('hair slab mid', back & (pmap[:, :, 2] > 1.0) & (pmap[:, :, 2] < 1.3) & (np.abs(pmap[:, :, 0]) < 0.1))
stat('hair slab low', back & (pmap[:, :, 2] > 0.85) & (pmap[:, :, 2] < 1.0) & (np.abs(pmap[:, :, 0]) < 0.08))
stat('coat back low', back & (pmap[:, :, 2] > 0.55) & (pmap[:, :, 2] < 0.75))
stat('legs back', back & (pmap[:, :, 2] > 0.15) & (pmap[:, :, 2] < 0.45))
stat('arms back', back & (np.abs(pmap[:, :, 0]) > 0.2) & (pmap[:, :, 2] > 1.1))
fr = wmap > 0.95
def stat2(name, m):
    c = artc[m]; print(name, int(m.sum()), 'art median', np.median(c, 0).round(3), 'gen median', np.median(old[m], 0).round(3))
stat2('front coat skirt', fr & (pmap[:, :, 2] > 0.55) & (pmap[:, :, 2] < 0.9))
stat2('front hair crown', fr & (pmap[:, :, 2] > 1.62))
stat2('front legs', fr & (pmap[:, :, 2] > 0.15) & (pmap[:, :, 2] < 0.45))
# Recolour what the front can't see, in our palette: the generator paints the unseen side near-black. Its
# darkest, faintly brown texels are hair; its neutral dark ones are cloth; the bright ones (skin, blouse) keep
# their colour, matched to ours by the ratio of medians where both are known.
lum = old @ np.array([0.3, 0.59, 0.11], np.float32)
z = pmap[:, :, 2]
hair = np.maximum(np.clip((0.058 - lum) / 0.014, 0, 1), np.clip(((old[:, :, 0] - old[:, :, 2]) - 0.006) / 0.01, 0, 1))
hair = hair * np.clip((z - 0.80) / 0.05, 0, 1)
hair = np.maximum(hair, ((z > 1.44) & (nymap > 0.0) & (lum < 0.3)).astype(np.float32))
HAIRC = np.array([0.150, 0.106, 0.086], np.float32); CLOTH = np.array([0.173, 0.176, 0.2], np.float32)
vh = np.clip(0.8 + lum / 0.06 * 0.35, 0.8, 1.2)[..., None]; vc = np.clip(lum / 0.075, 0.72, 1.3)[..., None]
dark = HAIRC * vh * hair[..., None] + CLOTH * vc * (1 - hair[..., None])
brightsel = (wmap > 0.95) & (lum > 0.4)
ratio = np.median(artc[brightsel], 0) / np.maximum(np.median(old[brightsel], 0), 1e-3) if brightsel.sum() > 100 else np.ones(3)
print('bright ratio', ratio.round(3))
bright = np.clip(old * ratio, 0, 1)
kb = np.clip((lum - 0.2) / 0.12, 0, 1)[..., None]
green = ((old[:, :, 1] > old[:, :, 0] * 1.3) & (old[:, :, 1] > 0.1))[..., None]
adj = np.where(green, HAIRC * 1.1, dark * (1 - kb) + bright * kb)
# under her chin the front sees nothing: skin in shade, not the generator's black
X_, Y_, Z_ = pmap[:, :, 0], pmap[:, :, 1], pmap[:, :, 2]
facesel = (wmap > 0.95) & (Z_ > 1.48) & (Z_ < 1.56) & (np.abs(X_) < 0.05) & (artc.min(2) > 0.5)
if facesel.sum() > 100:
    NECK = np.median(artc[facesel], 0) * np.array([0.84, 0.8, 0.8], np.float32); print('neck shade', NECK.round(3))
    nk = cover & (np.abs(X_) < 0.075) & (Z_ > 1.385) & (Z_ < 1.50) & (Y_ < 0.0) & (Y_ > -0.2)
    kn = (np.clip((0.075 - np.abs(X_)) / 0.02, 0, 1) * np.clip((Z_ - 1.385) / 0.02, 0, 1))[..., None] * nk[..., None]
    adj = adj * (1 - kn) + NECK * kn
new = adj * (1 - wmap[..., None]) + artc * wmap[..., None]
# pad every UV island outward so filtering at the seams never picks up the old texture
filled = cover.copy()
for it in range(10):
    acc = np.zeros_like(new); cnt = np.zeros(filled.shape, np.float32)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
        sh = np.roll(np.roll(new * filled[..., None], dy, 0), dx, 1); c = np.roll(np.roll(filled, dy, 0), dx, 1)
        acc += sh; cnt += c
    grow = (~filled) & (cnt > 0)
    new[grow] = acc[grow] / cnt[grow][..., None]; filled |= grow
res = Image.fromarray((np.clip(new, 0, 1) * 255).astype(np.uint8)); res.save(out + '-tex.png')
img = bpy.data.images.load(out + '-tex.png'); img.pack()
for m in me.materials:
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE': n.image = img
    b = m.node_tree.nodes.get('Principled BSDF')
    if b: b.inputs['Roughness'].default_value = 0.78; b.inputs['Metallic'].default_value = 0
bpy.ops.wm.save_as_mainfile(filepath=out + '.blend')
print('front-art share of covered texels', round(float((wmap > 0.5).sum() / max(cover.sum(), 1)), 3))
