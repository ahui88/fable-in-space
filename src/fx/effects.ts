// ─────────────────────────────────────────────────────────────────────────────
// EFFECTS (issue #10) — sparks, slash trails, blast rings. Only looks.
// Everything here runs per drawn frame and can't change the fight.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene } from "../core/babylon";
import { PaintedTexture } from "../look/painted";
import { realLook } from "../real/look";

interface Piece {
  mesh: Mesh;
  life: number;
  length: number;
  update: (piece: Piece, t: number, dt: number) => void;
}

/** Most sparks and trails alive at once; beyond this, new ones are skipped. */
const MAX_PIECES = 160;

export class Effects {
  private pieces: Piece[] = [];
  private materials = new Map<string, StandardMaterial>();

  constructor(private readonly scene: Scene) {}

  /** A burst of sparks: streaks along the way they fly. In the old look, glowing cubes. */
  burst(at: Vector3, color: Color3, count: number, speed: number, size = 1): void {
    const isReal = realLook.on;
    for (let i = 0; i < count; i++) {
      if (this.pieces.length >= MAX_PIECES) return;
      const mesh = MeshBuilder.CreateBox("spark", { size: (0.06 + Math.random() * 0.1) * size }, this.scene);
      mesh.position.copyFrom(at);
      mesh.material = this.glow(color, 1);
      const v = new Vector3(Math.random() - 0.5, Math.random() * 0.8 - 0.1, Math.random() - 0.5)
        .normalize()
        .scale(speed * (0.4 + Math.random() * 0.6));
      this.add(mesh, 0.3 + Math.random() * 0.25, (p, t, dt) => {
        v.y -= 9 * dt;
        p.mesh.position.addInPlace(v.scale(dt));
        if (isReal) {
          p.mesh.rotation.set(-Math.atan2(v.y, Math.hypot(v.x, v.z)), Math.atan2(v.x, v.z), 0);
          p.mesh.scaling.set(0.2 * (1 - t * 0.7), 0.2 * (1 - t * 0.7), (0.5 + v.length() * 0.32) * (1 - t));
          return;
        }
        p.mesh.rotation.addInPlaceFromFloats(dt * 9, dt * 7, 0);
        p.mesh.scaling.setAll(1 - t);
      });
    }
  }

  /** The glowing arc a blade leaves behind. */
  slash(feet: Vector3, facing: number, reach: number, arcDegrees: number, leftToRight: boolean, strong: boolean, color = strong ? new Color3(1, 0.8, 0.45) : new Color3(1, 0.5, 0.16)): void {
    const inner: Vector3[] = [];
    const outer: Vector3[] = [];
    const half = (arcDegrees * Math.PI) / 360;
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      const a = facing + (leftToRight ? -half + k * half * 2 : half - k * half * 2);
      const width = 0.15 + 0.85 * k; // thin where the swing began
      const dir = new Vector3(Math.sin(a), 0, Math.cos(a));
      outer.push(feet.add(dir.scale(reach)).addInPlaceFromFloats(0, 1.1, 0));
      inner.push(feet.add(dir.scale(reach - width * (strong ? 1 : 0.6))).addInPlaceFromFloats(0, 1.1, 0));
    }
    const mesh = MeshBuilder.CreateRibbon("slash", { pathArray: [inner, outer], sideOrientation: 2 }, this.scene);
    mesh.material = this.glow(color, 0.75);
    this.add(mesh, strong ? 0.24 : 0.16, (p, t) => (p.mesh.visibility = 1 - t));
  }

  /** A fast, fading bubble. */
  blast(at: Vector3, radius: number, color: Color3): void {
    if (realLook.on) return this.flare(at, radius, color);
    const mesh = MeshBuilder.CreateSphere("blast", { diameter: 2, segments: 16 }, this.scene);
    mesh.position.copyFrom(at);
    mesh.material = this.glow(color, 0.4);
    mesh.scaling.setAll(0.1);
    this.add(mesh, 0.35, (p, t) => {
      p.mesh.scaling.setAll(Math.max(0.1, radius * (1 - (1 - t) * (1 - t))));
      p.mesh.visibility = 1 - t;
    });
  }

  /** What a camera sees of a blast: light without an edge. */
  private flare(at: Vector3, radius: number, color: Color3): void {
    const key = `flare${color.toHexString()}`;
    let m = this.materials.get(key);
    if (!m) {
      const soft = new PaintedTexture("flare", 128, this.scene, true);
      const c = soft.getContext() as unknown as CanvasRenderingContext2D;
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [x, a] of [[0, 1], [0.12, 0.72], [0.35, 0.24], [0.65, 0.06], [1, 0]]) g.addColorStop(x, `rgba(255,255,255,${a})`);
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      soft.hasAlpha = true;
      soft.update();
      m = this.glow(color, 0.999);
      this.materials.set(key, (m = m.clone(key)));
      m.opacityTexture = soft;
      m.alphaMode = 1; // light adds up
      m.disableDepthWrite = true;
      m.fogEnabled = false;
    }
    const mesh = MeshBuilder.CreatePlane("blast", { size: 2 }, this.scene);
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.position.copyFrom(at);
    mesh.material = m;
    mesh.scaling.setAll(0.1);
    this.add(mesh, 0.4, (p, t) => {
      p.mesh.scaling.setAll(Math.max(0.1, radius * 1.5 * (1 - (1 - t) ** 3)));
      p.mesh.visibility = (1 - t) ** 1.5;
    });
  }

  update(dt: number): void {
    for (const p of this.pieces) {
      p.life += dt;
      const t = Math.min(1, p.life / p.length);
      p.update(p, t, dt);
      if (t >= 1) p.mesh.dispose();
    }
    this.pieces = this.pieces.filter((p) => p.life < p.length);
  }

  private add(mesh: Mesh, length: number, update: Piece["update"]): void {
    mesh.isPickable = false;
    this.pieces.push({ mesh, life: 0, length, update });
  }

  /** One shared material per color, however many sparks. */
  private glow(color: Color3, alpha: number): StandardMaterial {
    const key = `${color.toHexString()}${alpha}`;
    let m = this.materials.get(key);
    if (!m) {
      m = new StandardMaterial(`fx${key}`, this.scene);
      m.disableLighting = true;
      m.emissiveColor = color;
      m.alpha = alpha;
      m.backFaceCulling = false;
      this.materials.set(key, m);
    }
    return m;
  }
}
