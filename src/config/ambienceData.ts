// AMBIENCE DATA — what you hear in a place when nothing happens. Recordings: scripts/sounds/places.py

export type AmbienceId = "town" | "casino" | "office" | "ship" | "painted";
/** loud: 0..1. fade: how many seconds of each round overlap with the next. */
export const AMBIENCE: Record<AmbienceId, { loud: number; fade: number }> = {
  town: { loud: 0.5, fade: 2 },
  casino: { loud: 0.5, fade: 2 },
  office: { loud: 0.42, fade: 2 },
  ship: { loud: 0.45, fade: 2 },
  painted: { loud: 0.45, fade: 2 },
};
/** What the floor sounds like under your boots. */
export const FLOORS: Record<AmbienceId, "step" | "stepWood" | "stepStone" | "stepMetal"> = { town: "step", casino: "stepStone", office: "stepStone", ship: "stepMetal", painted: "step" };
