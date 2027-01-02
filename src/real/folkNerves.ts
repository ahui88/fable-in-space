// FOLK NERVES — the townspeople with names stay where you can find them. But they duck, cheer or put their hands up, too.
import type { Feeling } from "../config/faceData";
import type { PersonId } from "../config/storyData";
import { FEARLESS, NERVES } from "../config/townReactionData";
import type { Move } from "../people/crowd";
import { between } from "../people/random";
import type { Townsperson } from "../people/townsperson";
import { realLook } from "./look";
import type { Street } from "./passersby";

interface Mind {
  /** Seconds until they get it. Below 0: they do. */
  flinch: number;
  quiet: number;
  wait: number;
  /** Seconds of applause left. */
  claps: number;
  hands: number;
  rests: number;
  move: Move;
  next: number;
}
/** They have work to do: hands up this long at most, then you're old news for a while. Seconds. */
const HANDS = { most: 3.5, rest: 25 };

export class FolkNerves {
  private readonly minds = new Map<PersonId, Mind>();

  /** @param isIndoors people behind a counter have a wall between them and the trouble */
  update(dt: number, folk: Iterable<Townsperson>, street: Street, isIndoors: (p: Townsperson) => boolean): void {
    for (const p of folk) {
      p.alarm = null;
      let m = this.minds.get(p.id);
      if (!realLook.on || !p.canBeAlarmed || isIndoors(p)) {
        // Busy with something else, a talk for instance. By then it's over.
        if (m) [m.wait, m.claps, m.hands, m.quiet] = [0, 0, 0, 1];
        continue;
      }
      if (!m) this.minds.set(p.id, (m = { flinch: -1, quiet: 99, wait: 0, claps: 0, hands: 0, rests: 0, move: "Cower", next: 0 }));
      this.think(dt, p, m, street);
    }
  }

  private think(dt: number, p: Townsperson, m: Mind, { hero, foes, danger, scored, standing }: Street): void {
    const far = (q: { x: number; z: number }) => Math.hypot(q.x - p.at.x, q.z - p.at.z);
    const isNear = danger && [hero, ...foes].some((q) => far(q) < (foes.length ? NERVES.alarm : NERVES.shot.near));
    const threat = standing === "feared" || foes.length === 0 ? hero : foes.reduce((a, b) => (far(a) < far(b) ? a : b));
    const set = (move: Move, look: { x: number; z: number }, feeling: Feeling) => void (p.alarm = { move, look: { x: look.x, z: look.z }, feeling });
    m.rests = Math.max(0, m.rests - dt);

    if (isNear) {
      if (m.quiet > 0.5 && m.wait === 0) {
        m.flinch = between(Math.random, ...NERVES.flinch);
        m.wait = between(Math.random, ...NERVES.quiet[standing === "loved" ? "loved" : "nobody"]);
      }
      m.quiet = 0;
    } else m.quiet += dt;

    if (m.wait > 0) {
      m.flinch -= dt;
      if (m.flinch > 0) return;
      if (m.quiet > m.wait) {
        m.wait = 0;
        m.claps = standing === "loved" && far(hero) < NERVES.applause ? between(Math.random, ...NERVES.look.loved) : 0;
      } else if (FEARLESS.includes(p.id)) return set("FoldArms", threat, "annoyed");
      else if (standing === "loved" && far(threat) > NERVES.tooClose.loved) {
        m.next -= dt;
        if (scored) [m.move, m.next] = ["Cheer", 3];
        else if (m.next < 0 || m.move === "Cower") [m.move, m.next] = [Math.random() < 0.5 ? "Cheer" : "Clap", between(Math.random, ...NERVES.watch)];
        return set(m.move, hero, m.move === "Cheer" ? "laugh" : "happy");
      } else {
        m.move = "Cower";
        return set("Cower", threat, "worried");
      }
    }
    if (m.claps > 0) {
      m.claps -= dt;
      return set("Clap", hero, "happy");
    }
    // A feared one, and no fight at all
    if (standing !== "feared" || FEARLESS.includes(p.id)) return void (m.hands = 0);
    if (m.hands > 0) {
      m.hands -= dt;
      if (m.hands <= 0 || far(hero) > NERVES.handsDown) [m.hands, m.rests] = [0, HANDS.rest];
      else set("HandsUp", hero, "shocked");
    } else if (m.rests === 0 && far(hero) < NERVES.handsUp) m.hands = HANDS.most;
  }
}
