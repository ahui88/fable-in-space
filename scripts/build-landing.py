# Models how the Second Notice stands when it's parked: legs, feet, hatch, ramp and the landing pad (needs `pip install bpy`).
#   python3 scripts/build-landing.py      -> src/assets/models/landing.bin
# Shapes and packing come from build-ship.py. Axes: x right, -y toward the door (the game's north), z up. Zero: the ground under the ship.
import bpy, importlib.util, math, os, random  # bpy first: it brings mathutils along
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); spec = importlib.util.spec_from_file_location("ship", HERE + "/build-ship.py"); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
box, lathe, cyl, pipe = S.box, S.lathe, S.cyl, S.pipe; R = random.Random(6)
STEEL, DARK, ORANGE, CREAM, BRASS, RUBBER = "#8a8f96", "#2e3138", "#c9622c", "#d6c7a4", "#a98544", "#1f2024"
def rod(a, b, r, color, mat="metal", n=14):
    a, b = Vector(a), Vector(b); v = b - a; q = v.to_track_quat('Z', 'Y').to_euler(); lathe([(0, -v.length / 2), (r, -v.length / 2), (r, v.length / 2), (0, v.length / 2)], tuple((a + b) / 2), color, mat, tuple(q), n)
def gear():
    for s in (-1, 1):
        for y in (-3, 3.3):
            top, foot = Vector((s * 1.18, y, 1.86)), Vector((s * 1.78, y, .20))
            rod(top, top.lerp(foot, .62), .135, STEEL); rod(top.lerp(foot, .55), foot, .085, "#c4c8cc"); rod(top.lerp(foot, .52), top.lerp(foot, .64), .175, DARK); rod(top.lerp(foot, .02), top.lerp(foot, .10), .19, ORANGE, "paint")
            lathe([(0, -.16), (.50, -.16), (.55, -.11), (.50, -.04), (.30, .02), (.20, .10), (0, .11)], (foot.x, y, .18), STEEL, "metal", n=26); lathe([(.0, -.18), (.53, -.18), (.57, -.13), (.0, -.13)], (foot.x, y, .18), RUBBER, "rubber", n=26); S.rivets([(Vector((foot.x + .40 * math.cos(a), y + .40 * math.sin(a), .17)), Vector((0, 0, 1))) for a in [k * math.pi / 4 for k in range(8)]], .028)
            for d in (-1, 1): rod((s * 1.10, y + d * .75, 1.78), top.lerp(foot, .60), .055, DARK)
            pipe([(s * 1.05, y + .2, 1.9), (s * 1.48, y + .24, 1.5), (s * 1.62, y + .16, .9), (s * 1.74, y + .1, .42)], .028, RUBBER, "rubber", 6, 4); box((.5, 1.0, .10), (s * 1.16, y, 1.92), DARK, "metal", (0, s * .35, 0), b=.03)
def hatch():
    # the lock: a riveted box under the nose, with a sliding door that's open
    for s in (-1, 1): box((.22, 1.5, 1.62), (s * 1.0, -3.55, 1.72), ORANGE, "paint", b=.05); box((.10, 1.3, .12), (s * .92, -3.6, .98), BRASS, "metal", b=.02)
    box((2.22, 1.5, .2), (0, -3.55, 2.5), ORANGE, "paint", b=.05); box((1.8, 1.44, .16), (0, -3.5, .98), DARK, "metal", b=.03); box((1.8, .08, 1.4), (0, -2.86, 1.72), "#141518", "metal", b=0)
    box((1.9, .10, .5), (0, -4.28, 2.28), "#b8582a", "paint", b=.03); [box((.9, .05, .06), (0, -4.35, 2.12 + k * .11), DARK, "metal", b=.01) for k in range(3)]
    for s in (-1, 1): S.rivets([(Vector((s * 1.115, -3.0 - k * .28, z)), Vector((s, 0, 0))) for k in range(5) for z in (1.04, 2.4)], .03); box((.05, .9, .34), (s * 1.12, -3.55, 1.9), CREAM, "paint", b=.02)
    cyl(.055, .07, (.72, -4.36, 2.36), "#ffffff", "lamp_ffcf6a", (math.pi / 2, 0, 0), 12); cyl(.055, .07, (-.72, -4.36, 2.36), "#ffffff", "lamp_ffcf6a", (math.pi / 2, 0, 0), 12); box((1.3, .5, .03), (0, -3.5, 2.385), "#ffffff", "lamp_ffe0a8", b=0)
def ramp():
    a, b = Vector((0, -4.2, 1.0)), Vector((0, -7.1, .10)); v = b - a; t = math.atan2(-v.z, -v.y); L = v.length; mid = (a + b) / 2
    def on(x, along, up): d = v.normalized(); n = Vector((0, d.z, -d.y)); n = n if n.z > 0 else -n; return tuple(a + d * along + n * up + Vector((x, 0, 0)))
    box((1.9, L, .07), tuple(mid), STEEL, "metal", (t, 0, 0), b=.015)
    for s in (-1, 1): box((.10, L, .17), on(s * .98, L / 2, .03), DARK, "metal", (t, 0, 0), b=.02); box((.06, L * .9, .02), on(s * .98, L / 2, .125), "#d9b040", "paint", (t, 0, 0), b=0); rod((s * .92, -4.15, 2.0), on(s * .96, 1.35, .08), .03, "#c4c8cc")
    for k in range(13): box((1.72, .05, .035), on(0, .16 + k * L / 13.4, .05), "#6d737b", "metal", (t, 0, 0), b=.008)
    for k in range(5): box((.13, .5, .012), on(-.62 + k * .31, L - .32, .048), "#d9b040", "paint", (t, 0, .5), b=0)
def pad():
    n = 48; lathe([(0, .0), (7.35, 0), (7.45, .03), (7.5, .07), (7.42, .10), (0, .10)], (0, -1, 0), "#8d8880", "concrete", n=n, ang=20)
    for r0, r1, c in ((5.25, 5.5, "#c9a13a"), (2.2, 2.32, "#d8d2c4")): lathe([(r0, .103), (r0, .112), (r1, .112), (r1, .103)], (0, -1, 0), c, "paint", n=n)
    for k in range(16): a = k * math.pi / 8 + .2; box((.05, 2.0, .012), (6.45 * math.cos(a), -1 + 6.45 * math.sin(a), .104), "#5c5852", "concrete", (0, 0, a - math.pi / 2), b=0)
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8; x, y = 6.85 * math.cos(a), -1 + 6.85 * math.sin(a); lathe([(0, 0), (.25, 0), (.25, .05), (.17, .12), (.13, .13), (0, .13)], (x, y, .10), DARK, "metal", n=18); lathe([(0, 0), (.115, 0), (.10, .07), (.05, .10), (0, .11)], (x, y, .21), "#ffffff", "lamp_ffcf6a", n=14)
    for k in range(4): a = k * math.pi / 2 + .3; box((.7, .5, .03), (3.9 * math.cos(a), -1 + 3.9 * math.sin(a), .105), "#55524e", "metal", (0, 0, a), b=.01); [box((.6, .03, .02), (3.9 * math.cos(a) - .17 * math.sin(a) * (j - 1.5), -1 + 3.9 * math.sin(a) + .17 * math.cos(a) * (j - 1.5) * .7, .125), "#2b2a29", "metal", (0, 0, a), b=0) for j in range(4)]
KIND = S.KIND; KIND["concrete"] = 8
models = {}
for name, make in (("ship", lambda: (gear(), hatch(), ramp())), ("pad", pad)): S.GROUPS = {}; make(); models[name] = (S.GROUPS, 2000)
S.pack(HERE + "/../src/assets/models/landing.bin", models)
