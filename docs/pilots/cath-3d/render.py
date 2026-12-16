import bpy, sys, math, mathutils
blend, out, which = sys.argv[-3], sys.argv[-2], sys.argv[-1].split(',')
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.10, 0.11, 0.14, 1); bg.inputs[1].default_value = 1.0
def light(name, energy, loc, col=(1, 1, 1), size=2):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = col; l.size = size
    lo = bpy.data.objects.new(name, l); sc.collection.objects.link(lo); lo.location = loc
    d = mathutils.Vector((0, 0, 1.0)) - mathutils.Vector(loc); lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
light('key', 300, (1.6, -3.0, 2.6), (1, 0.96, 0.9), 2.5)
light('fill', 110, (-2.4, -2.2, 1.4), (0.8, 0.88, 1), 3)
light('rim', 240, (-1.2, 2.6, 2.7), (0.75, 0.85, 1), 1.5)
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); fl = bpy.context.object
fm = bpy.data.materials.new('floor'); fm.use_nodes = True; fb = fm.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (0.06, 0.065, 0.08, 1); fb.inputs['Roughness'].default_value = 0.35
fl.data.materials.append(fm)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
def shot(name, ang, target, dist, lens, res):
    if name not in which and 'all' not in which: return
    a = math.radians(ang); t = mathutils.Vector(target)
    co.location = (t.x + math.sin(a) * dist, t.y - math.cos(a) * dist, t.z + 0.05 * dist)
    co.rotation_euler = (t - co.location).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = f'{out}-{name}.png'; bpy.ops.render.render(write_still=True)
shot('front', 0, (0, 0, 0.85), 5.0, 70, (460, 760))
shot('q', 35, (0, 0, 0.85), 5.0, 70, (460, 760))
shot('side', 90, (0, 0, 0.85), 5.0, 70, (460, 760))
shot('back', 180, (0, 0, 0.85), 5.0, 70, (460, 760))
shot('q2', -145, (0, 0, 0.85), 5.0, 70, (460, 760))
shot('face', 20, (0, 0, 1.52), 1.5, 70, (560, 560))
