// ─────────────────────────────────────────────────────────────────────────────
// INTERN VIEW — Delegation's two helpers (issue #57), made of light. Only looks.
//
// They ARE the hero: the same shapes on the same bones, drawn again somewhere else in
// another material. So they always wear what he wears, hold what he holds and move
// exactly when he does, and there's no second set of animations to keep in step.
// ─────────────────────────────────────────────────────────────────────────────

import type { Intern } from "../combat/interns";
import { DELEGATION, INTERN_TITLES } from "../config/internData";
import { Color3, Matrix, Mesh, MeshBuilder, Quaternion, StandardMaterial, Vector3, type Scene, type TransformNode } from "../core/babylon";
import { PBRMaterial, type Material } from "../core/babylonModels";
import { lerpAngle } from "../core/math";
import { PaintedTexture } from "../look/painted";
import { ground } from "../real/body";

const LIGHT = 0.8;
/** Seconds: how fast they appear, and how long they flicker before they go. */
const APPEAR = 0.18;
const FLICKER = 0.9;
const UP = Vector3.Up();
/** Glows and flashes only add light to what's behind them. Made solid, the glow around the sword would be a plank. */
const ADDS_LIGHT = 1;

interface Copy {
  of: Mesh;
  mesh: Mesh;
}

interface Body {
  copies: Copy[];
  ring: Mesh;
  tag: Mesh;
}

export class InternView {
  private bodies: Body[] = [];
  /** His clothes, in light: one for each material he wears. */
  private lights = new Map<Material | null, PBRMaterial>();
  private readonly ringMat: StandardMaterial;
  private readonly tags: { picture: PaintedTexture; mat: StandardMaterial }[];
  private shown: unknown = null;
  private isReady = false;
  private untilCheck = 0;

  /** @param hero what turns with him: everything that hangs on this gets copied */
  constructor(private readonly scene: Scene, private readonly hero: TransformNode) {
    const r = (this.ringMat = new StandardMaterial("internRing", scene));
    r.disableLighting = true;
    r.emissiveColor = new Color3(0.72, 0.45, 1);
    r.alpha = 0.8;
    this.tags = [0, 1].map((i) => {
      const picture = new PaintedTexture(`intern tag ${i}`, { width: 512, height: 96 }, scene, true);
      picture.hasAlpha = true;
      const mat = new StandardMaterial(`intern tag ${i}`, scene);
      mat.disableLighting = true;
      mat.emissiveTexture = mat.opacityTexture = picture;
      return { picture, mat };
    });
  }

  /** Get the graphics card ready once, or the first call would stutter. */
  prepare(): void {
    if (this.isReady) return;
    this.isReady = true;
    const body = this.build(0);
    const meshes = [...body.copies.map((c) => c.mesh), body.ring, body.tag];
    for (const m of meshes) m.setEnabled(false);
    void Promise.all(meshes.map((m) => m.material?.forceCompilationAsync(m).catch(() => {}))).then(() => {
      this.throwAway(body);
      if (this.bodies.length === 0) this.clear();
    });
  }

  /** Every drawn frame, after the hero has his pose. */
  update(interns: { readonly crew: readonly Intern<unknown>[]; readonly secondsLeft: number }, alpha: number, dt: number, isVisible: boolean): void {
    const { crew, secondsLeft } = interns;
    if (this.shown !== crew) {
      this.clear();
      this.shown = crew;
      if (crew.length > 0) this.title();
    }
    if (crew.length === 0) return;
    // New clothes, another blaster, a scar: copy him again.
    this.untilCheck -= dt;
    if (this.bodies.length === 0 || this.untilCheck <= 0 || this.bodies[0].copies.some((c) => c.of.isDisposed())) {
      this.untilCheck = 0.2;
      const now = this.parts();
      if (this.bodies.length === 0 || now.length !== this.bodies[0].copies.length || now.some((m, i) => m !== this.bodies[0].copies[i].of)) {
        this.clear();
        this.bodies = crew.map((_, i) => this.build(i));
      }
    }
    const age = DELEGATION.seconds - secondsLeft;
    const blink = secondsLeft < FLICKER ? 0.55 + 0.45 * Math.sin(secondsLeft * 38) : 1;
    for (const m of this.lights.values()) m.alpha = LIGHT * Math.min(1, 0.15 + age / APPEAR) * blink;

    this.hero.computeWorldMatrix(true);
    const fromHero = Matrix.Invert(this.hero.getWorldMatrix());
    const camera = this.scene.activeCamera;
    crew.forEach((intern, n) => {
      const feet = Vector3.Lerp(intern.prevFeet, intern.feet, alpha);
      const turn = Quaternion.RotationAxis(UP, lerpAngle(intern.prevYaw, intern.yaw, alpha));
      const place = fromHero.multiply(Matrix.Compose(Vector3.One(), turn, feet));
      const { copies, ring, tag } = this.bodies[n];
      const near = camera ? Vector3.Distance(camera.globalPosition, feet.add(new Vector3(0, 1.2, 0))) : 9;
      const seen = Math.max(0.12, Math.min(1, (near - 1) / 1.3)); // right in front of the camera they're nearly gone
      for (const { of, mesh } of copies) {
        mesh.setEnabled(isVisible && of.isEnabled() && of.isVisible);
        if (!mesh.isEnabled()) continue;
        mesh.visibility = seen;
        of.computeWorldMatrix(true).multiply(place).decompose(mesh.scaling, mesh.rotationQuaternion as Quaternion, mesh.position);
      }
      ring.setEnabled(isVisible);
      tag.setEnabled(isVisible);
      ring.position.copyFrom(feet).addInPlaceFromFloats(0, 0.05 + (Math.abs(feet.y) < 0.07 ? ground.height(feet.x, feet.z) : 0), 0);
      tag.position.copyFrom(feet).addInPlaceFromFloats(0, 2.12, 0);
      if (camera) tag.scaling.setAll(Math.max(0.7, Math.min(2, Vector3.Distance(camera.globalPosition, feet) * 0.16)));
    });
  }

  private clear(): void {
    for (const b of this.bodies) this.throwAway(b);
    this.bodies = [];
    for (const m of this.lights.values()) m.dispose(); // not the pictures: those are the hero's
    this.lights.clear();
  }

  private throwAway({ copies, ring, tag }: Body): void {
    for (const { mesh } of copies) {
      mesh.skeleton = null; // it's the hero's
      mesh.morphTargetManager = null;
      mesh.dispose(true, false);
    }
    ring.dispose();
    tag.dispose();
  }

  private parts(): Mesh[] {
    return this.hero.getChildMeshes(false).filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0 && m.material?.alphaMode !== ADDS_LIGHT);
  }

  /** The same material, but violet and see-through. */
  private lightOf(from: Material | null): PBRMaterial {
    const had = this.lights.get(from);
    if (had) return had;
    const m = new PBRMaterial(`intern ${from?.name ?? ""}`, this.scene);
    this.lights.set(from, m);
    const worn = from instanceof PBRMaterial ? from.albedoTexture : from instanceof StandardMaterial ? from.diffuseTexture : null;
    m.albedoTexture = worn;
    if (from instanceof PBRMaterial) m.bumpTexture = from.bumpTexture;
    // What's light on him is light on them. But even black shines a little, or an evil hero's interns would be brown glass.
    const own = from instanceof PBRMaterial ? from.albedoColor : from instanceof StandardMaterial ? from.diffuseColor : Color3.White();
    const shade = (c: number) => 0.12 + 0.88 * Math.min(1, c);
    m.albedoColor = new Color3(0.5 * shade(own.r), 0.3 * shade(own.g), 0.95 * shade(own.b));
    m.emissiveColor = new Color3(0.2, 0.08, 0.46);
    m.metallic = 0;
    m.roughness = 0.35;
    m.alpha = LIGHT;
    m.backFaceCulling = false;
    m.needDepthPrePass = true; // or you'd see his back through his chest
    return m;
  }

  private build(n: number): Body {
    const copies = this.parts().map((of) => {
      const mesh = of.clone(`intern ${of.name}`, null, true);
      mesh.parent = null;
      mesh.rotationQuaternion = new Quaternion();
      mesh.material = this.lightOf(of.material);
      mesh.isPickable = false;
      mesh.receiveShadows = false;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.metadata = { dark: true };
      return { of, mesh };
    });
    const ring = MeshBuilder.CreateTorus("intern ring", { diameter: 1.15, thickness: 0.035, tessellation: 40 }, this.scene);
    ring.material = this.ringMat;
    const tag = MeshBuilder.CreatePlane("intern tag", { width: 0.85, height: 0.16 }, this.scene);
    tag.material = this.tags[n].mat;
    tag.billboardMode = Mesh.BILLBOARDMODE_ALL;
    for (const m of [ring, tag]) {
      m.isPickable = false;
      m.metadata = { dark: true };
    }
    return { copies, ring, tag };
  }

  /** Two different job titles. */
  private title(): void {
    const first = Math.floor(Math.random() * INTERN_TITLES.length);
    const second = (first + 1 + Math.floor(Math.random() * (INTERN_TITLES.length - 1))) % INTERN_TITLES.length;
    [first, second].forEach((which, i) => {
      const { picture } = this.tags[i];
      const c = picture.getContext() as CanvasRenderingContext2D;
      c.clearRect(0, 0, 512, 96);
      c.fillStyle = "#6d3fd6";
      c.beginPath();
      c.roundRect(2, 2, 508, 92, 22);
      c.fill();
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.textBaseline = "middle";
      let size = 54;
      do c.font = `800 ${size}px Inter, system-ui, sans-serif`;
      while (c.measureText(INTERN_TITLES[which]).width > 460 && (size -= 3) > 20);
      c.fillText(INTERN_TITLES[which], 256, 52);
      picture.update();
    });
  }
}
