// CLIPS — every recorded animation, by bone name, so any body with this skeleton can use it.

import type { AnimationGroup } from "../core/babylonModels";
import { Track } from "../hero/track";

export interface Clip {
  length: number;
  turns: Map<string, Track>;
  places: Map<string, Track>;
}

/** Takes the recorded rotations out of a Babylon animation, so we can read them at any moment we like. */
export function readClip(group: AnimationGroup): Clip {
  const clip: Clip = { length: 0, turns: new Map(), places: new Map() };
  for (const { target, animation } of group.targetedAnimations) {
    const bone = (target as { name: string }).name;
    const keys = animation.getKeys();
    const times = Float32Array.from(keys, (k) => k.frame / animation.framePerSecond);
    clip.length = Math.max(clip.length, times[times.length - 1]);
    if (animation.targetProperty === "rotationQuaternion") {
      clip.turns.set(bone, new Track(times, Float32Array.from(keys.flatMap(({ value: q }) => [q.x, q.y, q.z, q.w])), 4));
    } else if (animation.targetProperty === "position") {
      clip.places.set(bone, new Track(times, Float32Array.from(keys.flatMap(({ value: p }) => [p.x, p.y, p.z])), 3));
    }
  }
  return clip;
}
