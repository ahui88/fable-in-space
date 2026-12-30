// TOWN DATA — buildings you can walk into. Numbers in meters. scripts/buildings/<name>.py models them with the same numbers.
import type { PersonId } from "./storyData";

type Two = [number, number];
type Three = [number, number, number];

/** A building with its door open. x goes out of the front door, z up the street, both from the middle of its front wall. */
export interface OpenHouse {
  /** What its files are called. */
  name: string;
  /** What stood there before you could walk in: a group in world/miningTown.ts. */
  old: string;
  /** Where the middle of the front wall stands in the town. */
  at: Three;
  /** On the other side of the street: its front looks west instead of east. */
  turned?: boolean;
  halfWidth: number;
  depth: number;
  /** The floor and the porch are this high above the street. */
  floor: number;
  porch: number;
  /** Half its width. "swing": on springs, like a saloon. "slide": into the wall, unless it sticks. "shop": glass, with a bell. */
  door: { kind: "swing" | "slide" | "shop"; half: number };
  /** Who it belongs to: where they stand now, and where they stood in the street. Nobody stands in the bunkhouse. */
  keeper?: { id: PersonId; at: Two; yaw: number; before: { at: Two; yaw: number } };
  /** Lamps, for people: x, height, z. Walls and furniture have theirs in the pictures of light. */
  lamps: Three[];
  /** Lamps on the porch, for people who stand there at night. */
  porchLamps: Three[];
  /** Colors: of the lamps themselves, of what they throw on people, and of what comes back from the floor. */
  colors: { lamp: Three; onPeople: Three; around: Three; below: Three };
  /** Customers. Seats are where their chairs are. `from`, `to`: hours they're in. "lies", "sleeps": `up` is how high the bed is. */
  patrons: { id: string; isWoman?: boolean; at: Two; yaw: number; does: "stands" | "sits" | "lies" | "sleeps"; up?: number; from: number; to: number }[];
  /** Where you wake up after a knockout: on the edge of a bed. */
  wake?: { at: Two; yaw: number; view: number };
  /** Clothes nobody is wearing. They turn to you while you aren't looking. */
  haunted?: Two;
  /** A mirror with a painted reflection: the middle of its glass. */
  mirror?: Three;
  light: {
    /** Lamplight inside. */
    lamps: number;
    /** The lamps outside, compared to those, when it's dark. */
    outside: number;
    /** Daylight that comes in through windows. */
    day: number;
    /** Outside, in the shade: scanned wood is darker than painted wood. */
    shade: number;
    /** What the sun adds to that, when it shines. */
    sun: number;
  };
}

/** How doors behave. */
export const DOORS = {
  /** How far they open, how stiff the spring is, how soon it gets tired. */
  swing: { reach: 0.8, open: 1.45, spring: 46, drag: 2.6 },
  shop: { reach: 1.0, open: 1.5, spring: 13, drag: 5.5 },
  /** From how far they see you, how far and how fast they slide, and where the right one gets stuck, for how long. */
  slide: { reach: 2.2, open: 0.93, speed: 3.4, jam: 0.46, stuck: 0.7 },
};

export const STRAW: OpenHouse = {
  name: "saloon",
  old: "old straw",
  at: [-9, 0, -2],
  halfWidth: 5.3,
  depth: 9.2,
  floor: 0.16,
  porch: 2.0,
  door: { kind: "swing", half: 0.85 },
  keeper: { id: "gus", at: [-7.72, -0.55], yaw: Math.PI / 2, before: { at: [-6.9, -2], yaw: Math.PI / 2 } },
  lamps: [[-2.55, 2.7, 2.9], [-2.35, 2.7, -2.9], [-5.9, 2.45, -2.4], [-5.9, 2.45, 1.2]],
  porchLamps: [[0.45, 2.3, -1.45], [0.45, 2.3, 1.45]],
  colors: { lamp: [1, 0.74, 0.44], onPeople: [1, 0.68, 0.38], around: [0.62, 0.42, 0.27], below: [0.17, 0.11, 0.07] },
  patrons: [
    { id: "patron1", at: [-3.19, 3.68], yaw: 2.21, does: "sits", from: 10, to: 26 },
    { id: "patron2", at: [-6.02, -1.95], yaw: -Math.PI / 2 + 0.25, does: "stands", from: 15, to: 25 },
    { id: "patron3", isWoman: true, at: [-1.55, -3.05], yaw: -Math.PI / 2, does: "sits", from: 17, to: 27 },
  ],
  mirror: [-8.965, 1.925, -0.835],
  light: { lamps: 2.6, outside: 2.6, day: 4.5, shade: 1.9, sun: 0.16 },
};

export const CLINIC: OpenHouse = {
  name: "clinic",
  old: "old clinic",
  at: [-9, 0, -14],
  halfWidth: 4.5,
  depth: 8.4,
  floor: 0.16,
  porch: 1.8,
  door: { kind: "slide", half: 0.9 },
  keeper: { id: "doc", at: [-4.5, 0.55], yaw: Math.PI / 2, before: { at: [-6.9, -14.6], yaw: Math.PI / 2 } },
  lamps: [[-2.1, 2.9, -2.3], [-2.1, 2.9, 2.3], [-6.0, 2.9, -2.3], [-6.2, 2.9, 2.2]],
  porchLamps: [[0.4, 2.3, -1.5], [0.4, 2.3, 1.5]],
  colors: { lamp: [0.86, 0.96, 1], onPeople: [0.88, 0.96, 1], around: [0.5, 0.54, 0.54], below: [0.2, 0.22, 0.2] },
  patrons: [
    { id: "patient1", at: [-2.1, -3.9], yaw: 0, does: "sits", from: 0, to: 24 },
    { id: "patient2", at: [-5.35, 2.27], yaw: Math.PI, does: "lies", up: 0.62, from: 0, to: 24 },
  ],
  wake: { at: [-2.46, 3.0], yaw: -Math.PI / 2, view: -1.15 },
  light: { lamps: 2.0, outside: 2.6, day: 4.5, shade: 1.6, sun: 0.16 },
};

export const STORE: OpenHouse = {
  name: "store",
  old: "old store",
  at: [9, 0, -10.5],
  turned: true,
  halfWidth: 4.9,
  depth: 8.8,
  floor: 0.16,
  porch: 1.7,
  door: { kind: "shop", half: 0.95 },
  keeper: { id: "nessa", at: [-7.3, -0.45], yaw: Math.PI / 2, before: { at: [6.9, -11], yaw: -Math.PI / 2 } },
  lamps: [[-2.6, 2.5, -3.6], [-2.6, 2.5, -0.5], [-2.2, 2.5, 2.6], [-5.2, 2.5, 2.2], [-6.1, 2.8, -1]],
  porchLamps: [[0.4, 2.2, -1.32], [0.4, 2.2, 1.32]],
  colors: { lamp: [1, 0.84, 0.62], onPeople: [1, 0.89, 0.74], around: [0.54, 0.48, 0.4], below: [0.18, 0.15, 0.12] },
  patrons: [
    { id: "shopper1", isWoman: true, at: [-2.75, -1.5], yaw: Math.PI, does: "stands", from: 8, to: 21 },
    { id: "shopper2", at: [-7.6, 3.05], yaw: -Math.PI / 2, does: "stands", from: 0, to: 24 },
  ],
  haunted: [-0.95, 3.1],
  light: { lamps: 2.3, outside: 2.6, day: 4.5, shade: 1.9, sun: 0.16 },
};

/** People in drawers. Two of them are open. */
export const BUNKHOUSE: OpenHouse = {
  name: "bunkhouse",
  old: "old bunkhouse",
  at: [-9, 0, 9.5],
  halfWidth: 4.0,
  depth: 7.8,
  floor: 0.16,
  porch: 2.1,
  door: { kind: "shop", half: 0.95 },
  lamps: [[-1.0, 2.8, 0], [-3.0, 2.8, 0], [-5.0, 2.8, 0], [-6.9, 2.8, 0]],
  porchLamps: [[0.4, 2.2, -1.32], [0.4, 2.2, 1.32]],
  colors: { lamp: [0.86, 0.96, 1], onPeople: [0.88, 0.96, 1], around: [0.42, 0.5, 0.56], below: [0.17, 0.2, 0.21] },
  patrons: [
    { id: "sleeper1", at: [-4.5, 2.33], yaw: 0, does: "sleeps", up: 0.41, from: 0, to: 24 },
    { id: "sleeper2", at: [-5.68, -2.75], yaw: Math.PI, does: "sleeps", up: 1.34, from: 0, to: 24 },
  ],
  light: { lamps: 2.0, outside: 2.6, day: 4.5, shade: 2.3, sun: 0.16 },
};

/** Twelve desks, three people, and a chair that nobody has an appointment with. */
export const OFFICE: OpenHouse = {
  name: "office",
  old: "old office",
  at: [9, 0, 5],
  turned: true,
  halfWidth: 5.8,
  depth: 9.6,
  floor: 0.16,
  porch: 2.0,
  door: { kind: "shop", half: 1.0 },
  keeper: { id: "pip", at: [-6.55, 0.48], yaw: Math.PI / 2, before: { at: [6.9, 5.2], yaw: -Math.PI / 2 } },
  lamps: [[-1.2, 3.3, -3.6], [-1.2, 3.3, 0], [-1.2, 3.3, 3.6], [-3.5, 3.3, -3.6], [-3.5, 3.3, 0], [-3.5, 3.3, 3.6], [-5.8, 3.3, 0], [-8, 3.1, 0]],
  porchLamps: [[0.4, 2.2, -1.38], [0.4, 2.2, 1.38]],
  colors: { lamp: [0.86, 0.96, 1], onPeople: [0.88, 0.96, 1], around: [0.46, 0.52, 0.58], below: [0.15, 0.18, 0.23] },
  patrons: [
    { id: "clerk1", at: [-1.92, -1.93], yaw: -Math.PI / 2, does: "sits", from: 0, to: 24 },
    { id: "clerk2", isWoman: true, at: [-3.82, 1.93], yaw: -Math.PI / 2, does: "sits", from: 0, to: 24 },
    { id: "clerk3", at: [-1.12, -1.5], yaw: Math.PI / 2, does: "stands", from: 0, to: 24 },
  ],
  light: { lamps: 2.0, outside: 2.6, day: 4.5, shade: 2.0, sun: 0.16 },
};

export const OPEN_HOUSES: readonly OpenHouse[] = [STRAW, CLINIC, STORE, BUNKHOUSE, OFFICE];

/** How far a house is turned, for whoever and whatever is in it. */
export const turnOf = (h: OpenHouse): number => (h.turned ? Math.PI : 0);
/** From the town's meters to the house's own, measured from its front door. */
export const toHouse = (h: OpenHouse, x: number, z: number): Two => (h.turned ? [h.at[0] - x, h.at[2] - z] : [x - h.at[0], z - h.at[2]]);
/** And back. */
export const toTown = (h: OpenHouse, [x, z]: readonly [number, number]): Two => (h.turned ? [h.at[0] - x, h.at[2] - z] : [h.at[0] + x, h.at[2] + z]);

/** Is this spot under one of their roofs? */
export const isIndoors = (h: OpenHouse, p: { x: number; z: number }): boolean => {
  const [x, z] = toHouse(h, p.x, p.z);
  return x < 0 && x > -h.depth && Math.abs(z) < h.halfWidth;
};
/** Is this spot on one of their floors or porches? The street's bumps end here. */
export const isOnFloor = (x: number, z: number): boolean => OPEN_HOUSES.some((h) => {
  const [a, b] = toHouse(h, x, z);
  return a < h.porch + 0.5 && a > -h.depth - 0.2 && Math.abs(b) < h.halfWidth + 0.1;
});
