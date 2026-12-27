// PASSERS-BY — people of the town who have somewhere to be. They walk up one side of the street and down the other.
import type { Look } from "../config/looks";
import { Vector3 } from "../core/babylon";
import { Figure } from "../people/crowd";
import type { PeopleModels } from "../people/peopleModels";
import { realLook } from "./look";

/** Two lanes, one inside the other, walked in opposite directions. */
const LANES = [{ x: 2.75, from: -21.5, to: -2.6, way: 1 }, { x: 1.35, from: -20.6, to: -3.4, way: -1 }];
const WALKERS: { name: string; lane: number; start: number; pace: number; woman: boolean; until: number }[] = [
  { name: "walker1", lane: 0, start: 0.05, pace: 1, woman: false, until: 24 },
  { name: "walker2", lane: 1, start: 0.3, pace: 0.96, woman: true, until: 21 },
  { name: "walker3", lane: 0, start: 0.62, pace: 0.94, woman: false, until: 22 },
  { name: "walker4", lane: 1, start: 0.8, pace: 1.05, woman: true, until: 20.5 },
  { name: "walker5", lane: 0, start: 0.36, pace: 1.04, woman: false, until: 24 },
];
/** Seconds to start or stop. */
const SOFT = 0.45;

interface Walker {
  figure: Figure;
  lane: number;
  /** Meters along the lane. */
  at: number;
  pace: number;
  go: number;
  until: number;
  waits: number;
}

export class Passersby {
  private walkers: Walker[] = [];

  constructor(people: PeopleModels) {
    for (const w of WALKERS) {
      const look: Look = { loose: true, body: w.woman ? "woman" : "man", skin: "#c98f6b", hair: "buzzed", hairColor: "#3a2a20", build: -0.6, age: 0, shirt: "#6a6a70", trousers: "#3c3a44", gloves: null, boots: "#2a2622", trim: "#2a2622", extras: [] };
      const figure = new Figure(people, look, w.name);
      figure.play("Walk");
      this.walkers.push({ figure, lane: w.lane, at: w.start * around(w.lane), pace: w.pace * (w.woman ? 1.295 : 1.402), go: 1, until: w.until, waits: 0 });
    }
  }

  update(dt: number, isHere: boolean, hour: number, hero: Vector3): void {
    for (const w of this.walkers) {
      const shows = w.figure.real?.isReady === true && isHere && realLook.on && hour > 5.8 && hour < w.until;
      w.figure.root.setEnabled(shows);
      if (!shows) continue;
      const [x, z, yaw] = place(w.lane, w.at);
      // Somebody in the way? Wait. Him again? Walk on when he moves.
      const ahead = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const blocks = (px: number, pz: number, far: number) => {
        const [dx, dz] = [px - x, pz - z];
        const along = dx * ahead.x + dz * ahead.z;
        return along > 0 && along < far && Math.abs(dx * ahead.z - dz * ahead.x) < 0.55;
      };
      const isBlocked = blocks(hero.x, hero.z, 1.5) || this.walkers.some((o) => o !== w && o.lane === w.lane && blocks(o.figure.root.position.x, o.figure.root.position.z, 1.7));
      w.go = Math.max(0, Math.min(1, w.go + ((isBlocked ? -1 : 1) * dt) / SOFT));
      w.at = (w.at + w.pace * w.go * dt) % around(w.lane);
      w.figure.root.position.set(x, 0, z);
      w.figure.root.rotation.y = yaw;
      if (w.go < 0.35) w.figure.play("Stand");
      else w.figure.play("Walk");
      if (Math.hypot(hero.x - x, hero.z - z) < 40) w.figure.update(dt);
    }
  }
}

const straight = (l: (typeof LANES)[number]) => l.to - l.from;
const around = (lane: number) => 2 * straight(LANES[lane]) + 2 * Math.PI * LANES[lane].x;
/** Where that is: x, z and which way they face. */
function place(lane: number, at: number): [number, number, number] {
  const l = LANES[lane];
  const [long, bend] = [straight(l), Math.PI * l.x];
  let s = l.way > 0 ? at : around(lane) - at;
  let out: [number, number, number];
  if (s < long) out = [-l.x, l.from + s, 0];
  else if ((s -= long) < bend) out = [-Math.cos(s / l.x) * l.x, l.to + Math.sin(s / l.x) * l.x, s / l.x];
  else if ((s -= bend) < long) out = [l.x, l.to - s, Math.PI];
  else {
    s -= long;
    out = [Math.cos(s / l.x) * l.x, l.from - Math.sin(s / l.x) * l.x, Math.PI + s / l.x];
  }
  return l.way > 0 ? out : [out[0], out[1], out[2] + Math.PI];
}
