// TOWN DATA — buildings you can walk into. Numbers in meters. scripts/buildings/<name>.py models them with the same numbers.

/** The Last Straw: x out of the front door, z up the street, measured from the middle of its front wall. */
export const STRAW = {
  /** Where the middle of the front wall stands in the town. The front looks east, across the street. */
  at: [-9, 0, -2] as [number, number, number],
  halfWidth: 5.3,
  depth: 9.2,
  /** The floor and the porch are this high above the street. */
  floor: 0.16,
  porch: 2.0,
  /** Lamps on the ceiling and the stove: x, height, z. */
  lamps: [[-2.55, 2.7, 2.9], [-2.35, 2.7, -2.9], [-5.9, 2.45, -2.4], [-5.9, 2.45, 1.2]] as [number, number, number][],
  /** Lamps on the porch, for people who stand there at night. */
  porchLamps: [[0.45, 2.3, -1.45], [0.45, 2.3, 1.45]] as [number, number, number][],
  /** Behind the bar. */
  gus: { at: [-7.72, -0.55] as [number, number], yaw: Math.PI / 2 },
  /** The middle of the glass behind the bar. */
  mirror: [-8.965, 1.925, -0.835] as [number, number, number],
  /** Regulars. Seats are where their chairs are. `from`, `to`: hours they're in. */
  patrons: [
    { id: "patron1", at: [-3.19, 3.68] as [number, number], yaw: 2.21, sits: true, from: 10, to: 26 },
    { id: "patron2", at: [-6.02, -1.95] as [number, number], yaw: -Math.PI / 2 + 0.25, sits: false, from: 15, to: 25 },
    { id: "patron3", at: [-1.55, -3.05] as [number, number], yaw: -Math.PI / 2, sits: true, from: 17, to: 27 },
  ],
  /** How the swinging doors behave: how far they open, how stiff the spring is, how soon it gets tired. */
  doors: { half: 0.85, reach: 0.8, open: 1.45, spring: 46, drag: 2.6 },
  light: {
    /** Lamplight inside, and outside when it's dark. */
    lamps: 2.6,
    /** The lamps on the porch and over the sign, compared to those. */
    outside: 2.6,
    /** Daylight that comes in through windows. */
    day: 4.5,
    /** Outside, in the shade: scanned wood is darker than painted wood. */
    shade: 1.9,
    /** What the sun adds to that, when it shines. */
    sun: 0.16,
  },
};
