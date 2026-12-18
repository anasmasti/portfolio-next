"""The Anas Masti world for the browser: five places on one walk across a violet desert.

blender --factory-startup -b -P anas.py -- out_folder samples [groups|preview]
Blender y is the page's -z, so the visitor walks toward +y and looks that way.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from medina import *
from bake import *

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT, SPP, ONLY = Path(ARGS[0]), int(ARGS[1]), ARGS[2:]
S = setup(1600, 900, 64, exposure=0)
# baked light cannot hold reflections, so metal becomes painted metal
for m in (brass, iron): m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0
brass.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.46, .22, .05, 1)
END = 130.
GARDEN = (-16.5, 20.5)


# ---------- desert ----------
def ridged(x, y, s, o=6):
    v, a, f = 0, .5, s
    for k in range(o):
        v += a * (1 - abs(noise.noise(Vector((x * f, y * f, k * 7.3))) * 1.6)) ** 2; a *= .5; f *= 2.03
    return v


def height(x, y):
    d = math.hypot(x, max(0, -6 - y, y - END))
    q = min(1, max(0, (d - 8) / 22)); rise = q * q * (3 - 2 * q)
    # crisp crested dunes, the long side to the wind
    w = x * .10 + y * .055 + 1.3 * noise.noise(Vector((x * .035, y * .035, 2)))
    k = w % 1; crest = (k / .72) ** 1.6 if k < .72 else ((1 - k) / .28) ** 1.1
    z = rise * (crest * 2.7 + 1.4 * noise.noise(Vector((x * .05, y * .05, 5))) + .4)
    # level where the carpets lie
    z += (.06 * noise.noise(Vector((x * .5, y * .5, 1))) + .03) * (1 - rise) * min(1, max(0, (abs(x - .1) - 1.9) / 2)) - .02
    # level ground for the hidden garden
    q = min(1, max(0, (10.5 - math.hypot(x - GARDEN[0], y - GARDEN[1])) / 3.3)); q = q * q * (3 - 2 * q); z = z * (1 - q) + .30 * q
    far = max(0, d - 46)
    if far:
        # worn mountains: bent ridges, then shelves where harder rock holds
        bx, by = x + 16 * noise.noise(Vector((x * .018, y * .018, 9))), y + 16 * noise.noise(Vector((x * .018, y * .018, 31)))
        m = min(1, far / 45) ** 1.3 * 44 * max(0, ridged(bx, by, .0115) - .40); q = m / 4.2; k = q % 1
        z += m * .45 + (q - k + k * k * k * (k * (k * 6 - 15) + 10)) * 4.2 * .55
    return z


CRATERS = [(-7.5, -3.5, 1.9), (9.5, 26, 2.6), (-9, 56, 2.4), (8.8, 88, 1.7), (-8.6, 108, 2.8), (6.4, 1.0, .9), (-6, 33, .8)]


def desert():
    xs = np.linspace(-1, 1, 190); xs = np.sign(xs) * np.abs(xs) ** 1.7 * 47
    ys = np.concatenate([np.linspace(-52, -14.6, 48), np.linspace(-14, 128, 316), np.linspace(128.6, 176, 60)])
    v = []
    for y in ys:
        for x in xs:
            z = height(x, y)
            for cx, cy, r in CRATERS:
                q = math.hypot(x - cx, y - cy) / r
                if q < 2.2: z += r * .20 * min(0, q * q - 1) + r * .14 * math.exp(-((q - 1) / .26) ** 2)
            v.append((x, y, z))
    n = len(xs)
    f = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(ys) - 1) for i in range(n - 1)]
    obj('ground', mesh('ground', v, f, True), sand)['group'] = 'ground'
    # the ring of mountains
    # around the whole valley: two straight sides and two round ends
    per, v = 560, []
    ds = 42 + np.linspace(0, 1, 64) ** 1.25 * 120
    long = END + 6; turn_ = math.pi * 90; around = 2 * long + 2 * turn_
    for d in ds:
        for i in range(per):
            q = i / per * around
            if q < long: x, y = d, -6 + q
            elif q < long + turn_: a = (q - long) / 90; x, y = d * math.cos(a), END + d * math.sin(a)
            elif q < 2 * long + turn_: x, y = -d, END - (q - long - turn_)
            else: a = math.pi + (q - 2 * long - turn_) / 90; x, y = d * math.cos(a), -6 + d * math.sin(a)
            v.append((x, y, height(x, y) - (1.2 if d < 47 else 0)))
    f = [(j * per + (i + 1) % per, j * per + i, (j + 1) * per + i, (j + 1) * per + (i + 1) % per) for j in range(len(ds) - 1) for i in range(per)]
    obj('far', mesh('far', v, f, True), rockm)['group'] = 'far'


def earth(name, c1, c2, ripple=0., layers=None):
    m = mat(name, rough=.97); n, b, t = nodes(m)
    p = n('NewGeometry').outputs['Position']
    a = n('TexNoise', {'Vector': p, 'Scale': .22, 'Detail': 9., 'Roughness': .6}).outputs[0]
    c = n('TexNoise', {'Vector': p, 'Scale': 16., 'Detail': 6., 'Roughness': .75}).outputs[0]
    col = n.mix(n.ramp(a, [(.3, (0, 0, 0)), (.7, (1, 1, 1))]), c1, c2)
    if layers:  # beds of other rock, one above the other
        st = n('TexNoise', {'Vector': n('Mapping', {'Vector': p, 'Scale': (.012, .012, .34)}).outputs[0], 'Scale': 1., 'Detail': 3.}).outputs[0]
        col = n.mix(n.ramp(st, [(.46, (0, 0, 0)), (.52, (.75, .75, .75)), (.60, (.1, .1, .1))]), col, layers)
    t.links.new(col, b.inputs['Base Color'])
    h = n.math('MULTIPLY', c, .25)
    if ripple:
        mp = n('Mapping', {'Vector': p, 'Scale': (1., .62, 1.), 'Rotation': (0, 0, .5)})
        wv = n('TexWave', {'Vector': mp.outputs[0], 'Scale': 1.35, 'Distortion': 9., 'Detail': 3., 'Detail Scale': .35}).outputs[1]
        # only where the wind had room: the rest of the sand lies smooth
        calm = n.ramp(n('TexNoise', {'Vector': p, 'Scale': .16, 'Detail': 3.}).outputs[0], [(.40, (.10, .10, .10)), (.60, (1, 1, 1))])
        h = n.math('ADD', h, n.math('MULTIPLY', n.math('MULTIPLY', wv, n('RGBToBW', {0: calm}).outputs[0]), ripple))
    bump(n, b, h, .8, .07)
    return m


sand = earth('sand', (.52, .285, .150), (.69, .425, .235), .38)
rockm = earth('rock', (.33, .165, .125), (.50, .275, .185), layers=(.62, .42, .30))
R.seed(11)


def rock(x, y, s):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); sd = R.random() * 50
    for q in bm.verts: q.co *= 1 + .55 * noise.noise(q.co * 1.1 + Vector((sd, 0, 0))) + .18 * noise.noise(q.co * 3 + Vector((sd, 0, 0)))
    me = bpy.data.meshes.new('rock'); bm.to_mesh(me); me.shade_smooth()
    obj('rock', me, rockm, (x, y, height(x, y) + s * .1), (R.random() * 6,) * 3, (s, s * R.uniform(.7, 1.2), s * R.uniform(.5, .9)))


# ---------- shared pieces ----------
plasterW = earthen('white plaster', (.70, .61, .52), (.82, .74, .64))
sign = mat('lit letters', (.80, .66, .50), .85, emit=(1, .50, .20), power=1.)
sign['local'] = (0, 1); n_, b_, t_ = nodes(sign)  # lamps buried at their feet
t_.links.new(n_.math('MULTIPLY', n_('RGBToBW', {0: n_.ramp(n_('SeparateXYZ', {0: n_('TexCoord').outputs['Object']}).outputs[1], [(.0, (1, 1, 1)), (.35, (.34, .34, .34)), (1., (.07, .07, .07))], 'EASE')}).outputs[0], 1.5), b_.inputs['Emission Strength'])


def letters(text, x, y, size, yaw=.14):
    """The village name, standing in the sand and lit from inside like a lantern."""
    c = bpy.data.curves.new('letters', 'FONT')
    c.body, c.font = text, bpy.data.fonts.load(str(ROOT / 'public/fonts/manrope.ttf'), check_existing=True)
    c.size, c.extrude, c.bevel_depth, c.bevel_resolution, c.align_x = size, size * .11, size * .016, 1, 'LEFT'
    c.offset, c.space_character, c.resolution_u = size * .022, 1.02, 8
    c.materials.append(sign)
    o = bpy.data.objects.new('letters', c); bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = (x, y, height(x, y) - .03 + (.215 * size if set('gjpqy') & set(text) else 0)), (math.pi / 2 - .03, 0, yaw)


def standing(x, y, s=1.25): lantern((x, y, height(x, y) + .16), s, 95)


def turned(made, x, y, quarters):
    """Repeats what decorates one side of a tower on its other sides."""
    bpy.context.view_layer.update()
    for k in quarters:
        r = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(k * math.pi / 2, 4, 'Z') @ Matrix.Translation((-x, -y, 0))
        for o in made:
            c = o.copy(); bpy.context.collection.objects.link(c); c.parent = None; c.matrix_world = r @ o.matrix_world
            for q in [q for q in c.modifiers if q.type == 'BEVEL']: c.modifiers.remove(q)  # nobody leans in that close
            if c.type == 'CURVE': c.data = c.data.copy(); c.data.bevel_depth = 0


DOORS = [(.02, .24, .28), (.50, .22, .04), (.04, .20, .10), (.36, .05, .04), (.05, .08, .28), (.48, .32, .06), (.22, .05, .20)]
KASBAHS = []
DOORWAYS = []  # x, y, z, half width, spring and turn of every opening: the page draws the rooms behind them


def opening(x, y, z, w, spring):
    """The glow behind an open door. It lights the step here; the page hangs a real view of the room in front of it."""
    plate(horseshoe(w, spring), [], .03, inside, (x, y, z), bev=0); DOORWAYS.append([x, y - .025, z, w, spring, 0])


def sill(x, y, top, w, d):
    """A doorstep that goes on into the sand, however the dune lies."""
    box((x, y, top - .35), (w, d, .7), trim, .03)


def painted(i): return wood if i % 3 == 2 else mat('door %d' % (i % 7), DOORS[i % 7], .6)


def kasbah(x, y, w, h, m, tiles=zel):
    """One clay tower with its carved crown and a lit door: every one can be entered."""
    z = height(x, y) - .8; top, half = z + h + .8, w / 2 * .84
    face = lambda q: y - w / 2 * (1 - .16 * (q - z) / (h + .8))
    box((x, y, z + (h + .8) / 2), (w, w, h + .8), m, .06, taper=.84); box((x, y, z - .8), (w * .997, w * .997, 1.8), m, .02)  # the dune falls away behind it
    s = w * .105
    before = set(bpy.data.objects)
    for k in range(3): frieze(x - half * .86, x + half * .86, face(top - .5 - k * s * 1.45), top - .5 - k * s * 1.45, s)
    box((x, y, top - .5 - 3.4 * s * 1.45), (w * .89, w * .89, .12), trim, .02)
    box((x, y, top - .06), (w * .87, w * .87, .12), trim, .02)
    merlons(x - half, x + half, y - half + .16, top, m, w * .15, .26, bev=0)
    for k in range(5): box((x + (k - 2) * w * .155, face(top - .6 - 4.1 * s * 1.45) - .10, top - .6 - 4.1 * s * 1.45), (.11, .34, .11), wood, 0).name = 'beam'
    for sx in (-1, 1): merlons(y - half + .3, y + half, x + sx * (half - .13), top, m, w * .15, .26, axis='y', bev=0)
    q = top - 1.9 - 4 * s
    while q > z + 3.75:  # above the tiles of the door
        for sx in (-1, 1): arched_window(x + sx * w * .19, face(q + .4), q, w * .062, w * .3, lit=R.random() < .7)
        q -= w * .30 + 1.5
    box((x - half + .16, y - half + .16, top + .38), (.44, .44, .86), m, .03, taper=.72); box((x - half + .16, y - half + .16, top + .86), (.36, .36, .10), trim, 0)
    turned([o for o in set(bpy.data.objects) - before if not o.name.startswith('rod')], x, y, (1, 2, 3))
    door, tall = .62, 1.25
    opening(x, face(1.2) - .05, z + .8, door, tall); before = set(bpy.data.objects)
    leaf_doors(x, face(1.2) - .10, z + .8, door * .97, tall, painted(len(KASBAHS))); KASBAHS.append(x)
    sill(x, face(1.2) - .42, z + .86, 1.9, .62)
    ring(door, tall, .10, .12, trim, (x, face(1.2) - .03, z + .8)); ring(door + .10, tall, .22, .09, tiles, (x, face(1.2) - .03, z + .8)); apart(set(bpy.data.objects) - before)
    putlogs(x - half * .9, x + half * .9, z + 3., top - 3.2 - 4 * s, face(z + h * .5) - .0)


def apart(made):
    """Doors get a picture of their own, since everybody walks up to them."""
    for o in made: o['group'] = 'doors'


def section(name, build):
    before = set(bpy.data.objects); build()
    for o in set(bpy.data.objects) - before:
        if 'group' not in o: o['group'] = name


# ---------- 1. About: the gate ----------
def about():
    G, gy = 1.0, 12.0
    W2, HG, fr = 3.1, 7.0, gy - .87
    plate(rect(-W2, W2, -.5, HG), [horseshoe(1.75, 2.5, z0=-.499)], 1.7, wallA, (G, gy, 0), bev=.04)
    ring(1.75, 2.5, .16, .10, trim, (G, fr, 0)); ring(1.95, 2.5, .40, .07, zel, (G, fr, 0)); ring(2.39, 2.5, .10, .12, trim, (G, fr, 0))
    ring(1.749, 2.5, .03, 1.72, zelw, (G, gy, 0))
    ba = gy + .87  # the same welcome on the way back
    ring(1.75, 2.5, .16, .10, trim, (G, ba, 0)); ring(1.95, 2.5, .40, .07, zel, (G, ba, 0)); ring(2.39, 2.5, .10, .12, trim, (G, ba, 0))
    plate(rect(-2.8, 2.8, 0, 6.0), [rect(-2.6, 2.6, .001, 5.8)], .13, trim, (G, fr, 0), bev=.012)
    plate(rect(-2.6, 2.6, 5.2, 5.8), [], .05, zelw, (G, fr, 0), bev=0)
    qarmud(G - 3.0, G + 3.0, fr - .02, 6.15, 1.0)
    merlons(G - W2, G + W2, gy, HG, wallA)
    for sx in (-1, 1): plate([(0, 0), (1.62, 0), (1.62, 2.5), (1.5, 3.5), (1.05, 4.2), (.3, 4.62), (0, 4.7)], [], .11, wood, (G + sx * 1.74, gy + .85, .05), (math.pi / 2, 0, math.radians(90 - sx * 14)), .015)
    for tx, w, h, m in ((G - 4.95, 3.7, 8.9, wallB), (G + 5.0, 3.8, 8.0, wallA)): kasbah(tx, gy + .4, w, h, m)
    for x0, x1, hh, m in ((-40, -5.6, 4.4, wallA), (7.8, 40, 4.2, wallB)):
        box(((x0 + x1) / 2, gy + .9, hh / 2 - .6), (x1 - x0, 1.2, hh + 1.2), m, .05)
        merlons(x0, x1, gy + .5, hh, m); putlogs(max(-26, x0), min(26, x1), 1.6, hh - .6, gy + .30)
        box(((x0 + x1) / 2, gy + .9, hh - .35), (x1 - x0, 1.28, .10), trim, .015)
    for sx in (-1, 1): lantern((G + sx * 2.15, fr - .42, 3.5), 1.35, 170, .5)
    for x, y, s, q in ((4.0, 10.6, 1.25, 0), (4.75, 10.2, .85, 1), (3.75, 9.95, .6, 3)): pot((x, y, 0), s, clay[q])
    letters('About', -11.4, 7.9, 1.9)
    standing(3.6, 3.4)
    # the court behind: water and shade
    f = (5.2, 19.5, .0)
    lathe([(1.25, 0), (1.25, .55), (1.35, .6), (1.35, .68), (1.1, .68), (1.08, .4), (.01, .4)], zel, f, 8, smooth=False)
    lathe([(.001, .58), (1.08, .58)], mat('water', (.02, .16, .18), .1), f, 32)
    lathe([(.14, .4), (.10, .9), (.16, 1.1), (.5, 1.28), (.54, 1.36), (.45, 1.34), (.08, 1.26), (.06, 1.5), (.001, 1.56)], trim, f, 32)
    for x, y, r in ((-6.5, 15.0, .25), (7.8, 25, .3), (-9, 24, .5)): rock(x, y, r)


# ---------- 2. Projects: a tower each ----------
TOWERS = [(4.6, 40.5, 2.7, 8.2, 'A'), (7.9, 43.0, 3.0, 12.4, 'B'), (4.4, 46.2, 2.8, 15.2, 'A'), (11.6, 41.2, 2.8, 7.6, 'C'), (11.9, 46.8, 3.2, 14.6, 'A'),
          (8.0, 50.2, 3.0, 18.2, 'C'), (16.0, 45.0, 3.0, 10.6, 'B'), (15.8, 51.5, 3.3, 16.4, 'B'), (-7.4, 48.0, 2.9, 11.4, 'B'), (-10.8, 52.5, 3.1, 14.8, 'A'),
          (-12.4, 45.4, 2.7, 9.4, 'C'), (19.9, 48.4, 3.0, 13.2, 'C')]


def projects():
    for i, (x, y, w, h, m) in enumerate(TOWERS): kasbah(x, y, w, h, dict(A=wallA, B=wallB, C=wallC)[m], [zel, zelw][i % 2])
    letters('Projects', -6.2, 37.8, 1.45)
    for x, y in ((3.0, 36.6), (-1.8, 44)): standing(x, y)
    for x, y, r in ((-5.5, 37, .3), (8.5, 34.5, .45), (9.2, 34, .2)): rock(x, y, r)


# ---------- 3. Skills: seven domed workshops ----------
HOUSES = [(5.0, 69.5, 1.06), (9.4, 71.6, .95), (5.6, 75.8, 1.1), (-5.6, 73.2, 1.0), (-9.6, 76.0, 1.1), (10.6, 78.0, 1.2), (-5.2, 80.2, .9)]


def house(i, x, y, s):
    z = height(x, y) - .4; w, h = 3.1 * s, 2.9 * s; fr = y - w / 2
    box((x, y, z + h / 2), (w, w, h), plasterW, .10, taper=.95)
    box((x, y, z + h + .04), (w * .985, w * .985, .14), trim, .03)
    for a in (-1, 1):
        for b in (-1, 1):
            for k in range(3): box((x + a * w * .44, y + b * w * .44, z + h + .16 + k * .16), (.42 * s - k * .12, .42 * s - k * .12, .17), plasterW, .02)
    r = w * .40
    lathe([(r * 1.06, 0), (r * 1.06, .22)] + [(r * math.cos(a) * (1 + .03 * math.sin(a * 2)), .22 + r * 1.12 * math.sin(a)) for a in np.linspace(0, math.pi / 2 - .02, 22)], plasterW, (x, y, z + h + .1), 40)
    rod((x, y, z + h + r * 1.12 + .25), (x, y, z + h + r * 1.12 + .95), .025, brass)
    for k, rr in ((.45, .11), (.66, .075), (.82, .05)): ball((x, y, z + h + r * 1.12 + k), rr, brass, seg=14)
    before = set(bpy.data.objects); arched_window(x, fr + .01, z + 1.5 * s, .17 * s, .72 * s)  # a small window on every other wall
    made = set(bpy.data.objects) - before; turned([o for o in made if not o.name.startswith('rod')], x, y, (1, 2, 3))
    for o in made: bpy.data.objects.remove(o)
    before = set(bpy.data.objects)
    ring(.62 * s, 1.05 * s, .07, .10, trim, (x, fr + .0, z + .4)); ring(.70 * s, 1.05 * s, .20, .07, [zel, zelw][i % 2], (x, fr + .0, z + .4))
    leaf_doors(x, fr - .05, z + .4, .61 * s, 1.1 * s, mat('door %d' % i, DOORS[i], .6)); sill(x, fr - .34, z + .43, 1.8 * s, .56); apart(set(bpy.data.objects) - before); opening(x, fr - .015, z + .4, .62 * s, 1.05 * s)


def skills():
    for i, h in enumerate(HOUSES): house(i, *h)
    letters('Skills', -6.0, 67.6, 2.0)
    for x, y in ((2.9, 66.4), (-1.7, 76)): standing(x, y)
    for x, y, s, q in ((3.0, 68.6, 1.1, 1), (2.6, 68.1, .7, 2), (-3.4, 71.8, 1.2, 0)): pot((x, y, 0), s, clay[q])


# ---------- 4. Writing: a house of books ----------
def writing():
    paper = mat('pages', (.70, .60, .45), .9); n, b, t = nodes(paper)
    p = n('NewGeometry').outputs['Position']
    st = n('TexNoise', {'Vector': n('Mapping', {'Vector': p, 'Scale': (.3, .3, 42)}).outputs[0], 'Scale': 1., 'Detail': 4.}).outputs[0]
    t.links.new(n.mix(n.ramp(st, [(.36, (0, 0, 0)), (.62, (1, 1, 1))]), (.36, .27, .18), (.80, .70, .54)), b.inputs['Base Color'])
    gold = mat('gold leaf', (.62, .34, .08), .5)
    hides = []
    for i, c in enumerate([(.03, .15, .10), (.045, .07, .20), (.36, .06, .035), (.44, .20, .05), (.02, .17, .20), (.20, .045, .10)]):
        m = mat('hide %d' % i, c, .7); n, b, t = nodes(m)
        g = n('TexNoise', {'Vector': n('NewGeometry').outputs['Position'], 'Scale': 3., 'Detail': 8.}).outputs[0]
        t.links.new(n.mix(n.ramp(g, [(.35, (0, 0, 0)), (.7, (1, 1, 1))]), tuple(v * .6 for v in c), tuple(min(1, v * 1.35) for v in c)), b.inputs['Base Color'])
        bump(n, b, n('TexVoronoi', {'Scale': 40.}).outputs[0], .25, .01); hides.append(m)
    cx, cy, z = 5.6, 98.5, -.12
    for i, (w, d, h, yaw, k, spine) in enumerate([(6.6, 4.8, 2.75, .06, 0, 0), (6.0, 4.5, 1.0, -.10, 2, 1), (6.3, 4.4, .8, .16, 1, 0), (5.4, 4.2, 1.15, -.04, 3, 1), (5.7, 4.2, .7, .24, 4, 0), (4.8, 3.8, .95, -.15, 5, 1), (4.9, 3.6, .65, .05, 2, 0), (4.2, 3.2, .8, .30, 0, 1)]):
        before = set(bpy.data.objects); m = hides[k]; e = .11
        for q in (e / 2, h - e / 2): box((0, 0, q), (w, d, e), m, .03)
        box((0, 0 if spine else .02, h / 2), (w - .34, d - .3, h - e * 2), paper, .01)
        if spine:
            lathe([(h / 2, -w / 2), (h / 2, w / 2)], m, (0, -d / 2 + .06, h / 2), 24, rot=(0, math.pi / 2, 0), scale=(1, .42, 1))
            for q in (-.40, -.2, .2, .40): lathe([(h / 2 + .03, q * w - .05), (h / 2 + .045, q * w), (h / 2 + .03, q * w + .05)], gold, (0, -d / 2 + .06, h / 2), 24, rot=(0, math.pi / 2, 0), scale=(1, .42, 1))
        else:
            box((-w / 2 + .03, 0, h / 2), (.14, d, h), m, .04)
            for sx in (.30, -.30): box((sx * w, -d / 2, h * .5), (.16, .04, h * 1.01), gold, .005)
        if i == 0:  # someone lives in the first one
            front = -d / 2 + .12; plate(horseshoe(.58, 1.05), [], .05, inside, (-.5, front, .13), bev=0)
            own = set(bpy.data.objects)
            ring(.58, 1.05, .09, .18, trim, (-.5, front, .13)); ring(.67, 1.05, .20, .14, zel, (-.5, front, .13)); leaf_doors(-.5, front - .06, .13, .56, 1.08, mat('book door', DOORS[0], .6))
            a = Matrix.Rotation(yaw, 2) @ Vector((-.5, front - .04)); DOORWAYS.append([cx + a.x, cy + .1 + a.y, z + .13, .58, 1.05, yaw])
            sill(-.5, front - .36, .19, 1.8, .62); apart(set(bpy.data.objects) - own)
        if i in (2, 4, 6):
            for sx in (-.16, .12): arched_window(sx * w, -d / 2 + .13, .16, .12, .40)
        e0 = bpy.data.objects.new('book', None); bpy.context.collection.objects.link(e0)
        for o in set(bpy.data.objects) - before - {e0}: o.parent = e0
        e0.location, e0.rotation_euler = (cx + .25 * math.sin(i * 2.3), cy + .1 * math.cos(i * 3), z), (0, 0, yaw); z += h
    # the open book on top: its pages leave as birds, drawn live
    for sx in (-1, 1):
        g = [(a, c) for c in (0, 1) for a in np.linspace(0, 1, 14)]
        v = [(cx + sx * a * 1.55, cy - 1.15 + c * 2.3, z + .10 + .42 * math.sin(a * 2.4) * (1 - a * .35)) for a, c in g]
        obj('open', mesh('open', v, [(i, i + 1, i + 15, i + 14) for i in range(13)], True), paper); mod(bpy.context.scene.objects[-1], 'SOLIDIFY', thickness=.12)
    box((cx, cy, z + .03), (3.3, 2.5, .07), hides[2], .02)
    # ladder
    a, b_ = Vector((1.3, 95.3, 0)), Vector((2.75, 96.6, 6.4))
    for dx in (-.24, .24): rod(a + Vector((dx, 0, 0)), b_ + Vector((dx, 0, 0)), .035, wood)
    for i in range(1, 20): c = a.lerp(b_, i / 20); rod(c - Vector((.24, 0, 0)), c + Vector((.24, 0, 0)), .02, wood, seg=8)
    letters('Writing', -6.1, 95.8, 1.65)
    standing(2.4, 94.3)


# ---------- 5. Contact: the listening dish ----------
def contact():
    shell = mat('dish', (.72, .66, .60), .6); steel = mat('lattice', (.30, .20, .17), .6)
    cx, cy = 6.0, 124.5
    lathe([(2.1, -.5), (2.0, .5), (1.75, .6), (1.5, 2.2), (1.35, 2.3), (1.35, 2.5), (.9, 2.6)], plasterW, (cx, cy, 0), 8, smooth=False)
    # a porch of its own in front of the foot, tall enough to walk through
    fr, g = cy - 2.6, height(cx, cy - 2.6)
    box((cx, cy - 1.8, 1.0), (2.3, 1.6, 3.6), plasterW, .06); box((cx, cy - 1.8, 2.82), (2.46, 1.76, .14), trim, .025)
    for sx in (-1, 1): box((cx + sx * 1.06, fr + .14, 3.0), (.30, .34, .24), plasterW, .03)
    opening(cx, fr - .015, g, .58, 1.1); before = set(bpy.data.objects)
    ring(.58, 1.1, .09, .12, trim, (cx, fr, g)); ring(.67, 1.1, .20, .09, zelw, (cx, fr, g))
    leaf_doors(cx, fr - .05, g, .56, 1.12, mat('dish door', DOORS[4], .6)); sill(cx, fr - .36, g + .05, 1.8, .6); apart(set(bpy.data.objects) - before)
    before = set(bpy.data.objects); r = 4.6; par = lambda q: .115 * q * q
    lathe([(q, par(q)) for q in np.linspace(.05, r, 22)] + [(r, par(r) - .12)] + [(q, par(q) - .12) for q in np.linspace(r, .05, 14)], shell, seg=72).data.flip_normals()
    for k in range(24):
        a = k / 24 * math.tau
        tube([(q * math.cos(a), q * math.sin(a), par(q) + .012) for q in np.linspace(.4, r, 9)], .012, steel, res=1)
        tube([(q * math.cos(a), q * math.sin(a), par(q) - .2 - .25 * (1 - q / r)) for q in np.linspace(.5, r, 6)], .03, steel, res=1)
    for q in (1.6, 3.1): tube([(q * math.cos(a), q * math.sin(a), par(q) + .015) for a in np.linspace(0, math.tau, 60, endpoint=False)], .012, steel, cyclic=True, res=1)
    tube([(r * math.cos(a), r * math.sin(a), par(r)) for a in np.linspace(0, math.tau, 72, endpoint=False)], .06, brass, cyclic=True, res=2)
    for k in range(3): a = k / 3 * math.tau + .5; rod((3.0 * math.cos(a), 3.0 * math.sin(a), par(3.0)), (.12 * math.cos(a), .12 * math.sin(a), 3.5), .04, steel)
    lathe([(.04, 3.2), (.30, 3.3), (.32, 3.7), (.1, 3.95), (.001, 3.97)], brass, seg=20); ball((0, 0, 3.22), .13, warm)
    rod((0, 0, -1.2), (0, 0, .1), .55, steel, .8, 20)
    e = bpy.data.objects.new('dish', None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}: o.parent = e
    e.location = (cx, cy, 4.1); e.rotation_euler = Vector((-.52, -.42, .74)).to_track_quat('Z', 'Y').to_euler()
    for sx in (-1, 1): box((cx + sx * .95, cy, 3.1), (.22, .9, 1.7), steel, .04)
    letters('Contact', -6.1, 119.8, 1.55)
    standing(2.6, 118.2)
    rock(10, 118, .5); rock(-6, 126, .4)


# ---------- hidden: a garden behind the town wall, its gate on the far side ----------
def garden():
    gx, gy = GARDEN; z0, h, a = .30, 3.1, 5.
    for x0, x1, y in ((gx - a, gx + a, gy - a), (gx - a, gx - 1.9, gy + a), (gx + 1.9, gx + a, gy + a)):
        box(((x0 + x1) / 2, y, z0 + h / 2 - .4), (x1 - x0 + .5, .5, h + .8), wallB, .05); merlons(x0, x1, y, z0 + h, wallB, .5, .3); box(((x0 + x1) / 2, y, z0 + h - .25), (x1 - x0 + .56, .58, .09), trim, .012)
    for sx in (-1, 1): box((gx + sx * a, gy, z0 + h / 2 - .4), (.5, a * 2, h + .8), wallB, .05); merlons(gy - a, gy + a, gx + sx * a, z0 + h, wallB, .5, .3, axis='y'); box((gx + sx * a, gy, z0 + h - .25), (.58, a * 2, .09), trim, .012)
    plate(rect(-1.95, 1.95, -.6, h + .7), [horseshoe(.95, 1.6, z0=-.599)], .62, wallB, (gx, gy + a, z0), bev=.03); merlons(gx - 1.95, gx + 1.95, gy + a, z0 + h + .7, wallB, .5, .3)
    for s in (-1, 1): ring(.95, 1.6, .12, .08, trim, (gx, gy + a + s * .33, z0)); ring(1.07, 1.6, .24, .05, zel, (gx, gy + a + s * .33, z0))
    # inside: a ring of stones around the sword, a pool, three cloths on the wall
    grey = earth('old stone', (.20, .17, .20), (.34, .29, .32))
    lathe([(.001, .05), (2.1, .05), (2.2, 0), (2.2, -.2)][::-1], grey, (gx + 1.9, gy + .4, z0), 40)
    for k in range(5): q = k / 5 * 1.5 + .25; box((gx + .25 + .9 * (1 - q) * .3, gy + a - .7 - k * .78, z0 + .015), (.72 - .06 * (k % 2), .52, .07), grey, .03, (0, 0, .2 * math.sin(k * 2.1)))
    lathe([(1.15, -.2), (1.15, .26), (1.05, .30), (.9, .30), (.88, .12), (.001, .12)], zelw, (gx + 2.6, gy - 3.0, z0), 8, smooth=False); lathe([(.001, .22), (.9, .22)], mat('dark water', (.012, .05, .10), .1), (gx + 2.6, gy - 3.0, z0), 24)
    for x, y, s in ((gx + 4.1, gy + 3.9, 1.2), (gx - 4.0, gy + 3.9, 1.2), (gx + 4.2, gy - 1.3, 1.)): lantern((x, y, z0 + .14), s, 150)
    for x, y, s, q in ((gx - 1.4, gy + 4.3, .8, 1), (gx + 4.3, gy + 2.6, .7, 2)): pot((x, y, z0), s, clay[q])
    light('POINT', (gx - 1.2, gy - .6, z0 + 1.7), 130, (.72, .50, 1.), .8); light('POINT', (gx + 1.9, gy + .4, z0 + 2.6), 120, (1., .62, .38), .5)
    # the old tree, older than the town
    bark = mat('wisteria bark', (.15, .085, .075), .95); n, b, t = nodes(bark); bump(n, b, n('TexNoise', {'Vector': n('Mapping', {'Vector': n('TexCoord').outputs['Object'], 'Scale': (9, 9, 1.5)}).outputs[0], 'Scale': 2., 'Detail': 7.}).outputs[0], .8, .05)
    tx, ty = gx - 2.1, gy - 1.6
    for k in range(4):  # trunks wound around each other
        p = [(tx + (.26 - .05 * q) * math.cos(q * 2.4 + k * math.pi / 2) + .12 * math.sin(q * 1.3), ty + (.26 - .05 * q) * math.sin(q * 2.4 + k * math.pi / 2), z0 - .2 + q * 1.22) for q in np.linspace(0, 3.35, 18)]
        tube(p, .16, bark, res=3)
    top = Vector((tx, ty, z0 + 3.85))
    for k, (ax, ay) in enumerate(ARMS): tube([top + Vector((ax * q, ay * q, .55 * math.sin(q * 2.6) + .12 * math.sin(q * 9 + k))) for q in np.linspace(0, 1, 12)], .075, bark, res=2)


ARMS = [(2.9 * math.cos(a), 2.7 * math.sin(a)) for a in np.linspace(.3, .3 + math.tau, 9, endpoint=False)]


def wisteria():
    """Hanging flowers, one mesh for each cluster so the wind moves them apart."""
    rnd = random.Random(4); gx, gy = GARDEN; tx, ty, z0 = gx - 2.1, gy - 1.6, .30
    tones = [mat('petal %d' % i, c, .8, emit=c, power=p) for i, (c, p) in enumerate([((.24, .07, .52), .16), ((.38, .15, .68), .18), ((.56, .30, .80), .16)])]; leaf = mat('wisteria leaf', (.10, .16, .06), .7)
    for (ax, ay) in ARMS:
        for q in np.linspace(.22, 1.04, 8):
            for _ in range(3):
                x, y = tx + ax * q + rnd.gauss(0, .30), ty + ay * q + rnd.gauss(0, .30); z = z0 + 3.9 + .55 * math.sin(min(1, q) * 2.6); long = rnd.uniform(.7, 1.45); v, f, kinds = [], [], []
                for i in range(int(long * 46)):
                    s = i / (long * 46); r = .15 * (1 - s) ** .7 + .012; az = i * 2.4; c = Vector((x + r * math.cos(az), y + r * math.sin(az), z - s * long)); e = .060 * (1.15 - s * .6)
                    d = Vector((math.cos(az), math.sin(az), -.5)).normalized(); w = d.cross(Vector((0, 0, 1))).normalized(); b0 = len(v); v += [c - w * e, c + d * e * 1.3 - Vector((0, 0, e * .5)), c + w * e, c - d * e * .4 + Vector((0, 0, e * .7))]; f.append((b0, b0 + 1, b0 + 2, b0 + 3)); kinds.append(min(2, int(s * 3 + rnd.random() * .8)))
                for _ in range(5):
                    c = Vector((x + rnd.gauss(0, .2), y + rnd.gauss(0, .2), z + rnd.uniform(0, .2))); d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.4, .3))).normalized() * .24; w = d.cross(Vector((0, 0, 1))).normalized() * .05; b0 = len(v); v += [c, c + d * .5 + w, c + d, c + d * .5 - w]; f.append((b0, b0 + 1, b0 + 2, b0 + 3)); kinds.append(3)
                me = mesh('blossom', v, f); [me.materials.append(m) for m in (*tones, leaf)]; me.polygons.foreach_set('material_index', kinds); obj('blossom', me)
    for k, m in enumerate(CLOTHS): carpet(gx - .9 + k * 1.75, gy - 5 + .31, z0 + 2.55, 1.35, 1.75, m, .03)


def street():
    """What people left outside: a stall, the dyers' vats, a corner to read in."""
    on = lambda x, y: (x, y, height(x, y) - .01)
    placed(on(-5.4, 42.4), .62, souk)
    strung((-6.15, 47.6, 6.4), (3.15, 45.9, 6.0), 6, 1.1); strung((-6.2, 49.0, 7.4), (6.6, 50.4, 7.6), 7, 1.3)
    placed(on(8.2, 63.6), -.22, vats); placed(on(-4.6, 100.6), .35, nook)


PALMS = [(-5.0, 18.5, 5.4, .9), (-7.4, 20.6, 4.2, -.6), (8.6, 22.6, 6.2, -.9), (10.6, 20.5, 4.6, .7), (12.5, 66.8, 5.2, .6), (-12, 68, 4.6, .8)]
RUGS = [(-9.6, 4.0, 1.7, 2.9, 0), (-12.2, 4.1, 1.6, 2.5, 1), (-14.8, 4.0, 1.7, 2.8, 2), (10.2, 3.9, 1.6, 2.6, 3)]


def wind():
    """Everything that moves in the wind, kept apart so the page can bend it."""
    for x, y, h, t in PALMS: palm(x, y, height(x, y) - .2, h, t)
    for x, z, w, h, k in RUGS: carpet(x, 12.16, z, w, h, rugs[k])
    wisteria()
    bougainvillea(13.4, 12.30, 4.35, 1.9, 2.5, 3); bougainvillea(-27.0, 12.3, 4.4, 2.2, 2.4, 5); bougainvillea(-5.9, 71.62, 3.05, 1.15, 1.5, 8, .3)


desert()
section('about', about); section('projects', projects); section('skills', skills)
section('writing', writing); section('contact', contact); section('garden', garden); section('wind', wind); section('souk', street)

# ---------- light ----------
w = bpy.data.worlds.new('sky'); S.world, w.use_nodes = w, True
t = w.node_tree; n, bg = N(t), t.nodes['Background']
z = n('SeparateXYZ', {0: n('TexCoord').outputs['Generated']}).outputs[2]
t.links.new(n.ramp(z, [(.0, (.84, .38, .20)), (.12, (.48, .20, .27)), (.32, (.16, .105, .34)), (.7, (.05, .055, .20))]), bg.inputs[0])
bg.inputs[1].default_value = 1.2
SUN = Vector((.80, .50, -.36))
light('SUN', (0, 0, 0), 5.6, (1., .65, .36), angle=math.radians(1.4)).rotation_euler = SUN.to_track_quat('-Z', 'Y').to_euler()

# the page walks on the same dunes: one height per metre, in centimetres
if not ONLY or 'ground' in ONLY:
    OUT.mkdir(parents=True, exist_ok=True)
    np.array([[round(height(x, y) * 100) for x in range(-40, 41)] for y in range(-44, 165)], np.int16).tofile(OUT / 'heights.bin')

if 'map' in ONLY:
    c = camera((0, 60, 200), (0, 60, 0), 50); c.data.type, c.data.ortho_scale = 'ORTHO', 192; c.rotation_euler = (0, 0, 0)
    S.render.resolution_x, S.render.resolution_y, S.cycles.samples = 512, 1536, 96
    render(OUT / 'map-anas.png'); sys.exit()

if 'look' in ONLY:
    S.cycles.samples = 48
    c = camera((0, 0, 0), (0, 1, 0), 24)
    for i, (a, b) in enumerate((((6, 30, 3), (1, 12, 3)), ((-14, 62, 4), (6, 45, 5)), ((4, 88, 3), (5, 70, 2)), ((14, 112, 4), (5, 98, 3)), ((-12, 2, 3), (-40, 60, 6)), ((-15.5, 29, 2.4), (-17, 19, 1.9)), ((-14.2, 24.2, 2), (-18, 17, 1.8)), ((-1, 22, 2.5), (-16, 20, 2)), ((9, 33, 2.2), (14, 47, 3)), ((-1.6, 37.2, 2.1), (-5.2, 42.6, 1.2)), ((4.6, 59.0, 2.3), (8.2, 63.8, .7)), ((-1.2, 96.6, 1.9), (-4.6, 100.6, .5)), ((-.4, 36.5, 2), (-.6, 48, 5.5)), ((7.5, 5.5, 2), (12.5, 12, 3)), ((1, 11, 2.2), (6, 22, 4.5)))):
        c.location = a; aim(c, b); render(OUT / f'back-{i}.png')
    sys.exit()

if 'preview' in ONLY:
    S.cycles.samples = 48
    c = camera((0, 0, 0), (0, 1, 0), 36 * .5 / math.tan(math.radians(31.5)))
    for i, y in enumerate((-7, 2.5, 31, 61, 89, 113)):
        c.location = (-.1, y - 10.5, 2.5); aim(c, (1.3, y + 5, 3.1)); render(OUT / f'look-{i}.png')
    sys.exit()

# ---------- bake ----------
parts = realize()
# Zellige outdoors is drawn by the page, sharp at any distance: its bake only holds the light that falls on it.
glaze = mat('tile light', (.5, .5, .5), .3)
for i, (name, me, g) in enumerate(parts):
    if me.materials and all(m in (zel, zelw) for m in me.materials):
        for k in range(len(me.materials)): me.materials[k] = glaze
        parts[i] = (name, me, 'tiles')
lamps = [o for o in bpy.data.objects if o.type == 'LIGHT']
for o in list(bpy.data.objects):
    if o.type not in {'LIGHT'}: bpy.data.objects.remove(o)


def near(x, y):
    d = max(0, abs(x) - 5)
    return 1 / (1 + d / 9 + max(0, -10 - y) / 8)


def density(c, size):
    """Tiles around doors and patterned cloth get more, since everybody walks up to them."""
    thin, long = size.min(), size.max()
    ring = .07 < size[1] < .25 and 1.3 < size[0] < 3.2 and 1.5 < size[2] < 3.2
    glow = size[1] < .035 and 1. < size[0] < 1.6  # hidden behind the view of its room
    return near(c[0], c[1]) * (.2 if glow else .55 if c[2] > 7.5 and long < 4 else 9. if ring else 2.4 if thin < .2 and 1.2 < long < 3.4 else 1. if long > .3 else .6)


def door_density(c, size): return .3 if size.max() < .1 else 1.


def flutter(co):
    """How far the wind may push each point, and a phase so neighbours differ."""
    x, y = co[:, 0].mean(), co[:, 1].mean(); cloth = (abs(y - 12.16) < .5 and (abs(x) < 16 or abs(x + 27) < 3)) or (abs(y - 71.5) < .5 and abs(x + 5.9) < 2) or (abs(x - GARDEN[0]) < 6 and abs(y - GARDEN[1]) < 6)
    top, low = co[:, 2].max(), co[:, 2].min()
    # a palm moves at the tips of its fronds, never at the trunk or the dates
    r = np.hypot(co[:, 0] - x, co[:, 1] - y); k = (top - co[:, 2]) / max(.1, top - low) if cloth else (r / max(.1, r.max())) ** 2 * (r.max() > 1.2)
    return np.stack([k * (.5 if cloth else 1), np.full(len(co), (co[:, 0].mean() * .37) % 1)], 1)


SIZES = dict(ground=(4096, 160), far=(2048, 160), about=(4096, SPP), projects=(4096, SPP), doors=(2048, SPP), tiles=(1024, SPP), skills=(2048, SPP), writing=(2048, SPP), contact=(2048, SPP), wind=(2048, SPP), garden=(2048, SPP), souk=(2048, SPP))
made = {}
for g in SIZES: made[g] = join(g, [p for p in parts if p[2] == g], door_density if g in ('doors', 'tiles') else density, sway=flutter if g == 'wind' else None,
                         hidden=(lambda c, n: buried(c, n) | (n[:, 1] > .9)) if g in ('doors', 'tiles') else None)  # the backs of rings and steps face the wall
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'doorways.json').write_text('[' + ',\n'.join(str([round(x, 3), round(z, 3), round(-y, 3), round(w, 3), round(s, 3), round(t, 3)]) for x, y, z, w, s, t in DOORWAYS) + ']\n')
for g, (size, spp) in SIZES.items():
    if ONLY and g not in ONLY: continue
    o, verts = made[g]; unwrap(o, verts); bake(o, size, spp, OUT / f'{g}.png'); export([o], OUT / f'{g}.glb')
