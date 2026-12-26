// THE CUSTOMS DRONE — very small, with a very large stamp. Shows up when you land with something you shouldn't have.

import { Color3, MeshBuilder, TransformNode, type Scene, type Vector3 } from "../core/babylon";
import type { PBRMaterial } from "../core/babylonModels";
import { surface } from "../look/surface";

export class CustomsDrone {
  private root: TransformNode;
  private time = 0;

  constructor(scene: Scene) {
    this.root = new TransformNode("customs drone", scene);
    const paint = (name: string, color: string, glow = 0.12) => {
      const m = surface(`customs ${name}`, scene, { kind: "paint", scale: 3 });
      m.albedoColor = Color3.FromHexString(color);
      m.emissiveColor = m.albedoColor.toLinearSpace().scale(glow);
      return m;
    };
    const [blue, gold, dark, eye] = [paint("blue", "#2f5a9a"), paint("gold", "#e0b03a"), paint("dark", "#22262e"), paint("eye", "#ffe9a0", 1)];
    const add = (mesh: ReturnType<typeof MeshBuilder.CreateSphere>, mat: PBRMaterial, x: number, y: number, z: number) => {
      mesh.parent = this.root;
      mesh.position.set(x, y, z);
      mesh.material = mat;
      mesh.isPickable = false;
    };
    add(MeshBuilder.CreateSphere("body", { diameter: 0.34, segments: 12 }, scene), blue, 0, 0, 0);
    add(MeshBuilder.CreateSphere("eye", { diameter: 0.13, segments: 10 }, scene), eye, 0, 0.02, 0.14);
    add(MeshBuilder.CreateCylinder("cap", { diameterTop: 0.33, diameterBottom: 0.25, height: 0.09, tessellation: 18 }, scene), blue, 0, 0.2, 0);
    add(MeshBuilder.CreateCylinder("peak", { diameter: 0.28, height: 0.02, tessellation: 18 }, scene), dark, 0, 0.15, 0.07);
    add(MeshBuilder.CreateBox("badge", { width: 0.07, height: 0.07, depth: 0.02 }, scene), gold, 0, 0.2, 0.15);
    add(MeshBuilder.CreateBox("stamp", { width: 0.34, height: 0.1, depth: 0.34 }, scene), dark, 0.34, -0.2, 0.08);
    add(MeshBuilder.CreateCylinder("handle", { diameter: 0.09, height: 0.24, tessellation: 12 }, scene), gold, 0.34, -0.04, 0.08);
    for (const s of [-1, 1]) add(MeshBuilder.CreateCylinder("fan", { diameter: 0.26, height: 0.02, tessellation: 16 }, scene), gold, s * 0.24, 0.12, -0.05);
    this.root.setEnabled(false);
  }

  /** In front of the hero, at eye level, looking at him. */
  come(at: Vector3, yaw: number): void {
    this.root.setEnabled(true);
    this.root.position.set(at.x + Math.sin(yaw) * 1.7, at.y + 1.5, at.z + Math.cos(yaw) * 1.7);
    this.root.rotation.y = yaw + Math.PI;
  }

  leave(): void {
    this.root.setEnabled(false);
  }

  get at(): Vector3 {
    return this.root.position.clone();
  }

  update(dt: number): void {
    this.time += dt;
    this.root.rotation.z = Math.sin(this.time * 2.1) * 0.08;
  }
}
