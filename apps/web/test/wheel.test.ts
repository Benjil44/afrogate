/**
 * Unit tests for the wheel draw (spec v0.139 D10 / D14, acceptance 23).
 * Run: `node --test apps/web/test/wheel.test.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WHEEL_MIN,
  WHEEL_WIDEN_BELOW,
  cryptoSource,
  drawWheel,
  finalAngle,
  randomInt,
  type Uint32Source,
  type WheelDraw,
  type WheelEntry,
} from '../src/lib/wheel.ts';

/** Seeded PRNG returning a uint32. */
function mulberry32(seed: number): Uint32Source {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

function chiSquare(counts: readonly number[], total: number): number {
  const expected = total / counts.length;
  return counts.reduce((sum, c) => sum + ((c - expected) * (c - expected)) / expected, 0);
}

function distinct(n: number): WheelEntry[] {
  return Array.from({ length: n }, (_, i) => ({ id: `t${i}`, key: `title ${i}` }));
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

test('constants', () => {
  assert.equal(WHEEL_MIN, 3);
  assert.equal(WHEEL_WIDEN_BELOW, 8);
});

test('acceptance 23: 187 ids, 100,000 seeded runs: winners and winner sectors are uniform (p = 0.001)', () => {
  const eligible = distinct(187);
  const index = new Map(eligible.map((e, i) => [e.id, i] as const));
  const src = mulberry32(20261212);
  const RUNS = 100_000;
  for (const sectors of [12, 8]) {
    const wins = new Array<number>(187).fill(0);
    const slots = new Array<number>(sectors).fill(0);
    for (let run = 0; run < RUNS; run++) {
      const draw = drawWheel(eligible, sectors, src);
      assert.ok(draw);
      wins[index.get(draw.winnerId) as number]++;
      slots[draw.winnerIndex]++;
    }
    // Critical values at p = 0.001: 186 dof = 255.5; 11 dof = 31.26; 7 dof = 24.32.
    assert.ok(chiSquare(wins, RUNS) < 255.5, `winner chi-square ${chiSquare(wins, RUNS)}`);
    assert.ok(chiSquare(slots, RUNS) < (sectors === 12 ? 31.26 : 24.32), `sector chi-square ${chiSquare(slots, RUNS)}`);
  }
});

test('duplicate titles keep their per-track odds (decoy filtering does not touch the winner draw)', () => {
  // 10 tracks share one title: together they must win 10/40 of the time.
  const eligible: WheelEntry[] = [
    ...Array.from({ length: 10 }, (_, i) => ({ id: `dup${i}`, key: 'famous singer' })),
    ...Array.from({ length: 30 }, (_, i) => ({ id: `u${i}`, key: `u ${i}` })),
  ];
  const src = mulberry32(7);
  let dupWins = 0;
  const RUNS = 40_000;
  for (let run = 0; run < RUNS; run++) {
    const draw = drawWheel(eligible, 12, src) as WheelDraw;
    if (draw.winnerId.startsWith('dup')) dupWins++;
  }
  const share = dupWins / RUNS;
  assert.ok(Math.abs(share - 0.25) < 0.01, `share ${share}`);
});

test('null under 3 entries; a wheel from 3', () => {
  const src = mulberry32(1);
  assert.equal(drawWheel([], 8, src), null);
  assert.equal(drawWheel(distinct(1), 8, src), null);
  assert.equal(drawWheel(distinct(2), 8, src), null);
  const draw = drawWheel(distinct(3), 8, src);
  assert.ok(draw);
  assert.equal(draw.shownIds.length, 3);
});

test('no two shown entries share a key; the winner is on the wheel at winnerIndex', () => {
  const eligible: WheelEntry[] = [];
  for (let i = 0; i < 199; i++) eligible.push({ id: `t${i}`, key: i < 33 ? 'famous singer' : `k${i % 60}` });
  const keyOf = new Map(eligible.map((e) => [e.id, e.key] as const));
  const src = mulberry32(99);
  for (let run = 0; run < 5000; run++) {
    const draw = drawWheel(eligible, run % 2 ? 12 : 8, src) as WheelDraw;
    const keys = draw.shownIds.map((id) => keyOf.get(id));
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(new Set(draw.shownIds).size, draw.shownIds.length);
    assert.equal(draw.shownIds[draw.winnerIndex], draw.winnerId);
    assert.equal(draw.shownIds.length, run % 2 ? 12 : 8);
    assert.ok(draw.startAngle >= 0 && draw.startAngle < 360);
    assert.ok(draw.jitter >= -0.35 && draw.jitter <= 0.35);
  }
});

test('the sector count shrinks to the number of distinct titles', () => {
  // 20 tracks, 5 distinct titles.
  const eligible = Array.from({ length: 20 }, (_, i) => ({ id: `t${i}`, key: `k${i % 5}` }));
  const src = mulberry32(5);
  for (let run = 0; run < 500; run++) {
    const draw = drawWheel(eligible, 12, src) as WheelDraw;
    assert.equal(draw.shownIds.length, 5);
  }
  // One title only: a wheel of one sector is still a valid draw result (the caller enforces the minimum).
  const same = Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, key: 'same' }));
  assert.equal((drawWheel(same, 8, src) as WheelDraw).shownIds.length, 1);
});

test('finalAngle rests the winner under the pointer, clockwise, for every index', () => {
  for (const count of [3, 5, 8, 12]) {
    const s = 360 / count;
    const shownIds = Array.from({ length: count }, (_, i) => `t${i}`);
    for (let winnerIndex = 0; winnerIndex < count; winnerIndex++) {
      for (const startAngle of [0, 17.3, 123.456, 359.9]) {
        for (const jitter of [-0.35, -0.1, 0, 0.2, 0.35]) {
          for (const turns of [0, 3, 4]) {
            const draw: WheelDraw = { winnerId: shownIds[winnerIndex], shownIds, winnerIndex, startAngle, jitter };
            const angle = finalAngle(draw, turns);
            assert.ok(angle >= startAngle + turns * 360 - 1e-9, 'never turns back');
            assert.ok(angle < startAngle + (turns + 1) * 360 + 1e-9, 'under one extra turn');
            // The winner's spoke, after rotation, measured from the pointer (0 degrees), in sectors.
            const spoke = mod((winnerIndex + 0.5) * s + angle + 180, 360) - 180;
            assert.ok(Math.abs(spoke / s) <= 0.35 + 1e-9, `off by ${spoke / s} sectors`);
            assert.ok(Math.abs(spoke / s + jitter) < 1e-6);
          }
        }
      }
    }
  }
});

test('randomInt: in range, no modulo bias, degenerate sizes', () => {
  const src = mulberry32(3);
  const counts = new Array<number>(3).fill(0);
  for (let i = 0; i < 60_000; i++) {
    const v = randomInt(3, src);
    assert.ok(v >= 0 && v < 3);
    counts[v]++;
  }
  assert.ok(chiSquare(counts, 60_000) < 13.82); // 2 dof, p = 0.001
  assert.equal(randomInt(1, src), 0);
  assert.equal(randomInt(0, src), 0);
  // A value in the rejected tail is thrown away, not folded in: with n = 3 the limit is 4294967295.
  const queue = [4294967295, 4];
  assert.equal(randomInt(3, () => queue.shift() as number), 1);
});

test('cryptoSource returns a uint32', () => {
  for (let i = 0; i < 20; i++) {
    const v = cryptoSource();
    assert.ok(Number.isInteger(v) && v >= 0 && v < 4294967296);
  }
});
