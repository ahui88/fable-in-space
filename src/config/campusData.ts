// CAMPUS DATA — Head Office, the lifelike look: the happy campus. Decided 2027-01-01 (Anthony picked "C: Happy campus").
// White, glossy, pastel, with living walls and a smile on everything. A little too friendly.
// Shapes and baked light: scripts/campus/.

/** The air: clean. Extremely clean. */
export const CAMPUS_AIR = {
  background: [0.72, 0.84, 0.92] as [number, number, number],
  fog: { density: 0.0022, color: [0.8, 0.88, 0.93] as [number, number, number] },
  sky: { strength: 0.92, color: [0.95, 0.98, 1] as [number, number, number], ground: [0.74, 0.74, 0.76] as [number, number, number] },
  // Soft light from above. It's only there so that people stand on the floor and not over it
  sun: { strength: 0.5, color: [1, 0.97, 0.92] as [number, number, number], direction: [0.22, -1, 0.3] as [number, number, number] },
};
export const CAMPUS_SKY = { top: "#4f9fd8", middle: "#8cc6e8", horizon: "#dff0f4", below: "#c9d6d8", glow: "#fff2d8", clouds: 0.34, cloudColor: "#ffffff", cloudShade: "#b8cede", reach: 1.1 };

export const CAMPUS_LIGHT = {
  /** The color of things that shine, and how bright the light they throw is. */
  lamp: [1, 0.97, 0.95] as const,
  lamps: 1.4,
  sky: 1.0,
  halo: 0.7,
  exposure: 1.06,
  contrast: 1.12,
  saturation: 4,
  /** The sun in the parking lot, and how far from the glass front it changes, m. */
  outside: { sun: 1.7, door: -20.4, over: 7 },
};
