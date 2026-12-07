"""Build the portable lunar instrument case and its seven payloads in Blender."""
import math
from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parents[1] / "public" / "models"
out.mkdir(exist_ok=True)

def material(name, color, metal=0, rough=.46):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    for key, value in [("Base Color", (*color, 1)), ("Metallic", metal), ("Roughness", rough)]:
        bs.inputs[key].default_value = value
    return m

shell = material("Ceramic enamel", (.63,.60,.50), .28)
alloy = material("Brushed titanium", (.38,.40,.42), .65,.32)
rubber = material("Carbon elastomer", (.027,.032,.037))
black = material("Anodized graphite", (.088,.105,.108), .45)
orange = material("Safety enamel", (.87,.18,.027), .22)
glass = material("Optical glass", (.024,.19,.22), .38,.21)
mint = material("Phosphor", (.30,.73,.67))
gold = material("Brass contacts", (.55,.35,.13), .62)
foam = material("Cut foam", (.04,.049,.053),0,.92)
parts = []

def finish(obj, mat, bevel):
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Rolled edges","BEVEL")
        mod.width = bevel
        mod.segments = 3
        bpy.ops.object.modifier_apply(modifier=mod.name)
        mod = obj.modifiers.new("Planar face normals","WEIGHTED_NORMAL")
        bpy.ops.object.modifier_apply(modifier=mod.name)
    parts.append(obj)
    return obj

def box(at, size, mat, bevel=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o=bpy.context.object
    o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,mat,bevel)

def pin(at,r,depth,mat,axis="Z",vertices=12):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth,location=at)
    o=bpy.context.object
    if axis=="X": o.rotation_euler.y=math.pi/2
    if axis=="Y": o.rotation_euler.x=math.pi/2
    return finish(o,mat,.002)

def assembly(name,pivot=(0,0,0)):
    bpy.ops.object.select_all(action="DESELECT")
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    o=bpy.context.object
    bpy.context.scene.cursor.location=pivot
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    # Apply orientation so animated axes agree with glTF's Y-up coordinate space.
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    o.name=name
    parts.clear()

# The shell is hollow: the gasket and foam remain visible when the lid swings up.
box((0,0,.13),(1.48,.90,.18),black,.048)
for x in [-.56,.56]:
    for y in [-.32,.32]: box((x,y,.054),(.29,.23,.108),rubber,.027)
for y in [-.42,.42]:
    box((0,y,.33),(1.45,.085,.38),shell,.027)
    box((0,y*1.07,.50),(1.50,.046,.052),alloy,.01)
    for x in [-.60,-.47,.47,.60]:
        box((x,y*1.095,.31),(.057,.052,.31),shell,.014)
for x in [-.705,.705]:
    box((x,0,.34),(.092,.83,.36),shell,.026)
    for y in [-.25,-.09,.09,.25]:
        box((x*1.067,y,.33),(.037,.075,.25),alloy,.01)
for x in [-.69,.69]:
    for y in [-.4,.4]:
        box((x,y,.15),(.14,.14,.19),black,.026)
        pin((x,y*1.18,.19),.014,.012,alloy,"Y")
box((0,0,.437),(1.34,.75,.065),foam,.024)
# Folding carry handle, stowed in a recessed face plate.
box((0,-.47,.31),(.48,.028,.18),black)
for x in [-.19,.19]:
    box((x,-.501,.309),(.042,.059,.088),alloy)
box((0,-.523,.278),(.40,.047,.050),rubber)
for x in [-.49,.49]: pin((x,.432,.539),.035,.22,black,"X")
assembly("Chassis")
hinge=(0,.435,.544)
box((0,0,.547),(1.50,.91,.044),rubber,.019)
box((0,0,.603),(1.53,.94,.105),shell,.035)
box((0,0,.659),(1.28,.71,.028),alloy,.03)
box((-.18,0,.677),(.78,.48,.018),black,.018)
# Embedded solar cells and bus bars; the stripes are part of the model.
for i in range(8):
    box((-.50+i*.091,0,.688),(.079,.405,.009),glass,.003)
for y in [-.115,.115]: box((-.18,y,.694),(.73,.008,.004),alloy,.001)
for y in [-.32,.32]: box((.45,y,.682),(.25,.039,.025),orange,.007)
for x in [-.66,.66]:
    for y in [-.37,.37]: pin((x,y,.659),.022,.012,black)
# Retention webbing and service plate on the inner face.
box((0,0,.518),(1.29,.73,.026),black,.018)
for x in [-.36,.36]: box((x,0,.498),(.063,.64,.019),orange,.006)
assembly("HingedLid",hinge)
for side,x in [("Left",-.47),("Right",.47)]:
    box((x,-.478,.48),(.13,.047,.155),alloy,.012)
    box((x,-.51,.467),(.10,.032,.086),orange,.008)
    pin((x,-.51,.525),.019,.14,black,"X")
    assembly("Latch"+side,(x,-.477,.52))

for name in ["frontend","backend","mobile","tools","quality","design","ai"]:
    if name in ["frontend","mobile"]:
        w,h=(.84,.48) if name=="frontend" else (.34,.61)
        box((0,0,.50),(w,h,.075),black,.034)
        box((0,0,.542),(w*.84,h*.76,.015),glass,.011)
        for j in range(4):
            box((-w*.09,.07-j*.042,.553),(w*(.5-j*.068),.008,.004),mint,.001)
        if name=="mobile":pin((0,-.256,.543),.018,.012,alloy)
    elif name=="backend":
        for x in [-.32,0,.32]:
            box((x,0,.513),(.245,.54,.09),alloy,.018)
            box((x,.045,.564),(.19,.32,.018),black)
            for j in range(5):box((x-.074+j*.037,-.211,.568),(.018,.075,.014),gold,.002)
    elif name=="tools":
        box((0,0,.49),(1.06,.57,.05),orange,.024)
        for i in range(5):
            x=-.38+i*.19
            pin((x,.09,.54),.021,.30,alloy,"Y")
            box((x,-.115,.55),(.083,.23,.076),black,.023)
    elif name=="quality":
        box((-.18,0,.515),(.50,.48,.08),orange,.031)
        box((-.18,.07,.562),(.36,.19,.023),glass)
        for x in [-.26,-.09]:pin((x,-.12,.565),.042,.027,black)
        for x in [.21,.33]:pin((x,0,.54),.031,.54,alloy,"Y")
    elif name=="design":
        for i,m in enumerate([rubber,alloy,shell,orange,mint,glass,gold,black]):
            box((-.36+(i%4)*.24,-.13+(i//4)*.26,.508),(.21,.225,.06),m)
    else:
        box((0,0,.50),(.81,.49,.053),glass)
        box((0,0,.54),(.39,.29,.045),black)
        for i in range(10):box((-.156+i*.035,0,.582),(.019,.24,.058),alloy,.003)
        for x in [-.30,.30]:
            for y in [-.12,0,.12]:box((x,y,.55),(.07,.07,.04),gold,.004)
    assembly("Payload_"+name)

bpy.ops.export_scene.gltf(filepath=str(out/"expedition-case.glb"), export_format="GLB",export_yup=True, export_texcoords=False,export_cameras=False,export_lights=False)
