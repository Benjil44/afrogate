/**
 * Unit tests for the genre catalogue merge (spec v0.139 section 4.5, D2).
 * Run: `node --test apps/web/test/genres.test.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_GENRES, mergeGenres } from '../src/lib/genres.ts';

type Library = Parameters<typeof mergeGenres>[0];

const ALL = { id: 'all', name: { en: 'All music', fa: null }, color: null, cover: null, synthetic: true };
function cat(id: string, color: string | null = null) {
  return { id, name: { en: id, fa: null }, color, cover: null, synthetic: false };
}
function track(id: string, categories: string[]) {
  return { id, title: id, artist: '', src: `${id}.mp3`, durationSec: 200, cover: null, categories };
}

test('catalogue: seven genres in display order; the English id foreign-dance is kept', () => {
  assert.deepEqual(
    BUILT_IN_GENRES.map((genre) => genre.id),
    ['persian-dance', 'foreign-dance', 'love', 'hip-hop', 'deep-house', 'gym', 'instrumental'],
  );
  assert.deepEqual(
    BUILT_IN_GENRES.map((genre) => genre.hue),
    [172, 216, 348, 304, 260, 30, 128],
  );
});

test("today's manifest: All music + the four manifest categories live; all seven built-ins on the way", () => {
  const library: Library = {
    categories: [ALL, cat('chill'), cat('irani-party'), cat('persian-pop'), cat('foreign-selection')],
    tracks: [track('a', ['chill']), track('b', ['irani-party']), track('c', ['irani-party']), track('d', ['persian-pop']), track('e', ['foreign-selection']), track('f', [])],
  };
  const { live, soon } = mergeGenres(library);
  assert.deepEqual(live.map((tile) => [tile.category.id, tile.count]), [['all', 6], ['chill', 1], ['irani-party', 2], ['persian-pop', 1], ['foreign-selection', 1]]);
  assert.equal(live.every((tile) => tile.builtIn === null), true);
  assert.deepEqual(soon.map((genre) => genre.id), BUILT_IN_GENRES.map((genre) => genre.id));
});

test('one track tagged gym: Gym is live directly after All music and six stay on the way (criterion 43)', () => {
  const library: Library = {
    categories: [ALL, cat('chill'), cat('gym', '#112233')],
    tracks: [track('a', ['chill']), track('b', ['gym'])],
  };
  const { live, soon } = mergeGenres(library);
  assert.deepEqual(live.map((tile) => tile.category.id), ['all', 'gym', 'chill']);
  assert.equal(live[1].builtIn?.motif, 'gym');
  assert.equal(live[1].category.color, '#112233'); // the manifest colour wins
  assert.equal(soon.length, 6);
  assert.equal(soon.some((genre) => genre.id === 'gym'), false);
});

test('a built-in category published with zero tracks stays on the way; an empty manifest-only one is hidden', () => {
  const library: Library = { categories: [ALL, cat('love'), cat('empty-one')], tracks: [track('a', [])] };
  const { live, soon } = mergeGenres(library);
  assert.deepEqual(live.map((tile) => tile.category.id), ['all']);
  assert.equal(soon.length, 7);
});

test('built-ins keep catalogue order whatever the manifest order is; all seven live leaves nothing on the way', () => {
  const ids = BUILT_IN_GENRES.map((genre) => genre.id);
  const library: Library = { categories: [ALL, ...[...ids].reverse().map((id) => cat(id))], tracks: ids.map((id) => track(`t-${id}`, [id])) };
  const { live, soon } = mergeGenres(library);
  assert.deepEqual(live.map((tile) => tile.category.id), ['all', ...ids]);
  assert.equal(soon.length, 0);
});
