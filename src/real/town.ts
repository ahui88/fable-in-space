// TOWN — the street notices you: passers-by, people with names, and the Company with its stopwatch.
import { GATE, NERVES, type Standing } from "../config/townReactionData";
import type { Scene, ShadowGenerator, Vector3 } from "../core/babylon";
import type { PeopleModels } from "../people/peopleModels";
import type { Townsperson } from "../people/townsperson";
import type { House } from "../world/house";
import { FolkNerves } from "./folkNerves";
import { realLook } from "./look";
import { LunchSign } from "./lunchSign";
import { Passersby, type Street } from "./passersby";

/** What's going on, straight from the game. */
export interface News {
  isHere: boolean;
  isTalking: boolean;
  hour: number;
  hero: Vector3;
  camera: Vector3;
  ahead: Vector3;
  isFighting: boolean;
  foes: readonly { position: Vector3; kind: string }[];
  /** How hot the blaster is: it goes up with every shot. */
  heat: number;
  /** -100 evil .. 100 good */
  good: number;
  folk: Iterable<Townsperson>;
}

export const standingOf = (good: number): Standing => (good >= NERVES.lovedFrom ? "loved" : good <= NERVES.fearedFrom ? "feared" : "nobody");

export class Town {
  readonly passersby: Passersby;
  readonly sign: LunchSign;
  private readonly folk = new FolkNerves();
  private shots = 0;
  private heat = 0;
  private foes = 0;

  constructor(people: PeopleModels, scene: Scene, shadows: ShadowGenerator, private readonly houses: readonly House[], onSign: () => void) {
    this.passersby = new Passersby(people);
    this.passersby.hideouts.isOpen = (house) => houses.some((h) => h.house === house && h.isShown);
    this.sign = new LunchSign(scene, shadows, onSign);
  }

  update(dt: number, news: News): void {
    const { hero, isFighting, isHere, heat } = news;
    const foes = news.foes.filter((f) => f.kind !== "dummy").map((f) => ({ x: f.position.x, z: f.position.z }));
    this.shots = heat > this.heat + 1e-4 ? NERVES.shot.seconds : Math.max(0, this.shots - dt);
    this.heat = heat;
    const scored = isFighting && foes.length < this.foes;
    this.foes = foes.length;
    const street: Street = { hero, camera: news.camera, ahead: news.ahead, foes, isYard: isFighting && hero.z > GATE.z && foes.every((f) => f.z > GATE.z), danger: isFighting || foes.length > 0 || this.shots > 0, scored, standing: standingOf(news.good), sign: this.sign.spot, folk: [...news.folk].map((f) => ({ x: f.at.x, z: f.at.z })) };
    this.passersby.update(dt, isHere, news.hour, street);
    if (isHere) this.folk.update(dt, news.folk, street, (p) => this.houses.some((h) => h.isShown && h.holds(p.at)));
    this.sign.update(dt, isFighting && isHere, isHere && realLook.on && !news.isTalking, hero, { at: news.camera, ahead: news.ahead });
  }
}
