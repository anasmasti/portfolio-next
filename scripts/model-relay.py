"""Generate the Orbital Relay glTF asset in Blender's background mode."""
import math
from pathlib import Path

import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
output = Path(__file__).resolve().parents[1] / "public" / "models" / "orbital-relay.glb"
output.parent.mkdir(exist_ok=True)


def material(name, color, metal, roughness, emission=0):
    value = bpy.data.materials.new(name)
    value.diffuse_color = (*color, 1)
    value.use_nodes = True
    bsdf = value.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = emission
    return value


graphite = material("Anodized graphite", (.058, .071, .077), .48, .44)
cream = material("Ceramic thermal coating", (.68, .72, .69), .23, .43)
steel = material("Bead blasted titanium", (.39, .45, .46), .56, .32)
gold = material("Gold thermal foil", (.58, .30, .08), .51, .35)
panel = material("Solar cells", (.025, .10, .15), .53, .25, .045)
amber = material("Signal indicator", (.99, .24, .035), .11, .25, 1.15)
green = material("Docking indicator", (.10, .85, .64), .15, .25, .55)
dish_face = material("Spun aluminum", (.76, .77, .69), .43, .27)
parts = []


def finish(obj, mat, bevel=0):
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Machined edges", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
        mod = obj.modifiers.new("Planar normals", "WEIGHTED_NORMAL")
        bpy.ops.object.modifier_apply(modifier=mod.name)
    parts.append(obj)
    return obj


def block(at, size, mat, bevel=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, mat, bevel)


def rod(a, b, radius, mat, faces=10):
    a, b = Vector(a), Vector(b)
    direction = b - a
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=faces, radius=radius, depth=direction.length, location=(a + b) / 2
    )
    obj = bpy.context.object
    obj.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    return finish(obj, mat, min(.012, radius * .25))


def assembly(name, pivot=(0, 0, 0)):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    bpy.context.scene.cursor.location = pivot
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.name = name
    parts.clear()
    return obj


# Pressurized equipment bus, cooling stack and front access panel.
rod((-1.06, 0, 0), (1.06, 0, 0), .57, cream, 12)
for x in [-1.02, -.61, .61, 1.02]:
    rod((x-.055, 0, 0), (x+.055, 0, 0), .595, steel, 12)
for side in [-1, 1]:
    rod((side*1.05, 0, 0), (side*1.28, 0, 0), .43, graphite, 12)
    rod((side*1.25, 0, 0), (side*1.34, 0, 0), .31, gold, 12)
block((0, -.53, -.09), (1.21, .19, .48), graphite, .038)
block((-.21, -.641, -.06), (.58, .046, .28), gold, .012)
block((-.21, -.67, -.06), (.47, .025, .19), graphite, .01)
for x in [-.38, -.30, -.22, -.14, -.06]:
    block((x, -.686, -.06), (.022, .01, .13), green, .002)
for x in [.24, .36, .48]:
    rod((x, -.65, .025), (x, -.70, .025), .034, amber)
    rod((x, -.64, -.15), (x, -.66, -.15), .045, steel)
block((0, .37, -.33), (1.17, .42, .40), graphite, .035)
for x in [-.48, -.36, -.24, -.12, 0, .12, .24, .36, .48]:
    block((x, .57, -.30), (.044, .23, .44), steel)
block((.04, .06, .57), (.48, .50, .18), steel, .024)
rod((.04, .06, .64), (.04, .06, .91), .20, graphite, 16)
rod((.04, .06, .76), (.04, .06, .85), .22, gold, 16)

# Folded solar booms with exposed braces and blue cell laminates.
for side in [-1, 1]:
    tip = side * 3.40
    rod((side * 1.08, .08, -.15), (tip, .08, -.39), .075, steel)
    rod((side * 1.10, -.03, -.48), (tip, .08, -.39), .025, graphite)
    rod((side * 1.33, .08, -.18), (side * 2.22, .08, -.28), .115, graphite, 12)
    for wing in range(2):
        x = side * (2.12 + wing * .83)
        block((x, -.035, -.26), (.79, .115, 1.22), graphite, .026)
        for dx in [-.373, .373]:
            block((x+dx, -.098, -.26), (.024, .02, 1.14), steel)
        for row in range(5):
            for col in range(3):
                block((x+(col-1)*.224, -.108, -.26+(row-2)*.219),
                      (.208, .016, .205), panel, .003)
        for z in [-.87, .35]:
            block((x, -.095, z), (.78, .031, .032), gold)
    rod((tip, .08, -.39), (tip+side*.18, -.02, -.39), .03, green)
# Offset instrument boom, cross-braced around a suspended optical head.
for z in [-.22, .22]:
    rod((-.92, .2, z), (-1.73, .92, z+.08), .034, steel)
rod((-1.73, .92, -.14), (-1.73, .92, .3), .055, gold)
rod((-1.73, .92, .08), (-1.95, 1.37, .52), .12, graphite, 12)
rod((-1.95, 1.37, .52), (-1.98, 1.43, .58), .16, green, 16)
for side in [-1, 1]:
    block((side*.78, -.47, .24), (.38, .19, .36), gold, .035)
    for n in range(3):
        block((side*.78, -.575, .11+n*.11), (.35, .025, .022), graphite)
body = assembly("RelayBody")

pivot = Vector((.04, .06, .86))
axis = Vector((.14, -.89, .44)).normalized()
right = axis.cross(Vector((0, 0, 1))).normalized()
up = axis.cross(right)
shell = pivot + axis * .42
sides = 64
rings = 8
radius = 1.13
vertices = [tuple(shell)]
faces = []
for row in range(1, rings+1):
    r = row * radius / rings
    for i in range(sides):
        angle = 2 * math.pi * i / sides
        point = shell + (right*math.cos(angle)+up*math.sin(angle))*r + axis*(.28*(r/radius)**2)
        vertices.append(tuple(point))
for i in range(sides):
    faces.append((0, 1+i, 1+(i+1)%sides))
for row in range(rings-1):
    start = 1+row*sides
    for i in range(sides):
        a, b = start+i, start+(i+1)%sides
        faces.append((a, a+sides, b+sides, b))
mesh = bpy.data.meshes.new("Dish reflector")
mesh.from_pydata(vertices, [], faces)
mesh.update()
reflector = bpy.data.objects.new("Dish reflector", mesh)
bpy.context.collection.objects.link(reflector)
bpy.context.view_layer.objects.active = reflector
reflector.select_set(True)
for poly in mesh.polygons:
    poly.use_smooth = True
solid = reflector.modifiers.new("Reflector thickness", "SOLIDIFY")
solid.thickness = .036
bpy.ops.object.modifier_apply(modifier=solid.name)
finish(reflector, dish_face)

# Rim, suspension struts and signal feed.
rod(pivot, shell, .17, steel, 16)
for i in range(32):
    v = []
    for j in [i, i+1]:
        angle = 2*math.pi*j/32
        v.append(shell+axis*.281+(right*math.cos(angle)+up*math.sin(angle))*radius)
    rod(v[0], v[1], .021, steel, 6)
# Concentric collector traces and raised radial gores on the reflector.
for r in [.46, .77]:
    for i in range(32):
        points = [shell + axis*(.013+.28*(r/radius)**2)
                  + r*(right*math.cos(j*math.tau/32)+up*math.sin(j*math.tau/32))
                  for j in [i, i+1]]
        rod(*points, .012, gold, 6)
for i in range(12):
    a = i*math.tau/12
    spoke = right*math.cos(a)+up*math.sin(a)
    rod(shell+spoke*.26+axis*.025, shell+spoke*radius+axis*.29, .012, steel, 6)
feed = shell + axis * .72
for i in range(3):
    angle = 2*math.pi*i/3 + .29
    point = shell + axis*.26 + (right*math.cos(angle)+up*math.sin(angle))*1.05
    rod(point, feed-axis*.1, .026, steel)
rod(feed-axis*.18, feed+axis*.08, .095, graphite, 16)
rod(feed+axis*.065, feed+axis*.105, .07, amber, 18)
dish = assembly("DishPivot", pivot)
for name, location in [("SignalOrigin", feed+axis*.15), ("SignalAim", feed+axis*1.15)]:
    marker = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(marker)
    marker.parent = dish
    marker.location = location-pivot

bpy.ops.export_scene.gltf(
    filepath=str(output), export_format="GLB", export_yup=True, export_texcoords=False,
    export_cameras=False, export_lights=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
    export_draco_position_quantization=14, export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12
)
