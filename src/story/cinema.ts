// ─────────────────────────────────────────────────────────────────────────────
// CINEMA — when the camera works for a director: a boss walks on, the last blow lands,
// a story ends. Never longer than it has to be, and any button skips it.
//
// A scene is a list of shots. Each says where the camera is and what it looks at, at every
// moment of itself. Meanwhile the game waits (an entrance) or goes very slowly (a last blow).
// ─────────────────────────────────────────────────────────────────────────────

import type { ChaseCamera } from "../camera/chaseCamera";
import { ENTRANCE, FINISH, TOURS, type TourShot } from "../config/cinemaData";
import { Vector3 } from "../core/babylon";

interface Take {
  seconds: number;
  /** 0..1: how far into the shot. */
  from: (t: number) => Vector3;
  to: (t: number) => Vector3;
  fov?: number;
  /** How fast the game goes meanwhile, 0..1. */
  pace: number;
  /** How fast things that only move for show go. */
  show: number;
  start?: () => void;
}
export interface Star {
  name: string;
  detail: string;
  height: number;
  /** Half his shoulders. */
  width: number;
  /** His feet, and which way he looks. */
  at: () => Vector3;
  yaw: () => number;
  /** Between his eyes. */
  face: () => Vector3;
  roar?: () => void;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const ahead = (yaw: number, d: number) => new Vector3(Math.sin(yaw) * d, 0, Math.cos(yaw) * d);
const mix = (a: Vector3, b: Vector3, t: number) => Vector3.Lerp(a, b, t);

export class Cinema {
  /** From the settings. */
  isWanted = true;
  private takes: Take[] = [];
  private time = 0;
  private isFresh = false;
  private readonly near: number;
  private loops = false;
  private readonly bars = document.createElement("div");
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");

  /** @param isClear nothing solid between these two */
  constructor(private readonly cam: ChaseCamera, private readonly isClear: (a: Vector3, b: Vector3) => boolean) {
    this.near = cam.camera.minZ;
    const style = document.createElement("style");
    style.textContent = `#cinema{position:fixed;inset:0;z-index:5;pointer-events:none;overflow:hidden;color:#fff6e4;--bar:max(9vh,34px)}#cinema::before,#cinema::after{content:"";position:absolute;left:0;right:0;height:var(--bar);background:#000;transition:transform .28s}#cinema::before{top:0;transform:translateY(-101%)}#cinema::after{bottom:0;transform:translateY(101%)}
      #cinema.on::before,#cinema.on::after{transform:none}#cinema p{position:absolute;left:clamp(20px,6vw,90px);bottom:calc(var(--bar) + 5vh);margin:0;max-width:min(80vw,760px);opacity:0;transform:translateX(-18px);transition:opacity .22s,transform .3s;text-shadow:0 2px 18px #000c,0 0 3px #000}#cinema.names p{opacity:1;transform:none}
      #cinema b{display:block;font:800 clamp(34px,7vw,84px)/.96 "Arial Narrow","Helvetica Neue",Arial,sans-serif;letter-spacing:-.01em;text-transform:uppercase}#cinema span{display:block;margin-top:8px;font:500 clamp(16px,2vw,23px)/1.35 Georgia,serif}
      body.cinema #hud,body.cinema #story>*:not(.card):not(.curtain),body.cinema #touch{opacity:0!important;transition:opacity .15s}@media (prefers-reduced-motion:reduce){#cinema *,#cinema::before,#cinema::after{transition:none}}`;
    document.head.append(style);
    this.bars.id = "cinema";
    this.bars.setAttribute("aria-live", "polite");
    document.body.append(this.bars);
    window.addEventListener("pointerdown", (e) => (this.tapped = e.pointerType === "touch" && this.isOn), true);
  }

  get isOn(): boolean {
    return this.takes.length > 0;
  }
  /** An ending, behind its words. */
  get isTour(): boolean {
    return this.loops;
  }
  /** The last blow, slowly. */
  get isBlow(): boolean {
    return this.isOn && !this.loops && this.pace > 0;
  }
  /** Somebody tapped a screen that has no buttons right now. Ask once. */
  get isTapped(): boolean {
    const was = this.tapped;
    this.tapped = false;
    return was && this.isOn;
  }
  private tapped = false;
  /** The pause menu needs to be seen, scene or not. */
  set isHeld(yes: boolean) {
    document.body.classList.toggle("cinema", this.isOn && !yes);
  }
  get pace(): number {
    return this.takes[0]?.pace ?? 1;
  }
  get show(): number {
    return this.takes[0]?.show ?? 1;
  }

  /** Somebody important arrives. */
  entrance(star: Star, hero: () => Vector3): boolean {
    if (!this.isWanted || this.calm.matches) return false;
    const { height: h } = star;
    const [feet, face, back] = ENTRANCE.shots;
    const side = (d: number) => ahead(star.yaw() + Math.PI / 2, d);
    const up = (y: number) => new Vector3(0, y, 0);
    /** How far in front of him the camera can stand, at this height, and still see him. 0: nowhere. */
    const room = (d: number, y: number, x: number) => {
      const chest = star.at().add(up(h * 0.6));
      for (let k = 1; k > 0.5; k -= 0.1) if (this.isClear(chest, star.at().add(ahead(star.yaw(), d * k)).add(side(x)).add(up(y)))) return d * k;
      return 0;
    };
    const [far, near] = [room(h * 1.75, 0.3, 0.6), room(h * 0.62 + 0.45, h * 0.8, -0.42) || h * 0.5];
    // His face nods and sways. The camera doesn't
    const eyes = star.face();
    const top = eyes.y - star.at().y;
    const walk: Take[] = far === 0 ? [] : [
      {
        seconds: feet, pace: 0, show: 1, fov: 0.85,
        from: (t) => star.at().add(ahead(star.yaw(), far)).add(side(0.6 - 0.6 * t)).add(up(0.3 + 0.25 * t)),
        to: (t) => star.at().add(up(top * (0.2 + 0.55 * ease(t)))),
      },
    ];
    // And past his shoulder at you: higher up behind a broad back, and not at all from inside a wall
    const wide = star.width;
    const behind = (t: number) => star.at().subtract(ahead(star.yaw(), h * (0.95 + 0.15 * t) + wide)).add(side(0.55 + h * 0.16 + wide * 0.9)).add(up(top * 1.06 + wide * 0.5));
    const isOver = [0, 1].every((t) => this.isClear(behind(t), hero().add(up(1))) && this.isClear(behind(t), star.at().add(up(top * 0.9))));
    this.begin([
      ...walk,
      {
        seconds: Math.max(face, 0.7 + star.detail.length * 0.035), pace: 0, show: 1, fov: 0.62, start: () => this.title(star.name, star.detail),
        from: (t) => eyes.add(ahead(star.yaw(), near * (1.12 - 0.14 * t))).add(side(-0.42 + 0.16 * t)).add(up(-0.16 * h * 0.5)),
        to: () => eyes.add(side(0.12)).add(up(-0.07 * h)),
      },
      ...(isOver ? [{
        seconds: back, pace: 0, show: 1, fov: 0.85, start: () => this.title("", ""),
        from: behind,
        to: () => hero().add(up(1)),
      }] : []),
    ]);
    if (star.roar) this.cues.push({ at: far === 0 ? 0.15 : ENTRANCE.roarAt, go: star.roar });
    return true;
  }

  /** The last one goes down: seen from the side, slowly. @param drop how far below him the floor is */
  finish(at: Vector3, height: number, hero: Vector3, drop = 0): boolean {
    if (this.isOn && !this.loops) this.stop(); // beaten before he was introduced
    if (!this.isWanted || this.calm.matches || this.isOn) return false;
    const way = at.subtract(hero);
    const yaw = Math.atan2(way.x, way.z);
    const middle = mix(hero, at, Math.hypot(way.x, way.z) < 4.5 ? 0.62 : 1).add(new Vector3(0, height * 0.55, 0));
    const cam = this.cam.at;
    // On the side the camera was on already, unless there's a wall
    const first = (cam.x - hero.x) * Math.cos(yaw) - (cam.z - hero.z) * Math.sin(yaw) >= 0 ? 1 : -1;
    const spot = (s: number, t: number) => middle.add(ahead(yaw + s * (Math.PI / 2 + FINISH.turn * (t - 0.35)), FINISH.distance + height * 0.35)).add(new Vector3(0, 0.05 + 0.35 * t, 0));
    const s = [first, -first].find((x) => this.isClear(middle, spot(x, 0)) && this.isClear(middle, spot(x, 1)));
    if (!s) return false;
    const { hit, falls, fov } = FINISH;
    const share = hit.seconds / (hit.seconds + falls.seconds);
    this.begin([
      { seconds: hit.seconds, pace: hit.pace, show: hit.pace, fov, from: (t) => spot(s, t * share), to: () => middle },
      // He goes down, and the camera's eye with him
      { seconds: falls.seconds, pace: falls.pace, show: falls.pace, fov, from: (t) => spot(s, share + t * (1 - share)), to: (t) => middle.add(new Vector3(0, -0.3 * height * ease(t) - drop * t * t, 0)) },
    ]);
    return true;
  }

  /** A slow look around, as long as somebody is reading. @param origin the middle of the place */
  tour(place: string, origin: Vector3, startAt = 0): void {
    const shots = TOURS[place];
    if (!shots || !this.isWanted || this.calm.matches) return;
    const v = (p: readonly [number, number, number]) => origin.add(new Vector3(...p));
    const take = (s: TourShot): Take => ({ seconds: s.seconds, pace: 1, show: 1, fov: s.fov ?? 0.9, from: (t) => mix(v(s.from[0]), v(s.from[1]), t), to: (t) => mix(v(s.to[0]), v(s.to[1]), t) });
    this.begin([...shots.slice(startAt % shots.length), ...shots.slice(0, startAt % shots.length)].map(take));
    this.loops = true;
    this.cam.camera.minZ = 0.3; // nothing is close, and far things are told apart better
  }
  /** On to the next picture: somebody turned the page. */
  next(): void {
    if (this.loops) this.time = 1e9;
  }

  private cues: { at: number; go: () => void }[] = [];
  private begin(takes: Take[]): void {
    this.takes = takes;
    this.time = 0;
    this.isFresh = true;
    this.loops = false;
    this.cues = [];
    this.bars.className = "on";
    document.body.classList.add("cinema");
  }

  private title(name: string, detail: string): void {
    this.bars.classList.toggle("names", name !== "");
    if (!name) return;
    const p = document.createElement("p");
    p.append(Object.assign(document.createElement("b"), { textContent: name }), Object.assign(document.createElement("span"), { textContent: detail }));
    this.bars.replaceChildren(p);
  }

  /** Any button, or the last shot is over. */
  stop(): void {
    if (!this.isOn) return;
    const { isBlow } = this;
    this.takes = [];
    this.loops = false;
    this.cues = [];
    this.bars.className = "";
    this.cam.camera.minZ = this.near;
    document.body.classList.remove("cinema");
    this.cam.setShot(null, !isBlow); // after a blow it glides back
  }

  /** Every drawn frame. @param dt real seconds */
  update(dt: number): void {
    if (!this.isOn) return;
    this.time += dt;
    while (this.cues[0] && this.time >= this.cues[0].at) this.cues.shift()?.go();
    if (this.isFresh) {
      this.isFresh = false;
      this.takes[0].start?.();
    }
    if (this.time >= this.takes[0].seconds) {
      const done = this.takes.shift() as Take;
      this.time = Math.min(0.05, this.time - done.seconds);
      for (const c of this.cues) c.at -= done.seconds;
      if (this.loops) this.takes.push(done);
      if (!this.isOn) {
        this.takes = [done]; // so that stop() knows what it was
        return this.stop();
      }
      this.takes[0].start?.();
    }
    const now = this.takes[0];
    const t = Math.min(1, this.time / now.seconds);
    this.cam.setShot({ from: now.from(t), to: now.to(t), fov: now.fov }, true);
  }
}
