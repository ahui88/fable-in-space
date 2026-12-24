# Models the enemies in Blender and writes src/assets/models/enemies.glb.
# Run it without a window:   pip install bpy   then   python3 scripts/build-enemies.py
# Or open Blender, go to Scripting, open this file and press Run: you'll see them in the scene.
#
# Robots need no skeleton. Every moving part is an object of its own, with its origin at the
# joint, and hangs on the part above it: body > arm_l > fore_l > shield. The game turns the
# parts (src/enemies/enemyPose.ts). Colors are painted onto the corners ("vertex colors"),
# so a whole robot needs only one material.
#
# Coordinates below are the game's: x = the robot's left, y = up, z = forward. Feet at 0.
import os, sys
import bpy
from mathutils import Matrix, Vector, Euler

OUT = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].endswith(".glb") else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/assets/models/enemies.glb")

def rgb(hexa):  # screen color to the linear numbers Blender and glTF use
    return tuple(((int(hexa[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)) + (1.0,)

RED, DARK, METAL, WHITE, NAVY, GOLD, SUIT, SKIN, TEAL, STEEL, BLACK, PINK = map(rgb, (
    "c8372f", "2b2a35", "6d7384", "eef0f6", "2f4a7d", "e0a83a", "3c3f52", "b9bfcc", "3f8f86", "8fa3bd", "17171d", "e86a8a"))

bpy.ops.wm.read_factory_settings(use_empty=True)
paint = bpy.data.materials.new("Paint")
paint.use_nodes = True
colors = paint.node_tree.nodes.new("ShaderNodeVertexColor")
colors.layer_name = "Color"
paint.node_tree.links.new(colors.outputs["Color"], paint.node_tree.nodes["Principled BSDF"].inputs["Base Color"])

to_blender = lambda p: Vector((p[0], -p[2], p[1]))

class Part:
    """One moving piece, built from shapes. `at` is its joint."""
    def __init__(self, name, at, parent=None):
        self.name, self.at, self.parent, self.pieces = name, at, parent, []

    def _add(self, obj, at, color, turn, bevel):
        obj.rotation_euler = Euler((turn[0], -turn[2], turn[1])) if turn else Euler()
        obj.location = to_blender(at)
        if bevel:
            m = obj.modifiers.new("Bevel", "BEVEL")
            m.width, m.segments, m.limit_method = bevel, 2, "ANGLE"
        bpy.context.view_layer.update()
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        mesh.transform(obj.matrix_world)
        layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
        for c in layer.data:
            c.color = color
        bpy.data.objects.remove(obj)
        self.pieces.append(mesh)
        return self

    def box(self, size, at, color, turn=None, bevel=0.03, taper=1.0, taper_z=None):
        """taper: how wide the top is compared with the bottom."""
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        for v in o.data.vertices:
            top = v.co.z > 0
            v.co.x *= size[0] * (taper if top else 1)
            v.co.y *= size[2] * ((taper_z or taper) if top else 1)
            v.co.z *= size[1]
        return self._add(o, at, color, turn, min(bevel, min(size) * 0.3))

    def tube(self, radius, length, at, color, turn=None, bevel=0.02, top=None, sides=16):
        """Upright unless turned."""
        bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=radius, radius2=radius if top is None else top, depth=length)
        return self._add(bpy.context.object, at, color, turn, min(bevel, length * 0.3))

    def ball(self, size, at, color):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.5)
        o = bpy.context.object
        o.scale = (size[0], size[2], size[1])
        return self._add(o, at, color, None, 0)

    def ring(self, radius, thick, at, color, turn=None):
        bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thick, major_segments=24, minor_segments=8)
        return self._add(bpy.context.object, at, color, turn, 0)

    def text(self, words, height, at, color):
        """Raised letters, facing forward."""
        curve = bpy.data.curves.new("text", "FONT")
        curve.body, curve.align_x, curve.align_y, curve.size, curve.extrude, curve.resolution_u = words, "CENTER", "CENTER", height, 0.008, 2
        o = bpy.data.objects.new("text", curve)
        bpy.context.collection.objects.link(o)
        return self._add(o, at, color, (1.5707963, 0, 0), 0)

    def build(self, objects):
        verts, faces, cols = [], [], []
        for m in self.pieces:
            start = len(verts)
            verts += [v.co - to_blender(self.at) for v in m.vertices]
            for f in m.polygons:
                faces.append([start + i for i in f.vertices])
                cols.append(m.color_attributes["Color"].data[f.loop_start].color[:])
        if verts:
            mesh = bpy.data.meshes.new(self.name)
            mesh.from_pydata(verts, [], faces)
            layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
            for f, c in zip(mesh.polygons, cols):
                for i in f.loop_indices:
                    layer.data[i].color = c
            mesh.color_attributes.active_color = layer
            mesh.materials.append(paint)
            mesh.shade_smooth()
            mesh.set_sharp_from_angle(angle=0.6)
        else:
            mesh = None
        o = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(o)
        if self.parent:
            up = self.parent
            o.parent = objects[up.name]
            o.location = to_blender(self.at) - to_blender(up.at)
        else:
            o.location = to_blender(self.at)
        objects[self.name] = o

ROBOTS = {}
def robot(kind):
    parts = ROBOTS[kind] = []
    def part(name, at, parent=None):
        p = Part(f"{kind}.{name}", at, parent)
        parts.append(p)
        return p
    return part, part("root", (0, 0, 0))

SIDES = (("l", 1), ("r", -1))

# ── Rusher: the pushy salesman. Short, wide shoulders, big fists, a tie. ──
part, root = robot("rusher")
body = part("body", (0, 0.62, 0), root)
body.box((0.5, 0.2, 0.36), (0, 0.68, 0), DARK)
body.box((0.52, 0.48, 0.4), (0, 0.98, 0), RED, taper=1.45, taper_z=1.15, bevel=0.06)
body.box((0.24, 0.42, 0.05), (0, 0.99, 0.215), WHITE, taper=1.5, taper_z=1, turn=(0.07, 0, 0))
body.box((0.09, 0.07, 0.05), (0, 1.17, 0.26), GOLD)
body.box((0.13, 0.3, 0.04), (0, 0.98, 0.25), GOLD, taper=0.45, taper_z=1, turn=(0.07, 0, 0))
body.box((0.4, 0.3, 0.16), (0, 1.0, -0.25), DARK, bevel=0.04)
for s in (-1, 1):
    body.tube(0.045, 0.24, (0.12 * s, 1.17, -0.27), METAL)
head = part("head", (0, 1.24, 0.03), body)
head.box((0.44, 0.27, 0.36), (0, 1.38, 0.05), RED, bevel=0.07, taper=0.88)
head.box((0.38, 0.13, 0.06), (0, 1.38, 0.23), BLACK, bevel=0.02)
head.box((0.47, 0.045, 0.1), (0, 1.475, 0.2), DARK, turn=(0.3, 0, 0))
head.tube(0.012, 0.16, (0.17, 1.58, -0.03), METAL, bevel=0)
head.ball((0.05, 0.05, 0.05), (0.17, 1.67, -0.03), GOLD)
part("eye", (0, 1.38, 0.255), head).box((0.29, 0.06, 0.03), (0, 1.375, 0.262), WHITE, bevel=0.01)
for n, s in SIDES:
    arm = part(f"arm_{n}", (0.42 * s, 1.13, 0), body)
    arm.ball((0.27, 0.27, 0.27), (0.43 * s, 1.13, 0), DARK)
    arm.tube(0.07, 0.3, (0.45 * s, 0.98, 0), METAL)
    fore = part(f"fore_{n}", (0.45 * s, 0.84, 0), arm)
    fore.box((0.2, 0.28, 0.2), (0.45 * s, 0.72, 0), RED, taper=0.75, bevel=0.04)
    fore.box((0.25, 0.2, 0.27), (0.45 * s, 0.52, 0.01), DARK, bevel=0.05)
    fore.box((0.27, 0.05, 0.05), (0.45 * s, 0.53, 0.14), METAL, bevel=0.015)
    leg = part(f"leg_{n}", (0.17 * s, 0.62, 0), root)
    leg.tube(0.075, 0.28, (0.17 * s, 0.48, 0), METAL)
    shin = part(f"shin_{n}", (0.17 * s, 0.35, 0), leg)
    shin.box((0.16, 0.26, 0.17), (0.17 * s, 0.22, 0), RED, taper=0.8, bevel=0.03)
    part(f"foot_{n}", (0.17 * s, 0.09, 0), shin).box((0.19, 0.09, 0.32), (0.17 * s, 0.045, 0.04), DARK, bevel=0.03)

# ── Drone: a surveillance camera that quit its wall. ──
part, root = robot("drone")
body = part("body", (0, 0.45, 0), root)
body.ball((0.62, 0.54, 0.62), (0, 0.45, 0), TEAL)
body.ring(0.305, 0.035, (0, 0.45, 0), DARK)
body.tube(0.2, 0.16, (0, 0.45, 0.3), DARK, turn=(1.5708, 0, 0), bevel=0.03)
body.tube(0.165, 0.04, (0, 0.45, 0.385), BLACK, turn=(1.5708, 0, 0), bevel=0.01)
body.box((0.3, 0.03, 0.2), (0, 0.66, 0.35), DARK, turn=(0.15, 0, 0), bevel=0.01)
body.tube(0.05, 0.14, (0, 0.17, 0), METAL)
body.box((0.24, 0.05, 0.05), (0, 0.1, 0), METAL, bevel=0.015)
body.text("HR", 0.17, (0, 0.24, 0.265), WHITE)
part("eye", (0, 0.45, 0.4), body).ball((0.2, 0.2, 0.09), (0, 0.45, 0.4), WHITE)
for i, (x, z) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
    body.box((0.44, 0.045, 0.07), (0.33 * x, 0.6, 0.33 * z), DARK, turn=(0, -0.7854 * x * z, 0), bevel=0.015)
    body.tube(0.05, 0.14, (0.48 * x, 0.65, 0.48 * z), METAL)
    body.ring(0.26, 0.018, (0.48 * x, 0.7, 0.48 * z), TEAL)
    rotor = part(f"rotor{i}", (0.48 * x, 0.73, 0.48 * z), body)
    rotor.box((0.46, 0.015, 0.055), (0.48 * x, 0.73, 0.48 * z), STEEL, turn=(0.15, 0, 0), bevel=0)
    rotor.ball((0.08, 0.06, 0.08), (0.48 * x, 0.74, 0.48 * z), DARK)

# ── Compliance officer: security guard, very sure of the rules. ──
part, root = robot("shield")
body = part("body", (0, 0.82, 0), root)
body.box((0.5, 0.16, 0.36), (0, 0.86, 0), BLACK)
body.box((0.12, 0.1, 0.04), (0, 0.87, 0.19), GOLD, bevel=0.01)
body.box((0.52, 0.5, 0.36), (0, 1.18, 0), NAVY, taper=1.35, taper_z=1.1, bevel=0.06)
body.box((0.07, 0.42, 0.03), (0, 1.17, 0.205), BLACK, bevel=0.01, turn=(0.04, 0, 0))
body.box((0.15, 0.09, 0.03), (0.17, 1.28, 0.215), GOLD, bevel=0.01)
for s in (-1, 1):
    body.box((0.22, 0.06, 0.28), (0.33 * s, 1.44, 0), GOLD, bevel=0.02)
head = part("head", (0, 1.44, 0), body)
head.tube(0.1, 0.1, (0, 1.47, 0), METAL)
head.box((0.32, 0.26, 0.32), (0, 1.62, 0.01), SKIN, bevel=0.06)
head.box((0.28, 0.1, 0.05), (0, 1.62, 0.165), BLACK, bevel=0.015)
head.box((0.4, 0.1, 0.4), (0, 1.8, 0), NAVY, bevel=0.04, taper=1.12)
head.box((0.34, 0.06, 0.34), (0, 1.735, 0.01), BLACK, bevel=0.01)
head.box((0.34, 0.025, 0.17), (0, 1.715, 0.23), BLACK, bevel=0.01, turn=(0.2, 0, 0))
head.box((0.08, 0.08, 0.03), (0, 1.8, 0.21), GOLD, bevel=0.01)
part("eye", (0, 1.62, 0.19), head).box((0.22, 0.045, 0.025), (0, 1.62, 0.192), WHITE, bevel=0.008)
for n, s in SIDES:
    arm = part(f"arm_{n}", (0.42 * s, 1.36, 0), body)
    arm.ball((0.22, 0.22, 0.22), (0.42 * s, 1.36, 0), NAVY)
    arm.tube(0.085, 0.3, (0.43 * s, 1.2, 0), NAVY)
    fore = part(f"fore_{n}", (0.43 * s, 1.05, 0), arm)
    fore.tube(0.07, 0.26, (0.43 * s, 0.92, 0), NAVY)
    fore.box((0.16, 0.16, 0.16), (0.43 * s, 0.75, 0), WHITE, bevel=0.04)
    leg = part(f"leg_{n}", (0.16 * s, 0.82, 0), root)
    leg.box((0.2, 0.42, 0.22), (0.16 * s, 0.63, 0), BLACK, bevel=0.04)
    shin = part(f"shin_{n}", (0.16 * s, 0.44, 0), leg)
    shin.box((0.18, 0.36, 0.2), (0.16 * s, 0.26, 0), BLACK, bevel=0.04)
    part(f"foot_{n}", (0.16 * s, 0.1, 0), shin).box((0.2, 0.1, 0.34), (0.16 * s, 0.05, 0.05), DARK, bevel=0.03)
fore_l = next(p for p in ROBOTS["shield"] if p.name == "shield.fore_l")
fore_r = next(p for p in ROBOTS["shield"] if p.name == "shield.fore_r")
part("baton", (-0.43, 0.75, 0), fore_r).tube(0.035, 0.6, (-0.43, 0.75, 0.24), BLACK, turn=(1.5708, 0, 0))
# The shield is modeled upright in front of the hand; the pose keeps it upright.
sh = part("shield", (0.43, 0.75, 0), fore_l)
cx = 0.24
sh.box((0.84, 1.3, 0.05), (cx, 0.75, 0.16), STEEL, bevel=0.02)
for x in (-0.42, 0.42):
    sh.box((0.05, 1.34, 0.09), (cx + x, 0.75, 0.15), NAVY, bevel=0.02)
for y in (0.1, 1.4):
    sh.box((0.88, 0.06, 0.09), (cx, y, 0.15), NAVY, bevel=0.02)
sh.box((0.6, 0.12, 0.02), (cx, 1.2, 0.19), BLACK, bevel=0.01)  # window
sh.box((0.84, 0.26, 0.02), (cx, 0.78, 0.185), NAVY, bevel=0.005)
sh.text("COMPLIANCE", 0.135, (cx, 0.775, 0.2), WHITE)
sh.text("have your badge ready", 0.06, (cx, 0.55, 0.19), NAVY)

# ── The Regional Manager: mostly suit. ──
part, root = robot("boss")
body = part("body", (0, 1.25, 0), root)
body.box((0.9, 0.3, 0.7), (0, 1.32, 0), SUIT, bevel=0.06)
body.box((0.94, 0.09, 0.74), (0, 1.42, 0), BLACK, bevel=0.02)
body.box((0.2, 0.14, 0.05), (0, 1.42, 0.38), GOLD, bevel=0.02)
body.box((1.0, 1.0, 0.78), (0, 1.96, 0), SUIT, taper=1.6, taper_z=1.1, bevel=0.14)
body.box((0.34, 0.9, 0.06), (0, 1.99, 0.42), WHITE, taper=1.9, taper_z=1, turn=(0.04, 0, 0), bevel=0.01)
body.box((0.17, 0.13, 0.08), (0, 2.38, 0.48), RED, taper=1.3, taper_z=1)
body.box((0.27, 0.72, 0.06), (0, 1.97, 0.465), RED, taper=0.45, taper_z=1, turn=(0.04, 0, 0), bevel=0.015)
for s in (-1, 1):
    body.box((0.2, 0.92, 0.07), (0.33 * s, 2.0, 0.43), DARK, turn=(0.04, 0, -0.2 * s), bevel=0.02)  # lapels
    body.box((0.62, 0.16, 0.74), (0.62 * s, 2.46, 0), SUIT, bevel=0.07, turn=(0, 0, 0.1 * s))
    body.tube(0.15, 0.62, (0.62 * s, 2.72, 0.02), METAL, turn=(1.5708, 0, 0), bevel=0.03)  # shoulder cannons
    body.tube(0.11, 0.04, (0.62 * s, 2.72, 0.34), BLACK, turn=(1.5708, 0, 0), bevel=0)
    body.box((0.22, 0.14, 0.3), (0.62 * s, 2.57, 0), DARK)
body.box((0.4, 0.15, 0.04), (0.42, 2.17, 0.47), WHITE, bevel=0.012)
body.text("MANAGER", 0.085, (0.42, 2.165, 0.492), BLACK)
body.box((0.1, 0.12, 0.03), (-0.44, 2.17, 0.47), GOLD, bevel=0.01)
head = part("head", (0, 2.5, 0.05), body)
head.tube(0.17, 0.16, (0, 2.54, 0.05), METAL)
head.box((0.62, 0.52, 0.5), (0, 2.86, 0.08), SKIN, bevel=0.09, taper=0.92)
head.box((0.5, 0.2, 0.05), (0, 2.9, 0.33), BLACK, bevel=0.02)
head.box((0.32, 0.05, 0.05), (0, 2.7, 0.33), BLACK, bevel=0.01)  # not smiling
for s in (-1, 1):
    head.box((0.25, 0.055, 0.08), (0.14 * s, 3.02, 0.35), BLACK, turn=(0, 0, 0.32 * s), bevel=0.015)  # brows
    head.box((0.07, 0.16, 0.14), (0.33 * s, 2.86, 0.06), METAL, bevel=0.02)
for i in range(5):  # the comb-over
    head.box((0.56, 0.035, 0.07), (0.03, 3.125 + 0.012 * (2 - abs(i - 2)), -0.1 + 0.09 * i), DARK, turn=(0, 0.16, 0.05), bevel=0.012)
part("eye", (0, 2.9, 0.36), head)
for s in (-1, 1):
    ROBOTS["boss"][-1].box((0.13, 0.08, 0.03), (0.12 * s, 2.9, 0.36), WHITE, bevel=0.01, turn=(0, 0, 0.2 * s))
for n, s in SIDES:
    arm = part(f"arm_{n}", (0.92 * s, 2.32, 0), body)
    arm.ball((0.5, 0.5, 0.5), (0.95 * s, 2.32, 0), SUIT)
    arm.box((0.36, 0.6, 0.38), (0.98 * s, 2.0, 0), SUIT, bevel=0.08)
    fore = part(f"fore_{n}", (0.98 * s, 1.7, 0), arm)
    fore.box((0.46, 0.55, 0.46), (0.98 * s, 1.44, 0), SUIT, bevel=0.08, taper=0.78)
    fore.box((0.5, 0.1, 0.5), (0.98 * s, 1.15, 0), WHITE, bevel=0.03)
    fore.box((0.07, 0.06, 0.04), (0.98 * s, 1.15, 0.26), GOLD, bevel=0.01)
    fore.box((0.52, 0.42, 0.54), (0.98 * s, 0.9, 0.02), METAL, bevel=0.1)
    for k in range(4):
        fore.box((0.1, 0.14, 0.12), ((0.98 - 0.18 + 0.12 * k) * s, 0.8, 0.28), DARK, bevel=0.03)
    leg = part(f"leg_{n}", (0.28 * s, 1.25, 0), root)
    leg.box((0.42, 0.6, 0.48), (0.28 * s, 0.98, 0), SUIT, bevel=0.08)
    shin = part(f"shin_{n}", (0.28 * s, 0.7, 0), leg)
    shin.box((0.44, 0.56, 0.5), (0.28 * s, 0.42, 0), SUIT, bevel=0.07, taper=0.85)
    part(f"foot_{n}", (0.28 * s, 0.18, 0), shin).box((0.42, 0.18, 0.74), (0.28 * s, 0.09, 0.1), BLACK, bevel=0.06)

for parts in ROBOTS.values():
    objects = {}
    for p in parts:
        p.build(objects)

bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animations=False, export_vertex_color="ACTIVE",
                          export_all_vertex_colors=False, export_texcoords=False, export_yup=True, export_materials="EXPORT")
for kind, parts in ROBOTS.items():
    print(kind, len(parts), "parts", sum(len(p.vertices) - 2 for o in bpy.data.objects if o.name.startswith(kind + ".") and o.data for p in o.data.polygons), "triangles")
