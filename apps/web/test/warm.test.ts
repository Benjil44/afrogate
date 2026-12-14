/**
 * Unit tests for warm next (spec v0.140 section 8A, D-21).
 * Run: `node --test --experimental-strip-types apps/web/test/warm.test.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WARM_SWAP_ON_AUTO, bufferOf, canSwap, isLow, isSafe, warmAction, type WarmInput } from '../src/lib/warm.ts';

function ranges(...pairs: [number, number][]) {
  return { length: pairs.length, start: (i: number) => pairs[i][0], end: (i: number) => pairs[i][1] };
}

function input(over: Partial<WarmInput>): WarmInput {
  return { saveData: false, ad: false, fading: false, wantPlay: true, target: 'b', warm: null, skip: null, buffer: { ahead: 60, full: false }, ...over };
}

test('bufferOf: the range around the playhead, and whether it reaches the end', () => {
  assert.deepEqual(bufferOf(ranges([0, 40]), 5, 40), { ahead: 35, full: true });
  assert.deepEqual(bufferOf(ranges([0, 20], [30, 50]), 10, 300), { ahead: 10, full: false });
  assert.deepEqual(bufferOf(ranges([30, 50]), 10, 300), { ahead: 0, full: false });
  assert.deepEqual(bufferOf(ranges(), 0, NaN), { ahead: 0, full: false });
});

test('safe at 30 s ahead or fully buffered; low under 10 s unless full', () => {
  assert.equal(isSafe({ ahead: 30, full: false }), true);
  assert.equal(isSafe({ ahead: 29, full: false }), false);
  assert.equal(isSafe({ ahead: 3, full: true }), true);
  assert.equal(isLow({ ahead: 9, full: false }), true);
  assert.equal(isLow({ ahead: 9, full: true }), false);
});

test('step 1: Data Saver, an ad, a crossfade or a pause leave things as they are', () => {
  for (const over of [{ saveData: true }, { ad: true }, { fading: true }, { wantPlay: false }]) {
    assert.equal(warmAction(input({ ...over, warm: 'x' })), 'keep');
    assert.equal(warmAction(input(over)), 'keep');
  }
});

test('step 2: no target clears; a different warm id clears (and restarts when safe)', () => {
  assert.equal(warmAction(input({ target: null, warm: 'b' })), 'clear');
  assert.equal(warmAction(input({ target: null })), 'keep');
  assert.equal(warmAction(input({ warm: 'x' })), 'clear-start');
  assert.equal(warmAction(input({ warm: 'x', buffer: { ahead: 5, full: false } })), 'clear');
});

test('step 3: starts only when the current track is safe and the target did not fail before', () => {
  assert.equal(warmAction(input({})), 'start');
  assert.equal(warmAction(input({ buffer: { ahead: 12, full: false } })), 'keep');
  assert.equal(warmAction(input({ buffer: { ahead: 2, full: true } })), 'start');
  assert.equal(warmAction(input({ skip: 'b' })), 'keep');
});

test('step 4: a warm in progress is dropped while the current track runs low', () => {
  assert.equal(warmAction(input({ warm: 'b', buffer: { ahead: 4, full: false } })), 'clear');
  assert.equal(warmAction(input({ warm: 'b', buffer: { ahead: 15, full: false } })), 'keep');
});

test('swap: manual starts of the warmed track swap; iOS and a refused swap never do', () => {
  const base = { warm: 'b', trackId: 'b', allowed: true, supported: true, auto: false };
  assert.equal(canSwap(base), true);
  assert.equal(canSwap({ ...base, trackId: 'c' }), false);
  assert.equal(canSwap({ ...base, allowed: false }), false);
  assert.equal(canSwap({ ...base, supported: false }), false);
});

test('swap on an automatic advance follows WARM_SWAP_ON_AUTO (shipped off until a locked-phone check)', () => {
  assert.equal(WARM_SWAP_ON_AUTO, false);
  const auto = { warm: 'b', trackId: 'b', allowed: true, supported: true, auto: true };
  assert.equal(canSwap(auto), false);
  assert.equal(canSwap({ ...auto, swapOnAuto: true }), true);
  assert.equal(canSwap({ ...auto, swapOnAuto: false }), false);
});
