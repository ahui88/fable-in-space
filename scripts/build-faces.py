#!/usr/bin/env python3
"""Sculpts the muscles of the two faces: src/assets/people/man-face.bin and woman-face.bin.

The bodies come with real eyelids and a small pocket behind the lips, but with nothing that
moves them. Here every facial muscle becomes a "shape": how far each corner of the skin moves
when that muscle pulls all the way. The game adds them up (src/people/faceRig.ts).

Left and right are separate wherever a real face can do them separately. "Left" is the
character's own left, which is +x.

Usage: npm run dev, then   python3 scripts/build-faces.py http://localhost:5173/faces.html
It reads the resting faces from that page, because people/lifelike.ts and people/face.ts have
already changed them. Run it again after changing either of those, or a body.
Needs numpy, scipy and playwright (with Chrome).
"""
import asyncio, json, struct, sys
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

OUT = Path(__file__).parent.parent / "src/assets/people"

# Landmarks, in meters on the resting body, for x >= 0: the line where the lips meet, both
# eyelid rims, the wall between lips and mouth pocket, the corner of the mouth, the chin.
MARKS = {
    "man": dict(
        lip=([0, .0066, .0137, .0197, .0262, .04], [1.6236, 1.6249, 1.6257, 1.6262, 1.6260, 1.6255]), wall=1.6241,
        corner=[.0262, 1.6262, .0785], lip_z=.0865, chin=1.583,
        upper=([.0186, .0231, .0257, .0283, .0330, .0382, .0442, .0474, .0505, .053], [1.6968, 1.6986, 1.6998, 1.7010, 1.7023, 1.7024, 1.7024, 1.7015, 1.7010, 1.7005]),
        lower=([.0186, .0221, .0275, .0319, .0370, .0400, .0429, .0457, .0505, .053], [1.6960, 1.6927, 1.6936, 1.6930, 1.6935, 1.6946, 1.6957, 1.6974, 1.7000, 1.7003]),
        inside=([0, .0066, .0137, .0197, .026], [.0893, .0880, .0845, .080, .074]), lash=.0145),
    "woman": dict(
        lip=([0, .0066, .0141, .0197, .0258, .04], [1.5862, 1.5868, 1.5872, 1.5868, 1.5858, 1.5850]), wall=1.5825,
        corner=[.0258, 1.5860, .0740], lip_z=.0865, chin=1.546,
        upper=([.0185, .0224, .0251, .0281, .0331, .0387, .0442, .0473, .0502, .052], [1.6552, 1.6573, 1.6584, 1.6590, 1.6596, 1.6600, 1.6601, 1.6596, 1.6580, 1.6572]),
        lower=([.0185, .0216, .0260, .0307, .0367, .0400, .0447, .0485, .0507, .052], [1.6542, 1.6519, 1.6509, 1.6508, 1.6507, 1.6510, 1.6516, 1.6545, 1.6560, 1.6568]),
        inside=([0, .0066, .0137, .0197, .026], [.0866, .0848, .0820, .0775, .0725]), lash=.0125),
}
JAW_DEGREES = 9.5


def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def build(who, rest):
    m = MARKS[who]
    P = np.array(rest["Body"]["p"], float).reshape(-1, 3)
    N = np.array(rest["Body"]["n"], float).reshape(-1, 3)
    I = np.array(rest["Body"]["i"], int).reshape(-1, 3)
    X, Y, Z = P.T
    A, side = np.abs(X), np.where(X >= 0, 1., -1.)
    eyes = np.array(rest["Eyes"]["p"], float).reshape(-1, 3)
    e = eyes[eyes[:, 0] > 0]
    eye, eye_r = (e.max(0) + e.min(0)) / 2, (e.max(0) - e.min(0))[1] / 2

    # ── Where is what ──
    corner = m["corner"][0]
    line = np.interp(A, *m["lip"])
    near = (A < .030) & (np.abs(Y - line) < .012) & (Z > .06)
    wall = near & (Z < .0712)
    above = np.where(wall, Y > m["wall"], Y > line)  # belongs to the upper lip
    front = step(Z, .03, .06)
    middle = 1 - step(A, corner * .62, corner * 1.02)  # 1 in the middle of the mouth, 0 at its corners

    # The lips are joined by a strip of triangles. Its lower corners get twins, so the mouth can open.
    lips = near & ~wall & (A < corner)
    strip = np.nonzero((lips[I] & above[I]).any(1) & (lips[I] & ~above[I]).any(1) & (~wall[I]).all(1) & (A[I] < corner * 1.03).all(1))[0]
    low = np.unique(I[strip][~above[I[strip]] & (A[I[strip]] < corner * 1.03)])

    # ── Rubbing a shape smooth, over the skin and not across the lips ──
    _, spot = np.unique(np.round(P, 5), axis=0, return_inverse=True)  # seams have several corners in one spot
    spot = spot.reshape(-1)
    spots = spot.max() + 1
    skin = spot[I[np.setdiff1d(np.arange(len(I)), strip)]]
    edges = np.unique(np.sort(np.concatenate([skin[:, [0, 1]], skin[:, [1, 2]], skin[:, [2, 0]]]), 1), axis=0)
    edges = edges[edges[:, 0] != edges[:, 1]]
    links = np.maximum(np.bincount(edges.reshape(-1), minlength=spots)[:, None], 1)
    here = np.bincount(spot, minlength=spots)[:, None]

    def soft(d, rounds, keep=None):
        s = np.zeros((spots, 3))
        np.add.at(s, spot, d)
        s /= here
        first, held = s.copy(), np.zeros((spots, 1))
        if keep is not None:
            np.maximum.at(held[:, 0], spot, keep.astype(float))
        for _ in range(rounds):
            t = np.zeros_like(s)
            np.add.at(t, edges[:, 0], s[edges[:, 1]])
            np.add.at(t, edges[:, 1], s[edges[:, 0]])
            s = (s * .5 + t / links * .5) * (1 - held) + first * held
        return s[spot]

    def push(x=0, y=0, z=0):
        return np.stack([X * 0 + x, X * 0 + y, X * 0 + z], 1)

    def around(at, size):
        return np.exp(-(((A - at[0]) / size[0]) ** 2 + ((Y - at[1]) / size[1]) ** 2 + ((Z - at[2]) / size[2]) ** 2))

    # ── The jaw turns on a hinge in front of the ears ──
    hinge = [float(eye[1] - .030), .004]

    def jaw(p, degrees):
        a = np.radians(degrees)
        y, z = p[:, 1] - hinge[0], p[:, 2] - hinge[1]
        return np.stack([p[:, 0] * 0, y * np.cos(a) - z * np.sin(a) - y, y * np.sin(a) + z * np.cos(a) - z], 1)

    edge = 1 - middle
    in_mouth = np.where(above, .42 * edge * step(line + .010 - Y, 0, .010), 1 - .58 * edge)
    below = step(line + .012 - Y, 0, .040) * .95
    follows = np.where(near & (A < corner), in_mouth, np.where(above & (A < corner), 0, np.maximum(below * step(A, 0, corner) + (Y < line) * (1 - step(A, corner * .6, corner * 1.25)), 0)))
    follows *= step(Y, m["chin"] - .040, m["chin"] - .004) * (1 - step(A, .050, .074)) * step(Z, -.005, .045)
    shapes = {"open": soft(jaw(P, JAW_DEGREES) * np.clip(follows, 0, 1)[:, None], 3, near & (A < corner * .6))}

    # ── Eyelids: down along the ball, never through it ──
    up_rim, low_rim = np.interp(A, *m["upper"]), np.interp(A, *m["lower"])
    gap = np.maximum(up_rim - low_rim, 0) * ((A > m["upper"][0][0]) & (A < m["upper"][0][-1]))
    zone, mid = (Z > .055) & (A > .012) & (A < .060), (up_rim + low_rim) / 2
    lid_up = np.where(Y > mid, 1 - step(Y, up_rim + .0008, up_rim + .0085), 0) * zone
    lid_low = np.where(Y <= mid, step(Y, low_rim - .0075, low_rim - .0008), 0) * zone

    def lids(close, lift):
        d = push(y=-lid_up * gap * close + lid_low * gap * lift)
        q = P + d - np.stack([side * eye[0], X * 0 + eye[1], X * 0 + eye[2]], 1)
        r = np.linalg.norm(q, axis=1)
        on = (Z > .070) & ((lid_up > .02) | (lid_low > .02)) & (gap > 0) & (q[:, 2] > 0)
        return d + q / np.maximum(r, 1e-6)[:, None] * np.where(on, np.maximum(0, eye_r * 1.10 + .0022 - r), 0)[:, None]

    # ── Both halves at once; split into left and right further down ──
    cheek = around([.043, eye[1] - .038, .058], [.018, .015, .04])
    pull = step(A, 0, corner) * np.exp(-((Y - line) / .015) ** 2) * (1 - step(A, corner * 1.1, corner * 2)) * front
    at_corner = np.exp(-((A - corner) / .0125) ** 2 - ((Y - line) / .013) ** 2) * front
    lift = pull * step(A, corner * .35, corner * 1.1)
    nose = around([.013, eye[1] - .043, .098], [.009, .012, .022])
    fold = around([.024, eye[1] - .055, .086], [.012, .014, .025])  # from the nose to the corner of the mouth
    brow_y = eye[1] + .017
    on_brow = np.exp(-((Y - brow_y - .004) / .0125) ** 2) * (1 - step(A, .050, .068)) * step(Z, .03, .055) * (1 - (lid_up > .5))
    forehead = np.exp(-((Y - brow_y - .024) / .018) ** 2) * (1 - step(A, .045, .066)) * step(Z, .03, .055)
    inner, outer = np.exp(-((A - .013) / .015) ** 2), step(A, .018, .046)
    pairs = {
        "blink": lids(.93, .09),
        # The ring around the eye: what tells a real smile from a polite one.
        "squint": soft(push(side * cheek * -.0006, cheek * .0034, cheek * .0024), 4) + lids(.13, .30),
        "smile": soft(push(side * (pull * .0060 + cheek * .0015), lift * .0072 + cheek * .0042 + above * near * middle * .0012, -pull * .0042 + cheek * .0030), 4) * 1.15,
        "frown": soft(push(side * (at_corner * .0012), -at_corner * .0064 + near * middle * .0010, -at_corner * .0012), 3) * 1.3,
        "sneer": soft(push(side * nose * .0014, nose * .0034 + fold * .0030 + above * near * step(A, .002, .010) * (1 - step(A, corner * .8, corner)) * .0030, fold * .0016), 3) * 1.2,
        "browIn": soft(push(-side * on_brow * inner * .0018, on_brow * (inner * .0088 - outer * .0014) + forehead * inner * .0030, 0), 3) * 1.45,
        "browUp": soft(push(0, on_brow * (.0042 + .0040 * outer) + forehead * .0024, 0), 3) * 1.2 + lids(-.10, 0),
        "browDown": soft(push(-side * on_brow * inner * .0044, -on_brow * (.0076 - .0046 * outer), on_brow * .0012), 3) * 1.35 + lids(.10, .05),
    }
    # One shape for both lips together.
    lip_zone = np.exp(-((Y - line) / .0135) ** 2) * (1 - step(A, corner, corner * 1.7)) * front
    chin = around([0, m["chin"] + .012, .078], [.020, .011, .025])
    shapes |= {
        "oo": soft(push(-X * .40 * np.exp(-((Y - line) / .017) ** 2) * (1 - step(A, corner * 1.05, corner * 2.1)) * front, np.where(above, 1, -1) * near * (1 - step(A, 0, corner * .8)) * .0016, lip_zone * .0062), 4),
        "ee": soft(push(side * pull * .0046, np.where(above, .0016, -.0024) * near * middle, -pull * .0030), 3),
        # M, B, P: the lips roll in and press on each other.
        "press": soft(push(0, np.where(above, -.0011, .0014) * lip_zone * middle, -lip_zone * .0030), 2),
        # F, V: the lower lip tucks under the upper teeth.
        "fv": soft(push(0, np.where(above, .0012, .0030) * near * middle, np.where(above, 0, -.0052) * near * middle), 2),
        # Doubt and sadness: the chin pushes the lower lip up.
        "chin": soft(push(0, chin * .0040 + lip_zone * ~above * .0018, chin * .0016 + lip_zone * ~above * .0014), 3),
        # The whole mouth to the character's left. Backwards, it goes right.
        "aside": soft(push(np.exp(-((Y - line) / .020) ** 2) * (1 - step(A, corner * 1.1, corner * 2.4)) * front * .0052, 0, 0), 4),
    }
    left = step(X, -.0075, .0075)  # the muscles of both halves overlap a little in the middle
    for name, d in pairs.items():
        shapes[name + "L"], shapes[name + "R"] = d * left[:, None], d * (1 - left)[:, None]

    # ── Normals ──
    def normals(p):
        f = np.cross(p[I[:, 1]] - p[I[:, 0]], p[I[:, 2]] - p[I[:, 0]])
        n = np.zeros((spots, 3))
        for k in range(3):
            np.add.at(n, spot[I[:, k]], f)
        return (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12))[spot]
    n0 = normals(P)
    turn = np.sign((n0 * N).sum())

    # ── The twins roll up behind the upper lip when the mouth opens ──
    roll = np.stack([X * 0, line + .0030 - Y, X * 0 - .0075], 1)[low]
    loose = (1 - step(A, corner * .7, corner))[low][:, None]
    rolls = {"open": 1, "ee": .45, "oo": .10, "smileL": .08, "smileR": .08, "fv": .5, "sneerL": .2, "sneerR": .2}

    head, blob = {}, bytearray()

    def store(group, name, ids, d, dn):
        head.setdefault(group, {})[name] = [len(blob), len(ids)]
        blob.extend(ids.astype("<u2").tobytes() + np.round(d * 1e5).astype("<i2").tobytes() + np.clip(np.round(dn * 60), -127, 127).astype("i1").tobytes())
        if len(blob) % 2:
            blob.append(0)

    for name, d in shapes.items():
        dn = (normals(P + d) - n0) * turn
        ids = np.nonzero((np.abs(d).max(1) > 2e-5) | (np.abs(dn).max(1) > .02))[0]
        own = d[low] * (0 if name == "open" else 1)
        twins = d[low] * (1 - loose) + loose * (own + roll * rolls.get(name, 0))
        store("body", name, np.concatenate([ids, len(P) + np.arange(len(low))]), np.concatenate([d[ids], twins]), np.concatenate([dn[ids], dn[low]]))

    # ── Brows, lashes and beard ride on the skin under them ──
    off_ball = np.linalg.norm(P - np.stack([side * eye[0], X * 0 + eye[1], X * 0 + eye[2]], 1), axis=1) > eye_r
    outside = off_ball & ~wall & ~(near & (A < corner) & (np.abs(Y - line) < .0035)) & (Y > 1.48)

    def ride(p, usable):
        ids = np.nonzero(usable)[0]
        d, i = cKDTree(P[ids]).query(p, k=5)
        w = 1 / (d ** 2 + 2e-7)
        return ids[i], (w / w.sum(1, keepdims=True))[..., None]

    brows = np.array(rest["Eyebrows"]["p"], float).reshape(-1, 3)
    bi = np.array(rest["Eyebrows"]["i"], int).reshape(-1, 3)
    _, bs = np.unique(np.round(brows, 5), axis=0, return_inverse=True)
    bs = bs.reshape(-1)
    be = bs[np.concatenate([bi[:, [0, 1]], bi[:, [1, 2]]])]
    _, piece = connected_components(coo_matrix((np.ones(len(be)), (be[:, 0], be[:, 1])), shape=(bs.max() + 1,) * 2), directed=False)
    piece = piece[bs]
    lash = np.zeros(len(brows), bool)  # the pieces right above the eye
    for c in np.unique(piece):
        lash[piece == c] = brows[piece == c, 1].mean() < eye[1] + m["lash"]
    who_under, share = ride(brows, outside)
    ba = np.abs(brows[:, 0])
    lash_gap = np.maximum(np.interp(ba, *m["upper"]) - np.interp(ba, *m["lower"]), 0) * (ba < m["upper"][0][-1]) * (ba > m["upper"][0][0] - .001)
    lash_moves = {"blink": -.93, "squint": -.12, "browUp": .10, "browDown": -.10}
    b_left = step(brows[:, 0], -.0075, .0075)
    for name, d in shapes.items():
        b = (d[who_under] * share).sum(1)
        kind, half = name[:-1], {"L": b_left, "R": 1 - b_left}.get(name[-1])
        b[lash] = 0
        if half is not None and kind in lash_moves:
            if kind == "blink":
                b[~lash] = 0
            b[lash] = (np.stack([ba * 0, lash_gap * lash_moves[kind], .0010 * (lash_gap > 0) * (kind == "blink")], 1) * half[:, None])[lash]
        ids = np.nonzero(np.abs(b).max(1) > 2e-5)[0]
        if len(ids):
            store("brows", name, ids, b[ids], b[ids] * 0)

    if "Hair_Beard" in rest:
        beard = np.array(rest["Hair_Beard"]["p"], float).reshape(-1, 3)
        lip_y = np.interp(np.abs(beard[:, 0]), *m["lip"])
        on_top = beard[:, 1] > lip_y
        hi, hw = ride(beard, outside & above)
        lo, lw = ride(beard, outside & ~above)
        # On the cheeks there's no upper and lower lip: any skin will do.
        any_, aw = ride(beard, outside)
        cheeks = np.abs(beard[:, 0]) > corner * 1.05
        for name, d in shapes.items():
            b = np.where(on_top[:, None], (d[hi] * hw).sum(1), (d[lo] * lw).sum(1))
            b = np.where(cheeks[:, None], (d[any_] * aw).sum(1), b)
            ids = np.nonzero(np.abs(b).max(1) > 2e-5)[0]
            if len(ids):
                store("beard", name, ids, b[ids], b[ids] * 0)

    # ── Teeth and tongue, for everybody the same ──
    parts = mouth(m["lip"][1][0], m["lip_z"])
    meshes = {}
    for name, (p, n, c, i) in parts.items():
        arrays = [p.astype("<f4"), n.astype("<f4"), c.astype("<f4"), i.astype("<u2")]
        while len(blob) % 4:
            blob.append(0)
        meshes[name] = [len(blob), len(p), i.size]
        for a in arrays:
            blob.extend(a.tobytes())

    # Skin inside the mouth is dark and wet. Painted by the game, from this picture.
    dark = np.where(wall, 1., np.where(near & (A < corner) & (np.abs(Y - line) < .0042) & (Z < np.interp(A, *m["inside"])), .55, 0))
    info = {"vertices": len(P), "low": low.tolist(), "strip": I[strip].tolist(), "hinge": hinge, "jaw": JAW_DEGREES,
            "lashes": np.nonzero(lash)[0].tolist(), "eye": [round(float(v), 5) for v in eye], "shapes": head, "meshes": meshes,
            "dark": [[int(v), round(float(dark[v]), 2)] for v in np.nonzero(dark)[0]]}
    top = json.dumps(info, separators=(",", ":")).encode()
    top += b" " * (-len(top) % 4)
    (OUT / f"{who}-face.bin").write_bytes(struct.pack("<I", len(top)) + top + bytes(blob))
    print(who, {k: round(float(np.linalg.norm(d, axis=1).max() * 1000), 1) for k, d in shapes.items()}, "mm;", len(strip), "triangles between the lips;", (OUT / f"{who}-face.bin").stat().st_size // 1024, "KB")


def mouth(lip_y, lip_z):
    """Two rows of teeth with a little gum, and a tongue that moves with the lower one."""
    scale = .00094
    rows = {"upper": ([8.2, 6.4, 7.4, 6.8, 6.6, 8.6], [9.4, 8.4, 9.2, 8.0, 7.4, 7.0], -1, lip_y - .0020, lip_z - .0046),
            "lower": ([5.2, 5.8, 6.6, 6.8, 7.0, 9.0], [8.2, 8.2, 8.8, 7.8, 7.4, 7.0], 1, lip_y - .0086, lip_z - .0128)}
    # The arch, as a table from length along it to a place.
    x = np.linspace(0, .026, 400)
    z = -26 * x ** 2 - 9000 * x ** 4 * 2
    along = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))])
    out = {}
    for name, (widths, heights, tip, y0, z0) in rows.items():
        P, C, I = [], [], []
        for s in (1, -1):
            at = 0.
            for w, h in zip(widths, heights):
                w, h = w * scale, h * scale
                u, v = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 6))  # v: 0 at the tip, 1 in the gum
                u, v = u.reshape(-1), v.reshape(-1)
                across = 2 * u - 1
                bulge = .0011 * (1 - across ** 4) * np.minimum(1, .45 + v * 1.6) - .0012 * np.clip(.18 - v, 0, 1) / .18 * .5
                length = at + u * w
                px, pz = np.interp(length, along, x), np.interp(length, along, z)
                slope = np.gradient(z, x)
                sl = np.interp(px, x, slope)
                out_x, out_z = -sl / np.hypot(sl, 1), 1 / np.hypot(sl, 1)
                height = v * h + .0009 * across ** 4 * (1 - v) ** 2 + (.0006 if w < .0063 and tip < 0 else 0)
                p = np.stack([s * (px + out_x * bulge), y0 - tip * height * 1.0, z0 + pz + out_z * bulge], 1)
                gum = step(v, .74 + .10 * (1 - across ** 2) - .10, .92)[:, None]
                shade = (1 - .42 * np.abs(across) ** 5 * (1 - .3 * v))[:, None] * (1 - .30 * np.minimum(1, (at + w / 2) / .026) ** 1.5)
                c = (np.array([.80, .74, .62]) * shade) * (1 - gum) + np.array([.42, .14, .13]) * gum * shade
                q = (np.arange(5)[:, None] * 7 + np.arange(6)[None]).reshape(-1)
                tri = np.concatenate([np.stack([q, q + 1, q + 8], 1), np.stack([q, q + 8, q + 7], 1)])
                if s * tip > 0:
                    tri = tri[:, ::-1]
                I.append(tri + sum(len(a) for a in P))
                P.append(p)
                C.append(c)
                at += w
        if name == "lower":
            a, b = np.meshgrid(np.linspace(0, np.pi, 12), np.linspace(0, 2 * np.pi, 18))
            n = np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], -1).reshape(-1, 3)
            p = n * [.0145, .0038, .0125] + [0, lip_y - .0128, lip_z - .0262]
            p[:, 1] -= .0011 * np.exp(-(p[:, 0] / .003) ** 2) * (n[:, 1] > 0)  # the groove
            q = (np.arange(17)[:, None] * 12 + np.arange(11)[None]).reshape(-1)
            I.append(np.concatenate([np.stack([q, q + 1, q + 13], 1), np.stack([q, q + 13, q + 12], 1)]) + sum(len(k) for k in P))
            P.append(p)
            C.append(np.tile([.40, .13, .12], (len(p), 1)))
        P, C, I = np.concatenate(P), np.concatenate(C), np.concatenate(I)
        f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        n = np.zeros_like(P)
        for k in range(3):
            np.add.at(n, I[:, k], f)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        out[name] = (P, n, np.concatenate([C, C[:, :1] * 0 + 1], 1), I)
    return out


async def resting(url):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        page = await b.new_page()
        await page.goto(url)
        await page.wait_for_function("!!window.faces", timeout=120000)
        rest = await page.evaluate("window.faces.resting()")
        await b.close()
        return rest


if __name__ == "__main__":
    source = sys.argv[1]
    data = asyncio.run(resting(source)) if source.startswith("http") else {w: json.load(open(f"{source}/rest-{w}.json")) for w in MARKS}
    for body in MARKS:
        build(body, data[body])
