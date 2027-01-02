// SPACE DATA — what flying looks like in the lifelike version. Decided 2027-01-01 (Anthony picked "1: Real space").
// A black sky, one hard sun, huge planets with air you can see, gray rocks. Pictures of the planets: scripts/planets/.

/** Where the sunlight goes: from the left, a little from above. */
export const SUN_GOES = [0.75, -0.42, -0.1] as const;

export const SPACE_AIR = {
  background: [0, 0, 0] as [number, number, number],
  fog: { density: 0, color: [0, 0, 0] as [number, number, number] },
  // Next to nothing from the sky: shadows out here are dark. A breath of planet-light, so that you still see what's in them
  sky: { strength: 0.28, color: [0.72, 0.82, 1] as [number, number, number], ground: [0.55, 0.42, 0.36] as [number, number, number] },
  sun: { strength: 5, color: [1, 0.96, 0.9] as [number, number, number], direction: [...SUN_GOES] as [number, number, number] },
};

export type RealPlanetId = "overtime" | "casino" | "office";
/** The air of each, how thick it looks, and how bright its nights are. The painted planet stays painted. */
export const REAL_PLANETS: Record<RealPlanetId, { air: string; thick: number; night: number; ring?: string; turn: [number, number, number] }> = {
  overtime: { air: "#8fc0ff", thick: 0.85, night: 1.4, turn: [0.2, 2.4, 0.35] },
  casino: { air: "#a98aff", thick: 0.9, night: 2.2, ring: "#d9b070", turn: [0.15, 1.1, 0.3] },
  office: { air: "#a8ecff", thick: 1, night: 1.5, turn: [0.1, 0.75, 0.12] },
};
/** They turn this fast, radians a second. */
export const PLANET_TURNS = 0.004;

export const STARS = { sun: "#fff4e2", dust: 0.028 };

/** Flames and shots: the color in the middle, the color around it. */
export const PLASMA = {
  ship: ["#e8fbff", "#3f9dff"], foe: ["#fff0d0", "#ff5a1c"], mine: ["#f0ffff", "#38c8ff"], theirs: ["#fff2dc", "#ff3a18"],
} as const;

/** Asteroids. */
export const ROCKS = { shapes: 6, detail: { light: 10, medium: 16, full: 22 }, colors: ["#8f8a84", "#7c7a7a", "#98897a"], craters: 9 };
