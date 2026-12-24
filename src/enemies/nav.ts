// ─────────────────────────────────────────────────────────────────────────────
// NAVIGATION — how walkers find their way around walls and up ramps.
//
// When the level loads, we lay a grid of points over every floor (ground,
// platforms, bridge) and connect neighbors you can walk between. To reach the
// hero, an enemy goes straight if it can. Otherwise it searches the grid for
// the shortest way, like a map app does with streets.
//
// It's built by looking at the level itself, so new levels need no extra work.
// ─────────────────────────────────────────────────────────────────────────────

import { Vector3 } from "../core/babylon";
import { LAYER, type WorldRays } from "../core/physics";

interface Node {
  at: Vector3;
  /** `roomy`: the boss fits through too. */
  links: { to: number; cost: number; roomy: boolean }[];
}

const SPACING = 3;
/** Half the width an enemy needs to fit through. */
const HALF_WIDTH = 0.5;
/** The same for the boss, and the headroom he needs. */
const BIG = { halfWidth: 1, height: 3.25 };
/** Floor height may change this much between samples half a meter apart: ramps yes, ledges no. */
const MAX_STEP = 0.3;

export class Navigation {
  private nodes: Node[] = [];

  constructor(private readonly rays: WorldRays, halfSize: number, center = Vector3.Zero()) {
    const byCell = new Map<string, number[]>();
    const n = Math.floor(halfSize / SPACING);
    for (let i = -n; i <= n; i++) {
      for (let k = -n; k <= n; k++) {
        const x = center.x + i * SPACING;
        const z = center.z + k * SPACING;
        const here: number[] = [];
        const top = this.floorBelow(new Vector3(x, 20, z), 40);
        if (top) here.push(this.addNode(top));
        // Under a bridge there is a second floor. (Points inside solid blocks end up
        // here too, but nothing outside can connect to them.)
        const under = top && top.y > 2.2 ? this.floorBelow(new Vector3(x, 1.8, z), 4) : null;
        if (under) here.push(this.addNode(under));
        byCell.set(`${i},${k}`, here);
        for (const [di, dk] of [[-1, 0], [0, -1], [-1, -1], [-1, 1]]) {
          for (const a of here) for (const b of byCell.get(`${i + di},${k + dk}`) ?? []) this.link(a, b);
        }
      }
    }
  }

  /**
   * The next point to walk to on the way from a to b. Null if there is no way at all.
   * @param big plan for the boss: wider ways, with headroom
   */
  next(a: Vector3, b: Vector3, big = false): Vector3 | null {
    const goal = this.floorBelow(b.add(new Vector3(0, 0.5, 0)), 8) ?? b;
    if (this.canWalk(a, goal, big)) return goal;

    const ends = new Map(this.reachable(goal, big).map((i) => [i, Vector3.Distance(this.nodes[i].at, goal)]));
    const best = new Map<number, number>();
    const cameFrom = new Map<number, number>();
    const open: { node: number; cost: number }[] = [];
    for (const i of this.reachable(a, big)) {
      const cost = Vector3.Distance(a, this.nodes[i].at);
      best.set(i, cost);
      open.push({ node: i, cost });
    }
    let finish = -1;
    let finishCost = Infinity;
    while (open.length > 0) {
      // A few hundred points at most, so simply picking the cheapest is fast enough.
      let pick = 0;
      for (let i = 1; i < open.length; i++) if (open[i].cost < open[pick].cost) pick = i;
      const { node, cost } = open.splice(pick, 1)[0];
      if (cost >= finishCost) break;
      if (cost > (best.get(node) ?? Infinity)) continue;
      const toGoal = ends.get(node);
      if (toGoal !== undefined && cost + toGoal < finishCost) {
        finish = node;
        finishCost = cost + toGoal;
      }
      for (const l of this.nodes[node].links) {
        if (big && !l.roomy) continue;
        const c = cost + l.cost;
        if (c >= (best.get(l.to) ?? Infinity)) continue;
        best.set(l.to, c);
        cameFrom.set(l.to, node);
        open.push({ node: l.to, cost: c });
      }
    }
    if (finish < 0) return null;

    const path = [finish];
    for (let from = cameFrom.get(finish); from !== undefined; from = cameFrom.get(from)) path.unshift(from);
    // Cut corners: head for the farthest point of the first few we can walk straight to.
    for (let i = Math.min(4, path.length - 1); i > 0; i--) {
      if (this.canWalk(a, this.nodes[path[i]].at, big)) return this.nodes[path[i]].at;
    }
    return this.nodes[path[0]].at;
  }

  /** Can a walker go straight from a to b? Nothing in the way, and floor all along. */
  canWalk(a: Vector3, b: Vector3, big = false): boolean {
    const way = b.subtract(a);
    const flat = Math.hypot(way.x, way.z);
    if (flat < 0.01) return Math.abs(way.y) < 0.5;
    if (Math.abs(way.y) > flat * 0.6) return false; // steeper than any ramp
    const half = big ? BIG.halfWidth : HALF_WIDTH;
    const side = new Vector3((-way.z / flat) * half, 0, (way.x / flat) * half);
    const up = new Vector3(0, 0.6, 0);
    for (const s of [0, 1, -1]) {
      const shift = up.add(side.scale(s));
      const wall = this.rays.cast(a.add(shift), b.add(shift), LAYER.world);
      if (wall && wall.normal.y < 0.6) return false;
      const head = new Vector3(0, BIG.height - 0.6, 0);
      if (big && this.rays.cast(a.add(shift).add(head), b.add(shift).add(head), LAYER.world)) return false;
    }
    const samples = Math.ceil(flat / 0.5);
    let height = a.y;
    for (let i = 1; i <= samples; i++) {
      const p = a.add(way.scale(i / samples));
      const floor = this.floorBelow(new Vector3(p.x, height + 0.6, p.z), 1.4);
      if (!floor || Math.abs(floor.y - height) > MAX_STEP) return false;
      height = floor.y;
    }
    return Math.abs(height - b.y) < 0.5;
  }

  /** Up to 5 nearby grid points you can walk to from here. */
  private reachable(from: Vector3, big: boolean): number[] {
    const near = this.nodes
      .map((n, i) => ({ i, d: Vector3.DistanceSquared(n.at, from) }))
      .filter((n) => n.d < 49)
      .sort((x, y) => x.d - y.d);
    const found: number[] = [];
    for (const { i } of near) {
      if (this.canWalk(from, this.nodes[i].at, big)) found.push(i);
      if (found.length >= 5) break;
    }
    return found;
  }

  private floorBelow(from: Vector3, depth: number): Vector3 | null {
    // A ray can slip through the exact seam between two blocks, so try again a little to the side.
    for (const nudge of [0, 0.04]) {
      const start = from.add(new Vector3(nudge, 0, nudge));
      const hit = this.rays.cast(start, start.add(new Vector3(0, -depth, 0)), LAYER.world);
      if (hit && hit.normal.y > 0.6) return new Vector3(from.x, hit.point.y, from.z);
    }
    return null;
  }

  private addNode(at: Vector3): number {
    return this.nodes.push({ at, links: [] }) - 1;
  }

  private link(a: number, b: number): void {
    const from = this.nodes[a].at;
    const to = this.nodes[b].at;
    // Check both directions: a ray that starts inside a block doesn't notice it.
    if (!this.canWalk(from, to) || !this.canWalk(to, from)) return;
    const cost = Vector3.Distance(from, to);
    const roomy = this.canWalk(from, to, true) && this.canWalk(to, from, true);
    this.nodes[a].links.push({ to: b, cost, roomy });
    this.nodes[b].links.push({ to: a, cost, roomy });
  }
}
