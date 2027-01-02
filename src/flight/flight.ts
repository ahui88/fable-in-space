// FLIGHT — from "we've got company" to "wipe your feet": connects keys, rules, view, sound and radio.

import { SHIP, type EncounterId, type RadioCue } from "../config/flightData";
import type { ChaseCamera } from "../camera/chaseCamera";
import { Matrix, Vector3, type Scene } from "../core/babylon";
import type { Input } from "../core/input";
import { clamp } from "../core/math";
import { TUNING } from "../config/tuning";
import type { Effects } from "../fx/effects";
import type { Sounds } from "../fx/sounds";
import type { StoryState } from "../story/story";
import { FlightHud } from "../ui/flightHud";
import type { Lighting } from "../world/place";
import { Dogfight, type Controls } from "./dogfight";
import { SPACE_AIR } from "../config/spaceData";
import { realLook } from "../real/look";
import { FlightView } from "./flightView";
import { Stationery } from "./stationery";
import { heading, type V } from "./vec";

/** Seconds of victory lap, and of drifting in silence. */
const AFTER = { won: 3.2, lost: 2.6 };

export class Flight {
  fight: Dogfight | null = null;
  private view: FlightView | null = null;
  private readonly hud = new FlightHud();
  private yaw = 0;
  private pitch = 0;
  private slide = 0;
  private after = 0;
  private done: (won: boolean, wave: number) => void = () => {};
  private crew: ReadonlySet<string> = new Set();

  constructor(private readonly s: { scene: Scene; cam: ChaseCamera; input: Input; fx: Effects; sounds: Sounds; lighting: Lighting }) {}

  get isOn(): boolean {
    return this.fight !== null;
  }

  /** Fetch what flies out there. On the ship already, so that it's here when it starts. */
  prepare(): void {
    if (realLook.on) void Stationery.load(this.s.scene);
  }

  begin(id: EncounterId, story: StoryState, done: (won: boolean, wave: number) => void): void {
    const { scene, cam, fx, lighting, input } = this.s;
    this.view ??= new FlightView(scene, cam.camera, fx, lighting);
    this.fight = new Dogfight(story.fleet.waves(id), story.fleet.stats);
    this.view.begin(this.fight, story.planet);
    [this.yaw, this.pitch, this.slide, this.after] = [0, 0, 0, 0];
    this.done = done;
    this.crew = new Set([...story.crew, story.love.spouse ?? ""]);
    this.prepare();
    lighting.set(realLook.on ? SPACE_AIR : {
      background: [0.01, 0.01, 0.03], fog: { density: 0, color: [0, 0, 0] },
      sky: { strength: 0.75, color: [0.8, 0.84, 1], ground: [0.32, 0.22, 0.4] },
      sun: { strength: 1.7, color: [1, 0.9, 0.76], direction: [-0.4, -0.55, 0.7] },
    });
    const b = input.bindings;
    this.hud.show(id, input.isTouch, input.isTouch
      ? "Drag on the right to steer. Hold FIRE. ROLL out of trouble. The left stick slides, and speeds up past its edge"
      : `Mouse: steer · ${b.label("attack")}: guns · ${b.label("aim")}: junk launcher · ${b.label("dodge")} or ${b.label("jump")}: roll · ${b.label("sprint")}: boost · ${b.label("power1")}: dump the trash · ${b.label("moveForward")}/${b.label("moveBack")}: faster, slower`);
  }

  end(): void {
    this.fight = null;
    this.view?.clear();
    this.view?.setVisible(false);
    this.hud.show(null, false);
  }

  /** One gameplay tick. */
  tick(dt: number): void {
    const { input } = this.s;
    const d = this.fight;
    if (!d) return;
    const move = input.getMoveAxis();
    this.slide = move.x;
    const c: Controls = {
      yaw: this.yaw, pitch: this.pitch, slide: move.x, throttle: move.y,
      boost: input.isHeld("sprint"), fire: input.isHeld("attack"),
      roll: input.wasPressedThisTick("dodge") || input.wasPressedThisTick("jump"),
      junk: input.wasPressedThisTick("aim"), trash: input.wasPressedThisTick("power1"),
    };
    d.tick(dt, c);
    this.report(d);
    if (d.state !== "fighting") {
      this.after += dt;
      if (this.after > AFTER[d.state]) {
        const won = d.state === "won";
        this.after = -1e9; // once
        this.done(won, d.wave);
      }
    }
  }

  /** Every drawn frame. */
  frame(dt: number): void {
    const { input, cam } = this.s;
    const d = this.fight;
    if (!d || !this.view) return;
    const { dx, dy } = input.consumeMouseDelta(dt);
    if (dt > 0) {
      const speed = TUNING.camera.mouseSensitivity * cam.lookSpeed;
      this.yaw += dx * speed;
      this.pitch = clamp(this.pitch + (cam.invertY ? -dy : dy) * speed, -1.25, 1.25);
    }
    this.view.draw(d, this.yaw, this.pitch, this.slide, dt);
    this.s.scene.updateTransformMatrix(true);
    const look = heading(this.yaw, this.pitch);
    const label = (a: "aim" | "power1") => (input.isTouch ? "" : `(${input.bindings.label(a)})`);
    this.hud.update(d, dt, (at) => this.toScreen(at), d.foes.length ? d.aimAt(look) : null, { junk: label("aim"), trash: label("power1") });
  }

  private toScreen(at: V): { x: number; y: number; behind: boolean } {
    const { scene, cam } = this.s;
    const canvas = scene.getEngine().getRenderingCanvas() as HTMLCanvasElement;
    const p = (this.view as FlightView).inWorld(at);
    const ahead = Vector3.Dot(p.subtract(cam.camera.position), cam.camera.getTarget().subtract(cam.camera.position)) > 0.1;
    const s = Vector3.Project(p, Matrix.IdentityReadOnly, scene.getTransformMatrix(), cam.camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight));
    return { x: s.x, y: s.y, behind: !ahead };
  }

  private report(d: Dogfight): void {
    const { sounds } = this.s;
    const view = this.view as FlightView;
    for (const n of d.news.splice(0)) {
      if (n.what === "shot") sounds.play("shot");
      else if (n.what === "enemyShot") sounds.play("enemyShot");
      else if (n.what === "junk") sounds.play("throwWell");
      else if (n.what === "roll") sounds.play("dodge");
      else if (n.what === "overheat") sounds.play("overheat");
      else if (n.what === "wave") sounds.play(d.waves[d.wave].includes("contract") ? "rage" : "wave");
      else if (n.what === "trash") {
        sounds.play("pop");
        view.trash(n.at, SHIP.trash.radius);
      } else if (n.what === "spark") {
        view.spark(n.at, true);
        sounds.play("hit");
      } else if (n.what === "hurt" || n.what === "crash") {
        sounds.play(n.what === "crash" ? "heavyHit" : "hurt");
        view.addShake(n.what === "crash" ? 0.9 : 0.5);
      } else if (n.what === "boom") {
        view.boom(n.at, n.radius);
        sounds.play(n.radius > 8 ? "pop" : "death");
        if (n.radius > 8) view.addShake(1);
      } else if (n.what === "won") sounds.music.sting("won") || sounds.play("cleared");
      else if (n.what === "lost") {
        view.boom(n.at, 5);
        sounds.play("knockout");
      } else if (n.what === "radio") this.radio(n.cue);
    }
  }

  private radio(cue: RadioCue): void {
    if (cue === "kill" && this.hud.isTalking) return; // small talk waits
    const line = FlightHud.line(cue, this.crew);
    if (!line) return;
    this.hud.say(line);
    if (line[0] === "dog") this.s.sounds.play("bark");
    else this.s.sounds.mumble(205);
  }
}
