"""The rooms behind the doors, one scene each, with their light baked in.

blender --factory-startup -b -P rooms.py -- out_folder samples room [preview]
The door is at the origin and the room opens toward +y, which is the page's -z.
Positions of things the visitor can use are repeated in components/worlds/model/rooms.ts.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
from medina import *
from bake import *

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT, SPP, ROOM, PREVIEW = Path(ARGS[0]), int(ARGS[1]), ARGS[2], 'preview' in ARGS
S = setup(1600, 900, 96, exposure=0)
for m in (brass, iron): m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0
brass.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.50, .25, .06, 1)
R.seed(5)

plaster = earthen('room plaster', (.58, .44, .34), (.70, .55, .43))
cream = mat('paper', (.74, .64, .48), .9)
dusk = mat('dusk', (.5, .2, .3), emit=(1, .34, .30), power=1.1)
T = 3  # how far behind a wall things still belong to the room


def wall(a, b, h, m, thick=.5):
    """A straight wall from a to b. The room lies on its left."""
    a, b = Vector((*a, 0)), Vector((*b, 0)); d = b - a; out = Vector((d.y, -d.x, 0)).normalized() * thick / 2
    c = (a + b) / 2 + out; box((c.x, c.y, h / 2 - .1), (d.length + thick * 2, thick, h + .2), m, 0, (0, 0, math.atan2(d.y, d.x)))


def square(w, d, h, m, dado=zel, floor=None, ceiling=True):
    for a, b in (((-w / 2, 0), (w / 2, 0)), ((w / 2, 0), (w / 2, d)), ((w / 2, d), (-w / 2, d)), ((-w / 2, d), (-w / 2, 0))): wall(a, b, h, m)
    box((0, d / 2, -.15), (w + .2, d + .2, .3), floor or floor_t, 0)
    if dado:
        side = (w / 2 - 1.2)  # the fourth wall has the door
        for x, y, sx, sy in ((-w / 2 + .03, d / 2, .06, d), (w / 2 - .03, d / 2, .06, d), (0, d - .03, w, .06), (-1.2 - side / 2, .03, side, .06), (1.2 + side / 2, .03, side, .06)):
            box((x, y, .62), (sx, sy, 1.24), dado, 0); box((x, y, 1.29), (sx + .06, sy + .06, .10), wood, .012)
    if ceiling:
        box((0, d / 2, h + .12), (w, d, .12), wood, 0)
        for y in np.arange(.5, d, .74): box((0, y, h - .02), (w, .16, .22), wood, .015)
        for sx in (-1, 1): box((sx * (w / 2 - .10), d / 2, h - .22), (.2, d, .26), trim, .02)
        for y in (.1, d - .1): box((0, y, h - .22), (w, .2, .26), trim, .02)


def doorway(y=0., w=.85, spring=1.6):
    """The way out, with the evening behind it."""
    plate(horseshoe(w, spring), [], .03, dusk, (0, y + .05, 0), bev=0)
    for r, t, m in ((w, .14, trim), (w + .14, .26, zelw)): ring(r, spring, t, .12, m, (0, y + .08, 0))


def frame(at, yaw, w, h, m=wood):
    """An empty frame. The page hangs its own picture in it."""
    r = Matrix.Rotation(yaw, 4, 'Z'); P = lambda x, y, z: Vector(at) + r @ Vector((x, y, z)); e = (0, 0, yaw)
    box(P(0, .03, 0), (w, .03, h), cream, 0, e)
    for s in (-1, 1):
        box(P(s * (w / 2 + .05), 0, 0), (.13, .10, h + .23), m, .02, e); box(P(0, 0, s * (h / 2 + .05)), (w + .23, .10, .13), m, .02, e)
        box(P(s * (w / 2 + .0), -.02, 0), (.03, .06, h), brass, .008, e); box(P(0, -.02, s * h / 2), (w, .06, .03), brass, .008, e)
    spot = light('AREA', P(0, -1.5, h / 2 + 1.0), 26, (1, .70, .42), .5); aim(spot, P(0, 0, 0))


def rugs_on(*spots):
    for x, y, w, h, k, a in spots:
        before = set(bpy.data.objects); carpet(0, 0, 0, w, h, rugs[k], .015)
        for o in set(bpy.data.objects) - before:
            if o.name.startswith('rod'): bpy.data.objects.remove(o); continue
            o.rotation_euler = (-math.pi / 2, 0, a); o.location = (x - math.sin(a) * -h / 2, y - h / 2 * math.cos(a) + h * math.cos(a), .03)


def niche(x, y, z, yaw, w, spring, deep=.34):
    """A lit hollow in the wall."""
    r = (math.pi / 2, 0, yaw); n_ = Vector((math.sin(yaw), -math.cos(yaw), 0)); at = Vector((x, y, z)) + n_ * .06
    ring(w, spring, .10, .14, trim, at); bpy.context.scene.objects[-1].rotation_euler = r
    ring(w + .10, spring, .16, .08, zelw, at); bpy.context.scene.objects[-1].rotation_euler = r


def sunbeam(d, power, color=(1., .62, .36), angle=1.2):
    light('SUN', (0, 0, 0), power, color, angle=math.radians(angle)).rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler()


def bench(x, y, w, yaw=0):
    e = (0, 0, yaw); box((x, y, .42), (w, .5, .07), wood, .02, e); r = Matrix.Rotation(yaw, 4, 'Z')
    for s in (-1, 1): p = Vector((x, y, .2)) + r @ Vector((s * (w / 2 - .12), 0, 0)); box(p, (.08, .44, .42), wood, .015, e)
    q = box((x, y, .50), (w * .96, .46, .12), rugs[1], .05, e)


# ---------- About: the hall of the gate ----------
def about():
    w, d, h = 9.6, 11., 5.2
    square(w, d, h, plaster, ceiling=False); doorway()
    # cedar ceiling around an open court roof
    for x0, x1, y0, y1 in ((-w / 2, w / 2, 0, 3.6), (-w / 2, w / 2, 7.4, d), (-w / 2, -1.9, 3.6, 7.4), (1.9, w / 2, 3.6, 7.4)):
        box(((x0 + x1) / 2, (y0 + y1) / 2, h + .12), (x1 - x0, y1 - y0, .12), wood, 0)
        for y in np.arange(y0 + .35, y1, .74): box(((x0 + x1) / 2, y, h - .02), (x1 - x0, .15, .2), wood, .012)
    for s in (-1, 1): box((s * 1.9, 5.5, h + .1), (.2, 4., .7), trim, .02); box((0, 5.5 + s * 1.9, h + .1), (4., .2, .7), trim, .02)
    for sx in (-1, 1):
        for y in (3.6, 7.4):
            x = sx * 1.95  # the four columns of the court
            lathe([(.24, 0), (.24, .12), (.17, .2), (.15, .3), (.14, 3.1), (.18, 3.2), (.16, 3.28), (.3, 3.7), (.3, 3.8)], trim, (x, y, 0), 20)
            box((x, y, 4.1), (.62, .62, .6), trim, .03); box((x, y, 4.75), (.46, .46, .9), plaster, .03)
    for y in (3.6, 7.4): plate(rect(-1.75, 1.75, 3.8, h), [horseshoe(1.35, 3.2, z0=3.799)], .26, trim, (0, y, 0), bev=.01)
    lathe([(1.0, 0), (1.0, .3), (1.1, .34), (1.1, .42), (.86, .42), (.84, .2), (.01, .2)], zel, (0, 5.5, 0), 8, smooth=False)
    lathe([(.001, .34), (.85, .34)], mat('still water', (.015, .12, .14), .1), (0, 5.5, 0), 32)
    lathe([(.001, .012), (1.72, .012), (1.75, 0)][::-1], zel, (0, 5.5, 0), 8, smooth=False)  # the only tiles on the floor
    frame((0, d - .12, 2.75), 0, 2.7, 1.9)
    for s in (-1, 1):
        for y in (3.3, 7.7): frame((s * (w / 2 - .12), y, 2.55), -s * math.pi / 2, 2.1, 1.5)
        lantern((s * 3.4, 5.5, 3.1), 1.5, 120, 1.7); bench(s * 4.2, 5.5, 1.5, math.pi / 2)
        pot((s * 4.2, 10.3, 0), 1.2, clay[(s + 1) // 2]); pot((s * 4.1, .8, 0), .9, clay[2])
    lantern((0, 9.2, 3.5), 1.3, 90, 1.3); lantern((0, 1.9, 3.6), 1.3, 90, 1.2)
    rugs_on((0, 2.5, 1.7, 2.6, 1, 0), (0, 8.9, 2.6, 1.9, 2, 0))
    light('AREA', (0, 5.5, 5.6), 380, (.95, .62, .60), 3.2, (0, 0, 0)); sunbeam((.42, .30, -.86), 11.)


# ---------- Projects: the gallery in the first tower ----------
def projects():
    w, d, h = 10., 18., 8.4
    square(w, d, h, wallA, zelw); doorway()
    for s in (-1, 1):
        for i, y in enumerate((2.9, 5.9, 8.9, 11.9, 14.9)):
            frame((s * (w / 2 - .12), y, 2.55), -s * math.pi / 2, 1.75, 1.75); niche(s * (w / 2), y, 1.3, -s * math.pi / 2, 1.25, 1.55)
            if i < 4: lantern((s * (w / 2 - .45), y + 1.5, 2.9), 1.1, 46, .3)
        for y in (4.4, 7.4, 10.4, 13.4):
            z = 5.2; plate(horseshoe(.34, .8), [], .03, window, (s * (w / 2 - .03), y, z), (math.pi / 2, 0, -s * math.pi / 2), bev=0)
            ring(.34, .8, .10, .10, trim, (s * (w / 2 - .05), y, z)); bpy.context.scene.objects[-1].rotation_euler = (math.pi / 2, 0, math.pi / 2)
            a = light('AREA', (s * (w / 2 - .4), y, 5.9), 60, (1, .52, .25), .7); aim(a, (0, y, 1.5))
    for x in (-2.1, 2.1): frame((x, d - .12, 2.55), 0, 1.75, 1.75); niche(x, d, 1.3, 0, 1.25, 1.55)
    for y in (3.0, 7.0, 11.0, 15.0):
        for k in range(12):  # a wheel of small lamps
            a = k / 12 * math.tau; ball((1.1 * math.cos(a), y + 1.1 * math.sin(a), 4.9), .05, warm, seg=10)
        tube([(1.1 * math.cos(a), y + 1.1 * math.sin(a), 4.84) for a in np.linspace(0, math.tau, 40, endpoint=False)], .035, brass, cyclic=True, res=2)
        for k in range(4): a = k / 4 * math.tau; rod((1.1 * math.cos(a), y + 1.1 * math.sin(a), 4.84), (0, y, 6.2), .012, iron, seg=6)
        rod((0, y, 6.2), (0, y, h), .016, iron, seg=6); light('POINT', (0, y, 4.8), 210, (1, .56, .27), .6)
    bench(0, 9, 2.2, math.pi / 2); pot((-4.3, .8, 0), 1.2, clay[0]); pot((4.2, .9, 0), 1.4, clay[1]); pot((0, 17.3, 0), 1.5, clay[3])
    rugs_on((0, 3.4, 1.9, 3.1, 1, 0), (0, 14.6, 1.9, 3.1, 3, 0))


# ---------- Skills: seven chests under a dome of stars ----------
CHESTS = [(4.15 * math.sin(a), 6.1 + 4.15 * math.cos(a), a) for a in (math.radians(q) for q in (-126, -84, -42, 0, 42, 84, 126))]


def skills():
    r, h, c = 5.9, 3.3, (0, 6.1, 0)
    lathe([(r, h), (r, 0)], plaster, c, 72); lathe([(r - .05, 1.3), (r - .05, 0)], zel, c, 72)
    lathe([(r - .02, 1.38), (r - .12, 1.36), (r - .12, 1.28), (r - .02, 1.27)], wood, c, 72); lathe([(r, h + .12), (r - .22, h + .06), (r - .22, h - .1), (r, h - .2)], trim, c, 72)
    lathe([(r + .3, 0), (.001, 0)], floor_t, c, 72)
    dome = lathe([(r * math.cos(a), r * .74 * math.sin(a)) for a in np.linspace(0, math.pi / 2 - .004, 26)][::-1], plaster, (0, 6.1, h), 72, 'dome')
    mod(dome, 'SOLIDIFY', thickness=.22, offset=-1)
    bm = bmesh.new()
    for el, count, size in ((1.571, 1, .5), (1.26, 7, .30), (1.0, 12, .27), (.74, 16, .22), (.48, 20, .17)):
        for k in range(count):
            a = (k + (.5 if count == 12 else 0)) / count * math.tau; p = Vector((r * math.cos(el) * math.cos(a), r * math.cos(el) * math.sin(a), r * .74 * math.sin(el)))
            q = p.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
            low, top = [], []
            for i in range(16):
                b = i / 16 * math.tau; s = size * (1 if i % 2 == 0 else .62); v = Vector((s * math.cos(b), s * math.sin(b), 0))
                low.append(bm.verts.new(p + q @ (v - Vector((0, 0, .7))))); top.append(bm.verts.new(p + q @ (v + Vector((0, 0, .7)))))
            bm.faces.new(low[::-1]); bm.faces.new(top)
            for i in range(16): bm.faces.new((low[i], low[(i + 1) % 16], top[(i + 1) % 16], top[i]))
    me = bpy.data.meshes.new('stars'); bm.to_mesh(me); cut = obj('stars', me, plaster, (0, 6.1, h)); cut.hide_render = True; cut.display_type = 'WIRE'
    mod(dome, 'BOOLEAN', object=cut, operation='DIFFERENCE', solver='EXACT')
    doorway(.44)
    for i, (x, y, a) in enumerate(CHESTS):
        lathe([(.001, .42), (.86, .42), (.92, .38), (.92, .32), (.86, .28), (.86, 0)][::-1], [zelw, zel][i % 2], (x, y, 0), 8, smooth=False)
        q = math.sin(a) * 5.55, 6.1 + math.cos(a) * 5.55
        if i != 3: lantern((q[0] * .985, 6.1 + (q[1] - 6.1) * .985, 2.35), 1.1, 42, .2)
    lantern((0, 11.4, 2.35), 1.1, 42, .2)
    lathe([(.001, .035), (1.9, .035), (1.95, 0)][::-1], zel, c, 16, smooth=False)
    for a in (2.62, -2.62): pot((math.sin(a) * 5.1, 6.1 + math.cos(a) * 5.1, 0), 1.2, clay[1 if a > 0 else 0])
    light('POINT', (0, 6.1, 3.0), 520, (1, .58, .34), 1.2)
    sunbeam((.36, .22, -.9), 44., (1., .66, .42), .9)


# ---------- Writing: the library in the books ----------
LECTERNS = [(-3.0, 4.6, .95), (-1.75, 7.0, .5), (0, 7.9, 0), (1.75, 7.0, -.5), (3.0, 4.6, -.95)]


def writing():
    w, d, h = 9., 11., 5.0
    oak = wood
    square(w, d, h, plaster, None, oak); doorway()
    hides = [mat('spine %d' % i, c, .75) for i, c in enumerate([(.30, .045, .03), (.03, .13, .09), (.04, .06, .18), (.42, .20, .05), (.16, .04, .09), (.02, .15, .17), (.55, .42, .26), (.10, .035, .02)])]

    def shelf(x0, x1, at, yaw):
        r = Matrix.Rotation(yaw, 4, 'Z'); P = lambda x, y, z: Vector(at) + r @ Vector((x, y, z)); e = (0, 0, yaw); mid, n_ = (x0 + x1) / 2, x1 - x0
        box(P(mid, .17, 2.1), (n_, .03, 4.2), oak, 0, e)
        for q in np.arange(0, 4.3, .6): box(P(mid, 0, .05 + q), (n_, .36, .05), oak, .008, e)
        k = round(n_ / 1.2)
        for i in range(k + 1): box(P(x0 + n_ * i / k, 0, 2.1), (.06, .38, 4.2), oak, .01, e)
        for q in np.arange(0, 4.1, .6):
            for i in range(k):
                x, end = x0 + n_ * i / k + .05, x0 + n_ * (i + 1) / k - .05
                if R.random() < .06: pot(P((x + end) / 2, 0, q + .08), .42, clay[R.randrange(4)]); continue
                while x < end - .03:
                    t_, hh = R.uniform(.035, .085), R.uniform(.34, .49)
                    if x + t_ > end: break
                    if R.random() < .05: x += R.uniform(.05, .2); continue
                    lean = R.uniform(-.10, .10) if R.random() < .12 else 0
                    box(P(x + t_ / 2, .02, q + .08 + hh / 2), (t_ * .94, R.uniform(.20, .27), hh), hides[R.randrange(8)], 0, (0, lean, yaw)); x += t_
    shelf(-w / 2, w / 2, (0, d - .2, 0), 0); shelf(1.1, d - .4, (-w / 2 + .2, 0, 0), math.pi / 2); shelf(-(d - .4), -1.1, (w / 2 - .2, 0, 0), -math.pi / 2)
    for x, y, a in LECTERNS:
        r = Matrix.Rotation(a, 4, 'Z'); P = lambda u, v, z: Vector((x, y, 0)) + r @ Vector((u, v, z)); e = (0, 0, a)
        lathe([(.34, 0), (.34, .05), (.10, .12), (.07, .3), (.06, .9), (.10, 1.0)], oak, (x, y, 0), 16)
        tilt = (math.radians(32), 0, a); box(P(0, 0, 1.08), (.98, .66, .05), oak, .012, tilt); box(P(0, -.30, .93), (.98, .05, .09), oak, .01, tilt)
        for s in (-1, 1): box(P(s * .215, .0, 1.125), (.43, .56, .05), cream, .012, tilt)
        lantern(P(.62, .25, 1.42), .7, 22, .0); rod(P(.62, .25, 0), P(.62, .25, 1.36), .018, brass, seg=8); light('POINT', P(0, -.2, 1.9), 9, (1, .66, .38), .2)
    for y in (3.0, 8.6): lantern((0, y, 3.5), 1.7, 620, 1.1)
    light('AREA', (0, 5.5, 4.5), 330, (1, .66, .38), 5., (0, 0, 0)); a, b_ = Vector((-3.9, 8.4, 0)), Vector((-4.1, 8.4, 4.1))
    for s in (-.22, .22): rod(a + Vector((.35, s, 0)), b_ + Vector((.1, s, 0)), .03, brass)
    for i in range(1, 12): c = (a + Vector((.35, 0, 0))).lerp(b_ + Vector((.1, 0, 0)), i / 12); rod(c - Vector((0, .22, 0)), c + Vector((0, .22, 0)), .018, brass, seg=8)
    for x, y, n_ in ((-3.6, 2.2, 6), (3.5, 8.9, 8), (2.7, 9.3, 4)):
        z = .01
        for k in range(n_): hh = R.uniform(.05, .10); box((x + R.uniform(-.04, .04), y + R.uniform(-.04, .04), z + hh / 2), (.46, .33, hh), hides[R.randrange(8)], .01, (0, 0, R.uniform(-.5, .5))); z += hh
    rugs_on((0, 3.9, 2.3, 3.7, 0, 0))


# ---------- Contact: the desk under the dish ----------
def contact():
    r, h, c = 4.9, 4.2, (0, 5.0, 0)
    lathe([(1.35, 7.4), (1.5, 6.6), (r, h), (r, 0)], plasterC := plaster, c, 8, rot=(0, 0, math.pi / 8), smooth=False)
    lathe([(r - .05, 1.24), (r - .05, 0)], zelw, c, 8, rot=(0, 0, math.pi / 8), smooth=False); lathe([(r - .0, 1.34), (r - .14, 1.32), (r - .14, 1.24), (r - .0, 1.22)], wood, c, 8, rot=(0, 0, math.pi / 8), smooth=False)
    lathe([(r + .3, 0), (.001, 0)], floor_t, c, 8, rot=(0, 0, math.pi / 8)); doorway(.64)
    lathe([(1.46, 6.62), (1.46, 6.5), (1.72, 6.34), (1.72, 6.5)], brass, c, 48)
    for k in range(8):
        a = (k + .5) / 8 * math.tau; rod((4.52 * math.cos(a), 5 + 4.52 * math.sin(a), 4.2), (1.5 * math.cos(a), 5 + 1.5 * math.sin(a), 6.5), .08, wood)
    # the desk, a chair, ink and paper
    x, y = 0, 5.6; box((x, y, .82), (2.3, 1.05, .08), wood, .02); box((x, y, .72), (2.1, .9, .14), wood, .01)
    for sx in (-1, 1):
        for sy in (-1, 1): rod((x + sx * 1.0, y + sy * .42, 0), (x + sx * 1.0, y + sy * .42, .74), .045, wood, .06)
    box((x, y - .10, .868), (.62, .80, .012), cream, 0, (0, 0, .04))
    lathe([(.055, 0), (.07, .02), (.07, .06), (.03, .08), (.03, .10)], teal, (.62, 5.75, .86), 16); rod((.62, 5.75, .93), (.74, 5.80, 1.25), .006, cream, .022, 6)
    for k in range(5): box((-.78, 5.75, .875 + k * .014), (.36, .25, .012), [cream, trim][k % 2], 0, (0, 0, R.uniform(-.2, .2)))
    lantern((-.92, 5.95, .98), .95, 60); lantern((2.9, 8.0, 2.6), 1.4, 100, .6); lantern((-2.9, 8.0, 2.6), 1.4, 100, .6); lantern((2.7, 2.2, 2.6), 1.2, 60, .6); lantern((-2.7, 2.2, 2.6), 1.2, 60, .6)
    # the receiver: coils and dials, wired to the dish above
    steel = mat('steel', (.34, .28, .24), .6); cx, cy = 0, 8.9
    box((cx, cy, 1.0), (2.6, .7, 2.0), wood, .04); box((cx, cy - .36, 1.2), (2.3, .04, 1.3), steel, .02)
    for i in range(3):
        g = (cx - .75 + i * .75, cy - .39, 1.5); lathe([(.001, 0), (.27, 0), (.27, .03)], cream, g, 32, rot=(math.pi / 2, 0, 0)); ring_ = tube([(g[0] + .28 * math.cos(a), g[1] - .02, g[2] + .28 * math.sin(a)) for a in np.linspace(0, math.tau, 32, endpoint=False)], .025, brass, cyclic=True, res=2)
        rod((g[0], g[1] - .04, g[2]), (g[0] + .16 * math.cos(2 - i * .6), g[1] - .04, g[2] + .18 * math.sin(2 - i * .6)), .01, iron, seg=6)
    for i in range(7): ball((cx - .9 + i * .3, cy - .40, .88), .035, [warm, teal][i % 3 > 0], seg=12); rod((cx - .9 + i * .3, cy - .39, .68), (cx - .9 + i * .3, cy - .46, .70), .022, brass)
    for s in (-1, 1):
        tube([(s * .8 + .16 * math.cos(a), cy + .16 * math.sin(a), 2.05 + a * .018) for a in np.linspace(0, 60, 260)], .016, brass, res=1); ball((s * .8, cy, 3.35), .13, brass)
        tube([(s * .8, cy, 3.4), (s * .7, cy - .1, 4.4), (s * .5, 7.6, 5.4), (s * .4, 6.35, 6.5)], .03, iron, res=2)
    for s in (-1, 1): pot((s * 3.4, 7.2, 0), 1.2, clay[(s + 1) // 2]); bench(s * 3.7, 4.2, 1.5, math.pi / 2)
    rugs_on((0, 3.0, 1.9, 3.0, 2, 0), (0, 5.7, 3.4, 2.6, 1, 0))
    light('POINT', (0, 4.2, 3.4), 150, (1, .58, .32), .8); light('AREA', (0, 5, 7.6), 250, (.80, .58, 1.), 1.4, (0, 0, 0)); sunbeam((.16, .13, -.97), 6.)


# ---------- Gameplay: the room with the television ----------
def gameplay():
    w, d, h = 9., 10., 3.5
    tatami = mat('tatami', (.32, .28, .13), .9); n, b, t = nodes(tatami)
    g = n('TexWave', {'Vector': n('TexCoord').outputs['Object'], 'Scale': 18., 'Distortion': .4, 'Detail': 2.}, bands_direction='Y').outputs[1]
    t.links.new(n.mix(n.ramp(g, [(.2, (0, 0, 0)), (.8, (1, 1, 1))]), (.22, .20, .09), (.40, .35, .17)), b.inputs['Base Color'])
    clayw = earthen('tea wall', (.20, .17, .14), (.28, .24, .19)); dark = mat('lacquered wood', (.035, .018, .012), .4); paper = mat('shoji', (.8, .7, .55), emit=(1, .52, .24), power=.55)
    moon = mat('blue shoji', (.5, .6, .8), emit=(.28, .50, .85), power=.5); plastic = mat('plastic', (.02, .022, .028), .4); red_ = mat('red paper', (1, .2, .1), emit=(1, .13, .045), power=4)
    square(w, d, h, clayw, None, dark, False); box((0, d / 2, h + .1), (w, d, .1), dark, 0)
    for y in np.arange(.8, d, 1.5): box((0, y, h), (w, .16, .18), dark, .01)
    for x in np.arange(-w / 2 + .75, w / 2, 1.5): box((x, d / 2, h + .03), (.06, d, .06), dark, 0)
    for i, (x, y, a) in enumerate([(-3.35, 2.2, 0), (-3.35, 5.0, 0), (-3.35, 7.8, 0), (3.35, 2.2, 0), (3.35, 5.0, 0), (3.35, 7.8, 0), (-1.1, 1.75, 0), (1.1, 1.75, 0), (-1.1, 4.5, 0), (1.1, 4.5, 0), (-1.1, 7.25, 0), (1.1, 7.25, 0)]):
        box((x, y, .02), (2.12, 2.7, .05), tatami, .008)
        for s in (-1, 1): box((x + s * 1.04, y, .05), (.07, 2.7, .012), dark, 0)
    for s in (-1, 1):  # paper doors along both sides
        for k in range(5):
            y = 1.2 + k * 1.9
            box((s * (w / 2 - .06), y, 1.2), (.03, 1.7, 2.2), [paper, moon][s > 0], 0)
            for q in (-.85, -.28, .28, .85): box((s * (w / 2 - .09), y + q, 1.2), (.06, .05, 2.3), dark, 0)
            for q in np.linspace(.1, 2.3, 6): box((s * (w / 2 - .09), y, q), (.05, 1.75, .04), dark, 0)
            box((s * (w / 2 - .08), y + .95, 1.7), (.14, .14, 3.4), dark, .01)
        box((s * (w / 2 - .08), d / 2, 2.42), (.16, d, .14), dark, .01)
        light('AREA', (s * (w / 2 - .3), d / 2, 1.3), 70 if s < 0 else 46, (1, .55, .27) if s < 0 else (.35, .58, 1.), 3.4, (0, -s * math.pi / 2, 0))
    for x in (-.9, .9): box((x, .06, 1.15), (1.7, .04, 2.3), paper, 0); [box((x + q, .1, 1.15), (.05, .05, 2.3), dark, 0) for q in (-.85, -.3, .3, .85)]; [box((x, .1, q), (1.7, .05, .04), dark, 0) for q in np.linspace(.1, 2.3, 6)]
    # the television on its long cabinet
    box((0, d - .55, .28), (5.2, .7, .46), dark, .02); box((0, d - .34, 1.62), (3.72, .12, 2.12), plastic, .04); box((0, d - .5, .56), (.9, .35, .06), plastic, .02)
    for s in (-1, 1): box((s * 2.2, d - .5, .98), (.46, .4, .9), plastic, .03); [lathe([(.001, .0), (.10, -.03), (.16, .02), (.18, .03)], iron, (s * 2.2, d - .71, z), 24, rot=(math.pi / 2, 0, 0)) for z in (.78, 1.12)]
    for i in range(16): box((-2.35 + i * .062, d - .5, .64 + (i % 5 == 0) * .0), (.03, .16, .24), [red_, teal, clay[0], clay[2], plastic][i % 5] if i % 5 else clay[3], .003)
    for x, yaw in ((.35, .3), (1.1, -.5)):  # two pads waiting
        e = (0, 0, yaw); box((x, 6.3, .40), (.20, .11, .04), plastic, .018, e)
        for s in (-1, 1): ball((x + s * .09 * math.cos(yaw), 6.27 + s * .09 * math.sin(yaw), .39), .045, plastic, seg=14)
    box((.6, 6.4, .33), (2.0, 1.0, .06), dark, .02); [box((.6 + sx * .88, 6.4 + sy * .4, .16), (.08, .08, .3), dark, .01) for sx in (-1, 1) for sy in (-1, 1)]
    lathe([(.04, 0), (.055, .02), (.06, .09), (.055, .09), (.05, .02)], teal, (1.35, 6.55, .36), 20)
    for x, y, k in ((-.9, 5.1, 0), (.6, 4.9, 1), (2.1, 5.1, 0)): q = box((x, y, .12), (.78, .78, .16), [mat('indigo', (.02, .035, .12), .9), mat('rust', (.28, .05, .025), .9)][k], .07)
    for s in (-1, 1): frame((s * 3.35, d - .12, 1.85), 0, 1.5, .84, dark)
    for x, y, z, m, p in ((-3.1, 8.6, 2.7, red_, 34), (3.1, 8.6, 2.7, red_, 34), (0, 3.2, 2.75, warm, 60)):
        lathe([(.07 + .15 * math.sin(math.pi * q) ** .6 + .005 * math.sin(q * 60), -.26 + .52 * q) for q in np.linspace(0, 1, 40)], m if m is red_ else mat('lamp paper', (1, .5, .2), emit=(1, .42, .14), power=3.4), (x, y, z), 24)
        rod((x, y, z + .26), (x, y, h), .006, iron, seg=6); light('POINT', (x, y, z), p, (1, .20, .09) if m is red_ else (1, .50, .22), .25)
    # what the picture throws into the room
    light('AREA', (0, d - .75, 1.6), 120, (.42, .72, 1.), 3., (math.pi / 2, 0, math.pi)).data.shape = 'SQUARE'



# ---------- hidden: the hall under the pagoda ----------
def dojo():
    w, d, h = 9.6, 12., 5.0
    dark = mat('smoked cedar', (.040, .020, .013), .45); clayw = earthen('tea wall', (.17, .15, .135), (.25, .22, .19)); paper = mat('shoji', (.8, .7, .55), emit=(1, .52, .24), power=.6)
    boards = mat('polished boards', (.14, .065, .030), .35); n, b, t = nodes(boards); p = n('TexCoord').outputs['Object']
    g = n('TexNoise', {'Vector': n('Mapping', {'Vector': p, 'Scale': (6, .5, 1)}).outputs[0], 'Scale': 3., 'Detail': 7.}).outputs[0]; t.links.new(n.mix(n.ramp(g, [(.3, (0, 0, 0)), (.7, (1, 1, 1))]), (.085, .036, .016), (.19, .092, .044)), b.inputs['Base Color'])
    straw = mat('straw', (.42, .30, .13), .95); rope = mat('rope', (.60, .50, .32), .9); steel = mat('blade', (.55, .60, .66), .3); black = mat('black lacquer', (.012, .012, .016), .35)
    square(w, d, h, clayw, None, boards, False); box((0, d / 2, h + .1), (w, d, .1), dark, 0)
    for x in np.arange(-w / 2 + .4, w / 2, .8): box((x, d / 2, -.002), (.012, d, .012), dark, 0)
    for y in (2.0, 5.0, 8.0, 11.0):
        box((0, y, h - .25), (w, .26, .34), dark, .02)
        for s in (-1, 1): box((s * (w / 2 - .14), y, h / 2), (.28, .28, h), dark, .02)
    for s in (-1, 1): box((s * (w / 2 - .06), d / 2, 2.9), (.12, d, .18), dark, .01); box((s * (w / 2 - .05), d / 2, .45), (.10, d, .9), dark, .01)
    for x in (-1.0, 1.0):  # the way out
        box((x, .06, 1.2), (1.9, .04, 2.4), paper, 0); [box((x + q, .1, 1.2), (.05, .05, 2.4), dark, 0) for q in (-.92, -.45, 0, .45, .92)]; [box((x, .1, q), (1.9, .05, .04), dark, 0) for q in np.linspace(.1, 2.4, 6)]
    # a round window on the moon, with wisteria in front of it
    moon = mat('moonlight', (.4, .55, 1.), emit=(.30, .46, 1.), power=1.5); disc = mat('moon', (1, 1, 1), emit=(.85, .92, 1.), power=5)
    lathe([(.001, 0), (1.75, 0)], moon, (0, d - .04, 2.75), 64, rot=(math.pi / 2, 0, 0)); lathe([(.001, 0), (.52, 0)], disc, (.55, d - .07, 3.15), 40, rot=(math.pi / 2, 0, 0))
    tube([(1.78 * math.cos(a), d - .08, 2.75 + 1.78 * math.sin(a)) for a in np.linspace(0, math.tau, 72, endpoint=False)], .10, dark, cyclic=True)
    for q in (-.6, .6): z_ = math.sqrt(1.75 ** 2 - q * q); rod((q, d - .10, 2.75 - z_), (q, d - .10, 2.75 + z_), .022, dark, seg=8)
    for q in (-.6, .6): z_ = math.sqrt(1.75 ** 2 - q * q); rod((-z_, d - .10, 2.75 + q), (z_, d - .10, 2.75 + q), .022, dark, seg=8)
    tones = [mat('petal %d' % i, c, .8, emit=c, power=.35) for i, c in enumerate([(.24, .07, .52), (.38, .15, .68), (.56, .30, .80)])]
    for _ in range(26):
        x, long = R.uniform(-2.6, 2.6), R.uniform(.5, 1.25); y = d - R.uniform(.25, .6); v, f = [], []
        for i in range(int(long * 40)):
            s = i / (long * 40); r, az = .12 * (1 - s) ** .7 + .01, i * 2.4; c = Vector((x + r * math.cos(az), y + r * math.sin(az), h - .4 - s * long)); e = .055 * (1.15 - s * .6)
            dd = Vector((math.cos(az), math.sin(az), -.5)).normalized(); ww = dd.cross(Vector((0, 0, 1))).normalized(); b0 = len(v); v += [c - ww * e, c + dd * e * 1.3, c + ww * e, c - dd * e * .4 + Vector((0, 0, e * .7))]; f.append((b0, b0 + 1, b0 + 2, b0 + 3))
        obj('blossom', mesh('blossom', v, f), tones[R.randrange(3)])
    # the platform of the great stone, roped off
    box((0, 8.6, .10), (4.4, 3.4, .2), dark, .03); box((0, 8.6, .215), (4.2, 3.2, .03), straw, .01)
    for x in (-2.1, 2.1):
        for y in (7.0, 10.2): rod((x, y, .2), (x, y, 1.15), .05, dark)
    for (x0, y0), (x1, y1) in (((-2.1, 7.0), (-2.1, 10.2)), ((2.1, 7.0), (2.1, 10.2)), ((-2.1, 10.2), (2.1, 10.2))):
        tube([(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 1.05 - .22 * math.sin(math.pi * q)) for q in np.linspace(0, 1, 16)], .035, rope)
        for q in (.25, .5, .75): x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q; z = 1.02 - .22 * math.sin(math.pi * q); plate([(0, 0), (.10, -.10), (.02, -.12), (.12, -.24), (-.04, -.12), (.04, -.10)], [], .006, cream, (x, y, z), (math.pi / 2, 0, 0 if y0 == y1 else math.pi / 2), bev=0)
    # right wall: three swords on their rack. left wall: masks, one of them missing its owner
    x = w / 2 - .42
    for y in (4.2, 5.6): box((x, y, 1.35), (.16, .09, 1.5), dark, .01); box((x, y, .62), (.5, .12, .08), dark, .01)
    for k, (c, hue) in enumerate((((.05, .34, .28), (.10, .30, .62)), ((.86, .46, .10), (.80, .62, .12)), ((.62, .16, .28), (.60, .14, .32)))):
        z = 1.0 + k * .42; pts = [(x - .12, 3.75 + q * 2.3, z + .10 * math.sin(math.pi * q)) for q in np.linspace(0, 1, 14)]
        tube(pts[4:], .030, mat('sheath %d' % k, tuple(v * .5 for v in hue), .3), res=3); tube(pts[:4], .030, mat('grip %d' % k, c, .8), res=3); q = pts[4]; lathe([(.001, -.012), (.085, -.012), (.085, .012), (.001, .012)], brass, q, 20, rot=(math.pi / 2, 0, 0))
    sword_light = light('AREA', (x - 1.4, 4.9, 3.0), 60, (1, .70, .42), .6); aim(sword_light, (x, 4.9, 1.3))
    for y, z, s in ((3.4, 2.2, .9), (4.4, 1.75, 1.), (6.5, 2.15, .95), (7.4, 1.7, .85)): fox((-w / 2 + .14, y, z), s)
    mask_light = light('AREA', (-w / 2 + 1.6, 5.5, 3.2), 75, (1, .70, .42), .8); aim(mask_light, (-w / 2, 5.5, 1.9)); box((-w / 2 + .04, 5.5, 1.95), (.05, 4.9, .05), dark, 0); rod((-w / 2 + .02, 5.5, 2.1), (-w / 2 + .12, 5.5, 2.12), .014, brass)
    for k, m in enumerate(CLOTHS): carpet(-3.35 + k * 1.02 if k < 2 else 3.35, d - .16, 3.9, .86, 2.3, m, .012)
    for s in (-1, 1):  # straw men who lost every fight
        at = (s * 3.4, 10.4 if s > 0 else 2.2); rod((*at, 0), (*at, 1.75), .05, dark); capsule((*at, .75), (*at, 1.35), .19, straw, .17); ball((*at, 1.66), .15, straw); rod((at[0] - .55, at[1], 1.22), (at[0] + .55, at[1], 1.22), .055, straw)
        for z in (.85, 1.05, 1.25, 1.5): tube([(at[0] + .185 * math.cos(a), at[1] + .185 * math.sin(a), z) for a in np.linspace(0, math.tau, 20, endpoint=False)], .014, rope, cyclic=True, res=1)
    for x, y, z, p in ((-2.6, 3.4, 3.3, 95), (2.6, 3.4, 3.3, 95), (-3.0, 8.4, 3.3, 80), (3.0, 8.4, 3.3, 80)):
        lathe([(.10 + .20 * math.sin(math.pi * q) ** .6 + .006 * math.sin(q * 60), -.34 + .68 * q) for q in np.linspace(0, 1, 40)], mat('lamp paper', (1, .5, .2), emit=(1, .42, .14), power=3.2), (x, y, z), 24); rod((x, y, z + .34), (x, y, h), .007, iron, seg=6); light('POINT', (x, y, z), p, (1, .50, .22), .3)
    light('AREA', (0, d - .5, 2.8), 190, (.42, .55, 1.), 3., (math.pi / 2, 0, math.pi))
    a = light('SPOT', (0, 7.2, 4.7), 620, (1, .74, .50), .3, spot_size=1.0); aim(a, (0, 8.6, .4))


def fox(at, s=1.):
    """A fox mask as sold at summer festivals. It hangs on the left wall and looks along +x."""
    white, red_ = mat('gofun white', (.80, .76, .70), .5), mat('mask red', (.52, .03, .02), .6); ink_ = mat('mask ink', (.02, .015, .02), .6)
    x, y, z = at; P = lambda a, b, c: (x + a * s, y + b * s, z + c * s)
    ball(P(0, 0, 0), .20 * s, white, (.42, .92, 1.05)); ball(P(.07, 0, -.075), .085 * s, white, (1.15, .8, .62)); ball(P(.165, 0, -.06), .022 * s, ink_)
    for e in (-1, 1):
        for size, m, o in ((1., white, 0), (.6, red_, .014)): lathe([(.062 * size * s, 0), (.001, .17 * size * s)], m, P(.01 + o, e * .115, .145), 12, rot=(-e * .22, .12, 0), scale=(.5, 1, 1), smooth=False)
        rod(P(.083, e * .045, .012), P(.066, e * .118, .050), .0085 * s, ink_, .004 * s, 8); rod(P(.088, e * .055, -.035), P(.060, e * .135, -.015), .006 * s, red_, .003 * s, 8)
        for q in (0, 1): rod(P(.093, e * .06, -.085 - q * .03), P(.055, e * .145, -.085 - q * .045), .004 * s, red_, .002 * s, 6)
    ball(P(.083, 0, .10), .020 * s, red_, (.5, 1, 1.5))


dict(about=about, projects=projects, skills=skills, writing=writing, contact=contact, gameplay=gameplay, dojo=dojo)[ROOM]()
SIZE = dict(about=(4.8, 11., 5.2), projects=(5., 18., 8.4), skills=(5.9, 12., 9.), writing=(4.5, 11., 5.), contact=(4.9, 9.9, 9.), gameplay=(4.5, 10., 3.5), dojo=(4.8, 12., 5.2))[ROOM]

w = bpy.data.worlds.new('sky'); S.world, w.use_nodes = w, True
w.node_tree.nodes['Background'].inputs[0].default_value = (.40, .20, .42, 1) if ROOM not in ('gameplay', 'dojo') else (.02, .04, .08, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 1.6

if PREVIEW:
    S.cycles.samples = 64
    for m in list(bpy.data.materials):
        if m.name == 'plastic': pass
    c = camera((0, 0, 0), (0, 1, 0), 24); d = SIZE[1]
    for i, (a, b) in enumerate((((-.6, .9, 2.0), (.3, d, 1.9)), ((SIZE[0] * .55, d * .75, 1.9), (-SIZE[0] * .6, .5, 1.5)))):
        c.location = a; aim(c, b); render(OUT / f'room-{ROOM}-{i}.png')
    sys.exit()

parts = [(n_, me, 'room') for n_, me, _ in realize()]
for o in list(bpy.data.objects):
    if o.type != 'LIGHT': bpy.data.objects.remove(o)


def outside(c, n):
    """Backs of walls, the underside of the floor and the top of the roof."""
    x, y, z = c[:, 0], c[:, 1], c[:, 2]; e = .2
    return (x < -SIZE[0] - e) | (x > SIZE[0] + e) | (y < -e) | (y > SIZE[1] + e) | (z < -.05) | ((z > SIZE[2] + .15) & (n[:, 2] > -.2))


def density(c, size):
    """Most for what is at eye level, little for high walls and the roof."""
    return .7 if size.max() < .25 else .45 if c[2] > 3.4 else .7 if size.min() > .4 and size[2] > 3 else 1.1


o, verts = join('room', parts, density, hidden=outside)
OUT.mkdir(parents=True, exist_ok=True)
o.name = f'room-{ROOM}'; unwrap(o, verts); bake(o, 4096, SPP, OUT / f'room-{ROOM}.png'); export([o], OUT / f'room-{ROOM}.glb')
