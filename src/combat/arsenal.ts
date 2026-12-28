// ARSENAL (issue #53) — which blasters the hero owns, and which one he carries. Rules only.

import { FIRST_GUN, GUN_IDS, gunOf, type Gun, type GunId } from "../config/gunData";
import type { BountyId } from "../config/workData";

const isGun = (x: unknown): x is GunId => typeof x === "string" && (GUN_IDS as string[]).includes(x);

export class Arsenal {
  private own = new Set<GunId>([FIRST_GUN]);
  private carried: GunId = FIRST_GUN;

  constructor(ids: readonly GunId[] = []) {
    for (const id of ids) this.own.add(id);
  }

  get held(): GunId {
    return this.carried;
  }

  get gun(): Gun {
    return gunOf(this.carried);
  }

  /** Always in the same order, however you got them. */
  get owned(): GunId[] {
    return GUN_IDS.filter((id) => this.own.has(id));
  }

  has(id: GunId): boolean {
    return this.own.has(id);
  }

  /** A new one goes straight into his hand. @returns false if he had it already */
  add(id: GunId): boolean {
    if (this.own.has(id)) return false;
    this.own.add(id);
    this.carried = id;
    return true;
  }

  hold(id: GunId): boolean {
    if (!this.own.has(id)) return false;
    this.carried = id;
    return true;
  }

  /** @param steps 1 = the next one, -1 = the one before. @returns false if there's only one */
  turn(steps: number): boolean {
    const { owned } = this;
    if (owned.length < 2) return false;
    const at = owned.indexOf(this.carried) + Math.sign(steps);
    this.carried = owned[(at + owned.length) % owned.length];
    return true;
  }

  /** Bounties can earn you a gun. @returns the ones you should have, and don't */
  due(beaten: Partial<Record<BountyId, number>>): GunId[] {
    return GUN_IDS.filter((id) => {
      const { from } = gunOf(id);
      return from.by === "bounties" && !this.own.has(id) && from.ids.every((b) => (beaten[b] ?? 0) > 0);
    });
  }

  toJSON(): { own: GunId[]; held: GunId } {
    return { own: this.owned, held: this.carried };
  }

  /** Anything missing or strange keeps its starting value. */
  load(saved: unknown): void {
    if (typeof saved !== "object" || saved === null) return;
    const v = saved as { own?: unknown; held?: unknown };
    if (Array.isArray(v.own)) for (const id of v.own) if (isGun(id)) this.own.add(id);
    if (isGun(v.held)) this.hold(v.held);
  }
}
