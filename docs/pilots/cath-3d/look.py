import bpy, sys, math, mathutils
glb, out = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
mn=mathutils.Vector((1e9,)*3); mx=mathutils.Vector((-1e9,)*3)
for o in objs:
    for v in o.data.vertices:
        w=o.matrix_world@v.co
        mn=mathutils.Vector(map(min,mn,w)); mx=mathutils.Vector(map(max,mx,w))
ctr=(mn+mx)/2; size=mx-mn
print('BOUNDS', [round(v,3) for v in mn], [round(v,3) for v in mx], 'verts', sum(len(o.data.vertices) for o in objs), 'faces', sum(len(o.data.polygons) for o in objs), [o.name for o in objs])
for im in bpy.data.images: print('IMG', im.name, im.size[:])
sc=bpy.context.scene
sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.device='CPU'; sc.cycles.use_denoising=True
sc.view_settings.view_transform='Standard'
sc.render.resolution_x=460; sc.render.resolution_y=760
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0.8,0.8,0.82,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.0
sun=bpy.data.lights.new('s','SUN'); sun.energy=2; so=bpy.data.objects.new('s',sun); sc.collection.objects.link(so); so.rotation_euler=(math.radians(50),0,math.radians(30))
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
H=max(size); cam.ortho_scale=H*1.08
for name,ang in [('front',0),('q',35),('side',90),('back',180)]:
    a=math.radians(ang); d=H*3
    co.location=(ctr.x+math.sin(a)*d, ctr.y-math.cos(a)*d, ctr.z)
    co.rotation_euler=(math.radians(90),0,a)
    sc.render.filepath=f'{out}-{name}.png'; bpy.ops.render.render(write_still=True)
