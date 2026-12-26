// ─────────────────────────────────────────────────────────────────────────────
// SHIP FURNITURE — everything that stands, hangs or lies around on the Second Notice.
//
// Each piece is built with its back at z = 0, facing -z (toward someone looking along +z).
// Put it against a wall with kit.at(x, y, z, yaw, () => galley(kit)).
// ─────────────────────────────────────────────────────────────────────────────

import { MeshBuilder } from "../core/babylon";
import type { Kind } from "../look/surface";
import { C, NOTE, SCREEN, WARN, type ShipKit, type V3 } from "./shipKit";

const PI = Math.PI;

export function rug(k: ShipKit, x: number, z: number, r: number, color: string, ring = C.mustard) {
  k.turn(
    [
      [0, 0.03],
      [r * 0.72, 0.03],
    ],
    [x, 0, z],
    color,
    { kind: "carpet" },
  );
  k.turn(
    [
      [r * 0.72, 0.031],
      [r * 0.82, 0.031],
    ],
    [x, 0, z],
    ring,
    { kind: "carpet" },
  );
  k.turn(
    [
      [r * 0.82, 0.03],
      [r, 0.03],
      [r + 0.02, 0],
    ],
    [x, 0, z],
    color,
    { kind: "carpet" },
  );
}
export function runner(k: ShipKit, x: number, z0: number, z1: number, w: number, color = C.red) {
  k.box([w, 0.03, z1 - z0], [x, 0.015, (z0 + z1) / 2], color);
  for (const s of [-1, 1]) k.box([0.09, 0.035, z1 - z0], [x + s * (w / 2 - 0.12), 0.017, (z0 + z1) / 2], C.mustard);
}
export function pendant(k: ShipKit, x: number, y: number, z: number, top: number, color = C.orange, s = 1) {
  k.hose(
    [
      [x, y + 0.2, z],
      [x, top, z],
    ],
    0.012,
    C.dark,
    "metal",
    5,
  );
  k.turn(
    [
      [0.05, 0.22],
      [0.09, 0.2],
      [0.3, 0.02],
      [0.33, 0],
    ].map(([a, b]) => [a * s, b * s] as [number, number]),
    [x, y, z],
    color,
    { soft: true, kind: "paint" },
  );
  k.bulb(0.15 * s, [x, y + 0.04, z], "#ffe2ae");
}
/** Little warm bulbs on a drooping wire. */
export function bulbs(k: ShipKit, a: V3, b: V3, n: number, droop = 0.3) {
  const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * PI) * droop, a[2] + (b[2] - a[2]) * t];
  k.hose(
    Array.from({ length: 13 }, (_, i) => at(i / 12)),
    0.008,
    C.dark,
    "metal",
    4,
  );
  for (let i = 1; i < n; i++) {
    const p = at(i / n);
    k.bulb(0.075, [p[0], p[1] - 0.05, p[2]], "#ffab45");
  }
}
export function plant(k: ShipKit, x: number, y: number, z: number, s = 1, pot = C.orange) {
  k.at(x, y, z, 0, () => {
    k.turn(
      [
        [0, 0],
        [0.12 * s, 0],
        [0.17 * s, 0.26 * s],
        [0.19 * s, 0.26 * s],
        [0.19 * s, 0.31 * s],
        [0, 0.29 * s],
      ],
      [0, 0, 0],
      pot,
      { kind: "smooth", n: 16 },
    );
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        l = (0.32 + (i % 4) * 0.09) * s,
        o = 0.35 + (i % 3) * 0.3;
      const g: V3[][] = [];
      for (let t = 0; t <= 5; t++) {
        const u = t / 5,
          w = Math.sin(u * PI * 0.92 + 0.12) * 0.07 * s,
          out = Math.sin(u * o * 1.7) * l,
          up = 0.28 * s + l * u * (1.25 - o * 0.5) - u * u * o * 0.2 * s;
        g.push([
          [Math.sin(a) * out - Math.cos(a) * w, up, Math.cos(a) * out + Math.sin(a) * w],
          [Math.sin(a) * out, up + 0.012, Math.cos(a) * out],
          [Math.sin(a) * out + Math.cos(a) * w, up, Math.cos(a) * out - Math.sin(a) * w],
        ]);
      }
      k.sheet(g, i % 3 ? "#5c8a48" : "#7ba65a", "leather");
    }
  });
}
export function porthole(k: ShipKit, r = 0.42) {
  k.ring(2 * r + 0.1, 0.13, [0, 0, -0.08], C.brass, [PI / 2, 0, 0]);
  k.raw(MeshBuilder.CreateSphere("g", { diameterX: 2 * r, diameterY: 2 * r, diameterZ: 0.12, segments: 12 }, k.scene), [0, 0, -0.02], "#10182e", undefined, "smooth");
  const rn = [
    [-0.2, 0.1],
    [0.12, 0.22],
    [0.2, -0.1],
    [-0.05, -0.2],
    [-0.24, -0.12],
    [0.05, 0.04],
  ];
  for (const [x, y] of rn) k.light([0.014, 0.014, 0.01], [x * r * 2, y * r * 2, -0.09], "#dfe8ff");
  for (let i = 0; i < 6; i++) k.ball([0.05, 0.05, 0.05], [Math.sin((i * PI) / 3) * (r + 0.05), Math.cos((i * PI) / 3) * (r + 0.05), -0.15], C.trim);
}

// ── Furniture. Its back is at z = 0, and it faces -z. ──
export function galley(k: ShipKit, L = 4.6) {
  const n = Math.round(L / 0.76),
    w = L / n;
  k.r([L, 0.12, 0.6], [0, 0.06, -0.36], C.dark, 0.03);
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * w;
    if (i === n - 2) {
      k.r([w - 0.03, 0.78, 0.68], [x, 0.51, -0.36], C.light, 0.07, undefined, "smooth");
      k.r([w - 0.2, 0.4, 0.04], [x, 0.46, -0.71], C.dark, 0.05);
      k.light([w - 0.3, 0.2, 0.01], [x, 0.44, -0.735], "#ff8a3a");
      k.hose(
        [
          [x - 0.22, 0.75, -0.74],
          [x + 0.22, 0.75, -0.74],
        ],
        0.018,
        C.steel,
        "metal",
      );
      for (let q = 0; q < 4; q++)
        k.turn(
          [
            [0, 0.03],
            [0.035, 0.03],
            [0.04, 0],
          ],
          [x - 0.24 + q * 0.16, 0.84, -0.7],
          C.orange,
          { turn: [-PI / 2, 0, 0], n: 10 },
        );
    } else {
      k.r([w - 0.03, 0.78, 0.66], [x, 0.51, -0.35], C.teal, 0.06, undefined, "paint");
      k.r([w - 0.14, 0.62, 0.05], [x, 0.5, -0.69], "#4f938d", 0.05, undefined, "paint");
      k.hose(
        [
          [x + w / 2 - 0.16, 0.7, -0.74],
          [x + w / 2 - 0.16, 0.52, -0.74],
        ],
        0.016,
        C.brass,
        "metal",
      );
    }
  }
  k.r([L + 0.08, 0.07, 0.76], [0, 0.945, -0.38], C.woodL, 0.03, undefined, "wood");
  for (let i = 0; i < Math.round(L / 0.2); i++)
    for (let j = 0; j < 4; j++) k.box([0.19, 0.19, 0.03], [-L / 2 + 0.1 + i * 0.2, 1.08 + j * 0.2, -0.02], (i + j) % 5 === 0 ? C.orange : (i * 2 + j) % 7 === 0 ? C.teal : "#efe6d2");
  const sx = -L / 2 + (n - 1.5) * w;
  for (const [dx, dz] of [
    [-0.17, -0.25],
    [0.17, -0.25],
    [-0.17, -0.52],
    [0.17, -0.52],
  ])
    k.turn(
      [
        [0.1, 0.02],
        [0.12, 0],
      ],
      [sx + dx, 0.985, dz],
      C.dark,
      { n: 14 },
    );
  k.turn(
    [
      [0, 0],
      [0.2, 0],
      [0.22, 0.03],
      [0.22, 0.26],
      [0.235, 0.27],
    ],
    [sx - 0.14, 1.0, -0.4],
    C.rust,
    { kind: "smooth" },
  );
  k.turn(
    [
      [0, 0.23],
      [0.21, 0.23],
    ],
    [sx - 0.14, 1, -0.4],
    "#b8702f",
  );
  for (const s of [-1, 1]) k.ring(0.1, 0.02, [sx - 0.14 + s * 0.25, 1.19, -0.4], C.dark, [PI / 2, 0, 0]);
  k.hose(
    [
      [sx - 0.1, 1.2, -0.4],
      [sx + 0.05, 1.5, -0.33],
    ],
    0.014,
    C.wood,
    "wood",
  );
  k.turn(
    [
      [0, 0],
      [0.13, 0],
      [0.15, 0.08],
      [0.09, 0.17],
      [0.03, 0.19],
      [0, 0.2],
    ],
    [sx + 0.2, 1.0, -0.26],
    C.steel,
    { soft: true, kind: "metal" },
  );
  // hood
  k.turn(
    [
      [0.46, 0],
      [0.47, 0.08],
      [0.2, 0.42],
      [0.15, 0.5],
      [0.15, 1.5],
    ],
    [sx, 1.95, -0.3],
    C.orange,
    { kind: "paint" },
  );
  k.light([0.3, 0.02, 0.2], [sx, 1.96, -0.32], "#ffdca0");
  // sink
  const kx = -L / 2 + 1.3 * w;
  k.r([0.62, 0.05, 0.46], [kx, 0.985, -0.38], C.steel, 0.02, undefined, "metal");
  k.r([0.5, 0.02, 0.34], [kx, 1.012, -0.38], C.dark, 0.01);
  k.hose(
    [
      [kx, 0.98, -0.12],
      [kx, 1.3, -0.12],
      [kx, 1.36, -0.2],
      [kx, 1.3, -0.3],
    ],
    0.02,
    C.brass,
    "metal",
  );
  // shelf with jars
  const sl = L - 1.5 * w - 0.75,
    sc = -L / 2 + sl / 2 + 0.05;
  for (const y of [1.9, 2.24]) {
    k.r([sl, 0.05, 0.3], [sc, y, -0.17], C.woodL, 0.02, undefined, "wood");
    for (let i = 0; i < sl / 0.24 - 1; i++) {
      const q = (i * 7 + Math.round(y * 5)) % 5,
        c = [C.light, C.mustard, C.rust, C.teal, C.green][q],
        h = 0.17 + (q % 3) * 0.05;
      k.turn(
        [
          [0, 0],
          [0.075, 0],
          [0.08, 0.02],
          [0.08, h - 0.05],
          [0.055, h - 0.01],
          [0.055, h + 0.02],
          [0, h + 0.02],
        ],
        [sc - sl / 2 + 0.16 + i * 0.24, y + 0.025, -0.17],
        c,
        { kind: "smooth", n: 12 },
      );
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = sc - 0.7 + i * 0.3,
      r = 0.1 + (i % 3) * 0.025;
    k.hose(
      [
        [x, 1.95, -0.3],
        [x, 1.76, -0.3],
      ],
      0.011,
      C.dark,
      "metal",
      5,
    );
    k.turn(
      [
        [0, 0.05],
        [r, 0.05],
        [r + 0.015, 0],
      ],
      [x, 1.76 - r, -0.28],
      i % 2 ? "#b9773c" : C.steel,
      { turn: [-PI / 2, 0, 0], kind: "metal", n: 18 },
    );
  }
  k.turn(
    [
      [0, 0.01],
      [0.14, 0.03],
      [0.2, 0.1],
    ],
    [kx + 0.85, 0.98, -0.38],
    C.light,
    { soft: true, kind: "smooth" },
  );
  for (const [a, b, c] of [
    [-0.06, 0, C.orange],
    [0.07, 0.03, "#9ac25a"],
    [0, -0.08, C.red],
  ] as const)
    k.ball([0.13, 0.13, 0.13], [kx + 0.85 + a, 1.08, -0.38 + b], c);
  k.r([0.42, 0.04, 0.26], [kx + 1.45, 1.0, -0.4], C.wood, 0.02, undefined, "wood");
  k.r([0.22, 0.1, 0.12], [kx + 1.42, 1.07, -0.4], "#c98d4a", 0.05);
  // fridge
  k.at(-L / 2 - 0.52, 0, 0, 0, () => {
    k.r([0.86, 1.85, 0.74], [0, 0.98, -0.4], C.mustard, 0.16, undefined, "smooth");
    k.r([0.8, 0.5, 0.05], [0, 1.58, -0.77], "#d6a94c", 0.1, undefined, "smooth");
    k.r([0.8, 1.12, 0.05], [0, 0.72, -0.77], "#d6a94c", 0.1, undefined, "smooth");
    for (const [y, h] of [
      [1.55, 0.26],
      [1.02, 0.36],
    ])
      k.hose(
        [
          [0.3, y + h / 2, -0.8],
          [0.3, y + h / 2, -0.86],
          [0.3, y - h / 2, -0.86],
          [0.3, y - h / 2, -0.8],
        ],
        0.018,
        C.steel,
        "metal",
      );
    k.sign("NOT YOURS", 0.3, 0.12, [-0.12, 1.65, -0.86], NOTE, [0, 0, 0.1]);
    k.sign("STILL NOT", 0.26, 0.12, [-0.16, 0.95, -0.86], NOTE, [0, 0, -0.08]);
  });
  k.sign("NAN'S", 0.9, 0.24, [sc, 2.66, -0.1], { ink: "#ffb870", paper: "#1a1210" });
  k.lamp([sx, 1.75, -0.75], "#ffb262", 1.5, 7);
}
/** A curved bench around a table. */
export function booth(k: ShipKit, R = 1.35, cloth = C.rust, span = 1.75) {
  k.at(0, 0, -R - 0.05, 0, () => {
    const N = 6;
    for (let i = 0; i < N; i++) {
      const a0 = -span / 1 + (i * 2 * span) / N + 0.012,
        a1 = a0 + (2 * span) / N - 0.024;
      const o = { a0, a1, n: 7, soft: true, kind: "leather" as Kind };
      k.turn(
        [
          [R - 0.62, 0.3],
          [R - 0.63, 0.44],
          [R - 0.58, 0.5],
          [R - 0.3, 0.53],
          [R - 0.12, 0.5],
        ],
        [0, 0, 0],
        cloth,
        o,
      );
      k.turn(
        [
          [R - 0.16, 0.48],
          [R - 0.2, 0.62],
          [R - 0.15, 0.95],
          [R - 0.07, 1.03],
          [R + 0.02, 0.98],
          [R + 0.04, 0.4],
        ],
        [0, 0, 0],
        cloth,
        o,
      );
    }
    k.turn(
      [
        [R - 0.55, 0],
        [R - 0.55, 0.32],
        [R - 0.62, 0.32],
      ],
      [0, 0, 0],
      C.trim,
      { a0: -span, a1: span },
    );
    k.turn(
      [
        [R - 0.05, 0.42],
        [R + 0.05, 0.42],
        [R + 0.05, 0],
      ],
      [0, 0, 0],
      C.trim,
      { a0: -span, a1: span },
    );
    for (const s of [-1, 1])
      k.at(Math.sin(s * span) * (R - 0.3), 0, Math.cos(s * span) * (R - 0.3), s * span, () => k.r([0.07, 0.62, 0.66], [0, 0.31, 0], C.woodL, 0.03, [0, (PI / 2) * 0, 0], "wood"));
    k.turn(
      [
        [0, 0],
        [0.3, 0],
        [0.28, 0.04],
        [0.06, 0.08],
        [0.05, 0.7],
        [0.2, 0.72],
      ],
      [0, 0, -0.1],
      C.steel,
      { kind: "metal" },
    );
    k.turn(
      [
        [0, 0.72],
        [0.56, 0.72],
        [0.58, 0.745],
        [0.56, 0.77],
        [0, 0.77],
      ],
      [0, 0, -0.1],
      C.woodL,
      { kind: "wood", n: 32 },
    );
    k.ring(1.15, 0.03, [0, 0.745, -0.1], C.brass);
    for (const [x, z, c] of [
      [-0.28, 0.1, C.orange],
      [0.3, -0.05, C.teal],
    ] as const) {
      k.turn(
        [
          [0, 0],
          [0.05, 0],
          [0.055, 0.11],
          [0.045, 0.11],
          [0.04, 0.09],
          [0, 0.09],
        ],
        [x, 0.77, z - 0.1],
        c,
        { kind: "smooth", n: 14 },
      );
      k.ring(0.07, 0.015, [x + 0.06, 0.825, z - 0.1], c, [PI / 2, 0, 0]);
    }
    k.turn(
      [
        [0, 0.01],
        [0.1, 0.015],
        [0.15, 0.035],
      ],
      [0.02, 0.77, 0.1],
      C.light,
      { soft: true, kind: "smooth" },
    );
    for (let i = 0; i < 4; i++) k.box([0.07, 0.004, 0.1], [-0.05 + i * 0.06, 0.776 + i * 0.002, -0.35 + (i % 2) * 0.03], i % 2 ? C.red : "#f4ecd8", [0, i * 0.5, 0]);
    k.r([0.38, 0.36, 0.13], [-0.95, 0.72, 0.42], C.mustard, 0.06, [-0.3, -1.1, 0.1], "cloth");
    k.r([0.36, 0.34, 0.13], [0.6, 0.72, 0.82], C.teal, 0.06, [-0.3, 0.6, -0.15], "cloth");
  });
}
/** Two beds, set into the wall. */
export function bunks(k: ShipKit, a: string, b: string, L = 2.3) {
  const D = 1.15;
  k.r([L + 0.3, 0.3, D], [0, 0.15, -D / 2], C.teal, 0.05, undefined, "paint");
  for (const s of [-1, 1]) k.r([0.16, 2.75, D + 0.04], [s * (L / 2 + 0.08), 1.37, -D / 2], C.cream, 0.05);
  k.r([L + 0.3, 0.26, D + 0.02], [0, 2.66, -D / 2], C.cream, 0.05);
  k.r([L + 0.02, 0.14, D], [0, 1.45, -D / 2], C.cream, 0.04);
  for (const x of [-L / 4, L / 4]) {
    k.r([L / 2 - 0.12, 0.2, 0.04], [x, 0.16, -D - 0.01], "#4f938d", 0.04);
    k.hose(
      [
        [x - 0.12, 0.17, -D - 0.06],
        [x + 0.12, 0.17, -D - 0.06],
      ],
      0.014,
      C.brass,
      "metal",
    );
  }
  [
    [0.3, a],
    [1.52, b],
  ].forEach(([y, c], i) => {
    const Y = y as number;
    k.box([L, 0.04, D - 0.1], [0, Y + 1.09, -D / 2], C.light);
    k.box([L, 1.1, 0.05], [0, Y + 0.55, -0.06], "#7a6a58");
    k.r([L - 0.04, 0.2, D - 0.1], [0, Y + 0.1, -D / 2], "#e4dcc8", 0.08, undefined, "cloth");
    k.r([L * 0.62, 0.16, D - 0.06], [L * 0.17, Y + 0.2, -D / 2 - 0.02], c as string, 0.08, undefined, "cloth");
    k.r([0.16, 0.18, D - 0.05], [-L * 0.13, Y + 0.21, -D / 2 - 0.02], C.light, 0.08, undefined, "cloth");
    k.r([0.42, 0.17, 0.72], [-L / 2 + 0.3, Y + 0.27, -D / 2], "#f4ecd8", 0.08, [0, 0, 0.12], "cloth");
    k.light([0.16, 0.06, 0.04], [-L / 2 + 0.3, Y + 0.85, -0.1], "#ffcf86");
    k.r([0.5, 0.03, 0.16], [0.35, Y + 0.72, -0.14], C.woodL, 0.01, undefined, "wood");
    for (let q = 0; q < 6; q++)
      k.box([0.05, 0.16 + (q % 3) * 0.03, 0.12], [0.16 + q * 0.06, Y + 0.82 + (q % 3) * 0.015, -0.14], [C.rust, C.teal, C.mustard, C.plum, C.light, C.green][(q + i) % 6]);
    const g: V3[][] = [];
    for (let t = 0; t <= 24; t++) {
      const x = L / 2 - 0.02 - (t / 24) * 0.42,
        w = Math.sin(t * 1.3) * 0.045;
      g.push([
        [x, Y + 1.08, -D - 0.03 + w * 0.6],
        [x, Y + 0.5, -D - 0.03 + w],
        [x + 0.03, Y + 0.12, -D - 0.03 + w * 1.2],
      ]);
    }
    k.sheet(g, c as string, "cloth");
    k.hose(
      [
        [-L / 2, Y + 1.09, -D - 0.03],
        [L / 2, Y + 1.09, -D - 0.03],
      ],
      0.014,
      C.brass,
      "metal",
    );
  });
  for (const s of [-1, 1])
    k.hose(
      [
        [-L / 2 + 0.3 + s * 0.17, 0.3, -D - 0.1],
        [-L / 2 + 0.3 + s * 0.17, 2.0, -D - 0.1],
      ],
      0.02,
      C.brass,
      "metal",
    );
  for (let i = 0; i < 6; i++)
    k.hose(
      [
        [-L / 2 + 0.13, 0.5 + i * 0.26, -D - 0.1],
        [-L / 2 + 0.47, 0.5 + i * 0.26, -D - 0.1],
      ],
      0.016,
      C.brass,
      "metal",
    );
}
export function bench(k: ShipKit) {
  k.r([2.3, 0.09, 0.8], [0, 0.93, -0.4], C.wood, 0.03, undefined, "wood");
  for (const s of [-1, 1]) k.r([0.5, 0.88, 0.7], [s * 0.85, 0.44, -0.38], C.rust, 0.05);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      k.r([0.42, 0.24, 0.04], [s * 0.85, 0.2 + i * 0.27, -0.74], "#bb5a3f", 0.03);
      k.hose(
        [
          [s * 0.85 - 0.08, 0.2 + i * 0.27, -0.78],
          [s * 0.85 + 0.08, 0.2 + i * 0.27, -0.78],
        ],
        0.013,
        C.steel,
        "metal",
      );
    }
  k.box([2.3, 1.05, 0.05], [0, 1.6, -0.03], "#c4a878");
  for (let i = 0; i < 9; i++) {
    const x = -0.98 + i * 0.245,
      h = 0.24 + (i % 4) * 0.08;
    k.r([0.035, h, 0.03], [x, 1.86 - h / 2, -0.09], C.steel, 0.012, undefined, "metal");
    i % 2 ? k.r([0.13, 0.07, 0.05], [x, 1.88, -0.09], C.dark, 0.02) : k.ring(0.1, 0.028, [x, 1.9, -0.09], C.steel, [PI / 2, 0, 0]);
    k.r([0.05, 0.13, 0.045], [x, 1.86 - h - 0.02, -0.09], [C.orange, C.teal, C.red][i % 3], 0.02);
  }
  k.at(0.15, 1.2, -0.42, 0, () => {
    k.turn(
      [
        [0, -0.32],
        [0.09, -0.32],
        [0.17, -0.2],
        [0.2, 0],
        [0.2, 0.1],
        [0.15, 0.13],
        [0.15, 0.24],
        [0.22, 0.34],
      ],
      [0, 0, 0],
      C.steel,
      { turn: [0, 0.4, PI / 2], kind: "metal" },
    );
    k.ring(0.42, 0.03, [0, 0, 0], C.orange, [0, 0, PI / 2 + 0.01]);
  });
  k.light([0.05, 0.12, 0.12], [0.5, 1.2, -0.56], "#6fd8ff");
  k.r([0.24, 0.2, 0.3], [-0.75, 1.07, -0.5], C.teal, 0.04);
  k.hose(
    [
      [-0.95, 1.1, -0.68],
      [-0.55, 1.1, -0.68],
    ],
    0.014,
    C.steel,
    "metal",
  );
  k.hose(
    [
      [1.0, 0.98, -0.2],
      [0.95, 1.4, -0.25],
      [0.7, 1.62, -0.42],
    ],
    0.018,
    C.dark,
    "metal",
  );
  k.turn(
    [
      [0.04, 0.14],
      [0.12, 0],
    ],
    [0.68, 1.5, -0.44],
    C.mustard,
    { n: 16 },
  );
  k.light([0.1, 0.02, 0.1], [0.68, 1.5, -0.44], "#ffe2ae");
  k.turn(
    [
      [0, 0],
      [0.045, 0],
      [0.05, 0.1],
    ],
    [-0.3, 0.98, -0.62],
    C.light,
    { n: 12 },
  );
  k.sign("GARAGE", 0.9, 0.26, [0, 2.36, -0.05], WARN);
  k.lamp([0.3, 1.75, -0.9], "#ffd9a0", 0.7, 5);
}
export function crate(k: ShipKit, x: number, y: number, z: number, s: number, yaw: number, color: string, words?: string) {
  k.at(x, y, z, yaw, () => {
    k.r([s, s * 0.82, s], [0, s * 0.41, 0], color, 0.05);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.r([0.12, s * 0.84, 0.12], [a * (s / 2 - 0.045), s * 0.41, b * (s / 2 - 0.045)], C.dark, 0.03, undefined, "metal");
    k.r([s + 0.02, 0.07, s + 0.02], [0, s * 0.62, 0], C.steel, 0.02, undefined, "metal");
    for (const b of [-1, 1]) k.r([0.14, 0.12, 0.04], [0, s * 0.62, b * (s / 2 + 0.02)], C.dark, 0.02);
    if (words) k.sign(words, s * 0.6, s * 0.2, [0, s * 0.3, -s / 2 - 0.055], NOTE);
  });
}
export function barrel(k: ShipKit, x: number, z: number, color: string, y = 0) {
  k.turn(
    [
      [0, 0],
      [0.28, 0],
      [0.3, 0.03],
      [0.3, 0.27],
      [0.32, 0.29],
      [0.3, 0.31],
      [0.3, 0.57],
      [0.32, 0.59],
      [0.3, 0.61],
      [0.3, 0.87],
      [0.28, 0.9],
      [0.26, 0.87],
      [0, 0.87],
    ],
    [x, y, z],
    color,
    { kind: "paint" },
  );
}
export function cargo(k: ShipKit) {
  crate(k, -1.0, 0, -0.65, 1.1, 0.05, C.mustard, "FRAGILE-ISH");
  crate(k, 0.25, 0, -0.62, 1.0, -0.06, C.teal);
  crate(k, -0.45, 0.9, -0.6, 0.85, 0.2, C.rust, "SOUP");
  crate(k, 0.45, 0.83, -0.55, 0.55, -0.3, C.cream);
  barrel(k, 1.15, -0.45, C.orange);
  barrel(k, 1.35, -1.05, C.steel);
  // One strap. It's holding everything, emotionally.
  k.r([3.3, 0.09, 0.03], [0, 1.75, -0.06], C.brass, 0.01, undefined, "cloth");
  for (const x of [-1.6, 1.6]) k.ring(0.16, 0.03, [x, 1.75, -0.08], C.steel, [PI / 2, 0, 0]);
}
/** Where the dummy stands. He is an opponent of his own (enemies/enemyView.ts). */
export function trainingMat(k: ShipKit) {
  k.turn(
    [
      [0, 0.05],
      [1.35, 0.05],
      [1.42, 0],
    ],
    [0, 0, 0],
    "#3c4048",
    { kind: "leather", n: 40 },
  );
  k.turn(
    [
      [1.12, 0.054],
      [1.2, 0.054],
    ],
    [0, 0, 0],
    C.orange,
    { n: 40 },
  );
  k.turn(
    [
      [0.45, 0.054],
      [0.5, 0.054],
    ],
    [0, 0, 0],
    C.light,
    { n: 30 },
  );
}
export function mirror(k: ShipKit) {
  k.r([1.0, 2.0, 0.08], [0, 1.15, -0.06], C.brass, 0.05, undefined, "metal");
  k.r([0.84, 1.82, 0.05], [0, 1.15, -0.09], "#a9c4d4", 0.03, undefined, "smooth");
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.light([0.07, 0.07, 0.05], [s * 0.46, 0.5 + i * 0.36, -0.12], "#fff0c8");
}
export function bookcase(k: ShipKit, W = 1.7) {
  for (const s of [-1, 1]) k.r([0.05, 2.0, 0.34], [s * (W / 2), 1.05, -0.17], C.wood, 0.015, undefined, "wood");
  for (const y of [0.1, 0.55, 1.0, 1.5, 2.02]) k.r([W, 0.05, 0.34], [0, y, -0.17], C.woodL, 0.015, undefined, "wood");
  k.box([W, 1.95, 0.02], [0, 1.05, -0.01], "#6a4a30");
  k.turn(
    [
      [0, 0],
      [0.1, 0],
      [0.1, 0.03],
      [0.03, 0.06],
      [0.03, 0.12],
      [0.1, 0.2],
      [0.12, 0.34],
      [0.1, 0.34],
      [0.08, 0.2],
      [0, 0.16],
    ],
    [-0.5, 1.03, -0.17],
    C.brass,
    { kind: "metal" },
  );
  k.ball([0.24, 0.24, 0.24], [0, 1.15, -0.17], C.plum);
  k.ring(0.34, 0.02, [0, 1.15, -0.17], C.mustard, [0.3, 0, 0.3]);
  k.r([0.26, 0.3, 0.03], [0.5, 1.18, -0.14], C.light, 0.01, [0.15, 0, 0]);
  k.turn(
    [
      [0, 0],
      [0.11, 0],
      [0.12, 0.03],
      [0.05, 0.05],
      [0.09, 0.2],
      [0.02, 0.3],
    ],
    [0.45, 1.53, -0.17],
    C.orange,
    { soft: true },
  );
  plant(k, -0.45, 1.53, -0.17, 0.7, C.teal);
  for (let i = 0; i < 16; i++)
    k.r(
      [0.05 + (i % 3) * 0.012, 0.26 + (i % 4) * 0.03, 0.2],
      [-W / 2 + 0.12 + i * 0.09, 0.71 + (i % 4) * 0.015, -0.16],
      [C.rust, C.teal, C.mustard, C.plum, C.light, C.green, C.orange][(i * 3) % 7],
      0.01,
      [0, 0, i === 9 ? 0.2 : 0],
    );
  crate(k, -0.4, 0.125, -0.17, 0.3, 0, C.mustard);
  crate(k, 0.25, 0.125, -0.17, 0.32, 0.1, C.teal);
}
export function dogbed(k: ShipKit, x: number, z: number) {
  k.turn(
    [
      [0.36, 0.06],
      [0.42, 0.16],
      [0.52, 0.2],
      [0.6, 0.12],
      [0.58, 0],
    ],
    [x, 0, z],
    C.rust,
    { soft: true, kind: "cloth" },
  );
  k.turn(
    [
      [0, 0.12],
      [0.3, 0.12],
      [0.42, 0.08],
    ],
    [x, 0, z],
    C.light,
    { soft: true, kind: "cloth" },
  );
}
export function seat(k: ShipKit, x: number, y: number, z: number, yaw: number, cloth = C.rust) {
  k.at(x, y, z, yaw, () => {
    k.turn(
      [
        [0, 0],
        [0.32, 0],
        [0.3, 0.05],
        [0.07, 0.1],
        [0.07, 0.26],
      ],
      [0, 0, 0],
      C.steel,
      { kind: "metal" },
    );
    k.r([0.66, 0.2, 0.62], [0, 0.35, 0], cloth, 0.09, undefined, "leather");
    for (let i = 0; i < 4; i++) k.r([0.62 - i * 0.03, 0.21, 0.17], [0, 0.56 + i * 0.19, -0.29 - i * 0.035], cloth, 0.08, [-0.18, 0, 0], "leather");
    k.r([0.36, 0.2, 0.14], [0, 1.36, -0.44], C.light, 0.07, [-0.15, 0, 0], "leather");
    for (const s of [-1, 1]) {
      k.r([0.1, 0.07, 0.46], [s * 0.4, 0.64, 0], C.dark, 0.03);
      k.hose(
        [
          [s * 0.4, 0.62, -0.12],
          [s * 0.34, 0.32, -0.12],
        ],
        0.025,
        C.steel,
        "metal",
      );
    }
  });
}
/** The driver's end: curved desk, screens, two seats. Faces +z. */
export function cockpit(k: ShipKit, W: number, z: number, y: number, seats = [-0.95, 0.95]) {
  k.at(0, y, z, 0, () => {
    const R = W * 0.95,
      sp = 0.85;
    const o2 = { a0: -sp, a1: sp, n: 26 };
    k.at(0, 0, -R + 0.1, 0, () => {
      k.turn(
        [
          [R - 0.1, 0],
          [R - 0.06, 0.62],
          [R - 0.5, 0.76],
          [R - 0.52, 0.8],
        ],
        [0, 0, 0],
        C.teal,
        { ...o2, kind: "paint" },
      );
      k.turn(
        [
          [R - 0.52, 0.8],
          [R - 0.05, 0.96],
        ],
        [0, 0, 0],
        C.dark,
        { ...o2, kind: "leather" },
      );
      k.turn(
        [
          [R - 0.05, 0.96],
          [R - 0.02, 1.2],
          [R + 0.35, 1.22],
        ],
        [0, 0, 0],
        C.cream,
        { ...o2 },
      );
      k.turn(
        [
          [R - 0.53, 0.76],
          [R - 0.55, 0.79],
          [R - 0.52, 0.82],
        ],
        [0, 0, 0],
        C.orange,
        { ...o2 },
      );
      let s = 77;
      const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const cols = ["#ff5a4a", "#ffd166", "#6fe0a8", "#6fd8ff", "#ffe9c0"];
      for (const half of ["", "blink 0", "blink 1"])
        k.only(half, () => {
          for (let i = 0; i < 32; i++) {
            const a = -sp + 0.05 + rnd() * (2 * sp - 0.1),
              t = 0.1 + rnd() * 0.8;
            k.light([0.035 + (i % 4) * 0.012, 0.02, 0.035], [Math.sin(a) * (R - 0.52 + t * 0.47), 0.81 + t * 0.16, Math.cos(a) * (R - 0.52 + t * 0.47)], cols[i % 5], [-0.3, a, 0]);
          }
        });
      for (const [a, words, w] of [
        [-0.62, "FUEL\nLOW", 0.46],
        [-0.36, "DEBTS 9,000", 0.56],
        [0, "NEXT STOP\nOVERTIME", 0.7],
        [0.36, "SPEED: SOME", 0.56],
        [0.62, "CHECK\nENGINE", 0.46],
      ] as const)
        k.at(Math.sin(a) * (R - 0.1), 1.17, Math.cos(a) * (R - 0.1), a, () => {
          k.r([w + 0.1, 0.36, 0.12], [0, 0, 0.04], C.light, 0.05);
          k.sign(words, w, 0.27, [0, 0, -0.045], SCREEN, [0.12, 0, 0]);
        });
      for (let i = 0; i < 9; i++) {
        const a = -0.25 + i * 0.0625;
        k.hose(
          [
            [Math.sin(a) * (R - 0.4), 0.84, Math.cos(a) * (R - 0.4)],
            [Math.sin(a) * (R - 0.44), 0.92, Math.cos(a) * (R - 0.44)],
          ],
          0.01,
          C.steel,
          "metal",
          5,
        );
        k.ball([0.03, 0.03, 0.03], [Math.sin(a) * (R - 0.44), 0.93, Math.cos(a) * (R - 0.44)], C.orange);
      }
    });
    for (const x of seats) {
      seat(k, x, 0, -0.85, 0);
      k.hose(
        [
          [x, 0.75, -0.02],
          [x, 0.9, -0.3],
        ],
        0.03,
        C.dark,
        "metal",
      );
      k.ring(0.32, 0.035, [x, 0.92, -0.32], C.orange, [PI / 2 - 0.4, 0, 0]);
    }
    k.lamp([0, 1.5, -0.5], "#7fd8e8", 0.75, 6);
  });
}
export function mapTable(k: ShipKit, x: number, y: number, z: number) {
  k.at(x, y, z, 0, () => {
    k.turn(
      [
        [0, 0],
        [0.42, 0],
        [0.36, 0.08],
        [0.2, 0.2],
        [0.2, 0.6],
        [0.52, 0.76],
        [0.56, 0.8],
        [0.54, 0.86],
        [0.46, 0.86],
        [0.44, 0.82],
        [0, 0.82],
      ],
      [0, 0, 0],
      C.teal,
      { n: 32 },
    );
    k.light([0.6, 0.01, 0.6], [0, 0.83, 0], "#2f9fb8");
    k.moving("little stars", [0, 0, 0], () => {
      for (const [r, t] of [
        [0.5, 0.1],
        [0.8, -0.12],
      ])
        k.ring(r, 0.008, [0, 1.25, 0], "#9fdcff", [t, 0, t]);
      k.bulb(0.14, [0, 1.25, 0], "#ffd166");
      for (const [a, b, c, s, q] of [
        [0.25, 1.27, 0, 0.08, "#ff8a4a"],
        [-0.3, 1.3, 0.24, 0.07, "#d18cff"],
        [0.1, 1.2, -0.38, 0.06, "#6fe0a8"],
      ] as const)
        k.bulb(s, [a, b, c], q);
    });
    k.lamp([0, 1.35, 0], "#7fd8ff", 0.35, 4);
  });
}
export function door(k: ShipKit, z: number) {
  k.at(0, 0, z, 0, () => {
    k.box([2.9, 3.1, 0.05], [0, 1.35, -0.16], C.dark); // no stars around the edges
    for (const s of [-1, 1]) {
      k.r([1.02, 2.3, 0.12], [s * 0.52, 1.15, 0], C.steel, 0.04, undefined, "metal");
      k.r([0.6, 0.7, 0.05], [s * 0.52, 1.6, 0.06], C.mustard, 0.1);
      k.r([0.7, 0.5, 0.04], [s * 0.52, 0.6, 0.06], C.dark, 0.08);
    }
    k.ring(0.6, 0.05, [0, 1.12, 0.14], C.orange, [PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) k.r([0.56, 0.05, 0.04], [0, 1.12, 0.14], C.orange, 0.02, [0, 0, (i * PI) / 3]);
    for (const s of [-1, 1]) k.light([0.1, 0.3, 0.06], [s * 1.5, 1.6, 0.18], "#6fe0a8");
    k.sign("OUTSIDE\n(MIND THE GAP)", 1.5, 0.4, [0, 2.92, 0.3], WARN, [0, PI, 0]);
  });
}

export function poster(k: ShipKit, x: number, y: number, z: number, yaw: number, words: string, ink: string, paper: string, w = 0.8, h = 0.5) {
  k.sign(words, w, h, [x, y, z], { ink, paper }, [0, yaw, 0]);
}

/** A bench stops you in a curve: three boxes and a table. */
export function boothSolids(k: ShipKit, x: number, y: number, z: number, yaw: number, R: number) {
  k.at(x, y, z, yaw, () =>
    k.at(0, 0, -R - 0.05, 0, () => {
      k.low([1.7, 0.9, 0.5], [0, 0.45, R - 0.3]);
      for (const s of [-1, 1]) k.low([0.5, 0.9, 1.5], [s * (R - 0.32), 0.45, 0.35]);
      k.low([0.95, 0.8, 0.95], [0, 0.4, -0.1]);
    }),
  );
}
export function beanbag(k: ShipKit, x: number, z: number, color: string) {
  k.turn(
    [
      [0, 0],
      [0.38, 0.02],
      [0.47, 0.16],
      [0.42, 0.34],
      [0.24, 0.48],
      [0.08, 0.52],
      [0, 0.5],
    ],
    [x, 0, z],
    color,
    { soft: true, kind: "cloth", n: 20 },
  );
}
/** It points at the neighbors. */
export function telescope(k: ShipKit, x: number, z: number) {
  k.at(x, 0, z, 0.5, () => {
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * PI) / 3;
      k.hose(
        [
          [0, 1.05, 0],
          [Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36],
        ],
        0.022,
        C.wood,
        "wood",
        6,
      );
    }
    k.turn(
      [
        [0, -0.42],
        [0.05, -0.42],
        [0.05, -0.1],
        [0.07, -0.1],
        [0.07, 0.3],
        [0.09, 0.3],
        [0.09, 0.62],
        [0.075, 0.62],
        [0, 0.6],
      ],
      [0, 1.2, 0],
      C.brass,
      { turn: [1.15, 0, 0], kind: "metal", n: 16 },
    );
    k.ball([0.12, 0.12, 0.12], [0, 1.08, 0], C.dark);
  });
}
export function floorLamp(k: ShipKit, x: number, z: number) {
  k.turn(
    [
      [0, 0],
      [0.17, 0],
      [0.15, 0.04],
      [0.02, 0.07],
      [0.02, 1.5],
    ],
    [x, 0, z],
    C.brass,
    { kind: "metal", n: 16 },
  );
  k.turn(
    [
      [0.24, 1.42],
      [0.13, 1.78],
    ],
    [x, 0, z],
    C.light,
    { kind: "cloth" },
  );
  k.bulb(0.14, [x, 1.52, z], "#ffd59a");
}
export function wardrobe(k: ShipKit) {
  k.r([1.8, 0.1, 0.6], [0, 0.05, -0.34], C.wood, 0.03, undefined, "wood");
  k.r([1.8, 0.1, 0.6], [0, 1.9, -0.34], C.woodL, 0.03, undefined, "wood");
  for (const s of [-1, 1]) k.r([0.07, 1.85, 0.58], [s * 0.87, 0.97, -0.34], C.woodL, 0.02, undefined, "wood");
  k.box([1.74, 1.8, 0.03], [0, 0.97, -0.05], "#6a4a30");
  k.hose(
    [
      [-0.86, 1.72, -0.34],
      [0.86, 1.72, -0.34],
    ],
    0.018,
    C.brass,
    "metal",
  );
  [C.rust, C.light, C.teal, C.plum, C.mustard, C.dark, C.orange].forEach((c, i) => {
    const x = -0.66 + i * 0.22,
      h = 0.8 + (i % 3) * 0.16;
    k.r([0.1, h, 0.42], [x, 1.62 - h / 2, -0.34], c, 0.05, [0, (i % 2) * 0.12, 0], "cloth");
    k.hose(
      [
        [x, 1.62, -0.34],
        [x, 1.74, -0.34],
      ],
      0.007,
      C.steel,
      "metal",
      4,
    );
  });
  for (const x of [-0.5, -0.32, 0.3, 0.48]) k.r([0.13, 0.12, 0.3], [x, 0.16, -0.4], C.dark, 0.05, undefined, "leather");
  k.turn(
    [
      [0, 0],
      [0.2, 0],
      [0.2, 0.02],
      [0.11, 0.03],
      [0.1, 0.2],
      [0, 0.21],
    ],
    [0.4, 1.95, -0.34],
    C.dark,
    { kind: "cloth", n: 18 },
  );
  k.r([0.55, 0.24, 0.4], [-0.4, 2.07, -0.34], C.rust, 0.06, undefined, "leather");
}
/** It knows two songs, and both are about the same dog. */
export function jukebox(k: ShipKit) {
  k.r([0.95, 1.0, 0.6], [0, 0.5, -0.32], C.rust, 0.09, undefined, "smooth");
  k.turn(
    [
      [0, -0.3],
      [0.47, -0.3],
      [0.47, 0.3],
      [0, 0.3],
    ],
    [0, 1.0, -0.32],
    C.rust,
    { turn: [PI / 2, 0, 0], kind: "smooth", n: 28 },
  );
  k.ring(0.84, 0.06, [0, 1.0, -0.62], C.mustard, [PI / 2, 0, 0]);
  k.r([0.6, 0.32, 0.03], [0, 1.05, -0.63], "#ffe0a8", 0.02);
  for (let i = 0; i < 5; i++) k.light([0.5, 0.02, 0.01], [0, 0.94 + i * 0.055, -0.65], i % 2 ? "#ff8a4a" : "#6fe0d0");
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.light([0.06, 0.14, 0.03], [s * 0.4, 0.2 + i * 0.17, -0.63], i % 2 ? "#ffb13d" : "#ff6a8a");
  for (let i = 0; i < 6; i++) k.r([0.05, 0.42, 0.02], [-0.2 + i * 0.08, 0.36, -0.63], C.dark, 0.008);
  k.sign("BOTH SONGS", 0.5, 0.11, [0, 0.72, -0.66], WARN);
}
export function windowBars(k: ShipKit, z: number, w: number, y0: number, y1: number, xs: number[]) {
  for (const x of xs)
    k.hose(
      [
        [x * 1.04, y0, z],
        [x, y1, z],
      ],
      0.07,
      C.trim,
      "metal",
    );
  k.hose(
    [
      [-w / 2, y0 + 0.05, z],
      [w / 2, y0 + 0.05, z],
    ],
    0.05,
    C.orange,
    "metal",
  );
}
/** Of course there are dice. */
export function dice(k: ShipKit, x: number, y: number, z: number) {
  k.moving("dice", [x, y, z], () => {
    for (const [dx, dy] of [
      [-0.09, 0.44],
      [0.09, 0.57],
    ]) {
      k.hose(
        [
          [x + dx, y, z],
          [x + dx, y - dy, z],
        ],
        0.006,
        C.light,
        "cloth",
        4,
      );
      k.r([0.13, 0.13, 0.13], [x + dx, y - dy, z], "#d94a5a", 0.02, [0.4, dx * 9, 0.3]);
    }
  });
}
