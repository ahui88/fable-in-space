// CINEMA DATA — the big moments: who gets an entrance, how the last blow looks, and where the camera goes when a story ends.
// Decided 2027-01-01 (Anthony: "big moments with camera work", "Just build it"). Short, skippable, and off in the settings if you like.
// Places in meters from the middle of each place: x right, y up, z north.

export const ENTRANCE = {
  /** Seconds for each shot: his feet, his face, and you, over his shoulder. */
  shots: [1.25, 1.55, 0.85],
  /** When he stretches his arms. */
  roarAt: 1.15,
};
/** The blow lands (almost still), then he goes down: long enough to see him reach the floor. */
export const FINISH = { hit: { seconds: 0.13, pace: 0.08 }, falls: { seconds: 1.25, pace: 0.56 }, distance: 3.3, turn: 0.55, fov: 0.72 };

type Point = readonly [x: number, y: number, z: number];
export interface TourShot { from: readonly [Point, Point]; to: readonly [Point, Point]; seconds: number; fov?: number }
const TOWN: TourShot[] = [
  { from: [[2.4, 1.5, -20], [1.2, 2.6, -15.5]], to: [[-1, 2.6, 6], [-1, 3, 8]], seconds: 11, fov: 0.85 },
  { from: [[-15, 13, -27], [-7, 15.5, -30]], to: [[0, 2, 0], [1, 2, 4]], seconds: 13, fov: 0.8 },
  { from: [[3.4, 1.9, -2.6], [1.6, 2.3, -3.6]], to: [[0, 2.3, 2.5], [0, 2.5, 2.5]], seconds: 11, fov: 0.75 },
  { from: [[4, 4.5, 17], [-3, 5.5, 15.5]], to: [[0, 3, 36], [0, 4, 38]], seconds: 12 },
];
const CASINO: TourShot[] = [
  { from: [[0.6, 1.7, -28], [0, 5.2, -25.5]], to: [[0, 3.6, -14], [0, 4.6, -14]], seconds: 12, fov: 0.85 },
  { from: [[-8.5, 3.2, -12], [0.5, 3.9, -12]], to: [[0, 1.8, 2], [0, 2.2, 4]], seconds: 13 },
  { from: [[0, 7, 25.5], [0, 3.2, 29]], to: [[0, 3, 44], [0, 4.4, 46]], seconds: 12 },
];
const OFFICE: TourShot[] = [
  { from: [[-13, 4.6, -13], [9, 5.2, -13.5]], to: [[0, 3.4, 15], [0, 3.6, 15]], seconds: 13 },
  { from: [[0, 3.4, 25], [0, 2, 35]], to: [[0, 2.2, 45], [0, 2.6, 46]], seconds: 13, fov: 0.8 },
  { from: [[2.6, 1.7, 39.6], [1.1, 1.9, 40.4]], to: [[0, 1.7, 46], [0, 2, 46]], seconds: 12, fov: 0.7 },
  { from: [[-15.5, 3.2, -13], [-13.5, 3.5, -6.5]], to: [[-23, 4.4, -4], [-23, 4.6, -4]], seconds: 11, fov: 0.8 },
  { from: [[12, 2.6, 17], [4, 3.2, 19]], to: [[-12, 4.4, 21], [-12, 4.6, 21]], seconds: 12 },
  { from: [[5.5, 2, -30], [0.8, 8, -30.5]], to: [[0, 4.6, -20], [0, 7, -20]], seconds: 14, fov: 0.85 },
];
export const TOURS: Record<string, TourShot[]> = { overtime: TOWN, casino: CASINO, office: OFFICE };
