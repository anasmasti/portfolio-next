"""Drawn textures, materials and Moroccan building parts for the Anas world."""
from kit import *

up = (math.pi / 2, 0, 0)


# ---------- drawn textures ----------
def zellige(n=1024, reps=4, pal=None):
    """Eight-fold star and cross tiling with hand-cut colour variation and grout."""
    pal = np.array(pal or [(.02, .19, .24), (.03, .11, .30), (.72, .66, .54), (.62, .30, .07), (.05, .26, .16)])
    y, x = np.mgrid[0:n, 0:n] / n * reps
    cx, cy = np.floor(x), np.floor(y)
    u, v = x - cx - .5, y - cy - .5

    def star(u, v, r):
        return np.minimum(np.maximum(abs(u), abs(v)) - r, (abs(u) + abs(v)) / math.sqrt(2) - r)
    d, d2, d3 = star(u, v, .345), star(u, v, .22), star(u, v, .15)
    cd = star((u + 1) % 1 - .5, (v + 1) % 1 - .5, .115)
    out = np.ones((n, n, 3)) * pal[2]
    out = np.where((d < 0)[..., None], pal[np.where((cx + cy) % 2 == 0, 0, 1)], out)
    out = np.where((d2 < 0)[..., None], pal[2], out)
    out = np.where((d3 < 0)[..., None], pal[np.where((cx * 2 + cy) % 3 == 0, 3, 4)], out)
    out = np.where((cd < 0)[..., None], pal[3], out)
    out = out * np.kron(rng.normal(1, .10, (reps * 8, reps * 8)), np.ones((n // (reps * 8),) * 2))[..., None]
    edge = np.where(d > 0, np.minimum(abs(u), abs(v)), 1)
    g = np.minimum.reduce([abs(d), abs(d2), abs(d3), abs(cd), edge])
    return np.clip(np.where((g < .011)[..., None], np.array([.30, .27, .24]), out), 0, 1) ** (1 / 2.2)


def rug(w=384, h=640, base=(.78, .70, .58), ink=(.09, .05, .05), pop=(.55, .07, .05), k=5):
    y, x = np.mgrid[0:h, 0:w]
    u, v = x / w, y / h
    out = np.ones((h, w, 3)) * base
    a = abs((u * k) % 1 - .5) + abs((v * k * h / w * .62) % 1 - .5)
    out[(a > .40) & (a < .50)] = ink
    out[a < .16] = pop
    out[a < .07] = base
    out[(u < .07) | (u > .93) | (v < .045) | (v > .955)] = pop
    z = abs(((v * 26) % 1) - .5) * .05 + .085
    out[(u > z) & (u < z + .018)] = ink
    out[(1 - u > z) & (1 - u < z + .018)] = ink
    return out * (.82 + .2 * rng.random((h, 1, 1))) * (.9 + .16 * rng.random((h, w, 1)))


# ---------- materials ----------
def earthen(name, c1, c2):
    m = mat(name, rough=.92)
    n, b, t = nodes(m)
    p = n('NewGeometry').outputs['Position']
    big = n('TexNoise', {'Vector': p, 'Scale': .55, 'Detail': 8., 'Roughness': .62}).outputs[0]
    fine = n('TexNoise', {'Vector': p, 'Scale': 14., 'Detail': 6., 'Roughness': .7}).outputs[0]
    stretch = n('Mapping', {'Vector': p, 'Scale': (2.4, 2.4, .16)})
    drip = n('TexNoise', {'Vector': stretch.outputs[0], 'Scale': 1.6, 'Detail': 5.}).outputs[0]
    layers = n('TexWave', {'Vector': p, 'Scale': .36, 'Distortion': 2.2, 'Detail': 3.}, bands_direction='Z').outputs[1]
    col = n.mix(n.ramp(big, [(.32, (0, 0, 0)), (.7, (1, 1, 1))]), c1, c2)
    col = n.mix(n.ramp(drip, [(.48, (0, 0, 0)), (.72, (.6, .6, .6))]), col, tuple(v * .45 for v in c1))
    col = n.mix(.35, col, n.ramp(fine, [(.3, (.55, .55, .55)), (.7, (1, 1, 1))]), 'MULTIPLY')
    # damp, trodden base
    col = n.mix(n.ramp(n.math('ADD', n.math('MULTIPLY', n('SeparateXYZ', {0: p}).outputs[2], .45), n.math('MULTIPLY', big, .5)), [(.18, (.75, .75, .75)), (.75, (0, 0, 0))]), col, tuple(v * .34 for v in c1))
    t.links.new(col, b.inputs['Base Color'])
    h = n.math('ADD', n.math('MULTIPLY', layers, .25), n.math('MULTIPLY', big, .6))
    bump(n, b, n.math('ADD', n.math('MULTIPLY', fine, .5), h), .75, .07)
    return m


def tiled(name, img, scale, rough=.14):
    m = mat(name, rough=rough, Coat_Weight=.4)
    n, b, t = nodes(m)
    mp = n('Mapping', {'Vector': n('TexCoord').outputs['Object'], 'Scale': (scale,) * 3, 'Location': (.5, .5, .5)})
    tx = n('TexImage', {'Vector': mp.outputs[0]}, image=img, projection='BOX', projection_blend=.05)
    t.links.new(tx.outputs[0], b.inputs['Base Color'])
    bump(n, b, n('RGBToBW', {0: tx.outputs[0]}).outputs[0], .25, .01)
    return m


def cloth(img, name):
    m = mat(name, rough=.95, Sheen_Weight=.5)
    n, b, t = nodes(m)
    tx = n('TexImage', {'Vector': n('TexCoord').outputs['UV']}, image=img)
    t.links.new(tx.outputs[0], b.inputs['Base Color'])
    bump(n, b, n('TexNoise', {'Scale': 160., 'Detail': 2.}).outputs[0], .5, .01)
    return m


def cedar():
    m = mat('cedar', (.10, .038, .016), .55)
    n, b, t = nodes(m)
    mp = n('Mapping', {'Vector': n('TexCoord').outputs['Object'], 'Scale': (14, 14, 1.2)})
    g = n('TexNoise', {'Vector': mp.outputs[0], 'Scale': 3., 'Detail': 6.}).outputs[0]
    t.links.new(n.ramp(g, [(.3, (.045, .016, .008)), (.7, (.17, .065, .026))]), b.inputs['Base Color'])
    bump(n, b, g, .5, .02)
    return m


def bejmat(n=1024, k=8):
    """Long hand-made bricks in a basket weave: the quiet floor under loud walls."""
    y, x = np.mgrid[0:n, 0:n] / n * k; cx, cy = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x % 1, y % 1
    turn_ = (cx + cy) % 2 == 0; a, b = np.where(turn_, u, v), np.where(turn_, v, u); row = np.floor(a * 3).astype(int); e = np.minimum(np.minimum(a * 3 % 1, 1 - a * 3 % 1) / 3, np.minimum(b, 1 - b))
    tone = np.random.default_rng(3).random((k, k, 3))[cy, cx, row][..., None]; deep = np.random.default_rng(4).random((k, k, 3))[cy, cx, row][..., None]
    out = (np.array([.46, .20, .095]) * (1 - tone) + np.array([.62, .34, .17]) * tone) * (.82 + .3 * deep)
    return np.clip(np.where((e < .022)[..., None], np.array([.25, .15, .10]), out), 0, 1) ** (1 / 2.2)


# three colours and lime each, so that a whole wall of it still rests the eye
Z1 = image('zellige', zellige(pal=[(.015, .17, .20), (.02, .12, .22), (.74, .66, .53), (.56, .30, .07), (.02, .20, .17)]))
Z2 = image('zellige warm', zellige(pal=[(.40, .10, .045), (.44, .13, .05), (.76, .68, .55), (.03, .10, .24), (.58, .33, .08)]))
wallA = earthen('ochre wall', (.55, .27, .115), (.70, .385, .18))
wallB = earthen('rose wall', (.47, .165, .10), (.60, .255, .16))
wallC = earthen('pale wall', (.62, .455, .30), (.75, .585, .41))
trim = earthen('lime trim', (.70, .59, .46), (.80, .71, .58))
zel, zelw, floor_t = tiled('zellige', Z1, .9), tiled('zellige warm', Z2, .9), tiled('bejmat floor', image('bejmat', bejmat()), .42, .3)
wood = cedar()
teal = mat('painted teal', (.015, .13, .15), .5)
glaze = mat('green glaze', (.012, .17, .085), .13, Coat_Weight=.7)
brass = mat('brass', (.72, .42, .13), .24, 1.)
iron = mat('iron', (.05, .045, .045), .5, .8)
voidm = mat('void', (.012, .008, .01), 1.)
warm = mat('warm light', (1, .5, .2), emit=(1, .42, .13), power=11)
window = mat('window light', (1, .5, .2), emit=(1, .40, .12), power=4.2)


def indoors():
    """What a lit doorway shows: a lamp hanging inside, amber walls around it, a dark floor."""
    m = mat('indoors', (.10, .04, .02), .9); m['local'] = (0, 1); n, b, t = nodes(m); p = n('SeparateXYZ', {0: n('TexCoord').outputs['Object']}).outputs
    far = n.math('SQRT', n.math('ADD', n.math('MULTIPLY', p[0], p[0]), n.math('POWER', n.math('ABSOLUTE', n.math('SUBTRACT', p[1], 1.28)), 2.)))
    glow = n.ramp(far, [(.0, (1., .74, .40)), (.085, (1., .70, .34)), (.11, (1., .46, .15)), (.45, (.80, .26, .062)), (1., (.30, .062, .016))])
    power = n.ramp(far, [(.0, (1, 1, 1)), (.085, (.9, .9, .9)), (.12, (.34, .34, .34)), (.5, (.20, .20, .20)), (1., (.12, .12, .12))])
    floor = n.ramp(p[1], [(.10, (.30, .30, .30)), (.16, (1, 1, 1))])
    t.links.new(glow, b.inputs['Emission Color']); t.links.new(n.math('MULTIPLY', n.math('MULTIPLY', n('RGBToBW', {0: power}).outputs[0], n('RGBToBW', {0: floor}).outputs[0]), 8.5), b.inputs['Emission Strength'])
    return m


inside = indoors()
clay = [mat('clay%d' % i, c, r) for i, (c, r) in enumerate([((.40, .13, .05), .8), ((.02, .13, .17), .2), ((.62, .50, .36), .75), ((.44, .24, .04), .25)])]
rugs = [cloth(image('rug%d' % i, rug(base=b, ink=k, pop=p, k=q)), 'rug%d' % i) for i, (b, k, p, q) in enumerate([
    ((.80, .73, .62), (.08, .05, .05), (.60, .10, .06), 4), ((.58, .10, .07), (.12, .03, .05), (.85, .55, .18), 5),
    ((.10, .22, .27), (.80, .72, .6), (.80, .38, .12), 4), ((.82, .50, .16), (.35, .06, .05), (.12, .20, .28), 6)])]


# ---------- building parts ----------
def horseshoe(w, spring, over=1.14, n=40, point=.14, z0=0.):
    """Pointed horseshoe opening: half-width w, arch springing at height spring."""
    r = w * over
    drop = math.sqrt(r * r - w * w)
    a0 = -math.asin(drop / r)
    pts = [(-w, z0), (w, z0), (w, spring)]
    for i in range(1, n):
        a = a0 + (math.pi - 2 * a0) * i / n
        pts.append((r * math.cos(a), spring + drop + r * math.sin(a) * (1 + point * max(0, math.sin(a)) ** 6)))
    return pts + [(-w, spring)]


def ring(w, spring, th, depth, m, at, z0=0.):
    return plate(horseshoe(w + th, spring, z0=z0), [horseshoe(w, spring, z0=z0 + .001)], depth, m, at, bev=.012)


def rect(x0, x1, z0, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


def merlons(x0, x1, y, z, m, s=.62, depth=.34, axis='x', bev=.015):
    """Stepped Moroccan battlements along one edge."""
    k = max(1, round((x1 - x0) / (s * 1.36)))
    st = (x1 - x0) / k
    half = [(s / 2, 0), (s / 2, .3 * s), (s / 3, .3 * s), (s / 3, .6 * s), (s / 6, .6 * s), (s / 6, .92 * s)]
    o = half + [(-a, b) for a, b in reversed(half)]
    for i in range(k):
        c = x0 + st * (i + .5)
        if axis == 'x': plate(o, [], depth, m, (c, y, z), up, bev)
        else: plate(o, [], depth, m, (y, c, z), (math.pi / 2, 0, math.pi / 2), bev)


def leaf_doors(x, y, z, w, spring, m, open_=28):
    """Two painted leaves with rows of brass studs, standing open on either side."""
    for sx in (-1, 1):
        before = set(bpy.data.objects); tall = spring + w * .9
        plate([(0, 0), (w, 0), (w, spring), (w * .82, spring + w * .5), (w * .4, tall - w * .1), (0, tall)], [], .05, m, bev=.01)
        for q in np.linspace(.14, .80, 5): box((w * .5, -.032, q * spring * 1.12), (w * .86, .012, .035), m, 0)
        for q in np.linspace(.21, .88, 5):
            for k in (.16, .39, .62, .85): rod((w * k, -.024, q * spring * 1.12 - .02), (w * k, -.05, q * spring * 1.12 - .02), .022, brass, 1e-4, seg=4)  # pyramid studs
        ring_ = tube([(w * .86 + .05 * math.cos(a), -.05, spring * .62 + .05 * math.sin(a)) for a in np.linspace(0, math.tau, 12, endpoint=False)], .009, brass, cyclic=True, res=1)
        e = bpy.data.objects.new('leaf', None); bpy.context.collection.objects.link(e)
        for o in set(bpy.data.objects) - before - {e}: o.parent = e
        e.location, e.rotation_euler = (x + sx * w * 1.04, y, z), (0, 0, math.radians(-90 + sx * open_))


def putlogs(x0, x1, z0, z1, y):
    """The scaffold holes left in rammed earth."""
    z = z0
    while z < z1:
        x = x0 + R.uniform(.2, .5)
        while x < x1:
            box((x, y, z + R.uniform(-.03, .03)), (.11, .03, .11), voidm, 0)
            x += R.uniform(1.2, 1.5)
        z += 1.22


def frieze(x0, x1, y, z, s):
    k = int((x1 - x0) / (s * 1.25))
    st = (x1 - x0) / k
    for i in range(k):
        plate([(0, -s / 2), (s / 2, 0), (0, s / 2), (-s / 2, 0)], [], .05, voidm, (x0 + st * (i + .5), y, z), bev=0)


def arched_window(x, y, z, w, h, lit=True):
    plate(horseshoe(w * 1.5, h * .62, n=14), [horseshoe(w, h * .62, n=14, z0=.06)], .10, trim, (x, y - .03, z), bev=0)
    plate(horseshoe(w, h * .62, n=14), [], .02, window if lit else voidm, (x, y + .015, z), bev=0)
    for i in range(-3, 4):
        rod((x + i * w / 3.4, y - .02, z + .05), (x + i * w / 3.4, y - .02, z + h * .62 + w * 1.1 * math.cos(i / 3.6)), .011, iron, seg=3)
    for q in range(1, 6):
        rod((x - w, y - .02, z + q * h / 6.5), (x + w, y - .02, z + q * h / 6.5), .009, iron, seg=3)


def qarmud(x0, x1, y, z, depth=1.0, pitch=.42):
    """Green glazed roof tiles on cedar brackets."""
    L = x1 - x0
    k = round(L / .19)
    for i in range(k):
        x = x0 + L / k * (i + .5)
        for j in range(4):
            q = j / 4
            o = lathe([(.088, 0), (.076, .30)], glaze, (x, y - depth + q * depth + .28, z + q * depth * pitch), 14)
            o.rotation_euler = (math.pi / 2 - math.atan(pitch), 0, math.pi)
            mod(o, 'SOLIDIFY', thickness=.014)
    box(((x0 + x1) / 2, y - depth / 2, z + depth * pitch / 2 - .09), (L, depth * 1.05, .05), wood, .01, (math.atan(pitch), 0, 0))
    x = x0 + .15
    while x < x1:
        box((x, y - depth * .42, z - .12), (.10, depth * .86, .16), wood, .02)
        x += .42


def lantern(at, s=1., power=60, hang=0.):
    x, y, z = at
    if hang: rod((x, y, z + .42 * s), (x, y, z + .42 * s + hang), .008, iron, seg=6)
    lathe([(a * s, b * s) for a, b in ((.015, .46), (.03, .40), (.10, .33), (.165, .24), (.175, .22))], brass, at, 8, smooth=False)
    lathe([(a * s, b * s) for a, b in ((.175, .02), (.15, -.01), (.05, -.07), (.012, -.12))], brass, at, 8, smooth=False)
    pts = [(x + .168 * s * math.cos(k / 8 * math.tau), y + .168 * s * math.sin(k / 8 * math.tau)) for k in range(8)]
    for px, py in pts: rod((px, py, z + .01 * s), (px, py, z + .23 * s), .011 * s, brass, seg=6)
    for zz in (.08, .16): tube([(*p, z + zz * s) for p in pts], .007 * s, brass, cyclic=True, res=2)
    lathe([(.12 * s, .02 * s), (.125 * s, .12 * s), (.12 * s, .22 * s)], warm, at, 12)
    if power: light('POINT', (x, y, z + .1 * s), power, (1, .50, .20), .16 * s)


def carpet(x, y, z, w, h, m, fold=.05):
    nx, nz = 30, 40
    v, f, uv = [], [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            a, c = i / nx, j / nz
            v.append(((a - .5) * w, -fold * (math.sin(a * 9 + c * 1.5) * .6 + math.sin(a * 21) * .18) * (.25 + c), -c * h))
            uv.append((a, 1 - c))
    for j in range(nz):
        for i in range(nx):
            q = j * (nx + 1) + i
            f.append((q, q + 1, q + nx + 2, q + nx + 1))
    me = mesh('rug', v, f, True)
    l = me.uv_layers.new()
    for lp in me.loops: l.data[lp.index].uv = uv[lp.vertex_index]
    mod(obj('rug', me, m, (x, y, z)), 'SOLIDIFY', thickness=.02)
    rod((x - w / 2 - .12, y, z + .01), (x + w / 2 + .12, y, z + .01), .028, wood)


JAR = [(.001, 0), (.16, 0), (.30, .24), (.33, .42), (.24, .66), (.13, .78), (.13, .86), (.18, .92), (.16, .93), (.10, .85), (.10, .6)]


def pot(at, s, m):
    k = R.uniform(.8, 1.25)
    lathe([(r * k if .2 < z < .6 else r, z) for r, z in JAR], m, at, 32, scale=(s,) * 3)


def guide(at, yaw):
    """The village guide: an indigo djellaba over a suit, with a red tarbouche on the helmet."""
    before = set(bpy.data.objects)
    wool = mat('djellaba', rough=.95, Sheen_Weight=.6)
    n, b, t = nodes(wool)
    st = n('TexWave', {'Vector': n('TexCoord').outputs['Object'], 'Scale': 4.2, 'Distortion': .2}, bands_direction='X').outputs[1]
    t.links.new(n.mix(n.ramp(st, [(.90, (0, 0, 0)), (.95, (1, 1, 1))]), (.018, .060, .105), (.62, .50, .34)), b.inputs['Base Color'])
    bump(n, b, n('TexNoise', {'Scale': 140.}).outputs[0], .4, .01)
    glove, shell = mat('glove', (.05, .04, .04), .6), mat('guide shell', (.80, .78, .74), .28, Coat_Weight=.5)
    felt, silk = mat('tarbouche', (.42, .022, .018), .9, Sheen_Weight=.6), mat('tassel', (.02, .015, .015), .6)
    fold = lambda r, z, a: r * (1 + (.085 * math.sin(a * 9 + z * 1.6) + .04 * math.sin(a * 17 + 1)) * max(0, 1 - z / 1.25) + .02 * math.sin(a * 5))
    lathe([(.40, .03), (.385, .25), (.35, .55), (.31, .85), (.285, 1.08), (.27, 1.24), (.21, 1.38), (.17, 1.42)], wool, seg=160, warp=fold, scale=(1, .82, 1))
    # hood folded down on the back, collar in front
    tube([(.21 * math.cos(a), .20 * math.sin(a), 1.40 - .05 * math.sin(a)) for a in np.linspace(0, math.tau, 32, endpoint=False)], .045, wool, cyclic=True)
    ball((0, -.22, 1.30), .17, wool, (1.1, .62, 1.0))
    ball((0, -.27, 1.10), .11, wool, (.8, .55, 1.5))
    ball((0, .01, 1.65), .262, shell)
    ball((0, .055, 1.655), .240, mat('guide visor', (.95, .55, .22), .06, 1.), (1, 1, .86))
    for x in (-1, 1): rod((x * .24, .01, 1.65), (x * .285, .01, 1.65), .07, shell)
    lathe([(.150, 1.865), (.155, 1.87), (.118, 2.07), (.11, 2.08), (.001, 2.08)], felt, seg=40).location.y = -.01
    tube([(0, -.01, 2.09), (.06, -.03, 2.10), (.125, -.05, 2.05), (.14, -.06, 1.93)], .006, silk)
    rod((.14, -.06, 1.95), (.142, -.062, 1.85), .012, silk, .022)
    for a, c, d, e in (((-.25, 0, 1.25), (-.40, .10, .95), (-.36, .34, .92), (-.35, .47, .92)), ((.25, 0, 1.25), (.46, .08, 1.04), (.60, .26, 1.24), (.64, .33, 1.33))):
        capsule(a, c, .10, wool, .115)
        capsule(c, d, .115, wool, .145)
        ball(e, .068, glove)
    lantern((-.35, .47, .36), .9, 55, .12)
    e = bpy.data.objects.new('guide', None)
    bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}: o.parent = e
    e.location, e.rotation_euler = at, (0, 0, yaw)


def rover(at, yaw):
    """A small moon rover carrying rolled rugs to market."""
    before = set(bpy.data.objects)
    body, dark, foil = mat('rover body', (.72, .67, .60), .4), mat('rover tyre', (.05, .045, .05), .8), mat('foil', (.75, .46, .16), .3, 1.)
    box((0, 0, .72), (1.25, 2.5, .22), body, .05)
    box((0, 1.0, .90), (1.1, .42, .3), teal, .05)
    box((0, .18, 1.05), (1.0, .42, .10), foil, .03)
    box((0, -.02, 1.32), (1.0, .08, .48), foil, .03)
    for x in (-1, 1):
        for y in (-.88, .88):
            rod((x * .62, y, .45), (x * .95, y, .45), .43, dark, seg=40)
            rod((x * .95, y, .45), (x * .97, y, .45), .27, body, seg=24)
            rod((x * .97, y, .45), (x * .99, y, .45), .09, brass)
            rod((x * .45, y, .72), (x * .62, y, .45), .04, iron)
            for k in range(18):
                a = k / 18 * math.tau
                box((x * .785, y + .435 * math.cos(a), .45 + .435 * math.sin(a)), (.32, .05, .03), dark, 0, (a + math.pi / 2, 0, 0))
        ball((x * .38, 1.23, .92), .07, warm, (1, .4, 1))
    for k, (y, z) in enumerate(((-.50, .96), (-.80, .96), (-1.10, .96), (-.65, 1.21), (-.95, 1.21))):
        rod((-.85, y, z), (.85, y, z), .145, rugs[k % 4], seg=28)
        rod((-.86, y, z), (-.852, y, z), .10, wood)
    rod((.5, -.2, .8), (.5, -.2, 2.2), .022, iron)
    lathe([(.001, 0), (.12, .015), (.23, .06), (.31, .12)], body, (.5, -.2, 2.2), 32, rot=(-.7, .3, 0))
    e = bpy.data.objects.new('rover', None)
    bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}: o.parent = e
    e.location, e.rotation_euler = at, (0, 0, yaw)


# ---------- three old Japanese patterns, for the hidden places ----------
def squares(a, b, n=8):
    """Ichimatsu, the old chequered pattern."""
    y, x = np.mgrid[0:512, 0:512] * n // 512; return np.where(((x + y) % 2 == 0)[..., None], a, b)


def scales(a, b, n=7):
    """Uroko: triangles like the scales of a fish."""
    y, x = np.mgrid[0:512, 0:512] / 512 * n; u, v = x % 1, y % 1; return np.where((abs(u - .5) * 2 < v)[..., None], a, b)


def leaves(a, b, n=4):
    """Asanoha, the hemp leaf: six-pointed stars of fine lines."""
    y, x = np.mgrid[0:512, 0:512] / 512 * n; d = np.full(x.shape, 9.); y = y * 1.732 / 1.732
    for ox, oy in ((0, 0), (1, 0), (0, 1), (1, 1), (.5, .5)):
        u, v = (x % 1) - ox, ((y % 1) - oy); r, t = np.hypot(u, v), np.arctan2(v, u)
        for k in range(6): q = (t - k * math.pi / 3 - math.pi / 6); d = np.minimum(d, np.where((np.cos(q) > 0) & (r < .58), abs(r * np.sin(q)), 9.))
        d = np.minimum(d, abs(r * np.cos((t % (math.pi / 3)) - math.pi / 6) - .5))
    return np.where((d < .022)[..., None], a, b)


CLOTHS = [cloth(image(n_, i), n_) for n_, i in (('squares', squares((.05, .34, .28), (.03, .04, .04))), ('scales', scales((.93, .86, .70), (.86, .46, .10))), ('leaves', leaves((.62, .16, .28), (.93, .66, .70))))]


# ---------- the life of the street ----------
def placed(at, yaw, build):
    """Builds something around the origin, then puts it in its place."""
    before = set(bpy.data.objects); build(); e = bpy.data.objects.new('place', None); bpy.context.collection.objects.link(e)
    for o in set(bpy.data.objects) - before - {e}:
        if not o.parent: o.parent = e
    e.location, e.rotation_euler = at, (0, 0, yaw)


def palm(x, y, z, h, tilt):
    """A date palm: a ringed trunk, dry fronds below, a full green crown and dates."""
    rnd = random.Random(int(x * 10 + y)); bark, bark2, dry, date = mat('trunk', (.17, .090, .050), .95), mat('trunk 2', (.085, .042, .026), .95), mat('dry frond', (.30, .165, .060), .8), mat('dates', (.50, .155, .020), .5)
    greens = [mat('frond %d' % i, c, .55) for i, c in enumerate(((.040, .120, .040), (.065, .165, .050), (.095, .190, .055)))]
    at = lambda q: Vector((x + tilt * q * q, y, z + h * q)); k_ = round(h / .21)
    for i in range(k_):
        a, b = at(i / k_), at((i + 1) / k_ + .006); r = .155 + .075 * max(0, 1 - i / 5) - .020 * i / k_; rod(a, b, r * .86, bark if i % 2 else bark2, r * 1.16, 12)
    top = at(1); ball(top, .24, bark, (1, 1, 1.15), seg=16)
    for k in range(5):  # dates hang in heavy bunches
        a = k * 1.257 + rnd.random(); c = top + Vector((math.cos(a) * .42, math.sin(a) * .42, -.42)); tube([top, top + Vector((math.cos(a) * .34, math.sin(a) * .34, .02)), c], .018, bark, res=1)
        for _ in range(14): ball(c + Vector((rnd.gauss(0, .065), rnd.gauss(0, .065), rnd.uniform(-.26, .05))), .040, date, (1, 1, 1.3), seg=8)
    v, f, kinds = [], [], []
    for k in range(40):
        old = k < 8; az = k * 2.399; el = rnd.uniform(-1.25, -.85) if old else -.25 + 1.45 * (k - 8) / 32 + rnd.uniform(-.1, .1); L = (1.35 if old else rnd.uniform(2.1, 2.7)) * min(1.1, h / 4.6); kind = 3 if old else rnd.choice((0, 1, 1, 2))
        out, side = Vector((math.cos(az), math.sin(az), 0)), Vector((-math.sin(az), math.cos(az), 0)); sway_ = rnd.uniform(-.25, .25)
        spine = lambda q: top + out * L * q * math.cos(el * (1 - q * .5)) + side * sway_ * q * q * L * .5 + Vector((0, 0, L * (math.sin(el) * q - (.2 if old else .62) * q * q)))
        for s in range(30):  # two rows of narrow leaflets, folded upward like a roof turned over
            q = s / 29; p = spine(.10 + .90 * q); t_ = (spine(min(1, .13 + .90 * q)) - spine(.07 + .9 * q)).normalized(); ln = L * .235 * math.sin(math.pi * min(1, q * .86 + .13)) ** .8
            for sg in (-1, 1):
                d = (side * sg + t_ * .75 + Vector((0, 0, .34 - .5 * q + rnd.uniform(-.10, .10)))).normalized(); b0 = len(v); v += [p - t_ * .030, p + t_ * .030, p + d * ln * .6 + t_ * .030, p + d * ln - Vector((0, 0, ln * .16)), p + d * ln * .6 - t_ * .022]; f.append((b0, b0 + 1, b0 + 2, b0 + 3, b0 + 4)); kinds.append(kind)
        for s in range(6): a, b = spine(s / 6), spine((s + 1) / 6); u = side * (.030 * (1 - s / 7)); b0 = len(v); v += [a - u, a + u, b + u * .8, b - u * .8]; f.append((b0, b0 + 1, b0 + 2, b0 + 3)); kinds.append(kind)
    me = mesh('fronds', v, f); [me.materials.append(m) for m in (*greens, dry)]; me.polygons.foreach_set('material_index', kinds); obj('fronds', me)


def stripes(a, b, n=9): x = np.arange(512) * n // 512; return np.broadcast_to(np.where((x % 2 == 0)[None, :, None], a, b), (512, 512, 3))


SAIL = cloth(image('sail', stripes((.93, .84, .66), (.80, .23, .12))), 'sail')


def strung(a, b, count, sag=1.0, size=.62):
    """Lanterns on a rope between two towers."""
    a, b = Vector(a), Vector(b); at = lambda q: a.lerp(b, q) - Vector((0, 0, sag * 4 * q * (1 - q))); rope = mat('rope', (.16, .10, .07), .95)
    tube([at(q) for q in np.linspace(0, 1, 26)], .014, rope, res=1)
    for k in range(count): p = at((k + 1) / (count + 1)); s = size * (1 + .35 * (k % 2)); lantern(p - Vector((0, 0, .42 * s + .16 + .16 * (k % 3))), s, 24, .16 + .16 * (k % 3))


def souk():
    """A spice seller's stall: a striped sail on four posts, colour in brass bowls."""
    w, d = 1.55, .95
    for sx in (-1, 1):
        for y, h in ((-d, 2.15), (d, 2.75)): rod((sx * w, y, -.2), (sx * w, y, h), .045, wood, .038, 12); ball((sx * w, y, h + .03), .055, brass, seg=14)
    v, f, uv = [], [], []; nx, ny = 36, 20
    for j in range(ny + 1):
        for i in range(nx + 1):
            a, c = i / nx, j / ny; over = c * 1.16 - .16; y = -d + 2 * d * over; sag = .20 * 4 * a * (1 - a) * (.4 + .6 * math.sin(math.pi * max(0, over)))
            z = 2.18 + .60 * over - sag if over >= 0 else 2.18 - sag * 1. - .26 * min(1, -over / .13) * (1 + .22 * abs(math.sin(a * math.pi * 9)))
            v.append(((a * 2 - 1) * (w + .16), max(-d - .10, y), z)); uv.append((a, c))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; f.append((q, q + 1, q + nx + 2, q + nx + 1))
    me = mesh('sail', v, f, True); l = me.uv_layers.new()
    for lp in me.loops: l.data[lp.index].uv = uv[lp.vertex_index]
    mod(obj('sail', me, SAIL), 'SOLIDIFY', thickness=.018)
    box((0, -.28, .42), (2.7, 1.0, .84), wood, .03); box((0, -.28, .865), (2.86, 1.14, .06), wood, .02)
    for k in range(8): box((-1.19 + k * .34, -.795, .42), (.27, .03, .62), teal, .012)
    spices = [(.72, .36, .02), (.55, .045, .015), (.42, .17, .045), (.80, .52, .12), (.16, .26, .055), (.62, .16, .03), (.34, .07, .16), (.74, .62, .42)]
    for k, c in enumerate(spices):
        x, y = -1.13 + (k % 4) * .75, -.56 + (k // 4) * .50; z = .90 + (k // 4) * .13
        if k > 3: box((x, y, .925), (.52, .40, .12), wood, .01)
        lathe([(.10, 0), (.20, .045), (.245, .105), (.255, .11), (.235, .105), (.001, .07)], brass, (x, y, z), 28)
        lathe([(.225, .095), (.15, .20), (.07, .315), (.018, .37), (.001, .375)], mat('spice %d' % k, c, .95), (x, y, z), 28, warp=lambda r, q, a: r * (1 + .04 * math.sin(a * 5 + q * 20)))
    for k, (x, y, s) in enumerate(((-1.95, -.72, .33), (-2.05, -.06, .28), (1.98, -.60, .34))):  # baskets on the ground
        straw = mat('straw %d' % k, (.46, .30, .13), .95); lathe([(.001, .02), (.80, .02)] + [(.80 + .24 * q + .022 * (i % 2), .9 * q) for i, q in enumerate(np.linspace(0, 1, 14))] + [(.94, .88), (.86, .72), (.001, .72)], straw, (x, y, 0), 26, scale=(s, s, s)); rnd = random.Random(k)
        for _ in range(16): a, r = rnd.random() * math.tau, rnd.random() ** .5 * .62 * s; ball((x + r * math.cos(a), y + r * math.sin(a), s * .80 + .05 * rnd.random()), .060, clay[3] if k == 1 else mat('fruit %d' % k, (.74, .22, .02) if k else (.46, .03, .035), .5), seg=10)
    for k, (x, s) in enumerate(((1.42, 0), (1.66, 1), (1.88, 2))): rod((x, .62 - k * .04, -.02), (x + .05, .86, 1.45 - .12 * k), .115, rugs[(s + 1) % 4], seg=20)
    for x in (-.85, .85): lantern((x, -.62, 1.52), .74, 60, .20)


def vats():
    """The dyers' vats of Fes, small enough for a village: eight colours and the wool they made."""
    edge = earthen('vat clay', (.48, .30, .21), (.64, .46, .35)); dyes = [(.70, .30, .015), (.45, .025, .020), (.020, .055, .30), (.010, .27, .25), (.66, .56, .40), (.30, .035, .20), (.10, .24, .035), (.60, .12, .015)]
    plate(rect(-2.45, 2.45, -1.25, 1.25), [[(-1.65 + (k % 4) * 1.10 + .455 * math.cos(a), -.56 + (k // 4) * 1.12 + .455 * math.sin(a)) for a in np.linspace(0, math.tau, 30, endpoint=False)] for k in range(8)], .56, edge, (0, 0, .16), (0, 0, 0), .035)
    for k, c in enumerate(dyes):
        x, y = -1.65 + (k % 4) * 1.10, -.56 + (k // 4) * 1.12; lathe([(.43, .42), (.435, .475), (.505, .480), (.515, .452), (.50, .42)], edge, (x, y, 0), 32); lathe([(.001, .435), (.48, .435)], mat('dye %d' % k, tuple(min(1, q * 1.5) for q in c), .4, emit=c, power=1.1), (x, y, 0), 32); lathe([(.48, .46), (.478, .30)], edge, (x, y, 0), 32).data.flip_normals()
    lantern((-2.75, -.95, .17), 1.1, 150); lantern((2.32, 1.55, 1.72), .8, 150, .12); lantern((-2.32, 1.55, 1.72), .8, 150, .12)
    rod((.55, -.56, .34), (.98, -.18, 1.32), .022, wood, seg=8)  # somebody left the paddle in
    for x in (-2.05, 2.05): rod((x, 1.55, -.2), (x, 1.55, 2.25), .05, wood, .042, 12)
    rod((-2.3, 1.55, 2.10), (2.3, 1.55, 2.10), .036, wood, seg=12)
    for k in range(10):  # skeins drying in the wind that still blows here
        x = -1.75 + k * .39; c = dyes[(k * 3) % 8]; m = mat('wool %d' % k, tuple(q * .85 + .02 for q in c), .95)
        lathe([(.050, 2.16), (.105, 2.10), (.125, 1.95), (.130, 1.45), (.115, 1.05 + .10 * (k % 3)), (.060, .97 + .10 * (k % 3)), (.001, .96 + .10 * (k % 3))][::-1], m, (x, 1.55, 0), 26, scale=(1, .62, 1), warp=lambda r, z, a: r * (1 + .11 * math.sin(a * 9 + z * 5)))


def nook():
    """Where the writer rests: a rug, two poufs, tea, and a brass telescope for the long nights."""
    me = mesh('mat', [(x, y, .035 + .008 * math.sin(x * 5 + y * 3)) for y in np.linspace(-1.05, 1.05, 14) for x in np.linspace(-1.55, 1.55, 20)], [(j * 20 + i, j * 20 + i + 1, j * 20 + i + 21, j * 20 + i + 20) for j in range(13) for i in range(19)], True); l = me.uv_layers.new()
    for lp in me.loops: q = me.vertices[lp.vertex_index].co; l.data[lp.index].uv = (q.y / 2.1 + .5, q.x / 3.1 + .5)
    obj('mat', me, rugs[1])
    for x, y, c, e in ((-.95, .28, (.42, .13, .045), 1.), (.02, .62, (.035, .20, .21), .92)):  # leather poufs with their stitched star
        m, t_ = mat('pouf %d' % int(x * 9), c, .5), mat('pouf seam', (.78, .62, .38), .8); lathe([(.001, 0), (.28, 0), (.375, .07), (.395, .17), (.355, .28), (.23, .335), (.001, .345)], m, (x, y, .04), 48, scale=(e, e, e), warp=lambda r, z, a: r * (1 + .022 * abs(math.cos(a * 6))))
        for k in range(12): a = k / 12 * math.tau; tube([(x + e * r * math.cos(a), y + e * r * math.sin(a), .04 + e * z) for r, z in ((.385, .10), (.402, .17), (.365, .285), (.235, .343), (.10, .350))], .0055, t_, res=1)
    lathe([(.001, .30), (.30, .30), (.36, .315), (.37, .335), (.33, .325), (.001, .318)], brass, (-.10, -.22, 0), 44); [rod((-.10 + .20 * math.cos(a), -.22 + .20 * math.sin(a), .04), (-.10 + .08 * math.cos(a + 1.9), -.22 + .08 * math.sin(a + 1.9), .30), .014, wood, seg=8) for a in np.linspace(0, math.tau, 6, endpoint=False)]
    lathe([(.001, 0), (.062, .005), (.088, .05), (.080, .10), (.040, .15), (.036, .165), (.046, .17), (.030, .20), (.006, .235), (.001, .245)], mat('silver', (.66, .62, .56), .3), (-.14, -.18, .325), 28); tube([(-.06, -.18, .375), (-.015, -.18, .405), (.005, -.18, .465)], .010, mat('silver', (.66, .62, .56), .3), res=2); tube([(-.215, -.18, .385), (-.265, -.18, .42), (-.255, -.18, .48), (-.19, -.18, .49)], .008, brass, res=2)
    for x, y in ((.06, -.30), (-.26, -.34), (.02, -.10)): lathe([(.001, 0), (.020, 0), (.028, .075), (.025, .075), (.001, .050)], mat('tea', (.30, .16, .02), .2), (x, y, .325), 16)
    for k, (c, yaw) in enumerate((((.30, .045, .03), .2), ((.03, .12, .15), -.25), ((.45, .24, .05), .05))): box((-1.18, -.52, .07 + k * .075), (.42, .30, .062), mat('book %d' % k, c, .7), .008, (0, 0, yaw)); box((-1.165, -.525, .07 + k * .075), (.40, .292, .045), trim, .002, (0, 0, yaw))
    c, top = Vector((1.02, -.10, 0)), Vector((1.02, -.10, 1.22))
    for k in range(3): a = k / 3 * math.tau + .4; rod(c + Vector((.46 * math.cos(a), .46 * math.sin(a), .02)), top, .026, wood, .020, 10)
    d = Vector((-.30, .62, .72)).normalized(); ball(top, .062, brass, seg=18)
    for a, b, r, r2, m in ((-.55, .40, .060, .060, brass), (.40, .92, .074, .074, teal), (.92, .98, .088, .088, brass), (-.70, -.55, .044, .044, teal), (-.76, -.70, .058, .034, brass), (-.02, .05, .070, .070, brass)): rod(top + d * a + Vector((0, 0, .08)), top + d * b + Vector((0, 0, .08)), r, m, r2, 28)
    lantern((-1.42, .86, .17), .95, 80)


def bougainvillea(x, y, z, w, drop, seed, deep=.55):
    """Flowers spilling over a wall, the only loud colour in the sand."""
    rnd = random.Random(seed); tones = [mat('bract %d' % i, c, .75) for i, c in enumerate(((.52, .022, .17), (.66, .045, .24), (.40, .015, .20)))]; leaf = mat('bract leaf', (.055, .13, .035), .7); v, f, kinds = [], [], []
    for k in range(int(w * drop * 300)):
        u = rnd.gauss(0, .40); fall = rnd.random() ** 1.5; edge = max(0, 1 - (u / 1.05) ** 2) * (.62 + .38 * noise.noise(Vector((u * 3 + seed, 0, 0)))); c = Vector((x + u * w, y - .10 - deep * (1 - fall) * rnd.random() * .55 - .05 * rnd.random(), z + .24 * (1 - fall) * rnd.random() - drop * fall * edge))
        n_ = Vector((rnd.gauss(0, .6), -1, rnd.gauss(.25, .5))).normalized(); a = n_.orthogonal().normalized(); b = n_.cross(a); s = rnd.uniform(.036, .064); kind = 3 if rnd.random() < .24 else rnd.choice((0, 1, 1, 2)); turn_ = rnd.random() * 6
        for q in range(1 if kind == 3 else 3): e = turn_ + q * 2.094; o_, p_ = a * math.cos(e) + b * math.sin(e), a * math.cos(e + 1.57) + b * math.sin(e + 1.57); b0 = len(v); v += [c, c + o_ * s + p_ * s * .62 + n_ * s * .35, c + o_ * s * 1.9 + n_ * s * .5, c + o_ * s - p_ * s * .62 + n_ * s * .35]; f.append((b0, b0 + 1, b0 + 2, b0 + 3)); kinds.append(kind)
    me = mesh('bracts', v, f); [me.materials.append(m) for m in (*tones, leaf)]; me.polygons.foreach_set('material_index', kinds); obj('bracts', me)
