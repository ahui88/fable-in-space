// LAKE DATA — the lifelike Golden Exit: water that dances, light, and the floor that mirrors.
// Decided 2027-01-01 (Anthony): a casino by a lake, with some influence from the Bellagio in Las Vegas, and
// "make the fountains on both sides be an arch shooting over to each other".
// Meters, from the casino's own middle: x right, y up, z north. Shapes and baked light: scripts/casino/.

export const LAKE = {
  /** The two long pools beside the red carpet. Middle, width and length of the water. */
  pools: { x: 12.2, z: -24, width: 7.2, length: 13, level: 0.46 },
  /** The arch: ropes of water that leap from each pool into the other, over your head. */
  arch: {
    /** Where along the carpet. The same places as in scripts/casino/casino.py. */
    at: [-30.2, -26.6, -25.6, -22.9, -21.9, -18.3],
    /** They start and land this far from the middle of the carpet. */
    from: 9.5,
    /** From one side, and from the other: they cross without touching. */
    apart: 0.17,
    height: 4.75,
    thick: 0.030,
  },
  /** The tall jets at the back of the pools. */
  tall: { x: 13.7, height: [2.6, 5.4] as const },
  /** What the water does, one after the other. Each lasts this long. */
  dance: { seconds: 11, steps: ["tunnel", "chase", "tunnel", "answer", "fish"] as const },
  /** Round the Pit: (x, z), written by scripts/casino/light.py. They leap higher while you fight. */
  pitJets: [[14.09, 34.53], [13.73, 36.1], [11.29, 40.39], [10.07, 41.6], [-7.12, 43.55], [-13.73, 36.1], [-14.09, 34.53]] as const,
  pitHeight: { calm: 1.5, fight: 4.2 },
  /** The House is a face in falling water. */
  face: { z: 46.5, width: 10.6, bottom: 0.5, top: 7.75 },
  /** The rims you can hop over. Inside, the water comes to your knees. */
  rim: 0.62,
  /** The fountain in the middle of the casino: its basin, and the flower beds around it. */
  middle: { z: 1, basin: 1.98, beds: 2.5 },
};

/** The air by the lake: a violet night, and warm light from every window. */
export const LAKE_AIR = {
  background: [0.05, 0.03, 0.1] as [number, number, number],
  fog: { density: 0.0045, color: [0.17, 0.11, 0.23] as [number, number, number] },
  sky: { strength: 0.62, color: [0.56, 0.47, 0.76] as [number, number, number], ground: [0.46, 0.28, 0.24] as [number, number, number] },
  sun: { strength: 0.34, color: [0.78, 0.7, 1] as [number, number, number], direction: [-0.5, -0.9, 0.35] as [number, number, number] },
};
export const LAKE_LIGHT = {
  /** The color of every lamp, and how bright the light they throw is. */
  lamp: [1, 0.72, 0.42] as const,
  lamps: 1.35,
  sky: 1.2,
  /** How far lamps glow into the night. 1: as far as anywhere else. */
  halo: 2.2,
  exposure: 1.12,
  contrast: 1.1,
  saturation: -8,
  /** A quieter sky than today's look: the lamps are the stars here. */
  night: { top: "#080a1c", middle: "#271a48", horizon: "#6a3f68", below: "#1c1228", glow: "#b0607e", clouds: 0.4, cloudColor: "#7d4f7c", cloudShade: "#20163a", stars: 1 },
  planet: { colors: ["#3b3058", "#6a5488", "#a08ab4"] as [string, string, string], air: "#a894d0", ring: "#b5a596" },
  moon: { kind: "rock" as const, colors: ["#4c463f", "#8d8374", "#c9bda6"] as [string, string, string], air: "#8a7f90" },
  /** Two of these shine on people for real: the nearest. [x, y, z, power] */
  spots: [
    [0, 4.4, -24, 20], [-4.7, 3.2, -18.4, 26], [4.7, 3.2, -18.4, 26], [-9, 3, -18, 20], [9, 3, -18, 20], [0, 5, -13, 22],
    [-4.8, 3, -7.9, 24], [5, 3, -8.6, 24], [5.6, 3, 6.4, 24], [0, 3.4, 1, 20], [-12, 3, 6, 26], [-6, 4.6, 6, 22], [12, 3, 12.5, 24], [10.4, 2.8, -4, 22], [-10.4, 2.8, -6.6, 22], [0, 4.8, 13, 22],
    [-3.8, 4.6, 20.6, 24], [3.8, 4.6, 23.4, 24], [-9, 5, 30, 34], [9, 5, 30, 34], [0, 5, 34, 30], [-10, 5, 40, 34], [10, 5, 40, 34], [0, 4.4, 43.5, 46],
  ] as readonly (readonly [number, number, number, number])[],
  range: 10,
  /** High over the Pit: it shows the cliffs, and whoever stands in front of them. */
  arena: { at: [0, 11, 33], power: 1400, range: 46, color: [1, 0.8, 0.62] } as const,
};
