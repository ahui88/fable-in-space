# Models what attacks you in space: envelopes, paper darts, filing cabinets, a clause and The Fine Print (needs `pip install bpy`).
#   python3 scripts/build-stationery.py      -> src/assets/models/stationery.bin
# Shapes and packing come from build-ship.py. Axes: x right, -y forward, z up. Same sizes as the simple ones in craftModels.ts.
import importlib.util, math, os, random, bpy, bmesh
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); spec = importlib.util.spec_from_file_location("ship", HERE + "/build-ship.py"); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)
box, lathe, cyl, pipe, put, T = S.box, S.lathe, S.cyl, S.pipe, S.put, S.T
PAPER, FLAP, RED, WAX, STEEL, DARK, CAB, CAB2, BRASS = "#eadfc4", "#d6c39a", "#a82420", "#7e1414", "#8b9199", "#25272e", "#66786c", "#4d5d53", "#b08a3c"
# where each label is in the picture that src/flight/stationery.ts paints: left, top, width, height, 0..1
LABEL = dict(final=(0, 0, .5, .125), due=(.5, 0, .5, .125), af=(0, .125, .25, .0625), gm=(.25, .125, .25, .0625), nz=(.5, .125, .25, .0625), page=(0, .25, .5625, .75), stamp=(.5625, .25, .25, .25), clause=(.5625, .5, .25, .25))

def label(name, w, h, at, r=(0, 0, 0)):
    x, y, dw, dh = LABEL[name]; bm = bmesh.new(); ul = bm.loops.layers.uv.new("UV"); v = [bm.verts.new((a * w / 2, 0, b * h / 2)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; f = bm.faces.new(v)
    for l, u in zip(f.loops, ((0, 1), (1, 1), (1, 0), (0, 0))): l[ul].uv = (x + u[0] * dw, 1 - (y + u[1] * dh))
    put(bm, "sign_stationery", "#ffffff", T(at, r), False, own=True)
def sheet(points, color, thick=.03):
    """A flat piece of paper with these corners, a little thick."""
    bm = bmesh.new(); P = [Vector(p) for p in points]; n = (P[1] - P[0]).cross(P[2] - P[0]).normalized() * thick / 2; a = [bm.verts.new(p + n) for p in P]; b = [bm.verts.new(p - n) for p in P]; k = len(P)
    bm.faces.new(a); bm.faces.new(b[::-1]); [bm.faces.new((a[i], b[i], b[(i + 1) % k], a[(i + 1) % k])) for i in range(k)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); put(bm, "cloth", color, smooth=False)
def engine(x, y, z, r, l, n=26):
    """Points backward (+y). Ribs, pipes, a ring that has been hot, and a glow inside."""
    R = (-math.pi / 2, 0, 0); q = lambda p: [(a, b) for a, b in p]
    lathe(q([(r * .25, -l * .5), (r * .62, -l * .47), (r * .92, -l * .33), (r, -l * .12), (r, l * .22), (r * .9, l * .32), (r * .8, l * .36)]), (x, y, z), STEEL, "metal", R, n)
    lathe(q([(r * .80, l * .30), (r * .84, l * .36), (r * 1.0, l * .5), (r * .93, l * .5), (r * .72, l * .36), (r * .70, l * .2)]), (x, y, z), "#4a3a34", "metal", R, n)
    for k in (-.05, .06, .17): lathe(q([(r * .98, k * l - .03 * l), (r * 1.07, k * l - .02 * l), (r * 1.07, k * l + .02 * l), (r * .98, k * l + .03 * l)]), (x, y, z), DARK, "metal", R, n)
    cyl(r * .7, .04 * l, (x, y + l * .27, z), "#ffffff", "lamp_ff8a4a", R, 20)
    for a in (.5, 2.2, 3.9, 5.3): pipe([(x + r * 1.02 * math.cos(a), y - l * .36, z + r * 1.02 * math.sin(a)), (x + r * 1.16 * math.cos(a), y, z + r * 1.16 * math.sin(a)), (x + r * 1.0 * math.cos(a + .12), y + l * .3, z + r * 1.0 * math.sin(a + .12))], r * .06, BRASS, "metal", 5, 3)
def gun(x, y, z, r, l):
    R = (math.pi / 2, 0, 0); cyl(r, l, (x, y, z), DARK, "metal", R, 12); cyl(r * 1.5, l * .3, (x, y + l * .36, z), STEEL, "metal", R, 12); cyl(r * 1.35, l * .07, (x, y - l * .47, z), STEEL, "metal", R, 12)
def eye(x, y, z, r): cyl(r * 1.5, r * .9, (x, y + r * .3, z), DARK, "metal", (math.pi / 2, 0, 0), 14); cyl(r, r * .5, (x, y - r * .2, z), "#ffffff", "lamp_ff3a2a", (math.pi / 2, 0, 0), 14)

def reminder():
    """An envelope with engines, and a seal that means it."""
    box((5.4, 3.4, .5), (0, 0, 0), PAPER, "cloth", b=.1); z = .262
    sheet([(-2.64, -1.64, z), (2.64, -1.64, z), (.25, .42, z + .07), (-.25, .42, z + .07)], FLAP, .05); sheet([(-2.66, 1.64, z - .01), (-2.66, -1.5, z - .01), (-.2, .25, z + .02)], PAPER, .03); sheet([(2.66, 1.64, z - .01), (2.66, -1.5, z - .01), (.2, .25, z + .02)], PAPER, .03)
    lathe([(0, .13), (.3, .13), (.36, .17), (.46, .17), (.62, .08), (.66, 0)], (0, .28, z + .06), WAX, "paint", n=18); pipe([(.3 * math.cos(a), .28 + .3 * math.sin(a), z + .2) for a in [k * math.pi / 4 for k in range(9)]], .025, RED, "paint", 5, 1)
    for y in (1.52, -1.58): box((5.46, .14, .54), (0, y, 0), RED, "paint", b=.03)
    label("final", 2.5, .62, (-1.2, -1.713, .0)); label("stamp", .95, .95, (1.85, .95, -.258), (math.pi / 2, 0, 0)); label("due", 2.4, .6, (-.9, .2, -.258), (math.pi / 2, 0, 0))
    for s in (-1, 1):
        engine(s * 2.2, 1.5, -.5, .44, 2.1); box((.3, 1.3, .34), (s * 2.0, 1.1, -.28), DARK, "metal", b=.05); gun(s * 1.5, -2.1, -.42, .09, 1.7); box((.36, .8, .2), (s * 1.5, -1.5, -.32), STEEL, "metal", b=.04)
        sheet([(s * 2.66, 1.5, .2), (s * 3.5, 1.95, .62), (s * 3.5, 1.35, .62), (s * 2.66, .2, .2)], RED, .06); eye(1.45 + s * .42, -1.74, .02, .1)
    pipe([(1.9, .9, .26), (2.0, 1.0, .9), (1.95, 1.3, 1.5)], .02, DARK, "metal", 5, 3); cyl(.05, .08, (1.95, 1.3, 1.52), "#ffffff", "lamp_ff3a2a")
def notice():
    """A paper dart, red, folded in anger."""
    for s in (-1, 1):
        sheet([(0, -2.8, .1), (s * 2.35, 2.2, .62), (s * 1.9, 2.42, .52), (s * .1, 2.3, .16)], "#b8322a", .07); sheet([(0, -2.7, .16), (s * 1.2, 2.25, .46), (s * .1, 2.3, .24)], "#c8453a", .05)
        sheet([(s * .03, -2.78, .1), (s * .13, 2.3, .1), (s * .02, 2.34, -1.05), (0, -1.9, -.34)], "#8e1f1c", .05); sheet([(s * 2.33, 2.16, .6), (s * 2.5, 2.4, 1.1), (s * 2.3, 1.5, .56)], "#8e1f1c", .05)
        pipe([(s * .5, -1.2, .1), (s * .5, -2.0, .08), (s * .5, -2.35, .08)], .045, STEEL, "metal", 6, 2); box((.16, .6, .1), (s * .5, -1.0, .14), DARK, "metal", b=.02)
        for k in range(3): pipe([(s * (.45 + k * .28), .5 + k * .5, .30 + k * .07), (s * (.75 + k * .28), .58 + k * .5, .36 + k * .07)], .02, STEEL, "metal", 4, 1)
    engine(0, 1.9, -.25, .32, 1.5); eye(0, -2.66, .02, .11); label("due", 1.5, .375, (.072, .95, -.42), (0, 0, math.pi / 2)); label("due", 1.5, .375, (-.072, .95, -.42), (0, 0, -math.pi / 2))
def agent():
    """A filing cabinet that carries out its threats."""
    R = random.Random(4); box((6, 5.6, 8), (0, .2, 0), CAB, b=.12)
    for z in (-4.1, 4.1): box((6.34, 6.1, .46), (0, .1, z), CAB2, b=.1)
    for s in (-1, 1):
        box((.14, 4.4, 6.9), (s * 3.02, .3, 0), CAB2, b=.04); [box((.1, 3.2, .09), (s * 3.11, .3, -1 + k * .26), DARK, "metal", b=.01) for k in range(8)]
        engine(s * 4.15, 1.6, -1, 1.05, 5.4, 34); box((1.3, 2.6, .9), (s * 3.3, 1.2, -1), DARK, "metal", b=.1); gun(s * 4.1, -2.6, 2, .28, 4.6); box((1.5, 1.6, .9), (s * 3.5, -.9, 2), DARK, "metal", b=.1); pipe([(s * 3.05, 1.8, 2.6), (s * 3.9, 2.2, 1.6), (s * 4.1, 2.0, .2)], .12, BRASS, "metal", 7, 4)
        S.rivets([(Vector((s * x, -2.63, z)), Vector((0, -1, 0))) for x in (2.8,) for z in (-3.6, -1.3, 1.3, 3.6)], .07)
    for i, (z, name) in enumerate(((2.6, "af"), (0, "gm"), (-2.6, "nz"))):
        d = .35 + i * 1.15; box((5.3, d + .1, 2.2), (0, -2.6 - d / 2, z), ("#7f9286", "#778a7e", "#82958a")[i], b=.07); y = -2.66 - d
        pipe([(-.85, y + .02, z - .45), (-.8, y - .3, z - .45), (.8, y - .3, z - .45), (.85, y + .02, z - .45)], .08, STEEL, "metal", 7, 3); box((1.9, .05, .74), (0, y, z + .42), STEEL, "metal", b=.02); label(name, 1.7, .56, (0, y - .045, z + .42))
        if i:
            for k in range(int(d / .13)): box((4.7, .03, 1.5 + .3 * R.random()), (R.uniform(-.1, .1), -2.72 - k * .13, z + .55 + .15 * R.random()), (PAPER, "#f4ecd6", "#d8c69c", "#c98a84")[R.choice((0, 0, 1, 1, 2, 3))], "cloth", (R.uniform(-.14, .14), 0, R.uniform(-.03, .03)), b=0)
    box((3.5, 1.3, 1.0), (0, -2.2, 4.75), DARK, "metal", b=.12); [eye(s * .9, -2.86, 4.8, .27) for s in (-1, 1)]; box((3.9, .4, .3), (0, -2.9, 5.24), CAB2, b=.06)
    pipe([(1.9, 1.4, 4.3), (2.0, 1.5, 5.6), (1.8, 1.7, 6.9)], .05, DARK, "metal", 6, 3); cyl(.14, .2, (1.8, 1.7, 6.95), "#ffffff", "lamp_ff3a2a")
def clause():
    """A turret with a red pen."""
    box((4.6, 1.5, 4.4), (0, 1, 0), PAPER, "cloth", b=.06); [box((4.5, .06, 4.3), (.05 * (k % 3), .2 - k * .1, 0), "#f2ead4", "cloth", (0, .02 * ((k * 7) % 3 - 1), 0), b=0) for k in range(3)]
    pipe([(-1.3, 1.9, 2.5), (-1.3, -.3, 2.5), (-1.3, -.34, .6), (-.5, -.34, .3), (-.5, -.34, 1.9), (-.9, -.34, 2.1)], .13, STEEL, "metal", 8, 5)
    cyl(1.35, 1.0, (0, -.2, 0), DARK, "metal", (math.pi / 2, 0, 0), 26); lathe([(1.3, 0), (1.0, .8), (.55, 1.1)], (0, -.6, 0), STEEL, "metal", (math.pi / 2, 0, 0), 26)
    R_ = (math.pi / 2, 0, 0); cyl(.42, 3.4, (0, -3, 0), RED, "paint", R_, 18); cyl(.46, .5, (0, -1.9, 0), BRASS, "metal", R_, 18); cyl(.42, .9, (0, -5.0, 0), "#d8c8a0", "paint", R_, 18, top=.12); cyl(.11, .24, (0, -5.5, 0), "#ffffff", "lamp_ff5a3a", R_, 12)
    eye(0, -.62, 1.45, .4); label("clause", 1.3, 1.3, (1.35, -.02, -1.2))
def contract():
    """The Fine Print: a clipboard the size of a street."""
    R = random.Random(9); box((26, 3, 34), (0, 2, 0), "#6e4a30", "wood", b=.45)
    for k in range(5): box((22.4, .1, 29.2), (R.uniform(-.25, .25), .44 - k * .11, -1.4 + R.uniform(-.2, .2)), ("#dccfb0", PAPER)[k % 2], "cloth", (0, R.uniform(-.008, .008), 0), b=0)
    label("page", 22, 29, (0, -.16, -1.4)); box((11, 1.2, 4.2), (0, -.2, 15.4), STEEL, "metal", b=.3); cyl(.85, 11.4, (0, -.7, 14.4), STEEL, "metal", (0, math.pi / 2, 0), 20); lathe([(1.1, 0), (1.9, .0), (1.9, .7), (1.1, .7)], (0, .15, 18.4), STEEL, "metal", (math.pi / 2, 0, 0), 24); [cyl(.34, .3, (s * 4.6, -.9, 16.4), BRASS, "metal", (math.pi / 2, 0, 0), 12) for s in (-1, 1)]
    for s in (-1, 1):
        engine(s * 15.5, 5, -4, 2.7, 13, 44); box((4, 4.5, 4), (s * 13.2, 3, -4), DARK, "metal", b=.3); box((3.4, 3, 12), (s * 12.4, 4, 5), "#4f5560", "metal", b=.3); [box((3.5, .3, 10), (s * 12.4, 5.5 + .2 * k, 5), DARK, "metal", b=.05) for k in range(2)]
        for z in (-12, 12): cyl(.8, 1.0, (s * 11.6, .5, z), BRASS, "metal", (math.pi / 2, 0, 0), 18); cyl(.5, .3, (s * 11.6, 0, z), DARK, "metal", (math.pi / 2, 0, 0), 14)
        pipe([(s * 12.2, 4.5, 10.5), (s * 15, 6, 6), (s * 15.5, 4.5, 0)], .4, BRASS, "metal", 8, 5)
        for k in range(6): cyl(.22, .2, (s * 12.4, .42, -14 + k * 5.5), "#ffffff", "lamp_ffd166", (math.pi / 2, 0, 0), 10)
    for k in range(9): box((.5, .8, 2.2), (-8 + k * 2, 3.8, -12), DARK, "metal", b=.08)
    box((3, .5, .9), (1.5, -.35, -10), "#ffffff", "lamp_ffd166", b=0)

models = {}
for make, unit in ((reminder, 2000), (notice, 2000), (agent, 2000), (clause, 2000), (contract, 1000)):
    S.GROUPS = {}; make(); models[make.__name__] = (S.GROUPS, unit)
S.pack(HERE + "/../src/assets/models/stationery.bin", models)
