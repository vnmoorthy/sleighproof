"""
Sleighproof // COURT CORE render.

Builds a holographic "court core" (wireframe reactor orb, orbiting rings, a floating
wireframe gavel, a reflective grid floor fading into fog, and a star field) and
renders it with EEVEE. Bloom is added afterwards by docs/blender/post.py (PIL), which
keeps the look identical across Blender versions whose compositor APIs differ.

Usage (from app/):
  Blender -b -P docs/blender/court_core.py -- hero   docs/blender/out/hero_raw.png
  Blender -b -P docs/blender/court_core.py -- core   docs/blender/out/core_raw.png
  Blender -b -P docs/blender/court_core.py -- social docs/blender/out/social_raw.png

Modes:
  hero   2560x1280, core sits center-right, left ~45% kept dark for copy
  social 1280x640, same framing as hero
  core   1024x1024, transparent background, only core + rings + gavel

Tested with Blender 5.2 (engine "BLENDER_EEVEE"); falls back to "BLENDER_EEVEE_NEXT".
"""
import bpy
import bmesh
import math
import random
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MODE = argv[0] if argv else "hero"
OUT = argv[1] if len(argv) > 1 else f"//{MODE}_raw.png"

CYAN = (0.239, 0.961, 1.0)      # #3df5ff
MAGENTA = (1.0, 0.169, 0.839)   # #ff2bd6
AMBER = (1.0, 0.71, 0.278)      # #ffb547
GREEN = (0.224, 1.0, 0.612)     # #39ff9c
VOID = (0.008, 0.016, 0.039)    # #02040a

random.seed(1213)

# ---------------------------------------------------------------- reset scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"

ee = scene.eevee
for attr, val in (("taa_render_samples", 24), ("use_raytracing", True), ("use_shadows", False),
                  ("use_gtao", False), ("use_bloom", False)):
    if hasattr(ee, attr):
        try:
            setattr(ee, attr, val)
        except Exception:
            pass

scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = 0.0


def srgb_to_lin(c):
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


# ---------------------------------------------------------------- world
world = bpy.data.worlds.new("Void")
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
bg = wn.get("Background") or wn.new("ShaderNodeBackground")
bg.inputs[0].default_value = (*srgb_to_lin(VOID), 1.0)
bg.inputs[1].default_value = 1.0


# ---------------------------------------------------------------- materials
def emission_mat(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*srgb_to_lin(color), 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


def glass_core_mat():
    """Faint translucent inner sphere: fresnel-tinted emission mixed with transparency."""
    m = bpy.data.materials.new("CoreGlass")
    m.use_nodes = True
    if hasattr(m, "surface_render_method"):
        m.surface_render_method = "BLENDED"
    elif hasattr(m, "blend_method"):
        m.blend_method = "BLEND"
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.2
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*srgb_to_lin(CYAN), 1)
    em.inputs["Strength"].default_value = 0.9
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lw.outputs["Facing"], mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def grid_mat():
    """Cyan emissive grid lines that fade with distance from the core (fake fog)."""
    m = bpy.data.materials.new("Grid")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    length = nt.nodes.new("ShaderNodeVectorMath")
    length.operation = "LENGTH"
    rng = nt.nodes.new("ShaderNodeMapRange")
    rng.inputs["From Min"].default_value = 2.5
    rng.inputs["From Max"].default_value = 15.0
    rng.inputs["To Min"].default_value = 1.1
    rng.inputs["To Max"].default_value = 0.0
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*srgb_to_lin(CYAN), 1)
    nt.links.new(geo.outputs["Position"], length.inputs[0])
    nt.links.new(length.outputs["Value"], rng.inputs["Value"])
    nt.links.new(rng.outputs["Result"], em.inputs["Strength"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


def floor_mat():
    m = bpy.data.materials.new("Floor")
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1)
    bsdf.inputs["Roughness"].default_value = 0.12
    bsdf.inputs["Metallic"].default_value = 0.6
    return m


M_CYAN = emission_mat("Cyan", CYAN, 6.0)
M_CYAN_SOFT = emission_mat("CyanSoft", CYAN, 2.5)
M_MAGENTA = emission_mat("Magenta", MAGENTA, 6.0)
M_AMBER = emission_mat("Amber", AMBER, 6.0)
M_WHITE = emission_mat("Heart", (0.85, 1.0, 1.0), 14.0)
M_STAR = emission_mat("Star", (0.8, 0.95, 1.0), 4.0)
M_GREEN = emission_mat("Green", GREEN, 5.0)


def wire(obj, thickness, mat):
    mod = obj.modifiers.new("Wire", "WIREFRAME")
    mod.thickness = thickness
    mod.use_replace = True
    mod.use_even_offset = True
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return obj


def assign(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return obj


def smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


CORE_Z = 1.9

# ---------------------------------------------------------------- reactor orb
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.25, location=(0, 0, CORE_Z))
outer = wire(bpy.context.object, 0.022, M_CYAN)
outer.rotation_euler = (0.3, 0.2, 0.4)

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.82, location=(0, 0, CORE_Z))
mid = wire(bpy.context.object, 0.016, M_CYAN_SOFT)
mid.rotation_euler = (0.9, 0.1, 1.2)

bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1.18, location=(0, 0, CORE_Z))
glass = assign(bpy.context.object, glass_core_mat())
smooth(glass)

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.2, location=(0, 0, CORE_Z))
heart = assign(bpy.context.object, M_WHITE)
smooth(heart)

# vertex nodes on the outer shell
shell_verts = [outer.matrix_world @ v.co for v in outer.data.vertices]
for co in shell_verts:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.035, location=co)
    assign(bpy.context.object, M_CYAN)


# ---------------------------------------------------------------- rings
def ring(major, minor, mat, rot, segs=160):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=segs,
                                     minor_segments=8, location=(0, 0, CORE_Z), rotation=rot)
    o = bpy.context.object
    assign(o, mat)
    smooth(o)
    return o


ROT_M = (math.radians(30), math.radians(12), math.radians(35))
ROT_A = (math.radians(-38), math.radians(8), math.radians(-18))
ring(1.95, 0.014, M_MAGENTA, ROT_M)
ring(2.35, 0.011, M_AMBER, ROT_A)
ring(1.62, 0.006, M_CYAN_SOFT, (math.radians(14), 0, 0))


# beads riding the rings
def ring_beads(major, rot, mat, count, rad):
    from mathutils import Euler
    e = Euler(rot).to_matrix()
    for i in range(count):
        a = random.uniform(0, math.tau)
        p = e @ Vector((math.cos(a) * major, math.sin(a) * major, 0)) + Vector((0, 0, CORE_Z))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=rad, location=p)
        assign(bpy.context.object, mat)


ring_beads(1.95, ROT_M, M_MAGENTA, 3, 0.05)
ring_beads(2.35, ROT_A, M_AMBER, 2, 0.045)

# ---------------------------------------------------------------- gavel
GAVEL_Z = CORE_Z + 2.35
gavel_parts = []
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.26, depth=1.05, location=(0, 0, GAVEL_Z),
                                    rotation=(0, math.radians(90), 0))
head = wire(bpy.context.object, 0.018, M_CYAN)
gavel_parts.append(head)
for sx in (-0.5, 0.5):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.3, depth=0.08, location=(sx, 0, GAVEL_Z),
                                        rotation=(0, math.radians(90), 0))
    gavel_parts.append(wire(bpy.context.object, 0.016, M_CYAN))
bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.055, depth=1.5, location=(0, 0, GAVEL_Z + 0.98))
gavel_parts.append(wire(bpy.context.object, 0.012, M_CYAN))
bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.09, location=(0, 0, GAVEL_Z + 1.75))
gavel_parts.append(wire(bpy.context.object, 0.01, M_CYAN))

bpy.ops.object.empty_add(location=(0, 0, GAVEL_Z))
gavel = bpy.context.object
for p in gavel_parts:
    p.parent = gavel
    p.matrix_parent_inverse = gavel.matrix_world.inverted()
gavel.rotation_euler = (math.radians(6), math.radians(-24), math.radians(12))
gavel.scale = (1.0, 1.0, 1.0)

# projector beam: faint cone from orb to gavel
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.05, radius2=0.5, depth=1.0,
                                location=(0, 0, CORE_Z + 1.75))
beam = wire(bpy.context.object, 0.004, M_CYAN_SOFT)

# ---------------------------------------------------------------- floor + grid
if MODE != "core":
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    assign(bpy.context.object, floor_mat())

    bpy.ops.mesh.primitive_grid_add(x_subdivisions=60, y_subdivisions=60, size=48, location=(0, 0, 0.005))
    wire(bpy.context.object, 0.008, grid_mat())

    # concentric pad under the core
    for r, mat in ((1.4, M_CYAN), (2.1, M_CYAN_SOFT), (2.9, M_MAGENTA)):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.012, major_segments=128,
                                         minor_segments=6, location=(0, 0, 0.02))
        assign(bpy.context.object, mat)

    # star field: one mesh, many tiny cubes
    me = bpy.data.meshes.new("Stars")
    bm = bmesh.new()
    for _ in range(900):
        th = random.uniform(0, math.tau)
        ph = random.uniform(0.05, 1.45)
        rr = random.uniform(25, 45)
        c = Vector((rr * math.cos(th) * math.sin(ph), rr * math.sin(th) * math.sin(ph), rr * math.cos(ph)))
        s = random.uniform(0.02, 0.07)
        res = bmesh.ops.create_cube(bm, size=s)
        bmesh.ops.translate(bm, verts=res["verts"], vec=c)
    bm.to_mesh(me)
    bm.free()
    stars = bpy.data.objects.new("Stars", me)
    scene.collection.objects.link(stars)
    stars.data.materials.append(M_STAR)

# dust motes around the core (all modes)
me = bpy.data.meshes.new("Motes")
bm = bmesh.new()
for _ in range(160 if MODE != "core" else 90):
    d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
    c = d * random.uniform(1.5, 3.0 if MODE == "core" else 4.5) + Vector((0, 0, CORE_Z + 0.4))
    if c.z < 0.2:
        c.z = 0.2 + random.random()
    res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=random.uniform(0.008, 0.022))
    bmesh.ops.translate(bm, verts=res["verts"], vec=c)
bm.to_mesh(me)
bm.free()
motes = bpy.data.objects.new("Motes", me)
scene.collection.objects.link(motes)
motes.data.materials.append(M_CYAN)

# ---------------------------------------------------------------- camera
cam_data = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

if MODE == "core":
    scene.render.resolution_x = scene.render.resolution_y = 1024
    scene.render.film_transparent = True
    cam.location = (0, -11.5, CORE_Z + 1.6)
    target = Vector((0, 0, CORE_Z + 0.85))
    cam_data.lens = 50
else:
    if MODE == "hero":
        scene.render.resolution_x, scene.render.resolution_y = 2560, 1280
    else:
        scene.render.resolution_x, scene.render.resolution_y = 1280, 640
    scene.render.film_transparent = False
    cam.location = (2.6, -15.0, 4.2)
    target = Vector((0, 0, CORE_Z + 0.9))
    cam_data.lens = 36
    cam_data.shift_x = -0.2   # pushes the core to the right third
    cam_data.shift_y = 0.02

direction = target - cam.location
cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
cam_data.clip_end = 200

scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA" if MODE == "core" else "RGB"
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("WROTE", OUT)
