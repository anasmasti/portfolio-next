"""Small things hidden in both worlds, one joint each, standing at its own origin.

Imported by people.py, which shades and exports them as trinkets.glb. Each is
built at the origin, then moved along x so their shading does not touch.
"""
from kit import *


def trinkets(B, paint, kinds):
    PLAIN, METAL, GLOW, LACQUER = kinds
    P = lambda name, c, k=PLAIN: paint('trinket ' + name, c, k)
    ink, cream, white = P('ink', (.012, .010, .012)), P('cream', (.80, .72, .58)), P('white', (.86, .84, .80), LACQUER)
    brass, silver, red_ = P('brass', (.80, .52, .16), METAL), P('silver', (.74, .72, .68), METAL), P('red', (.55, .035, .025), LACQUER)
    wood, wood2, stone = P('wood', (.36, .18, .07)), P('wood dark', (.16, .075, .03)), P('stone', (.30, .27, .24))
    at = [0.]

    def item(name, build):
        at[0] += 1.4; gx = at[0]
        with B.at('t-' + name, (gx, 0, 0)):
            before = set(bpy.data.objects); build()
            for o in set(bpy.data.objects) - before: o.location.x += gx

    def text(body, where, size, m, rot=(0, 0, 0)):
        c = bpy.data.curves.new('text', 'FONT'); c.body = body; c.size = size; c.extrude = .003; c.align_x = c.align_y = 'CENTER'
        o = bpy.data.objects.new('text', c); bpy.context.collection.objects.link(o); c.materials.append(m); o.location = where; o.rotation_euler = rot

    # ---------- Anas: the desert ----------
    def duck():
        y = P('duck', (.85, .58, .03), LACQUER)
        ball((0, 0, .10), .11, y, (1.3, 1, .78)); ball((.09, 0, .22), .07, y); ball((.18, 0, .21), .036, P('beak', (.85, .22, .02), LACQUER), (1.5, 1.1, .45))
        ball((-.12, 0, .15), .045, y, (1.3, .9, .7), rot=(0, -.6, 0))
        for s in (-1, 1): ball((.135, s * .045, .245), .012, ink)
    item('duck', duck)

    def teapot():
        tray = P('tray', (.78, .58, .26), METAL)
        lathe([(.001, 0), (.24, 0), (.25, .012), (.26, .03), (.24, .02), (.001, .02)], tray, seg=48)
        lathe([(.001, .02), (.06, .02), (.075, .05), (.085, .10), (.07, .15), (.035, .19), (.03, .215), (.045, .225), (.001, .23)], silver, (-.04, 0, 0), 40)
        ball((-.04, 0, .245), .015, silver); tube([(.02, 0, .07), (.09, 0, .12), (.13, 0, .19), (.15, 0, .2)], .009, silver, res=2)
        tube([(-.11, 0, .17), (-.15, 0, .15), (-.15, 0, .07), (-.11, 0, .05)], .008, silver, res=2)
        glass = P('tea glass', (.20, .34, .12), LACQUER); gold = P('glass gold', (.86, .60, .2), METAL)
        for k, (x, y) in enumerate(((.12, -.1), (.13, .1))):
            lathe([(.001, .02), (.025, .02), (.03, .1), (.001, .1)], glass, (x, y, 0), 20); lathe([(.031, .07), (.032, .085), (.031, .085)], gold, (x, y, 0), 20)
    item('teapot', teapot)

    def slipper():
        leather = P('babouche', (.78, .55, .10))
        sole = [(.14 * math.cos(a) * (1.35 if math.cos(a) > 0 else 1), .055 * math.sin(a) * (1 - .3 * max(0, math.cos(a)))) for a in np.linspace(0, math.tau, 32, endpoint=False)]
        plate(sole, [], .018, P('sole', (.30, .16, .06)), (0, 0, .009), (0, 0, 0), .004)
        ball((.05, 0, .016), .13, leather, (1.12, .44, .42))
        box((-.1, 0, .024), (.08, .1, .012), leather, .006)  # the heel, folded flat as it is worn
    item('slipper', slipper)

    def lamp():
        lathe([(.001, 0), (.05, 0), (.06, .012), (.12, .05), (.13, .075), (.09, .10), (.03, .11), (.02, .14), (.03, .15), (.001, .155)], brass, (0, 0, 0), 40, scale=(1.3, 1, 1))
        tube([(.12, 0, .07), (.2, 0, .1), (.27, 0, .13), (.29, 0, .14)], .016, brass, res=3); ball((.29, 0, .14), .012, P('flame', (1, .55, .15), GLOW))
        tube([(-.15, 0, .09), (-.23, 0, .12), (-.22, 0, .04), (-.15, 0, .04)], .01, brass, res=2)
    item('lamp', lamp)

    def floppy():
        s = 2.8; navy = P('floppy', (.025, .05, .14))
        box((0, 0, .0018 * s), (.09 * s, .093 * s, .0036 * s), navy, .002)
        box((0, .028 * s, .0038 * s), (.05 * s, .035 * s, .0006 * s), silver, .0005)
        box((0, -.018 * s, .0038 * s), (.07 * s, .05 * s, .0006 * s), white, .0005)
        text('ANAS v1', (0, -.018 * s, .0042 * s), .011 * s, ink)
    item('floppy', floppy)

    def esc():
        cap = P('keycap', (.80, .76, .68))
        box((0, 0, .05), (.17, .17, .1), cap, .015, taper=.78); box((0, 0, .1), (.12, .12, .004), P('keycap top', (.86, .82, .74)), .004)
        text('Esc', (0, 0, .103), .045, ink)
    item('esc', esc)

    def mug():
        glaze = P('mug', (.50, .16, .07), LACQUER)
        lathe([(.001, 0), (.055, 0), (.06, .01), (.062, .11), (.056, .11), (.052, .015), (.001, .015)], glaze, seg=36)
        lathe([(.001, .085), (.054, .085), (.001, .086)], P('coffee', (.05, .022, .01), LACQUER), seg=36)
        tube([(.06, 0, .085), (.095, 0, .08), (.1, 0, .05), (.06, 0, .03)], .009, glaze, res=2)
    item('mug', mug)

    def compass():
        lathe([(.001, 0), (.08, 0), (.085, .012), (.082, .03), (.075, .03), (.07, .02), (.001, .02)], brass, seg=40)
        lathe([(.001, .021), (.07, .021), (.001, .0215)], cream, seg=40)
        plate([(-.006, 0), (0, .06), (.006, 0)], [], .002, red_, (0, 0, .025), (0, 0, .4), 0)
        plate([(-.006, 0), (0, -.06), (.006, 0)], [], .002, white, (0, 0, .025), (0, 0, .4), 0)
        ball((0, 0, .027), .006, brass); tube([(0, .085, .02), (0, .1, .03), (0, .105, .02)], .005, brass, res=2)
    item('compass', compass)

    def hourglass():
        glass = P('hourglass glass', (.55, .62, .64), LACQUER); sand = P('hourglass sand', (.78, .55, .30))
        for z in (0, .26): box((0, 0, z + .01), (.14, .14, .02), wood, .004)
        for a in range(3): t = a / 3 * math.tau; rod((.055 * math.cos(t), .055 * math.sin(t), .02), (.055 * math.cos(t), .055 * math.sin(t), .26), .006, wood2, seg=8)
        lathe([(.012, .135), (.04, .16), (.045, .22), (.03, .255), (.001, .258)], glass, seg=28); lathe([(.001, .02), (.03, .025), (.045, .06), (.04, .12), (.012, .135)], glass, seg=28)
        lathe([(.001, .03), (.04, .03), (.02, .075), (.001, .085)], sand, seg=24)
    item('hourglass', hourglass)

    def fossil():
        ball((0, 0, .02), .16, stone, (1.2, 1, .25))
        pts = [((.012 + .1 * t ** 1.6) * math.cos(t * 3.4 * math.pi), (.012 + .1 * t ** 1.6) * math.sin(t * 3.4 * math.pi), .055) for t in np.linspace(0, 1, 60)]
        for k, p in enumerate(pts[:-1]):
            r = .006 + .022 * (k / 60) ** 1.4; ball(p, r, P('ammonite', (.62, .52, .38)), seg=10)
    item('fossil', fossil)

    def scarab():
        shell = P('scarab', (.06, .32, .20), METAL)
        ball((0, 0, .05), .08, shell, (1.25, .95, .55)); ball((.1, 0, .045), .035, shell, (1, 1.1, .7))
        box((-.005, 0, .085), (.17, .004, .01), P('scarab line', (.02, .08, .05), METAL), .001)
        for s in (-1, 1):
            for k, x in enumerate((-.05, 0, .05)): tube([(x, s * .05, .04), (x + .01, s * .11, .03), (x + .02 * (k - 1), s * .14, .0)], .005, ink, res=1)
        tube([(.13, .015, .05), (.17, .03, .07)], .003, ink, res=1); tube([(.13, -.015, .05), (.17, -.03, .07)], .003, ink, res=1)
    item('scarab', scarab)

    def camel():
        w = P('camel', (.55, .33, .14))
        ball((0, 0, .2), .1, w, (1.4, .8, .7)); ball((-.01, 0, .28), .06, w, (1.2, .9, .9))
        capsule((.12, 0, .22), (.17, 0, .33), .03, w, .025); capsule((.16, 0, .34), (.24, 0, .33), .03, w, .02)
        for x in (-.09, .09):
            for y in (-.04, .04): capsule((x, y, .16), (x + .01, y, 0.01), .016, w, .013)
        P2 = P('saddle', (.45, .05, .05)); box((-.01, 0, .325), (.1, .13, .01), P2, .003)
        tube([(-.13, 0, .21), (-.16, 0, .14)], .006, w, res=1)
    item('camel', camel)

    def semicolon():
        pale = P('pebble', (.62, .58, .52))
        ball((0, .07, .022), .05, pale, (1, 1, .5)); ball((0, -.04, .022), .05, pale, (1, 1, .5))
        capsule((.0, -.06, .018), (-.035, -.13, .012), .028, pale, .008)
    item('semicolon', semicolon)

    # ---------- Muzvn00: the rain ----------
    def pad():
        body = P('pad', (.05, .05, .06))
        box((0, 0, .03), (.13, .085, .035), body, .015)
        for s in (-1, 1): capsule((s * .065, .01, .03), (s * .1, -.06, .02), .03, body, .025)
        for x in (-.035, .035): rod((x, -.01, .045), (x, -.01, .065), .012, P('stick', (.12, .12, .13)), seg=16)
        for k, (dx, dy, c) in enumerate(((.07, .025, (.05, .5, .2)), (.09, .005, (.7, .05, .05)), (.05, .005, (.05, .2, .8)), (.07, -.015, (.8, .6, .05)))):
            ball((dx, dy + .02, .05), .007, P('button %d' % k, c, LACQUER))
        box((-.07, .02, .05), (.03, .01, .005), ink, .002); box((-.07, .02, .05), (.01, .03, .005), ink, .002)
        ball((0, .035, .048), .006, P('pad light', (.2, .6, 1.), GLOW))
    item('pad', pad)

    def maneki():
        gold = P('koban', (.85, .6, .15), METAL)
        ball((0, 0, .1), .1, white, (1, .85, 1.05)); ball((0, 0, .25), .08, white, (1.1, .95, .95))
        for s in (-1, 1): lathe([(.03, 0), (.001, .05)], white, (s * .05, 0, .31), 4, rot=(0, s * .3, 0))
        capsule((.07, -.02, .18), (.09, -.02, .32), .03, white, .028)
        tube([(-.09, -.06, .17), (0, -.09, .175), (.09, -.06, .17)], .012, red_, res=2); ball((0, -.095, .155), .018, gold)
        box((-.03, -.085, .09), (.07, .01, .045), gold, .004)
        for s in (-1, 1): ball((s * .03, -.072, .26), .01, ink)
        ball((0, -.078, .24), .008, P('nose', (.7, .3, .3), LACQUER))
    item('maneki', maneki)

    def umbrella():
        paper = P('wagasa', (.62, .06, .05)); inner = P('wagasa inside', (.50, .30, .16))
        before = set(bpy.data.objects)
        lathe([(.001, .2), (.2, .15), (.42, 0), (.41, -.012), (.001, .19)], paper, (0, 0, .5), 16, smooth=False)
        for k in range(16): t = k / 16 * math.tau; tube([(0, 0, .7), (.2 * math.cos(t), .2 * math.sin(t), .652), (.415 * math.cos(t), .415 * math.sin(t), .5)], .004, inner, res=1)
        rod((0, 0, 0), (0, 0, .72), .01, wood2, seg=8); rod((0, 0, 0), (0, 0, .13), .016, P('grip', (.06, .04, .03)), seg=10)
        # Dropped on its side: the rim and the end of the handle touch the ground.
        turn = Matrix.Rotation(1.18, 4, 'X')
        for o in set(bpy.data.objects) - before: o.matrix_world = Matrix.Translation((0, 0, .07)) @ turn @ o.matrix_world
    item('umbrella', umbrella)

    def ramen():
        lathe([(.001, 0), (.05, 0), (.06, .01), (.13, .07), (.14, .1), (.13, .1), (.12, .075), (.001, .06)], P('bowl', (.03, .025, .028), LACQUER), seg=40)
        lathe([(.001, .085), (.125, .085), (.001, .086)], P('broth', (.55, .32, .12), LACQUER), seg=40)
        for k in range(9): t = k / 9 * math.tau; tube([(.02 * math.cos(t), .02 * math.sin(t), .088), (.07 * math.cos(t + .5), .07 * math.sin(t + .5), .09), (.1 * math.cos(t + .3), .1 * math.sin(t + .3), .088)], .004, P('noodle', (.86, .74, .42)), res=1)
        ball((.04, -.04, .088), .03, white, (1, 1, .55)); ball((.04, -.04, .1), .017, P('yolk', (.85, .45, .04), LACQUER), (1, 1, .4))
        box((-.06, .03, .11), (.06, .004, .06), P('nori', (.02, .05, .03)), .002, rot=(.3, 0, .4))
        for s in (-1, 1): rod((-.16, s * .015, .105), (.18, s * .01 - .03, .105), .005, wood, .003, seg=6)
    item('ramen', ramen)

    def crane():
        paper = P('crane', (.85, .50, .55)); fold = P('crane fold', (.70, .36, .42))
        obj('crane', mesh('crane', [(-.06, 0, .03), (.06, 0, .03), (0, -.03, .06), (0, .03, .06), (0, 0, .0)], [(0, 2, 1), (0, 1, 3), (0, 4, 2), (1, 2, 4), (0, 3, 4), (1, 4, 3)]), paper)
        obj('wing', mesh('wing', [(-.04, 0, .06), (.04, 0, .06), (0, -.16, .1), (0, .16, .1)], [(0, 1, 2), (1, 0, 3)]), fold)
        obj('neck', mesh('neck', [(.05, -.006, .03), (.05, .006, .03), (.13, 0, .14), (.15, 0, .13)], [(0, 1, 2), (2, 1, 3)]), paper)
        obj('tail', mesh('tail', [(-.05, -.006, .03), (-.05, .006, .03), (-.14, 0, .12)], [(0, 1, 2)]), paper)
        for o in [o for o in bpy.data.objects if o.name.split('.')[0] in ('crane', 'wing', 'neck', 'tail') and not o.modifiers]: mod(o, 'SOLIDIFY', thickness=.004)
    item('crane', crane)

    def daruma():
        ball((0, 0, .13), .13, red_, (1, .95, 1.05)); ball((0, -.06, .17), .08, white, (1, .75, .9))
        ball((-.03, -.12, .19), .016, ink); ball((.03, -.12, .19), .016, P('empty eye', (.9, .88, .84)))
        tube([(-.05, -.115, .15), (0, -.12, .13), (.05, -.115, .15)], .005, ink, res=1)
    item('daruma', daruma)

    def token():
        lathe([(.001, 0), (.07, 0), (.075, .006), (.075, .012), (.07, .018), (.001, .018)], brass, seg=40)
        star = [((.045 if k % 2 == 0 else .02) * math.cos(k * math.pi / 5 + math.pi / 2), (.045 if k % 2 == 0 else .02) * math.sin(k * math.pi / 5 + math.pi / 2)) for k in range(10)]
        plate(star, [], .004, P('token star', (.95, .7, .25), METAL), (0, 0, .02), (0, 0, 0), .001)
    item('token', token)

    def headset():
        black = P('headset', (.035, .035, .04))
        tube([(.11 * math.cos(t), 0, .11 + .11 * math.sin(t)) for t in np.linspace(0, math.pi, 16)], .012, black, res=2)
        for s in (-1, 1):
            lathe([(.001, 0), (.05, 0), (.055, .02), (.05, .04), (.001, .045)], black, (s * .11, 0, .1), 24, rot=(0, s * math.pi / 2, 0))
            ball((s * .155, 0, .1), .014, P('headset glow', (.1, .7, 1.), GLOW), (.4, 1, 1))
        tube([(-.13, -.02, .07), (-.1, -.08, .04), (-.05, -.1, .04)], .005, black, res=1)
    item('headset', headset)

    def lotus():
        lathe([(.001, 0), (.24, 0), (.24, .006), (.001, .006)], P('lily pad', (.06, .20, .06)), seg=36)
        pink = P('lotus', (.85, .42, .55), LACQUER); pale = P('lotus pale', (.92, .75, .78), LACQUER)
        for ring_, (n, r, tilt, m) in enumerate(((8, .07, .9, pink), (6, .04, .5, pale))):
            for k in range(n): t = k / n * math.tau + ring_ * .3; ball((r * math.cos(t), r * math.sin(t), .05), .05, m, (.5, .25, 1.1), rot=(0, tilt, t))
        ball((0, 0, .06), .02, P('lotus heart', (.9, .7, .2), LACQUER))
    item('lotus', lotus)

    def tanuki():
        clay = P('tanuki', (.38, .24, .13)); pale = P('tanuki belly', (.72, .60, .45))
        ball((0, 0, .15), .14, clay, (1, .9, 1)); ball((0, -.07, .13), .1, pale, (1, .7, 1)); ball((0, 0, .34), .085, clay)
        lathe([(.001, .0), (.15, 0), (.15, .012), (.06, .03), (.001, .07)], P('straw', (.70, .55, .26)), (0, 0, .39), 28)
        for s in (-1, 1): ball((s * .035, -.075, .35), .012, ink)
        ball((0, -.085, .33), .012, ink); lathe([(.001, 0), (.04, 0), (.045, .06), (.02, .1), (.02, .12), (.001, .12)], P('sake', (.55, .42, .2)), (.13, -.03, .02), 16)
    item('tanuki', tanuki)

    def can():
        r = (math.pi / 2, 0, .6)
        lathe([(.03, .012), (.033, .02), (.033, .145), (.03, .155)], P('can', (.05, .35, .12), METAL), (0, 0, .034), 28, rot=r)
        lathe([(.033, .07), (.0335, .1), (.033, .1)], P('can band', (.85, .85, .8), LACQUER), (0, 0, .034), 28, rot=r)
        for a, b in (((.001, 0), (.03, .012)), ((.03, .155), (.001, .166))): lathe([a, b], silver, (0, 0, .034), 28, rot=r)
    item('can', can)

    def card():
        s = 2.2
        box((0, 0, .002 * s), (.055 * s, .085 * s, .004 * s), P('card back', (.30, .05, .04)), .002)
        box((0, 0, .0045 * s), (.05 * s, .08 * s, .0008 * s), P('card sky', (.62, .10, .06)), .0005)
        lathe([(.001, 0), (.018 * s, 0), (.001, .0006 * s)], P('card moon', (.95, .9, .75)), (0, .015 * s, .005 * s), 24)
        box((0, -.027 * s, .0049 * s), (.05 * s, .026 * s, .0006 * s), P('card hill', (.06, .05, .04)), .0003)
    item('card', card)

    def floating():
        box((0, 0, .03), (.2, .2, .04), wood2, .006)
        box((0, 0, .15), (.15, .15, .2), P('lantern paper', (1., .72, .38), GLOW), .004)
        for x in (-1, 1):
            for y in (-1, 1): rod((x * .078, y * .078, .05), (x * .078, y * .078, .25), .006, wood, seg=6)
        box((0, 0, .26), (.19, .19, .02), wood2, .006)
    item('lantern', floating)
