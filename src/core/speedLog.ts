// SPEED LOG — how smooth the game ran, place by place, without anybody having to watch a number.
//
// An average hides what you feel: a game at 60 with a hitch every second feels worse than a steady
// 45. So frames are counted in buckets by how long they took, and the report also gives the slowest
// one in a hundred.

/** Milliseconds: the upper edge of each bucket. */
const EDGES = Array.from({ length: 60 }, (_, i) => 2 * 1.11 ** i);

export interface PlaceSpeed {
  place: string;
  seconds: number;
  average: number;
  /** Frames per second of the slowest 1 in 100. */
  low: number;
  /** Frames of over a tenth of a second: hitches you can see. */
  hitches: number;
  graphics: string;
}

export class SpeedLog {
  private places = new Map<string, { frames: number; seconds: number; hitches: number; buckets: number[]; graphics: string }>();
  private since = 0;

  frame(place: string, seconds: number, graphics: string): void {
    if (!(seconds > 0) || seconds > 2) return; // back from another window
    this.since += seconds;
    if (this.since < 4) return; // just loaded
    const key = `${place}|${graphics}`;
    let p = this.places.get(key);
    if (!p) this.places.set(key, (p = { frames: 0, seconds: 0, hitches: 0, buckets: EDGES.map(() => 0), graphics }));
    p.frames++;
    p.seconds += seconds;
    if (seconds > 0.1) p.hitches++;
    const i = EDGES.findIndex((e) => seconds * 1000 <= e);
    p.buckets[i < 0 ? EDGES.length - 1 : i]++;
  }

  /** Longest first. Places you only passed through don't count. */
  report(least = 5): PlaceSpeed[] {
    return [...this.places].filter(([, p]) => p.seconds >= least).map(([key, p]) => {
      let left = Math.max(1, p.frames / 100);
      let i = EDGES.length - 1;
      while (i > 0 && (left -= p.buckets[i]) > 0) i--;
      return { place: key.split("|")[0], seconds: p.seconds, average: p.frames / p.seconds, low: 1000 / EDGES[i], hitches: p.hitches, graphics: p.graphics };
    }).sort((a, b) => b.seconds - a.seconds);
  }

  clear(): void {
    this.places.clear();
  }
}
