# Draws the surfaces every place is made of: paint, metal, wood, rock... (needs numpy, scipy, opencv)
#   python3 scripts/build-surfaces.py
#
# Two strips of tiling pictures, one tile per surface. They hold no colors, only facts:
#   surface-facts.webp   red: lighter or darker spots, green: where paint chips off first, blue: where dirt runs
#   surface-relief.webp  red and green: which way the surface leans, blue: how rough it is
# The game decides how much chips off and how dirty it is, by how the hero sees the world.
import numpy as np, cv2
from scipy.spatial import cKDTree
N = 512
OUT = "src/assets/look/"

def noise(beta, lo, hi, seed, stretch=(1, 1)):
    """Cloudy noise that tiles. beta: how soft."""
    f = np.fft.rfft2(np.random.default_rng(seed).normal(size=(N, N)))
    fy, fx = np.fft.fftfreq(N)[:, None] * N * stretch[1], np.fft.rfftfreq(N)[None] * N * stretch[0]
    k = np.hypot(fx, fy); k[0, 0] = 1
    a = k ** (-beta / 2) * (k >= lo) * (k <= hi); a[0, 0] = 0
    x = np.fft.irfft2(f * a, s=(N, N))
    return ((x - x.mean()) / x.std()).astype(np.float32)

def cells(n, seed):
    p = np.random.default_rng(seed).random((n, 2))
    g = (np.stack(np.meshgrid(np.arange(N), np.arange(N)), -1) / N).reshape(-1, 2)
    d, i = cKDTree(p, boxsize=1.0).query(g, k=2)
    return d.reshape(N, N, 2).astype(np.float32), i.reshape(N, N, 2)

def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def lines(n, length, seed):
    r = np.random.default_rng(seed); im = np.zeros((N, N), np.float32)
    for _ in range(n):
        p = r.random(2) * N; a = r.normal(0, .5) + (np.pi / 2 if r.random() < .3 else 0); q = p + (r.random() * length + 10) * np.array([np.cos(a), np.sin(a)])
        for ox in (-N, 0, N):
            for oy in (-N, 0, N): cv2.line(im, (int(p[0] + ox), int(p[1] + oy)), (int(q[0] + ox), int(q[1] + oy)), float(r.random() * .7 + .3), 1, cv2.LINE_AA)
    return im

def soft(x, s): return cv2.GaussianBlur(np.pad(x, 24, mode="wrap"), (0, 0), s)[24:-24, 24:-24]

fine, mid, big = noise(1.2, 14, 256, 1), noise(2.2, 3, 128, 2), noise(3, 1, 14, 3)
patch, run = noise(2, 2, 200, 4), noise(2, 2, 200, 5, (1, .12))
grain = noise(1.6, 2, 256, 9, (.06, 1))
scratch = lines(130, 130, 1)
d1, i1 = cells(620, 11); d2, i2 = cells(110, 12); d3, _ = cells(34, 13); d4, _ = cells(1500, 14)
pick = lambda i, n, share, seed: np.random.default_rng(seed).random(n)[i[..., 0]] < share
pebble = np.where(pick(i1, 620, .35, 1), np.sqrt(np.clip(1 - d1[..., 0] / .02, 0, 1)), 0)
stone = np.where(pick(i2, 110, .3, 2), np.sqrt(np.clip(1 - d2[..., 0] / .038, 0, 1)), 0)
crack = 1 - step(d3[..., 1] - d3[..., 0] + .007 * mid, 0, .016)
pore = step(d4[..., 1] - d4[..., 0], 0, .012)
y = np.arange(N)[:, None] / N * np.ones((1, N)); x = y.T
row = np.floor(y * 8).astype(int) % 8; edge = np.abs(y * 8 - np.round(y * 8)); gap = 1 - step(edge, .02, .06); board = np.random.default_rng(3).normal(0, 1, 8)[row]
weave = (np.sin(x * 2 * np.pi * 64) * np.sin(y * 2 * np.pi * 64)).astype(np.float32)
layers = np.sin((y * 7 + .12 * big + .03 * mid) * 2 * np.pi).astype(np.float32)
chips = .7 * patch + .7 * big + .3 * fine
flat = np.zeros((N, N), np.float32)

# shade (0 = average), chips, dirt, height, height strength, roughness (0 = average)
S = {
    "paint": (.10 * big + .05 * mid - .25 * scratch, chips, run + .5 * big, .9 * big + .04 * fine - .3 * scratch, 1.5, .12 * mid),
    "metal": (.16 * noise(1.4, 4, 256, 6, (.05, 1)) + .05 * mid, chips, run, .4 * big + .1 * fine - .3 * scratch, 1.2, .2 * noise(1.4, 4, 256, 6, (.05, 1))),
    "wood": (.22 * board + .30 * grain - 1.6 * gap, fine + grain, mid + board * .5, .3 * grain - 3 * soft(gap, 1.0) + .3 * board, 1.7, .2 * grain),
    "plaster": (.13 * mid + .1 * fine - .3 * crack, chips + 1.2 * crack, run + .5 * big, .7 * mid + .35 * fine - 1.2 * crack, 1.2, .1 * mid),
    "rock": (.35 * layers + .28 * mid + .15 * fine - 1.1 * crack, chips, mid, 1.5 * layers + 1.5 * mid + .25 * fine - 2.2 * crack, 1.3, .1 * mid),
    "ground": (.30 * step(big + .4 * mid, -1, 1) - .15 + .2 * mid + .12 * fine - .3 * (pebble > 0) - .25 * (stone > 0), chips, mid, .8 * mid + .15 * fine + 2 * pebble + 4 * stone, 1.3, .1 * mid),
    "cloth": (.14 * weave + .12 * mid, chips, mid + big, weave + .3 * fine + .5 * mid, .8, .1 * mid),
    "leather": (.1 * mid - .3 * (1 - pore), chips, mid, 1.2 * pore + .4 * mid, .9, .25 * mid),
    "concrete": (.18 * mid + .14 * fine - .5 * crack, chips, run + big, .35 * mid + .4 * fine - 1.6 * crack, 1.0, .12 * mid),
    "smooth": (.03 * big, chips, run + .5 * big, .25 * big, .5, .1 * mid),
    "carpet": (.22 * fine + .12 * mid, chips, big + mid, 1.3 * fine, .9, .05 * mid),
}
facts, relief = [], []
for name, (shade, chip, dirt, height, strength, rough) in S.items():
    byte = lambda v: np.clip(v * 255, 0, 255).astype(np.uint8) * np.ones((N, N), np.uint8)
    facts.append(np.stack([byte(.5 + shade * .5), byte((chip + 3) / 6), byte((dirt + 3) / 6)], -1))
    h = np.asarray(height, np.float32) * np.ones((N, N), np.float32)
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength * .5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength * .5
    n = 1 / np.sqrt(dx * dx + dy * dy + 1)
    relief.append(np.stack([byte(.5 - dx * n * .5), byte(.5 - dy * n * .5), byte(.5 + rough)], -1))
for name, strip, q in (("facts", facts, 55), ("relief", relief, 62)):
    im = np.vstack(strip)[..., ::-1]
    cv2.imwrite(f"{OUT}surface-{name}.webp", im, [cv2.IMWRITE_WEBP_QUALITY, q])
print(list(S), "tiles of", N)
