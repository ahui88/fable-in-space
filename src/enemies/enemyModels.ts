// ENEMY MODELS — loads the robots made in Blender (scripts/build-enemies.py) and hands out copies.
//
// All copies of a robot share one set of shapes on the graphics card. A copy is only a new
// set of positions, so a full wave costs little.

import enemiesUrl from "../assets/models/enemies.glb?url";
import { Mesh, TransformNode, type Scene } from "../core/babylon";
import { ImportMeshAsync, VertexBuffer } from "../core/babylonModels";
import type { EnemyKind } from "../config/combatData";
import { urlOrBytes } from "../core/dataUrl";

export interface RobotCopy {
  root: TransformNode;
  /** Moving parts by name: body, head, arm_l... */
  parts: Map<string, TransformNode>;
}

export class EnemyModels {
  private constructor(private readonly scene: Scene, private readonly holder: TransformNode, private readonly robots: Map<string, TransformNode[]>) {}

  static async load(scene: Scene): Promise<EnemyModels> {
    const loaded = await ImportMeshAsync(urlOrBytes(enemiesUrl), scene, { pluginExtension: ".glb" });
    const holder = loaded.meshes[0];
    const robots = new Map<string, TransformNode[]>();
    // Parents come before their children, so a copy can always find its parent.
    for (const n of holder.getDescendants(false).filter((x): x is TransformNode => x instanceof TransformNode)) {
      const kind = n.name.split(".")[0];
      robots.set(kind, [...(robots.get(kind) ?? []), n]);
      if (n instanceof Mesh && !n.getVerticesData(VertexBuffer.ColorKind)) throw new Error(`${n.name} has no colors`);
    }
    holder.setEnabled(false);
    return new EnemyModels(scene, holder, robots);
  }

  has(kind: EnemyKind): boolean {
    return this.robots.has(kind);
  }

  copy(kind: EnemyKind): RobotCopy {
    const root = new TransformNode(`${kind}Model`, this.scene);
    // glTF files count one axis the other way around. The loader's holder corrects that; so do we.
    root.rotationQuaternion = this.holder.rotationQuaternion?.clone() ?? null;
    root.scaling.copyFrom(this.holder.scaling);
    const parts = new Map<string, TransformNode>();
    for (const source of this.robots.get(kind) ?? []) {
      const name = source.name.split(".")[1];
      const part = source instanceof Mesh ? source.clone(name, null, true) : new TransformNode(name, this.scene);
      const parent = source.parent?.name.split(".")[1];
      part.parent = (parent && parts.get(parent)) || root;
      part.position.copyFrom(source.position);
      part.rotationQuaternion = null; // we turn parts by plain angles
      part.rotation.setAll(0);
      part.setEnabled(true);
      parts.set(name, part);
    }
    return { root, parts };
  }
}
