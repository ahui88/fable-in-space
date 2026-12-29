// ─────────────────────────────────────────────────────────────────────────────
// BAKED SHIP — the ship's walls, floors, stairs and cockpit, as made by scripts/ship-interior/.
//
// Why "baked": how light bounces around a room takes minutes to work out, far too long for a
// game. But walls don't move, and neither do the lamps. So Blender works it out once and saves
// it as a picture, the light map, wrapped around the room like paint. Drawing it costs next to
// nothing. What moves (you, the crew) still throws a real shadow on it.
//
// The ship has three conditions. Only the one you see is in memory.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, HemisphericLight, Mesh, StandardMaterial, Texture, TransformNode, Vector3, type AbstractMesh, type Scene } from "../core/babylon";
import { HDRCubeTexture, PBRMaterial, SphericalPolynomial, VertexBuffer } from "../core/babylonModels";
import { unpack } from "../core/packed";
import { film } from "../look/skies";
import { smallTexture } from "../look/squeeze/squeeze";
import type { Lighting, ShipCondition } from "./place";
import { drawInstruments } from "./shipScreens";

const files = import.meta.glob(["../assets/ship/*.webp", "../assets/ship/*.bin", "../assets/ship/*.hdr"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const url = (name: string): string => {
  const at = files[`../assets/ship/${name}`];
  if (!at) throw new Error(`There is no ${name}`);
  return at;
};

interface Part {
  /** Which part of the ship: its reflections come from there. */
  room: Room;
  /** Which light map. */
  sheet: "cockpit" | "rooms";
  name: string;
  corners: number;
  indices: number;
  wide: boolean;
  /** The largest texture coordinate, so that small numbers can hold them all. */
  most: number;
}
type Room = "cockpit" | "hold" | "below" | "above";
/** The middle of each room and its size, for reflections. Relative to the middle of the ship. */
const ROOMS: Record<Room, { at: [number, number, number]; size: [number, number, number] }> = {
  cockpit: { at: [0, 4.8, 10.9], size: [10.6, 3.5, 7.4] },
  hold: { at: [0, 3.2, -4.75], size: [10.4, 6.5, 10.5] },
  below: { at: [0, 1.45, 4.85], size: [10.4, 2.9, 8.7] },
  above: { at: [0, 4.75, 4.25], size: [10.4, 3.4, 7.6] },
};

/** Light map: white is this bright. Darker values are spaced like the eye sees them. */
const BRIGHTEST = 8;
/** How much of the light on the floor comes from above and can be blocked by you. The rest is all around. */
const FROM_ABOVE = 0.62;
/** Plain colors, for things too small for a texture: by condition, then metal and roughness. */
const PLAIN: Record<string, [colors: string[], metal: number, rough: number]> = {
  accent: [["#a86a45", "#cc8553", "#dc8a4a"], 0.1, 0.4],
  cloth: [["#743c36"], 0, 0.95],
  cushion: [["#c4a052"], 0, 0.95],
  wood: [["#7a5838"], 0, 0.6],
  trim: [["#6d5338", "#775a3a", "#83633f"], 0, 0.5],
  stripe: [["#a8903c", "#c09c3a", "#d0a83c"], 0, 0.7],
  wire: [["#8a8450"], 0, 0.7],
  tape: [["#c4bfae"], 0, 0.55],
  note: [["#efdc94"], 0, 0.9],
  water: [["#3a5a66"], 0, 0.05],
  mug: [["#5f938e"], 0, 0.25],
  dead: [["#59595a"], 0, 0.3],
};
/** Strips of light: warm ones and cool ones. */
const STRIPS: Record<string, [number, number, number][]> = {
  lwarm: [[1, 0.72, 0.42], [1.5, 1.24, 0.96], [1.6, 1.44, 1.25]],
  lcool: [[1.35, 1.1, 0.8], [1.2, 1.5, 1.6], [1.1, 1.45, 1.7]],
};

/** What one condition brought along, to be thrown away with it. */
interface Look {
  condition: ShipCondition;
  mode: string;
  meshes: Mesh[];
  drop: { dispose(): void }[];
  /** The light maps. */
  maps: Set<Texture>;
}

export class ShipRooms {
  /** Everything hangs on this, so leaving the ship switches it off. */
  private readonly root: TransformNode;
  private readonly flat: HemisphericLight;
  private look: Look | null = null;
  private wanted = "";
  private asked: ShipCondition = 1;
  private loading: Promise<boolean> = Promise.resolve(true);
  /** Lamps that follow people around skip these. The list grows. */
  readonly lit: AbstractMesh[] = [];

  constructor(private readonly scene: Scene, private readonly origin: Vector3, private readonly lighting: Lighting) {
    this.root = new TransformNode("ship rooms", scene);
    this.root.position.copyFrom(origin);
    // Light maps multiply light. This is the light they multiply: the same everywhere.
    const l = (this.flat = new HemisphericLight("ship light", Vector3.Up(), scene));
    l.specular = Color3.Black();
    l.includedOnlyMeshes = [this.nobody()];
    // The graphics card was reset. Babylon brings back everything here but the mirrors, so fetch the rooms again.
    scene.getEngine().onContextRestoredObservable.add(() => {
      if (!this.wanted) return;
      this.wanted = "";
      void this.show(this.asked);
    });
  }

  /** An empty list would mean everything. */
  private nobody(): Mesh {
    const m = new Mesh("nobody", this.scene);
    m.parent = this.root;
    return m;
  }

  /** Shows the ship in this condition. The old one stays until the new one is ready. @returns whether that worked */
  show(condition: ShipCondition): Promise<boolean> {
    this.asked = condition;
    const mode = film.mode === "light" ? "light" : "full";
    const want = `${condition} ${mode}`;
    if (want === this.wanted) return this.loading;
    this.wanted = want;
    return (this.loading = this.swap(condition, mode, want));
  }

  private async swap(condition: ShipCondition, mode: string, want: string): Promise<boolean> {
    let look: Look | null = null;
    for (let tries = 0; !look && tries < 4; tries++) {
      if (tries > 0) await new Promise((done) => setTimeout(done, 1500 * tries)); // a bad connection
      if (this.wanted !== want) return this.loading; // something newer is on its way
      try {
        look = await this.load(condition, mode);
      } catch (e) {
        console.warn("The ship's rooms didn't load", e);
      }
    }
    if (!look) {
      this.wanted = ""; // next time you come aboard, it tries again
      return false;
    }
    if (this.wanted !== want) {
      drop(look); // changed again in the meantime
      return this.loading;
    }
    if (this.look) drop(this.look);
    this.look = look;
    for (const m of look.meshes) m.setEnabled(true);
    this.lit.splice(0, this.lit.length, ...look.meshes);
    this.flat.includedOnlyMeshes = look.meshes;
    // Of all other lights only the sun counts here, because it throws your shadow.
    const { sun } = this.lighting;
    for (const l of this.scene.lights) if (l !== this.flat && l !== sun && l.includedOnlyMeshes.length === 0) l.excludedMeshes = [...l.excludedMeshes.filter((m) => !m.isDisposed() && !look.meshes.includes(m as Mesh)), ...look.meshes];
    return true;
  }

  /** Every frame. Sun and light from everywhere together are always the same, except where you block the sun. */
  update(): void {
    if (this.look && this.wanted && !this.wanted.endsWith(film.mode === "light" ? "light" : "full")) void this.show(this.asked); // new graphics setting
    const { sun } = this.lighting;
    const onFloor = (-sun.direction.y * sun.intensity) / Math.PI; // this kind of material counts sunlight in thirds
    const whole = Math.max(0.01, onFloor) / FROM_ABOVE;
    this.flat.intensity = 1;
    const { r, g, b } = sun.diffuse;
    this.flat.diffuse.set(whole - r * onFloor, whole - g * onFloor, whole - b * onFloor);
    // Walls and ceilings hardly get any sun, so they get more from here.
    this.flat.groundColor.set(whole * 1.15, whole * 1.15, whole * 1.15);
    for (const t of this.look?.maps ?? []) t.level = BRIGHTEST / whole;
  }

  private async load(S: ShipCondition, mode: string): Promise<Look> {
    const { scene } = this, isLight = mode === "light";
    const look: Look = { condition: S, mode, meshes: [], drop: [], maps: new Set() };
    const keep = <T extends { dispose(): void }>(x: T): T => {
      look.drop.push(x);
      return x;
    };
    const packed = await unpack(url(`rooms${S}.bin`));
    const size = new DataView(packed).getUint32(0, true);
    const parts = JSON.parse(new TextDecoder().decode(new Uint8Array(packed, 4, size))) as Part[];
    const waits: Promise<unknown>[] = [];
    const picture = async (name: string, isColor: boolean, most: number): Promise<Texture> => {
      const from = isLight ? await smaller(url(name), most) : url(name);
      return new Promise((done, fail) => {
        const t = keep(smallTexture(from, scene, { onLoad: () => done(t), onError: (m) => fail(new Error(`${name}: ${m}`)) }));
        t.gammaSpace = isColor;
        t.anisotropicFilteringLevel = isLight ? 2 : 16;
      });
    };
    const textures = new Map<string, Promise<Texture>>();
    const shared = (name: string, isColor: boolean, most: number) => textures.get(name) ?? (textures.set(name, picture(name, isColor, most)).get(name) as Promise<Texture>);
    const mirrors = new Map<Room, HDRCubeTexture>();
    const mirror = (room: Room): HDRCubeTexture => {
      const had = mirrors.get(room);
      if (had) return had;
      const t = keep(new HDRCubeTexture(url(`mirror-${room}${S}.hdr`), scene, isLight ? 64 : room === "cockpit" ? 256 : 128, false, true, false, true));
      const { at, size: s } = ROOMS[room];
      t.boundingBoxPosition = this.origin.add(new Vector3(...at));
      t.boundingBoxSize = new Vector3(...s);
      mirrors.set(room, t);
      return t;
    };
    const materials = new Map<string, PBRMaterial | StandardMaterial>();
    const instruments = parts.some((p) => p.name === "screen") ? keep(drawInstruments(scene, S, isLight ? 1 : 2)) : null;

    const make = (p: Part): PBRMaterial | StandardMaterial => {
      const name = `ship ${p.room} ${p.sheet} ${p.name}`;
      const had = materials.get(name);
      if (had) return had;
      const strip = STRIPS[p.name];
      if (strip || p.name === "screen") {
        const e = keep(new StandardMaterial(name, scene));
        e.disableLighting = true;
        e.backFaceCulling = false;
        if (strip) e.emissiveColor = new Color3(...strip[S - 1]);
        else {
          e.emissiveTexture = instruments;
          e.emissiveColor = Color3.Black();
        }
        materials.set(name, e);
        return e;
      }
      const m = keep(new PBRMaterial(name, scene));
      materials.set(name, m);
      m.backFaceCulling = false;
      m.maxSimultaneousLights = 2;
      m.specularIntensity = 0; // highlights come from the mirror picture
      m.reflectionTexture = mirror(p.room);
      m.environmentIntensity = 1.7;
      m.realTimeFiltering = false;
      if (p.name === "glass") {
        m.albedoColor = new Color3(0.01, 0.015, 0.02);
        m.metallic = 0;
        m.roughness = 0.04;
        m.alpha = 0.1;
        m.environmentIntensity = 0.55;
        return m;
      }
      const plain = PLAIN[p.name];
      if (plain) {
        m.albedoColor = Color3.FromHexString(plain[0][S - 1] ?? plain[0][0]).toLinearSpace();
        [m.metallic, m.roughness] = [plain[1], plain[2]];
      } else {
        m.metallic = m.roughness = 1;
        m.useRoughnessFromMetallicTextureAlpha = false;
        m.useRoughnessFromMetallicTextureGreen = m.useMetallnessFromMetallicTextureBlue = m.useAmbientOcclusionFromMetallicTextureRed = true;
        if (p.name === "floor") {
          // Reflections don't know about people. On a floor that mostly reflects, you'd stand without a shadow.
          m.metallic = 0.3;
          m.environmentIntensity = 0.9;
        }
        if (p.name === "desk") m.albedoColor = Color3.White().scale([0.55, 0.42, 0.34][S - 1]); // or the lamps right above would wash it out
        const of = (kind: string, isColor: boolean, use: (t: Texture) => void) => waits.push(shared(`${p.name}${S}-${kind}.webp`, isColor, 512).then(use));
        of("col", true, (t) => (m.albedoTexture = t));
        of("orm", false, (t) => (m.metallicTexture = t));
        if (!isLight) of("nrm", false, (t) => (m.bumpTexture = t));
      }
      m.useLightmapAsShadowmap = true;
      waits.push(shared(`light-${p.sheet}${S}.webp`, false, 1536).then((t) => {
        t.coordinatesIndex = 1;
        t.anisotropicFilteringLevel = isLight ? 1 : 4;
        m.lightmapTexture = t;
        look.maps.add(t);
      }));
      return m;
    };

    try {
      let at = 4 + size;
      const take = <T>(read: (from: number) => T, length: number): T => {
        const out = read(at);
        at += Math.ceil(length / 4) * 4;
        return out;
      };
      for (const p of parts) {
        const n = p.corners;
        const positions = Float32Array.from(take((o) => new Int16Array(packed, o, n * 3), n * 6), (v) => v / 2000);
        const normals = Float32Array.from(take((o) => new Int8Array(packed, o, n * 3), n * 3), (v) => v / 127);
        const uvs = Float32Array.from(take((o) => new Int16Array(packed, o, n * 2), n * 4), (v) => (v / 32767) * p.most);
        const spots = Float32Array.from(take((o) => new Uint16Array(packed, o, n * 2), n * 4), (v) => v / 65535);
        const indices = take((o) => (p.wide ? new Uint32Array(packed, o, p.indices) : new Uint16Array(packed, o, p.indices)), p.indices * (p.wide ? 4 : 2));
        const m = keep(new Mesh(`ship ${p.room} ${p.name}`, scene));
        m.setEnabled(false);
        m.setVerticesData(VertexBuffer.PositionKind, positions);
        m.setVerticesData(VertexBuffer.NormalKind, normals);
        m.setVerticesData(VertexBuffer.UVKind, uvs);
        m.setVerticesData(VertexBuffer.UV2Kind, spots);
        m.setIndices(indices);
        m.parent = this.root;
        m.isPickable = false;
        m.receiveShadows = true;
        m.material = make(p);
        m.metadata = m.material instanceof StandardMaterial ? {} : { dark: true };
        m.freezeWorldMatrix();
        look.meshes.push(m);
      }
      await Promise.all(waits);
      // Mirror pictures don't say when they're done.
      for (let i = 0; i < 200 && [...mirrors.values()].some((t) => !t.isReady()); i++) await new Promise((done) => setTimeout(done, 50));
      // Mirrors only mirror. Their own soft light would drown your shadow; it's in the light map already.
      for (const t of mirrors.values()) {
        t.sphericalPolynomial = new SphericalPolynomial();
        if (!t._texture) continue;
        t._texture._bufferViewArray = null; // the file's contents, kept for after a reset; Babylon can't rebuild this kind from it
        t._texture.url = ""; // or whoever asks for this file again gets this copy, which is blank after a reset
      }
    } catch (e) {
      drop(look);
      throw e;
    }
    return look;
  }
}

/** Fetches the files ahead of time, so the first trip aboard is quick. The browser keeps them. */
export async function prefetchShip(condition: ShipCondition): Promise<void> {
  for (const [name, at] of Object.entries(files)) {
    const number = /(\d)[-.\w]*$/.exec(name)?.[1];
    if (number === String(condition) && !at.startsWith("data:")) await fetch(at).then((r) => r.arrayBuffer()).catch(() => {});
  }
}

function drop(look: Look): void {
  for (const x of look.drop.reverse()) x.dispose();
}

/** Phones: the same picture with fewer pixels. @param most its new width */
async function smaller(from: string, most: number): Promise<string> {
  const image = new Image();
  image.src = from;
  await image.decode();
  const c = document.createElement("canvas");
  c.width = c.height = Math.min(most, image.width);
  (c.getContext("2d") as CanvasRenderingContext2D).drawImage(image, 0, 0, c.width, c.height);
  return c.toDataURL("image/webp", 0.92);
}
