# Rig the re-textured Cath: a 17-bone skeleton, weights painted by rule, two actions (Idle, Wave), export GLB.
import bpy, sys, math, numpy as np, bmesh
from mathutils import Vector, Matrix
blend, out = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=blend)
o = bpy.data.objects['Cath']; me = o.data
nv = len(me.vertices); co = np.empty(nv * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
x, y, z = co[:, 0], co[:, 1], co[:, 2]
# parts: the body is the biggest connected piece, each leg its own
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
comp = np.full(nv, -1); n = 0
for v in bm.verts:
    if comp[v.index] >= 0: continue
    st = [v]; comp[v.index] = n
    while st:
        a = st.pop()
        for e in a.link_edges:
            b = e.other_vert(a)
            if comp[b.index] < 0: comp[b.index] = n; st.append(b)
    n += 1
bm.free()
sizes = np.bincount(comp); body_id = sizes.argmax(); body = comp == body_id; leg = ~body
print('parts', sizes.tolist())
sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))

# ---- joints, measured on the mesh ----
def xin(zz): return np.where(zz <= 1.25, 0.12 + (1.25 - zz) * 0.25, 0.12 + (zz - 1.25) * 0.9)
J = {}
for s, side in ((1, 'L'), (-1, 'R')):
    m = body & (s * x > xin(z) + 0.03) & (z < 1.24) & (z > 0.85)
    P = co[m]; c = P.mean(0); u, sv, vt = np.linalg.svd(P - c, full_matrices=False); d = vt[0]
    if d[2] > 0: d = -d                      # shoulder -> hand points down
    t = (P - c) @ d; tip = c + d * t.max(); S = c + d * ((1.27 - c[2]) / d[2])
    L = np.linalg.norm(tip - S)
    J['upper_arm.' + side] = (S, S + d * L * 0.33); J['forearm.' + side] = (S + d * L * 0.33, S + d * L * 0.64); J['hand.' + side] = (S + d * L * 0.64, tip)
    print(side, 'arm: shoulder', S.round(3), 'tip', tip.round(3), 'len', round(L, 3))
    lm = leg & (s * x > 0) & (z > 0.15) & (z < 0.45); lc = co[lm].mean(0)
    J['thigh.' + side] = (np.array([lc[0], lc[1], 0.88]), np.array([lc[0], lc[1], 0.47]))
    J['shin.' + side] = (np.array([lc[0], lc[1], 0.47]), np.array([lc[0], lc[1], 0.09]))
    J['foot.' + side] = (np.array([lc[0], lc[1], 0.09]), np.array([lc[0], lc[1] - 0.13, 0.02]))
for name, za, zb in (('hips', 0.92, 1.03), ('spine', 1.03, 1.19), ('chest', 1.19, 1.38), ('neck', 1.38, 1.46), ('head', 1.46, 1.68)):
    J[name] = (np.array([0, 0.0, za]), np.array([0, 0.0, zb]))
PARENT = {'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}
for sd in 'LR':
    PARENT.update({f'upper_arm.{sd}': 'chest', f'forearm.{sd}': f'upper_arm.{sd}', f'hand.{sd}': f'forearm.{sd}', f'thigh.{sd}': 'hips', f'shin.{sd}': f'thigh.{sd}', f'foot.{sd}': f'shin.{sd}'})
ORDER = ['hips', 'spine', 'chest', 'neck', 'head'] + [f'{b}.{sd}' for sd in 'LR' for b in ('upper_arm', 'forearm', 'hand', 'thigh', 'shin', 'foot')]

ad = bpy.data.armatures.new('CathRig'); arm = bpy.data.objects.new('CathRig', ad); bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for name in ORDER:
    eb = ad.edit_bones.new(name); eb.head = Vector(J[name][0]); eb.tail = Vector(J[name][1]); eb.roll = 0
for name in ORDER:
    if name in PARENT: ad.edit_bones[name].parent = ad.edit_bones[PARENT[name]]
bpy.ops.object.mode_set(mode='OBJECT')

# ---- weights by rule ----
W = {name: np.zeros(nv) for name in ORDER}
# body: by height
def band(lo, hi, w=0.035): return sm((z - (lo - w)) / (2 * w)) * (1 - sm((z - (hi - w)) / (2 * w)))
bw = {'hips': 1 - sm((z - (1.03 - 0.05)) / 0.10), 'spine': band(1.03, 1.19, 0.05), 'chest': band(1.19, 1.40, 0.05) , 'neck': band(1.40, 1.475, 0.03), 'head': sm((z - (1.475 - 0.03)) / 0.06)}
tot = sum(bw.values())
armw = {}
for s, side in ((1, 'L'), (-1, 'R')):
    S = J['upper_arm.' + side][0]; tip = J['hand.' + side][1]; d = (tip - S); L = np.linalg.norm(d); d /= L
    a = sm((s * x - xin(z)) / 0.05) * (z < 1.36) * (s * x > 0)
    t = ((co - S) @ d) / L
    k1 = sm((t - (0.33 - 0.09)) / 0.18); k2 = sm((t - (0.64 - 0.06)) / 0.12)
    armw[side] = (a, (1 - k1), k1 * (1 - k2), k2)
a_all = np.clip(armw['L'][0] + armw['R'][0], 0, 1)
for k, v in bw.items(): W[k][body] = (v / tot * (1 - a_all))[body]
for side in 'LR':
    a, u1, u2, u3 = armw[side]
    W['upper_arm.' + side][body] = (a * u1)[body]; W['forearm.' + side][body] = (a * u2)[body]; W['hand.' + side][body] = (a * u3)[body]
# legs: by height, each side its own
for s, side in ((1, 'L'), (-1, 'R')):
    m = leg & (s * x > 0)
    kk = sm((z - (0.47 - 0.05)) / 0.10); kf = 1 - sm((z - (0.09 - 0.03)) / 0.06)
    W['thigh.' + side][m] = kk[m]; W['shin.' + side][m] = ((1 - kk) * (1 - kf))[m]; W['foot.' + side][m] = ((1 - kk) * kf)[m]
tot = sum(W.values()); assert tot.min() > 0.99, tot.min()
for name in ORDER:
    vg = o.vertex_groups.new(name=name); w = W[name]
    for i in np.nonzero(w > 1e-3)[0]: vg.add([int(i)], float(w[i]), 'REPLACE')
mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = arm; o.parent = arm

# ---- animation ----
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='POSE')
AX = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}
def set_pose(rots):
    for name in ORDER:
        pb = arm.pose.bones[name]; pb.rotation_mode = 'QUATERNION'
        R = Matrix.Identity(3)
        for ax, deg in rots.get(name, []): R = Matrix.Rotation(math.radians(deg), 3, AX[ax]) @ R
        B = pb.bone.matrix_local.to_3x3(); pb.rotation_quaternion = (B.inverted() @ R @ B).to_quaternion()
FPS = 30; bpy.context.scene.render.fps = FPS
def idle(t):          # t in seconds, loops every 4 s
    w = 2 * math.pi * t / 4; br = math.sin(w); sw = math.sin(w / 1 + 1.3)
    return {
        'spine': [('y', 1.0 * sw), ('x', 0.6 * br)], 'chest': [('x', 1.2 * br), ('y', 0.6 * sw)],
        'neck': [('z', 3 * math.sin(w + 0.4))], 'head': [('z', 4 * math.sin(w + 0.4)), ('y', 2.2 * math.sin(w + 2.0)), ('x', 1.5 * br)],
        'upper_arm.L': [('y', 11 + 1.6 * br)], 'upper_arm.R': [('y', -11 - 1.6 * br)],
        'forearm.L': [('y', 4 + 1.5 * math.sin(w + 0.8))], 'forearm.R': [('y', -4 - 1.5 * math.sin(w + 0.8))],
        'hand.L': [('y', 3 * math.sin(w + 1.4))], 'hand.R': [('y', -3 * math.sin(w + 1.4))],
    }
def wave(t):          # 3 s: raise, wave three times, lower; starts and ends on the idle's first frame
    p = idle(0.0); up = sm(t / 0.5) * (1 - sm((t - 2.5) / 0.5)); osc = math.sin(2 * math.pi * (t - 0.5) / 0.66) * sm((t - 0.4) / 0.3) * (1 - sm((t - 2.4) / 0.3))
    p['upper_arm.L'] = [('y', 11 - 76 * up), ('x', -8 * up)]
    p['forearm.L'] = [('y', 4 - 78 * up + 16 * osc)]
    p['hand.L'] = [('y', 10 * osc - 6 * up)]
    p['head'] = [('y', -4 * up), ('z', 5 * up)]; p['neck'] = [('z', 3 * up)]
    p['chest'] = [('y', -1.5 * up)]; p['spine'] = [('y', -1.0 * up)]
    return p
arm.animation_data_create(); adt = arm.animation_data
def bake(name, fn, seconds, step=2):
    act = bpy.data.actions.new(name); adt.action = act
    n = int(seconds * FPS)
    for f in range(0, n + 1, step):
        set_pose(fn(f / FPS))
        for b in ORDER: arm.pose.bones[b].keyframe_insert('rotation_quaternion', frame=f)
    tr = adt.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); st.name = name
    adt.action = None
    return act
bake('Idle', idle, 4.0); bake('Wave', wave, 3.0)
set_pose({}); bpy.ops.object.mode_set(mode='OBJECT')
for m in me.materials:
    b = m.node_tree.nodes.get('Principled BSDF')
    if b:
        b.inputs['Roughness'].default_value = 0.8
        for nm in ('Specular IOR Level',):
            if nm in b.inputs: b.inputs[nm].default_value = 0.3
bpy.ops.wm.save_as_mainfile(filepath=out + '.blend')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out + '.glb', export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS',
                          export_skins=True, export_image_format='JPEG', export_jpeg_quality=92, export_yup=True, export_apply=False)
print('exported', out + '.glb')
