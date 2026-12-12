/**
 * Wheel fairness (spec v0.139, D10 / D14). Pure: no runtime imports, and nothing about how the wheel is drawn or animated.
 *
 * Winner first: ONE unbiased draw over every eligible track decides the result; the other sectors
 * are decoys chosen afterwards for display only, so filtering duplicate titles out of them changes
 * no track's chance. The winner's sector and the wheel's start angle are independent uniform draws,
 * so the resting wheel gives nothing away.
 */

/** Uniform integer in [0, 2^32). */
export type Uint32Source = () => number;

/** `crypto.getRandomValues`; `Math.random` only where crypto is missing. */
export function cryptoSource(): number {
  const c = (globalThis as { crypto?: { getRandomValues?: (array: Uint32Array) => Uint32Array } }).crypto;
  if (c && typeof c.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0];
  }
  return Math.floor(Math.random() * 4294967296);
}

/** Uniform integer in [0, n) by rejection sampling (no modulo bias). 0 when n < 2. */
export function randomInt(n: number, src: Uint32Source): number {
  const size = Math.floor(n);
  if (!(size > 1)) return 0;
  const limit = Math.floor(4294967296 / size) * size;
  for (let tries = 0; tries < 64; tries++) {
    const x = src() >>> 0;
    if (x < limit) return x % size;
  }
  // A source stuck in the rejected tail (never with a real one): still in range.
  return (src() >>> 0) % size;
}

/** No wheel under this many eligible tracks. */
export const WHEEL_MIN = 3;
/** A station with fewer eligible tracks than this widens the wheel to All music (D15). */
export const WHEEL_WIDEN_BELOW = 8;

export interface WheelEntry {
  id: string;
  /** `titleKey` of the track: two entries with one key never share a wheel. */
  key: string;
}

export interface WheelDraw {
  winnerId: string;
  /** Sector order, clockwise from sector 0. */
  shownIds: readonly string[];
  /** Index of `winnerId` in `shownIds`; uniform over the sectors. */
  winnerIndex: number;
  /** Degrees, uniform in [0, 360), independent of the winner. */
  startAngle: number;
  /** Uniform in [-0.35, 0.35], fraction of one sector, cosmetic. */
  jitter: number;
}

function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}

/**
 * Draw a wheel of up to `sectors` distinct titles from `eligible`. `null` under `WHEEL_MIN` entries.
 * The wheel has fewer sectors when fewer distinct titles exist.
 */
export function drawWheel(eligible: readonly WheelEntry[], sectors: number, src: Uint32Source): WheelDraw | null {
  if (eligible.length < WHEEL_MIN) return null;
  // The one draw that matters: uniform over the whole eligible set.
  const winnerAt = randomInt(eligible.length, src);
  const winner = eligible[winnerAt];
  const want = Math.max(0, Math.floor(sectors) - 1);

  // Decoys: a partial Fisher-Yates walk over the rest, skipping titles already on the wheel.
  const rest: WheelEntry[] = [];
  for (let i = 0; i < eligible.length; i++) if (i !== winnerAt) rest.push(eligible[i]);
  const keys = new Set<string>([winner.key]);
  const decoys: string[] = [];
  for (let i = 0; i < rest.length && decoys.length < want; i++) {
    const j = i + randomInt(rest.length - i, src);
    const picked = rest[j];
    rest[j] = rest[i];
    rest[i] = picked;
    if (keys.has(picked.key)) continue;
    keys.add(picked.key);
    decoys.push(picked.id);
  }

  const count = decoys.length + 1;
  const winnerIndex = randomInt(count, src);
  const shownIds = [...decoys.slice(0, winnerIndex), winner.id, ...decoys.slice(winnerIndex)];
  const startAngle = ((src() >>> 0) / 4294967296) * 360;
  const jitter = ((src() >>> 0) / 4294967296) * 0.7 - 0.35;
  return { winnerId: winner.id, shownIds, winnerIndex, startAngle, jitter };
}

/**
 * Rotation (degrees, clockwise) at which the winner rests under the pointer at 3 o'clock.
 * At rotation 0 sector `i` spans `[i*s, (i+1)*s)` clockwise from the pointer; its label sits on the
 * spoke at `(i + 0.5) * s`. Always at least `turns` full turns past `startAngle`.
 */
export function finalAngle(draw: WheelDraw, turns: number): number {
  const s = 360 / draw.shownIds.length;
  return draw.startAngle + turns * 360 + mod(-(draw.winnerIndex + 0.5 + draw.jitter) * s - draw.startAngle, 360);
}
