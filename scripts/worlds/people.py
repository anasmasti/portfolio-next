"""The visitor and the two guides, built in joints the page can move.

blender --factory-startup -b -P people.py -- out_folder [look]
Colour and soft shading live in the vertices, so each joint is one or two draws.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from kit import *

OUT = Path(sys.argv[sys.argv.index('--') + 1]); LOOK = 'look' in sys.argv
S = setup(900, 1000, 64)
PLAIN, VISOR, GLOW, LACQUER = 'plain', 'visor', 'glow', 'lacquer'
# What the visitor may recolour keeps its own material, white in the file: see components/worlds/model/look.ts.
CLOTH, OVER, SASH, PANE = 'cloth', 'over', 'sash', 'pane'
DYED = {CLOTH: (.048, .052, .165), OVER: (.135, .040, .150), SASH: (.62, .205, .035), PANE: (.95, .50, .20)}
METAL = (VISOR, PANE)


def paint(name, color, kind=PLAIN):
    m = mat('paint ' + name, color, .06 if kind in METAL else .7, 1. if kind in METAL else 0., color if kind == GLOW else None, 6 if kind == GLOW else 0)
    m['kind'] = kind; return m


suit, trim_, dark = paint('suit', (.78, .74, .69)), paint('shell', (.86, .83, .78)), paint('rubber', (.045, .04, .05))
seam = paint('seam', (.42, .38, .36))
visor, led = paint('visor', (.95, .50, .20), VISOR), paint('led', (1, .55, .2), GLOW)


class Body:
    """Collects the objects made inside each `with body.at(...)` block."""
    def __init__(s, name): s.name, s.joints = name, {}
    def at(s, joint, pos, parent=None): s.now = joint; s.joints[joint] = [Vector(pos), parent, []]; return s
    def __enter__(s): s.before = set(bpy.data.objects)
    def __exit__(s, *_): s.joints[s.now][2] = [o for o in bpy.data.objects if o not in s.before]

    def finish(s):
        deps = bpy.context.evaluated_depsgraph_get(); made = {}
        for j, (pos, parent, objs) in s.joints.items():
            if not objs: made[j] = bpy.data.objects.new(j, None); continue
            bm = bmesh.new(); kinds = []; lay = bm.loops.layers.float_color.new('Color')
            for o in objs:
                me = bpy.data.meshes.new_from_object(o.evaluated_get(deps), depsgraph=deps); me.transform(o.evaluated_get(deps).matrix_world); me.transform(Matrix.Translation(-pos))
                slots = [m for m in me.materials]; first = len(bm.faces); bm.from_mesh(me); bm.faces.ensure_lookup_table()
                for f in bm.faces[first:]:
                    m = slots[min(f.material_index, len(slots) - 1)]; k = m['kind']
                    if k not in kinds: kinds.append(k)
                    f.material_index = kinds.index(k); c = m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
                    for l in f.loops: l[lay] = (*c[:3], 1)
                if o.name.startswith('skin'):  # fur has no hard edges: every corner takes the middle of its neighbours
                    for _ in range(2):
                        near = {v: sum((l[lay].copy() for l in v.link_loops), Vector((0, 0, 0, 0))) / max(1, len(v.link_loops)) for v in {v for f in bm.faces[first:] for v in f.verts}}
                        for f in bm.faces[first:]:
                            mean = sum((near[l.vert] for l in f.loops), Vector((0, 0, 0, 0))) / len(f.loops)
                            for l in f.loops: l[lay] = near[l.vert].lerp(mean, .5)
                        for v, c in near.items():
                            for l in v.link_loops: l[lay] = c
            me = bpy.data.meshes.new(j); bm.to_mesh(me); bm.free()
            for k in kinds: me.materials.append(WEB[k])
            if j in bpy.data.objects: bpy.data.objects[j].name = 'done ' + j  # the page finds joints by name
            o = bpy.data.objects.new(j, me); made[j] = o
        for _, _, objs in s.joints.values():
            for o in objs: bpy.data.objects.remove(o)
        root = bpy.data.objects.new(s.name, None); bpy.context.collection.objects.link(root)
        for j, (pos, parent, _) in s.joints.items():
            o = made[j]; bpy.context.collection.objects.link(o); o.parent = made[parent] if parent else root
            o.location = pos - (s.joints[parent][0] if parent else Vector())
        bpy.context.view_layer.update()
        return root, made


def web(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; n, b, t = nodes(m)
    c = n('VertexColor', layer_name='Color').outputs[0]
    t.links.new(n.mix(1., c, DYED[kind], 'MULTIPLY') if LOOK and kind in DYED else c, b.inputs['Base Color'])
    if kind in METAL: b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = 1, .08
    else: b.inputs['Roughness'].default_value = .2 if kind == LACQUER else .78
    if kind == GLOW: t.links.new(n('VertexColor', layer_name='Color').outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 5
    return m


WEB = {k: web(k) for k in (PLAIN, VISOR, GLOW, LACQUER, *DYED)}


def shade(made):
    """Soft contact shading, multiplied into the painted colour."""
    for o in made.values():
        me = o.data; me.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER')
        me.color_attributes.active_color = me.color_attributes['ao']
    bpy.ops.object.select_all(action='DESELECT')
    for o in made.values(): o.select_set(True)
    bpy.context.view_layer.objects.active = next(iter(made.values()))
    S.cycles.samples = 96; S.world = S.world or bpy.data.worlds.new('w'); S.world.light_settings.distance = .5
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    for o in made.values():
        me = o.data; n = len(me.loops); a, c = np.empty(n * 4, np.float32), np.empty(n * 4, np.float32)
        me.color_attributes['ao'].data.foreach_get('color', a); me.color_attributes['Color'].data.foreach_get('color', c)
        a, c = a.reshape(-1, 4), c.reshape(-1, 4); c[:, :3] *= .30 + .70 * np.clip(a[:, :1], 0, 1) ** .8
        me.color_attributes['Color'].data.foreach_set('color', c.ravel()); me.color_attributes.remove(me.color_attributes['ao'])
        me.color_attributes.active_color = me.color_attributes['Color']


def rings(a, b, r, m, k=4, th=.018):
    """Bellows around a joint, so the suit can bend."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.orthogonal().normalized(); v = d.cross(u)
    for i in range(k):
        c = a.lerp(b, i / (k - 1)); tube([c + (u * math.cos(t) + v * math.sin(t)) * r for t in np.linspace(0, math.tau, 24, endpoint=False)], th, m, cyclic=True, res=2)


def helmet(m, face=visor, ears=dark):
    ball((0, .01, 1.66), .285, m, seg=48)
    ball((0, .062, 1.665), .258, face, (1., 1., .84), seg=48)
    t = [(.235 * math.cos(a) * 1.02, .062 + .105, 1.665 + .20 * math.sin(a)) for a in np.linspace(0, math.tau, 40, endpoint=False)]
    tube([(x * .985, .168 - 0 * z, z) for x, _, z in t], .020, m, cyclic=True, res=3)
    for x in (-1, 1):
        rod((x * .26, .0, 1.66), (x * .31, .0, 1.66), .085, m, seg=24); rod((x * .308, .0, 1.66), (x * .318, .0, 1.66), .055, ears, seg=24)


def sheet(fn, nu, nv, mats, pick=lambda u, v: 0, th=.014, hem=0., inner=False):
    """Cloth on a grid: fn(u, v) places it, pick(u, v) embroiders it face by face. A hem gets finer rows.
    Cloth without thickness faces outward, or inward when it lines something."""
    rows = np.linspace(0, 1, nv + 1) if not hem else np.concatenate([np.linspace(0, 1 - hem, nv, endpoint=False), np.linspace(1 - hem, 1, 16)]); nv = len(rows) - 1
    v = [fn(i / nu, float(q)) for q in rows for i in range(nu + 1)]; w = nu + 1
    me = mesh('cloth', v, [(j * w + i, j * w + i + 1, j * w + w + i + 1, j * w + w + i) for j in range(nv) for i in range(nu)], True)
    o = obj('cloth', me); [me.materials.append(m) for m in mats]
    me.polygons.foreach_set('material_index', [pick((i + .5) / nu, float(rows[j] + rows[j + 1]) / 2) for j in range(nv) for i in range(nu)]); me.update()
    if th: mod(o, 'SOLIDIFY', thickness=th, offset=0)
    else:
        mid = sum((p.center for p in me.polygons), Vector()) / len(me.polygons)
        if (sum(p.normal.xy.dot((p.center - mid).xy) for p in me.polygons) < 0) != inner: me.flip_normals()
    return o


def visitor(name):
    """The traveller between both worlds: an ivory helmet, a hooded mantle and an embroidered coat,
    a saffron sash, wrapped legs, a brass astrolabe to steer by and a rug rolled up for the night.
    Clothes and hats are layers on the same joints; the page shows one set of them at a time."""
    P = lambda n_, c, k=PLAIN: paint(n_, c, k)
    under, coat, coat2, lining = P('under', (.052, .044, .060)), P('coat', (1, 1, 1), CLOTH), P('coat shade', (.62, .62, .62), CLOTH), P('lining', (.62, .13, .085))
    mantle, gold, sash, sash2 = P('mantle', (1, 1, 1), OVER), P('gold thread', (.66, .38, .105)), P('sash', (1, 1, 1), SASH), P('sash shade', (.69, .56, .71), SASH)
    pane = P('pane', (1, 1, 1), PANE)
    linen, hide, hide2, shirt = P('linen', (.56, .47, .36)), P('hide', (.165, .072, .034)), P('hide dark', (.070, .032, .020)), P('shirt', (.70, .62, .50))
    brass_, rug_r, rug_i = P('brass', (.80, .50, .17), VISOR), P('rug red', (.46, .050, .035)), P('rug ink', (.035, .060, .155))
    B = Body(name); B.layers = [('belt', 'pouch', 'coat', 'skirtL', 'skirtR', 'sleeveL', 'sleeveR'), ('haori', 'panelL', 'panelR', 'wideL', 'wideR'), ('hoodie', 'bulkL', 'bulkR', 'cuffL', 'cuffR'), ('gear',), ('fez',), ('straw',), ('headset',)]; lerp = lambda z, zs, vs: float(np.interp(z, zs, vs)); turn_ = math.radians

    def ringed(c, r, m, th=.008, flat=1., n_=40): return tube([(c[0] + r * math.cos(a), c[1] + r * flat * math.sin(a), c[2]) for a in np.linspace(0, math.tau, n_, endpoint=False)], th, m, cyclic=True, res=2)

    def border(u, v, across, deep):
        """A woven edge: two gold lines with a row of diamonds between them."""
        if v > 1 - deep * .16 or 1 - deep < v < 1 - deep * .86: return 1
        if v > 1 - deep: q = abs((u * across) % 1 - .5) + abs((1 - v) / deep - .5) * 1.28; return int(.30 < q < .42 or q < .13)
        return 0

    def waves(u, v, across, from_, high):
        """Water along a hem: a crest, a gold line under it, the second cloth below."""
        edge = from_ + high * abs(math.sin(u * across * math.pi)) ** .8; return 2 if v > edge + .055 else 1 if v > edge else 0

    with B.at('hips', (0, 0, .93)):
        lathe([(.001, .80), (.125, .82), (.172, .88), (.176, .95), (.160, 1.02), (.001, 1.02)], under, seg=32, scale=(1, .80, 1))
    with B.at('belt', (0, 0, .93), 'hips'):
        # the sash, wound four times, a cord around it and its ends at the hip
        lathe([(.168, .952)] + [(.181 + .0055 * math.sin(q * math.pi * 8) ** 2 - .006 * q, .955 + .122 * q) for q in np.linspace(0, 1, 33)] + [(.165, 1.080)], sash, seg=48, scale=(1, .80, 1))
        ringed((0, 0, 1.012), .1885, gold, .0072, .80); ball((.088, .134, 1.012), .030, sash, (1.15, .62, .95), seg=20); ball((.088, .152, 1.012), .0125, brass_, seg=14)
        for k, (dx, long) in enumerate(((-.012, .30), (.030, .235))):
            sheet(lambda u, v, dx=dx, long=long, k=k: (.088 + dx + (u - .5) * (.046 + .022 * v) + .012 * v * math.sin(v * 5 + k), .153 + .020 * math.sin(v * 2.6) + .006 * math.sin(u * 9) + k * .008, 1.004 - long * v), 6, 16, (sash, gold, sash2), lambda u, v: 1 if .86 < v < .92 else 2 if v > .92 else 0, .008)
    with B.at('pouch', (0, 0, .93), 'hips'):
        box((.182, -.035, .905), (.060, .105, .120), hide, .022); box((.190, -.035, .940), (.062, .112, .056), hide2, .018); ball((.223, -.035, .918), .010, brass_, seg=12)
    for x, s in ((-1, 'L'), (1, 'R')):  # the skirts of the coat, split at the back, moved by every step
        with B.at('tail' + s, (x * .09, -.12, 1.0), 'hips'): pass
        with B.at('skirt' + s, (x * .09, -.12, 1.0), 'tail' + s):
            def skirt(u, v, x=x):
                a = turn_(-91 + 122 * u); r = .174 + .135 * v ** .9; r *= 1 + (.022 + .060 * v) * math.sin(u * 22 + .6) * min(1, v * 4) + .012 * math.sin(u * 51) * v
                return (x * r * math.cos(a) + x * .004, (.80 + .06 * v) * r * math.sin(a) - .012 * v, 1.035 - (.545 + .045 * math.cos(u * 2.4)) * v)
            def stitch(u, v): return 1 if u < .022 or u > .975 else border(u, v, 10, .145)
            sheet(skirt, 110, 14, (coat, gold), stitch, 0, .145)
            sheet(lambda u, v: tuple(c * q for c, q in zip(skirt(u, v * .97), (.975, .975, 1))), 22, 10, (lining,), th=0, inner=True)
        with B.at('panel' + s, (x * .09, -.12, 1.0), 'tail' + s):  # the same for the haori: straight, with waves along the hem
            def panel(u, v, x=x):
                a = turn_(-91 + 146 * u); r = (.204 + .060 * v) * (1 + .030 * math.sin(u * 19 + .4) * v + .008 * math.sin(u * 47) * v)
                return (x * r * math.cos(a) + x * .003, .84 * r * math.sin(a) - .010 * v, 1.035 - .40 * v)
            sheet(panel, 120, 46, (coat, gold, mantle), lambda u, v: 2 if u > .972 else waves(u, v, 5, .60, .24), .012)
            sheet(lambda u, v: tuple(c * q for c, q in zip(panel(u, v * .97), (.97, .97, 1))), 22, 10, (lining,), th=0, inner=True)
    zs, rs, flat = (1.02, 1.08, 1.17, 1.27, 1.36, 1.42, 1.455), (.168, .172, .190, .206, .196, .150, .098), .79
    with B.at('torso', (0, 0, 1.02), 'hips'):
        lathe([(.001, 1.0)] + [(r * .93, z) for z, r in zip(zs, rs)], under, seg=36, scale=(1, flat, 1))
        lathe([(.088, 1.43), (.104, 1.45), (.102, 1.482), (.086, 1.492)], trim_, seg=36)
    with B.at('coat', (0, 0, 1.02), 'torso'):
        def bodice(u, v):
            z = 1.03 + .43 * v; a = turn_(-270 + 360 * u); r = lerp(z, zs, rs) * (1 + .010 * math.sin(a * 13) * (1 - v)); return (r * math.cos(a), flat * r * math.sin(a), z)
        def wrapped(u, v):
            x_, y_, z = bodice(u, v); return int(y_ > 0 and abs(x_) < (z - 1.125) * .30)
        sheet(bodice, 88, 32, (coat, shirt), wrapped, .012)
        for x in (-1, 1):  # two collars crossing, one over the other
            p = []
            for q in np.linspace(0, 1, 16):
                z = 1.085 + .37 * q; w_ = max(-.040, (z - 1.125) * .30) * x if x > 0 else -max(0, (z - 1.125) * .30); r = lerp(z, zs, rs); p.append((w_, flat * math.sqrt(max(0, r * r - w_ * w_)) + .010 + .004 * (x > 0), z))
            for d, m, t_ in ((0, gold, .0085), (.017, coat, .0115), (.034, gold, .0060)): tube([(a + d * x, b - abs(d) * .12, c) for a, b, c in p], t_, m, res=2)
        # a mantle over the shoulders, longest in the middle of the back
        cz, cr = (0, .12, .30, .50, .75, 1), (.108, .190, .262, .300, .318, .330)
        def cape(u, v):
            q = u * 2 - 1; a = turn_(-90 + 112 * q); low = 1.300 - .245 * max(0, math.cos(q * math.pi / 2)) ** 1.15; r = lerp(v, cz, cr) * (1 + .034 * v * math.sin(q * 17) + .012 * v * math.sin(q * 41)); return (r * math.cos(a), r * math.sin(a) * (.80 - .10 * v) - .012, 1.470 - .020 * v - (1.450 - low) * v ** 1.25)
        sheet(cape, 160, 18, (mantle, gold), lambda u, v: 1 if u < .012 or u > .988 else border(u, v, 16, .22), 0, .22)
        sheet(lambda u, v: tuple(c * q for c, q in zip(cape(u, v * .96), (.975, .96, 1))), 24, 8, (lining,), th=0, inner=True)
        # the hood lies folded on the back, its tassel on the astrolabe
        tube([(.118 * math.cos(a), .112 * math.sin(a) - .010, 1.462 - .022 * math.sin(a) + .004 * math.sin(a * 5)) for a in np.linspace(0, math.tau, 40, endpoint=False)], .034, mantle, cyclic=True, res=4)
        o = lathe([(.001, -.170), (.022, -.150), (.060, -.098), (.094, -.035), (.108, .020), (.100, .060), (.062, .085), (.001, .090)], mantle, (0, -.172, 1.432), 60, warp=lambda r, z, a: r * (1 + .060 * math.sin(a * 5 + z * 26) + .03 * math.sin(a * 11 - z * 40))); o.scale = (1.34, .68, 1.10); o.rotation_euler = (-.20, 0, 0)
        tube([(0, -.252, 1.275), (.003, -.262, 1.250)], .0040, gold, res=2); lathe([(.004, 0), (.0135, -.012), (.0110, -.020), (.0165, -.058), (.001, -.059)][::-1], gold, (.003, -.262, 1.254), 14)
        # the astrolabe: brass rings, a star pointer and a light at its heart
        c, up_ = Vector((0, -.2475, 1.142)), Matrix.Translation((0, -.2475, 1.142)) @ Matrix.Rotation(turn_(84), 4, 'X')
        before = set(bpy.data.objects)
        lathe([(.001, -.006), (.066, -.006), (.070, 0), (.066, .006), (.001, .006)], hide2, seg=44); ringed((0, 0, .007), .0645, brass_, .0062); ringed((0, 0, .008), .040, brass_, .0030)
        for k in range(24): a = k / 24 * math.tau; rod((.049 * math.cos(a), .049 * math.sin(a), .007), (.057 * math.cos(a), .057 * math.sin(a), .007), .0016, brass_, seg=5)
        for k in range(8): a = k / 8 * math.tau; rod((.013 * math.cos(a), .013 * math.sin(a), .009), ((.040 if k % 2 else .055) * math.cos(a), (.040 if k % 2 else .055) * math.sin(a), .009), .0042, brass_, .0008, 6)
        ball((0, 0, .008), .0145, led, (1, 1, .55), seg=18); rod((0, .066, 0), (0, .082, 0), .006, brass_, seg=10)
        bpy.context.view_layer.update()
        for o in set(bpy.data.objects) - before: o.matrix_world = up_ @ o.matrix_world
        # a clasp at the throat
        ball((0, .118, 1.432), .021, brass_, (1, .5, 1), seg=20); ball((0, .129, 1.432), .0115, led, (1, .6, 1), seg=14)
    with B.at('gear', (0, 0, 1.02), 'torso'):
        # the rolled rug and its two straps
        bands = ((.00, .040, rug_r), (.040, .047, gold), (.047, .062, rug_i), (.062, .069, gold), (.069, .150, rug_r), (.150, .157, linen), (.157, .188, rug_i), (.188, .195, linen), (.195, .232, rug_r))
        for x in (-1, 1):
            for a, b, m in bands: rod((x * a, -.262, 1.008), (x * b, -.262, 1.008), .0585 + .0016 * (m is gold), m, seg=30)
            tube([(x * .233, -.262 + .0062 * q * math.cos(q * 1.05), 1.008 + .0062 * q * math.sin(q * 1.05)) for q in np.linspace(.6, 8.6, 60)], .0030, linen, res=1)
            for k in range(13): a = k / 12 * math.pi * 1.2 + 1.2; rod((x * .231, -.262 + .057 * math.cos(a), 1.008 + .057 * math.sin(a)), (x * .250, -.262 + .060 * math.cos(a), 1.002 + .060 * math.sin(a)), .0030, linen, .0016, 5)
            tube([(x * .100, -.262 + .0635 * math.cos(a), 1.008 + .0635 * math.sin(a)) for a in np.linspace(0, math.tau, 30, endpoint=False)], .0075, hide, cyclic=True, res=2); tube([(x * .100, -.205, 1.035), (x * .104, -.165, 1.060), (x * .108, -.135, 1.070)], .0085, hide, res=2); ball((x * .100, -.3275, 1.016), .0105, brass_, (1, .6, 1.2), seg=12)
    def folded(m, big=1.):
        """A hood that lies on the back."""
        tube([(.118 * math.cos(a), .112 * math.sin(a) - .010, 1.462 - .022 * math.sin(a) + .004 * math.sin(a * 5)) for a in np.linspace(0, math.tau, 40, endpoint=False)], .034 * big, m, cyclic=True, res=4)
        o = lathe([(.001, -.170), (.022, -.150), (.060, -.098), (.094, -.035), (.108, .020), (.100, .060), (.062, .085), (.001, .090)], m, (0, -.172, 1.432), 60, warp=lambda r, z, a: r * (1 + .060 * math.sin(a * 5 + z * 26) + .03 * math.sin(a * 11 - z * 40))); o.scale = (1.34, .68, 1.10); o.rotation_euler = (-.20, 0, 0)
    with B.at('haori', (0, 0, 1.02), 'torso'):  # worn open over a crossed shirt
        sheet(bodice, 88, 32, (mantle, shirt), wrapped, .012)
        for x in (-1, 1): tube([(x * max(-.030, (z - 1.125) * .30), flat * math.sqrt(max(0, lerp(z, zs, rs) ** 2 - ((z - 1.125) * .30) ** 2)) + .011 + .004 * (x > 0), z) for z in np.linspace(1.085, 1.455, 16)], .0105, shirt, res=2)
        jr = lambda v: lerp(v, (0, .08, .20, .42, .75, 1), (.104, .168, .212, .226, .220, .214))
        def jacket(u, v):
            q = u * 2 - 1; a = turn_(-90 + (150 - 10 * (1 - v)) * q); r = jr(v) * (1 + .010 * math.sin(q * 15) * v); return (r * math.cos(a), r * .84 * math.sin(a), 1.468 - .47 * v)
        sheet(jacket, 120, 30, (coat, mantle), lambda u, v: int(u < .040 or u > .960 or v < .05), .014)
        star_ = [(.052 * (.765 if k % 2 else 1) * math.cos(k / 16 * math.tau), .052 * (.765 if k % 2 else 1) * math.sin(k / 16 * math.tau)) for k in range(16)]
        for q, m, e in ((1, gold, .0095), (.60, mantle, .0115)): obj('crest', mesh('crest', [(0, -.84 * .226 - e, 1.285)] + [(x_ * q, -.84 * math.sqrt(.226 ** 2 - (x_ * q) ** 2) - e, 1.285 + z_ * q) for x_, z_ in star_], [(0, 1 + k, 1 + (k + 1) % 16) for k in range(16)]), m)
    with B.at('hoodie', (0, 0, 1.02), 'torso'):
        hz, hr = (.925, .960, 1.05, 1.20, 1.31, 1.38, 1.43, 1.462), (.206, .222, .230, .232, .226, .190, .140, .100)
        hs = lambda x_, z: .86 * math.sqrt(max(0, lerp(z, hz, hr) ** 2 - x_ * x_))
        lathe([(.170, .918)] + [(lerp(z, hz, hr), z) for z in np.linspace(.925, 1.462, 44)], coat, seg=96, scale=(1, .86, 1), warp=lambda r, z, a: r * (1 + .012 * math.sin(a * 7 + z * 34) * (z < 1.12) + .007 * math.sin(a * 12 - z * 22)))
        lathe([(.168, .872), (.197, .874), (.203, .880), (.203, .920), (.196, .930)], mantle, seg=120, scale=(1, .87, 1), warp=lambda r, z, a: r * (1 + .008 * math.sin(a * 60)))
        def pocket(u, v): x_ = (u * 2 - 1) * lerp(v, (0, .45, 1), (.078, .118, .120)); z = 1.120 - .155 * v; return (x_, hs(x_, z) + .010 + .006 * math.sin(v * math.pi), z)
        sheet(pocket, 30, 14, (coat, coat2), lambda u, v: int(u < .05 or u > .95 or v < .09), .012)
        folded(coat, 1.16)
        for x in (-1, 1):
            p = [(x * (.048 + .010 * q), hs(.05, 1.405 - .19 * q) + .012 + .014 * (1 - q) ** 2, 1.405 - .19 * q) for q in np.linspace(0, 1, 9)]; tube(p, .0055, sash, res=2); rod(p[-1], (p[-1][0], p[-1][1], p[-1][2] - .028), .0068, gold, seg=10)
            # two crossed zeros, the way his name ends
            p = [(x * .058 + .036 * math.copysign(abs(math.cos(a)) ** .62, math.cos(a)), 1.205 + .062 * math.copysign(abs(math.sin(a)) ** .62, math.sin(a))) for a in np.linspace(0, math.tau, 40, endpoint=False)]
            for q in (p, [(x * .058 + .022 * k, 1.205 + .040 * k) for k in (-1, -.5, 0, .5, 1)]): tube([(a, -hs(a, z) - .003, z) for a, z in q], .0085, sash, cyclic=q is p, res=2)
    with B.at('head', (0, 0, 1.47), 'torso'):
        # one smooth egg, one wide pane, brass where a hand would touch it
        egg = [(max(1e-4, .168 * math.sin(a) * (1 + .10 * math.cos(a))), 1.655 - .192 * math.cos(a)) for a in np.linspace(0, math.pi, 34)]; lathe(egg, trim_, (0, -.008, 0), 56, scale=(1, 1.10, 1))
        pane_ = [(max(1e-4, .163 * math.sin(a) * (1 + .06 * math.cos(a))), 1.648 - .150 * math.cos(a)) for a in np.linspace(0, math.pi, 28)]; lathe(pane_, pane, (0, .034, 0), 56, scale=(.965, 1.04, 1))
        out = lambda x, z: .034 + .1695 * math.sqrt(max(0, 1 - (x / .1573) ** 2 * .93 - (z / .150) ** 2))
        for k, m, t_ in ((1., hide2, .0125), (1.075, brass_, .0048)): tube([(.1535 * k * math.cos(a), out(.1535 * math.cos(a), .124 * math.sin(a)) + .003 - .020 * (k - 1) * 10, 1.648 + .124 * k * math.sin(a)) for a in np.linspace(0, math.tau, 52, endpoint=False)], t_, m, cyclic=True, res=2)
        shell_ = lambda a, up__: ((.1695 * math.sin(up__) * (1 + .10 * math.cos(up__))) * math.cos(a), -.008 + 1.10 * (.1695 * math.sin(up__) * (1 + .10 * math.cos(up__))) * math.sin(a), 1.655 - .1935 * math.cos(up__))
        # a guard around the back of the head, riveted on, and an eight-pointed star inlaid above it
        sheet(lambda u, v: shell_(turn_(-90 + 78 * (u * 2 - 1)), turn_(58 + 30 * v * (1 - .45 * abs(u * 2 - 1) ** 3))), 40, 8, (hide, brass_), lambda u, v: int(v > .86), .012)
        for k in (-1, -.5, 0, .5, 1): ball(shell_(turn_(-90 + 66 * k), turn_(69)), .0062, brass_, seg=10)
        pole = lambda k, r: shell_(turn_(-90) + r * math.cos(k / 16 * math.tau) * 6.2, turn_(120) + r * math.sin(k / 16 * math.tau) * 5.2)
        for r, m, e in ((.050, brass_, .0030), (.029, hide2, .0046)): pts = [pole(k, r * (.765 if k % 2 else 1)) for k in range(16)]; mid = Vector(pole(0, 0)); out_ = (mid - Vector((0, -.008, 1.655))).normalized() * e; obj('star', mesh('star', [mid + out_] + [Vector(q) + out_ for q in pts], [(0, 1 + k, 1 + (k + 1) % 16) for k in range(16)]), m)
        for x in (-1, 1): rod((x * .146, -.012, 1.655), (x * .180, -.012, 1.655), .050, trim_, .046, 32); rod((x * .179, -.012, 1.655), (x * .187, -.012, 1.655), .036, brass_, .033, 28); rod((x * .186, -.012, 1.655), (x * .190, -.012, 1.655), .020, hide2, seg=20)
    with B.at('fez', (0, 0, 1.47), 'head'):
        felt = P('felt', (.46, .022, .018)); lathe([(.118, 1.772), (.132, 1.768), (.135, 1.776), (.131, 1.80), (.104, 1.948), (.098, 1.957), (.001, 1.960)], felt, (0, -.012, 0), 48, rot=(0, 0, 0)); ringed((0, -.012, 1.786), .1345, gold, .0042)
        tube([(0, -.012, 1.964), (.045, -.025, 1.972), (.092, -.042, 1.945), (.118, -.052, 1.885)], .0048, under); rod((.118, -.052, 1.895), (.120, -.054, 1.815), .009, under, .020, 16); ball((0, -.012, 1.963), .010, gold, seg=12)
    with B.at('straw', (0, 0, 1.47), 'head'):
        reed, reed2 = P('reed', (.52, .35, .15)), P('reed shade', (.30, .18, .07)); cone = ((.365, 1.742), (.368, 1.752), (.30, 1.792), (.205, 1.852), (.110, 1.905), (.030, 1.936), (.001, 1.938))
        lathe([(.130, 1.790), (.30, 1.772)] + list(cone), reed, (0, -.010, 0), 72, warp=lambda r, z, a: r * (1 + .005 * math.sin(a * 36)))
        for q in np.linspace(.045, .350, 10): ringed((0, -.010, lerp(q, [c[0] for c in cone[:0:-1]], [c[1] for c in cone[:0:-1]]) - .0004), q, reed2, .0022)
        for x in (-1, 1): tube([(x * .205, .0, 1.782), (x * .196, .030, 1.69), (x * .150, .070, 1.545), (x * .050, .105, 1.478), (0, .110, 1.470)], .0050, sash, res=2)
    with B.at('headset', (0, 0, 1.47), 'head'):
        shell2 = P('headset', (.030, .028, .040)); tube([(.196 * math.cos(a), -.012, 1.662 + .214 * math.sin(a)) for a in np.linspace(.18, math.pi - .18, 30)], .0135, shell2, res=3); tube([(.181 * math.cos(a), -.012, 1.662 + .200 * math.sin(a)) for a in np.linspace(.75, math.pi - .75, 20)], .0150, sash, res=3)
        for x in (-1, 1): rod((x * .160, -.012, 1.655), (x * .212, -.012, 1.655), .074, shell2, .066, 36); rod((x * .210, -.012, 1.655), (x * .218, -.012, 1.655), .052, sash, seg=32); tube([(x * .213, -.012 + .060 * math.cos(a), 1.655 + .060 * math.sin(a)) for a in np.linspace(0, math.tau, 36, endpoint=False)], .0042, led, cyclic=True, res=2)
        tube([(-.205, .030, 1.610), (-.196, .120, 1.560), (-.120, .205, 1.540), (-.070, .228, 1.545)], .0060, shell2, res=2); ball((-.062, .230, 1.546), .0155, shell2, (1.3, 1, 1), seg=16)
    for x, s in ((-1, 'L'), (1, 'R')):
        sh, el, ha = (x * .222, 0, 1.365), (x * .262, -.008, 1.105), (x * .282, .015, .865)
        axis = lambda z: (x * lerp(z, (1.105, 1.365), (.262, .222)), -.004)
        with B.at('arm' + s, sh, 'torso'):
            capsule((x * .216, 0, 1.340), el, .052, under, .048)
        with B.at('sleeve' + s, sh, 'arm' + s):
            def sleeve(u, v, x=x):
                a = u * math.tau; z = 1.415 - .285 * v; cx, cy = axis(z); r = lerp(v, (0, .10, .28, .70, 1), (.030, .062, .077, .084, .098)) * (1 + .030 * v * math.sin(a * 6 + v * 5) + .020 * math.sin(v * 24) * (v > .3)); return (cx + r * math.cos(a), cy + r * math.sin(a), z)
            sheet(sleeve, 72, 10, (coat, gold), lambda u, v: border(u, v, 8, .24), 0, .24)
        with B.at('wide' + s, sh, 'arm' + s):
            def square(u, v, x=x):
                a = u * math.tau; z = 1.424 - .374 * v; cx, cy = axis(z); cx -= x * .030 * max(0, 1 - v / .25); r = lerp(v, (0, .03, .08, .25, .65, 1), (.002, .040, .064, .088, .112, .126)); c, d = math.cos(a), math.sin(a); k = 1 + .10 * v * abs(c * d) * 2; return (cx + x * .014 * v + r * .84 * c * k, cy - .006 * v + r * 1.06 * d * k, z - .012 * v * math.sin(a * 3))
            sheet(square, 96, 40, (coat, gold, mantle), lambda u, v: waves(u, v, 6, .60, .22), .010); sheet(lambda u, v: tuple(c_ + (q - c_) * k for c_, q, k in zip((axis(square(u, v)[2])[0] + x * .014 * v, 0, 0), square(u, .12 + v * .86), (.965, .965, 1))), 30, 8, (lining,), th=0, inner=True)
        with B.at('bulk' + s, sh, 'arm' + s):
            def puffed(u, v, x=x):
                a = u * math.tau; z = 1.422 - .347 * v; cx, cy = axis(z); cx -= x * .034 * max(0, 1 - v / .25); r = lerp(v, (0, .03, .08, .16, .30, .55, .88, 1), (.002, .040, .064, .080, .087, .086, .083, .070)) * (1 + .022 * math.sin(v * 21 + math.sin(a) * 2) * (v > .45)); return (cx + r * math.cos(a), cy + r * math.sin(a), z)
            sheet(puffed, 48, 34, (coat,), th=0)
        with B.at('fore' + s, el, 'arm' + s):
            capsule(el, ha, .047, under, .040)
            for q in range(5): ringed((x * lerp(1.06 - q * .020, (.865, 1.105), (.282, .262)), .002 + q * .002, 1.062 - q * .021), .0475 - q * .0005, linen, .0118, n_=24)
            lathe([(.044, 0), (.052, .012), (.0585, .085), (.0545, .112), (.048, .116)], hide, (x * .2790, .011, .868), 26, rot=(0, -x * .08, 0)); o = ball((x * .2985, .012, .925), .052, trim_, (.42, .78, 1.12), seg=24); o.rotation_euler = (0, -x * .08, 0)
            for z in (.885, .968): ringed((x * lerp(z, (.865, 1.105), (.282, .262)), .012, z), .0565, brass_, .0042, n_=26)
            ball((x * .284, .020, .828), .043, hide2, (.72, 1.0, 1.2), seg=20); capsule((x * .262, .050, .845), (x * .256, .064, .805), .0150, hide2)
            for q in range(4): capsule((x * .286, -.006 + q * .019, .797), (x * .282, .000 + q * .019, .748 + .006 * abs(q - 1.5)), .0120, hide2)
        with B.at('cuff' + s, el, 'fore' + s):
            fx = lambda z: (x * lerp(z, (.865, 1.105), (.282, .262)), lerp(z, (.865, 1.105), (.015, -.008)))
            def lower(u, v, x=x): a = u * math.tau; z = 1.150 - .245 * v; r = lerp(v, (0, .12, .40, .80, 1), (.058, .076, .080, .082, .066)) * (1 + .030 * math.sin(v * 26 + math.sin(a + 1) * 2) * (v > .3)); return (fx(z)[0] + r * math.cos(a), fx(z)[1] + r * math.sin(a), z)
            sheet(lower, 48, 34, (coat,), th=0); lathe([(.050, .868), (.0625, .870), (.0655, .876), (.0655, .906), (.058, .914)], mantle, (fx(.89)[0], fx(.89)[1], 0), 72, warp=lambda r, z, a: r * (1 + .012 * math.sin(a * 24)))
        hip, knee, foot = (x * .088, 0, .905), (x * .098, .012, .505), (x * .102, -.005, .095)
        with B.at('leg' + s, hip, 'hips'):
            # full trousers, gathered under the knee
            lathe([(.060, .455), (.084, .475), (.103, .520), (.110, .610), (.108, .730), (.098, .850), (.072, .925), (.001, .935)], under, (x * .096, .004, 0), 40, warp=lambda r, z, a: r * (1 + .045 * math.sin(a * 8 + z * 9) * min(1, (.93 - z) * 4)))
        with B.at('shin' + s, knee, 'leg' + s):
            ball((x * .098, .010, .500), .070, under, (1, 1, .9), seg=24); ringed((x * .0985, .004, .455), .0655, hide, .0095, n_=30)
            lathe([(.050, .165)] + [(.0515 + .0150 * math.sin(math.pi * min(1, q * 1.25) ** .8) + .0042 * abs(math.sin(q * math.pi * 8)), .170 + .275 * q) for q in np.linspace(0, 1, 49)] + [(.052, .450)], linen, (x * .1005, -.002, 0), 30)
            o = ball((x * .1005, .050, .345), .060, trim_, (.74, .40, 1.75), seg=26); ringed((x * .1005, .0, .345), .0715, hide, .0055, n_=30)
        with B.at('foot' + s, foot, 'shin' + s):
            lathe([(.066, .060), (.068, .110), (.0635, .165), (.067, .192), (.058, .196)], hide, (x * .102, -.012, 0), 28, scale=(1, 1.10, 1)); ringed((x * .102, -.013, .188), .0665, brass_, .0048, 1.08, 30)
            capsule((x * .102, -.040, .070), (x * .105, .118, .056), .060, hide, .050); o = ball((x * .1055, .138, .054), .052, trim_, (1.02, .92, .84), seg=24)
            box((x * .1035, .036, .016), (.122, .285, .034), hide2, .015); box((x * .1035, .036, .0365), (.125, .288, .008), linen, .003); ringed((x * .103, .030, .100), .058, hide2, .0065, 1., 26)
    return B


def fox(B):
    """A festival fox, carved to the shape of the helmet so that it sits on the face. Looks along +y;
    its origin is the middle of the head. The markings are laid on as ribbons, so their edges stay sharp."""
    white, red_, ink, gilt, leaf_, deep, ember = [paint('fox ' + n, c, k) for n, c, k in (('gofun', (.84, .79, .71), LACQUER), ('vermilion', (.58, .022, .014), LACQUER), ('lacquer', (.010, .007, .010), LACQUER), ('gold', (.86, .55, .19), VISOR), ('leaf', (.72, .40, .085), LACQUER), ('shade', (.30, .020, .014), PLAIN), ('ember', (1, .46, .10), GLOW))]
    zs = np.linspace(-.158, .132, 200); ws = np.interp(zs, (-.158, -.152, -.130, -.095, -.050, .000, .045, .080, .104, .122, .132), (.004, .032, .070, .106, .136, .152, .156, .146, .120, .074, .006)); ws = np.convolve(np.pad(ws, 12, mode='reflect', reflect_type='odd'), np.hanning(27)[1:-1] / np.hanning(27)[1:-1].sum(), 'valid')
    half = lambda z: max(.002, float(np.interp(z, zs, ws)))
    bell = lambda x, z, cx, cz, sx, sz: math.exp(-((x - cx) / sx) ** 2 - ((z - cz) / sz) ** 2)
    def face(x, z):
        """How far forward the wood stands at each place."""
        y = .2125 * math.sqrt(max(.02, 1 - (x / .188) ** 2 - (z / .215) ** 2)) + .006; ax = abs(x)
        y += .052 * bell(x, z, 0, -.060, .038, .034) + .030 * bell(x, z, 0, -.030, .020, .046) + .010 * bell(ax, z, .062, -.050, .030, .026)
        y += .011 * bell(ax, z, .070 + (z - .05) * .5, .052, .042, .013) - .012 * bell(ax, z, .062, .016, .030, .015) - .006 * bell(x, z, 0, -.104, .030, .008) + .007 * bell(x, z, 0, .085, .030, .035)
        return y
    on = lambda x, z, up=.0012: (x, face(x, z) + up + .0036, z)  # half the thickness of the wood
    def ribbon(points, wide_, m, up=.0014, n=22):
        """A brush stroke that begins and ends thin."""
        p = [Vector((float(np.interp(q, np.linspace(0, 1, len(points)), [a[0] for a in points])), float(np.interp(q, np.linspace(0, 1, len(points)), [a[1] for a in points])))) for q in np.linspace(0, 1, n * 2)]
        for _ in range(6): p = [p[0]] + [(p[k - 1] + p[k] * 2 + p[k + 1]) / 4 for k in range(1, len(p) - 1)] + [p[-1]]
        v = []
        for k, c in enumerate(p):
            d = (p[min(k + 1, len(p) - 1)] - p[max(k - 1, 0)]).normalized(); w = wide_ * math.sin(math.pi * min(.97, .03 + k / (len(p) - 1))) ** .55 * (1 - .45 * k / len(p)); side = Vector((-d.y, d.x)) * w; v += [on(*(c + side * t), up) for t in (-1, 0, 1)]
        obj('stroke', mesh('stroke', v, [(k * 3 + t, k * 3 + t + 1, k * 3 + t + 4, k * 3 + t + 3) for k in range(len(p) - 1) for t in (0, 1)], True), m)
    def patch(shape, m, up, n=44, rows=5):
        """A filled shape that follows the wood: shape(angle) gives a corner, (0, 0) its middle."""
        cx, cz, rim = shape; v = [on(cx, cz, up)]
        for r in range(1, rows + 1): v += [on(cx + (a - cx) * r / rows, cz + (b - cz) * r / rows, up) for a, b in rim]
        k = len(rim); obj('patch', mesh('patch', v, [(0, 1 + i, 1 + (i + 1) % k) for i in range(k)] + [(1 + r * k + i, 1 + r * k + (i + 1) % k, 1 + (r + 1) * k + (i + 1) % k, 1 + (r + 1) * k + i) for r in range(rows - 1) for i in range(k)], True), m)
    with B.at('mask', (0, 0, 0)):
        z_ = lambda v: -.158 + .290 * v
        sheet(lambda u, v: (lambda x, z: (x, face(x, z), z))((u * 2 - 1) * half(z_(v)), z_(v)), 72, 72, (white,), th=.007)
        edge = [(e * half(z), z) for e, zz in ((-1, -.013 - .145 * np.cos(np.linspace(0, math.pi, 60))), (1, -.013 + .145 * np.cos(np.linspace(0, math.pi, 60)))) for z in zz]
        tube([on(x, z, 0) for x, z in edge], .0046, gilt, cyclic=True, res=3)
        for e in (-1, 1):
            # an almond of black lacquer, a gold lid over it and an ember that looks back
            c, t = (e * .063, .014), .36
            def almond(a, b, k=1., c=c, e=e): return [(c[0] + e * (p * math.cos(t) - q * math.sin(t)) * k, c[1] + (p * math.sin(t) + q * math.cos(t)) * k) for p, q in ((a * math.cos(w), b * math.copysign(abs(math.sin(w)) ** 1.35, math.sin(w)) * (1 - .25 * math.cos(w))) for w in np.linspace(0, math.tau, 44, endpoint=False))]
            patch((*c, almond(.0450, .0205)), red_, .0012); patch((*c, almond(.0385, .0150)), ink, .0024); rim = almond(.0385, .0150); tube([on(a, b, .0026) for a, b in rim], .0014, gilt, cyclic=True, res=2)
            patch((c[0] - e * .002, c[1], [(c[0] - e * .002 + .0070 * math.cos(w), c[1] + .0098 * math.sin(w)) for w in np.linspace(0, math.tau, 24, endpoint=False)]), ember, .0034, rows=2); patch((c[0] - e * .002, c[1], [(c[0] - e * .002 + .0021 * math.cos(w), c[1] + .0080 * math.sin(w)) for w in np.linspace(0, math.tau, 18, endpoint=False)]), ink, .0042, rows=2)
            ribbon([(e * .020, -.006), (e * .030, -.004), (e * .046, -.004)], .0030, red_)  # the inner corner
            ribbon([(e * .034, .062), (e * .062, .074), (e * .092, .070)], .0062, ink)  # a brow
            for a, b, w in ((((.076, -.030), (.102, -.020), (.126, .004)), None, .0062), (((.070, -.050), (.094, -.044), (.114, -.026)), None, .0052), (((.062, -.068), (.080, -.066), (.094, -.054)), None, .0042)): ribbon([(e * p, q) for p, q in a], w, red_)
            ribbon([(0, -.082), (e * .014, -.089), (e * .030, -.086), (e * .046, -.074)], .0028, ink, .0034)  # the mouth
            # painted forehead: a flame on each side of the star
            ribbon([(e * .012, .050), (e * .022, .072), (e * .020, .098), (e * .034, .116)], .0060, red_); ribbon([(e * .046, .090), (e * .056, .100), (e * .062, .113)], .0042, red_)
            tube([on(e * half(.020) * .985, .020, .002), (e * .156, .075, .018)], .0052, red_, res=2)
        star = lambda r, up: patch((0, .078, [(r * (.765 if k % 2 else 1) * math.sin(k / 16 * math.tau), .078 + r * (.765 if k % 2 else 1) * math.cos(k / 16 * math.tau)) for k in range(16)]), leaf_ if up < .003 else red_, up, rows=3)
        star(.0190, .0022); star(.0105, .0032)
        ball((0, face(0, -.046) + .004, -.044), .0135, ink, (1.15, .72, .82), seg=24); ribbon([(0, -.058), (0, -.070), (0, -.082)], .0018, ink)
    with B.at('ears', (0, 0, 0), 'mask'):
        for e in (-1, 1):
            leaf = [(.044, -.012), (.0455, .006), (.041, .030), (.030, .058), (.015, .084), (.004, .100), (.0005, .103)]; at = (e * .088, .098, .098); turned = (-.06, e * .24, e * -.20)
            lathe(leaf, white, at, 36, rot=turned, scale=(1, .46, 1)); o = lathe([(r * .66, z * .80 + .004) for r, z in leaf], red_, at, 30, rot=turned, scale=(1, .46, 1)); o.location = Vector(at) + Vector((0, .0105, .002)); o = lathe([(r * .36, z * .62 + .004) for r, z in leaf], deep, at, 24, rot=turned, scale=(1, .46, 1)); o.location = Vector(at) + Vector((0, .0172, .002))
    with B.at('cord', (0, 0, 0), 'mask'):  # tied behind the helmet, seen only when worn
        loop_ = [(.1785 * math.cos(a), -.010 + .1930 * math.sin(a), .018 + .046 * max(0, -math.sin(a))) for a in np.linspace(math.radians(26), math.radians(-206), 48)]; tube([(x * (1.10 if abs(y + .010) < .07 else 1.), y, z) for x, y, z in loop_], .0056, red_, res=2)
        ball((0, -.207, .064), .0150, red_, (1.2, .8, .9), seg=16)
        for e in (-1, 1): tube([(0, -.210, .064), (e * .030, -.222, .084), (e * .056, -.216, .070), (e * .034, -.214, .052), (0, -.212, .062)], .0048, red_, res=2); tube([(0, -.212, .060), (e * .016, -.222, .010), (e * .026, -.226, -.055), (e * .020, -.224, -.105)], .0048, red_, res=2); ball((e * .020, -.224, -.112), .0085, gilt, (1, 1, 1.5), seg=12)


def things():
    """What the hidden places hide, one joint each, at the origin."""
    steel, black, gold, wrap, white, red_ = [paint(*a) for a in (('steel', (.62, .68, .76), VISOR), ('scabbard', (.016, .020, .045)), ('tsuba', (.50, .28, .07)), ('wrap', (.05, .30, .25)), ('gofun', (.82, .78, .72)), ('vermilion', (.56, .03, .02)))]
    inky, oak, oak2, strap, rope = [paint(*a) for a in (('ink', (.02, .015, .02)), ('box wood', (.22, .105, .045)), ('box wood 2', (.15, .068, .030)), ('strap', (.36, .07, .05)), ('rope', (.62, .52, .34)))]
    B = Body('things'); B.layers = [('blade',), ('sheath',), ('mask', 'ears', 'cord'), ('crate', 'lid'), ('half0', 'half1')]
    with B.at('blade', (0, 0, 0)):  # point down, edge forward: .75 of steel, a guard and a wrapped grip
        v, f = [], []
        for i in range(17): q = i / 16; y, z, w = .035 * q * q, -.76 + .76 * q, .0165 * min(1, q * 7 + .05); v += [(0, y + w, z), (.0035, y - w * .4, z), (0, y - w, z), (-.0035, y - w * .4, z)]
        for i in range(16): f += [(i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k) for k in range(4)]
        obj('steel', mesh('steel', v, f), steel); lathe([(.001, 0), (.048, 0), (.052, .006), (.048, .012), (.001, .012)], gold, (0, .035, 0), 28); capsule((0, .035, .02), (0, .030, .265), .0165, wrap, .0150)
        for q in range(7): z = .035 + q * .034; [rod((x * .017, .030, z), (-x * .017, .052, z + .022), .0035, inky, seg=6) for x in (-1, 1)]
        ball((0, .030, .272), .018, gold, (1, 1, .7), seg=16); tube([(0, .05, .20), (.02, .07, .16), (.028, .075, .09), (.022, .07, .03)], .0045, red_, res=2)
    with B.at('sheath', (0, 0, 0)): tube([(0, .035 * (1 + z / .76) ** 2, z) for z in np.linspace(-.78, -.012, 14)], .0195, black, res=3); rod((0, .034, -.03), (0, .035, -.008), .022, gold, seg=16); tube([(0, .03, -.16), (.03, .02, -.18), (.035, .0, -.24), (.02, -.01, -.30)], .005, red_, res=2)
    fox(B)
    with B.at('crate', (0, 0, 0)):  # a pedlar's box, just big enough for somebody small
        box((0, 0, .46), (.56, .46, .88), oak, .02); box((0, 0, .03), (.62, .52, .06), oak2, .012); box((0, 0, .925), (.64, .54, .06), oak2, .014); 
        for x in (-1, 1): box((x * .27, .0, .46), (.05, .50, .86), oak2, .01); tube([(x * .15, -.24, .80), (x * .16, -.33, .72), (x * .16, -.34, .45), (x * .15, -.24, .22)], .022, strap, res=2)
    with B.at('lid', (-.235, .24, .46), 'crate'):  # its door opens on the left
        box((0, .24, .46), (.47, .035, .80), oak, .01); [box((0, .262, z), (.47, .015, .035), oak2, .004) for z in (.14, .46, .78)]; tube([(.17, .27, .44), (.17, .30, .46), (.17, .27, .50)], .007, inky, res=2)
        for k in range(4): box((-.12 + k * .08, .262, .62), (.018, .012, .20), inky, .002)
    for s, name in ((-1, 'half0'), (1, 'half1')):  # the great stone, already knowing where it will break
        with B.at(name, (0, 0, 0)):
            bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
            for q in bm.verts: q.co *= 1 + .20 * noise.noise(q.co * 1.1 + Vector((3.1, 0, 0))) + .07 * noise.noise(q.co * 2.6) + .025 * noise.noise(q.co * 7.); q.co = Vector((q.co.x * 1.25, q.co.y * 1.0, max(-.62, q.co.z * 1.02)))
            cut = Vector((1, .0, .22)).normalized(); r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=cut, clear_inner=s > 0, clear_outer=s < 0)
            edge = [e for e in bm.edges if e.is_boundary]; new = bmesh.ops.holes_fill(bm, edges=edge, sides=0)['faces']; me = bpy.data.meshes.new('stone'); inner = {f.index for f in new}; bm.faces.ensure_lookup_table(); bm.faces.index_update(); inner = {f.index for f in new}; bm.to_mesh(me)
            me.materials.append(paint('stone', (.105, .110, .135))); me.materials.append(paint('stone heart', (.26, .27, .33)))
            for p in me.polygons: p.material_index = int(p.index in inner); p.use_smooth = p.index not in inner
            me.transform(Matrix.Translation((0, 0, .62))); o = obj('stone', me)
    return B


def organic(shapes, mats, pick, voxel=.0105, rounds=9):
    """Melts overlapping shapes into one skin, then colours it by place."""
    deps = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
    for o in shapes: me = bpy.data.meshes.new_from_object(o.evaluated_get(deps), depsgraph=deps); me.transform(o.evaluated_get(deps).matrix_world); bm.from_mesh(me)
    for o in shapes: bpy.data.objects.remove(o)
    me = bpy.data.meshes.new('skin'); bm.to_mesh(me); bm.free(); o = obj('skin', me); mod(o, 'REMESH', mode='VOXEL', voxel_size=voxel, use_smooth_shade=True); mod(o, 'SMOOTH', factor=.6, iterations=rounds)
    bpy.context.view_layer.update(); deps = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(deps), depsgraph=deps); bpy.data.objects.remove(o)
    me.materials.clear(); [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index', [pick(f.center) for f in me.polygons]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return obj('skin', me)


def cat(name, fur, dark_, pale, eye, striped):
    """Sits, watches whoever comes near and lets the tail do the talking."""
    fur, dark_, pale, eye, nose = [paint(f'{name} {i}', c, k) for i, (c, k) in enumerate(((fur, PLAIN), (dark_, PLAIN), (pale, PLAIN), (eye, VISOR), ((.50, .16, .14), PLAIN)))]; pit = paint('pupil', (.004, .004, .006)); B = Body(name)
    with B.at('body', (0, 0, 0)):
        shapes = [ball((0, -.075, .125), .118, fur, (.92, 1.12, 1.02)), capsule((0, -.05, .16), (0, .050, .285), .098, fur, .070), capsule((0, .045, .27), (0, .062, .345), .062, fur, .054)]
        for x in (-1, 1): shapes += [capsule((x * .038, .070, .24), (x * .040, .092, .030), .034, fur, .023), ball((x * .041, .112, .022), .029, fur, (.9, 1.35, .75)), ball((x * .082, -.035, .085), .075, fur, (.62, 1.1, 1.05)), ball((x * .098, .052, .022), .029, fur, (.85, 1.6, .75))]
        organic(shapes, (fur, dark_, pale), lambda c: 2 if (c.y > .085 and abs(c.x) < .043 and .17 < c.z < .33) or (c.z < .042 and c.y > .03) else 1 if striped and c.y < .075 and math.sin(c.z * 95 + c.y * 26 + 5 * abs(c.x)) > .72 and c.z > .07 else 0)
    with B.at('head', (0, .060, .345), 'body'):
        shapes = [ball((0, .082, .410), .078, fur, (1.06, .94, .92)), ball((0, .140, .388), .035, fur, (1.15, .8, .78))] + [ball((x * .034, .112, .390), .035, fur) for x in (-1, 1)]
        for x in (-1, 1): shapes.append(lathe([(.001, -.02), (.036, -.016), (.030, .022), (.015, .058), (.003, .074)], fur, (x * .046, .070, .468), 18, rot=(.08, x * .28, 0), scale=(1, .52, 1)))
        organic(shapes, (fur, dark_, pale), lambda c: 2 if (c.y > .128 and c.z < .402) or (c.y > .10 and c.z < .368) else 1 if striped and c.z > .425 and c.y < .135 and math.sin(abs(c.x) * 190) > .55 else 0, .0070, 5)
        for x in (-1, 1):
            ball((x * .034, .1445, .420), .0165, eye, (1, .50, .92), seg=20); ball((x * .0345, .1520, .420), .0085, pit, (.48, .4, 1.35), seg=14); lathe([(.001, -.01), (.022, -.008), (.016, .022), (.003, .046)], nose, (x * .046, .083, .476), 12, rot=(.08, x * .28, 0), scale=(.9, .34, 1))
            for q in (-1, 0, 1): rod((x * .022, .162, .392 + q * .004), (x * .098, .150, .394 + q * .016), .0011, pale, .0004, 4)
        ball((0, .1715, .402), .0075, nose, (1.2, .6, .8), seg=12)
    with B.at('lids', (0, .060, .345), 'head'):  # only seen when the eyes are closed
        for x in (-1, 1): ball((x * .034, .1445, .420), .0185, fur, (1, .52, .95), seg=20); tube([(x * .034 + .0155 * math.cos(a), .1535 - .003 * abs(math.cos(a)), .4185 + .0075 * math.sin(a)) for a in np.linspace(math.pi * 1.04, math.pi * 1.96, 9)], .0017, pit, res=1)
    p = [Vector(q) for q in ((.0, -.175, .045), (.030, -.245, .038), (.085, -.290, .046), (.140, -.295, .078), (.168, -.272, .125), (.165, -.245, .172))]
    for k in range(5):  # five links, each bending the next
        with B.at(f'tail{k}', p[k], f'tail{k - 1}' if k else 'body'): capsule(p[k], p[k + 1], .0235 - .0016 * k, dark_ if k == 4 or (striped and k % 2) else fur, .0220 - .0016 * k)
    # the same cat on its feet. It stands two metres aside here, so that the two do not shade each other
    o = 2.; stripe = lambda c: striped and math.sin(c.y * 88 + abs(c.z - .22) * 22) > .66 and c.z > .15; sock = lambda c: 2 if c.z < .045 else 1 if striped and math.sin(c.z * 120) > .80 else 0
    with B.at('stand', (o, 0, 0)):
        shapes = [capsule((o, -.135, .222), (o, .085, .222), .076, fur, .070), ball((o, -.135, .205), .084, fur, (.86, 1., 1.05)), ball((o, .085, .200), .076, fur, (.86, .95, 1.1)), capsule((o, .095, .235), (o, .150, .300), .060, fur, .052)]
        for x in (-1, 1): shapes += [ball((o + x * .046, -.135, .180), .056, fur, (.62, 1., 1.15)), ball((o + x * .044, .090, .180), .044, fur, (.7, .9, 1.2))]
        organic(shapes, (fur, dark_, pale), lambda c: 2 if c.y > .105 and c.z < .265 and abs(c.x - o) < .036 else 1 if stripe(c) else 0)
    for side, x in (('L', -1), ('R', 1)):
        for end, y, knee in (('F', .090, -.012), ('B', -.140, .022)):
            hip, bend, paw = (o + x * .044, y, .172), (o + x * .044, y + knee, .096), (o + x * .044, y + .004, .020)
            with B.at(f'leg{end}{side}', hip, 'stand'): organic([capsule(hip, bend, .034 if end == 'B' else .029, fur, .022)], (fur, dark_, pale), sock, .008, 4)
            with B.at(f'shin{end}{side}', bend, f'leg{end}{side}'): organic([capsule(bend, paw, .0215, fur, .0185), ball((paw[0], paw[1] + .014, .018), .0235, fur, (.95, 1.35, .78))], (fur, dark_, pale), sock, .0075, 4)
    p = [Vector((o, a, b)) for a, b in ((-.205, .240), (-.262, .268), (-.298, .318), (-.310, .376), (-.302, .432), (-.280, .478))]
    for k in range(5):
        with B.at(f'flag{k}', p[k], f'flag{k - 1}' if k else 'stand'): capsule(p[k], p[k + 1], .0235 - .0016 * k, dark_ if k == 4 or (striped and k % 2) else fur, .0220 - .0016 * k)
    return B


def lantern_small(x, y, z, gold):
    for a, b_ in (((.001, .12), (.045, .085)), ((.045, .085), (.075, .06))): lathe([a, b_], gold, (x, y, z), 8, smooth=False)
    for k in range(8): a = k / 8 * math.tau; rod((x + .07 * math.cos(a), y + .07 * math.sin(a), z - .085), (x + .07 * math.cos(a), y + .07 * math.sin(a), z + .06), .006, gold, seg=6)
    lathe([(.078, -.08), (.07, -.1), (.001, -.13)], gold, (x, y, z), 8, smooth=False); ball((x, y, z - .01), .052, led, (1, 1, 1.25), seg=16); rod((x, y, z + .11), (x, y, z + .20), .005, gold, seg=6)


def guide():
    """Indigo djellaba over a suit, a red tarbouche on the helmet. The hood lies folded on the back."""
    wool, stripe, felt, silk, gold, glove = [paint(*a) for a in (('wool', (.022, .075, .14)), ('stripe', (.60, .47, .30)), ('felt', (.46, .022, .018)), ('silk', (.02, .015, .015)), ('gold', (.50, .25, .06)), ('glove', (.06, .045, .045)))]
    B = Body('guide')
    fold = lambda r, z, a: r * (1 + (.085 * math.sin(a * 9 + z * 1.6) + .035 * math.sin(a * 17 + 1)) * max(0, 1 - z / 1.2) + .02 * math.sin(a * 5))
    prof = [(.44, .03), (.425, .12), (.40, .28), (.37, .46), (.345, .64), (.32, .82), (.30, .98), (.285, 1.12), (.27, 1.24), (.21, 1.37), (.17, 1.41)]
    with B.at('body', (0, 0, .03)):
        o = lathe(prof, wool, seg=144, warp=fold, scale=(1, .82, 1)); o.data.materials.append(stripe)
        for i, p in enumerate(o.data.polygons):
            if i % 144 % 12 == 0: p.material_index = 1
        tube([(.215 * math.cos(a), .20 * math.sin(a), 1.39 - .05 * math.sin(a)) for a in np.linspace(0, math.tau, 32, endpoint=False)], .045, wool, cyclic=True)
        ball((0, -.22, 1.29), .17, wool, (1.1, .62, 1.0)); ball((0, -.27, 1.08), .12, wool, (.85, .55, 1.5)); tube([(0, .262, .2), (0, .262, .7), (0, .232, 1.15), (0, .19, 1.36)], .012, stripe)
        for x in (-1, 1): capsule((x * .13, .18, .04), (x * .13, .33, .035), .06, paint('babouche', (.62, .36, .05)), .045)
    with B.at('head', (0, 0, 1.42), 'body'):
        helmet(trim_); lathe([(.165, 1.862), (.172, 1.867), (.130, 2.085), (.122, 2.097), (.001, 2.10)], felt, seg=40).location.y = -.01
        tube([(0, -.01, 2.105), (.07, -.03, 2.112), (.14, -.05, 2.06), (.155, -.06, 1.94)], .007, silk); rod((.155, -.06, 1.96), (.157, -.062, 1.84), .012, silk, .026)
    for x, s in ((-1, 'L'), (1, 'R')):
        sh, el, ha = (x * .26, 0, 1.26), (x * .36, 0, 1.02), (x * .38, .02, .79)
        with B.at('arm' + s, sh, 'body'): ball(sh, .115, wool); capsule(sh, el, .105, wool, .118)
        with B.at('fore' + s, el, 'arm' + s):
            capsule(el, ha, .116, wool, .13); tube([(ha[0] + .132 * math.cos(a), .02 + .132 * math.sin(a), ha[2] - .085) for a in np.linspace(0, math.tau, 28, endpoint=False)], .013, stripe, cyclic=True, res=2)
            ball((x * .385, .02, .665), .072, glove, (.85, 1, 1.1))
            for q in range(3): capsule((x * .385 + (q - 1) * .038, .03, .63), (x * .385 + (q - 1) * .046, .03, .575), .02, glove)
            if x < 0: lantern_small(-.385, .03, .37, gold)
    return B


def trinket_body():
    from trinkets import trinkets
    B = Body('trinkets'); trinkets(B, paint, (PLAIN, VISOR, GLOW, LACQUER)); return B


def keeper():
    """Straw hat and a short indigo coat over the suit: the guide of the rain."""
    coat, pale, straw, glove, cyan = [paint(*a) for a in (('coat', (.020, .045, .115)), ('collar', (.66, .66, .62)), ('straw', (.50, .34, .15)), ('kglove', (.045, .045, .05)), ('kvisor', (.12, .62, .80), VISOR))]
    B = Body('keeper'); fold = lambda r, z, a: r * (1 + .05 * math.sin(a * 11 + z * 2) * max(0, 1 - z / 1.3))
    with B.at('body', (0, 0, .03)):
        for x in (-1, 1): capsule((x * .12, 0, .75), (x * .13, 0, .16), .125, suit, .105); capsule((x * .13, -.04, .08), (x * .13, .14, .07), .088, glove); rings((x * .13, 0, .40), (x * .13, 0, .48), .116, seam, 3, .013)
        lathe([(.385, .52), (.37, .66), (.34, .82), (.305, .98), (.285, 1.12), (.27, 1.23), (.21, 1.37), (.17, 1.41)], coat, seg=132, warp=fold, scale=(1, .82, 1))
        for x in (-1, 1): tube([(x * .05, .312, .54), (x * .045, .262, .95), (x * .06, .225, 1.22), (x * .13, .13, 1.39)], .022, pale)
        rod((0, 0, .93), (0, 0, 1.0), .316, pale, seg=40).scale = (1, .84, 1)
    with B.at('head', (0, 0, 1.42), 'body'):
        helmet(trim_, cyan)
        lathe([(.70, 1.685), (.705, 1.70), (.60, 1.765), (.42, 1.875), (.20, 2.02), (.05, 2.095), (.001, 2.10)], straw, seg=64, warp=lambda r, z, a: r * (1 + .006 * math.sin(a * 32)))
        for q in (.64, .53, .42, .31, .20, .10): z = float(np.interp(q, (.05, .20, .42, .60, .705), (2.095, 2.02, 1.875, 1.765, 1.70))) - .016; tube([(q * math.cos(a), q * math.sin(a), z + .022) for a in np.linspace(0, math.tau, 48, endpoint=False)], .007, paint('weave', (.30, .19, .08)), cyclic=True, res=1)
    for x, s in ((-1, 'L'), (1, 'R')):
        sh, el, ha = (x * .26, 0, 1.26), (x * .36, 0, 1.02), (x * .38, .02, .80)
        with B.at('arm' + s, sh, 'body'): ball(sh, .112, coat); capsule(sh, el, .102, coat, .115)
        with B.at('fore' + s, el, 'arm' + s):
            capsule(el, ha, .112, coat, .125); tube([(ha[0] + .127 * math.cos(a), .02 + .127 * math.sin(a), ha[2] - .08) for a in np.linspace(0, math.tau, 28, endpoint=False)], .013, pale, cyclic=True, res=2)
            ball((x * .385, .02, .675), .072, glove, (.85, 1, 1.1))
            for q in range(3): capsule((x * .385 + (q - 1) * .038, .03, .64), (x * .385 + (q - 1) * .046, .03, .585), .02, glove)
    return B


MAKERS = (lambda: visitor('visitor'), guide, keeper, things, lambda: cat('cat-anas', (.030, .026, .034), (.018, .016, .022), (.70, .64, .56), (.72, .58, .08), False), lambda: cat('cat-muzvn00', (.62, .235, .060), (.36, .105, .026), (.80, .68, .52), (.36, .66, .14), True), trinket_body)
# `-- out trinkets` makes only the hidden things.
for i, make in ([(6, trinket_body)] if 'trinkets' in sys.argv else enumerate(MAKERS)):
    body = make(); root, made = body.finish(); layers = getattr(body, 'layers', []); solid = {j: o for j, o in made.items() if o.type == 'MESH'}
    base = {j: o for j, o in solid.items() if not any(j in g for g in layers)}; every = [o for o in bpy.data.objects if o.type == 'MESH']
    for group in [(), *layers]:  # nobody wears two coats, so none of them may darken another
        mine = {j: solid[j] for j in group} or base
        for o in every: o.hide_render = not (o in base.values() or o in mine.values())
        if mine: shade(mine)
    for o in every: o.hide_render = False
    spare = {} if i else {j: solid[j] for g in layers if not {'coat', 'gear'} & set(g) for j in g}  # what he did not put on is fetched when asked for
    if not LOOK:
      for name, parts in ((root.name, {j: o for j, o in made.items() if j not in spare}), ('wardrobe', spare)):
        if not parts: continue
        bpy.ops.object.select_all(action='DESELECT'); root.select_set(name == root.name)
        for o in parts.values():
            o.select_set(True)
            if parts is spare: o.parent = None; o.location = (0, 0, 0)  # each one hangs on a joint at its own origin
        bpy.ops.export_scene.gltf(filepath=str(OUT / f'{name}.glb'), export_format='GLB', use_selection=True, export_apply=True, export_vertex_color='NAME', export_vertex_color_name='Color', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=False, export_texcoords=False,
                                  export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=13, export_draco_color_quantization=8)
        print('Saved', name, (OUT / f'{name}.glb').stat().st_size // 1024, 'KB', sum(len(o.data.polygons) for o in parts.values() if o.type == 'MESH'), 'faces')
    if not i: worn, sets = made, layers
    root.location.x = (i - 1) * 1.5
    if i > 3: root.location.x = -3.4 - .6 * (i - 4)
    if i == 3:  # side by side, so one picture shows them all
        for j, o in made.items():
            if o.parent == root: o.location += Vector(dict(blade=(0, 0, 1.0), sheath=(.2, 0, 1.0), mask=(.5, 0, 1.4), crate=(.5, 0, 0), half0=(2.3, 0, 0), half1=(2.5, 0, 0))[j])
if LOOK:
    light('SUN', (0, 0, 0), 4, (1, .62, .36)).rotation_euler = Vector((.8, -.5, -.45)).to_track_quat('-Z', 'Y').to_euler()
    bg = S.world; bg.use_nodes = True; bg.node_tree.nodes['Background'].inputs[0].default_value = (.30, .16, .34, 1)
    for k, (a, b_, lens) in enumerate((((-2.8, 4.0, 1.5), (-1.5, 0, .95), 75), ((-.9, -4.0, 1.6), (-1.5, 0, .95), 75), ((-2.1, -1.9, 1.65), (-1.5, 0, 1.36), 75), ((-4.3, 2.0, .75), (-3.75, 0, .24), 75), ((-3.0, -1.7, .75), (-3.7, 0, .24), 75), ((-.6, 1.5, .7), (-1.7, 0, .24), 70))):
        camera(a, b_, lens); S.cycles.samples = 64; render(OUT / f'people-{k}.png')
    # the wardrobe: every set of clothes with a hat, the mask on the face of some
    mask = bpy.data.objects['mask']; mask.parent = worn['head']; mask.location = (0, 0, .185)
    for k, (clothes, hat, masked) in enumerate(((0, None, True), (1, 5, False), (2, 6, False), (1, 4, True), (2, None, True))):
        for g in sets:
            for j in g: worn[j].hide_render = g not in (sets[clothes], sets[hat or 0] if hat else None, sets[3] if k == 3 else None)
        for o in (mask, *mask.children): o.hide_render = not masked
        for side, (a, b_, lens) in enumerate((((-2.5, 4.2, 1.5), (-1.5, 0, .95), 75), ((-.7, -4.2, 1.6), (-1.5, 0, .95), 75), ((-1.75, 1.6, 1.72), (-1.5, 0, 1.62), 95))): camera(a, b_, lens); render(OUT / f'wear-{k}{side}.png')
