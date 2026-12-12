/**
 * Unit tests for the "what plays next" rule (spec v0.139 section 4.3, D24).
 * Run: `node --test apps/web/test/next.test.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peekNext, seekStep, type NextInput } from '../src/lib/next.ts';

const ALL_IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function input(over: Partial<NextInput>): NextInput {
  return {
    queue: ALL_IDS,
    position: 0,
    picks: [],
    skip: new Set(),
    failed: new Set(),
    repeat: 'off',
    manual: false,
    stationId: 'all',
    allIds: ALL_IDS,
    ...over,
  };
}

test('seekStep: songs 10 / 30, long tracks 30 / 300', () => {
  assert.deepEqual(seekStep(231), { step: 10, page: 30 });
  assert.deepEqual(seekStep(599), { step: 10, page: 30 });
  assert.deepEqual(seekStep(600), { step: 30, page: 300 });
  assert.deepEqual(seekStep(3492), { step: 30, page: 300 });
  assert.deepEqual(seekStep(null), { step: 10, page: 30 });
});

test('rule 1: repeat-one repeats on an automatic advance, picks wait; Next moves on', () => {
  assert.deepEqual(peekNext(input({ repeat: 'one' })), { kind: 'repeat' });
  assert.deepEqual(peekNext(input({ repeat: 'one', picks: ['e'] })), { kind: 'repeat' });
  assert.deepEqual(peekNext(input({ repeat: 'one', manual: true, picks: ['e'] })), { kind: 'pick', id: 'e' });
  assert.deepEqual(peekNext(input({ repeat: 'one', manual: true })), { kind: 'queue', position: 1 });
});

test('rule 2: the first pick that has not failed; a disliked pick still plays (chosen by name)', () => {
  assert.deepEqual(peekNext(input({ picks: ['e', 'c'] })), { kind: 'pick', id: 'e' });
  assert.deepEqual(peekNext(input({ picks: ['e', 'c'], failed: new Set(['e']) })), { kind: 'pick', id: 'c' });
  assert.deepEqual(peekNext(input({ picks: ['e'], failed: new Set(['e']) })), { kind: 'queue', position: 1 });
  assert.deepEqual(peekNext(input({ picks: ['e'], skip: new Set(['e']) })), { kind: 'pick', id: 'e' });
  // also on a manual Next and at the end of the queue
  assert.deepEqual(peekNext(input({ picks: ['b'], position: 7, manual: true })), { kind: 'pick', id: 'b' });
  assert.deepEqual(peekNext(input({ picks: ['b'], position: 7 })), { kind: 'pick', id: 'b' });
});

test('rule 3: forward walk skips disliked and failed entries', () => {
  assert.deepEqual(peekNext(input({})), { kind: 'queue', position: 1 });
  assert.deepEqual(peekNext(input({ skip: new Set(['b']), failed: new Set(['c']) })), { kind: 'queue', position: 3 });
  assert.deepEqual(peekNext(input({ position: 3, skip: new Set(['e', 'f']) })), { kind: 'queue', position: 6 });
});

test('rule 3: wraps past the end only for Next or repeat-all', () => {
  assert.deepEqual(peekNext(input({ position: 7, manual: true })), { kind: 'queue', position: 0 });
  assert.deepEqual(peekNext(input({ position: 7, repeat: 'all' })), { kind: 'queue', position: 0 });
  assert.deepEqual(peekNext(input({ position: 7, repeat: 'all', skip: new Set(['a']) })), { kind: 'queue', position: 1 });
  // the rest of the queue after the playhead is disliked: automatic, repeat off -> no wrap
  assert.deepEqual(peekNext(input({ position: 5, skip: new Set(['g', 'h']) })), { kind: 'stop' });
  assert.deepEqual(peekNext(input({ position: 5, skip: new Set(['g', 'h']), manual: true })), { kind: 'queue', position: 0 });
});

test('rule 4: automatic end, repeat off: All music and stations of 4 or more stop', () => {
  assert.deepEqual(peekNext(input({ position: 7 })), { kind: 'stop' });
  assert.deepEqual(peekNext(input({ stationId: 'big', queue: ['a', 'b', 'c', 'd'], position: 3 })), { kind: 'stop' });
});

test('rule 4 / D24: a station under 4 tracks hands over to All music at its end', () => {
  // the 1-track station: after "c" comes the next track of All music
  assert.deepEqual(peekNext(input({ stationId: 'chill', queue: ['c'], position: 0 })), { kind: 'leave', id: 'd' });
  assert.deepEqual(peekNext(input({ stationId: 'duo', queue: ['c', 'f'], position: 1 })), { kind: 'leave', id: 'g' });
  assert.deepEqual(peekNext(input({ stationId: 'trio', queue: ['a', 'c', 'f'], position: 2 })), { kind: 'leave', id: 'g' });
  // ... but mid-station it just continues
  assert.deepEqual(peekNext(input({ stationId: 'duo', queue: ['c', 'f'], position: 0 })), { kind: 'queue', position: 1 });
});

test('rule 5: a station with nothing left after a wrap leaves to All music', () => {
  // Next in a 1-track station
  assert.deepEqual(peekNext(input({ stationId: 'chill', queue: ['c'], position: 0, manual: true })), { kind: 'leave', id: 'd' });
  // everything else in the station disliked, manual
  assert.deepEqual(
    peekNext(input({ stationId: 'big', queue: ['a', 'b', 'c', 'd'], position: 1, skip: new Set(['a', 'c', 'd']), manual: true })),
    { kind: 'leave', id: 'e' },
  );
  // the playing track itself was just disliked in a 1-track station (dislike calls next())
  assert.deepEqual(
    peekNext(input({ stationId: 'chill', queue: ['c'], position: 0, skip: new Set(['c']), manual: true })),
    { kind: 'leave', id: 'd' },
  );
  // repeat-all, automatic, same thing
  assert.deepEqual(peekNext(input({ stationId: 'chill', queue: ['c'], position: 0, repeat: 'all' })), { kind: 'leave', id: 'd' });
});

test('rule 6: leave takes the first eligible id of All music after the current one, wrapping', () => {
  const base = { stationId: 'chill', manual: true } as const;
  assert.deepEqual(peekNext(input({ ...base, queue: ['h'], position: 0 })), { kind: 'leave', id: 'a' });
  assert.deepEqual(peekNext(input({ ...base, queue: ['c'], position: 0, skip: new Set(['d']), failed: new Set(['e']) })), {
    kind: 'leave',
    id: 'f',
  });
  assert.deepEqual(peekNext(input({ ...base, queue: ['g'], position: 0, skip: new Set(['h', 'a', 'b']) })), { kind: 'leave', id: 'c' });
  // never the track being left
  const everything = new Set(ALL_IDS.filter((id) => id !== 'c'));
  const result = peekNext(input({ ...base, queue: ['c'], position: 0, skip: everything }));
  assert.notEqual(result.kind, 'leave');
});

test('rule 6 fallback: nothing eligible in the whole library -> the unfiltered walk of the current queue', () => {
  const everything = new Set(ALL_IDS);
  // station of 3, all disliked: Next plays the next entry anyway (never silent because of dislikes)
  assert.deepEqual(
    peekNext(input({ stationId: 'trio', queue: ['a', 'c', 'f'], position: 0, skip: everything, manual: true })),
    { kind: 'queue', position: 1 },
  );
  // 1-track station, everything disliked: Next restarts it; an automatic end with repeat off stops
  assert.deepEqual(peekNext(input({ stationId: 'chill', queue: ['c'], position: 0, skip: everything, manual: true })), {
    kind: 'queue',
    position: 0,
  });
  assert.deepEqual(peekNext(input({ stationId: 'chill', queue: ['c'], position: 0, skip: everything })), { kind: 'stop' });
});

test('rule 5 in All music: everything disliked -> the walk ignores dislikes', () => {
  const everything = new Set(ALL_IDS);
  assert.deepEqual(peekNext(input({ position: 2, skip: everything, manual: true })), { kind: 'queue', position: 3 });
  assert.deepEqual(peekNext(input({ position: 7, skip: everything, repeat: 'all' })), { kind: 'queue', position: 0 });
  // failed tracks stay excluded even then
  assert.deepEqual(peekNext(input({ position: 2, skip: everything, failed: new Set(['d', 'e']), manual: true })), {
    kind: 'queue',
    position: 5,
  });
});

test('rule 5 in All music: a single track restarts on Next (today\'s behaviour)', () => {
  assert.deepEqual(peekNext(input({ queue: ['a'], allIds: ['a'], manual: true })), { kind: 'queue', position: 0 });
  assert.deepEqual(peekNext(input({ queue: ['a'], allIds: ['a'], repeat: 'all' })), { kind: 'queue', position: 0 });
  assert.deepEqual(peekNext(input({ queue: ['a'], allIds: ['a'] })), { kind: 'stop' });
});

test('empty queue', () => {
  assert.deepEqual(peekNext(input({ queue: [], allIds: [], manual: true })), { kind: 'stop' });
  assert.deepEqual(peekNext(input({ queue: [], allIds: [] })), { kind: 'stop' });
});
