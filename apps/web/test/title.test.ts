/**
 * Unit tests for the title module (spec v0.139 section 4.3, D19 to D21).
 * `fixtures/titles.json` holds every title of the live manifest (fetched 2026-12-12, 200 tracks)
 * with the reviewed expected output. Run: `node --test apps/web/test/title.test.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { displayArtist, displayTitle, hasLetters, hashIndex, isLong, seriesKey, titleKey } from '../src/lib/title.ts';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/titles.json', import.meta.url), 'utf8')) as {
  raw: string;
  expected: string;
}[];

test('spec fixtures (section 4.3)', () => {
  const cases: [string, string][] = [
    ['Dokhte Bandar Naze Vala Hamegi Begin Mashala [ MusicViral.ir ]', 'Dokhte Bandar Naze Vala Hamegi Begin Mashala'],
    ['Boombastic-Shaggy- (nicmusic)', 'Boombastic Shaggy'],
    ['Tehran Nights episode 12(Shahreahang.com)', 'Tehran Nights episode 12'],
    ['Sarajevo (Blackmill Remix)_Gratomic.com', 'Sarajevo (Blackmill Remix)'],
    ['Smells-Like-Teen-Spirit', 'Smells Like Teen Spirit'],
    ['20', '20'],
    ['famous singer', 'famous singer'],
  ];
  for (const [raw, expected] of cases) assert.equal(displayTitle(raw), expected, raw);
});

test('each rule on its own', () => {
  // 1. bracket groups with a domain or a site tag, any bracket kind, any case
  assert.equal(displayTitle('famous singer {Melovy.ir}'), 'famous singer');
  assert.equal(displayTitle('Song (NicMusic)'), 'Song');
  assert.equal(displayTitle('Song [SunMusicDaily]'), 'Song');
  // ... but never a musical bracket
  assert.equal(displayTitle('Let It Be (Remastered)'), 'Let It Be (Remastered)');
  assert.equal(displayTitle('Episode 111 (NYE Mix) With DJ Taba'), 'Episode 111 (NYE Mix) With DJ Taba');
  // 2. trailing separator + bare domain
  assert.equal(displayTitle('2ta Dele Ashegh ~ Music-Fa.Com'), '2ta Dele Ashegh');
  assert.equal(displayTitle('Scorpions-Wind Of Change -musicdel.ir'), 'Scorpions-Wind Of Change');
  // 3. trailing @handle
  assert.equal(displayTitle('Nesfe Shab @somechannel'), 'Nesfe Shab');
  // 4. underscores always; hyphens only when there is no whitespace
  assert.equal(displayTitle('frank_sinatra_my_way'), 'frank sinatra my way');
  assert.equal(displayTitle('Pink Floyd - Hey You'), 'Pink Floyd - Hey You');
  // 5. whitespace collapsed, edge separators trimmed
  assert.equal(displayTitle('  - Hello   World | '), 'Hello World');
  // 6. fewer than 2 characters left: the trimmed original
  assert.equal(displayTitle(' 1 '), '1');
  assert.equal(displayTitle('[ blogmusic.ir ]'), '[ blogmusic.ir ]');
  // never changes case or word order
  assert.equal(displayTitle('DEEP HOUSE SET 44 - AHMET KILIC'), 'DEEP HOUSE SET 44 - AHMET KILIC');
  // Persian passes through
  assert.equal(displayTitle('شب‌های تهران قسمت ۱۲ [ MusicViral.ir ]'), 'شب‌های تهران قسمت ۱۲');
});

test('live manifest: every title cleans to the reviewed value and is never empty', () => {
  assert.equal(fixtures.length, 200);
  let changed = 0;
  for (const { raw, expected } of fixtures) {
    const out = displayTitle(raw);
    assert.equal(out, expected, raw);
    assert.ok(out.length > 0, raw);
    assert.equal(displayTitle(out), out, `not idempotent: ${raw}`);
    assert.ok(!/nicmusic|sunmusicdaily|\.(ir|com|site)\b/i.test(out), `site tag left in: ${out}`);
    if (out !== raw.trim()) changed++;
  }
  assert.equal(changed, 110); // D20: 110 of 200 titles are cleaned
});

test('titleKey: a dedupe key over the cleaned title', () => {
  assert.equal(titleKey('Boombastic-Shaggy- (nicmusic)'), 'boombastic shaggy');
  assert.equal(titleKey('Scorpions-Wind Of Change -musicdel.ir'), titleKey('Scorpions-Wind Of Change- (nicmusic)'));
  assert.equal(titleKey('famous singer {Melovy.ir}'), titleKey('Famous  Singer'));
  assert.equal(titleKey("I`m Calling You"), 'i m calling you');
  assert.notEqual(titleKey('Hey You'), titleKey('Pink Floyd - Hey You'));
  assert.equal(titleKey('Ahmet Kılıç'), titleKey('ahmet kılıç'));
});

test('displayArtist: hidden when empty, letterless, only a site tag, or equal to the title', () => {
  assert.equal(displayArtist('', 'Song'), '');
  assert.equal(displayArtist('   ', 'Song'), '');
  assert.equal(displayArtist('2021', 'Song'), '');
  assert.equal(displayArtist('[ blogmusic.ir ]', 'Song'), '');
  assert.equal(displayArtist('famous singer', 'famous singer {Melovy.ir}'), '');
  assert.equal(displayArtist('Famous-Singer', 'famous singer'), '');
  assert.equal(displayArtist('DJ Rokoshaa', 'RokoshaA Vibes 1'), 'DJ Rokoshaa');
  assert.equal(displayArtist('Blackmill (Gratomic.com)', 'Embrace'), 'Blackmill');
});

test('hasLetters and isLong', () => {
  assert.equal(hasLetters('20'), false);
  assert.equal(hasLetters('۲۰ - 01'), false);
  assert.equal(hasLetters('Mix 20'), true);
  assert.equal(hasLetters('شب'), true);
  assert.equal(isLong(599), false);
  assert.equal(isLong(600), true);
  assert.equal(isLong(3492), true);
  assert.equal(isLong(null), false);
  assert.equal(isLong(undefined), false);
});

test('seriesKey and hashIndex (moved unchanged from player.tsx)', () => {
  assert.equal(seriesKey('RokoshaA Vibes 3'), 'rokoshaa vibes');
  assert.equal(seriesKey('RokoshaA Vibes 1'), seriesKey('RokoshaA Vibes 5'));
  assert.equal(seriesKey('20'), '');
  assert.equal(seriesKey('Nightlife 11'), 'nightlife');
  assert.equal(hashIndex(''), 0);
  assert.equal(hashIndex('a'), 97);
  assert.equal(hashIndex('ab'), 97 * 31 + 98);
  assert.ok(hashIndex('dj-rokoshaa-rokoshaa-vibes-1') >= 0);
  assert.equal(hashIndex('nightlife'), hashIndex('nightlife'));
});
