// TRACK — the recorded turns (or positions) of one bone in one clip, and how to read them at any moment.

export class Track {
  /**
   * @param times seconds, going up
   * @param values `size` numbers per time: 4 for a rotation, 3 for a position
   */
  constructor(private readonly times: Float32Array, private readonly values: Float32Array, private readonly size: 3 | 4) {}

  /** Writes the value at `time` into `out`. */
  read(time: number, out: Float32Array): Float32Array {
    const { times, values, size } = this;
    let low = 0;
    let high = times.length - 1;
    if (time <= times[0]) high = 0;
    else if (time >= times[high]) low = high;
    else
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (times[middle] <= time) low = middle;
        else high = middle;
      }
    const t = high === low || high === 0 ? 0 : (time - times[low]) / (times[high] - times[low]);
    const a = low * size;
    const b = high * size;
    // q and -q are the same rotation. Go the short way around.
    let sign = 1;
    if (size === 4 && values[a] * values[b] + values[a + 1] * values[b + 1] + values[a + 2] * values[b + 2] + values[a + 3] * values[b + 3] < 0) sign = -1;
    let length = 0;
    for (let i = 0; i < size; i++) {
      out[i] = values[a + i] * (1 - t) + values[b + i] * sign * t;
      length += out[i] * out[i];
    }
    if (size === 4) {
      length = Math.sqrt(length) || 1;
      for (let i = 0; i < 4; i++) out[i] /= length;
    }
    return out;
  }
}
