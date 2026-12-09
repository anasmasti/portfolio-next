"""Build five stylized loot chests and seven skill payloads in Blender.

Each chest is modelled from planks, straps, rivets and locks. Its hand-painted
look (wood grain, worn bright edges, top light and shadowed seams) is then baked
into one texture per part, so the browser only draws a lit, textured mesh.

  blender -b --factory-startup -P scripts/model-chest.py -- [fast] [preview=PATH] [open]
"""
import math
import random
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
FAST = "fast" in ARGS
PREVIEW = next((a.split("=", 1)[1] for a in ARGS if a.startswith("preview=")), None)
OPEN = "open" in ARGS
FOCUS = next((a.split("=", 1)[1] for a in ARGS if a.startswith("focus=")), None)
# Texture size and WebP quality of each part, and an optional output folder.
TEX = int(next((a.split("=", 1)[1] for a in ARGS if a.startswith("tex=")), 768))
QUALITY = int(next((a.split("=", 1)[1] for a in ARGS if a.startswith("quality=")), 70))
OUT = next((a.split("=", 1)[1] for a in ARGS if a.startswith("out=")), None)

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(OUT) if OUT else Path(__file__).resolve().parents[1] / "public" / "models"
out.mkdir(exist_ok=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 4 if FAST else 24
scene.render.bake.margin = 6

W, D, RIM, R = 1.40, .84, .545, .435   # body width, depth, rim height, lid radius
HINGE = (0, .43, RIM)


# ---------------------------------------------------------------- materials

def lin(hexcode):
    h = hexcode.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def material(name, color, metal=0, rough=.46):
    """A plain material, used by the skill payloads."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    for key, value in [("Base Color", (*color, 1)), ("Metallic", metal), ("Roughness", rough)]:
        bs.inputs[key].default_value = value
    return m


def paint(label, base, dark, edge, metal=0., rough=.72, grain=0., edge_amt=.85,
          ao=.3, scale=4.5, speckle=.1, cloud=.35):
    """A procedural hand-painted surface, rendered as emission so it bakes as-is."""
    m = bpy.data.materials.new(label)
    m.use_nodes = True
    m["metal"], m["rough"] = metal, rough
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    N.clear()
    out_node = N.new("ShaderNodeOutputMaterial")
    emit = N.new("ShaderNodeEmission")
    L.new(emit.outputs[0], out_node.inputs["Surface"])

    def plug(sock, v):
        if isinstance(v, (tuple, list, int, float)):
            sock.default_value = v
        else:
            L.new(v, sock)

    def vm(op, a, b=None, s=None):
        n = N.new("ShaderNodeVectorMath")
        n.operation = op
        plug(n.inputs[0], a)
        if b is not None:
            plug(n.inputs[1], b)
        if s is not None:
            plug(n.inputs[3], s)
        return n.outputs[1] if op == "DOT_PRODUCT" else n.outputs[0]

    def fm(op, a, b=0., clamp=False):
        n = N.new("ShaderNodeMath")
        n.operation = op
        n.use_clamp = clamp
        plug(n.inputs[0], a)
        plug(n.inputs[1], b)
        return n.outputs[0]

    def mix(a, b, t):
        return vm("ADD", a, vm("SCALE", vm("SUBTRACT", b, a), s=t))

    uv = N.new("ShaderNodeUVMap")
    uv.uv_map = "UVMap"
    geo = N.new("ShaderNodeNewGeometry")
    sep_n = N.new("ShaderNodeSeparateXYZ")
    L.new(geo.outputs["Normal"], sep_n.inputs[0])
    sep_p = N.new("ShaderNodeSeparateXYZ")
    L.new(geo.outputs["Position"], sep_p.inputs[0])

    # Wood grain: long distorted bands along each plank, plus soft blotches.
    wave = N.new("ShaderNodeTexWave")
    wave.wave_type, wave.bands_direction = "BANDS", "Y"
    for k, v in [("Scale", scale), ("Distortion", 1.6), ("Detail", 2.), ("Detail Scale", 1.6), ("Detail Roughness", .5)]:
        wave.inputs[k].default_value = v
    L.new(uv.outputs[0], wave.inputs["Vector"])
    noise = N.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 4.
    noise.inputs["Detail"].default_value = 4.
    L.new(uv.outputs[0], noise.inputs["Vector"])
    fine = N.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 60.
    L.new(geo.outputs["Position"], fine.inputs["Vector"])

    g = fm("POWER", wave.outputs["Fac"], 5.)
    # Long streaks: noise stretched along the plank.
    stretch = N.new("ShaderNodeVectorMath")
    stretch.operation = "MULTIPLY"
    L.new(uv.outputs[0], stretch.inputs[0])
    stretch.inputs[1].default_value = (.35, 9., 1.)
    streak = N.new("ShaderNodeTexNoise")
    streak.inputs["Scale"].default_value = 1.5
    streak.inputs["Detail"].default_value = 3.
    L.new(stretch.outputs[0], streak.inputs["Vector"])
    st = fm("MULTIPLY", fm("SUBTRACT", streak.outputs["Fac"], .42, True), 1.6)
    t = fm("ADD", fm("MULTIPLY", fm("ADD", fm("MULTIPLY", g, .55), st), grain),
           fm("MULTIPLY", fm("SUBTRACT", noise.outputs["Fac"], .5), cloud), clamp=True)
    col = mix(base, dark, t)
    col = mix(col, dark, fm("MULTIPLY", fm("SUBTRACT", fine.outputs["Fac"], .45, True), speckle))

    tone = N.new("ShaderNodeAttribute")
    tone.attribute_name = "tone"
    col = vm("SCALE", col, s=fm("ADD", .86, fm("MULTIPLY", tone.outputs["Fac"], .28)))

    # Painted light: tops brighter, the base of the chest darker.
    col = vm("SCALE", col, s=fm("ADD", .86, fm("MULTIPLY", sep_n.outputs["Z"], .2)))
    col = vm("SCALE", col, s=fm("ADD", .7, fm("MULTIPLY", sep_p.outputs["Z"], .45), clamp=False))

    # Worn edges: where a rounded normal leans away from the face, paint it bright.
    bevel = N.new("ShaderNodeBevel")
    bevel.samples = 8
    bevel.inputs["Radius"].default_value = .018
    bend = fm("SUBTRACT", 1., vm("DOT_PRODUCT", bevel.outputs["Normal"], geo.outputs["Normal"]))
    e = fm("MULTIPLY", bend, 14., clamp=True)
    e = fm("MULTIPLY", e, fm("ADD", .55, fm("MULTIPLY", noise.outputs["Fac"], .9)), clamp=True)
    col = mix(col, edge, fm("MULTIPLY", e, edge_amt))

    # Contact shadows in seams and under straps.
    occ = N.new("ShaderNodeAmbientOcclusion")
    occ.samples = 8
    occ.only_local = True
    occ.inputs["Distance"].default_value = .16
    col = vm("SCALE", col, s=fm("ADD", ao, fm("MULTIPLY", occ.outputs["AO"], 1 - ao)))

    plug(emit.inputs["Color"], col)
    return m


# ------------------------------------------------------------------ geometry

parts = []
rng = random.Random(11)


def grain_uv(o, along=None, offset=None):
    """UVs that run along the part's length, so grain follows each plank."""
    me = o.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv = me.uv_layers["UVMap"] if "UVMap" in me.uv_layers else me.uv_layers[0]
    uv.name = "UVMap"
    co = [v.co for v in me.vertices]
    if along is None:
        span = [max(c[i] for c in co) - min(c[i] for c in co) for i in range(3)]
        along = max(range(3), key=lambda i: span[i])
    off = offset if offset is not None else (rng.uniform(0, 9), rng.uniform(0, 9))
    for poly in me.polygons:
        n = poly.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        other = next(i for i in range(3) if i not in (axis, along)) if axis != along else (along + 1) % 3
        for li in poly.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (c[along] * .9 + off[0], c[other] * 2.2 + off[1])


def finish(o, mat, bevel=0., segments=3, smooth=False):
    o.data.materials.clear()
    o.data.materials.append(mat)
    if not o.get("uv_done"):
        grain_uv(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    if bevel:
        mod = o.modifiers.new("Rolled edges", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.shade_smooth()
        mod = o.modifiers.new("Flat faces", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    attr = o.data.attributes.new("tone", "FLOAT", "POINT")
    v = rng.random()
    attr.data.foreach_set("value", [v] * len(o.data.vertices))
    parts.append(o)
    return o


def box(at, size, mat, bevel=.012, rot=None, segments=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    grain_uv(o)
    o["uv_done"] = 1
    if rot:
        o.rotation_euler = rot
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    return finish(o, mat, bevel, segments)


def cyl(at, r, depth, mat, axis="Z", verts=16, bevel=.004, rot=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=at)
    o = bpy.context.object
    if axis == "X":
        o.rotation_euler.y = math.pi / 2
    if axis == "Y":
        o.rotation_euler.x = math.pi / 2
    if rot:
        o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return finish(o, mat, bevel, 2)


def dome(at, r, mat, normal=(0, -1, 0), flat=.55):
    """A round rivet head facing along normal."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=r, location=at)
    o = bpy.context.object
    o.scale = (1, 1, flat)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector(normal).to_track_quat("Z", "Y")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return finish(o, mat, 0, smooth=True)


def sphere(at, r, mat, scale=(1, 1, 1), sub=3, smooth=True):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=at)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, mat, 0, smooth=smooth)


def gem(at, r, mat, normal=(0, -1, 0), flat=.6):
    """A faceted cut stone."""
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=r, radius2=r * .55, depth=r * .7, location=at)
    o = bpy.context.object
    o.scale = (1, 1, flat)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector(normal).to_track_quat("Z", "Y")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return finish(o, mat, 0)


def mesh_object(bm, name="part"):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def tube(points, radii, mat, sides=10):
    """A swept tube for horns, handles, shackles and filigree."""
    pts = [Vector(p) for p in points]
    bm = bmesh.new()
    rings = []
    u = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if u is None:
            ref = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
            u = t.cross(ref).normalized()
        else:
            u = (u - t * u.dot(t)).normalized()
        v = t.cross(u)
        r = max(radii[i], 1e-4)
        rings.append([bm.verts.new(p + (u * math.cos(a) + v * math.sin(a)) * r)
                      for a in (2 * math.pi * k / sides for k in range(sides))])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    o = mesh_object(bm, "tube")
    return finish(o, mat, 0, smooth=True)


def arc(x, r_in, r_out, width, mat, a0=0., a1=math.pi, segs=28, bevel=.006):
    """A curved strap around the lid at x."""
    bm = bmesh.new()
    rows = []
    for i in range(segs + 1):
        a = a0 + (a1 - a0) * i / segs
        c, s = math.cos(a), math.sin(a)
        rows.append([bm.verts.new((x + dx, -r * c, RIM + r * s))
                     for dx, r in [(-width / 2, r_in), (width / 2, r_in), (width / 2, r_out), (-width / 2, r_out)]])
    for a, b in zip(rows, rows[1:]):
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1][::-1])
    o = mesh_object(bm, "arc")
    bpy.context.view_layer.objects.active = o
    return finish(o, mat, bevel, 2)


def half_drum(x, r, depth, mat, bevel=.01, verts=40):
    """Half a cylinder lying along X, flat side down at the rim."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=(x, 0, RIM))
    o = bpy.context.object
    o.rotation_euler.y = math.pi / 2
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True)
    bmesh.ops.holes_fill(bm, edges=bm.edges[:], sides=0)
    bm.to_mesh(o.data)
    bm.free()
    return finish(o, mat, bevel, 2)


def assembly(name, pivot=(0, 0, 0), size=TEX):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    parts.clear()
    if size:
        bake(o, size)
    scene.cursor.location = pivot
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


def bake(o, size):
    """Bake the painted look into one texture and swap in plain textured materials."""
    if FAST:
        size //= 2
    me = o.data
    layer = me.uv_layers.new(name="bake")
    me.uv_layers.active = layer
    layer.active_render = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    img = bpy.data.images.new(o.name, size, size)
    for slot in o.material_slots:
        nt = slot.material.node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        nt.nodes.active = node
    bpy.ops.object.bake(type="EMIT")
    img.pack()
    me.uv_layers.remove(me.uv_layers["UVMap"])
    me.attributes.remove(me.attributes["tone"])
    for slot in o.material_slots:
        src = slot.material
        m = bpy.data.materials.new(f"{src.name} {o.name}")
        m.use_nodes = True
        bs = m.node_tree.nodes["Principled BSDF"]
        tex = m.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = img
        m.node_tree.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
        bs.inputs["Metallic"].default_value = src["metal"]
        bs.inputs["Roughness"].default_value = src["rough"]
        slot.material = m


# ------------------------------------------------------------------- paints

# Night woods and starlit metals, in the galaxy's palette: deep navy and plum,
# with lavender, star white and pale cyan for the light.
glow = paint("Chest glow", lin("#e9e4ff"), lin("#cfc6ff"), lin("#ffffff"), rough=.6, edge_amt=0, ao=.8)
hole = paint("Paint dark", lin("#0b0a14"), lin("#04040a"), lin("#262338"), rough=.9, ao=1)
inside = paint("Wood inside", lin("#211d33"), lin("#0d0b18"), lin("#383252"), grain=.5, ao=.5)

moon_wood = paint("Wood moon", lin("#3f4a70"), lin("#151a31"), lin("#9aa8e0"), grain=.7)
star_wood = paint("Wood star", lin("#213a52"), lin("#0b1522"), lin("#8fd3e6"), grain=.7)
astral_wood = paint("Wood astral", lin("#4d3163"), lin("#1c1029"), lin("#c09ade"), grain=.75)
nebula = paint("Wood nebula", lin("#4a2f80"), lin("#145068"), lin("#c9d6ff"), grain=.1, scale=2.5, speckle=.05, cloud=1.6)
pirate_wood = paint("Wood pirate", lin("#5e5270"), lin("#211b2b"), lin("#c9bcdc"), grain=.85)

silver = paint("Metal moonsilver", lin("#bcc3dd"), lin("#3c4262"), lin("#ffffff"), metal=.6, rough=.3, speckle=.2)
gold = paint("Metal champagne", lin("#e6cc98"), lin("#665030"), lin("#fff5da"), metal=.6, rough=.32, speckle=.2)
night = paint("Metal night", lin("#2f3454"), lin("#0e1022"), lin("#98a1d6"), metal=.55, rough=.4, speckle=.25)
dark_iron = paint("Metal iron", lin("#40465c"), lin("#16181f"), lin("#a9b1ca"), metal=.55, rough=.45, speckle=.35)

amethyst = paint("Gem amethyst", lin("#c6a0ff"), lin("#4b2a8c"), lin("#f6edff"), rough=.15, edge_amt=.6, ao=.6, speckle=0)
aqua = paint("Gem aqua", lin("#90cfdf"), lin("#1c5a6a"), lin("#eafcff"), rough=.15, edge_amt=.6, ao=.6, speckle=0)
starlight = paint("Gem starlight", lin("#e2e7ff"), lin("#8d96cc"), lin("#ffffff"), rough=.3, edge_amt=.3, ao=.9, speckle=0)
bone = paint("Bone", lin("#dcd6e6"), lin("#6c6584"), lin("#fbf9ff"), rough=.8, grain=.15, scale=3.)


# ------------------------------------------------------------ chest pieces

def jit(a):
    return rng.uniform(-a, a)


def plank_walls(wood, rows=3, z0=.09):
    h = (RIM - z0) / rows
    for i in range(rows):
        zc = z0 + h * (i + .5)
        for s in (-1, 1):
            box((jit(.006), s * (D / 2 - .035) + jit(.004), zc + jit(.003)),
                (W - .02 + jit(.012), .07, h - .016), wood, .018, (jit(.01), 0, jit(.005)))
            box((s * (W / 2 - .035) + jit(.004), jit(.006), zc + jit(.003)),
                (.07, D - .14, h - .016), wood, .018, (0, jit(.01), jit(.005)))
    for s in (-1, 1):
        box((0, s * (D / 2 - .076), (RIM + z0) / 2), (W - .15, .012, RIM - z0 - .01), inside, 0)
        box((s * (W / 2 - .076), 0, (RIM + z0) / 2), (.012, D - .15, RIM - z0 - .01), inside, 0)
    box((0, 0, .43), (W - .15, D - .15, .03), glow, 0)


def panel_walls(mat, z0=.09):
    """Smooth painted walls for the relic chest."""
    for s in (-1, 1):
        box((0, s * (D / 2 - .035), (RIM + z0) / 2), (W - .02, .07, RIM - z0), mat, .012)
        box((s * (W / 2 - .035), 0, (RIM + z0) / 2), (.07, D - .14, RIM - z0), mat, .012)
        box((0, s * (D / 2 - .076), (RIM + z0) / 2), (W - .15, .012, RIM - z0 - .01), inside, 0)
        box((s * (W / 2 - .076), 0, (RIM + z0) / 2), (.012, D - .15, RIM - z0 - .01), inside, 0)
    box((0, 0, .43), (W - .15, D - .15, .03), glow, 0)


def plinth(mat, h=.09, grow=.06):
    box((0, 0, h / 2), (W + grow, D + grow, h), mat, .022)


def rim_rail(mat, t=.05, h=.045, out=.012):
    for s in (-1, 1):
        box((0, s * (D / 2 + out - t / 2 + .02), RIM - h / 2), (W + 2 * out, t, h), mat, .012)
        box((s * (W / 2 + out - t / 2 + .02), 0, RIM - h / 2), (t, D + 2 * out, h), mat, .012)


def corner_posts(mat, s=.11, z0=0., z1=RIM, bevel=.022, rivets=None):
    for x in (-1, 1):
        for y in (-1, 1):
            cx, cy = x * (W / 2 - s / 2 + .03), y * (D / 2 - s / 2 + .03)
            box((cx, cy, (z0 + z1) / 2), (s, s, z1 - z0), mat, bevel)
            if rivets:
                for k in range(3):
                    z = z0 + .1 + (z1 - z0 - .2) * k / 2
                    dome((cx, cy + y * s / 2, z), .017, rivets, (0, y, 0))
                    dome((cx + x * s / 2, cy, z), .017, rivets, (x, 0, 0))


def corner_brackets(mat, rivets, z0=.09, z1=RIM - .01):
    for x in (-1, 1):
        for y in (-1, 1):
            cx, cy = x * (W / 2 + .004), y * (D / 2 + .004)
            box((cx - x * .07, cy, (z0 + z1) / 2), (.16, .028, z1 - z0), mat, .01)
            box((cx, cy - y * .07, (z0 + z1) / 2), (.028, .16, z1 - z0), mat, .01)
            for z in (z0 + .07, z1 - .07):
                dome((cx - x * .09, cy + y * .014, z), .017, rivets, (0, y, 0))
                dome((cx + x * .014, cy - y * .09, z), .017, rivets, (x, 0, 0))


def straps(xs, mat, rivets=None, w=.1, t=.03, z0=.09, z1=RIM, n=3, back=True):
    for x in xs:
        for s in ((-1, 1) if back else (-1,)):
            y = s * (D / 2 + .012)
            box((x, y, (z0 + z1) / 2), (w, t, z1 - z0), mat, .01)
            if rivets:
                for k in range(n):
                    dome((x, y + s * t / 2, z0 + .07 + (z1 - z0 - .14) * k / max(n - 1, 1)), .017, rivets, (0, s, 0))


def side_handles(mat):
    for s in (-1, 1):
        x = s * (W / 2 + .03)
        box((x, 0, .38), (.03, .16, .1), mat, .01)
        tube([(x + s * .02, -.08, .36), (x + s * .07, -.07, .29), (x + s * .085, 0, .26), (x + s * .07, .07, .29), (x + s * .02, .08, .36)],
             [.016] * 5, mat)


def lid_core(back=inside):
    half_drum(0, R - .03, W - .04, back)


def lid_slats(wood, n=7, length=W):
    w = 2 * R * math.sin(math.pi / (2 * n)) - .012
    for i in range(n):
        a = (i + .5) * math.pi / n
        rad = R - .035 + jit(.003)
        box((jit(.006), -rad * math.cos(a), RIM + rad * math.sin(a)),
            (length - .02 + jit(.012), w, .07), wood, .018, (math.pi / 2 - a + jit(.012), 0, 0))


def lid_ends(mat, t=.05):
    for s in (-1, 1):
        half_drum(s * (W / 2 - t / 2 + .005), R - .005, t, mat, .012)


def lid_bands(xs, mat, rivets=None, w=.1, n=5, lift=.022):
    for x in xs:
        arc(x, R - .01, R + lift, w, mat)
        if rivets:
            for k in range(n):
                a = .25 + (math.pi - .5) * k / (n - 1)
                r = R + lift
                dome((x, -r * math.cos(a), RIM + r * math.sin(a)), .017, rivets, (0, -math.cos(a), math.sin(a)))


def lid_lip(mat, h=.05):
    """A metal edge along the front of the lid where it meets the body."""
    box((0, -R - .004, RIM + h / 2 - .005), (W + .01, .04, h), mat, .01)


def body_plate(mat, z=.33, w=.24, h=.2):
    y = -D / 2 - .03
    box((0, y, z + h * .15), (w, .035, h * .7), mat, .014)
    cyl((0, y, z - h * .2), w / 2, .035, mat, "Y", 24, .008)
    cyl((0, y - .02, z - .02), .022, .012, hole, "Y", 12, 0)
    box((0, y - .02, z - .06), (.022, .012, .07), hole, 0)


def hasp(mat, rivets, w=.12, z_top=RIM + .1, z_bot=RIM - .1):
    y = -R - .04
    box((0, y, (z_top + z_bot) / 2), (w, .03, z_top - z_bot), mat, .012)
    cyl((0, y, z_bot), w / 2, .03, mat, "Y", 20, .006)
    for z in (z_top - .04, (z_top + z_bot) / 2):
        dome((0, y - .015, z), .016, rivets, (0, -1, 0))


def padlock(mat, z=.3):
    y = -D / 2 - .1
    box((0, y, z), (.17, .07, .14), mat, .025)
    tube([(-.05, y, z + .06), (-.05, y, z + .1), (-.035, y, z + .135), (0, y, z + .15), (.035, y, z + .135), (.05, y, z + .1), (.05, y, z + .06)],
         [.014] * 7, mat)
    cyl((0, y - .036, z + .01), .018, .01, hole, "Y", 12, 0)
    box((0, y - .036, z - .025), (.016, .01, .045), hole, 0)


def coin(at, rot, mat=gold):
    cyl(at, .05, .014, mat, "Z", 10, 0, rot)


HEAP = (1.08, .8, .2)


def heap_z(r):
    return -.02 + HEAP[2] * max(0, 1 - r * r) ** 1.4


def mound():
    """A lumpy heap of gold that fades into the ground, so it reads as piled coins."""
    from mathutils import noise
    bm = bmesh.new()
    rings, segs = 18, 72
    grid = [[bm.verts.new((0, 0, 0)) for _ in range(segs)] for _ in range(rings + 1)]
    for i, row in enumerate(grid):
        r = i / rings
        for j, v in enumerate(row):
            a = 2 * math.pi * j / segs
            x, y = r * math.cos(a), r * math.sin(a)
            edge = 1 + noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, 7))) * .12
            lump = noise.noise(Vector((x * 6, y * 6, 0))) * .5 + noise.noise(Vector((x * 17, y * 17, 3))) * .25
            v.co = Vector((x * HEAP[0] * edge, y * HEAP[1] * edge, max(0, 1 - r * r) ** 1.4 * HEAP[2] * (1 + lump) - .02))
    for a, b in zip(grid, grid[1:]):
        for j in range(segs):
            bm.faces.new((a[j], a[(j + 1) % segs], b[(j + 1) % segs], b[j]))
    bmesh.remove_doubles(bm, verts=grid[0], dist=1e-5) if hasattr(bmesh, "remove_doubles") else bmesh.ops.remove_doubles(bm, verts=grid[0], dist=1e-5)
    o = mesh_object(bm, "heap")
    return finish(o, gold, 0, smooth=True)


def skull(at, s, turn):
    """A stylized skull, facing turn radians from the front."""
    first = len(parts)
    sphere((0, 0, .11 * s), .1 * s, bone, (1, 1.08, .95))
    box((0, -.035 * s, .035 * s), (.12 * s, .1 * s, .075 * s), bone, .025 * s)
    for x in (-.038, .038):
        sphere((x * s, -.088 * s, .1 * s), .03 * s, hole, (1.1, .6, 1))
    cyl((0, -.093 * s, .06 * s), .014 * s, .01 * s, hole, "Y", 3, 0)
    for k in range(4):
        box(((-.03 + .02 * k) * s, -.086 * s, .022 * s), (.014 * s, .012 * s, .022 * s), bone, .003 * s)
    from mathutils import Matrix
    m = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z")
    for o in parts[first:]:
        o.data.transform(m @ o.matrix_world)
        o.matrix_world = Matrix.Identity(4)


def lid_gem_mount(mat, stone, a=.62, r=.06):
    n = Vector((0, -math.cos(a), math.sin(a)))
    at = Vector((0, 0, RIM)) + n * (R + .012)
    cyl(tuple(at), r * 1.45, .03, mat, rot=(math.pi / 2 - a, 0, 0), verts=24)
    gem(tuple(at + n * .03), r, stone, tuple(n))


# ------------------------------------------------------------------- chests

def on_lid(x, a, lift=0.):
    """A point on the lid surface at x, a radians round from the front edge."""
    r = R + lift
    return (x, -r * math.cos(a), RIM + r * math.sin(a))


def orient(o, at, normal):
    from mathutils import Matrix
    q = Vector(normal).to_track_quat("Z", "Y")
    o.data.transform(Matrix.Translation(at) @ q.to_matrix().to_4x4())


def star_inlay(at, r, mat, normal=(0, -1, 0), depth=.02):
    """A five-pointed star, raised from the surface."""
    bm = bmesh.new()
    top, bot = [], []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        rr = r if k % 2 == 0 else r * .44
        top.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), depth / 2)))
        bot.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), -depth / 2)))
    bm.faces.new(top)
    bm.faces.new(bot[::-1])
    for k in range(10):
        bm.faces.new((bot[k], bot[(k + 1) % 10], top[(k + 1) % 10], top[k]))
    o = mesh_object(bm, "star")
    orient(o, Vector(at), normal)
    return finish(o, mat, .003, 1)


def crescent(at, r, width, mat, normal=(0, -1, 0)):
    """A crescent moon: a tube whose thickness swells in the middle."""
    pts, rad = [], []
    for k in range(25):
        t = k / 24
        a = math.radians(50 + 260 * t)
        pts.append((r * math.cos(a), r * math.sin(a), 0))
        rad.append(width * math.sin(math.pi * t) ** .8 + .003)
    first = len(parts)
    tube(pts, rad, mat, 10)
    orient(parts[first], Vector(at), normal)


def constellation(stars, links, mat):
    """Glowing stars joined by thin lines, set into the lid."""
    for x, a in stars:
        sphere(on_lid(x, a, .008), .017, mat, (1, 1, 1), 2)
    for i, j in links:
        (x0, a0), (x1, a1) = stars[i], stars[j]
        pts = [on_lid(x0 + (x1 - x0) * t / 6, a0 + (a1 - a0) * t / 6, .004) for t in range(7)]
        tube(pts, [.005] * 7, mat, 6)


def crystal(at, r, h, tilt, mat):
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=r, radius2=r * .3, depth=h, location=at, rotation=tilt)
    return finish(bpy.context.object, mat, 0)


def lid_rims(mat, h=.05):
    """A metal lip along the front and back of the lid, so it closes like a box."""
    for s in (-1, 1):
        box((0, s * (R + .004), RIM + h / 2 - .005), (W + .01, .04, h), mat, .01)


def moon_chest():
    plinth(silver, .1, .08)
    plank_walls(moon_wood)
    rim_rail(silver)
    corner_brackets(silver, silver)
    straps((-.4, .4), silver, silver)
    body_plate(silver)
    assembly("Chassis_moon")
    lid_core()
    lid_slats(moon_wood)
    lid_ends(moon_wood)
    lid_bands((-.4, .4), silver, silver)
    lid_bands((-W / 2 + .035, W / 2 - .035), silver, None, .06, lift=.016)
    lid_rims(silver)
    hasp(silver, silver)
    a = .78
    crescent(on_lid(0, a, .02), .085, .03, aqua, (0, -math.cos(a), math.sin(a)))
    constellation([(-.62, 1.1), (-.53, 1.45), (-.6, 1.9), (.55, .95), (.62, 1.4), (.52, 1.75), (.6, 2.2)],
                  [(0, 1), (1, 2), (3, 4), (4, 5), (5, 6)], starlight)
    assembly("HingedLid_moon", HINGE)


def star_chest():
    plinth(silver, .1, .1)
    plank_walls(star_wood)
    corner_posts(silver, .12, 0, RIM, rivets=silver)
    rim_rail(silver, .07, .06)
    straps((-.36, .36), silver, silver, .11, .035, n=4)
    for s in (-1, 1):
        box((s * (W / 2 + .02), 0, .3), (.035, .12, .4), silver, .01)
        star_inlay((s * (W / 2 + .04), 0, .3), .05, aqua, (s, 0, 0))
    body_plate(silver, .3, .28, .24)
    assembly("Chassis_star")
    lid_core()
    lid_slats(star_wood)
    lid_ends(silver, .07)
    lid_bands((-.36, .36), silver, silver, .11, 6, .028)
    lid_bands((-W / 2 + .05, W / 2 - .05), silver, silver, .1, 6, .028)
    lid_rims(silver, .06)
    hasp(silver, silver, .14)
    a = .85
    n = (0, -math.cos(a), math.sin(a))
    cyl(on_lid(0, a, .01), .1, .03, silver, rot=(math.pi / 2 - a, 0, 0), verts=24)
    star_inlay(on_lid(0, a, .035), .075, aqua, n, .025)
    assembly("HingedLid_star", HINGE)


def astral_chest():
    plinth(night, .1, .08)
    plank_walls(astral_wood)
    corner_posts(night, .1, .05, RIM)
    rim_rail(night, .06, .05)
    straps((-.36, .36), gold, gold, .1)
    side_handles(gold)
    body_plate(gold, .3, .26, .24)
    for x in (-1, 1):
        for y in (-1, 1):
            sphere((x * (W / 2 - .02), y * (D / 2 - .02), .04), .06, gold, (1, 1, .8), 2)
    assembly("Chassis_astral")
    lid_core()
    lid_slats(astral_wood)
    lid_ends(night, .07)
    lid_bands((-.36, .36), gold, gold, .1)
    lid_rims(night)
    hasp(gold, gold)
    lid_gem_mount(gold, amethyst)
    constellation([(-.62, .9), (-.5, 1.3), (-.58, 1.7), (-.47, 2.1), (.48, .85), (.6, 1.25), (.5, 1.6), (.61, 2.0)],
                  [(0, 1), (1, 2), (2, 3), (4, 5), (5, 6), (6, 7)], starlight)
    assembly("HingedLid_astral", HINGE)


def nebula_chest():
    plinth(gold, .1, .1)
    panel_walls(nebula)
    corner_posts(gold, .1, .05, RIM)
    rim_rail(gold, .06, .05)
    for s in (-1, 1):
        box((0, s * (D / 2 + .01), .14), (W - .05, .03, .04), gold, .01)
    # Champagne-gold scrollwork on the front panel, either side of the lock.
    for s in (-1, 1):
        for zc, size in [(.32, 1), (.2, .7)]:
            pts, rad = [], []
            for k in range(26):
                th = k / 25 * 3.6 * math.pi
                r = .11 * size * (1 - k / 30)
                pts.append((s * (.38 + r * math.cos(th)), -D / 2 - .012, zc + r * math.sin(th) * .8))
                rad.append(.011 * size)
            tube(pts, rad, gold, 8)
        tube([(s * .16, -D / 2 - .012, .2), (s * .25, -D / 2 - .012, .14), (s * .5, -D / 2 - .012, .13)], [.01] * 3, gold, 8)
    body_plate(gold, .3, .24, .22)
    assembly("Chassis_nebula")
    half_drum(0, R, W - .04, nebula, .012)
    lid_ends(gold, .06)
    lid_bands((-.26, .26), gold, gold, .05, 5, .016)
    lid_rims(gold)
    hasp(gold, gold)
    lid_gem_mount(gold, amethyst, .7, .075)
    # Crystals growing out of both ends of the lid.
    for s in (-1, 1):
        x = s * (W / 2 - .16)
        for at, r, h, tilt in [((x, .02, RIM + R + .08), .07, .34, (0, s * .25, 0)),
                               ((x + s * .1, -.08, RIM + R + .02), .05, .24, (-.4, s * .55, 0)),
                               ((x - s * .08, .12, RIM + R + .01), .045, .2, (.45, -s * .3, 0)),
                               ((x + s * .05, .14, RIM + R), .035, .16, (.5, s * .6, 0))]:
            crystal(at, r, h, tilt, amethyst if r > .045 else aqua)
    assembly("HingedLid_nebula", HINGE)


def pirate_chest():
    mound()
    placed = 0
    while placed < 120:
        a = rng.uniform(0, 2 * math.pi)
        r = math.sqrt(rng.uniform(.25, .9))
        x, y = math.cos(a) * r * HEAP[0], math.sin(a) * r * HEAP[1]
        if abs(x) < W / 2 and abs(y) < D / 2:
            continue
        coin((x, y, heap_z(r) + .006 + rng.uniform(0, .02)), (jit(.7), jit(.7), 0))
        placed += 1
    plinth(pirate_wood)
    plank_walls(pirate_wood)
    rim_rail(dark_iron)
    corner_brackets(dark_iron, dark_iron)
    for z in (.18, .4):
        for s in (-1, 1):
            box((0, s * (D / 2 + .012), z), (W + .01, .03, .07), dark_iron, .01)
            box((s * (W / 2 + .012), 0, z), (.03, D + .01, .07), dark_iron, .01)
    body_plate(dark_iron)
    padlock(dark_iron)
    skull((-.8, -.36, .02), 1.3, .5)
    skull((.86, -.36, .02), 1.1, -.6)
    assembly("Chassis_pirate")
    lid_core()
    lid_slats(pirate_wood)
    lid_ends(pirate_wood)
    lid_bands((-.45, 0, .45), dark_iron, dark_iron, .08)
    lid_rims(dark_iron)
    hasp(dark_iron, dark_iron)
    assembly("HingedLid_pirate", HINGE)


KINDS = {"moon": moon_chest, "star": star_chest, "astral": astral_chest, "nebula": nebula_chest, "pirate": pirate_chest}
for build in KINDS.values():
    build()


# ------------------------------------------------------------------ payloads

shell = material("Ceramic enamel", lin("#d4d8ee"), .28)
alloy = material("Brushed titanium", lin("#9aa1c0"), .65, .32)
rubber = material("Carbon elastomer", lin("#191c2e"))
black = material("Anodized graphite", lin("#2c3150"), .45)
orange = material("Lavender enamel", lin("#b892ff"), .22)
glass = material("Optical glass", lin("#1f3e60"), .38, .21)
mint = material("Phosphor", lin("#90cfdf"))
brass = material("Champagne contacts", lin("#e6cc98"), .62)


def pbox(at, size, mat, bevel=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bevel:
        mod = o.modifiers.new("Rolled edges", "BEVEL")
        mod.width, mod.segments = bevel, 3
        bpy.ops.object.modifier_apply(modifier=mod.name)
    parts.append(o)


def ppin(at, r, depth, mat, axis="Z"):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=r, depth=depth, location=at)
    o = bpy.context.object
    if axis == "Y":
        o.rotation_euler.x = math.pi / 2
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.data.materials.append(mat)
    parts.append(o)


for name in ["frontend", "backend", "mobile", "tools", "quality", "design", "ai"]:
    if name in ["frontend", "mobile"]:
        w, h = (.84, .48) if name == "frontend" else (.34, .61)
        pbox((0, 0, .50), (w, h, .075), black, .034)
        pbox((0, 0, .542), (w * .84, h * .76, .015), glass, .011)
        for j in range(4):
            pbox((-w * .09, .07 - j * .042, .553), (w * (.5 - j * .068), .008, .004), mint, .001)
        if name == "mobile":
            ppin((0, -.256, .543), .018, .012, alloy)
    elif name == "backend":
        for x in [-.32, 0, .32]:
            pbox((x, 0, .513), (.245, .54, .09), alloy, .018)
            pbox((x, .045, .564), (.19, .32, .018), black)
            for j in range(5):
                pbox((x - .074 + j * .037, -.211, .568), (.018, .075, .014), brass, .002)
    elif name == "tools":
        pbox((0, 0, .49), (1.06, .57, .05), orange, .024)
        for i in range(5):
            x = -.38 + i * .19
            ppin((x, .09, .54), .021, .30, alloy, "Y")
            pbox((x, -.115, .55), (.083, .23, .076), black, .023)
    elif name == "quality":
        pbox((-.18, 0, .515), (.50, .48, .08), orange, .031)
        pbox((-.18, .07, .562), (.36, .19, .023), glass)
        for x in [-.26, -.09]:
            ppin((x, -.12, .565), .042, .027, black)
        for x in [.21, .33]:
            ppin((x, 0, .54), .031, .54, alloy, "Y")
    elif name == "design":
        for i, m in enumerate([rubber, alloy, shell, orange, mint, glass, brass, black]):
            pbox((-.36 + (i % 4) * .24, -.13 + (i // 4) * .26, .508), (.21, .225, .06), m)
    else:
        pbox((0, 0, .50), (.81, .49, .053), glass)
        pbox((0, 0, .54), (.39, .29, .045), black)
        for i in range(10):
            pbox((-.156 + i * .035, 0, .582), (.019, .24, .058), alloy, .003)
        for x in [-.30, .30]:
            for y in [-.12, 0, .12]:
                pbox((x, y, .55), (.07, .07, .04), brass, .004)
    assembly("Payload_" + name, size=0)

if not FAST:
    bpy.ops.export_scene.gltf(filepath=str(out / "loot-chest.glb"), export_format="GLB", export_yup=True,
                              export_texcoords=True, export_image_format="WEBP", export_image_quality=QUALITY,
                              export_cameras=False, export_lights=False,
                              export_draco_mesh_compression_enable=True,
                              export_draco_mesh_compression_level=7,
                              export_draco_position_quantization=12,
                              export_draco_normal_quantization=8,
                              export_draco_texcoord_quantization=10)


# ------------------------------------------------------------------- preview

if PREVIEW:
    for o in scene.objects:
        if o.name.startswith("Payload_"):
            o.hide_render = not OPEN or o.name != "Payload_ai"
    order = [k for k in KINDS if not FOCUS or k == FOCUS]
    for i, kind in enumerate(order):
        pivot = bpy.data.objects.new("Turn_" + kind, None)
        scene.collection.objects.link(pivot)
        pivot.location.x = (i - (len(order) - 1) / 2) * 2.3
        pivot.rotation_euler.z = math.radians(-24)
        names = ["Chassis_" + kind, "HingedLid_" + kind] + (["Payload_ai"] if OPEN and kind == "nebula" else [])
        for name in names:
            scene.objects[name].parent = pivot
        if OPEN:
            scene.objects["HingedLid_" + kind].rotation_euler.x = -1.9
    for o in scene.objects:
        if (o.name.startswith("Chassis_") or o.name.startswith("HingedLid_")) and not o.parent:
            o.hide_render = True
    world = bpy.data.worlds.new("Night")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (*lin("#1a2140"), 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = .8
    scene.world = world
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 3.2
    sun.rotation_euler = (math.radians(50), 0, math.radians(-30))
    scene.collection.objects.link(sun)
    rim_light = bpy.data.objects.new("Rim", bpy.data.lights.new("Rim", "SUN"))
    rim_light.data.energy = 1.5
    rim_light.data.color = lin("#9fb6ff")
    rim_light.rotation_euler = (math.radians(-60), 0, math.radians(160))
    scene.collection.objects.link(rim_light)
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    cam.data.lens = 50
    far = 4.2 if FOCUS else 15.5
    tilt = math.radians(64)
    cam.location = (0, -far * math.sin(tilt), .55 + far * math.cos(tilt))
    cam.rotation_euler = (tilt, 0, 0)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = (1200, 900) if FOCUS else (2400, 640)
    scene.view_settings.view_transform = "Standard"
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)


# --------------------------------------------------------------- card art

ART = next((a.split("=", 1)[1] for a in ARGS if a.startswith("art=")), None)
SIGNAL = {"frontend": "#8ef3dc", "backend": "#80cafe", "mobile": "#ffbc78", "tools": "#c5acff",
          "quality": "#fbab98", "design": "#eab3ea", "ai": "#c1da8d"}
CHEST_OF = {"frontend": "astral", "backend": "star", "mobile": "moon", "tools": "pirate",
            "quality": "star", "design": "astral", "ai": "nebula"}

if ART and not PREVIEW:
    # A night sky with faint stars and a soft nebula behind every card.
    world = bpy.data.worlds.new("Card sky")
    world.use_nodes = True
    nt = world.node_tree
    N, L = nt.nodes, nt.links
    bg = N["Background"]
    coord = N.new("ShaderNodeTexCoord")
    stars = N.new("ShaderNodeTexVoronoi")
    stars.inputs["Scale"].default_value = 70
    L.new(coord.outputs["Generated"], stars.inputs["Vector"])
    star = N.new("ShaderNodeMapRange")
    star.inputs["From Min"].default_value, star.inputs["From Max"].default_value = .05, .0
    L.new(stars.outputs["Distance"], star.inputs["Value"])
    haze = N.new("ShaderNodeTexNoise")
    haze.inputs["Scale"].default_value = 2.2
    haze.inputs["Detail"].default_value = 6
    L.new(coord.outputs["Generated"], haze.inputs["Vector"])
    tint = N.new("ShaderNodeMix")
    tint.data_type = "RGBA"
    tint.inputs[6].default_value = (*lin("#070a18"), 1)
    tint.inputs[7].default_value = (*lin("#2a2150"), 1)
    L.new(haze.outputs["Fac"], tint.inputs[0])
    add = N.new("ShaderNodeMix")
    add.data_type = "RGBA"
    add.blend_type = "ADD"
    add.inputs[0].default_value = 1
    L.new(tint.outputs[2], add.inputs[6])
    L.new(star.outputs["Result"], add.inputs[7])
    L.new(add.outputs[2], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1
    scene.world = world

    # Moon ground that fades into the sky, so there is no visible edge.
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=7, fill_type="NGON", location=(0, 0, -.005))
    ground = bpy.context.object
    gm = material("Card ground", lin("#2b2a33"), 0, .95)
    gn = gm.node_tree
    gc = gn.nodes.new("ShaderNodeTexCoord")
    dist = gn.nodes.new("ShaderNodeVectorMath")
    dist.operation = "LENGTH"
    gn.links.new(gc.outputs["Object"], dist.inputs[0])
    fade = gn.nodes.new("ShaderNodeMapRange")
    fade.inputs["From Min"].default_value, fade.inputs["From Max"].default_value = .55, 1.5
    fade.inputs["To Min"].default_value, fade.inputs["To Max"].default_value = 1, 0
    gn.links.new(dist.outputs["Value"], fade.inputs["Value"])
    dust = gn.nodes.new("ShaderNodeMix")
    dust.data_type = "RGBA"
    dust.inputs[6].default_value = (*lin("#05060f"), 1)
    dust.inputs[7].default_value = (*lin("#26252f"), 1)
    gn.links.new(fade.outputs["Result"], dust.inputs[0])
    gn.links.new(dust.outputs[2], gn.nodes["Principled BSDF"].inputs["Base Color"])
    ground.data.materials.append(gm)

    key = bpy.data.objects.new("Key", bpy.data.lights.new("Key", "SUN"))
    key.data.energy = 3.6
    key.data.angle = math.radians(8)
    key.rotation_euler = (math.radians(48), 0, math.radians(-38))
    scene.collection.objects.link(key)
    back = bpy.data.objects.new("Back", bpy.data.lights.new("Back", "SUN"))
    back.data.energy = 2.8
    back.data.color = lin("#9db0ff")
    back.rotation_euler = (math.radians(-55), 0, math.radians(150))
    scene.collection.objects.link(back)
    inner = bpy.data.objects.new("Inner", bpy.data.lights.new("Inner", "POINT"))
    inner.data.energy = 45
    inner.data.shadow_soft_size = .3
    inner.location = (0, -.05, .62)
    scene.collection.objects.link(inner)

    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    cam.data.lens = 50
    scene.collection.objects.link(cam)
    scene.camera = cam
    turn = math.radians(-28)
    # Close on the loot: the payload rising out of the glowing chest.
    tilt, far, aim = math.radians(72), 2.6, Vector((0, 0, .95))
    view = Vector((math.sin(turn) * math.sin(tilt), -math.cos(turn) * math.sin(tilt), math.cos(tilt)))
    cam.location = aim + view * far
    cam.rotation_euler = (tilt, 0, turn)
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 760, 480
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 80
    Path(ART).mkdir(parents=True, exist_ok=True)

    for skill, kind in CHEST_OF.items():
        for o in scene.objects:
            if o.type == "MESH" and o is not ground:
                o.hide_render = o.name not in ("Chassis_" + kind, "HingedLid_" + kind, "Payload_" + skill)
        scene.objects["HingedLid_" + kind].rotation_euler.x = -1.75
        payload = scene.objects["Payload_" + skill]
        # Turn the gadget about its own centre and hold it up over the chest.
        bpy.ops.object.select_all(action="DESELECT")
        payload.select_set(True)
        bpy.context.view_layer.objects.active = payload
        bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
        payload.location = (0, -.04, 1.0)
        payload.rotation_euler = (math.radians(40), math.radians(-4), math.radians(-20))
        color = lin(SIGNAL[skill])
        inner.data.color = color
        for m in bpy.data.materials:
            if m.name == "Chest glow Chassis_" + kind:
                bs = m.node_tree.nodes["Principled BSDF"]
                bs.inputs["Emission Color"].default_value = (*color, 1)
                bs.inputs["Emission Strength"].default_value = 1.2
                bs.inputs["Base Color"].default_value = (.02, .02, .03, 1)
                for link in list(bs.inputs["Base Color"].links):
                    m.node_tree.links.remove(link)
        scene.render.filepath = str(Path(ART) / skill)
        bpy.ops.render.render(write_still=True)
        payload.rotation_euler = (0, 0, 0)
        scene.objects["HingedLid_" + kind].rotation_euler.x = 0
