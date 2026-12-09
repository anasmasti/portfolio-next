"""Renders a moon heading as lunar rock, tinted like the moon it belongs to.

blender -b --factory-startup -P scripts/model-title.py -- Projects

One title per run: Projects, Skills, Contact, Writing or About, and for
Muzvn00 Gameplay or Contact-ice. Every title is rendered at the same pixels per
unit, so their letters match in size.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Euler, Vector, noise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = sys.argv[sys.argv.index("--") + 1]
WORD = NAME.split("-")[0]
OUT = os.path.join(ROOT, "public", "images", NAME.lower() + "-title.webp")
# Dark and light rock, in linear colour, after each moon. Skills is grey like
# its landing site.
DARK, LIGHT = {
    "Projects": ((.12, .06, .028, 1), (.9, .62, .34, 1)),
    "Skills": ((.075, .072, .085, 1), (.74, .71, .70, 1)),
    "Contact": ((.016, .07, .11, 1), (.36, .74, .82, 1)),
    "Writing": ((.13, .036, .075, 1), (.92, .46, .6, 1)),
    "About": ((.07, .048, .14, 1), (.7, .6, .92, 1)),
    "Gameplay": ((.045, .035, .15, 1), (.5, .45, .95, 1)),
    "Contact-ice": ((.045, .075, .14, 1), (.66, .8, .96, 1)),
}[NAME]
PIXELS = 300  # per Blender unit
random.seed(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

curve = bpy.data.curves.new("title", "FONT")
curve.body = WORD
curve.font = bpy.data.fonts.load(os.path.join(ROOT, "public", "fonts", "manrope.ttf"))
# The variable font opens at its thinnest weight. Offsetting the outline spikes
# at the joint of the "a", so that word is thickened after remeshing instead.
INFLATE = .019 if "a" in WORD else 0
curve.offset = 0 if INFLATE else .021
curve.extrude = .07
curve.bevel_depth = .014
curve.bevel_resolution = 2
curve.space_character = 1.15 if INFLATE else 1.09
text = bpy.data.objects.new("title", curve)
scene.collection.objects.link(text)
bpy.context.view_layer.objects.active = text
text.select_set(True)
bpy.ops.object.convert(target="MESH")

rock = bpy.context.object
remesh = rock.modifiers.new("remesh", "REMESH")
remesh.mode = "VOXEL"
remesh.voxel_size = .0042
bpy.ops.object.modifier_apply(modifier="remesh")
mesh = rock.data

corners = [Vector(c) for c in rock.bound_box]
low = Vector([min(c[i] for c in corners) for i in range(3)])
high = Vector([max(c[i] for c in corners) for i in range(3)])

# Craters sit on the front face: a bowl with a raised rim.
front = [v.co.copy() for v in mesh.vertices if v.normal.z > .9]
craters = []
for radius, count in ((.066, 7), (.034, 15), (.015, 44)):
    placed = 0
    for centre in random.sample(front, len(front)):
        if all((centre - c).length > (radius + r) * .85 for c, r in craters):
            craters.append((centre, radius * random.uniform(.75, 1.15)))
            placed += 1
        if placed == count:
            break

normals = [v.normal.copy() for v in mesh.vertices]
for v, normal in zip(mesh.vertices, normals):
    v.co.x += normal.x * INFLATE
    v.co.y += normal.y * INFLATE
shade = []
for v, normal in zip(mesh.vertices, normals):
    p = v.co.copy()
    lump = noise.fractal(p * 7, .8, 2.1, 4) * .011 + noise.noise(p * 38) * .0035
    tone = .5 + noise.fractal(p * 3.2, .7, 2.0, 4) * .2 + noise.noise(p * 55) * .07
    for centre, radius in craters:
        t = (p - centre).length / radius
        if t < 1.5:
            bowl = max(0., 1 - t * t)
            rim = math.exp(-((t - 1) ** 2) / .035)
            lump += radius * (.19 * rim - .42 * bowl)
            tone += .13 * rim - .17 * bowl
    v.co = p + normal * lump
    shade.append(min(.85, max(.12, tone)))
colors = mesh.attributes.new("tone", "FLOAT", "POINT")
colors.data.foreach_set("value", shade)
mesh.update()

mat = bpy.data.materials.new("regolith")
mat.use_nodes = True
nodes, links = mat.node_tree.nodes, mat.node_tree.links
bsdf = nodes["Principled BSDF"]
bsdf.inputs["Roughness"].default_value = .96
bsdf.inputs["Specular IOR Level"].default_value = .1
attribute = nodes.new("ShaderNodeAttribute")
attribute.attribute_name = "tone"
ramp = nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = DARK
ramp.color_ramp.elements[1].color = LIGHT
links.new(attribute.outputs["Fac"], ramp.inputs["Fac"])
links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
grain = nodes.new("ShaderNodeTexNoise")
grain.inputs["Scale"].default_value = 90
bump = nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = .45
bump.inputs["Distance"].default_value = .01
links.new(grain.outputs["Fac"], bump.inputs["Height"])
links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
mesh.materials.clear()
mesh.materials.append(mat)


def sun(color, strength, direction):
    light = bpy.data.lights.new("sun", "SUN")
    light.color, light.energy, light.angle = color, strength, .03
    obj = bpy.data.objects.new("sun", light)
    scene.collection.objects.link(obj)
    obj.rotation_euler = Vector(direction).to_track_quat("Z", "Y").to_euler()


# The same low warm sunlight from the left that falls on the landing site.
sun((1, .87, .72), 4.6, (-.8, .56, .42))
sun((.55, .5, 1), 1.5, (.9, -.2, .15))
sun((.8, .85, 1), .7, (0, -.3, 1))
world = bpy.data.worlds.new("sky")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (.1, .11, .2, 1)
scene.world = world

centre = (low + high) / 2
margin = .08 + 2 * INFLATE
width, height = high.x - low.x, high.y - low.y
camera = bpy.data.cameras.new("camera")
camera.type = "ORTHO"
camera.ortho_scale = width + margin
eye = bpy.data.objects.new("camera", camera)
scene.collection.objects.link(eye)
angle = Euler((.2, .1, 0))  # a little below and to the right, to show depth
eye.location = centre + angle.to_matrix() @ Vector((0, 0, 5))
eye.rotation_euler = angle
scene.camera = eye

scene.render.engine = "CYCLES"
scene.cycles.samples = 96
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x = round(PIXELS * (width + margin))
scene.render.resolution_y = round(PIXELS * (height + margin))
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 90
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("SIZE", scene.render.resolution_x, scene.render.resolution_y)
