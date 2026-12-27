// ─────────────────────────────────────────────────────────────────────────────
// THE DOG — Receipt. Follows you, sits when you stop, finds buried things, hates fights.
//
// How he follows: you leave a trail of crumbs, and he walks from crumb to crumb. He
// never needs to find a way around a wall, because you already did.
// He's built and moved by code: six parts that swing from sine waves.
// ─────────────────────────────────────────────────────────────────────────────

import { TransformNode, Vector3, type Mesh, type Scene, type ShadowGenerator } from "../core/babylon";
import { clamp, lerpAngle } from "../core/math";
import type { PBRMaterial } from "../core/babylonModels";
import { surface } from "../look/surface";
import { buildParts, type Shape } from "./parts";

/** Meters between crumbs, and how far behind you he likes to be. */
const CRUMB = 0.45;
const BEHIND = 1.7;
const TOO_FAR = 16;
/** He smells things this far away. */
export const SMELLS = 12;

type Side = "neutral" | "good" | "evil";
const COATS: Record<Side, { fur: string; light: string; dark: string; collar: string; eye: string }> = {
  neutral: { fur: "#b9793f", light: "#f0dfc0", dark: "#6b4226", collar: "#d94a3a", eye: "#1a1210" },
  good: { fur: "#e8b45a", light: "#fff4d8", dark: "#c98a3a", collar: "#5fd8ff", eye: "#2a6a9a" },
  evil: { fur: "#3a2a30", light: "#6a4a4e", dark: "#1c1418", collar: "#2a2a30", eye: "#ff2a1a" },
};

type Part = "body" | "head" | "earL" | "earR" | "tail" | "legFL" | "legFR" | "legBL" | "legBR";
/** Where each part turns. */
const PIVOTS: Record<Part, [number, number, number]> = {
  body: [0, 0.3, -0.16], head: [0, 0.5, 0.24], earL: [-0.075, 0.665, 0.29], earR: [0.075, 0.665, 0.29], tail: [0, 0.46, -0.3],
  legFL: [-0.085, 0.32, 0.19], legFR: [0.085, 0.32, 0.19], legBL: [-0.085, 0.32, -0.2], legBR: [0.085, 0.32, -0.2],
};

function shapes(side: Side, bow: boolean): Shape[] {
  const c = COATS[side];
  const leg = (bone: Part): Shape[] => {
    const [x, , z] = PIVOTS[bone];
    return [
      { bone, kind: "tube", size: [0.1, 0.25, 0.1], at: [x, 0.2, z], color: c.fur, taper: 0.7 },
      { bone, kind: "ball", size: [0.085, 0.07, 0.12], at: [x, 0.04, z + 0.018], color: c.light },
    ];
  };
  const ear = (bone: Part, s: number): Shape[] => [
    { bone, kind: "ball", size: [0.05, 0.19, 0.11], at: [s * 0.112, 0.6, 0.29], turn: [0, 0, s * 0.42], color: c.dark },
  ];
  return [
    { bone: "body", kind: "ball", size: [0.27, 0.27, 0.36], at: [0, 0.4, 0.12], color: c.fur },
    { bone: "body", kind: "ball", size: [0.24, 0.24, 0.42], at: [0, 0.39, -0.13], color: c.fur },
    { bone: "body", kind: "ball", size: [0.19, 0.2, 0.24], at: [0, 0.37, 0.2], color: c.light },
    { bone: "body", kind: "ball", size: [0.2, 0.12, 0.26], at: [0, 0.475, -0.12], color: c.dark },
    { bone: "body", kind: "tube", size: [0.15, 0.2, 0.15], at: [0, 0.5, 0.24], turn: [0.5, 0, 0], color: c.fur, taper: 1.3 },
    { bone: "body", kind: "ring", size: [0.17, 0.035, 0.17], at: [0, 0.525, 0.25], turn: [0.5, 0, 0], color: c.collar },
    { bone: "body", kind: "box", size: [0.05, 0.065, 0.01], at: [0, 0.435, 0.335], turn: [-0.2, 0, 0], color: "#ffd166" }, // a price tag
    { bone: "head", kind: "ball", size: [0.2, 0.19, 0.21], at: [0, 0.63, 0.31], color: c.fur },
    { bone: "head", kind: "ball", size: [0.115, 0.1, 0.17], at: [0, 0.595, 0.42], color: c.light },
    { bone: "head", kind: "ball", size: [0.045, 0.036, 0.036], at: [0, 0.622, 0.5], color: "#15100f" },
    { bone: "head", kind: "box", size: [0.05, 0.008, 0.05], at: [0, 0.552, 0.45], color: "#e07a86" },
    { bone: "head", kind: "ball", size: [0.09, 0.09, 0.05], at: [0.055, 0.665, 0.375], color: c.dark }, // one patch
    ...[-1, 1].flatMap((s): Shape[] => [
      { bone: "head", kind: "ball", size: [0.036, 0.042, 0.026], at: [s * 0.053, 0.66, 0.4], color: c.eye },
      ...(side === "evil" ? [] : [{ bone: "head", kind: "ball", size: [0.012, 0.012, 0.01], at: [s * 0.053 + 0.008, 0.672, 0.412], color: "#ffffff" } as Shape]),
    ]),
    ...ear("earL", -1), ...ear("earR", 1),
    { bone: "tail", kind: "tube", size: [0.03, 0.26, 0.03], at: [0, 0.55, -0.38], turn: [-0.75, 0, 0], color: c.fur, taper: 2 },
    { bone: "tail", kind: "ball", size: [0.055, 0.07, 0.055], at: [0, 0.645, -0.468], color: c.light },
    ...(["legFL", "legFR", "legBL", "legBR"] as const).flatMap(leg),
    ...(side === "evil" ? [0, 1, 2, 3].map((i): Shape => ({ bone: "body", kind: "tube", size: [0.004, 0.12, 0.004], at: [0, 0.56, 0.1 - i * 0.12], turn: [-0.4, 0, 0], color: "#17110f", taper: 10 })) : []),
    ...(bow ? [-1, 1].map((s): Shape => ({ bone: "body", kind: "box", size: [0.085, 0.07, 0.03], at: [s * 0.055, 0.49, 0.345], turn: [-0.25, 0, s * 0.25], color: "#a3213f" })) : []),
  ];
}

export interface DogSees {
  feet: Vector3;
  fighting: boolean;
  /** Something buried nearby. */
  smell: Vector3 | null;
  /** Where he waits during a fight. */
  safe: Vector3;
}

export class Dog {
  readonly at = new Vector3();
  isSitting = false;
  /** He's sitting on something. */
  hasFound = false;
  private root: TransformNode;
  private nodes = {} as Record<Part, TransformNode>;
  private meshes: Mesh[] = [];
  /** What he's made of. */
  get parts(): readonly Mesh[] {
    return this.meshes;
  }
  private mat: PBRMaterial;
  private trail: Vector3[] = [];
  private yaw = 0;
  private stride = 0;
  private time = 0;
  private rest = 0;
  private sit = 0;
  private happy = 0;
  private look = "";
  private speed = 0;

  constructor(private readonly scene: Scene, private readonly shadows: ShadowGenerator) {
    this.root = new TransformNode("dog", scene);
    this.root.scaling.setAll(1.05);
    this.mat = surface("dog", scene, { scale: 2.2 });
    const parts = Object.keys(PIVOTS) as Part[];
    for (const p of parts) this.nodes[p] = new TransformNode(`dog ${p}`, scene);
    for (const p of parts) {
      const parent = p === "body" ? null : p.startsWith("ear") ? "head" : p === "head" || p === "tail" || p.startsWith("legF") ? "body" : null;
      const [x, y, z] = PIVOTS[p];
      const [px, py, pz] = parent ? PIVOTS[parent] : [0, 0, 0];
      this.nodes[p].parent = parent ? this.nodes[parent] : this.root;
      this.nodes[p].position.set(x - px, y - py, z - pz);
    }
    this.dress("neutral", false);
  }

  dress(side: Side, bow: boolean): void {
    const key = `${side} ${bow}`;
    if (key === this.look) return;
    this.look = key;
    for (const m of this.meshes) {
      this.shadows.removeShadowCaster(m);
      m.dispose();
    }
    this.meshes = buildParts(this.scene, shapes(side, bow), "carpet").map(({ bone, mesh }) => {
      const [x, y, z] = PIVOTS[bone as Part];
      mesh.parent = this.nodes[bone as Part];
      mesh.position.set(-x, -y, -z);
      mesh.material = this.mat;
      mesh.name = `dog ${bone}`;
      mesh.isPickable = false;
      mesh.metadata = { dark: true };
      mesh.receiveShadows = true;
      this.shadows.addShadowCaster(mesh);
      return mesh;
    });
  }

  /** Beside you, right now. After travel, or when he got lost. */
  come(feet: Vector3, yaw: number): void {
    this.at.set(feet.x + Math.cos(yaw) * 1.1 - Math.sin(yaw) * 0.5, feet.y, feet.z - Math.sin(yaw) * 1.1 - Math.cos(yaw) * 0.5);
    this.yaw = yaw;
    this.trail = [];
    this.rest = 0;
    this.place();
  }

  show(on: boolean): void {
    this.root.setEnabled(on);
  }

  /** Scratched behind the ears. */
  enjoy(): void {
    this.happy = 3;
  }

  readonly bubbleSpot = (): Vector3 => new Vector3(this.at.x, this.at.y + 1.05, this.at.z);

  update(dt: number, s: DogSees): void {
    if (dt <= 0) return;
    this.time += dt;
    this.happy = Math.max(0, this.happy - dt);
    const last = this.trail.at(-1);
    if (!last || Vector3.Distance(last, s.feet) > CRUMB) this.trail.push(s.feet.clone());
    if (this.trail.length > 90) this.trail.shift();

    if (flat(this.at, s.feet) > TOO_FAR + 4) this.come(s.feet, this.yaw); // lost: he's a fast dog
    if (this.trail.length === 0) this.trail.push(s.feet.clone());
    const goal = s.fighting ? s.safe : s.smell;
    let left: number;
    let to: Vector3;
    if (goal) {
      to = goal;
      left = flat(this.at, goal) - 0.15;
      this.trail = [s.feet.clone()];
    } else {
      while (this.trail.length > 1 && flat(this.at, this.trail[0]) < 0.35) this.trail.shift();
      to = this.trail[0];
      left = flat(this.at, to) + (this.trail.length - 1) * CRUMB - BEHIND;
      // Standing right next to you is fine too: no need to walk the whole trail.
      if (flat(this.at, s.feet) < BEHIND && Math.abs(this.at.y - s.feet.y) < 0.8) {
        left = 0;
        this.trail = [s.feet.clone()];
      }
    }
    const wanted = left > 0.1 ? clamp(left * 2.6, 0.9, 8.2) : 0;
    this.speed += (wanted - this.speed) * (1 - Math.exp(-9 * dt));
    if (wanted === 0 && this.speed < 0.25) this.speed = 0;
    if (this.speed > 0) {
      const step = Math.min(this.speed * dt, Math.max(0, flat(this.at, to)));
      const yaw = Math.atan2(to.x - this.at.x, to.z - this.at.z);
      if (step > 1e-4) {
        this.yaw = lerpAngle(this.yaw, yaw, 1 - Math.exp(-11 * dt));
        this.at.x += Math.sin(yaw) * step;
        this.at.z += Math.cos(yaw) * step;
        this.at.y += (to.y - this.at.y) * Math.min(1, dt * 9);
      }
      this.rest = 0;
    } else {
      this.rest += dt;
      const watch = Math.atan2(s.feet.x - this.at.x, s.feet.z - this.at.z);
      if (flat(this.at, s.feet) > 0.4) this.yaw = lerpAngle(this.yaw, watch, 1 - Math.exp(-3 * dt));
    }
    this.hasFound = !s.fighting && s.smell !== null && this.speed === 0;
    this.isSitting = this.speed === 0 && (this.rest > 1.6 || this.hasFound);
    this.sit += ((this.isSitting ? 1 : 0) - this.sit) * (1 - Math.exp(-7 * dt));
    this.stride += this.speed * dt * 5.4;
    this.pose(s.fighting);
    this.place();
  }

  private place(): void {
    this.root.position.copyFrom(this.at);
    this.root.rotation.y = this.yaw;
  }

  private pose(scared: boolean): void {
    const { nodes, time, sit } = this;
    const run = clamp(this.speed / 6, 0, 1);
    const swing = Math.min(1, this.speed / 1.5) * (0.45 + 0.4 * run);
    // A trot at first (opposite legs together), a gallop when he's in a hurry.
    const leg = (offset: number, gallop: number) => Math.sin(this.stride + offset * (1 - run) + gallop * run) * swing;
    nodes.legFL.rotation.x = leg(0, 0) + sit * 0.5;
    nodes.legFR.rotation.x = leg(Math.PI, 0.5) + sit * 0.5;
    nodes.legBL.rotation.x = leg(Math.PI, Math.PI) - sit * 1.25;
    nodes.legBR.rotation.x = leg(0, Math.PI + 0.5) - sit * 1.25;
    for (const l of [nodes.legBL, nodes.legBR]) l.position.y = 0.32 - sit * 0.2;
    // Sitting: the back goes down, the front stays up.
    nodes.body.rotation.x = -sit * 0.5 + Math.sin(this.stride * 2) * 0.05 * run;
    nodes.body.position.y = 0.3 - sit * 0.17 + Math.abs(Math.sin(this.stride)) * 0.035 * Math.min(1, this.speed) + Math.sin(time * 2.4) * 0.004;
    const pant = Math.sin(time * 9) * 0.02 * (1 - run);
    nodes.head.rotation.x = sit * 0.5 + pant + (scared ? 0.45 : 0) + (this.hasFound ? 0.55 + Math.max(0, Math.sin(time * 6)) * -0.35 : 0);
    nodes.head.rotation.z = this.happy > 0 ? Math.sin(time * 5) * 0.16 : Math.sin(time * 0.7) > 0.93 ? 0.3 : 0;
    const flap = Math.sin(this.stride * 2) * 0.35 * run + (this.happy > 0 ? Math.sin(time * 14) * 0.1 : 0);
    nodes.earL.rotation.z = -flap - (scared ? 0.5 : 0);
    nodes.earR.rotation.z = flap + (scared ? 0.5 : 0);
    const wag = this.happy > 0 || this.hasFound ? 1 : this.speed > 0 ? 0.5 : 0.35;
    nodes.tail.rotation.y = scared ? 0 : Math.sin(time * (8 + wag * 9)) * 0.75 * wag;
    nodes.tail.rotation.x = scared ? -1.3 : sit * 0.4;
  }
}

const flat = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
