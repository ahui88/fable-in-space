// SPACE — what's outside the ship: stars, the sun, and the planet you're at. Two looks: today's, and the lifelike one (real/space.ts).

import { Vector3, type Mesh, type Scene } from "../core/babylon";
import { Planet, Sky, type PlanetLook } from "../look/skies";
import { realLook } from "../real/look";
import { RealPlanet, realSky } from "../real/space";
import type { Lighting } from "./place";

export class Space {
  readonly all: Mesh[];
  readonly planets: Record<string, Mesh[]>;
  private readonly today: Mesh[];
  private readonly real: RealPlanet[];
  private readonly stars: Mesh;
  private isReal = false;

  constructor(scene: Scene, lighting: Lighting, at: Vector3, size = 1) {
    const sun = new Vector3(0.62, -0.5, 0.55);
    const sky = new Sky(scene, { top: "#060818", middle: "#0c1230", horizon: "#0b0f28", below: "#05060f", glow: "#000000", stars: 1, nebula: ["#2c5a94", "#8a3f6a", "#d08a58"] }, sun, 1500);
    const planet = (name: string, look: PlanetLook) => new Planet(scene, name, look, at, 190 * size, sun);
    const planets = {
      overtime: planet("Overtime", { kind: "rock", colors: ["#7a3a20", "#c87040", "#f0bd86"], air: "#ffb27a" }),
      casino: planet("Golden Exit", { kind: "city", colors: ["#2c1a48", "#5c3480", "#8f5aa8"], air: "#d08aff", ring: "#ffd98a" }), // city lights, all of them on
      painted: planet("Still Life", { kind: "stripes", colors: ["#4f8a5a", "#e8c070", "#7fb0d0"], air: "#fff0d0", ring: "#d9a441" }), // the ring is the frame
      office: planet("Head Office", { kind: "windows", colors: ["#50647a", "#8fa6b8", "#e8f4ff"], air: "#bfe4ff" }), // windows, and nobody home
    };
    lighting.watch(sky, ...Object.values(planets));
    this.stars = realSky(scene);
    this.real = (["overtime", "casino", "office"] as const).map((id) => new RealPlanet(scene, id, at, 190 * size));
    this.planets = Object.fromEntries(Object.entries(planets).map(([id, p]) => [id, [...p.meshes, ...(this.real.find((r) => r.id === id)?.meshes ?? [])]]));
    // Painted, and it stays painted: in both looks
    this.today = [sky.dome, ...planets.overtime.meshes, ...planets.casino.meshes, ...planets.office.meshes];
    this.all = [sky.dome, this.stars, ...Object.values(this.planets).flat()];
  }

  /** Is the lifelike one showing? */
  get looksReal(): boolean {
    return this.isReal;
  }

  /** @param time seconds, for turning planets */
  update(time: number): void {
    const here = this.real.find((r) => r.meshes[0].isEnabled());
    const isReal = realLook.on && (!here || here.isReady);
    if (isReal !== this.isReal) {
      this.isReal = isReal;
      for (const m of this.today) m.isVisible = !isReal;
      for (const m of [this.stars, ...this.real.flatMap((r) => r.meshes)]) m.isVisible = isReal;
    }
    for (const [ball] of Object.values(this.planets)) ball.rotation.y = time * 0.012;
    for (const r of this.real) r.turn(time);
  }
}
