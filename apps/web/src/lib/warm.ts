/**
 * Warm next (spec v0.140 section 8A, D-21): the pure decisions behind buffering the track that Next
 * will play on the spare `<audio>` element. No runtime imports, no DOM: `node --test` runs it
 * (`apps/web/test/warm.test.ts`); `player.tsx` owns the elements and calls these.
 */

/** The current track is "safe" once this much is buffered ahead of the playhead (or it is buffered to its end). */
export const WARM_SAFE_AHEAD_S = 30;
/** A warm in progress is dropped while the current track has less than this ahead (it gets the bandwidth back). */
export const WARM_LOW_AHEAD_S = 10;
/** Queue / picks / station changes re-check the warm target after this quiet time (one timer). */
export const WARM_DEBOUNCE_MS = 1500;
/** Long mixes (and iOS) only warm metadata. */
export const WARM_LONG_S = 600;
/**
 * May an AUTOMATIC advance (a track ending, the end of an ad break, the skip after a failure) start
 * the warmed element instead of reusing the active one? Shipped `false` in v0.140: auto-advance keeps
 * the cold path (or the crossfade, which already swaps elements). Manual Next, picks and the wheel use
 * the warmed element. A REAL locked-phone check on Android and iOS is needed before this is turned on
 * (owner rule: music never stops on a locked phone; D-21 release gate).
 */
export const WARM_SWAP_ON_AUTO = false;

/** `HTMLMediaElement.buffered`, structurally. */
export interface Ranges {
  readonly length: number;
  start(index: number): number;
  end(index: number): number;
}

export interface Buffer {
  /** Seconds buffered ahead of the playhead in the range that contains it (0 if none). */
  ahead: number;
  /** That range ends within 1 s of the duration: the rest of the track is here. */
  full: boolean;
}

export function bufferOf(ranges: Ranges, at: number, duration: number): Buffer {
  for (let i = 0; i < ranges.length; i++) {
    const start = ranges.start(i);
    const end = ranges.end(i);
    if (at >= start - 0.5 && at <= end) {
      return { ahead: Math.max(0, end - at), full: Number.isFinite(duration) && duration > 0 && end >= duration - 1 };
    }
  }
  return { ahead: 0, full: false };
}

export function isSafe(buffer: Buffer): boolean {
  return buffer.full || buffer.ahead >= WARM_SAFE_AHEAD_S;
}

export function isLow(buffer: Buffer): boolean {
  return !buffer.full && buffer.ahead < WARM_LOW_AHEAD_S;
}

export interface WarmInput {
  /** `navigator.connection.saveData === true` (Data Saver): warming is off. */
  saveData: boolean;
  /** An ad break is playing. */
  ad: boolean;
  /** A crossfade is running (it uses both elements). */
  fading: boolean;
  wantPlay: boolean;
  /** The id Next would play (`peek(true)`), or null (stop, repeat, the current track). */
  target: string | null;
  /** The id on the standby element, or null when it is empty. */
  warm: string | null;
  /** A target whose warm load errored: not retried until the target changes. */
  skip: string | null;
  buffer: Buffer;
}

/** What `considerWarm` should do now (section 8A steps 1 to 4). */
export type WarmAction = 'keep' | 'clear' | 'start' | 'clear-start';

export function warmAction(input: WarmInput): WarmAction {
  // 1. Leave things as they are.
  if (input.saveData || input.ad || input.fading || !input.wantPlay) return 'keep';
  // 2. Nothing to warm, or the standby holds something else.
  const stale = input.warm !== null && input.warm !== input.target;
  const canStart = input.target !== null && input.target !== input.skip && isSafe(input.buffer);
  if (input.target === null) return input.warm !== null ? 'clear' : 'keep';
  if (stale) return canStart ? 'clear-start' : 'clear';
  // 3. Standby empty, the current track is safe: start.
  if (input.warm === null) return canStart ? 'start' : 'keep';
  // 4. Warming while the current track runs low: give the bandwidth back.
  return isLow(input.buffer) ? 'clear' : 'keep';
}

export interface SwapInput {
  /** The id on the standby element. */
  warm: string | null;
  /** The track `startTrack` was asked to start. */
  trackId: string;
  /** False for the session after a refused swap. */
  allowed: boolean;
  /** Element volume works (false on iOS): iOS never swaps. */
  supported: boolean;
  /** The start is automatic (a track ended, an ad break ended, a skip after a failure). */
  auto: boolean;
  /** Defaults to `WARM_SWAP_ON_AUTO`. */
  swapOnAuto?: boolean;
}

/** May `startTrack` start the warmed standby element instead of loading the track on the active one? */
export function canSwap(input: SwapInput): boolean {
  const onAuto = input.swapOnAuto ?? WARM_SWAP_ON_AUTO;
  return input.warm === input.trackId && input.allowed && input.supported && (!input.auto || onAuto);
}
