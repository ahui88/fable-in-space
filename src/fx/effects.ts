// ─────────────────────────────────────────────────────────────────────────────
// EFFECTS (issue #10) — sparks, slash trails, blast rings. Only looks.
// Everything here runs per drawn frame and can't change the fight.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, MeshBuilder, StandardMaterial, Vector3, type Mesh, type Scene } from "../core/babylon";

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

  /** A burst of glowing cubes. */
  burst(at: Vector3, color: Color3, count: number, speed: number, size = 1): void {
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
    const mesh = MeshBuilder.CreateSphere("blast", { diameter: 2, segments: 16 }, this.scene);
    mesh.position.copyFrom(at);
    mesh.material = this.glow(color, 0.4);
    mesh.scaling.setAll(0.1);
    this.add(mesh, 0.35, (p, t) => {
      p.mesh.scaling.setAll(Math.max(0.1, radius * (1 - (1 - t) * (1 - t))));
      p.mesh.visibility = 1 - t;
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
