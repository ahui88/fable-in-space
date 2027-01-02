// FLOOR MIRROR — a second look at everything, from under a polished floor. Full graphics: people too, and sharper. Light: none.

import { Plane, type AbstractMesh, type Scene } from "../core/babylon";
import { MirrorTexture, type BaseTexture } from "../core/babylonModels";
import type { Graphics } from "../look/film";
import { cloudy } from "../look/skies";
import type { Shine } from "../world/built";

export class FloorMirror {
  private mirror: MirrorTexture | null = null;
  /** What the floor's material goes by. */
  readonly shine: Shine;

  /**
   * @param shows what it shows; only on full graphics also people and other moving things
   * @param onChange it's on (the picture) or off (null)
   */
  constructor(private readonly scene: Scene, private readonly name: string, private readonly shows: (m: AbstractMesh, isFull: boolean) => boolean, private readonly onChange: (t: BaseTexture | null) => void = () => {}) {
    this.shine = { mirror: cloudy(scene), strength: 0 };
  }

  get isOn(): boolean {
    return this.mirror !== null;
  }

  set(wanted: boolean, graphics: Graphics): void {
    this.drop();
    if (!wanted || graphics === "light") return;
    const isFull = graphics === "full";
    const m = new MirrorTexture(this.name, { ratio: isFull ? 0.6 : 0.4 }, this.scene, true, 2);
    m.mirrorPlane = new Plane(0, -1, 0, 0.012);
    m.renderListPredicate = (mesh) => mesh.isVisible && this.shows(mesh, isFull);
    m.renderParticles = false;
    this.scene.customRenderTargets.push(m);
    this.mirror = this.shine.mirror = m;
    this.shine.strength = 1;
    this.onChange(m);
  }

  drop(): void {
    if (!this.mirror) return;
    const list = this.scene.customRenderTargets;
    list.splice(list.indexOf(this.mirror), 1);
    this.shine.mirror = cloudy(this.scene);
    this.shine.strength = 0;
    this.onChange(null);
    this.mirror.dispose();
    this.mirror = null;
  }
}
