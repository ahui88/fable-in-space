// STATUE — the hero in bronze, posed after what he did there, with the build, beard and horns he has now.

import { STATUES } from "../config/fameData";
import { HERO_LOOK, type Extra } from "../config/looks";
import { Color3, MeshBuilder, type Scene, type ShadowGenerator, type Skeleton } from "../core/babylon";

import { PBRMaterial } from "../core/babylonModels";
import { surface } from "../look/surface";
import { Figure } from "../people/crowd";
import type { PeopleModels } from "../people/peopleModels";
import type { Transformation } from "../story/transformation";
import { RealBody } from "../real/body";
import { realLook } from "../real/look";
import type { Spot } from "./place";

const SIZE = 1.35;
/** The space suit in shades of metal, or he'd look undressed. */
const PATINA = { skin: "#fff0d8", shirt: "#c9bba4", trousers: "#a8977f", gloves: "#4a3c30", boots: "#4a3c30", trim: "#33281f" };

export class Statue {
  private figure: Figure | null = null;
  private last = "";
  private bronze: PBRMaterial;
  /** What goes when this statue is replaced. */
  private bones: Skeleton[] = [];
  private suit: PBRMaterial | null = null;

  constructor(private readonly scene: Scene, private readonly shadows: ShadowGenerator, private readonly people: PeopleModels) {
    this.bronze = new PBRMaterial("bronze", scene);
    this.bronze.albedoColor = new Color3(0.44, 0.22, 0.08);
    this.bronze.metallic = 0.85;
    this.bronze.roughness = 0.36;
  }

  /** Null: nothing to see here. */
  show(variant: keyof typeof STATUES | null, spot: Spot | null, t: Transformation, moustache: boolean): void {
    if (!variant || !spot) return this.figure?.root.setEnabled(false);
    // Sculptors work in rough steps, too.
    const key = JSON.stringify([variant, Math.round(t.build * 4), Math.round(t.old * 4), t.beard, t.good > 0.25, t.evil > 0.4, moustache]);
    if (key !== this.last) {
      this.last = key;
      this.cast(variant, t, moustache);
    }
    this.figure?.root.setEnabled(true);
    this.figure?.root.position.copyFrom(spot.at);
    if (this.figure) this.figure.root.rotation.y = spot.yaw;
  }

  private cast(variant: keyof typeof STATUES, t: Transformation, moustache: boolean): void {
    const { scene, shadows, bronze } = this;
    for (const m of this.figure?.person.meshes ?? []) shadows.removeShadowCaster(m);
    this.figure?.root.dispose();
    for (const b of this.bones) b.dispose();
    this.suit?.albedoTexture?.dispose();
    this.suit?.dispose();
    const before = new Set<unknown>([...scene.textures, ...scene.materials, ...scene.skeletons]);
    const extras: Extra[] = [...(t.evil > 0.4 ? ["horns" as const] : []), ...(moustache ? ["moustache" as const] : [])];
    const figure = (this.figure = new Figure(this.people, { ...HERO_LOOK, ...PATINA, build: t.build, age: t.old * 0.85, tall: t.tall, beard: t.beard, extras }, "statue"));
    if (t.good > 0.25) {
      const halo = MeshBuilder.CreateTorus("statue halo", { diameter: 0.34, thickness: 0.035, tessellation: 28 }, scene);
      halo.position.set(0.02, 2.0, -0.05);
      halo.rotation.set(-0.5, 0, 0.2);
      figure.person.attach(halo, "Head");
      figure.person.meshes.push(halo);
    }
    const body = figure.person.meshes.find((m) => m.name.startsWith("Body"));
    const suit = (this.suit = bronze.clone("bronze suit"));
    if (body?.material instanceof PBRMaterial) suit.albedoTexture = body.material.albedoTexture;
    for (const m of figure.person.meshes) {
      m.material = m === body ? suit : bronze;
      m.useVertexColors = m.name.includes("part") && moustache; // a drawn moustache is ink, not bronze
      m.metadata = { dark: true };
    }
    // A new body comes with colors and pictures of its own. Bronze needs none of them.
    // (Not every new texture: the skeleton keeps its bones in one.)
    for (const m of scene.materials.filter((x) => !before.has(x) && x !== suit)) {
      for (const t of m.getActiveTextures()) if (!before.has(t) && t !== suit.albedoTexture) t.dispose();
      m.dispose();
    }
    this.bones = scene.skeletons.filter((b) => !before.has(b));
    const { move, at } = STATUES[variant];
    figure.play(move);
    figure.update(0.5);
    figure.update(((at - 0.5) % figure.length(move) + figure.length(move)) % figure.length(move));
    figure.root.scaling.scaleInPlace(SIZE);
    this.castReal(figure, t);
  }

  /** The same pose, with the lifelike hero's body: every fold of his suit, in old bronze. */
  private castReal(figure: Figure, t: Transformation): void {
    const { scene, shadows } = this;
    const real = new RealBody(figure.person, "hero", scene, shadows, true);
    // What was put on his head stays there
    for (const m of figure.person.meshes) if (/part|halo/.test(m.name)) {
      real.keep(m);
      const bone = m.name.split(" ").at(-2) ?? "";
      m.parent = real.bone(/^(Head|spine_0\d|pelvis|neck_01)$/.test(bone) ? bone : "Head");
    }
    this.metal ??= surface("old bronze", scene, { kind: "metal", scale: 1.5, own: { wear: 0.12, dirt: 0.62, shine: 0.42 } });
    this.metal.albedoColor = new Color3(0.5, 0.33, 0.17);
    const { metal } = this;
    const made = new Map<string, PBRMaterial>();
    real.soon(() => {
      real.shape("Old", t.old);
      real.shape("Strong", Math.max(0, t.build));
      real.shape("Lean", Math.max(0, -t.build));
      real.setOff(new Set(["mark eye", "mark arm", "mark shoulder", "mark jaw", "mark ear", "glow ear", "tux", "tuxHandL", "tuxHandR", "gold", "goldHandL", "goldHandR", "bow", ...(t.beard ? [] : ["beard"])]));
      real.recast((part, was) => {
        if (/^(opacity|beard)/.test(part)) {
          // Hair is a picture with holes in it. In bronze, too
          const hair = made.get(part) ?? new PBRMaterial(`old bronze ${part}`, scene);
          hair.albedoTexture = was.albedoTexture;
          hair.albedoColor = new Color3(3.2, 2.1, 1.1);
          hair.useAlphaFromAlbedoTexture = was.useAlphaFromAlbedoTexture;
          hair.transparencyMode = was.transparencyMode;
          hair.alphaCutOff = was.alphaCutOff;
          hair.backFaceCulling = false;
          hair.metallic = 0.5;
          hair.roughness = 0.45;
          made.set(part, hair);
          return hair;
        }
        if (!was.bumpTexture) return metal;
        const m = made.get(part) ?? surface(`old bronze ${part}`, scene, { kind: "metal", scale: 1.5, own: { wear: 0.12, dirt: 0.62, shine: 0.42 } });
        m.albedoColor = metal.albedoColor;
        m.bumpTexture = was.bumpTexture;
        m.invertNormalMapY = was.invertNormalMapY;
        made.set(part, m);
        return m;
      });
      for (let i = 0; i < 20; i++) real.update(0.1, { moves: 0, isSeen: false }, null);
      realLook.listeners.push(() => !figure.root.isDisposed() && real.update(0.1, { moves: 0, isSeen: false }, null));
    });
  }
  private metal: PBRMaterial | null = null;
}
