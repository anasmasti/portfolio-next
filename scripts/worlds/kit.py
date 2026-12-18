"""Shared Blender helpers for the concept scenes."""
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix, noise
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
R = random.Random(7)
rng = np.random.default_rng(7)

def setup(w=1920, h=1080, spp=64, exposure=0.0, look='AgX - Medium High Contrast'):
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'GPU'; s.cycles.samples = spp
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .015
    s.cycles.use_denoising = True; s.cycles.denoiser = 'OPTIX' if spp < 100 else 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24; s.cycles.volume_bounces = 0
    s.cycles.sample_clamp_indirect = 4; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = look
    except TypeError: print('look unavailable', look)
    s.view_settings.exposure = exposure
    return s

def image(name, arr):
    """arr: h,w,3 in display space, top row first."""
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h)
    px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(arr, 0, 1)
    img.pixels.foreach_set(px[::-1].ravel()); img.pack()
    return img

class N:
    """Tiny node-building helper."""
    def __init__(s, tree): s.t = tree
    def __call__(s, kind, _in=None, **props):
        n = s.t.nodes.new('ShaderNode' + kind)
        for k, v in props.items(): setattr(n, k, v)
        for k, v in (_in or {}).items():
            if hasattr(v, 'is_output'): s.t.links.new(v, n.inputs[k])
            else: n.inputs[k].default_value = v
        return n
    def mix(s, f, a, b, mode='MIX'):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, 'is_output'): s.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v if i == 0 else (*v[:3], 1)
        return n.outputs[2]
    def ramp(s, f, stops, interp='LINEAR'):
        n = s.t.nodes.new('ShaderNodeValToRGB'); n.color_ramp.interpolation = interp
        e = n.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for el, (p, c) in zip(e, stops):
            el.position = p; el.color = (*c, 1) if len(c) == 3 else c
        s.t.links.new(f, n.inputs[0]); return n.outputs[0]
    def math(s, op, a, b=0.):
        return s('Math', {0: a, 1: b}, operation=op).outputs[0]

def mat(name, color=(.8, .8, .8), rough=.6, metal=0., emit=None, power=0., **extra):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = power
    for k, v in extra.items(): b.inputs[k.replace('_', ' ')].default_value = v
    m['n'] = 1
    return m

def nodes(m):
    t = m.node_tree; return N(t), t.nodes['Principled BSDF'], t

def bump(n, b, h, strength=.4, dist=.05):
    k = n('Bump', {'Height': h, 'Strength': strength, 'Distance': dist})
    n.t.links.new(k.outputs[0], b.inputs['Normal'])

def obj(name, me, m=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = rot; o.scale = scale
    if m: me.materials.clear(); me.materials.append(m)
    return o

def mesh(name, verts, faces, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    if smooth: me.shade_smooth()
    return me

def mod(o, kind, **kw):
    m = o.modifiers.new(kind, kind)
    for k, v in kw.items(): setattr(m, k, v)
    return m

def box(at, size, m, bev=.03, rot=(0, 0, 0), name='box', taper=1.):
    x, y, z = (v / 2 for v in size)
    v = [(sx * x * (taper if sz > 0 else 1), sy * y * (taper if sz > 0 else 1), sz * z) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    o = obj(name, mesh(name, v, f), m, at, rot)
    if bev: mod(o, 'BEVEL', width=bev, segments=2)
    return o

def lathe(profile, m, at=(0, 0, 0), seg=40, name='lathe', rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, warp=None):
    v, f = [], []
    for i, (r, z) in enumerate(profile):
        for k in range(seg):
            a = k / seg * math.tau; rr = warp(r, z, a) if warp else r
            v.append((rr * math.cos(a), rr * math.sin(a), z))
    for i in range(len(profile) - 1):
        for k in range(seg):
            q = (k + 1) % seg; f.append((i * seg + k, i * seg + q, (i + 1) * seg + q, (i + 1) * seg + k))
    return obj(name, mesh(name, v, f, smooth), m, at, rot, scale)

def ball(at, r, m, scale=(1, 1, 1), name='ball', seg=32, rot=(0, 0, 0)):
    n = seg // 2
    return lathe([(max(1e-4, r * math.sin(math.pi * i / n)), -r * math.cos(math.pi * i / n)) for i in range(n + 1)], m, at, seg, name, rot, scale)

def rod(a, b, r, m, r2=None, seg=14, name='rod'):
    a, b = Vector(a), Vector(b); d = b - a
    o = lathe([(1e-4, 0), (r, 0), (r2 or r, d.length), (1e-4, d.length)], m, a, seg, name)
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); 
    mod(o, 'EDGE_SPLIT'); return o

def capsule(a, b, r, m, r2=None, name='limb'):
    r2 = r2 or r; a, b = Vector(a), Vector(b); d = b - a; L = d.length; p = []
    for i in range(9): t = math.pi / 2 * i / 8; p.append((max(1e-4, r * math.sin(t)), -r * math.cos(t)))
    for i in range(1, 7): p.append((r + (r2 - r) * i / 7, L * i / 7))
    for i in range(9): t = math.pi / 2 * i / 8; p.append((max(1e-4, r2 * math.cos(t)), L + r2 * math.sin(t)))
    o = lathe(p, m, a, 28, name); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return o

def tube(points, r, m, name='tube', cyclic=False, res=6):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res
    s = c.splines.new('POLY'); s.points.add(len(points) - 1); s.use_cyclic_u = cyclic
    for p, q in zip(s.points, points): p.co = (*q, 1)
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(m); return o

def plate(outer, holes, depth, m, at=(0, 0, 0), rot=(math.pi / 2, 0, 0), bev=.02, name='plate'):
    """Flat outline with holes, extruded. Outline is in x/z once rotated upright."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = depth / 2
    c.bevel_depth = bev; c.bevel_resolution = 1
    for ring in [outer, *holes]:
        s = c.splines.new('POLY'); s.points.add(len(ring) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, ring): p.co = (q[0], q[1], 0, 1)
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(m)
    o.location = at; o.rotation_euler = rot; return o

def light(kind, at, power, color, size=.1, rot=None, **kw):
    l = bpy.data.lights.new(kind, kind); l.energy = power; l.color = color
    if kind == 'AREA': l.size = size
    elif kind != 'SUN': l.shadow_soft_size = size
    for k, v in kw.items(): setattr(l, k, v)
    o = bpy.data.objects.new(kind, l); bpy.context.collection.objects.link(o); o.location = at
    if rot is not None: o.rotation_euler = rot
    return o

def aim(o, target): o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()

def camera(at, target, lens, fstop=None, focus=None):
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); bpy.context.collection.objects.link(o)
    o.location = at; aim(o, target); c.lens = lens; c.clip_end = 2000; bpy.context.scene.camera = o
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus) - Vector(at)).length
    return o

def glow_plane(path, at, size, power, cam, name='portal', roll=0.):
    """A lensed black hole from the live shader, hung in the sky."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); n = N(t)
    tex = n('TexImage', image=bpy.data.images.load(str(path)))
    uv = n('TexCoord').outputs['UV']; g = n('VectorMath', {0: uv, 1: (.5, .5, 0)}, operation='DISTANCE').outputs['Value']
    fade = n.ramp(g, [(.22, (1, 1, 1)), (.48, (0, 0, 0))], 'EASE')
    lum = n('RGBToBW', {0: tex.outputs[0]}).outputs[0]
    core = n.ramp(g, [(.10, (1, 1, 1)), (.13, (0, 0, 0))])
    a = n.math('MULTIPLY', n.math('MINIMUM', n.math('ADD', n.math('MULTIPLY', lum, 1.8), core), 1.), fade)
    e = n('Emission', {'Color': tex.outputs[0], 'Strength': power})
    mx = n('MixShader', {0: a, 1: n('BsdfTransparent').outputs[0], 2: e.outputs[0]})
    out = n('OutputMaterial', {0: mx.outputs[0]})
    me = mesh(name, [(-.5, -.5, 0), (.5, -.5, 0), (.5, .5, 0), (-.5, .5, 0)], [(0, 1, 2, 3)])
    me.uv_layers.new(); [setattr(d, 'uv', c) for d, c in zip(me.uv_layers[0].data, [(0, 0), (1, 0), (1, 1), (0, 1)])]
    o = obj(name, me, m, at, scale=(size, size, 1))
    o.rotation_euler = (cam.location - Vector(at)).to_track_quat('Z', 'Y').to_euler(); o.rotation_euler.rotate_axis('Z', roll)
    o.visible_shadow = False; return o

def astronaut(at, yaw, accent, step=.22, s=1.):
    """The player: rounded suit, big helmet, backpack. Faces +Y before yaw."""
    before = set(bpy.data.objects)
    suit = mat('suit', (.74, .71, .67), .72, Sheen_Weight=.25); n, b, t = nodes(suit)
    no = n('TexNoise', {'Scale': 55., 'Detail': 3.}); bump(n, b, no.outputs[0], .25, .01)
    hard = mat('shell', (.80, .78, .74), .28, Coat_Weight=.5); dark = mat('rubber', (.035, .035, .04), .5)
    acc = mat('accent', accent, .5); visor = mat('visor', (.95, .55, .22), .06, 1.)
    led = mat('led', (1, .6, .25), emit=(1, .5, .18), power=9)
    capsule((0, 0, .92), (0, 0, 1.22), .235, suit, .225); 
    for x in (-1, 1):
        f = step * x
        hip, knee, foot = (x * .11, 0, .84), (x * .125, f * .75 + .05, .48), (x * .13, f * 1.25 - (.05 if f < 0 else 0), .12 + (.06 if f < 0 else 0))
        capsule(hip, knee, .125, suit, .108); capsule(knee, foot, .108, suit, .10)
        ball(knee, .118, acc, (1, 1.05, .55)); rod((foot[0], foot[1], foot[2] + .03), (foot[0], foot[1], foot[2] + .10), .118, dark)
        capsule((foot[0], foot[1] - .05, foot[2] - .03), (foot[0], foot[1] + .13, foot[2] - .04), .088, hard)
        box((foot[0], foot[1] + .04, foot[2] - .105), (.17, .34, .045), dark, .02)
        sh, el, ha = (x * .25, 0, 1.27), (x * .37, -f * .5 - .02, 1.03), (x * .37, -f * 1.0 + .10, .82)
        ball(sh, .128, suit); capsule(sh, el, .098, suit, .085); capsule(el, ha, .085, suit, .078)
        rod(Vector(el).lerp(Vector(ha), .78), Vector(el).lerp(Vector(ha), .92), .092, acc); ball(ha, .085, dark, (1, 1.15, 1.1))
        ball(sh, .134, acc, (.4, 1, .5)).location.x += x * .06
    rod((0, 0, 1.36), (0, 0, 1.43), .19, hard); rod((0, 0, 1.40), (0, 0, 1.425), .20, acc)
    ball((0, .01, 1.66), .272, hard); ball((0, .055, 1.665), .248, visor, (1., 1., .86))
    for x in (-1, 1): rod((x * .25, .01, 1.66), (x * .295, .01, 1.66), .075, hard); rod((x * .293, .01, 1.66), (x * .30, .01, 1.66), .05, acc)
    box((0, -.29, 1.15), (.44, .22, .58), hard, .06); box((0, -.41, 1.24), (.30, .04, .24), acc, .02)
    box((0, -.41, .98), (.30, .035, .12), dark, .015)
    for i in (-1, 0, 1): ball((i * .08, -.432, .98), .014, led)
    rod((.17, -.27, 1.42), (.17, -.27, 1.78), .008, dark); ball((.17, -.27, 1.79), .02, led)
    for x in (-1, 1): tube([(x * .15, -.2, 1.42), (x * .2, -.1, 1.47), (x * .2, .08, 1.42), (x * .17, .2, 1.28)], .022, dark)
    rod((0, 0, .86), (0, 0, .93), .24, dark)
    e = bpy.data.objects.new('astronaut', None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}: o.parent = e
    e.location = at; e.rotation_euler = (0, 0, yaw); e.scale = (s,) * 3; return e

def render(path): 
    bpy.context.scene.render.filepath = str(path); bpy.ops.render.render(write_still=True)
