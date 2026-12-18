"""The Muzvn00 world for the browser: a flooded Japanese street at night, and a phone box in the rain.

Reads the approved v10 house and wordmark from the channel project; never writes to it.
blender --factory-startup -b -P muzvn00.py -- out_folder samples [groups|preview]
Blender y is the page's -z, so the visitor walks toward +y and looks that way.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from kit import *
from bake import *

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT, SPP, ONLY = Path(ARGS[0]), int(ARGS[1]), ARGS[2:]
S = setup(1600, 900, 64, exposure=.4)
BRAND = Path('C:/Users/anasm/Documents/Codex/Youtube/Muzvn00/Gameplay/MUZVN00-Intro/releases/v10_clear_zeros/blender/intro_clear_zeros.blend')
with bpy.data.libraries.load(str(BRAND), link=False) as (src, dst):
    dst.collections = ['JAPANESE_HOUSE', 'DOORS', 'TITLE_3D']
house, doors, title = dst.collections
S.frame_set(240)  # the approved hero frame: doors open
root = S.collection
for c in dst.collections: root.children.link(c)
bpy.context.view_layer.update()
for c in (house, doors):  # baked light cannot hold reflections, so wet gloss is added by the page
    for o in c.all_objects:
        for s in o.material_slots:
            if s.material and s.material.node_tree and (b := s.material.node_tree.nodes.get('Principled BSDF')) and not b.inputs['Metallic'].is_linked: b.inputs['Metallic'].default_value = 0

wood = mat('dark cedar', (.045, .022, .014), .5)
n, b, t = nodes(wood)
g = n('TexNoise', {'Vector': n('Mapping', {'Vector': n('TexCoord').outputs['Object'], 'Scale': (14, 14, 1.2)}).outputs[0], 'Scale': 3., 'Detail': 6.}).outputs[0]
bump(n, b, g, .5, .02)
iron = mat('iron', (.03, .032, .036), .4)
granite = mat('wet granite', (.085, .095, .11), .6)
n, b, t = nodes(granite)
bump(n, b, n('TexNoise', {'Scale': 7., 'Detail': 9., 'Roughness': .65}).outputs[0], .55, .04)
tile = mat('roof tile', (.040, .050, .066), .5)
def paper_lamp(name, core, rim, power):
    """Paper around a flame: bright where it burns, deeper toward the ends, thin ribs of bamboo."""
    m = mat(name, rim, .8); n, b, t = nodes(m); z = n.math('ABSOLUTE', n('SeparateXYZ', {0: n('TexCoord').outputs['UV']}).outputs[0])
    t.links.new(n.ramp(z, [(.0, core), (.4, core), (1., rim)], 'EASE'), b.inputs['Emission Color'])
    glow = n('RGBToBW', {0: n.ramp(z, [(.0, (1, 1, 1)), (1., (.26, .26, .26))], 'EASE')}).outputs[0]
    t.links.new(n.math('MULTIPLY', glow, n.math('ADD', n.math('MULTIPLY', n.math('SINE', n.math('MULTIPLY', z, 44.)), power * .14), power * .86)), b.inputs['Emission Strength'])
    return m


def upright(o, mid, half):
    """Writes how far each point is from the flame, -1 to 1, where paper_lamp reads it."""
    me = o.data; layer = me.uv_layers.new()
    for l in me.loops: layer.data[l.index].uv = ((me.vertices[l.vertex_index].co.z - mid) / half, 0)

amber = paper_lamp('lantern paper', (1, .50, .16), (1, .22, .04), 2.5)
red = paper_lamp('red paper', (1, .19, .055), (.80, .04, .012), 2.6)
pane = mat('paper window', (1, .6, .3), emit=(1, .46, .17), power=2.4)
n, b, t = nodes(pane)  # every room has its own lamp, and some have gone to bed
p = n('NewGeometry').outputs['Position']; q_ = n('SeparateXYZ', {0: p}).outputs
room = n('TexWhiteNoise', {'Vector': n('VectorMath', {0: n('VectorMath', {0: p, 1: (.55, .55, .36)}, operation='MULTIPLY').outputs[0]}, operation='FLOOR').outputs[0]}).outputs[0]
soft = n('TexNoise', {'Vector': p, 'Scale': .85, 'Detail': 1.}).outputs[0]
t.links.new(n.math('MULTIPLY', n.math('ADD', .45, n.math('MULTIPLY', n.math('GREATER_THAN', room, .22), .85)), n.math('ADD', n.math('MULTIPLY', soft, 1.6), .15)), b.inputs['Emission Strength'])
lacquer = mat('vermilion', (.42, .035, .015), .5)
flood = mat('flood', (.010, .020, .028), .5)


def keep(o, group): o['group'] = group; return o


def section(name, build):
    before = set(bpy.data.objects); build()
    for o in set(bpy.data.objects) - before:
        if 'group' not in o: o['group'] = name


def boulder(at, size, m=granite, sub=3, rough=.35):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    sd = R.random() * 50
    for q in bm.verts: q.co *= 1 + rough * noise.noise(q.co * 1.1 + Vector((sd, 0, 0))) + .08 * noise.noise(q.co * 3.5 + Vector((sd, 0, 0)))
    me = bpy.data.meshes.new('stone')
    bm.to_mesh(me)
    me.shade_smooth()
    return obj('stone', me, m, at, (0, 0, R.random() * 6), size)


def hip_roof(at, w, over, rise, m):
    """Square roof with lifted corners."""
    k = 24
    v, f = [], []
    for j in range(13):
        q = j / 12
        r = (w / 2 + over) * (1 - q) + w * .16 * q
        for i in range(4 * k):
            side, u = divmod(i, k)
            a = u / k * 2 - 1
            x, y = [(a, -1), (1, a), (-a, 1), (-1, -a)][side]
            v.append((x * r, y * r, rise * q ** 1.55 + .30 * over * (1 - q) ** 2 * abs(a) ** 3.2 + .018 * (i % 2) * (1 - q)))
    for j in range(12):
        for i in range(4 * k):
            q = (i + 1) % (4 * k)
            f.append((j * 4 * k + i, j * 4 * k + q, (j + 1) * 4 * k + q, (j + 1) * 4 * k + i))
    mod(obj('roof', mesh('roof', v, f), m, at), 'SOLIDIFY', thickness=.16, offset=1)


def pagoda(x, y, z, w, tiers):
    for k in range(tiers):
        s, hh = w * (1 - .105 * k), 2.1
        box((x, y, z + hh / 2), (s, s, hh), wood, .04)
        for a in range(4):
            r = Matrix.Rotation(a * math.pi / 2, 4, 'Z'); P = lambda u, v, q: Vector((x, y, q)) + r @ Vector((u, v, 0)); e = (0, 0, a * math.pi / 2)
            for sx in (-.28, 0, .28): box(P(sx * s, -s / 2 - .02, z + 1.05), (s * .20, .05, 1.05), pane, 0, e)
            for i in range(9): box(P((i / 8 - .5) * s, -s / 2 - .06, z + 1.05), (.045, .05, 1.2), wood, 0, e)
        box((x, y, z + .18), (s + .9, s + .9, .10), wood, .02)
        for i in range(8): rod((x + (i / 7 - .5) * (s + .8), y - s / 2 - .42, z + .2), (x + (i / 7 - .5) * (s + .8), y - s / 2 - .42, z + .62), .025, wood, seg=6)
        rod((x - s / 2 - .42, y - s / 2 - .42, z + .62), (x + s / 2 + .42, y - s / 2 - .42, z + .62), .03, wood, seg=6)
        hip_roof((x, y, z + hh - .1), s, 1.25, 1.05, tile)
        for sx in (-1, 1):
            for sy in (-1, 1): upright(ball((x + sx * (s / 2 + 1.1), y + sy * (s / 2 + 1.1), z + hh - .05), .13, amber, (1, 1, 1.4), seg=12), 0, .13)
        z += hh + .78
    rod((x, y, z), (x, y, z + 2.6), .06, iron)
    for q in range(6): rod((x, y, z + .5 + q * .28), (x, y, z + .56 + q * .28), .24 - .025 * q, iron)


def chochin(at, s=1., m=amber, power=40):
    x, y, z = at
    upright(lathe([(s * (.06 + .14 * math.sin(math.pi * q) ** .6 + .006 * math.sin(q * 60)), s * (-.24 + .48 * q)) for q in np.linspace(0, 1, 50)], m, at, 24), 0, .24 * s)
    for e in (-.25, .25): rod((x, y, z + s * (e - .02)), (x, y, z + s * (e + .02)), s * .10, iron)
    rod((x, y, z + s * .25), (x, y, z + s * .25 + .18), .006, iron, seg=6)
    if power: light('POINT', (x, y, z), power, (1, .42, .15) if m is amber else (1, .2, .09), .2 * s)


def toro(x, y, s=1.):
    """Stone lantern standing in the water."""
    at = (x, y, -.1)
    lathe([(a * s, c * s) for a, c in ((.001, 0), (.36, 0), (.36, .16), (.26, .24), (.13, .30), (.12, .95), (.15, 1.0), (.32, 1.10), (.33, 1.19), (.001, 1.19))], granite, at, 6, smooth=False)
    for k in range(6):
        a = (k + .5) / 6 * math.tau
        box((x + .21 * s * math.cos(a), y + .21 * s * math.sin(a), -.1 + 1.36 * s), (.07 * s, .07 * s, .36 * s), granite, .01, (0, 0, a))
    upright(lathe([(.14 * s, 1.21 * s), (.14 * s, 1.52 * s)], amber, at, 12), 1.33 * s, .22 * s)
    lathe([(a * s, c * s) for a, c in ((.001, 1.52), (.50, 1.52), (.53, 1.60), (.30, 1.76), (.11, 1.88), (.09, 1.95), (.12, 2.03), (.001, 2.16))], granite, at, 6, smooth=False)
    light('POINT', (x, y, 1.3 * s), 55, (1, .48, .18), .15)


def letters(text, x, y, size, yaw):
    """The village name as paper lanterns: letters lit from inside, standing in the water."""
    c = bpy.data.curves.new('letters', 'FONT')
    c.body, c.font = text, bpy.data.fonts.load(str(ROOT / 'public/fonts/manrope.ttf'), check_existing=True)
    c.size, c.extrude, c.bevel_depth, c.bevel_resolution = size, size * .10, size * .014, 1
    c.offset, c.resolution_u = size * .018, 8
    c.materials.append(mat('lit letters', (1, .74, .46), emit=(1, .52, .22), power=.8))
    o = bpy.data.objects.new('letters', c); root.objects.link(o)
    o.location, o.rotation_euler = (x, y, -.04 + (.215 * size if set('gjpqy') & set(text) else 0)), (math.pi / 2, 0, yaw)


SCREENS = [('stray', (6.6, 11.6, 2.5), 5.0, -.20), ('limbo', (-7.6, 14.2, 2.3), 4.2, .42)]


def screen(name, at, w, yaw):
    """The frame is baked. The picture itself is drawn live by the page."""
    h = w * 9 / 16; turn_ = Matrix.Rotation(yaw, 4, 'Z')
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); n = N(m.node_tree)
    tx = n('TexImage', {'Vector': n('TexCoord').outputs['UV']}, image=bpy.data.images.load(str(ROOT / f'public/images/{name}.jpg')))
    n('OutputMaterial', {0: n('Emission', {'Color': tx.outputs[0], 'Strength': 2.4}).outputs[0]})
    me = mesh(name, [(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for d, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))): d.uv = c
    keep(obj(name, me, m, at, (0, 0, yaw)), 'live')
    V = lambda x, y, z: Vector(at) + turn_ @ Vector((x, y, z))
    box(V(0, .10, 0), (w + .24, .16, h + .24), iron, .03, (0, 0, yaw))
    for sx in (-1, 1):
        rod(V(sx * w * .36, .12, -at[2] - .2), V(sx * w * .36, .12, -h / 2), .08, wood)
        chochin(V(sx * (w / 2 + .42), -.02, h / 2 - .22), 1.1, red, 30)
    box(V(0, .12, h / 2 + .20), (w + 1.5, .7, .10), tile, .02, (0, 0, yaw))


def gameplay():
    for at, yaw in (((8.6, 21.5, 0), -.16),):
        for c in (house, doors):
            o = bpy.data.objects.new(c.name, None); o.instance_type, o.instance_collection = 'COLLECTION', c
            root.objects.link(o); o.location, o.rotation_euler = at, (0, 0, yaw)
            for q in c.all_objects: q['group'] = 'street'
            root.children.unlink(c)  # only the placed copy is wanted
    turn_ = Matrix.Rotation(-.16, 4, 'Z')
    for x in np.linspace(-7.2, 7.2, 9):
        chochin(Vector((8.6, 21.5, 0)) + turn_ @ Vector((x, -2.55, 3.55)), 1.05, amber if int(round(x * 2)) % 3 else red, 75)
    # the film only ever saw the front, so the other sides are finished here
    P = lambda x, y, z: Vector((8.6, 21.5, 0)) + turn_ @ Vector((x, y, z)); e = (0, 0, -.16)
    inner = mat('lit room', (1, .6, .3), emit=(1, .42, .15), power=1.5)
    box(P(0, 2.40, 2.4), (4.4, .04, 3.1), inner, 0, e)
    for x in np.linspace(-2.1, 2.1, 9): box(P(x, 2.34, 2.4), (.06, .06, 3.1), wood, 0, e)
    for z in (.95, 1.75, 2.55, 3.35): box(P(0, 2.34, z), (4.4, .06, .05), wood, 0, e)
    for x in np.linspace(-9, 9, 9): box(P(x, 2.78, 2.45), (.22, .24, 4.7), wood, .02, e)
    for z in (.75, 1.55, 3.75, 4.6): box(P(0, 2.76, z), (18.2, .16, .16), wood, .015, e)
    for i, x in enumerate(np.linspace(-9, 9, 9)[:-1] + 1.125):
        if i in (1, 2, 5, 6): box(P(x, 2.70, 2.65), (1.95, .03, 2.1), pane, 0, e)
        for q in np.linspace(-.8, .8, 6): box(P(x + q, 2.76, 2.65), (.045, .05, 2.1), wood, 0, e)
        for z in (2.1, 2.65, 3.2): box(P(x, 2.76, z), (2, .05, .04), wood, 0, e)
    for s in (-1, 1):
        box(P(s * 9.02, 1.3, 2.4), (.12, 2.9, 4.7), wood, .01, e); box(P(s * 9.12, 1.5, 2.65), (.04, 1.5, 1.9), pane, 0, e)
        for q in np.linspace(.8, 2.2, 5): box(P(s * 9.16, q, 2.65), (.05, .045, 1.9), wood, 0, e)
    for x in (-5.6, 0, 5.6): chochin(P(x, 3.35, 3.5), 1.0, [amber, red][int(x == 0)], 60)
    top = box(P(0, 2.2, 5.0), (18.6, 3.0, .16), tile, .03, e); top.rotation_euler = (-.16, 0, -.16)
    light('AREA', (7.4, 14.6, 4.4), 520, (1, .58, .30), 9).rotation_euler = Vector((.15, .95, -.22)).to_track_quat('-Z', 'Y').to_euler()
    for s in SCREENS: screen(*s)
    for x, y, s in ((-10.4, 11.4, 1), (10.6, 8.6, .95), (-6.4, 20.5, 1.1), (-4.6, -10, 1.), (5.2, -11.5, .95), (19.5, 18, 1.)): toro(x, y, s)
    letters('Gameplay', -6.2, 9.6, 1.25, .14)
    for _ in range(26):
        x, y, s = R.choice((-1, 1)) * R.uniform(3.6, 12), R.uniform(-4, 30), R.choice((.14, .25, .45)) * R.uniform(.7, 1.3)
        if math.hypot(x - 7, y - 11) > 4 and math.hypot(x + 5, y - 10) > 4: boulder((x, y, -.05), (s, s * R.uniform(.7, 1.1), s * R.uniform(.4, .75)))


# ---------- the corner between the two villages, and what floats on the water ----------
own = random.Random(21)
BLOOM = (5.6, 34.0)


def placed(at, yaw, build):
    before = set(bpy.data.objects); build(); e = bpy.data.objects.new('place', None); root.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}:
        if not o.parent: o.parent = e
    e.location, e.rotation_euler = at, (0, 0, yaw)


def words(text, at, size, m, rot=(math.pi / 2, 0, 0), thick=.004, upright=False):
    """Signs, in the Japanese font that ships with Blender."""
    for k, part in enumerate(text if upright else [text]):
        c = bpy.data.curves.new('sign', 'FONT'); c.body, c.size, c.extrude, c.align_x, c.align_y = part, size, thick, 'CENTER', 'CENTER'; c.resolution_u = 3; c.materials.append(m)
        o = bpy.data.objects.new('sign', c); root.objects.link(o); o.location, o.rotation_euler = (at[0], at[1], at[2] - k * size * 1.08), rot


PAPER, INK = mat('sign white', (.86, .82, .74), emit=(1, .86, .66), power=.28), mat('sign ink', (.012, .010, .014), .7)


def yatai():
    """A ramen cart under its own small roof, three stools, steam added by the page."""
    cloth_, bowl = mat('yatai noren', (.36, .022, .018), .9), mat('bowl', (.55, .05, .03), .4); steel_ = mat('counter steel', (.34, .36, .38), .5)
    for x in (-1.25, 1.25):
        for y in (-.62, .62): box((x, y, 1.15), (.085, .085, 2.3), wood, .01)
    box((0, 0, .52), (2.5, 1.16, .80), wood, .02); [box((-1.05 + k * .30, -.592, .52), (.24, .02, .66), mat('yatai panel', (.10, .045, .024), .6), .005) for k in range(8)]
    box((0, -.74, .96), (2.95, .46, .06), mat('yatai counter', (.30, .135, .055), .45), .015); box((0, .12, .945), (2.4, .9, .05), steel_, .01)
    for x in (-1.28, 1.28): lathe([(.30, -.035), (.36, -.035), (.36, .035), (.30, .035), (.30, -.035)], wood, (x * 1.06, .25, .30), 28, rot=(0, math.pi / 2, 0)); [rod((x * 1.06, .25, .30), (x * 1.06, .25 + .33 * math.cos(a), .30 + .33 * math.sin(a)), .018, wood, seg=6) for a in np.linspace(0, math.tau, 8, endpoint=False)]
    for x in (-.55, .12): lathe([(.001, 0), (.24, 0), (.25, .05), (.25, .34), (.265, .35), (.24, .35), (.235, .26), (.001, .26)], steel_, (x, .22, .97), 30)
    for k, x in enumerate((-.95, -.15, .75)):
        lathe([(.055, 0), (.065, .02), (.135, .085), (.150, .125), (.140, .125), (.125, .105), (.001, .100)], bowl, (x, -.76, .99), 28); lathe([(.001, .108), (.128, .108)], mat('broth', (.56, .24, .06), .3, emit=(.6, .22, .05), power=.15), (x, -.76, .99), 24)
        ball((x + .04, -.74, 1.10), .030, PAPER, (1, 1, .5), seg=12); box((x - .05, -.72, 1.115), (.07, .05, .008), INK, 0, (.2, 0, .4)); [rod((x + .09, -.86 + q * .02, 1.125), (x - .11, -.63 + q * .02, 1.13), .006, wood, .003, 6) for q in (0, 1)]
    for k in range(9): lathe([(.05, 0), (.095, .05), (.085, .05), (.001, .012)], PAPER if k % 3 else bowl, (1.0 - .19 * (k // 3), .22 + .02 * (k % 3), .975 + .030 * (k % 3)), 18)
    v, f = [], []  # a curved roof of boards
    for j in range(13):
        q = j / 12 * 2 - 1
        for x in (-1.62, 1.62): v.append((x, q * 1.02, 2.62 - .46 * abs(q) ** 1.5 + .06 * abs(q) ** 5))
    f = [(j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2) for j in range(12)]; mod(obj('roof', mesh('roof', v, f), tile), 'SOLIDIFY', thickness=.07, offset=1); rod((-1.66, 0, 2.70), (1.66, 0, 2.70), .055, lacquer, seg=16)
    for x in np.linspace(-1.5, 1.5, 9): box((x, 0, 2.30), (.05, 1.9, .05), wood, .005)
    for k in range(5):  # five panels of cloth, a letter on each of the middle four
        x = -1.0 + k * .50; m = cloth_; v = [(x + (a - .5) * .47, -.70 - .030 * math.sin(a * 6 + k) * c - .05 * c, 2.18 - .50 * c) for c in np.linspace(0, 1, 7) for a in np.linspace(0, 1, 10)]
        mod(obj('noren', mesh('noren', v, [(i * 10 + q, i * 10 + q + 1, i * 10 + q + 11, i * 10 + q + 10) for i in range(6) for q in range(9)], True), m), 'SOLIDIFY', thickness=.012)
        if k < 4: words('ラーメン'[k], (x + .25 * 0, -.800, 1.93), .34, PAPER)
    rod((-1.35, -.70, 2.19), (1.35, -.70, 2.19), .018, wood, seg=8)
    for x in (-1.46, 1.46): chochin((x, -.86, 1.92), 1.15, red, 46); words('麺', (x, -1.082, 1.92), .22, INK)
    chochin((0, .05, 2.02), .8, amber, 130)
    for x in (-.85, .05, .92): lathe([(.001, .46), (.17, .46), (.18, .50), (.17, .54), (.001, .545)], bowl, (x, -1.38, 0), 26); [rod((x + .15 * math.cos(a), -1.38 + .15 * math.sin(a), -.1), (x + .10 * math.cos(a), -1.38 + .10 * math.sin(a), .47), .016, iron, seg=6) for a in np.linspace(.4, .4 + math.tau, 4, endpoint=False)]


def vending():
    """The machine that stands alone and lights a whole street."""
    body, dim, glass_ = mat('machine', (.50, .52, .55), .4), mat('machine red', (.48, .028, .030), .4), mat('shelf light', (.8, .92, 1), emit=(.62, .85, 1.), power=1.15)
    box((0, 0, 1.0), (1.12, .74, 1.96), dim, .035); box((0, -.372, 1.30), (.98, .02, 1.12), glass_, .004); box((0, -.365, .42), (.98, .03, .50), body, .012); box((0, -.365, 1.905), (1.04, .03, .085), PAPER, .008); words('つめたい', (0, -.384, 1.903), .068, mat('cold blue', (.02, .12, .5), emit=(.04, .22, .9), power=.5))
    cans = [mat('can %d' % i, c, .4) for i, c in enumerate(((.55, .03, .03), (.02, .22, .10), (.03, .12, .50), (.68, .42, .04), (.60, .60, .56), (.30, .05, .28), (.70, .20, .02)))]
    for row in range(3):
        z = .86 + row * .36; box((0, -.395, z - .032), (.96, .05, .022), body, .003)
        for k in range(8): x = -.405 + k * .116; tall = .20 if (k + row) % 3 else .25; m = cans[(k * 3 + row * 2 + k // 3) % 7]; lathe([(.001, 0), (.034, 0), (.037, .012), (.037, tall - .03), (.026, tall), (.001, tall)], m, (x, -.415, z - .020), 16); box((x, -.404, z - .055), (.060, .012, .016), PAPER if (k + row) % 4 else cans[0], .002)
    box((.30, -.386, .50), (.16, .02, .22), iron, .006); box((.30, -.398, .55), (.085, .012, .018), PAPER, .002); box((-.10, -.384, .30), (.52, .03, .17), iron, .012)
    for x in (-.46, .46): box((x, 0, -.04), (.12, .6, .16), iron, .01)
    box((0, .02, -.05), (1.5, 1.2, .12), granite, .03)
    light('AREA', (0, -.62, 1.35), 150, (.62, .84, 1.), 1.0).rotation_euler = Vector((0, -1, -.25)).to_track_quat('-Z', 'Y').to_euler()


def boat():
    """A flat river boat, tied up, with a lantern in the bow."""
    n_ = 21; plank = mat('boat plank', (.13, .060, .030), .6)
    def rib(q, inner):
        w = (.52 * (1 - abs(q) ** 2.6) + .10) * (.91 if inner else 1); lift = .30 * abs(q) ** 2.4; return [(q * 2.1, -w, .34 + lift), (q * 2.1, -w * .72, (-.06 if not inner else .03) + lift * .8), (q * 2.1, w * .72, (-.06 if not inner else .03) + lift * .8), (q * 2.1, w, .34 + lift)]
    for inner in (0, 1):
        v = [p for q in np.linspace(-1, 1, n_) for p in rib(q, inner)]; f = [(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4) for i in range(n_ - 1) for k in range(3)]; me = mesh('hull', v, f if inner else [q[::-1] for q in f]); obj('hull', me, plank)
    for s in (0, 3): tube([rib(q, 0)[s] for q in np.linspace(-1, 1, n_)], .030, wood, res=2)
    for q in (-1, 1): tube([rib(q, 0)[k] for k in (0, 1, 2, 3)], .030, wood, res=2)
    for x in (-1.0, .1, 1.05): box((x, 0, .25 + .05 * abs(x)), (.26, .92, .035), wood, .006)
    rod((1.75, 0, .40), (1.75, 0, 1.45), .026, wood, seg=10); rod((1.75, 0, 1.43), (2.12, 0, 1.47), .018, wood, seg=8); chochin((2.08, 0, 1.10), .95, amber, 80)
    rod((-1.5, .30, .46), (1.25, -.22, .40), .022, wood, .030, 10); net = mat('net', (.10, .12, .11), .9); ball((-.45, .04, .16), .26, net, (1.3, 1, .5), seg=20)
    tube([(2.15, 0, .60), (2.5, .05, .12), (2.9, .1, -.02)], .014, net, res=1)


def wagasa(at, tilt, r=.95):
    """A paper umbrella, left open in the rain."""
    paper_, band, rib_ = mat('oil paper', (.50, .030, .022), .55, emit=(.6, .03, .02), power=.10), mat('oil paper light', (.80, .70, .52), .55, emit=(.8, .6, .4), power=.10), mat('umbrella rib', (.05, .028, .02), .6); before = set(bpy.data.objects); k_ = 36
    for a, b, m in ((.05, .52, paper_), (.52, .70, band), (.70, 1.0, paper_)):
        v = [(r * q * math.cos(i / k_ * math.tau), r * q * math.sin(i / k_ * math.tau), .40 * (1 - q ** 1.25) - (.016 if i % 2 else 0) * q) for q in (a, (a + b) / 2, b) for i in range(k_)]; mod(obj('canopy', mesh('canopy', v, [(j * k_ + i, j * k_ + (i + 1) % k_, (j + 1) * k_ + (i + 1) % k_, (j + 1) * k_ + i) for j in range(2) for i in range(k_)]), m), 'SOLIDIFY', thickness=.006)
    for i in range(0, k_, 2): a = i / k_ * math.tau; rod((.04 * math.cos(a), .04 * math.sin(a), .385), (r * math.cos(a), r * math.sin(a), -.008), .006, rib_, seg=4)
    rod((0, 0, -.85), (0, 0, .42), .018, rib_, seg=10); lathe([(.001, .47), (.03, .45), (.055, .40), (.06, .375)], rib_, seg=16); rod((0, 0, -1.0), (0, 0, -.82), .026, lacquer, seg=12)
    e = bpy.data.objects.new('umbrella', None); root.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}: o.parent = e
    e.location, e.rotation_euler = at, tilt


def cherry_wood():
    """The old cherry tree on its islet. The blossom itself moves, so it is made with the bamboo."""
    bark = mat('cherry bark', (.075, .045, .045), .85); n, b, t = nodes(bark); bump(n, b, n('TexNoise', {'Vector': n('Mapping', {'Vector': n('TexCoord').outputs['Object'], 'Scale': (4, 4, 14)}).outputs[0], 'Scale': 2., 'Detail': 6.}).outputs[0], .7, .04)
    moss = mat('moss', (.045, .085, .035), .95); x, y = BLOOM; rnd = random.Random(5)
    boulder((x, y, -.06), (2.5, 2.1, .34), moss, rough=.14); [boulder((x + 2.3 * math.cos(a), y + 1.95 * math.sin(a), -.02), (q, q * .8, q * .62)) for a, q in ((.3, .42), (1.1, .30), (2.2, .50), (3.3, .36), (4.0, .46), (5.2, .34))]
    for a, b_, r0, r1 in LIMBS: tube([a.lerp(b_, q) + Vector((.07 * math.sin(q * 5 + a.x * 3), .07 * math.cos(q * 4 + a.y * 3), 0)) * (1 - q) * q * 4 for q in np.linspace(0, 1, 7)], (r0 + r1) / 2, bark, res=3); ball(b_, (r0 + r1) / 2 * 1.04, bark, seg=16)  # a knot closes every fork
    for k in range(5): a = k * 1.26 + .4; tube([(x, y, .55), (x + .35 * math.cos(a), y + .35 * math.sin(a), .34), (x + .85 * math.cos(a), y + .85 * math.sin(a), .20)], .085, bark, res=2)
    for dx, dy in ((-.35, -1.95), (1.5, -1.5)): light('SPOT', (x + dx, y + dy, .35), 620, (1, .52, .42), .25, spot_size=1.5).rotation_euler = Vector((-dx * .35, -dy * .30, 1)).to_track_quat('-Z', 'Y').to_euler()
    toro(x - 1.35, y - 1.05, .72)


def limbs():
    rnd = random.Random(12); out, tips = [], []
    def grow(a, d, long, r, deep):
        b = a + d * long; out.append((a, b, r, r * .72))
        if deep == 0: tips.append(b); return
        if deep < 3: tips.append(a.lerp(b, .7))
        for k in range(3 if deep > 1 else 2): e = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(.10, .35))); e = (e - d * e.dot(d)).normalized(); grow(b, (d * .72 + e * .78 + Vector((0, 0, .04))).normalized(), long * rnd.uniform(.66, .82), r * .62, deep - 1)
    x, y = BLOOM; base = Vector((x, y, .10)); mid = base + Vector((-.35, -.10, 1.5)); out.append((base, mid, .24, .20)); grow(mid, Vector((.16, 0, 1)).normalized(), 1.25, .165, 4); return out, tips


LIMBS, TIPS = limbs()


def blossom():
    """Clouds of five-petalled flowers, one mesh for each cloud."""
    rnd = random.Random(9); tones = [mat('cherry %d' % i, c, .8, emit=c, power=p) for i, (c, p) in enumerate((((.90, .52, .60), .085), ((.95, .70, .74), .10), ((.78, .32, .44), .07)))]
    for k, tip in enumerate(TIPS):
        v, f, kinds = [], [], []; size = rnd.uniform(.40, .62)
        for _ in range(58):
            d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, .8))).normalized(); c = tip + Vector((d.x, d.y, d.z * .72)) * size * rnd.random() ** .42; a = (d + Vector((0, 0, .2))).orthogonal().normalized(); b = d.cross(a).normalized(); s = rnd.uniform(.050, .082); kind = rnd.choice((0, 0, 1, 1, 2)); e0 = rnd.random() * 6
            for q in range(5): e = e0 + q * 1.2566; o_, p_ = a * math.cos(e) + b * math.sin(e), b * math.cos(e) - a * math.sin(e); b0 = len(v); v += [c, c + o_ * s + p_ * s * .58 + d * s * .30, c + o_ * s * 1.5 + d * s * .45, c + o_ * s - p_ * s * .58 + d * s * .30]; f.append((b0, b0 + 1, b0 + 2, b0 + 3)); kinds.append(kind)
        me = mesh('cloud', v, f); [me.materials.append(m) for m in tones]; me.polygons.foreach_set('material_index', kinds); obj('cloud', me)


def corner():
    placed((-7.0, 27.4, 0), .85, yatai); placed((3.2, 29.5, 0), -1.10, vending); placed((5.6, 2.6, -.03), .52, boat)
    cherry_wood()


def contact():
    cx, cy, w, h = 4.6, 50.5, 1.25, 2.55  # the phone box
    frame = mat('box frame', (.50, .50, .46), .5); glow = mat('box light', (1, .9, .7), emit=(1, .80, .52), power=7); phone = mat('green phone', (.03, .30, .10), .4)
    boulder((cx, cy, -.03), (1.35, 1.2, .16), rough=.12); box((cx, cy, .12), (w + .16, w + .16, .10), granite, .02)
    for sx in (-1, 1):
        for sy in (-1, 1): box((cx + sx * w / 2, cy + sy * w / 2, .15 + h / 2), (.075, .075, h), frame, .012)
        for q in (.45, .95): box((cx + sx * w / 2, cy, .15 + h * q * .9), (.05, w, .05), frame, .01)
    for q in (.10, .50, .95): box((cx, cy + w / 2, .15 + h * q * .93), (w, .05, .05), frame, .01)
    box((cx, cy - w / 2, .15 + h * .9), (w, .05, .05), frame, .01)
    box((cx, cy, .15 + h + .05), (w + .22, w + .22, .16), frame, .04); box((cx, cy, .15 + h - .06), (w * .7, w * .7, .05), glow, .02)
    box((cx, cy - w / 2 - .06, .15 + h - .16), (w * .9, .06, .22), glow, .01)
    light('POINT', (cx, cy, 2.35), 160, (1, .80, .55), .3)
    box((cx, cy + .34, .86), (w * .86, .42, .05), frame, .01); box((cx - .05, cy + .40, 1.18), (.44, .26, .52), phone, .05)
    box((cx + .08, cy + .25, 1.28), (.14, .03, .09), glow, .005); box((cx + .08, cy + .25, 1.09), (.15, .03, .18), iron, .01)
    capsule((cx - .22, cy + .24, 1.02), (cx - .22, cy + .24, 1.36), .045, phone); tube([(cx - .22 - .10 * math.sin(a * 3), cy + .22, 1.0 - a * .22) for a in np.linspace(0, 1, 18)], .012, iron)
    toro(8.4, 47.6, .95); toro(-8.2, 46.2, 1.05)
    letters('Contact', -6.1, 49.8, 1.55, .14)
    # solid below, a red band with its name, the book of numbers, and an umbrella somebody forgot
    for sx in (-1, 1): box((cx + sx * w / 2, cy, .46), (.035, w - .08, .58), lacquer, .008)
    box((cx, cy + w / 2, .46), (w - .08, .035, .58), lacquer, .008); box((cx, cy, .15 + h + .20), (w + .30, w + .30, .16), lacquer, .05); box((cx, cy, .15 + h + .32), (w * .72, w * .72, .10), lacquer, .04)
    words('でんわ', (cx, cy - w / 2 - .156, .15 + h + .20), .14, PAPER); words('電話', (cx, cy - w / 2 - .098, .15 + h - .16), .17, INK)
    box((cx + .36, cy + .34, .93), (.20, .28, .075), mat('phone book', (.62, .50, .06), .7), .006)
    wagasa((cx - 1.55, cy - .55, .62), (1.02, .30, -.55))
    # the last gate stands over the path, with the other world behind it
    gx, gy, gh = .4, 60, 7.4
    for sx in (-1, 1): rod((gx + sx * 3.5, gy, -.4), (gx + sx * 3.13, gy, gh - .06), .34, lacquer, .28, 28); rod((gx + sx * 3.14, gy, gh - .22), (gx + sx * 3.135, gy, gh - .08), .37, tile, .40, 28); rod((gx + sx * 3.5, gy, -.3), (gx + sx * 3.48, gy, .5), .42, iron, .40, 28)
    box((gx, gy, gh - 1.7), (7.9, .30, .46), lacquer, .03); box((gx, gy, gh - 1.0), (.5, .22, .9), lacquer, .03)
    for wz, ww, hh, m in ((0, 9.2, .42, lacquer), (.40, 10.0, .34, tile)):
        v = [(x, y_, gh + wz + z + .34 * abs(x / 5) ** 2.6) for x in np.linspace(-ww / 2, ww / 2, 25) for y_, z in ((-.28, -hh / 2), (.28, -hh / 2), (.28, hh / 2), (-.28, hh / 2))]
        f = [(i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k) for i in range(24) for k in range(4)] + [(0, 1, 2, 3), (96, 97, 98, 99)]
        me = mesh('beam', v, f); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); obj('beam', me, m, (gx, gy, 0))
    # a rice-straw rope with paper lightning, the plaque, and caps of gold on every beam
    gilt, straw, white_ = mat('gilt', (.66, .40, .10), .45, emit=(.8, .42, .08), power=.06), mat('rope straw', (.52, .40, .20), .9), mat('shide', (.82, .80, .76), .8, emit=(.8, .8, .9), power=.05); hang = lambda q: gh - 2.45 - .62 * (1 - q * q)
    for k in range(2): tube([(gx + q * 3.02, gy - .30 + .062 * math.cos(q * 30 + k * math.pi), hang(q) + .062 * math.sin(q * 30 + k * math.pi)) for q in np.linspace(-1, 1, 150)], .088, straw, res=2)
    for q in (-.72, -.36, 0, .36, .72):
        for j in range(4): s_ = .085 * (1 if j % 2 else -1); o = obj('shide', mesh('shide', [(gx + q * 3.02 + s_ + a, gy - .31, hang(q) - .10 - j * .17 + b) for a, b in ((-.10, 0), (.10, -.05), (.10, -.22), (-.10, -.17))], [(0, 1, 2, 3)]), white_); mod(o, 'SOLIDIFY', thickness=.012)
    for q in (-.54, -.18, .18, .54): lathe([(.03, 0), (.075, -.07), (.060, -.11), (.105, -.46), (.001, -.47)][::-1], straw, (gx + q * 3.02, gy - .30, hang(q) - .05), 16, warp=lambda r, z, a: r * (1 + .08 * math.sin(a * 9)))
    box((gx, gy - .20, gh - 1.0), (.72, .10, .98), gilt, .02); box((gx, gy - .262, gh - 1.0), (.54, .02, .80), INK, .004); words('無限', (gx, gy - .278, gh - .80), .36, gilt, upright=True)
    for sx in (-1, 1):
        box((gx + sx * 3.96, gy, gh - 1.7), (.10, .34, .50), gilt, .01); rod((gx + sx * 3.485, gy, .50), (gx + sx * 3.482, gy, .58), .418, gilt, seg=28)
        box((gx + sx * 3.62, gy, gh - 1.40), (.34, .36, .12), lacquer, .02, (0, sx * .12, 0)); lathe([(.50, -.5), (.52, .16), (.46, .24), (.40, .25)], granite, (gx + sx * 3.5, gy, 0), 28)
    for sx in (-1, 1): light('SPOT', (gx + sx * 2.2, gy - 3.2, .2), 900, (1, .45, .20), .3, spot_size=1.1).rotation_euler = Vector((sx * .15, .55, 1)).to_track_quat('-Z', 'Y').to_euler()
    for x, y, s in ((7.6, 46, .5), (-5.2, 55, .6), (-6.6, 43.5, .35), (8, 56, .7)): boulder((x, y, -.05), (s, s * .9, s * .6))


def back():
    pagoda(-15.5, 44, -.2, 6.2, 5)
    # its only door is on the far side, where nobody walks by accident
    x, y = -15.5, 47.1; box((x, y + .02, .80), (1.9, .10, 1.8), pane, 0); noren = mat('noren', (.05, .035, .16), .9)
    for s in (-1, 1): box((x + s * 1.02, y + .08, .80), (.16, .18, 1.9), lacquer, .02); toro(x + s * 2.1, y + 1.7, .8)
    box((x, y + .10, 1.72), (2.5, .24, .16), lacquer, .02)
    for k in range(4): box((x - .70 + k * .467, y + .13, 1.38), (.44, .02, .56), noren, 0)
    for k in range(3): boulder((x + .2 * math.sin(k * 3), y + .9 + k * 1.0, -.02), (.62, .5, .14), rough=.15)
    for j, (yy, hh, sd, hue) in enumerate(((92, 17, 1, (.022, .040, .046)), (118, 30, 6, (.035, .055, .075)), (150, 46, 11, (.050, .075, .110)))):
        n_, rows = 520, 8; v = []  # three rings of wooded hills around the bay, each with slopes the moon can find
        for k in range(rows):
            for i in range(n_):
                a = i / n_ * math.tau; x, y = math.cos(a), math.sin(a); q = k / (rows - 1); d = yy - 25 + q * 20
                t_ = hh * (.62 + .85 * noise.fractal(Vector((x * d * .018, y * d * .018, sd)), 1., 2., 6)); gully = abs(noise.noise(Vector((x * d * .10, y * d * .10, sd + 3)))) * hh * .22 * (1 - q)
                v.append((x * d, 25 + y * d, -2 + max(1., t_ + 2) * q ** .72 - gully * min(1, q * 4) + noise.noise(Vector((x * d * .35, y * d * .35, sd))) * .9 * q + (own.random() ** 2 * 2.2 * (i % 2) if k == rows - 1 else 0)))  # pines along the ridge
        f = [(k * n_ + (i + 1) % n_, k * n_ + i, (k + 1) * n_ + i, (k + 1) * n_ + (i + 1) % n_) for k in range(rows - 1) for i in range(n_)]
        obj('ridge', mesh('ridge', v, f, True), mat('ridge %d' % j, hue, 1.))


def bamboo():
    stalk, leaf = mat('bamboo', (.05, .11, .06), .5), mat('bamboo leaf', (.035, .11, .055), .6)
    spots = [(R.uniform(-13, -8.4), R.uniform(5, 12)) for _ in range(9)] + [(R.uniform(-12, -7.5), R.uniform(24, 34)) for _ in range(14)] + [(R.uniform(8, 14), R.uniform(36, 48)) for _ in range(16)] + [(R.uniform(-13, -8.5), R.uniform(52, 60)) for _ in range(11)] + [(R.choice((-1, 1)) * R.uniform(7, 15), R.uniform(-16, -10)) for _ in range(12)] + [(R.uniform(19, 25), R.uniform(8, 30)) for _ in range(10)]
    for x, y in spots:
        hh, lean, prev, lv, lf, st = R.uniform(6.5, 11), R.uniform(-1.1, 1.1), Vector((x, y, -.3)), [], [], []
        for q in np.linspace(.12, 1, 8):
            c = Vector((x + lean * q * q, y, hh * q)); st.append((prev, c, q)); prev = c
            if q > .35:
                for _ in range(17):
                    a = c + Vector((R.gauss(0, .55), R.gauss(0, .45), R.gauss(0, .5))); dr = Vector((R.uniform(-1, 1), R.uniform(-.6, .6), -R.uniform(.5, 1.2))).normalized() * R.uniform(.3, .6)
                    sd = dr.cross(Vector((0, 1, 0))).normalized() * .045; b0 = len(lv); lv += [a, a + dr * .4 + sd, a + dr, a + dr * .4 - sd]; lf.append((b0, b0 + 1, b0 + 2, b0 + 3))
        for a, c, q in st:  # one mesh per plant, so the wind bends it whole
            d = (c - a); u = d.orthogonal().normalized(); w_ = d.cross(u).normalized(); r = .055 * (1.15 - q * .7); b0 = len(lv)
            lv += [p + (u * math.cos(k / 6 * math.tau) + w_ * math.sin(k / 6 * math.tau)) * r for p in (a, c) for k in range(6)]; lf += [(b0 + k, b0 + (k + 1) % 6, b0 + 6 + (k + 1) % 6, b0 + 6 + k) for k in range(6)]
        me = mesh('plant', lv, lf); me.materials.append(leaf); me.materials.append(stalk)
        for i, p in enumerate(me.polygons): p.material_index = int(i >= len(lf) - len(st) * 6)
        if math.hypot(x + 7, y - 27.4) > 3.0: obj('plant', me)  # room for the cart


keep(obj('flood', mesh('flood', [(-90, -60, -.03), (90, -60, -.03), (90, 150, -.03), (-90, 150, -.03)], [(0, 1, 2, 3)]), flood), 'live')
section('street', gameplay); section('booth', contact); section('night', back); section('bamboo', bamboo); section('corner', corner); section('bamboo', blossom)

# ---------- the name, in the approved custom letters ----------
deps = bpy.context.evaluated_depsgraph_get(); parts_ = []
for o in [o for o in title.objects if o.type == 'MESH']:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(deps), depsgraph=deps); me.transform(o.evaluated_get(deps).matrix_world); me.materials.clear(); parts_.append(me)
root.children.unlink(title)
bm = bmesh.new()
for me in parts_: bm.from_mesh(me)
name_ = bpy.data.meshes.new('name'); bm.to_mesh(name_); bm.free()
co = np.array([v.co[:] for v in name_.vertices]); lo, hi = co.min(0), co.max(0)
name_.transform(Matrix.Scale(1 / (hi[0] - lo[0]), 4) @ Matrix.Translation(-Vector((lo + hi) / 2)))
print('Saved wordmark faces', len(name_.polygons))
name_obj = keep(obj('name', name_, None, (4.4, 17.2, 8.1), (0, 0, -.10), (10.5,) * 3), 'live')

# ---------- light ----------
w = bpy.data.worlds.new('night'); S.world, w.use_nodes = w, True
t = w.node_tree; n, bg = N(t), t.nodes['Background']
z = n('SeparateXYZ', {0: n('TexCoord').outputs['Generated']}).outputs[2]
t.links.new(n.ramp(z, [(.0, (.030, .080, .125)), (.14, (.015, .038, .078)), (.4, (.006, .015, .040)), (.8, (.002, .006, .018))]), bg.inputs[0])
bg.inputs[1].default_value = 2.6
light('SUN', (0, 0, 0), 1.5, (.48, .68, 1.), angle=math.radians(2.5)).rotation_euler = Vector((.50, -.42, -.70)).to_track_quat('-Z', 'Y').to_euler()
light('AREA', (-3, 4, 9), 420, (.45, .70, 1.), 7).rotation_euler = Vector((.5, .75, -.45)).to_track_quat('-Z', 'Y').to_euler()

if 'map' in ONLY:
    flood.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .3; bg.inputs[1].default_value = 7
    c = camera((0, 20, 200), (0, 20, 0), 50); c.data.type, c.data.ortho_scale = 'ORTHO', 108; c.rotation_euler = (0, 0, 0)
    S.render.resolution_x, S.render.resolution_y, S.cycles.samples = 768, 1296, 96
    render(OUT / 'map-muzvn00.png'); sys.exit()

if 'look' in ONLY:
    S.cycles.samples = 48; flood.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .05
    c = camera((0, 0, 0), (0, 1, 0), 24)
    for i, (a, b) in enumerate((((2, 38, 3), (8, 21, 2)), ((-12, 30, 3), (-15, 44, 5)), ((0, 8, 2.4), (0, -20, 3)), ((-3, 30, 3), (6, 24, 2.4)), ((8.4, 14.5, 2.2), (8.4, 21, 1.8)), ((5, 46, 2.2), (4.6, 50.5, 1.6)), ((-13.8, 54, 2.2), (-15.6, 46, 2.0)), ((-3.6, 23.4, 1.9), (-7.0, 27.6, 1.4)), ((-.6, 25.6, 1.8), (3.6, 27.3, 1.1)), ((-.8, 26, 2.3), (5.2, 34.5, 2.6)), ((1.6, -2.6, 1.9), (6, 3, .6)), ((.6, 46.5, 1.9), (3.9, 50.5, 1.3)), ((.2, 51, 2.2), (.5, 60, 5)))):
        c.location = a; aim(c, b); render(OUT / f'back-{i}.png')
    sys.exit()

if 'preview' in ONLY:
    S.cycles.samples = 48; flood.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .05
    name_.materials.append(mat('inox', (.74, .79, .84), .17, 1.))
    c = camera((0, 0, 0), (0, 1, 0), 36 * .5 / math.tan(math.radians(31.5)))
    for i, y in enumerate((-7, 3, 18, 42)):
        c.location = (-.8, y - 8.1, 2.05); aim(c, (1.2, y + 6, 2.75)); render(OUT / f'night-{i}.png')
    sys.exit()

# ---------- bake ----------
if not ONLY or 'name' in ONLY:
    o = bpy.data.objects.new('wordmark', name_); root.objects.link(o); export([o], OUT / 'name.glb'); bpy.data.objects.remove(o)
parts = realize(skip=(name_obj,))
for o in list(bpy.data.objects):
    if o.type != 'LIGHT': bpy.data.objects.remove(o)
for p in parts:
    if p[2] == 'live':
        o = bpy.data.objects.new('live ' + p[0], p[1]); root.objects.link(o)


def density(c, size): return 1 / (1 + max(0, abs(c[0]) - 6) / 12 + max(0, c[1] - 62) / 20) * (1.0 if size.max() > .3 else .6)


def flutter(co):
    low, top = co[:, 2].min(), co[:, 2].max()
    k = .10 if math.hypot(co[:, 0].mean() - BLOOM[0], co[:, 1].mean() - BLOOM[1]) < 4.5 else 1  # blossom only trembles
    return np.stack([k * ((co[:, 2] - low) / (top - low)) ** 2, np.full(len(co), (co[:, 0].mean() * .37) % 1)], 1)


SIZES = dict(street=(4096, SPP), booth=(2048, SPP), night=(2048, SPP), bamboo=(2048, SPP), corner=(2048, SPP))
made = {g: join(g, [p for p in parts if p[2] == g], density, sway=flutter if g == 'bamboo' else None) for g in SIZES}
OUT.mkdir(parents=True, exist_ok=True)
for g, (size, spp) in SIZES.items():
    if ONLY and g not in ONLY: continue
    o, verts = made[g]; unwrap(o, verts); bake(o, size, spp, OUT / f'{g}.png'); export([o], OUT / f'{g}.glb')
