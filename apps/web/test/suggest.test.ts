/**
 * Unit tests for the Up next suggestions (spec v0.139 section 4.3; Appendix A step 3).
 * Run: `node --test apps/web/test/suggest.test.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggest, type SuggestInput, type SuggestTrack } from '../src/lib/suggest.ts';

/**
 * A library shaped like the live one: 145 in one category, three tiny categories, 51 untagged,
 * 10 long mixes (untagged), a block of duplicate titles and a few number-only titles.
 */
function library(): SuggestTrack[] {
  const tracks: SuggestTrack[] = [];
  for (let i = 0; i < 145; i++) {
    const dup = i < 33;
    tracks.push({
      id: `f${i}`,
      key: dup ? 'famous singer' : `foreign ${i}`,
      series: dup ? 'famous singer' : '',
      categories: ['foreign'],
      long: false,
      lettered: true,
      energy: (i % 5) + 1,
      bpm: 90 + (i % 60),
    });
  }
  tracks.push({ id: 'chill0', key: 'chill zero', series: '', categories: ['chill'], long: false, lettered: true, energy: 2, bpm: 96 });
  tracks.push({ id: 'party0', key: 'party zero', series: '', categories: ['party'], long: false, lettered: true });
  tracks.push({ id: 'party1', key: 'party one', series: '', categories: ['party'], long: false, lettered: true });
  tracks.push({ id: 'pop0', key: 'pop zero', series: '', categories: ['pop'], long: false, lettered: true });
  for (let i = 0; i < 10; i++) {
    tracks.push({ id: `long${i}`, key: `mix ${i}`, series: i < 5 ? 'rokoshaa vibes' : '', categories: [], long: true, lettered: true });
  }
  for (let i = 0; i < 41; i++) {
    tracks.push({ id: `u${i}`, key: i < 4 ? `${20 + i}` : `untagged ${i}`, series: '', categories: [], long: false, lettered: i >= 4 });
  }
  return tracks;
}

const LIB = library();
const BY_ID = new Map(LIB.map((t) => [t.id, t] as const));

function input(over: Partial<SuggestInput>): SuggestInput {
  return {
    tracks: LIB,
    currentId: 'f40',
    stationId: 'foreign',
    liked: new Set(),
    disliked: new Set(),
    unavailable: new Set(),
    recent: [],
    picks: [],
    slots: 5,
    salt: 1,
    ...over,
  };
}

function ids(over: Partial<SuggestInput>): string[] {
  return suggest(input(over)).items.map((item) => item.id);
}

const STATIONS = ['all', 'foreign', 'chill', 'party', 'pop'];
const CURRENTS = ['f40', 'f3', 'chill0', 'party1', 'long2', 'u10', 'u0'];

test('the library fixture has the live shape', () => {
  assert.equal(LIB.length, 200);
  assert.equal(new Set(LIB.map((t) => t.id)).size, 200);
});

test('never the current, a disliked, a picked or an unavailable id; never a repeated id', () => {
  const disliked = new Set(['f41', 'f42', 'f50', 'u10', 'long1', 'party0']);
  const unavailable = new Set(['f43', 'f60', 'u11', 'chill0']);
  const picks = ['f44', 'u12'];
  for (const stationId of STATIONS) {
    for (const currentId of CURRENTS) {
      for (let salt = 0; salt < 40; salt++) {
        const out = ids({ stationId, currentId, disliked, unavailable, picks, salt });
        assert.equal(new Set(out).size, out.length);
        for (const id of out) {
          assert.notEqual(id, currentId);
          assert.ok(!disliked.has(id), `disliked ${id}`);
          assert.ok(!unavailable.has(id), `unavailable ${id}`);
          assert.ok(!picks.includes(id), `picked ${id}`);
          assert.ok(BY_ID.has(id));
        }
      }
    }
  }
});

test('no two share a title key, and none shares the current track\'s or a pick\'s', () => {
  for (const stationId of STATIONS) {
    for (let salt = 0; salt < 60; salt++) {
      // current and one pick are both "famous singer" copies
      const out = ids({ stationId, currentId: 'f3', picks: ['f44'], salt });
      const keys = out.map((id) => (BY_ID.get(id) as SuggestTrack).key);
      assert.equal(new Set(keys).size, keys.length);
      assert.ok(!keys.includes('famous singer'));
      assert.ok(!keys.includes('foreign 44'));
    }
  }
  // with another current track at most one "famous singer" may appear
  for (let salt = 0; salt < 60; salt++) {
    const keys = ids({ salt }).map((id) => (BY_ID.get(id) as SuggestTrack).key);
    assert.ok(keys.filter((k) => k === 'famous singer').length <= 1);
  }
});

test('at most 1 long track after a song, at most 3 after a long one', () => {
  for (let salt = 0; salt < 80; salt++) {
    const afterSong = ids({ stationId: 'all', currentId: 'u10', salt });
    assert.ok(afterSong.filter((id) => (BY_ID.get(id) as SuggestTrack).long).length <= 1);
    const afterLong = ids({ stationId: 'all', currentId: 'long2', salt });
    assert.ok(afterLong.filter((id) => (BY_ID.get(id) as SuggestTrack).long).length <= 3);
  }
  // a long current track pulls its series in, still capped at 3
  const some = ids({ stationId: 'all', currentId: 'long2', salt: 3 });
  assert.ok(some.some((id) => id.startsWith('long')));
});

test('at most 2 liked tracks', () => {
  const liked = new Set(Array.from({ length: 40 }, (_, i) => `f${50 + i}`));
  for (let salt = 0; salt < 60; salt++) {
    const out = ids({ liked, salt });
    assert.ok(out.filter((id) => liked.has(id)).length <= 2);
  }
});

test('the wildcard is in the last slot only, outside the category, not long, not recent', () => {
  const recent = ['u20', 'u21', 'party0'];
  for (let salt = 0; salt < 60; salt++) {
    for (const slots of [2, 3, 4, 5]) {
      const { items, widened } = suggest(input({ slots, salt, recent }));
      assert.equal(widened, false);
      assert.equal(items.length, slots);
      items.forEach((item, index) => {
        const track = BY_ID.get(item.id) as SuggestTrack;
        if (index < slots - 1) {
          assert.equal(item.reason, 'close');
          assert.ok(track.categories.includes('foreign'));
        } else {
          assert.equal(item.reason, 'wildcard');
          assert.ok(!track.categories.includes('foreign'));
          assert.ok(!track.long);
          assert.ok(!recent.includes(item.id));
        }
      });
    }
    // one slot: never a wildcard
    const one = suggest(input({ slots: 1, salt })).items;
    assert.equal(one.length, 1);
    assert.equal(one[0].reason, 'close');
  }
});

test('All music: the wildcard shares no category with a tagged current track; any tagged track for an untagged one', () => {
  for (let salt = 0; salt < 60; salt++) {
    const tagged = suggest(input({ stationId: 'all', currentId: 'f40', salt })).items;
    const wild = tagged[tagged.length - 1];
    assert.equal(wild.reason, 'wildcard');
    assert.ok(!(BY_ID.get(wild.id) as SuggestTrack).categories.includes('foreign'));
    const untagged = suggest(input({ stationId: 'all', currentId: 'u10', salt })).items;
    const wild2 = untagged[untagged.length - 1];
    assert.equal(wild2.reason, 'wildcard');
    assert.ok((BY_ID.get(wild2.id) as SuggestTrack).categories.length > 0);
  }
});

test('with no wildcard candidate the last slot is a close pick, not a gap', () => {
  const onlyForeign = LIB.filter((t) => t.categories.includes('foreign'));
  const { items, widened } = suggest(input({ tracks: onlyForeign }));
  assert.equal(widened, false);
  assert.equal(items.length, 5);
  assert.ok(items.every((item) => item.reason === 'close'));
});

test('a 1-track scope: widened, 5 items, no wildcard', () => {
  for (let salt = 0; salt < 30; salt++) {
    const { items, widened } = suggest(input({ stationId: 'chill', currentId: 'chill0', salt }));
    assert.equal(widened, true);
    assert.equal(items.length, 5);
    assert.ok(items.every((item) => item.reason === 'widened'));
  }
  // a 2-track station: its other track comes first as a close pick, the rest is widened
  const { items, widened } = suggest(input({ stationId: 'party', currentId: 'party0' }));
  assert.equal(widened, true);
  assert.deepEqual(items[0], { id: 'party1', reason: 'close' });
  assert.equal(items.length, 5);
  assert.ok(items.slice(1).every((item) => item.reason === 'widened'));
});

test('deterministic: same input and salt -> same output; another salt changes something', () => {
  for (const stationId of STATIONS) {
    assert.deepEqual(suggest(input({ stationId, salt: 7 })), suggest(input({ stationId, salt: 7 })));
  }
  const seen = new Set<string>();
  for (let salt = 0; salt < 20; salt++) seen.add(ids({ salt }).join(','));
  assert.ok(seen.size > 1);
});

test('slots: 0 returns nothing; a short library is never padded or repeated', () => {
  assert.deepEqual(suggest(input({ slots: 0 })), { items: [], widened: false });
  const tiny = LIB.filter((t) => ['f40', 'f41', 'f42'].includes(t.id));
  const out = suggest(input({ tracks: tiny, stationId: 'all' }));
  assert.deepEqual(out.items.map((i) => i.id).sort(), ['f41', 'f42']);
  assert.equal(out.widened, false);
  assert.deepEqual(suggest(input({ tracks: tiny.slice(0, 1), stationId: 'all' })).items, []);
  assert.deepEqual(suggest(input({ tracks: [] })).items, []);
  // picks shrink the request, never the result quality
  assert.equal(ids({ slots: 2, picks: ['f41', 'f42', 'f45'] }).length, 2);
});

test('scoring: recent and number-only titles sink; the same energy rises', () => {
  const recent = Array.from({ length: 20 }, (_, i) => `f${60 + i}`);
  let recentShown = 0;
  let letterless = 0;
  let sameEnergy = 0;
  let total = 0;
  const currentEnergy = (BY_ID.get('f40') as SuggestTrack).energy;
  for (let salt = 0; salt < 100; salt++) {
    const close = suggest(input({ salt, recent })).items.filter((item) => item.reason === 'close');
    for (const item of close) {
      total++;
      if (recent.includes(item.id)) recentShown++;
      if ((BY_ID.get(item.id) as SuggestTrack).energy === currentEnergy) sameEnergy++;
    }
    for (const id of ids({ stationId: 'all', currentId: 'u10', salt })) if (!(BY_ID.get(id) as SuggestTrack).lettered) letterless++;
  }
  assert.equal(recentShown, 0);
  assert.equal(letterless, 0);
  assert.ok(sameEnergy / total > 0.6, `same-energy share ${sameEnergy / total}`);
});
