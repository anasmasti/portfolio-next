"""Turns a finished Blender scene into web geometry with its light baked in.

Every object is made real, sorted into a few groups, unwrapped with more texture
where the visitor walks, and baked with Cycles. The browser only draws the result.
"""
from kit import *
import time

# Baked light is stored as the cube root of light / RANGE: lamps keep their glare
# and the dark violet shadows do not band. The page's shader undoes it.
RANGE = 4.0


def realize(skip=()):
    """Applies every modifier, curve and instance. Returns plain world-space meshes."""
    deps = bpy.context.evaluated_depsgraph_get()
    out = []
    for it in deps.object_instances:
        o = it.object
        if o.type not in {'MESH', 'CURVE', 'FONT'} or o.original in skip: continue
        if o.original.hide_render: continue
        me = bpy.data.meshes.new_from_object(o, depsgraph=deps)
        if not me or not me.polygons: continue
        # some materials draw around the middle of their own object, which is
        # lost once everything is one mesh: the drawing layer remembers it
        axes = next((m['local'] for m in me.materials if m and 'local' in m), None)
        if axes:
            co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
            (me.uv_layers[0] if me.uv_layers else me.uv_layers.new()).data.foreach_set('uv', co.reshape(-1, 3)[li][:, [axes[0], axes[1]]].ravel())
        me.transform(it.matrix_world)
        if it.matrix_world.determinant() < 0: me.flip_normals()
        if inside_out(me): me.flip_normals()
        out.append((o.original.name, me, o.original.get('group')))
    for m in bpy.data.materials:
        if 'local' not in m or not m.node_tree: continue
        for link in [l for l in m.node_tree.links if l.from_socket.name == 'Object']: m.node_tree.links.new(link.from_node.outputs['UV'], link.to_socket)
    return out


def inside_out(me):
    """Cycles shows both sides of a face, the page only one, so closed shapes must face outward."""
    bm = bmesh.new(); bm.from_mesh(me)
    wrong = all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True) < 0
    bm.free(); return wrong


def join(name, parts, weight, sway=None, hidden=None):
    """One object from many meshes, unwrapped with the density weight(centre, size) asks for.

    Faces nobody can see stay in the scene to block light, in an object of their
    own that is neither baked nor exported. hidden(centres, normals) names them.
    """
    hidden = hidden or buried
    front = lambda me: ~hidden(centres(me), normals(me)) if not sway else np.ones(len(me.polygons), bool)
    if any((~front(p[1])).any() for p in parts): build(name + ' back', [(p, ~front(p[1])) for p in parts], lambda c, s: 1.)
    return build(name, [(p, front(p[1])) for p in parts], weight, sway)


def buried(c, n): return (n[:, 2] < -.9) & (c[:, 2] < .25)


def centres(me):
    v = np.empty(len(me.polygons) * 3, np.float32); me.polygons.foreach_get('center', v); return v.reshape(-1, 3)


def normals(me):
    v = np.empty(len(me.polygons) * 3, np.float32); me.polygons.foreach_get('normal', v); return v.reshape(-1, 3)


def build(name, picked, weight, sway=None):
    verts, loops, starts, totals, mats, smooth, scaled, uvs, sways = [], [], [], [], [], [], [], [], []
    slots, base, at = {}, 0, 0
    for (_, me, _), keep in picked:
        if not keep.any(): continue
        n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        ln = len(me.loops); li = np.empty(ln, np.int32); me.loops.foreach_get('vertex_index', li)
        pn = len(me.polygons); ls = np.empty(pn, np.int32); me.polygons.foreach_get('loop_start', ls)
        lt = np.empty(pn, np.int32); me.polygons.foreach_get('loop_total', lt)
        mi = np.empty(pn, np.int32); me.polygons.foreach_get('material_index', mi)
        sm = np.empty(pn, bool); me.polygons.foreach_get('use_smooth', sm)
        uv = np.zeros(ln * 2, np.float32)
        if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', uv)
        # only the kept faces, with their loops packed together again
        loop = np.repeat(keep, lt); li, uv = li[loop], uv.reshape(-1, 2)[loop].ravel()
        lt, mi, sm = lt[keep], mi[keep], sm[keep]; ls = np.concatenate([[0], np.cumsum(lt)[:-1]]).astype(np.int32); ln = len(li)
        used, li = np.unique(li, return_inverse=True); co, n = co[used], len(used); li = li.astype(np.int32)
        local = [slots.setdefault(m.name if m else '', len(slots)) for m in me.materials] or [slots.setdefault('', len(slots))]
        c = co.mean(0)
        if sway: sways.append(sway(co)[li])
        verts.append(co); scaled.append((co - c) * weight(c, np.ptp(co, axis=0)) + c); loops.append(li + base)
        starts.append(ls + at); totals.append(lt); smooth.append(sm); uvs.append(uv)
        mats.append(np.array(local, np.int32)[np.clip(mi, 0, len(local) - 1)])
        base += n; at += ln
    verts, scaled = np.concatenate(verts), np.concatenate(scaled)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts)); me.vertices.foreach_set('co', scaled.ravel())
    me.loops.add(at); me.loops.foreach_set('vertex_index', np.concatenate(loops))
    starts = np.concatenate(starts)
    me.polygons.add(len(starts)); me.polygons.foreach_set('loop_start', starts)
    for m in slots: me.materials.append(bpy.data.materials.get(m))
    me.polygons.foreach_set('material_index', np.concatenate(mats))
    me.polygons.foreach_set('use_smooth', np.concatenate(smooth))
    me.update(calc_edges=True); me.validate()
    # the first layer keeps the drawn textures, the second receives the light
    me.uv_layers.new(name='draw').data.foreach_set('uv', np.concatenate(uvs))
    if sway: me.uv_layers.new(name='sway').data.foreach_set('uv', np.concatenate(sways).astype(np.float32).ravel())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if name.endswith(' back'): me.vertices.foreach_set('co', verts.ravel()); me.update()
    return o, verts


def unwrap(o, verts, margin=.0008):
    me = o.data
    layer = me.uv_layers.new(name='light'); me.uv_layers.active = layer
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin, area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    me.vertices.foreach_set('co', verts.ravel()); me.update()


def bake(o, size, spp, path):
    """Bakes diffuse light, colour and glow into one image."""
    t0 = time.time()
    img = bpy.data.images.new(o.name, size, size, float_buffer=True, is_data=True)
    added = []
    for m in {s.material for s in o.material_slots if s.material}:
        t = m.node_tree; n = t.nodes.new('ShaderNodeTexImage'); n.image = img
        for k in t.nodes: k.select = False
        n.select = True; t.nodes.active = n; added.append((t, n))
    s = bpy.context.scene
    s.cycles.samples = spp; s.cycles.use_adaptive_sampling = False; s.cycles.use_denoising = False
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    o.data.uv_layers['light'].active = True
    bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION', 'EMIT', 'COLOR'}, margin=6, margin_type='EXTEND', use_clear=True)
    for t, n in added: t.nodes.remove(n)
    px = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(size, size, 4)[..., :3]
    print('Saved bake', o.name, size, 'max', float(px.max()), 'mean', float(px.mean()), f'{time.time() - t0:.0f}s')
    px = denoise(px, size)
    v = np.cbrt(np.clip(px / RANGE, 0, 1))
    out = bpy.data.images.new(o.name + '_web', size, size)
    full = np.ones((size, size, 4), np.float32); full[..., :3] = v
    out.pixels.foreach_set(full.ravel())
    out.filepath_raw = str(path); out.file_format = 'PNG'; out.save()


def denoise(px, size):
    """Open Image Denoise through a throwaway compositor scene."""
    src = bpy.data.images.new('noisy', size, size, float_buffer=True, is_data=True)
    full = np.ones((size, size, 4), np.float32); full[..., :3] = px
    src.pixels.foreach_set(full.ravel()); src.update()
    keep = bpy.context.window.scene if bpy.context.window else bpy.context.scene
    tmp = HERE / '_noisy.exr'; done = HERE / '_clean.exr'
    src.filepath_raw = str(tmp); src.file_format = 'OPEN_EXR'; src.save()
    import subprocess, sys as _s
    code = f"""
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene; s.render.resolution_x=s.render.resolution_y={size}; s.render.resolution_percentage=100
t=bpy.data.node_groups.new('c','CompositorNodeTree'); s.compositing_node_group=t
t.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor')
i=t.nodes.new('CompositorNodeImage'); i.image=bpy.data.images.load(r'{tmp}'); i.image.colorspace_settings.name='Non-Color'
d=t.nodes.new('CompositorNodeDenoise'); g=t.nodes.new('NodeGroupOutput')
t.links.new(i.outputs[0],d.inputs[0]); t.links.new(d.outputs[0],g.inputs[0])
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera=cam
s.render.engine='BLENDER_WORKBENCH'; s.view_settings.view_transform='Raw'; s.render.use_compositing=True
s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='32'; s.render.filepath=r'{done}'
bpy.ops.render.render(write_still=True)
"""
    r = subprocess.run([bpy.app.binary_path, '--factory-startup', '-b', '--python-exit-code', '1', '--python-expr', code], capture_output=True, text=True, stdin=subprocess.DEVNULL)
    if r.returncode or not done.exists():
        print('Error: denoise failed, keeping the raw bake', r.stdout[-600:], r.stderr[-600:]); return px
    img = bpy.data.images.load(str(done)); img.colorspace_settings.name = 'Non-Color'
    res = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(res)
    tmp.unlink(); done.unlink()
    return res.reshape(size, size, 4)[..., :3]


def export(objects, path):
    """Geometry only: the page assigns one baked image per group."""
    for o in objects:
        me = o.data
        if 'draw' in me.uv_layers: me.uv_layers.remove(me.uv_layers['draw'])
        if 'sway' in me.uv_layers:  # the page expects the light first
            s = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['sway'].data.foreach_get('uv', s)
            me.uv_layers.remove(me.uv_layers['sway']); me.uv_layers.new(name='sway').data.foreach_set('uv', s)
        me.materials.clear()
        o.modifiers.new('tri', 'TRIANGULATE')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_apply=True, export_materials='NONE', export_normals=True,
                              export_texcoords=True, export_extras=False, export_yup=True, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                              export_draco_position_quantization=15, export_draco_normal_quantization=8, export_draco_texcoord_quantization=14)
    print('Saved', path, Path(path).stat().st_size // 1024, 'KB', sum(len(o.data.polygons) for o in objects), 'faces')
