/**
 * Criterion 23 at unit level: drawWheel is uniform. Runs in Node (no browser) against the pure module
 * apps/web/src/lib/wheel.ts (spec 4.3: no runtime imports, no notion of the motion tier).
 * Skipped (not failed) when the module does not exist yet.
 */
import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const FILE = path.resolve(__dirname, '../../apps/web/src/lib/wheel.ts');
const exists = fs.existsSync(FILE);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0);
  };
}
/** Critical chi-square value at p = 0.001 (Wilson-Hilferty, z = 3.0902), a little conservative. */
function chi2Crit(df: number): number {
  const z = 3.0902;
  return df * Math.pow(1 - 2 / (9 * df) + z * Math.sqrt(2 / (9 * df)), 3);
}
function chi2(counts: number[], expected: number): number {
  return counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
}

interface Mod {
  drawWheel(e: { id: string; key: string }[], n: number, src: () => number): { winnerId: string; shownIds: string[]; winnerIndex: number; startAngle: number } | null;
}
async function load(): Promise<Mod> {
  return (await import('../../apps/web/src/lib/wheel')) as unknown as Mod;
}

test.describe('drawWheel uniformity (criterion 23)', () => {
  test.skip(!exists, 'apps/web/src/lib/wheel.ts does not exist yet (TODO: enable when the pure module lands)');

  for (const sectors of [12, 8]) {
    test(`187 distinct ids, ${sectors} sectors, 100,000 seeded runs: winners and winner sectors are uniform`, async () => {
      const { drawWheel } = await load();
      const eligible = Array.from({ length: 187 }, (_, i) => ({ id: `id${i}`, key: `k${i}` }));
      const src = mulberry32(0xc0ffee + sectors);
      const wins = new Map<string, number>();
      const sectorHits = new Array<number>(sectors).fill(0);
      const RUNS = 100_000;
      // Plain counters in the loop: a Playwright expect() per run (200,000 of them) took longer than 10 minutes.
      let misplaced = 0;
      let repeated = 0;
      for (let i = 0; i < RUNS; i++) {
        const d = drawWheel(eligible, sectors, src)!;
        wins.set(d.winnerId, (wins.get(d.winnerId) ?? 0) + 1);
        sectorHits[d.winnerIndex]++;
        if (d.shownIds[d.winnerIndex] !== d.winnerId) misplaced++;
        if (i < 200 && new Set(d.shownIds).size !== d.shownIds.length) repeated++;
      }
      expect(misplaced).toBe(0);
      expect(repeated).toBe(0);
      const counts = eligible.map((e) => wins.get(e.id) ?? 0);
      expect(chi2(counts, RUNS / 187)).toBeLessThan(chi2Crit(186));
      expect(chi2(sectorHits, RUNS / sectors)).toBeLessThan(chi2Crit(sectors - 1));
    });
  }

  test('duplicate titles never share a wheel and do not change per-track odds', async () => {
    const { drawWheel } = await load();
    const eligible = [
      ...Array.from({ length: 30 }, (_, i) => ({ id: `dup${i}`, key: 'famous singer' })),
      ...Array.from({ length: 30 }, (_, i) => ({ id: `u${i}`, key: `u${i}` })),
    ];
    const src = mulberry32(7);
    const wins = new Map<string, number>();
    const RUNS = 60_000;
    for (let i = 0; i < RUNS; i++) {
      const d = drawWheel(eligible, 12, src)!;
      wins.set(d.winnerId, (wins.get(d.winnerId) ?? 0) + 1);
      const keys = d.shownIds.map((id) => eligible.find((e) => e.id === id)!.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
    expect(chi2(eligible.map((e) => wins.get(e.id) ?? 0), RUNS / eligible.length)).toBeLessThan(chi2Crit(eligible.length - 1));
  });

  test('returns null under 3 eligible tracks', async () => {
    const { drawWheel } = await load();
    expect(drawWheel([{ id: 'a', key: 'a' }, { id: 'b', key: 'b' }], 8, mulberry32(1))).toBeNull();
  });

  test('the module has no notion of the motion tier (criterion 23)', () => {
    const text = fs.readFileSync(FILE, 'utf8');
    expect(text).not.toMatch(/tier|motion|reduced/i);
  });
});
