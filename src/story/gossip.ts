// GOSSIP — what people mutter when you walk by: rumors from other planets, and your prices.

import type { PersonId, PlanetId } from "../config/storyData";
import { PRICE_TALK, RUMORS, SHOP_IDS, SHOPS } from "../config/workData";
import type { StoryState } from "./story";

/** Everything people here could be saying right now. */
export function gossipHere(planet: PlanetId, s: StoryState, who?: PersonId): string[] {
  const rumors = RUMORS.filter((r) => r.on === planet && r.if(s)).flatMap((r) => r.lines);
  // Shopkeepers don't complain about shops. Professional courtesy.
  const isKeeper = SHOP_IDS.some((id) => SHOPS[id].keeper === who);
  const mine = isKeeper ? [] : SHOP_IDS.filter((id) => SHOPS[id].planet === planet && s.work.owns(id));
  return [...rumors, ...mine.flatMap((id) => PRICE_TALK[id][s.work.shops[id] ?? 1])];
}
